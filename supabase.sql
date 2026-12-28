-- منصة المقاييس النفسية — معاز أحمد
-- الصق هذا الملف كاملًا في Supabase > SQL Editor ثم Run.
-- الأمان: الزائر (anon) يستطيع إدخال نتيجة فقط ولا يستطيع قراءة أي نتيجة.
-- المستخدم المسجل (حساب اختياري باسم مستخدم) يقرأ نتائجه هو فقط.
-- الأخصائي وحده يقرأ ويعدل ويحذف الكل، مقيدًا ببريده المهني.
-- رقم واتساب العميل يتحفظ داخل answers كحقل _whatsapp (مع items للإجابات)،
-- فلا يحتاج عمودًا إضافيًا ولا أي خطوة يدوية، ويظهر في لوحة الأخصائي فقط.

create extension if not exists pgcrypto;

create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  client_name text not null check (char_length(client_name) between 1 and 120),
  age int check (age is null or age between 1 and 120),
  scale_id text not null check (char_length(scale_id) between 1 and 80),
  scale_title text not null check (char_length(scale_title) between 1 and 200),
  total_score int not null check (total_score >= 0),
  max_score int not null check (max_score > 0),
  pct int not null check (pct between 0 and 100),
  band text not null check (char_length(band) between 1 and 80),
  subscales jsonb not null default '{}'::jsonb,
  answers jsonb not null default '[]'::jsonb,
  safety_flags int not null default 0 check (safety_flags >= 0),
  consent boolean not null check (consent = true),
  status text not null default 'new' check (status in ('new','reviewed','archived')),
  user_id uuid references auth.users(id) on delete set null,
  username text check (username is null or char_length(username) between 1 and 60),
  specialist_notes text not null default '' check (char_length(specialist_notes) <= 4000)
);

create index if not exists submissions_created_at_idx
  on public.submissions (created_at desc);
create index if not exists submissions_status_idx
  on public.submissions (status);
create index if not exists submissions_user_id_idx
  on public.submissions (user_id);

alter table public.submissions enable row level security;

-- صلاحيات الجدول الأساسية (RLS يضيّقها بعد ذلك)
revoke all on public.submissions from anon, authenticated;
grant insert on public.submissions to anon;
grant select, insert, update, delete on public.submissions to authenticated;

-- الزائر: إدخال نتيجة بموافقة صريحة فقط ومن غير ربطها بأي حساب، ولا قراءة ولا تعديل ولا حذف
drop policy if exists "anon can insert submissions" on public.submissions;
create policy "anon can insert submissions"
  on public.submissions
  for insert
  to anon
  with check (consent = true and user_id is null);

-- المستخدم المسجل: إدخال نتيجته مرتبطة بحسابه هو فقط، وقراءة نتائجه هو فقط
drop policy if exists "users can insert own submissions" on public.submissions;
create policy "users can insert own submissions"
  on public.submissions
  for insert
  to authenticated
  with check (consent = true and user_id = auth.uid());

drop policy if exists "users can read own submissions" on public.submissions;
create policy "users can read own submissions"
  on public.submissions
  for select
  to authenticated
  using (user_id = auth.uid());

-- الأخصائي فقط: قراءة وتعديل وحذف، مقيد بالبريد المهني لمعاز.
-- أنشئ مستخدم الأخصائي في Supabase Auth بهذا البريد بالضبط.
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
