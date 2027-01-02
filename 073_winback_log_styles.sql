-- 073_winback_log_styles.sql — سجل إرسال واضح + أساليب + فتح/ضغط [مدار v126]
alter table public.winback_sends add column if not exists subject text;
alter table public.winback_sends add column if not exists style text not null default 'official';
alter table public.winback_sends add column if not exists body_html text;
alter table public.winback_sends add column if not exists body_text text;
alter table public.winback_sends add column if not exists is_test boolean not null default false;
alter table public.winback_sends add column if not exists opened_at timestamptz;
alter table public.winback_sends add column if not exists open_count int not null default 0;
alter table public.winback_sends add column if not exists clicked_at timestamptz;
alter table public.winback_sends add column if not exists click_count int not null default 0;
-- تعبئة السجل القديم من نسخة صندوق البريد إن وجدت
update public.winback_sends w set subject=m.subject, body_html=m.body_html, body_text=m.body_text
from public.mail_messages m
where w.subject is null and m.direction='out' and lower(m.to_addr)=lower(w.email)
  and m.thread_key='winback-'||w.store_id||'-'||w.template_slug;
create or replace function public.owner_winback_overview() returns jsonb
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_owner() then raise exception 'غير مصرح'; end if;
 return jsonb_build_object(
  'templates', coalesce((select jsonb_agg(to_jsonb(t) order by t.sort,t.slug) from public.winback_templates t),'[]'::jsonb),
  'sends', coalesce((select jsonb_agg(to_jsonb(x) order by x.sent_at desc) from (
    select w.*, coalesce(t.name,w.template_slug) template_name
    from public.winback_sends w left join public.winback_templates t on t.slug=w.template_slug
    order by w.sent_at desc limit 500) x),'[]'::jsonb),
  'feedback', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select * from public.winback_feedback order by created_at desc limit 100) x),'[]'::jsonb),
  'optout', coalesce((select jsonb_agg(store_id) from public.winback_optout),'[]'::jsonb),
  'counts30', coalesce((select jsonb_object_agg(store_id::text,n) from (select store_id,count(*) n from public.winback_sends where status='sent' and sent_at>now()-interval '30 days' group by store_id) q),'{}'::jsonb));
end $$;
revoke all on function public.owner_winback_overview() from public,anon;
grant execute on function public.owner_winback_overview() to authenticated;
select 'msar migration 073 ok';
