-- v111 [مدار]: صندوق بريد بشكل Gmail — نجمة وأرشفة وحذف وتعليم مقروء
alter table public.mail_messages add column if not exists starred boolean not null default false;
alter table public.mail_messages add column if not exists archived boolean not null default false;

create or replace function public.owner_mail_list(p_limit int default 200, p_q text default null, p_direction text default null)
returns setof public.mail_messages
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  return query select * from public.mail_messages m
   where (case
     when p_direction = 'starred' then m.starred and not m.archived
     when p_direction = 'archived' then m.archived
     when p_direction in ('in','out') then m.direction = p_direction and not m.archived
     else not m.archived end)
     and (p_q is null or p_q = '' or m.subject ilike '%' || p_q || '%'
          or m.from_addr ilike '%' || p_q || '%' or m.to_addr ilike '%' || p_q || '%'
          or m.body_text ilike '%' || p_q || '%')
   order by m.created_at desc, m.id desc
   limit least(coalesce(p_limit, 200), 1000);
end $$;

create or replace function public.owner_mail_update(p_ids bigint[], p_action text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  if p_action = 'star' then update public.mail_messages set starred = true where id = any(p_ids);
  elsif p_action = 'unstar' then update public.mail_messages set starred = false where id = any(p_ids);
  elsif p_action = 'archive' then update public.mail_messages set archived = true where id = any(p_ids);
  elsif p_action = 'unarchive' then update public.mail_messages set archived = false where id = any(p_ids);
  elsif p_action = 'read' then update public.mail_messages set seen = true where id = any(p_ids);
  elsif p_action = 'unread' then update public.mail_messages set seen = false where id = any(p_ids) and direction = 'in';
  elsif p_action = 'delete' then delete from public.mail_messages where id = any(p_ids);
  else raise exception 'إجراء غير معروف'; end if;
end $$;
revoke all on function public.owner_mail_update(bigint[], text) from public, anon;
grant execute on function public.owner_mail_update(bigint[], text) to authenticated;
grant execute on function public.owner_mail_list(int, text, text) to authenticated;
select 'msar migration 065 ok';
