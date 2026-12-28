-- 058_bank_transfer.sql — الدفع بالتحويل البنكي داخل المنصة بعد تسجيل الدخول [مدار v100]
-- قابلة لإعادة التشغيل. بيانات الحساب البنكي لا توجد في هذا الملف ولا في المستودع:
-- تُدخل منفصلة في جدول payment_settings (seed محلي عند صاحب المنصة).
-- RLS مفعلة بلا سياسات: الوصول عبر الدوال فقط، والمستخدم المسجل فقط يرى البيانات.

create table if not exists public.payment_settings (
  id           int primary key check (id = 1),
  bank_name    text not null,
  account_name text not null,
  iban         text not null,
  updated_at   timestamptz not null default now()
);
alter table public.payment_settings enable row level security;
revoke all on public.payment_settings from anon, authenticated;

create table if not exists public.bank_transfer_requests (
  id          bigserial primary key,
  store_id    int references public.stores(id) on delete set null,
  user_id     uuid not null,
  item        text not null,
  amount      numeric(12,2) not null check (amount > 0),
  reference   text,
  note        text,
  status      text not null default 'pending' check (status in ('pending','confirmed','rejected')),
  created_at  timestamptz not null default now(),
  decided_at  timestamptz,
  decided_by  uuid
);
alter table public.bank_transfer_requests enable row level security;
revoke all on public.bank_transfer_requests from anon, authenticated;
create index if not exists bank_transfer_requests_status_idx
  on public.bank_transfer_requests (status, created_at desc);

-- بيانات التحويل: للمستخدم المسجل فقط، ولا ترجع شيئًا قبل إدخال البيانات (seed)
create or replace function public.bank_transfer_details() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r public.payment_settings;
begin
  if auth.uid() is null then raise exception 'سجّل دخول أولاً'; end if;
  select * into r from public.payment_settings where id = 1;
  if r.id is null then return null; end if;
  return jsonb_build_object('bank_name', r.bank_name, 'account_name', r.account_name, 'iban', r.iban);
end $$;
revoke all on function public.bank_transfer_details() from public, anon;
grant execute on function public.bank_transfer_details() to authenticated;

-- تسجيل طلب تحويل (قيد التحقق): لا تفعيل تلقائي، المدير يؤكد بعد وصول المبلغ
create or replace function public.bank_transfer_request(p_item text, p_amount numeric, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id bigint; v_ref text;
begin
  if auth.uid() is null then raise exception 'سجّل دخول أولاً'; end if;
  if p_item not in ('whatsapp','starter','growth','pro','setup') then raise exception 'بند غير معروف'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100000 then raise exception 'مبلغ غير صحيح'; end if;
  insert into public.bank_transfer_requests (store_id, user_id, item, amount, note)
  values (public.my_store(), auth.uid(), p_item, p_amount, left(coalesce(p_note,''), 300))
  returning id into v_id;
  v_ref := 'MSAR-' || coalesce(public.my_store()::text, '0') || '-' || v_id::text;
  update public.bank_transfer_requests set reference = v_ref where id = v_id;
  return jsonb_build_object('id', v_id, 'reference', v_ref, 'status', 'pending');
end $$;
revoke all on function public.bank_transfer_request(text, numeric, text) from public, anon;
grant execute on function public.bank_transfer_request(text, numeric, text) to authenticated;

-- طلبات تحويل متجري
create or replace function public.my_bank_transfers() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'سجّل دخول أولاً'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'item', item, 'amount', amount, 'reference', reference,
      'status', status, 'created_at', created_at) order by created_at desc)
    from public.bank_transfer_requests
    where user_id = auth.uid() or (store_id is not null and store_id = public.my_store())), '[]'::jsonb);
end $$;
revoke all on function public.my_bank_transfers() from public, anon;
grant execute on function public.my_bank_transfers() to authenticated;

-- لوحة المدير: كل طلبات التحويل مع اسم المتجر
create or replace function public.owner_bank_transfers() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', b.id, 'item', b.item, 'amount', b.amount, 'reference', b.reference,
      'note', b.note, 'status', b.status, 'created_at', b.created_at,
      'store_id', b.store_id, 'store_name', s.name, 'store_code', s.code)
      order by (b.status = 'pending') desc, b.created_at desc)
    from public.bank_transfer_requests b
    left join public.stores s on s.id = b.store_id), '[]'::jsonb);
end $$;
revoke all on function public.owner_bank_transfers() from public, anon;
grant execute on function public.owner_bank_transfers() to authenticated;

-- قرار المدير: تأكيد وصول المبلغ أو رفض الطلب (التفعيل نفسه يدوي من لوحة المدير)
create or replace function public.owner_bank_transfer_decide(p_id bigint, p_status text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  if p_status not in ('confirmed','rejected') then raise exception 'حالة غير صحيحة'; end if;
  update public.bank_transfer_requests
     set status = p_status, decided_at = now(), decided_by = auth.uid()
   where id = p_id and status = 'pending';
  if not found then raise exception 'الطلب غير موجود أو سبق البت فيه'; end if;
  return jsonb_build_object('id', p_id, 'status', p_status);
end $$;
revoke all on function public.owner_bank_transfer_decide(bigint, text) from public, anon;
grant execute on function public.owner_bank_transfer_decide(bigint, text) to authenticated;

select 'msar migration 058 ok';
