-- منصة المقاييس النفسية — معاز أحمد
-- تحديث حسابات المستخدمين الاختيارية (اسم مستخدم + كلمة مرور)
-- الصق هذا الملف كاملًا في Supabase > SQL Editor ثم Run — مرة واحدة فقط.
-- آمن للتشغيل أكثر من مرة (idempotent)، ولا يحذف أي نتيجة موجودة.
--
-- بعد تشغيله:
--   * الزائر (من غير حساب): يرسل نتيجته فقط، ولا يقرأ أي نتيجة — زي ما هو.
--   * المستخدم المسجل: يرسل نتيجته مرتبطة بحسابه، ويقرأ نتائجه هو فقط.
--   * الأخصائي moazahmed.psychologist@gmail.com: يقرأ ويعدل ويحذف الكل.

-- 1) أعمدة ربط النتيجة بالحساب
alter table public.submissions
  add column if not exists user_id uuid references auth.users(id) on delete set null;
alter table public.submissions
  add column if not exists username text
  check (username is null or char_length(username) between 1 and 60);

create index if not exists submissions_user_id_idx
  on public.submissions (user_id);

alter table public.submissions enable row level security;

-- 2) صلاحيات الجدول الأساسية (RLS يضيّقها بعد ذلك)
revoke all on public.submissions from anon, authenticated;
grant insert on public.submissions to anon;
grant select, insert, update, delete on public.submissions to authenticated;

-- 3) الزائر: إدخال نتيجة بموافقة صريحة فقط، ومن غير ربطها بأي حساب
drop policy if exists "anon can insert submissions" on public.submissions;
create policy "anon can insert submissions"
  on public.submissions
  for insert
  to anon
  with check (consent = true and user_id is null);

-- 4) المستخدم المسجل: إدخال نتيجته مرتبطة بحسابه هو فقط (لا يستطيع الانتحال)
drop policy if exists "users can insert own submissions" on public.submissions;
create policy "users can insert own submissions"
  on public.submissions
  for insert
  to authenticated
  with check (consent = true and user_id = auth.uid());

-- 5) المستخدم المسجل: قراءة نتائجه هو فقط
drop policy if exists "users can read own submissions" on public.submissions;
create policy "users can read own submissions"
  on public.submissions
  for select
  to authenticated
  using (user_id = auth.uid());

-- 6) الأخصائي فقط: قراءة وتعديل وحذف الكل، مقيد بالبريد المهني لمعاز
drop policy if exists "specialist can read submissions" on public.submissions;
create policy "specialist can read submissions"
  on public.submissions
  for select
  to authenticated
  using ((auth.jwt() ->> 'email') = 'moazahmed.psychologist@gmail.com');

drop policy if exists "specialist can update submissions" on public.submissions;
create policy "specialist can update submissions"
  on public.submissions
  for update
  to authenticated
  using ((auth.jwt() ->> 'email') = 'moazahmed.psychologist@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'moazahmed.psychologist@gmail.com');

drop policy if exists "specialist can delete submissions" on public.submissions;
create policy "specialist can delete submissions"
  on public.submissions
  for delete
  to authenticated
  using ((auth.jwt() ->> 'email') = 'moazahmed.psychologist@gmail.com');
