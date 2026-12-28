-- 057_aff_agreement.sql — اتفاقية المسوّق بالعمولة v1.0: توقيع إلكتروني + قفل الصرف قبل التوقيع
-- [مدار v99] قابلة لإعادة التشغيل. RLS مفعلة بلا سياسات: الوصول عبر الدوال فقط.

create table if not exists public.aff_agreement_acceptances (
  id           bigserial primary key,
  affiliate_id bigint not null references public.affiliates(id) on delete cascade,
  version      text not null,
  sha256       text not null,
  signed_name  text not null,
  accepted_at  timestamptz not null default now(),
  unique (affiliate_id, version)
);
alter table public.aff_agreement_acceptances enable row level security;
alter table public.affiliates add column if not exists bank_access_confirmed_at timestamptz;

-- توقيع الاتفاقية (الإصدار والبصمة ثابتان هنا حتى لا يُوقَّع نص مختلف)
create or replace function public.aff_sign_agreement(p_version text, p_sha256 text, p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare aid bigint; r public.aff_agreement_acceptances;
begin
  if auth.uid() is null then raise exception 'سجّل دخول أولاً'; end if;
  if p_version <> '1.0' or lower(coalesce(p_sha256,'')) <> 'e6daff7a36128e4eafbad94f834930ef5faa6835c09c53c8650859fcb3ff30a3' then
    raise exception 'إصدار الاتفاقية غير مطابق، حدّث الصفحة وحاول مرة ثانية';
  end if;
  if length(trim(coalesce(p_name,''))) < 3 or position(' ' in trim(p_name)) = 0 then raise exception 'اكتب اسمك الكامل'; end if;
  select id into aid from public.affiliates where user_id = auth.uid();
  if aid is null then raise exception 'حساب المسوّق غير موجود'; end if;
  insert into public.aff_agreement_acceptances(affiliate_id, version, sha256, signed_name)
  values (aid, '1.0', lower(p_sha256), left(trim(p_name), 80))
  on conflict (affiliate_id, version) do nothing;
  select * into r from public.aff_agreement_acceptances where affiliate_id = aid and version = '1.0';
  return jsonb_build_object('ok', true, 'version', r.version, 'signed_name', r.signed_name, 'accepted_at', r.accepted_at);
end $$;
revoke all on function public.aff_sign_agreement(text, text, text) from public, anon;
grant execute on function public.aff_sign_agreement(text, text, text) to authenticated;

-- حفظ بيانات السحب: مقفل خادميًا قبل التوقيع وقبل إقرار الوصول للحساب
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
    if bd > current_date - interval '15 years' or bd < date '1930-01-01' then raise exception 'تاريخ الميلاد غير صحيح'; end if;
  end if;
  update public.affiliates set
    name         = case when length(trim(coalesce(p ->> 'name', ''))) >= 2 then left(trim(p ->> 'name'), 80) else name end,
    phone        = case when p ? 'phone' then left(nullif(regexp_replace(coalesce(p ->> 'phone', ''), '[^\d+]', '', 'g'), ''), 16) else phone end,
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

-- لوحة المسوّق: حالة الاتفاقية
create or replace function public.aff_me() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare a public.affiliates; c jsonb := public.aff_cfg(); pct numeric; d jsonb;
begin
  if auth.uid() is null then return null; end if;
  select * into a from public.affiliates where user_id = auth.uid();
  if not found then return jsonb_build_object('registered', false); end if;
  pct := coalesce(a.pct, (c ->> 'pct')::numeric, 30);
  d := public.aff_disc(a.id);
  return jsonb_build_object(
    'registered', true,
    'me', jsonb_build_object('id', a.id, 'slug', a.slug, 'name', a.name, 'phone', a.phone, 'email', a.email, 'city', a.city, 'country', a.country,
                             'gender', a.gender, 'birth_date', a.birth_date, 'channel', a.channel,
                             'bank_name', a.bank_name, 'account_name', a.account_name, 'iban', a.iban, 'bank_access_confirmed_at', a.bank_access_confirmed_at, 'status', a.status, 'created_at', a.created_at),
    'cfg', jsonb_build_object('pct', pct, 'months', coalesce((c ->> 'months')::int, 0), 'hold_days', coalesce((c ->> 'hold_days')::int, 30),
                              'min_payout', coalesce((c ->> 'min_payout')::numeric, 100), 'prices', c -> 'prices',
                              'disc_pct', (d ->> 'pct')::numeric, 'disc_months', (d ->> 'months')::int, 'zid_coupon', coalesce(c ->> 'zid_coupon', '')),
    'clicks', jsonb_build_object(
        'total', coalesce((select sum(n) from public.aff_clicks where affiliate_id = a.id), 0),
        'd30',   coalesce((select sum(n) from public.aff_clicks where affiliate_id = a.id and day > current_date - 30), 0),
        'days',  coalesce((select jsonb_agg(jsonb_build_object('d', dd::date, 'n', coalesce(k.n, 0)) order by dd)
                             from generate_series(current_date - 29, current_date, interval '1 day') dd
                             left join public.aff_clicks k on k.affiliate_id = a.id and k.day = dd::date), '[]'::jsonb)),
    'refs', coalesce((select jsonb_agg(jsonb_build_object(
        'name', s.name, 'platform', s.platform, 'plan', coalesce(s.plan, case when s.platform = 'direct' then 'direct' end),
        'status', s.status, 'joined', r.created_at, 'source', r.source,
        'monthly', case when s.status = 'active' then round(public.aff_net_price(s.platform, s.plan, r.disc_pct, r.disc_months, r.created_at) * pct / 100, 2) else 0 end,
        'disc_until', case when r.disc_pct > 0 and r.disc_months > 0 and now() < r.created_at + make_interval(months => r.disc_months) then r.created_at + make_interval(months => r.disc_months) end,
        'earned', coalesce((select sum(e.amount) from public.aff_earnings e where e.store_id = s.id and e.affiliate_id = a.id and e.status <> 'void'), 0))
        order by r.created_at desc)
      from public.aff_referrals r join public.stores s on s.id = r.store_id where r.affiliate_id = a.id), '[]'::jsonb),
    'months', coalesce((select jsonb_agg(x order by x ->> 'm' desc) from (
        select jsonb_build_object('m', month, 'amount', sum(amount), 'stores', count(*),
               'status', case when bool_and(status = 'paid') then 'paid' when bool_or(status = 'pending') then 'pending' else 'approved' end) x
          from public.aff_earnings where affiliate_id = a.id and status <> 'void' group by month) q), '[]'::jsonb),
    'totals', jsonb_build_object(
        'pending',  coalesce((select sum(amount) from public.aff_earnings where affiliate_id = a.id and status = 'pending'), 0),
        'approved', coalesce((select sum(amount) from public.aff_earnings where affiliate_id = a.id and status = 'approved'), 0),
        'paid',     coalesce((select sum(amount) from public.aff_earnings where affiliate_id = a.id and status = 'paid'), 0)),
    'payouts', coalesce((select jsonb_agg(jsonb_build_object('amount', amount, 'ref', ref, 'at', created_at) order by created_at desc)
                           from public.aff_payouts where affiliate_id = a.id), '[]'::jsonb),
    'tickets', public.aff_tickets_of(a.id, false),
    'agreement', (select jsonb_build_object('version', x.version, 'sha256', x.sha256, 'signed_name', x.signed_name, 'accepted_at', x.accepted_at)
                    from public.aff_agreement_acceptances x where x.affiliate_id = a.id and x.version = '1.0'));
end $$;
revoke all on function public.aff_me() from public, anon;
grant execute on function public.aff_me() to authenticated;

-- صرف المدير: مقفل خادميًا قبل توقيع الإصدار الحالي وإقرار الوصول وبيانات الحساب
create or replace function public.owner_aff_pay(p_id bigint, p_ref text default null) returns numeric
language plpgsql security definer set search_path = public as $$
declare amt numeric; pid bigint; a public.affiliates;
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  select * into a from public.affiliates where id = p_id;
  if not found then raise exception 'المسوّق غير موجود'; end if;
  if not exists (select 1 from public.aff_agreement_acceptances
      where affiliate_id = p_id and version = '1.0'
        and sha256 = 'e6daff7a36128e4eafbad94f834930ef5faa6835c09c53c8650859fcb3ff30a3') then
    raise exception 'المسوّق ما وقّع اتفاقية المسوّق v1.0 بعد — الصرف مقفل';
  end if;
  if a.iban is null or a.bank_access_confirmed_at is null then
    raise exception 'بيانات السحب أو إقرار الوصول للحساب ناقصة — الصرف مقفل';
  end if;
  select coalesce(sum(amount), 0) into amt from public.aff_earnings where affiliate_id = p_id and status = 'approved';
  if amt <= 0 then raise exception 'ما فيه مبالغ جاهزة للصرف'; end if;
  insert into public.aff_payouts(affiliate_id, amount, ref) values (p_id, amt, left(p_ref, 120)) returning id into pid;
  update public.aff_earnings set status = 'paid', paid_at = now(), payout_id = pid where affiliate_id = p_id and status = 'approved';
  return amt;
end $$;
revoke all on function public.owner_aff_pay(bigint, text) from public, anon;
grant execute on function public.owner_aff_pay(bigint, text) to authenticated;

select 'msar migration 057 ok';
