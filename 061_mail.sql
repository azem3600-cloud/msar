-- v103 [مدار]: ربط بريد info@msarpro.com (Hostinger) بالمنصة
-- الرسائل واردة/صادرة محفوظة دائمًا ومرتبطة بطلبات التواصل (site_leads).
-- كلمة مرور الصندوق في mail_settings: RLS بلا سياسات وسحب صلاحيات العميل،
-- تُقرأ فقط من Edge Function mail بمفتاح الخدمة ولا تُعاد للواجهة أبدًا.

create table if not exists public.mail_settings (
  id           int primary key check (id = 1),
  smtp_host    text not null default 'smtp.hostinger.com',
  smtp_port    int  not null default 465,
  imap_host    text not null default 'imap.hostinger.com',
  imap_port    int  not null default 993,
  username     text not null default 'info@msarpro.com',
  password     text,
  last_uid     bigint not null default 0,
  uid_validity bigint,
  updated_at   timestamptz not null default now()
);
insert into public.mail_settings (id) values (1) on conflict (id) do nothing;
alter table public.mail_settings enable row level security;
revoke all on public.mail_settings from anon, authenticated;

create table if not exists public.mail_messages (
  id                 bigserial primary key,
  direction          text not null check (direction in ('in','out')),
  contact_request_id bigint references public.site_leads(id) on delete set null,
  from_addr          text not null,
  to_addr            text not null,
  subject            text not null default '',
  body_text          text not null default '',
  body_html          text,
  message_id         text unique,
  in_reply_to        text,
  thread_key         text not null,
  imap_uid           bigint,
  seen               boolean not null default false,
  created_at         timestamptz not null default now()
);
create index if not exists mail_messages_thread_idx on public.mail_messages (thread_key, created_at);
create index if not exists mail_messages_lead_idx on public.mail_messages (contact_request_id, created_at);
create index if not exists mail_messages_created_idx on public.mail_messages (created_at desc);
alter table public.mail_messages enable row level security;
revoke all on public.mail_messages from anon, authenticated;

create or replace function public.owner_mail_list(p_limit int default 200, p_q text default null, p_direction text default null)
returns setof public.mail_messages
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  return query select * from public.mail_messages m
   where (p_direction is null or p_direction = 'all' or m.direction = p_direction)
     and (p_q is null or p_q = '' or m.subject ilike '%' || p_q || '%'
          or m.from_addr ilike '%' || p_q || '%' or m.to_addr ilike '%' || p_q || '%'
          or m.body_text ilike '%' || p_q || '%')
   order by m.created_at desc, m.id desc
   limit least(coalesce(p_limit, 200), 1000);
end $$;

create or replace function public.owner_mail_thread(p_thread_key text default null, p_lead bigint default null)
returns setof public.mail_messages
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  return query select * from public.mail_messages m
   where (p_thread_key is not null and m.thread_key = p_thread_key)
      or (p_lead is not null and m.contact_request_id = p_lead)
   order by m.created_at asc, m.id asc;
end $$;

create or replace function public.owner_mail_mark_seen(p_ids bigint[])
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  update public.mail_messages set seen = true where id = any(p_ids) and direction = 'in';
end $$;

-- إعدادات البريد للواجهة: بلا كلمة المرور أبدًا، فقط هل هي محفوظة
create or replace function public.owner_mail_settings_get()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s public.mail_settings;
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  select * into s from public.mail_settings where id = 1;
  return jsonb_build_object(
    'smtp_host', s.smtp_host, 'smtp_port', s.smtp_port,
    'imap_host', s.imap_host, 'imap_port', s.imap_port,
    'username', s.username, 'has_password', coalesce(s.password, '') <> '',
    'last_uid', s.last_uid, 'updated_at', s.updated_at);
end $$;

create or replace function public.owner_mail_save_settings(p jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  update public.mail_settings set
    smtp_host = coalesce(nullif(trim(p->>'smtp_host'), ''), smtp_host),
    smtp_port = coalesce(nullif(p->>'smtp_port', '')::int, smtp_port),
    imap_host = coalesce(nullif(trim(p->>'imap_host'), ''), imap_host),
    imap_port = coalesce(nullif(p->>'imap_port', '')::int, imap_port),
    username  = coalesce(nullif(trim(p->>'username'), ''), username),
    password  = case when coalesce(p->>'password', '') <> '' then p->>'password' else password end,
    updated_at = now()
  where id = 1;
  return public.owner_mail_settings_get();
end $$;

grant execute on function public.owner_mail_list(int, text, text) to authenticated;
grant execute on function public.owner_mail_thread(text, bigint) to authenticated;
grant execute on function public.owner_mail_mark_seen(bigint[]) to authenticated;
grant execute on function public.owner_mail_settings_get() to authenticated;
grant execute on function public.owner_mail_save_settings(jsonb) to authenticated;

select 'msar migration 061 ok';
