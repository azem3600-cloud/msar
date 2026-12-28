-- 059_receipt_upload.sql — رفع إيصال التحويل والتفعيل الفوري قيد التحقق [مدار v101]
-- قرار صاحب المشروع: العميل يحوّل، يرفع صورة الإيصال، يضغط «تم التحويل»،
-- فتفتح له المنصة ويتفعّل اشتراكه فورًا، ويُتحقق من الإيصال خلال يوم عمل واحد؛
-- إن ظهرت مشكلة يوقف حسابه مؤقتًا حتى تسوية الدفع (دون حذف بياناته).
-- قابلة لإعادة التشغيل. لا بيانات بنكية في هذا الملف.

-- مخزن إيصالات خاص: العميل يرفع ويقرأ في مجلده فقط، والمدير يقرأ الكل
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf'];
drop policy if exists receipts_ins on storage.objects;
create policy receipts_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists receipts_read on storage.objects;
create policy receipts_read on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_owner()));

alter table public.bank_transfer_requests
  add column if not exists receipt_path text,
  add column if not exists verify_deadline timestamptz,
  add column if not exists reject_reason text,
  add column if not exists prev_status text,
  add column if not exists prev_plan text,
  add column if not exists prev_plan_status text,
  add column if not exists prev_plan_ends_at timestamptz;

-- طلب واحد قيد التحقق لكل متجر ولكل مستخدم في الوقت نفسه
create unique index if not exists bank_transfer_pending_store_uq
  on public.bank_transfer_requests (store_id) where status = 'pending' and store_id is not null;
create unique index if not exists bank_transfer_pending_user_uq
  on public.bank_transfer_requests (user_id) where status = 'pending';

drop function if exists public.bank_transfer_request(text, numeric, text);

-- تسجيل طلب تحويل مع إيصال مرفوع + تفعيل فوري قيد التحقق خلال يوم
create or replace function public.bank_transfer_request(p_item text, p_amount numeric, p_note text, p_receipt_path text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id bigint; v_ref text; s record; v_plan text; v_ends timestamptz; v_deadline timestamptz;
begin
  if auth.uid() is null then raise exception 'سجّل دخول أولاً'; end if;
  if p_item not in ('whatsapp','starter','growth','pro','setup') then raise exception 'بند غير معروف'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100000 then raise exception 'مبلغ غير صحيح'; end if;
  if p_receipt_path is null or split_part(p_receipt_path, '/', 1) <> auth.uid()::text then
    raise exception 'ارفع صورة إيصال التحويل أولاً'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'receipts' and name = p_receipt_path) then
    raise exception 'الإيصال غير موجود، ارفعه مرة ثانية'; end if;
  if exists (select 1 from public.bank_transfer_requests
              where status = 'pending'
                and (user_id = auth.uid() or (store_id is not null and store_id = public.my_store()))) then
    raise exception 'عندك طلب تحويل قيد التحقق، انتظر نتيجته أولاً'; end if;

  select * into s from public.stores where id = public.my_store() for update;

  -- مهلة التحقق: يوم عمل واحد (الأحد–الخميس بتوقيت السعودية، تخطي الجمعة والسبت)
  v_deadline := now() + interval '1 day';
  while extract(dow from v_deadline at time zone 'Asia/Riyadh') in (5, 6) loop
    v_deadline := v_deadline + interval '1 day';
  end loop;

  insert into public.bank_transfer_requests
    (store_id, user_id, item, amount, note, receipt_path, verify_deadline,
     prev_status, prev_plan, prev_plan_status, prev_plan_ends_at)
  values (public.my_store(), auth.uid(), p_item, p_amount, left(coalesce(p_note,''), 300),
          p_receipt_path, v_deadline,
          s.status, s.plan, s.plan_status, s.plan_ends_at)
  returning id into v_id;
  v_ref := 'MSAR-' || coalesce(public.my_store()::text, '0') || '-' || v_id::text;
  update public.bank_transfer_requests set reference = v_ref where id = v_id;

  -- التفعيل الفوري بنفس منطق billing_apply_payment: تمديد شهر من الأبعد (الآن/نهاية الحالي)
  if s.id is not null then
    if p_item = 'setup' then
      -- الربط والتجهيز مرة واحدة: يفتح المنصة، وإن ما كان عنده اشتراك سارٍ يمنح 30 يومًا
      v_ends := greatest(coalesce(s.plan_ends_at, now()), now() + interval '30 days');
      update public.stores set status = 'active', plan = coalesce(s.plan, 'starter'),
             plan_status = 'active', plan_ends_at = v_ends where id = s.id;
    else
      v_plan := case p_item when 'whatsapp' then 'starter' else p_item end;
      v_ends := greatest(now(), coalesce(s.plan_ends_at, now())) + interval '1 month';
      update public.stores set status = 'active', plan = v_plan, plan_status = 'active',
             plan_ends_at = v_ends,
             settings = case when p_item = 'whatsapp'
                             then coalesce(settings, '{}'::jsonb) || '{"wa_enabled": true}'::jsonb
                             else settings end
       where id = s.id;
    end if;
  end if;

  return jsonb_build_object('id', v_id, 'reference', v_ref, 'status', 'pending',
                            'verify_deadline', v_deadline, 'plan_ends_at', v_ends);
end $$;
revoke all on function public.bank_transfer_request(text, numeric, text, text) from public, anon;
grant execute on function public.bank_transfer_request(text, numeric, text, text) to authenticated;

-- طلبات تحويل متجري (مع الإيصال والمهلة وسبب الرفض)
create or replace function public.my_bank_transfers() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'سجّل دخول أولاً'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'item', item, 'amount', amount, 'reference', reference,
      'status', status, 'created_at', created_at, 'receipt_path', receipt_path,
      'verify_deadline', verify_deadline, 'reject_reason', reject_reason) order by created_at desc)
    from public.bank_transfer_requests
    where user_id = auth.uid() or (store_id is not null and store_id = public.my_store())), '[]'::jsonb);
end $$;
revoke all on function public.my_bank_transfers() from public, anon;
grant execute on function public.my_bank_transfers() to authenticated;

-- لوحة المدير: الطلبات مع الإيصال والمهلة
create or replace function public.owner_bank_transfers() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', b.id, 'item', b.item, 'amount', b.amount, 'reference', b.reference,
      'note', b.note, 'status', b.status, 'created_at', b.created_at,
      'receipt_path', b.receipt_path, 'verify_deadline', b.verify_deadline,
      'reject_reason', b.reject_reason,
      'store_id', b.store_id, 'store_name', s.name, 'store_code', s.code)
      order by (b.status = 'pending') desc, b.created_at desc)
    from public.bank_transfer_requests b
    left join public.stores s on s.id = b.store_id), '[]'::jsonb);
end $$;
revoke all on function public.owner_bank_transfers() from public, anon;
grant execute on function public.owner_bank_transfers() to authenticated;

drop function if exists public.owner_bank_transfer_decide(bigint, text);

-- قرار المدير: تأكيد يثبّت التفعيل، ورفض يوقف المتجر مؤقتًا ويعيد نهاية الاشتراك لما قبل الطلب
create or replace function public.owner_bank_transfer_decide(p_id bigint, p_status text, p_reason text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare b record;
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  if p_status not in ('confirmed','rejected') then raise exception 'حالة غير صحيحة'; end if;
  select * into b from public.bank_transfer_requests where id = p_id and status = 'pending' for update;
  if not found then raise exception 'الطلب غير موجود أو سبق البت فيه'; end if;
  update public.bank_transfer_requests
     set status = p_status, decided_at = now(), decided_by = auth.uid(),
         reject_reason = case when p_status = 'rejected'
                              then left(coalesce(nullif(trim(p_reason), ''), 'لم يتم التحقق من وصول المبلغ'), 300)
                              else null end
   where id = p_id;
  if p_status = 'rejected' and b.store_id is not null then
    update public.stores
       set status = 'suspended', plan_status = 'suspended',
           plan = coalesce(b.prev_plan, plan), plan_ends_at = b.prev_plan_ends_at
     where id = b.store_id;
  end if;
  return jsonb_build_object('id', p_id, 'status', p_status);
end $$;
revoke all on function public.owner_bank_transfer_decide(bigint, text, text) from public, anon;
grant execute on function public.owner_bank_transfer_decide(bigint, text, text) to authenticated;

select 'msar migration 059 ok';
