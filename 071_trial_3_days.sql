-- v123: مطابقة الفترة المجانية مع زد (3 أيام)
-- التجارب القائمة لا تُقصّر يدويًا؛ مزامنة اشتراك زد تحدّث trial_ends_at لنهاية تجربة زد الفعلية.
alter table public.stores alter column trial_ends_at set default now() + interval '3 days';
