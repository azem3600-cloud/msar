-- 070_suggestions.sql — اقتراحات العملاء من المساعد الذكي [مدار v120]
create table if not exists public.suggestions (
  id bigint generated always as identity primary key,
  source text not null default 'عميل من المساعد الذكي',
  title text not null,
  details text,
  store_id int,
  store_name text,
  user_id uuid,
  user_name text,
  user_role text,
  conv text,
  transcript text,
  status text not null default 'new',
  created_at timestamptz not null default now()
);
alter table public.suggestions enable row level security;
-- لا سياسات عميل: الوصول عبر RPC المدير فقط، والإدخال من دالة support بمفتاح الخدمة
create or replace function public.owner_suggestions(p_status text default null)
returns setof public.suggestions language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  return query select * from public.suggestions s
   where (p_status is null or p_status = 'all' or s.status = p_status)
   order by s.created_at desc limit 500;
end $$;
create or replace function public.owner_suggestion_update(p_id bigint, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  if p_status not in ('new','reviewing','planned','done','rejected') then raise exception 'حالة غير معروفة'; end if;
  update public.suggestions set status = p_status where id = p_id;
end $$;
revoke all on function public.owner_suggestions(text) from public, anon;
revoke all on function public.owner_suggestion_update(bigint, text) from public, anon;
grant execute on function public.owner_suggestions(text) to authenticated;
grant execute on function public.owner_suggestion_update(bigint, text) to authenticated;
-- تحديث قاعدة معرفة المساعد المحفوظة إن وجدت: إزالة نفي الشامل وتحديث باقة الربط
update public.site_content
   set data = jsonb_set(data, '{text}', to_jsonb(
     replace(replace(coalesce(data->>'text',''),
       'باقة الربط والتجهيز مجاناً', 'باقة الربط والتجهيز بخصم 50%: 856.75 ريالاً شامل الضريبة بدل 1,713.50 — المتبقي: 3 متاجر'),
       'لا يرتبط بالشامل', 'يرتبط بتكامل توصيل مع الشامل')), updated_at = now()
 where key = 'support_kb';
select 'msar migration 070 ok';
