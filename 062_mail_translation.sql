-- v104 [مدار]: ترجمة رسائل البريد الواردة محفوظة مع الرسالة (لا تُطلب مرتين)
alter table public.mail_messages add column if not exists translation text;
alter table public.mail_messages add column if not exists translation_lang text;
-- owner_mail_list/thread ترجعان setof mail_messages فتشملان العمودين تلقائيًا
select 'msar migration 062 ok';
