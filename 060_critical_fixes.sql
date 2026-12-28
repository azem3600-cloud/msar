-- 060_critical_fixes.sql — إصلاح البنود الحرجة 1–13 من تقرير الاختبار الشامل [مدار v102]
-- مصدر أسعار واحد شامل الضريبة، مبلغ تحويل خادمي، بصمة إيصال، مدير متجر فقط،
-- إنهاء اشتراك مباشر وتنبيهات، إيقاف واتساب مع المتجر، استعادة حالة عند الرفض،
-- حصر بنود الباقات بالمباشر، تنبيهات مدير ومهلة، فاتورة عند التأكيد،
-- عمولة على دفع مؤكد فقط مع void/clawback، خصم بأشهر مدفوعة، عمر مسوّق 18.
-- قابلة لإعادة التشغيل. لا بيانات بنكية ولا أسرار في هذا الملف.

-- ============ 1) مصدر أسعار واحد شامل الضريبة (بنود 9، 13) ============
insert into public.app_settings(key, value) values ('pricing',
  '{"whatsapp":90.85,"starter":86.25,"growth":149.50,"pro":316.25,"setup":1713.50,
    "intro":{"starter":69,"growth":89.70,"pro":253},"intro_months":3}'::jsonb)
on conflict (key) do update set value = excluded.value;
insert into public.app_settings(key, value) values ('plan_prices',
  '{"starter":86.25,"growth":149.50,"pro":316.25,"whatsapp":90.85,"setup":1713.50}'::jsonb)
on conflict (key) do update set value = excluded.value;
update public.app_settings
   set value = jsonb_set(coalesce(value, '{}'::jsonb), '{prices}',
       '{"starter":86.25,"growth":149.50,"pro":316.25,"direct":90.85}'::jsonb)
 where key = 'affiliate';

create or replace function public.msar_price(p_item text) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(((select value from public.app_settings where key = 'pricing') ->> p_item)::numeric,
    case p_item when 'whatsapp' then 90.85 when 'starter' then 86.25 when 'growth' then 149.50
                when 'pro' then 316.25 when 'setup' then 1713.50 end)
$$;
revoke all on function public.msar_price(text) from public, anon, authenticated;

-- plan_price صارت شاملة الضريبة (كانت 129/199/449 قبل الضريبة)
create or replace function public.plan_price(p_plan text) returns numeric
language sql stable security definer set search_path = public as $$
  select public.msar_price(coalesce(nullif(p_plan, ''), 'starter'))
$$;
revoke all on function public.plan_price(text) from public, anon;
grant execute on function public.plan_price(text) to authenticated, service_role;

-- ============ 2) مدير متجر بلا شرط حالة (يصلح للدفع وإعادة التفعيل) ============
create or replace function public.is_store_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles
                  where id = auth.uid() and role = 'admin' and is_active and store_id is not null)
$$;
revoke all on function public.is_store_admin() from public, anon;
grant execute on function public.is_store_admin() to authenticated, service_role;

-- ============ 3) أعمدة وجداول جديدة ============
alter table public.stores add column if not exists wa_ends_at timestamptz;
alter table public.bank_transfer_requests
  add column if not exists receipt_hash text,
  add column if not exists period_start timestamptz,
  add column if not exists period_end timestamptz,
  add column if not exists disc_applied boolean not null default false,
  add column if not exists intro_applied boolean not null default false,
  add column if not exists prev_wa_ends_at timestamptz,
  add column if not exists prev_wa_flag text,
  add column if not exists escalated_at timestamptz;
alter table public.bank_transfer_requests drop constraint if exists bank_transfer_requests_status_check;
alter table public.bank_transfer_requests add constraint bank_transfer_requests_status_check
  check (status in ('pending','confirmed','rejected','refunded'));
create unique index if not exists bank_receipt_hash_uq
  on public.bank_transfer_requests (receipt_hash)
  where receipt_hash is not null and status in ('pending','confirmed');
create unique index if not exists bank_receipt_path_uq
  on public.bank_transfer_requests (receipt_path)
  where receipt_path is not null and status in ('pending','confirmed');

alter table public.aff_referrals
  add column if not exists disc_used int not null default 0,
  add column if not exists first_paid_at timestamptz;
alter table public.aff_earnings
  add column if not exists source_type text,
  add column if not exists source_id bigint,
  add column if not exists period_start timestamptz,
  add column if not exists period_end timestamptz,
  add column if not exists void_reason text,
  add column if not exists voided_at timestamptz;
alter table public.aff_earnings drop constraint if exists aff_earnings_affiliate_id_store_id_month_key;
create unique index if not exists aff_earnings_source_uq
  on public.aff_earnings (source_type, source_id) where source_id is not null;
-- عمولات قديمة على حالة «نشط» بلا دفع مؤكد: تُلغى إن لم تُصرف (بند 10)
update public.aff_earnings set status = 'void', void_reason = 'احتساب قديم بلا دفع مؤكد (v102)', voided_at = now()
 where source_id is null and status in ('pending','approved');

create table if not exists public.billing_payments (
  id bigserial primary key,
  store_id int not null references public.stores(id) on delete cascade,
  provider text not null check (provider in ('manual','moyasar','tap','polar','stripe')),
  kind text not null default 'subscription' check (kind in ('subscription','renewal','addon')),
  plan text check (plan is null or plan in ('starter','growth','pro')),
  months int not null default 1 check (months between 1 and 24),
  amount numeric(10,2) not null check (amount >= 0),
  currency text not null default 'SAR',
  status text not null default 'pending' check (status in ('pending','paid','failed','refunded','cancelled')),
  provider_ref text, checkout_url text,
  meta jsonb not null default '{}'::jsonb,
  created_by uuid, paid_at timestamptz, applied_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.billing_payments enable row level security;
revoke insert, update, delete on public.billing_payments from anon, authenticated;
alter table public.billing_payments drop constraint if exists billing_payments_provider_check;
alter table public.billing_payments add constraint billing_payments_provider_check
  check (provider in ('manual','moyasar','tap','polar','stripe','zid','salla'));

-- تنبيهات المدير داخل المنصة (بند 6): طلب تحويل، نموذج تواصل، تجاوز مهلة
create table if not exists public.owner_alerts (
  id bigint generated always as identity primary key,
  kind text not null,
  title text not null,
  body text,
  ref_id bigint,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.owner_alerts enable row level security;
revoke all on public.owner_alerts from anon, authenticated;
create or replace function public.owner_alerts_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  return jsonb_build_object(
    'unread', (select count(*) from public.owner_alerts where read_at is null),
    'pending_transfers', (select count(*) from public.bank_transfer_requests where status = 'pending'),
    'overdue_transfers', (select count(*) from public.bank_transfer_requests where status = 'pending' and verify_deadline < now()),
    'new_leads', (select count(*) from public.site_leads where status = 'new'),
    'alerts', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'title', title, 'body', body, 'ref_id', ref_id, 'read', read_at is not null, 'at', created_at) order by id desc)
                          from (select * from public.owner_alerts order by id desc limit 50) x), '[]'::jsonb));
end $$;
revoke all on function public.owner_alerts_list() from public, anon;
grant execute on function public.owner_alerts_list() to authenticated;
create or replace function public.owner_alerts_read() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  update public.owner_alerts set read_at = now() where read_at is null;
end $$;
revoke all on function public.owner_alerts_read() from public, anon;
grant execute on function public.owner_alerts_read() to authenticated;

create or replace function public.trg_owner_alert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'bank_transfer_requests' then
    insert into public.owner_alerts(kind, title, body, ref_id)
    values ('bank_transfer', 'طلب تحويل بنكي جديد قيد التحقق',
            'البند: ' || new.item || ' · المبلغ: ' || new.amount || ' ر.س · المرجع: ' || coalesce(new.reference, new.id::text), new.id);
  elsif tg_table_name = 'site_leads' then
    insert into public.owner_alerts(kind, title, body, ref_id)
    values ('lead', 'طلب تواصل جديد من الموقع', coalesce(new.name, '') || ' · ' || coalesce(new.phone, new.email, ''), new.id);
  end if;
  return new;
end $$;
drop trigger if exists trg_bank_alert on public.bank_transfer_requests;
create trigger trg_bank_alert after insert on public.bank_transfer_requests
  for each row execute function public.trg_owner_alert();
drop trigger if exists trg_lead_alert on public.site_leads;
create trigger trg_lead_alert after insert on public.site_leads
  for each row execute function public.trg_owner_alert();

-- فواتير الاشتراك المبسطة (بند 7): تُصدر عند تأكيد وصول التحويل فقط
create sequence if not exists public.subscription_invoice_seq;
create table if not exists public.subscription_invoices (
  id bigint generated always as identity primary key,
  invoice_no text not null unique,
  store_id int references public.stores(id) on delete set null,
  bank_request_id bigint unique references public.bank_transfer_requests(id) on delete set null,
  item text not null,
  amount numeric(12,2) not null,
  net_amount numeric(12,2) not null,
  vat_amount numeric(12,2) not null,
  seller_name text not null default 'مسار برو',
  seller_reg text not null default 'ترخيص مهني FL-615669949 · نظم تقنية المعلومات',
  buyer_name text,
  buyer_cr text,
  buyer_vat text,
  status text not null default 'issued' check (status in ('issued','credit_note')),
  issued_at timestamptz not null default now()
);
alter table public.subscription_invoices enable row level security;
revoke all on public.subscription_invoices from anon, authenticated;

-- ============ 4) عمولة على دفع مؤكد فقط (بند 10) ============
create or replace function public.aff_accrue_payment(
  p_source_type text, p_source_id bigint, p_store int, p_item text,
  p_amount numeric, p_period_start timestamptz, p_period_end timestamptz,
  p_disc_applied boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare r record; a record; c jsonb := public.aff_cfg(); v_pct numeric; v_id bigint;
begin
  if p_item = 'setup' or p_amount is null or p_amount <= 0 then return; end if;
  select * into r from public.aff_referrals where store_id = p_store;
  if not found then return; end if;
  if p_period_start is not null and p_period_start < r.created_at - interval '1 day' then return; end if;
  select * into a from public.affiliates where id = r.affiliate_id;
  if a.status = 'banned' then return; end if;
  v_pct := coalesce(a.pct, (c ->> 'pct')::numeric, 30);
  insert into public.aff_earnings(affiliate_id, store_id, month, plan, base, pct, amount,
      source_type, source_id, period_start, period_end)
  values (r.affiliate_id, p_store, date_trunc('month', coalesce(p_period_start, now()))::date,
      p_item, p_amount, v_pct, round(p_amount * v_pct / 100, 2),
      p_source_type, p_source_id, p_period_start, p_period_end)
  on conflict (source_type, source_id) where source_id is not null do nothing
  returning id into v_id;
  if v_id is not null then
    update public.aff_referrals
       set first_paid_at = coalesce(first_paid_at, now()),
           disc_used = disc_used + case when p_disc_applied then 1 else 0 end
     where store_id = p_store;
  end if;
end $$;
revoke all on function public.aff_accrue_payment(text, bigint, int, text, numeric, timestamptz, timestamptz, boolean) from public, anon, authenticated;
grant execute on function public.aff_accrue_payment(text, bigint, int, text, numeric, timestamptz, timestamptz, boolean) to service_role;

create or replace function public.aff_void_payment(p_source_type text, p_source_id bigint, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare e record;
begin
  select * into e from public.aff_earnings
   where source_type = p_source_type and source_id = p_source_id and status <> 'void' for update;
  if not found then return; end if;
  if e.status in ('pending','approved') then
    update public.aff_earnings set status = 'void', void_reason = left(p_reason, 300), voided_at = now() where id = e.id;
  elsif e.status = 'paid' then
    -- تسوية سالبة تُخصم من الصرف التالي (اتفاقية المسوّق، المادة 6)
    insert into public.aff_earnings(affiliate_id, store_id, month, plan, base, pct, amount, status,
        source_type, source_id, period_start, period_end, void_reason)
    values (e.affiliate_id, e.store_id, date_trunc('month', now())::date, e.plan, -e.base, e.pct, -e.amount, 'approved',
        'clawback', e.id, e.period_start, e.period_end, left(p_reason, 300))
    on conflict (source_type, source_id) where source_id is not null do nothing;
  end if;
end $$;
revoke all on function public.aff_void_payment(text, bigint, text) from public, anon, authenticated;
grant execute on function public.aff_void_payment(text, bigint, text) to service_role;

-- الكرون: اعتماد المعلّق بعد مدة الحجز + مصالحة تحويلات مؤكدة بلا عمولة (لا احتساب على «نشط»)
create or replace function public.aff_accrue() returns int
language plpgsql security definer set search_path = public as $$
declare c jsonb := public.aff_cfg(); hold int := coalesce((c ->> 'hold_days')::int, 30); n int := 0; b record;
begin
  for b in select * from public.bank_transfer_requests
            where status = 'confirmed' and item <> 'setup'
              and not exists (select 1 from public.aff_earnings e
                               where e.source_type = 'bank' and e.source_id = bank_transfer_requests.id)
  loop
    perform public.aff_accrue_payment('bank', b.id, b.store_id, b.item, b.amount, b.period_start, b.period_end, b.disc_applied);
    n := n + 1;
  end loop;
  update public.aff_earnings set status = 'approved'
   where status = 'pending' and (month + interval '1 month' + make_interval(days => hold)) < now();
  return n;
end $$;
revoke all on function public.aff_accrue() from public, anon, authenticated;

-- ============ 5) سعر التحويل خادميًا: عرض أول 3 أشهر + خصم مسوّق (بنود 1، 11) ============
create or replace function public.msar_bank_quote(p_store int, p_item text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s record; base numeric; intro boolean := false; disc numeric := 0; paid int; r record; amount numeric;
begin
  select * into s from public.stores where id = p_store;
  if not found then raise exception 'المتجر غير موجود'; end if;
  base := public.msar_price(p_item);
  if base is null then raise exception 'بند غير معروف'; end if;
  if p_item in ('starter','growth','pro') then
    select count(*) into paid from (
      select id from public.bank_transfer_requests
       where store_id = p_store and status = 'confirmed' and item in ('whatsapp','starter','growth','pro')
      union all
      select id from public.billing_payments
       where store_id = p_store and status = 'paid' and kind in ('subscription','renewal')
    ) x;
    if paid < 3 then
      base := coalesce(((select value from public.app_settings where key = 'pricing') -> 'intro' ->> p_item)::numeric, base);
      intro := true;
    end if;
  end if;
  if p_item <> 'setup' then
    select * into r from public.aff_referrals where store_id = p_store;
    if found and coalesce(r.disc_pct, 0) > 0 and coalesce(r.disc_used, 0) < coalesce(r.disc_months, 0) then
      disc := r.disc_pct;
    end if;
  end if;
  amount := round(base * (1 - disc / 100), 2);
  return jsonb_build_object('item', p_item, 'base', base, 'intro', intro,
    'disc_pct', disc, 'amount', amount, 'platform', s.platform, 'plan', s.plan, 'status', s.status);
end $$;
revoke all on function public.msar_bank_quote(int, text) from public, anon, authenticated;

create or replace function public.bank_transfer_quote(p_item text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_store_admin() then raise exception 'الدفع متاح لمدير المتجر فقط'; end if;
  return public.msar_bank_quote(public.my_store(), p_item);
end $$;
revoke all on function public.bank_transfer_quote(text) from public, anon;
grant execute on function public.bank_transfer_quote(text) to authenticated;

-- بيانات التحويل لمدير المتجر فقط (بند 1)
create or replace function public.bank_transfer_details() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r public.payment_settings; s record;
begin
  if not public.is_store_admin() then raise exception 'الدفع متاح لمدير المتجر فقط'; end if;
  select * into r from public.payment_settings where id = 1;
  if r.id is null then return null; end if;
  select platform, plan, status, settings into s from public.stores where id = public.my_store();
  return jsonb_build_object('bank_name', r.bank_name, 'account_name', r.account_name, 'iban', r.iban,
    'platform', s.platform, 'plan', s.plan, 'status', s.status,
    'setup_free', coalesce(s.settings -> 'setup_package' ->> 'status', '') = 'granted_free');
end $$;
revoke all on function public.bank_transfer_details() from public, anon;
grant execute on function public.bank_transfer_details() to authenticated;

-- ============ 6) طلب التحويل: مبلغ خادمي، بصمة، حصر بالمباشر، لا تخفيض (بنود 1، 4، 5) ============
drop function if exists public.bank_transfer_request(text, numeric, text, text);
create or replace function public.bank_transfer_request(
  p_item text, p_note text, p_receipt_path text, p_receipt_hash text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id bigint; v_ref text; s record; q jsonb; v_amount numeric;
  v_plan text; v_ends timestamptz; v_start timestamptz; v_deadline timestamptz;
  v_hash text; v_rank int; v_cur_rank int;
begin
  if not public.is_store_admin() then raise exception 'الدفع متاح لمدير المتجر فقط'; end if;
  if p_item not in ('whatsapp','starter','growth','pro','setup') then raise exception 'بند غير معروف'; end if;
  select * into s from public.stores where id = public.my_store() for update;
  if s.id is null then raise exception 'المتجر غير موجود'; end if;
  if p_item <> 'setup' and s.platform <> 'direct' then
    raise exception 'اشتراك متجرك يُدفع من متجر تطبيقات منصتك، والتحويل البنكي هنا لباقة الربط والتجهيز فقط';
  end if;
  if p_item = 'setup' and coalesce(s.settings -> 'setup_package' ->> 'status', '') = 'granted_free' then
    raise exception 'باقة الربط والتجهيز ممنوحة لك مجانًا ضمن مقاعد العرض، لا تدفعها';
  end if;
  -- لا شراء بند أدنى من باقة سارية (يمنع تمديد الغالية بالرخيصة وتخفيض الباقة)
  v_rank := case p_item when 'whatsapp' then 1 when 'starter' then 1 when 'growth' then 2 when 'pro' then 3 else 0 end;
  v_cur_rank := case s.plan when 'starter' then 1 when 'growth' then 2 when 'pro' then 3 else 0 end;
  if p_item <> 'setup' and s.status = 'active' and s.plan_ends_at > now() and v_rank < v_cur_rank then
    raise exception 'باقتك الحالية أعلى من هذا البند؛ جدّد باقتك الحالية أو رقِّ لأعلى';
  end if;
  if p_receipt_path is null or split_part(p_receipt_path, '/', 1) <> auth.uid()::text then
    raise exception 'ارفع صورة إيصال التحويل أولاً'; end if;
  select coalesce(nullif(metadata ->> 'eTag', ''), nullif(trim(coalesce(p_receipt_hash, '')), ''))
    into v_hash
    from storage.objects where bucket_id = 'receipts' and name = p_receipt_path;
  if not found then raise exception 'الإيصال غير موجود، ارفعه مرة ثانية'; end if;
  if v_hash is not null and exists (select 1 from public.bank_transfer_requests
       where receipt_hash = v_hash and status in ('pending','confirmed')) then
    raise exception 'هذا الإيصال مستخدم من قبل؛ ارفع إيصال التحويل الجديد';
  end if;
  if exists (select 1 from public.bank_transfer_requests
              where status = 'pending' and store_id = s.id) then
    raise exception 'عندك طلب تحويل قيد التحقق، انتظر نتيجته أولاً'; end if;

  q := public.msar_bank_quote(s.id, p_item);
  v_amount := (q ->> 'amount')::numeric;

  v_deadline := now() + interval '1 day';
  while extract(dow from v_deadline at time zone 'Asia/Riyadh') in (5, 6) loop
    v_deadline := v_deadline + interval '1 day';
  end loop;

  if p_item = 'setup' then
    v_start := null; v_ends := null;
  else
    v_start := greatest(now(), coalesce(s.plan_ends_at, now()));
    v_ends := v_start + interval '1 month';
  end if;

  insert into public.bank_transfer_requests
    (store_id, user_id, item, amount, note, receipt_path, receipt_hash, verify_deadline,
     period_start, period_end, disc_applied, intro_applied,
     prev_status, prev_plan, prev_plan_status, prev_plan_ends_at, prev_wa_ends_at, prev_wa_flag)
  values (s.id, auth.uid(), p_item, v_amount, left(coalesce(p_note,''), 300),
          p_receipt_path, v_hash, v_deadline, v_start, v_ends,
          coalesce((q ->> 'disc_pct')::numeric, 0) > 0, coalesce((q ->> 'intro')::boolean, false),
          s.status, s.plan, s.plan_status, s.plan_ends_at, s.wa_ends_at, s.settings ->> 'wa_enabled')
  returning id into v_id;
  v_ref := 'MSAR-' || s.id::text || '-' || v_id::text;
  update public.bank_transfer_requests set reference = v_ref where id = v_id;

  -- التفعيل الفوري قيد التحقق، بلا تخفيض باقة
  if p_item = 'setup' then
    if s.platform = 'direct' and not (s.status = 'active' and s.plan_ends_at > now()) then
      update public.stores set status = 'active', plan = coalesce(s.plan, 'starter'),
             plan_status = 'active', plan_ends_at = greatest(coalesce(s.plan_ends_at, now()), now() + interval '30 days')
       where id = s.id;
    end if;
    -- غير المباشر: لا لمس لحالة/باقة زد أو سلة (المزامنة هي المرجع)
  elsif p_item = 'whatsapp' then
    update public.stores set status = 'active',
           plan = case when v_cur_rank >= 1 then s.plan else 'starter' end,
           plan_status = 'active', plan_ends_at = v_ends,
           wa_ends_at = greatest(coalesce(s.wa_ends_at, now()), now()) + interval '1 month',
           settings = coalesce(settings, '{}'::jsonb) || '{"wa_enabled": true}'::jsonb
     where id = s.id;
  else
    update public.stores set status = 'active',
           plan = case when v_rank >= v_cur_rank then p_item else s.plan end,
           plan_status = 'active', plan_ends_at = v_ends
     where id = s.id;
  end if;

  return jsonb_build_object('id', v_id, 'reference', v_ref, 'status', 'pending', 'amount', v_amount,
                            'verify_deadline', v_deadline, 'plan_ends_at', v_ends);
end $$;
revoke all on function public.bank_transfer_request(text, text, text, text) from public, anon;
grant execute on function public.bank_transfer_request(text, text, text, text) to authenticated;

-- طلباتي + فواتيري (مدير المتجر فقط)
create or replace function public.my_bank_transfers() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_store_admin() then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', b.id, 'item', b.item, 'amount', b.amount, 'reference', b.reference,
      'status', b.status, 'created_at', b.created_at, 'receipt_path', b.receipt_path,
      'verify_deadline', b.verify_deadline, 'reject_reason', b.reject_reason,
      'invoice', case when i.id is null then null else jsonb_build_object(
        'no', i.invoice_no, 'amount', i.amount, 'net', i.net_amount, 'vat', i.vat_amount,
        'seller', i.seller_name, 'reg', i.seller_reg, 'buyer', i.buyer_name,
        'buyer_cr', i.buyer_cr, 'buyer_vat', i.buyer_vat, 'status', i.status, 'issued_at', i.issued_at) end)
      order by b.created_at desc)
    from public.bank_transfer_requests b
    left join public.subscription_invoices i on i.bank_request_id = b.id
    where b.store_id = public.my_store()), '[]'::jsonb);
end $$;
revoke all on function public.my_bank_transfers() from public, anon;
grant execute on function public.my_bank_transfers() to authenticated;

-- ============ 7) قرار المدير: فاتورة وعمولة عند التأكيد، استعادة عند الرفض (بنود 4، 7، 10) ============
create or replace function public.owner_bank_transfer_decide(p_id bigint, p_status text, p_reason text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare b record; s record; v_restore boolean;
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
  select * into s from public.stores where id = b.store_id;
  if p_status = 'confirmed' then
    insert into public.subscription_invoices(invoice_no, store_id, bank_request_id, item, amount, net_amount, vat_amount, buyer_name, buyer_cr, buyer_vat)
    values ('INV-' || lpad(nextval('public.subscription_invoice_seq')::text, 6, '0'), b.store_id, b.id, b.item, b.amount,
            round(b.amount / 1.15, 2), b.amount - round(b.amount / 1.15, 2),
            s.name, s.settings -> 'profile' ->> 'cr', s.settings -> 'profile' ->> 'vat')
    on conflict (bank_request_id) do nothing;
    perform public.aff_accrue_payment('bank', b.id, b.store_id, b.item, b.amount, b.period_start, b.period_end, b.disc_applied);
    if b.store_id is not null then
      insert into public.store_notifications(store_id, kind, title, body)
      values (b.store_id, 'system', 'تم تأكيد وصول تحويلك ✅',
              'مرجع الطلب ' || coalesce(b.reference, '') || ' — فاتورتك متاحة في «باقتك في مسار».');
    end if;
  else
    perform public.aff_void_payment('bank', b.id, 'رفض إيصال التحويل');
    if b.store_id is not null then
      v_restore := b.prev_status in ('trial','active')
        and (coalesce(b.prev_plan_ends_at, s.trial_ends_at, now() + interval '1 day') > now());
      if v_restore then
        update public.stores set status = b.prev_status, plan = coalesce(b.prev_plan, plan),
               plan_status = coalesce(b.prev_plan_status, plan_status), plan_ends_at = b.prev_plan_ends_at,
               wa_ends_at = b.prev_wa_ends_at,
               settings = case when b.prev_wa_flag is null then coalesce(settings, '{}'::jsonb) - 'wa_enabled'
                               else coalesce(settings, '{}'::jsonb) || jsonb_build_object('wa_enabled', b.prev_wa_flag = 'true') end
         where id = b.store_id;
      else
        update public.stores set status = 'suspended', plan_status = 'suspended',
               plan = coalesce(b.prev_plan, plan), plan_ends_at = b.prev_plan_ends_at,
               wa_ends_at = b.prev_wa_ends_at
         where id = b.store_id;
      end if;
      insert into public.store_notifications(store_id, kind, title, body)
      values (b.store_id, 'warn', 'لم يتم التحقق من إيصال التحويل',
              coalesce(nullif(trim(p_reason), ''), 'لم يتم التحقق من وصول المبلغ')
              || case when v_restore then ' — اشتراكك السابق ما زال ساريًا ولم يتوقف.' else ' — توقف حسابك مؤقتًا حتى تسوية الدفع، وبياناتك محفوظة.' end);
    end if;
  end if;
  return jsonb_build_object('id', p_id, 'status', p_status);
end $$;
revoke all on function public.owner_bank_transfer_decide(bigint, text, text) from public, anon;
grant execute on function public.owner_bank_transfer_decide(bigint, text, text) to authenticated;

-- استرداد بعد التأكيد: إشعار دائن + إلغاء/تسوية عمولة (بند 10)
create or replace function public.owner_bank_transfer_refund(p_id bigint, p_reason text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare b record;
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  select * into b from public.bank_transfer_requests where id = p_id and status = 'confirmed' for update;
  if not found then raise exception 'الطلب غير موجود أو ليس مؤكدًا'; end if;
  update public.bank_transfer_requests set status = 'refunded', decided_at = now(), decided_by = auth.uid(),
         reject_reason = left(coalesce(nullif(trim(p_reason), ''), 'استرداد مبلغ التحويل'), 300)
   where id = p_id;
  update public.subscription_invoices set status = 'credit_note' where bank_request_id = p_id;
  perform public.aff_void_payment('bank', b.id, 'استرداد مبلغ التحويل');
  if b.store_id is not null and b.period_end is not null then
    update public.stores set status = 'suspended', plan_status = 'suspended'
     where id = b.store_id and plan_ends_at <= b.period_end;
  end if;
  return jsonb_build_object('id', p_id, 'status', 'refunded');
end $$;
revoke all on function public.owner_bank_transfer_refund(bigint, text) from public, anon;
grant execute on function public.owner_bank_transfer_refund(bigint, text) to authenticated;

-- ============ 8) إيقاف المتجر يوقف واتساب والمنيو (بند 3) ============
create or replace function public.wa_enabled_for(p_store int) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select s.status in ('trial','active') and (
                       (s.wa_ends_at is not null and s.wa_ends_at > now())
                       or (s.plan in ('growth','pro') and coalesce(s.settings ->> 'wa_enabled', '') <> 'false')
                       or (s.settings ->> 'wa_enabled' = 'true' and s.platform = 'direct')
                       or (s.platform <> 'zid' and coalesce(s.settings ->> 'wa_enabled', '') <> 'false'
                           and coalesce((select (value #>> '{}') = 'true' from public.app_settings where key = 'wa_all'), false)))
                     from public.stores s where s.id = p_store), false)
$$;
revoke execute on function public.wa_enabled_for(int) from public, anon;
grant execute on function public.wa_enabled_for(int) to authenticated, service_role;

-- ============ 9) إنهاء الاشتراك المباشر + تنبيهات تجديد + تصعيد مهلة (بنود 2، 6) ============
create or replace function public.msar_billing_daily() returns void
language plpgsql security definer set search_path = public as $$
declare s record; b record; d int;
begin
  -- تنبيهات تجديد قبل 7 و3 و1 يوم (مرة واحدة لكل نافذة)
  for s in select * from public.stores
            where platform = 'direct' and status = 'active' and plan_ends_at is not null
              and plan_ends_at > now() and plan_ends_at <= now() + interval '7 days'
  loop
    d := ceil(extract(epoch from (s.plan_ends_at - now())) / 86400)::int;
    if d in (7, 3, 1) and not exists (
        select 1 from public.store_notifications
         where store_id = s.id and kind = 'renewal_' || d
           and created_at > s.plan_ends_at - interval '8 days') then
      insert into public.store_notifications(store_id, kind, title, body)
      values (s.id, 'renewal_' || d, 'اشتراكك ينتهي بعد ' || d || ' يوم',
              'جدّد من «باقتك في مسار» ← «الدفع بالتحويل البنكي» عشان ما تتوقف طلباتك.');
    end if;
  end loop;
  -- إنهاء المدفوع المنتهي (كان معرّفًا بلا كرون)
  perform public.direct_plan_expire();
  -- تصعيد طلبات تحويل تجاوزت مهلة يوم العمل: تنبيه مدير، ولا رفض تلقائي صامت
  for b in select * from public.bank_transfer_requests
            where status = 'pending' and verify_deadline < now() and escalated_at is null
  loop
    update public.bank_transfer_requests set escalated_at = now() where id = b.id;
    insert into public.owner_alerts(kind, title, body, ref_id)
    values ('bank_overdue', 'طلب تحويل تجاوز مهلة التحقق (يوم عمل)',
            'المرجع: ' || coalesce(b.reference, b.id::text) || ' · المبلغ: ' || b.amount || ' ر.س — راجعه من لوحة المدير.', b.id);
  end loop;
end $$;
revoke all on function public.msar_billing_daily() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from cron.job where jobname = 'msar-billing-daily') then perform cron.unschedule('msar-billing-daily'); end if;
  perform cron.schedule('msar-billing-daily', '17 * * * *', 'select public.msar_billing_daily()');
exception when others then null; end $$;

-- ============ 10) عمر المسوّق 18 خادميًا (بند 12) ============
create or replace function public.aff_update(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare bd date; aid bigint;
begin
  if auth.uid() is null then raise exception 'سجّل دخول أولاً'; end if;
  if p ? 'bank_name' or p ? 'account_name' or p ? 'iban' then
    select id into aid from public.affiliates where user_id = auth.uid();
    if aid is null or not exists (select 1 from public.aff_agreement_acceptances
        where affiliate_id = aid and version = '1.0'
          and sha256 = 'e6daff7a36128e4eafbad94f834930ef5faa6835c09c53c8650859fcb3ff30a3') then
      raise exception 'وقّع اتفاقية المسوّق أولاً من الإعدادات ← اتفاقية المسوّق';
    end if;
    if coalesce((p ->> 'bank_access_confirmed')::boolean, false) is not true then
      raise exception 'لازم تأكد أنك تستطيع الوصول إلى عمولتك بعد إيداعها في هذا الحساب';
    end if;
  end if;
  if p ? 'birth_date' and coalesce(p ->> 'birth_date', '') <> '' then
    bd := (p ->> 'birth_date')::date;
    if bd > current_date - interval '18 years' or bd < date '1930-01-01' then
      raise exception 'برنامج المسوّقين لمن أتم 18 سنة';
    end if;
  end if;
  update public.affiliates set
    name         = case when length(trim(coalesce(p ->> 'name', ''))) >= 2 then left(trim(p ->> 'name'), 80) else name end,
    phone        = case when p ? 'phone' then left(nullif(regexp_replace(coalesce(p ->> 'phone', ''), '[^\\d+]', '', 'g'), ''), 16) else phone end,
    city         = case when p ? 'city' then left(nullif(trim(p ->> 'city'), ''), 60) else city end,
    country      = case when p ? 'country' then left(nullif(trim(p ->> 'country'), ''), 60) else country end,
    gender       = case when p ->> 'gender' in ('m','f') then p ->> 'gender' else gender end,
    birth_date   = case when bd is not null then bd else birth_date end,
    channel      = case when p ? 'channel' then left(nullif(trim(p ->> 'channel'), ''), 60) else channel end,
    bank_name    = case when p ? 'bank_name' then left(nullif(trim(p ->> 'bank_name'), ''), 60) else bank_name end,
    account_name = case when p ? 'account_name' then left(nullif(trim(p ->> 'account_name'), ''), 80) else account_name end,
    bank_access_confirmed_at = case when p ? 'iban' then now() else bank_access_confirmed_at end,
    iban         = case when p ? 'iban' then left(nullif(upper(regexp_replace(coalesce(p ->> 'iban', ''), '\s', '', 'g')), ''), 34) else iban end
  where user_id = auth.uid();
end $$;
revoke all on function public.aff_update(jsonb) from public, anon;
grant execute on function public.aff_update(jsonb) to authenticated;

drop function if exists public.aff_register(text, text, text, text);
create or replace function public.aff_register(p_name text, p_slug text, p_phone text default null,
  p_channel text default null, p_birth_date date default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare chk jsonb; r public.affiliates; em text;
begin
  if auth.uid() is null then raise exception 'سجّل دخول أولاً'; end if;
  select * into r from public.affiliates where user_id = auth.uid();
  if found then return jsonb_build_object('ok', true, 'slug', r.slug, 'existing', true); end if;
  if p_birth_date is null or p_birth_date > current_date - interval '18 years' then
    raise exception 'برنامج المسوّقين لمن أتم 18 سنة';
  end if;
  if length(trim(coalesce(p_name, ''))) < 2 then raise exception 'اكتب اسمك'; end if;
  chk := public.aff_slug_ok(p_slug);
  if not (chk ->> 'ok')::boolean then raise exception '%', chk ->> 'error'; end if;
  select email into em from auth.users where id = auth.uid();
  insert into public.affiliates(user_id, slug, name, phone, email, channel, birth_date)
  values (auth.uid(), chk ->> 'slug', left(trim(p_name), 80),
          left(nullif(regexp_replace(coalesce(p_phone, ''), '[^\\d+]', '', 'g'), ''), 16), em, left(p_channel, 60), p_birth_date)
  returning * into r;
  return jsonb_build_object('ok', true, 'slug', r.slug);
end $$;
revoke all on function public.aff_register(text, text, text, text, date) from public, anon;
grant execute on function public.aff_register(text, text, text, text, date) to authenticated;

-- حالة خصم الإحالة بأشهر مدفوعة متبقية (بند 11)
create or replace function public.my_aff_status() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('linked', r.store_id is not null, 'name', a.name, 'platform', s.platform,
    'disc_pct', r.disc_pct, 'disc_months', r.disc_months,
    'disc_used', coalesce(r.disc_used, 0),
    'disc_remaining', greatest(coalesce(r.disc_months, 0) - coalesce(r.disc_used, 0), 0),
    'zid_coupon', coalesce(public.aff_cfg() ->> 'zid_coupon', ''),
    'offer_pct', coalesce((public.aff_cfg() ->> 'disc_pct')::numeric, 0), 'offer_months', coalesce((public.aff_cfg() ->> 'disc_months')::int, 0),
    'can_claim', r.store_id is null and coalesce(s.installed_at, s.created_at) > now() - make_interval(days => coalesce((public.aff_cfg() ->> 'claim_days')::int, 45)))
    from public.stores s
    left join public.aff_referrals r on r.store_id = s.id
    left join public.affiliates a on a.id = r.affiliate_id
   where s.id = public.my_store()
$$;
revoke all on function public.my_aff_status() from public, anon;
grant execute on function public.my_aff_status() to authenticated;

select 'msar migration 060 ok';
