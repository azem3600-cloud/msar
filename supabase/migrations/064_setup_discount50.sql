-- 064_setup_discount50.sql — باقة الربط والتجهيز بخصم 50% [مدار v110]
-- السعر الأصلي 1,713.50 شامل الضريبة، وسعر العرض 856.75 لمن سُجّلت له مطالبة
-- granted_discount50. الممنوح مجانًا سابقًا (granted_free) يبقى على عرضه ولا يُعاد تسعيره.
-- قابلة لإعادة التشغيل.

update public.app_settings
   set value = coalesce(value, '{}'::jsonb) || jsonb_build_object(
     'setup', 1713.50,
     'setup_discount_pct', 50,
     'setup_discounted', 856.75,
     'setup_slots_total', 3)
 where key = 'pricing';

insert into public.app_settings(key, value) values ('pricing',
  '{"whatsapp":90.85,"starter":86.25,"growth":149.50,"pro":316.25,"setup":1713.50,
    "setup_discount_pct":50,"setup_discounted":856.75,"setup_slots_total":3,
    "intro":{"starter":69,"growth":89.70,"pro":253},"intro_months":3}'::jsonb)
on conflict (key) do nothing;

-- مبلغ التحويل الخادمي: خصم الباقة 50% لحامل المطالبة فقط، وباقي المنطق كما في 060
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
  if p_item = 'setup'
     and coalesce(s.settings -> 'setup_package' ->> 'status', '') = 'granted_discount50' then
    disc := 50;
  elsif p_item <> 'setup' then
    select * into r from public.aff_referrals where store_id = p_store;
    if found and coalesce(r.disc_pct, 0) > 0 and coalesce(r.disc_used, 0) < coalesce(r.disc_months, 0) then
      disc := r.disc_pct;
    end if;
  end if;
  amount := round(base * (1 - disc / 100), 2);
  return jsonb_build_object('item', p_item, 'base', base, 'intro', intro,
    'disc_pct', disc, 'amount', amount, 'platform', s.platform, 'plan', s.plan, 'status', s.status,
    'setup_discount50', p_item = 'setup' and disc = 50);
end $$;
revoke all on function public.msar_bank_quote(int, text) from public, anon, authenticated;

-- بيانات التحويل: إظهار حالة خصم الباقة للواجهة مع إبقاء setup_free للممنوح سابقًا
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
    'setup_free', coalesce(s.settings -> 'setup_package' ->> 'status', '') = 'granted_free',
    'setup_discount50', coalesce(s.settings -> 'setup_package' ->> 'status', '') = 'granted_discount50',
    'setup_fee_sar', case coalesce(s.settings -> 'setup_package' ->> 'status', '')
      when 'granted_discount50' then 856.75 else 1713.50 end);
end $$;
revoke all on function public.bank_transfer_details() from public, anon;
grant execute on function public.bank_transfer_details() to authenticated;

-- تنظيف أي نص قديم محفوظ في محتوى الموقع حتى لا يطغى على الافتراضي الجديد
update public.site_content
   set data = replace(replace(replace(replace(replace(replace(replace(replace(
       data::text,
       'باقة الربط والتجهيز مجاناً لفترة محدودة — المتبقي: 3 متاجر',
       'باقة الربط والتجهيز بخصم 50%: 856.75 ريالاً لفترة محدودة — المتبقي: 3 متاجر'),
       'باقة الربط والتجهيز مجانًا لفترة محدودة — المتبقي: 3 متاجر',
       'باقة الربط والتجهيز بخصم 50%: 856.75 ريالاً لفترة محدودة — المتبقي: 3 متاجر'),
       'وهي مجاناً لفترة محدودة — المتبقي: 3 متاجر',
       'وهي بخصم 50% لفترة محدودة: 856.75 ريالاً بدل 1,713.50 — المتبقي: 3 متاجر'),
       'حالياً هي مجاناً لفترة محدودة — المتبقي: 3 متاجر',
       'حالياً هي بخصم 50% لفترة محدودة: 856.75 ريالاً بدل 1,713.50 — المتبقي: 3 متاجر'),
       'Free Link & Setup Package for a limited time — 3 stores left',
       'Link & Setup Package 50% off: SAR 856.75 for a limited time — 3 stores left'),
       'currently free for a limited time — 3 stores left',
       'currently 50% off for a limited time: SAR 856.75 instead of SAR 1,713.50 — 3 stores left'),
       'توفّر 1,713.50 ريالاً', 'توفّر 856.75 ريالاً'),
       'save SAR 1,713.50', 'save SAR 856.75')::jsonb,
       updated_at = now()
 where data::text like '%باقة الربط والتجهيز%مجان%'
    or data::text like '%Link & Setup Package%free%';

select 'msar migration 064 ok';
