-- 072_winback.sql — إيميلات استرجاع المتاجر [مدار v125]
create table if not exists public.winback_templates(
 slug text primary key, name text not null, subject text not null, preheader text not null default '',
 body text not null, button_label text not null default '', button_kind text not null default 'login',
 is_custom boolean not null default false, active boolean not null default true, sort int not null default 99,
 updated_at timestamptz not null default now());
create table if not exists public.winback_sends(
 id bigint generated always as identity primary key, store_id int not null, store_name text,
 template_slug text not null, email text not null, status text not null default 'sent',
 detail text, utm_campaign text, sent_at timestamptz not null default now());
create table if not exists public.winback_tokens(
 token_hash text primary key, store_id int not null, kind text not null, payload jsonb not null default '{}',
 expires_at timestamptz not null, used_at timestamptz, created_at timestamptz not null default now());
create table if not exists public.winback_optout(
 store_id int primary key, email text, created_at timestamptz not null default now());
create table if not exists public.winback_feedback(
 id bigint generated always as identity primary key, store_id int not null, store_name text,
 reason text not null, details text, created_at timestamptz not null default now());
alter table public.winback_templates enable row level security;
alter table public.winback_sends enable row level security;
alter table public.winback_tokens enable row level security;
alter table public.winback_optout enable row level security;
alter table public.winback_feedback enable row level security;
insert into public.winback_templates(slug,name,subject,preheader,body,button_label,button_kind,sort) values
('trial_ending','التجربة قربت تخلص','باقي {days_left} أيام على تجربتك في مسار برو','ثلاث أشياء تستاهل تجربها قبل ما تخلص',
'هلا {owner_name}،

تجربة {store_name} في مسار برو تنتهي {trial_end}. حبيت أتأكد إنك لحقت تجرب الأشياء اللي تفرق فعلاً:

- طلبات الواتساب بالشات الذكي: العميل يكتب طلبه بكلامه، والشات يرتبه ويرسله للفرع.
- التوجيه لأقرب فرع: كل طلب يروح للفرع الأقرب للعميل بدون ما أحد يوزعه.
- تطبيق المندوب: تشوف مندوبك على الخريطة، والعميل يتتبع طلبه.

لو في شي ما اشتغل معك مثل ما توقعت، رد على هالإيميل وأنا أساعدك فيه بنفسي.

PS: اشتراكك يكمل من نفس المكان، وكل إعداداتك وبياناتك محفوظة.','كمّل إعداد متجرك','login',1),
('trial_ended','التجربة خلصت','تجربتك في مسار برو انتهت، وبياناتك محفوظة','ترجع تشتغل بضغطة، من نفس المكان اللي وقفت فيه',
'هلا {owner_name}،

انتهت الفترة التجريبية لـ{store_name}، فوقف استقبال الطلبات مؤقتاً.

كل شي سويته محفوظ: الفروع والمنتجات والموظفين والإعدادات. أول ما تشترك يرجع كل شي يشتغل فوراً.

{orders_line}

PS: لو تحتاج وقت أكثر تقرر فيه، رد بكلمة «وقت» وأمدد لك التجربة.','فعّل اشتراكي','login',2),
('feedback','سؤال صريح (الرأي)','سؤال سريع يا {owner_name}','ضغطة وحدة، وتفرق معنا كثير',
'هلا {owner_name}،

لاحظت إنك ما كملت مع مسار برو بعد التجربة، وأبغى أعرف السبب بصراحة. ما أبغى أقنعك بشي، أبغى أعرف وين قصّرنا، ووين خيبنا توقعاتك، وهل فيه ميزة دورت عليها وما لقيتها؟

وش أقرب سبب؟ اضغط على واحد من الخيارات تحت.

وإذا تبي تكتب أكثر، رد على هالإيميل مباشرة. أقرأ كل الردود بنفسي.

PS: لو اخترت «ميزة ناقصة»، بنسألك وش هي، وإذا انضافت بنكون أول من يبلغك.','','feedback',3),
('extra_trial','تجربة إضافية','فعّلنا لك {extra_days} أيام إضافية','بدون بطاقة، وبدون التزام',
'هلا {owner_name}،

عارف إن الوقت ما يكفي أحياناً عشان تحكم على نظام جديد، خصوصاً وقت الزحمة.

عشان كذا جهزنا لـ{store_name} {extra_days} أيام تجربة إضافية. تتفعّل بضغطة وحدة، وكل إعداداتك السابقة ترجع مثل ما كانت.

اقتراحي عشان تطلع بأكبر فايدة منها: جرّب أول طلب واتساب من جوالك أنت، وشوف كيف يوصل للكاشير وللمندوب.

PS: العرض متاح لين {offer_end}، وبعده يرجع المتجر لحالته الحالية بدون أي رسوم.','فعّل الأيام الإضافية','extend',4),
('stopped','أوقف الاشتراك','اشتراكك في مسار برو توقف','بياناتك محفوظة، وودنا نعرف وش صار',
'هلا {owner_name}،

اشتراك {store_name} في مسار برو توقف من {trial_end}.

أولاً، شكراً إنك كنت معنا. وثانياً، عندي سؤال واحد: وش الشي اللي لو كان أحسن كان خلاك تكمل؟ واجهت أي مشكلة، أو فيه ميزة احتجتها وما لقيتها؟

رد بسطر واحد، وأوعدك إنه يوصل لي شخصياً ويتناقش مع الفريق.

وإذا قررت ترجع بأي وقت، متجرك وبياناته محفوظة، ويرجع يشتغل من نفس المكان.

PS: لو كان السبب السعر، قل لي. عندنا خيارات ممكن تناسب حجم متجرك.','رجّع متجري','login',5),
('new_features','ميزات جديدة','الجديد في مسار برو هالشهر','{feature_1} وأشياء ثانية طلبها التجار',
'هلا {owner_name}،

من آخر مرة جربت فيها مسار برو، ضفنا أشياء كثير منها جت من ملاحظات التجار:

{new_features}

كل واحدة منها تشتغل من لوحتك مباشرة، بدون إعداد إضافي.

PS: لو في ميزة تبيها وما شفتها هنا، رد باسمها. القائمة الجاية نبنيها من ردودكم.','شوف الجديد في لوحتك','login',6),
('last','الإيميل الأخير','أقفل ملف {store_name}؟','ما راح أزعجك بعد هذا',
'هلا {owner_name}،

راسلتك كم مرة ولا وصلني رد، وأفهم إن وقتك زحمة أو إن مسار برو مو الوقت المناسب له الحين.

ما راح أرسل لك إيميلات ثانية عن الاشتراك. بس قبل ما أقفل الملف، رد بالرقم اللي يناسبك:

1. مو مهتم حالياً
2. مهتم، بس ذكّرني بعد شهر
3. أبغى أحد يكلمني

PS: متجرك وبياناته تظل محفوظة، ولو حبيت ترجع بأي وقت تلقاه مثل ما تركته.','','none',7)
on conflict (slug) do nothing;
create or replace function public.owner_winback_overview() returns jsonb
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_owner() then raise exception 'غير مصرح'; end if;
 return jsonb_build_object(
  'templates', coalesce((select jsonb_agg(to_jsonb(t) order by t.sort,t.slug) from public.winback_templates t),'[]'::jsonb),
  'sends', coalesce((select jsonb_agg(to_jsonb(x) order by x.sent_at desc) from (select * from public.winback_sends order by sent_at desc limit 200) x),'[]'::jsonb),
  'feedback', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select * from public.winback_feedback order by created_at desc limit 100) x),'[]'::jsonb),
  'optout', coalesce((select jsonb_agg(store_id) from public.winback_optout),'[]'::jsonb),
  'counts30', coalesce((select jsonb_object_agg(store_id::text,n) from (select store_id,count(*) n from public.winback_sends where status='sent' and sent_at>now()-interval '30 days' group by store_id) q),'{}'::jsonb));
end $$;
create or replace function public.owner_winback_template_save(p jsonb) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not public.is_owner() then raise exception 'غير مصرح'; end if;
 insert into public.winback_templates(slug,name,subject,preheader,body,button_label,button_kind,is_custom,active,sort,updated_at)
 values(left(p->>'slug',60),left(p->>'name',120),left(p->>'subject',200),left(coalesce(p->>'preheader',''),200),
  left(p->>'body',30000),left(coalesce(p->>'button_label',''),80),coalesce(nullif(p->>'button_kind',''),'login'),
  coalesce((p->>'is_custom')::boolean,false),coalesce((p->>'active')::boolean,true),coalesce((p->>'sort')::int,99),now())
 on conflict (slug) do update set name=excluded.name,subject=excluded.subject,preheader=excluded.preheader,
  body=excluded.body,button_label=excluded.button_label,button_kind=excluded.button_kind,
  active=excluded.active,updated_at=now();
end $$;
create or replace function public.owner_winback_template_delete(p_slug text) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not public.is_owner() then raise exception 'غير مصرح'; end if;
 delete from public.winback_templates where slug=p_slug and is_custom;
end $$;
revoke all on function public.owner_winback_overview() from public,anon;
revoke all on function public.owner_winback_template_save(jsonb) from public,anon;
revoke all on function public.owner_winback_template_delete(text) from public,anon;
grant execute on function public.owner_winback_overview() to authenticated;
grant execute on function public.owner_winback_template_save(jsonb) to authenticated;
grant execute on function public.owner_winback_template_delete(text) to authenticated;
select 'msar migration 072 ok';
