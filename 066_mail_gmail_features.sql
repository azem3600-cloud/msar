-- v112 [مدار]: مميزات Gmail الكاملة لصندوق بريد مسار برو
alter table public.mail_messages add column if not exists important boolean not null default false;
alter table public.mail_messages add column if not exists muted boolean not null default false;
alter table public.mail_messages add column if not exists trashed boolean not null default false;
alter table public.mail_messages add column if not exists spam boolean not null default false;
alter table public.mail_messages add column if not exists snoozed_until timestamptz;
alter table public.mail_messages add column if not exists labels text[] not null default '{}';
alter table public.mail_messages add column if not exists cc_addr text;
alter table public.mail_messages add column if not exists bcc_addr text;
alter table public.mail_messages add column if not exists attachments jsonb not null default '[]'::jsonb;
alter table public.mail_messages add column if not exists raw_headers text;
alter table public.mail_settings add column if not exists prefs jsonb not null default '{}'::jsonb;

create table if not exists public.mail_labels(
  id bigserial primary key, name text not null unique, color text not null default '#1a73e8',
  created_at timestamptz not null default now());
create table if not exists public.mail_drafts(
  id bigserial primary key, to_addr text not null default '', cc_addr text, bcc_addr text,
  subject text not null default '', body_text text not null default '',
  template text, button jsonb, thread_key text, in_reply_to text,
  contact_request_id bigint, attachments jsonb not null default '[]'::jsonb,
  scheduled_at timestamptz, status text not null default 'draft' check(status in ('draft','scheduled','sent','failed')),
  updated_at timestamptz not null default now(), created_at timestamptz not null default now());
create table if not exists public.mail_filters(
  id bigserial primary key, match_from text, match_subject text,
  action text not null check(action in ('label','archive','trash','spam','block','important','read')),
  label text, created_at timestamptz not null default now());
alter table public.mail_labels enable row level security;
alter table public.mail_drafts enable row level security;
alter table public.mail_filters enable row level security;
revoke all on public.mail_labels, public.mail_drafts, public.mail_filters from anon, authenticated;

-- قائمة ببحث متقدم: from: to: subject: label: has:attachment is:unread|read|starred|important
-- after:YYYY-MM-DD before:YYYY-MM-DD + نص حر؛ وتصنيفات: in/out/starred/archived/important/
-- snoozed/trash/spam/all/label:NAME/tab:primary|social|promotions|updates
create or replace function public.owner_mail_list(p_limit int default 200, p_q text default null, p_direction text default null)
returns setof public.mail_messages
language plpgsql stable security definer set search_path = public as $$
declare q text := coalesce(p_q,''); tok text; free text := '';
  f_from text; f_to text; f_subject text; f_label text; f_after date; f_before date;
  f_unread boolean; f_attach boolean; f_star boolean; f_imp boolean;
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  for tok in select unnest(regexp_split_to_array(q, '\s+')) loop
    if tok ilike 'from:%' then f_from := substr(tok,6);
    elsif tok ilike 'to:%' then f_to := substr(tok,4);
    elsif tok ilike 'subject:%' then f_subject := substr(tok,9);
    elsif tok ilike 'label:%' then f_label := substr(tok,7);
    elsif tok ilike 'after:%' then begin f_after := substr(tok,7)::date; exception when others then null; end;
    elsif tok ilike 'before:%' then begin f_before := substr(tok,8)::date; exception when others then null; end;
    elsif lower(tok)='has:attachment' then f_attach := true;
    elsif lower(tok)='is:unread' then f_unread := true;
    elsif lower(tok)='is:read' then f_unread := false;
    elsif lower(tok)='is:starred' then f_star := true;
    elsif lower(tok)='is:important' then f_imp := true;
    elsif tok <> '' then free := free || ' ' || tok; end if;
  end loop;
  free := trim(free);
  return query select * from public.mail_messages m
   where (case
     when p_direction = 'trash' then m.trashed
     when p_direction = 'spam' then m.spam and not m.trashed
     when p_direction = 'starred' then m.starred and not m.archived and not m.trashed and not m.spam
     when p_direction = 'archived' then m.archived and not m.trashed
     when p_direction = 'important' then m.important and not m.trashed and not m.spam
     when p_direction = 'snoozed' then m.snoozed_until is not null and m.snoozed_until > now() and not m.trashed
     when p_direction like 'label:%' then substr(p_direction,7) = any(m.labels) and not m.trashed
     when p_direction = 'tab:social' then m.direction='in' and not m.archived and not m.trashed and not m.spam
        and m.from_addr ~* '(facebook|instagram|twitter|linkedin|youtube|tiktok|threads)'
     when p_direction = 'tab:promotions' then m.direction='in' and not m.archived and not m.trashed and not m.spam
        and (m.from_addr ~* '(no-?reply|newsletter|marketing|promo|offers)' or m.subject ~* '(خصم|عرض|تخفيض|sale|discount|offer)')
     when p_direction = 'tab:updates' then m.direction='in' and not m.archived and not m.trashed and not m.spam
        and m.from_addr ~* '(notification|alert|updates|support|billing|invoice|receipt)'
     when p_direction = 'tab:primary' then m.direction='in' and not m.archived and not m.trashed and not m.spam and not m.muted
        and (m.snoozed_until is null or m.snoozed_until <= now())
     when p_direction in ('in','out') then m.direction = p_direction and not m.archived and not m.trashed and not m.spam
        and (p_direction='out' or ((m.snoozed_until is null or m.snoozed_until <= now()) and not m.muted))
     else not m.archived and not m.trashed and not m.spam end)
     and (f_from is null or m.from_addr ilike '%'||f_from||'%')
     and (f_to is null or m.to_addr ilike '%'||f_to||'%' or coalesce(m.cc_addr,'') ilike '%'||f_to||'%')
     and (f_subject is null or m.subject ilike '%'||f_subject||'%')
     and (f_label is null or f_label = any(m.labels))
     and (f_after is null or m.created_at >= f_after)
     and (f_before is null or m.created_at < f_before + 1)
     and (f_unread is null or (m.direction='in' and m.seen = not f_unread))
     and (f_attach is null or jsonb_array_length(coalesce(m.attachments,'[]'::jsonb)) > 0)
     and (f_star is null or m.starred)
     and (f_imp is null or m.important)
     and (free = '' or m.subject ilike '%'||free||'%' or m.from_addr ilike '%'||free||'%'
          or m.to_addr ilike '%'||free||'%' or m.body_text ilike '%'||free||'%')
   order by m.created_at desc, m.id desc
   limit least(coalesce(p_limit, 200), 1000);
end $$;

create or replace function public.owner_mail_update(p_ids bigint[], p_action text, p_arg text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  if p_action='star' then update public.mail_messages set starred=true where id=any(p_ids);
  elsif p_action='unstar' then update public.mail_messages set starred=false where id=any(p_ids);
  elsif p_action='archive' then update public.mail_messages set archived=true where id=any(p_ids);
  elsif p_action='unarchive' then update public.mail_messages set archived=false where id=any(p_ids);
  elsif p_action='read' then update public.mail_messages set seen=true where id=any(p_ids);
  elsif p_action='unread' then update public.mail_messages set seen=false where id=any(p_ids) and direction='in';
  elsif p_action='important' then update public.mail_messages set important=true where id=any(p_ids);
  elsif p_action='unimportant' then update public.mail_messages set important=false where id=any(p_ids);
  elsif p_action='mute' then update public.mail_messages set muted=true, seen=true
     where thread_key in (select thread_key from public.mail_messages where id=any(p_ids));
  elsif p_action='unmute' then update public.mail_messages set muted=false
     where thread_key in (select thread_key from public.mail_messages where id=any(p_ids));
  elsif p_action='trash' then update public.mail_messages set trashed=true where id=any(p_ids);
  elsif p_action='restore' then update public.mail_messages set trashed=false, spam=false where id=any(p_ids);
  elsif p_action='spam' then update public.mail_messages set spam=true, archived=false where id=any(p_ids);
  elsif p_action='not_spam' then update public.mail_messages set spam=false where id=any(p_ids);
  elsif p_action='snooze' then update public.mail_messages set snoozed_until=p_arg::timestamptz, seen=true where id=any(p_ids);
  elsif p_action='unsnooze' then update public.mail_messages set snoozed_until=null where id=any(p_ids);
  elsif p_action='label' then update public.mail_messages
     set labels=(select array(select distinct unnest(labels || array[p_arg]))) where id=any(p_ids);
  elsif p_action='unlabel' then update public.mail_messages set labels=array_remove(labels,p_arg) where id=any(p_ids);
  elsif p_action='delete' then delete from public.mail_messages where id=any(p_ids);
  else raise exception 'إجراء غير معروف'; end if;
end $$;

create or replace function public.owner_mail_counts() returns jsonb
language plpgsql stable security definer set search_path=public as $$
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  return jsonb_build_object(
    'unread',(select count(*) from public.mail_messages where direction='in' and not seen and not archived and not trashed and not spam and not muted and (snoozed_until is null or snoozed_until<=now())),
    'drafts',(select count(*) from public.mail_drafts where status='draft'),
    'scheduled',(select count(*) from public.mail_drafts where status='scheduled'),
    'spam',(select count(*) from public.mail_messages where spam and not trashed),
    'trash',(select count(*) from public.mail_messages where trashed));
end $$;

create or replace function public.owner_mail_labels() returns setof public.mail_labels
language plpgsql stable security definer set search_path=public as $$
begin if not public.is_owner() then raise exception 'غير مصرح'; end if;
  return query select * from public.mail_labels order by name; end $$;
create or replace function public.owner_mail_label_save(p_id bigint, p_name text, p_color text)
returns bigint language plpgsql security definer set search_path=public as $$
declare v_id bigint;
begin if not public.is_owner() then raise exception 'غير مصرح'; end if;
  if p_id is null then insert into public.mail_labels(name,color) values(trim(p_name),coalesce(p_color,'#1a73e8'))
    on conflict(name) do update set color=excluded.color returning id into v_id;
  else update public.mail_labels set name=trim(p_name), color=coalesce(p_color,color) where id=p_id returning id into v_id; end if;
  return v_id; end $$;
create or replace function public.owner_mail_label_delete(p_id bigint) returns void
language plpgsql security definer set search_path=public as $$
declare v_name text;
begin if not public.is_owner() then raise exception 'غير مصرح'; end if;
  select name into v_name from public.mail_labels where id=p_id;
  update public.mail_messages set labels=array_remove(labels,v_name) where v_name=any(labels);
  delete from public.mail_labels where id=p_id; end $$;

create or replace function public.owner_mail_drafts(p_status text default 'draft') returns setof public.mail_drafts
language plpgsql stable security definer set search_path=public as $$
begin if not public.is_owner() then raise exception 'غير مصرح'; end if;
  return query select * from public.mail_drafts where status=p_status order by updated_at desc limit 200; end $$;
create or replace function public.owner_mail_draft_save(p jsonb) returns bigint
language plpgsql security definer set search_path=public as $$
declare v_id bigint := nullif(p->>'id','')::bigint;
begin if not public.is_owner() then raise exception 'غير مصرح'; end if;
  if v_id is null then
    insert into public.mail_drafts(to_addr,cc_addr,bcc_addr,subject,body_text,template,button,thread_key,in_reply_to,contact_request_id,attachments,scheduled_at,status)
    values(coalesce(p->>'to',''),p->>'cc',p->>'bcc',coalesce(p->>'subject',''),coalesce(p->>'body_text',''),
      p->>'template',p->'button',p->>'thread_key',p->>'in_reply_to',nullif(p->>'contact_request_id','')::bigint,
      coalesce(p->'attachments','[]'::jsonb),nullif(p->>'scheduled_at','')::timestamptz,
      case when nullif(p->>'scheduled_at','') is not null then 'scheduled' else 'draft' end) returning id into v_id;
  else
    update public.mail_drafts set to_addr=coalesce(p->>'to',to_addr),cc_addr=p->>'cc',bcc_addr=p->>'bcc',
      subject=coalesce(p->>'subject',subject),body_text=coalesce(p->>'body_text',body_text),
      template=p->>'template',button=p->'button',attachments=coalesce(p->'attachments',attachments),
      scheduled_at=nullif(p->>'scheduled_at','')::timestamptz,
      status=case when nullif(p->>'scheduled_at','') is not null then 'scheduled' else 'draft' end,
      updated_at=now() where id=v_id;
  end if; return v_id; end $$;
create or replace function public.owner_mail_draft_delete(p_id bigint) returns void
language plpgsql security definer set search_path=public as $$
begin if not public.is_owner() then raise exception 'غير مصرح'; end if;
  delete from public.mail_drafts where id=p_id; end $$;

create or replace function public.owner_mail_filters() returns setof public.mail_filters
language plpgsql stable security definer set search_path=public as $$
begin if not public.is_owner() then raise exception 'غير مصرح'; end if;
  return query select * from public.mail_filters order by id desc; end $$;
create or replace function public.owner_mail_filter_save(p jsonb) returns bigint
language plpgsql security definer set search_path=public as $$
declare v_id bigint;
begin if not public.is_owner() then raise exception 'غير مصرح'; end if;
  insert into public.mail_filters(match_from,match_subject,action,label)
  values(nullif(trim(p->>'match_from'),''),nullif(trim(p->>'match_subject'),''),p->>'action',nullif(trim(p->>'label'),''))
  returning id into v_id; return v_id; end $$;
create or replace function public.owner_mail_filter_delete(p_id bigint) returns void
language plpgsql security definer set search_path=public as $$
begin if not public.is_owner() then raise exception 'غير مصرح'; end if;
  delete from public.mail_filters where id=p_id; end $$;

create or replace function public.owner_mail_prefs_get() returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare v jsonb;
begin if not public.is_owner() then raise exception 'غير مصرح'; end if;
  select prefs into v from public.mail_settings where id=1; return coalesce(v,'{}'::jsonb); end $$;
create or replace function public.owner_mail_prefs_save(p jsonb) returns jsonb
language plpgsql security definer set search_path=public as $$
begin if not public.is_owner() then raise exception 'غير مصرح'; end if;
  update public.mail_settings set prefs=coalesce(prefs,'{}'::jsonb)||p, updated_at=now() where id=1;
  return public.owner_mail_prefs_get(); end $$;

revoke all on function public.owner_mail_update(bigint[],text,text) from public, anon;
grant execute on function public.owner_mail_list(int,text,text) to authenticated;
grant execute on function public.owner_mail_update(bigint[],text,text) to authenticated;
grant execute on function public.owner_mail_counts() to authenticated;
grant execute on function public.owner_mail_labels() to authenticated;
grant execute on function public.owner_mail_label_save(bigint,text,text) to authenticated;
grant execute on function public.owner_mail_label_delete(bigint) to authenticated;
grant execute on function public.owner_mail_drafts(text) to authenticated;
grant execute on function public.owner_mail_draft_save(jsonb) to authenticated;
grant execute on function public.owner_mail_draft_delete(bigint) to authenticated;
grant execute on function public.owner_mail_filters() to authenticated;
grant execute on function public.owner_mail_filter_save(jsonb) to authenticated;
grant execute on function public.owner_mail_filter_delete(bigint) to authenticated;
grant execute on function public.owner_mail_prefs_get() to authenticated;
grant execute on function public.owner_mail_prefs_save(jsonb) to authenticated;
select 'msar migration 066 ok';
