-- «Шамшырақ» платформасының дерекқоры (Supabase / PostgreSQL)
-- Қауіпсіздік қағидасы: оқушылардың толық деректерін тек әкімші көреді.
-- Ашық портал деректі тек төмендегі security definer функциялары арқылы,
-- қысқартылған аты-жөнмен алады.

create extension if not exists pgcrypto with schema extensions;

-- ===== Кестелер =====
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 120),
  subject text,
  created_at timestamptz not null default now()
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 120),
  class_name text check (char_length(class_name) <= 10),   -- қазіргі сыныбы, мыс. «9А»
  grade smallint check (grade between 0 and 12),
  created_at timestamptz not null default now()
);
create index if not exists students_name_idx on public.students (lower(full_name));

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 200),
  type text not null default 'olympiad' check (type in ('olympiad', 'contest', 'teacher', 'project')),
  level text not null default 'Мектепішілік' check (level in ('Мектепішілік', 'Аудандық', 'Қалалық', 'Облыстық', 'Республикалық', 'Халықаралық')),
  subject text,
  grades text,
  event_date date not null,
  status text not null default 'reg' check (status in ('reg', 'run', 'done')),
  mentor_id uuid references public.teachers (id) on delete set null,
  description text,
  published boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists events_date_idx on public.events (event_date desc);

create table if not exists public.participations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  student_id uuid references public.students (id) on delete cascade,
  teacher_id uuid references public.teachers (id) on delete cascade,
  class_at_event text check (char_length(class_at_event) <= 10),
  score numeric(6, 2) check (score >= 0),
  place smallint check (place between 1 and 3),
  award text check (char_length(award) <= 80),          -- «Гран-при», «Алғыс хат» т.б.
  mentor_name text check (char_length(mentor_name) <= 120),
  nomination text check (char_length(nomination) <= 80),   -- бағыты: «Сурет», «Эссе», «Жас ақын»
  cert_code text unique default ('SH-' || upper(substr(md5(gen_random_uuid()::text), 1, 8))),
  created_at timestamptz not null default now(),
  check ((student_id is null) <> (teacher_id is null))
);
alter table public.participations add column if not exists nomination text check (char_length(nomination) <= 80);
create unique index if not exists part_event_student_uq on public.participations (event_id, student_id) where student_id is not null;
create unique index if not exists part_event_teacher_uq on public.participations (event_id, teacher_id) where teacher_id is not null;
create index if not exists part_student_idx on public.participations (student_id);

create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 3 and 120),
  class_name text not null check (char_length(class_name) between 1 and 10),
  consent boolean not null check (consent),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  audience text not null default 'Барлығы' check (char_length(audience) <= 80),
  body text not null check (char_length(body) between 3 and 1000),
  published boolean not null default true,
  created_at timestamptz not null default now()
);

-- ===== Әкімшіні тексеру =====
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

-- ===== RLS =====
alter table public.admins enable row level security;
alter table public.teachers enable row level security;
alter table public.students enable row level security;
alter table public.events enable row level security;
alter table public.participations enable row level security;
alter table public.registrations enable row level security;
alter table public.notices enable row level security;

drop policy if exists "admins: own row" on public.admins;
create policy "admins: own row" on public.admins for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "teachers: public read" on public.teachers;
create policy "teachers: public read" on public.teachers for select to anon, authenticated using (true);
drop policy if exists "teachers: admin write" on public.teachers;
create policy "teachers: admin write" on public.teachers for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "students: admin" on public.students;
create policy "students: admin" on public.students for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "events: public read" on public.events;
create policy "events: public read" on public.events for select to anon, authenticated using (published or (select public.is_admin()));
drop policy if exists "events: admin insert" on public.events;
create policy "events: admin insert" on public.events for insert to authenticated with check ((select public.is_admin()));
drop policy if exists "events: admin update" on public.events;
create policy "events: admin update" on public.events for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "events: admin delete" on public.events;
create policy "events: admin delete" on public.events for delete to authenticated using ((select public.is_admin()));

drop policy if exists "participations: admin" on public.participations;
create policy "participations: admin" on public.participations for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Оқушы өзі тіркеледі: тек тіркелуі ашық іс-шараға, тек «pending» күйінде
drop policy if exists "registrations: public insert" on public.registrations;
create policy "registrations: public insert" on public.registrations for insert to anon, authenticated
  with check (status = 'pending' and consent and exists (select 1 from public.events e where e.id = event_id and e.status = 'reg' and e.level = 'Мектепішілік' and e.published));
drop policy if exists "registrations: admin" on public.registrations;
create policy "registrations: admin" on public.registrations for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "notices: public read" on public.notices;
create policy "notices: public read" on public.notices for select to anon, authenticated using (published or (select public.is_admin()));
drop policy if exists "notices: admin insert" on public.notices;
create policy "notices: admin insert" on public.notices for insert to authenticated with check ((select public.is_admin()));
drop policy if exists "notices: admin update" on public.notices;
create policy "notices: admin update" on public.notices for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "notices: admin delete" on public.notices;
create policy "notices: admin delete" on public.notices for delete to authenticated using ((select public.is_admin()));

-- Рұқсаттар (Supabase-те әдетте берілген, анық болу үшін)
grant usage on schema public to anon, authenticated;
grant select on public.events, public.teachers, public.notices to anon;
grant insert on public.registrations to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- ===== Ашық портал функциялары (қысқартылған аты-жөн) =====
-- «Сейітов Әлихан» → «Сейітов Ә.»
create or replace function public.short_name(n text) returns text
language sql immutable set search_path = '' as $$
  select case when split_part(btrim(n), ' ', 2) = '' then btrim(n)
    else split_part(btrim(n), ' ', 1) || ' ' || left(split_part(btrim(n), ' ', 2), 1) || '.' end;
$$;

-- Оқу жылы: 2026-10-14 → «2026–2027»
create or replace function public.academic_year(d date) returns text
language sql immutable set search_path = '' as $$
  select case when extract(month from d) >= 9 then extract(year from d)::int || '–' || (extract(year from d)::int + 1)
    else (extract(year from d)::int - 1) || '–' || extract(year from d)::int end;
$$;

drop function if exists public.public_results(uuid);
create or replace function public.public_results(p_event uuid)
returns table (pos bigint, name text, class_name text, nomination text, score numeric, place smallint, award text)
language sql stable security definer set search_path = '' as $$
  select row_number() over (order by p.place nulls last, p.score desc nulls last),
         public.short_name(coalesce(s.full_name, t.full_name)), p.class_at_event, p.nomination, p.score, p.place, p.award
  from public.participations p
  join public.events e on e.id = p.event_id and e.published
  left join public.students s on s.id = p.student_id
  left join public.teachers t on t.id = p.teacher_id
  where p.event_id = p_event
  order by 1;
$$;

create or replace function public.verify_certificate(p_code text)
returns table (name text, class_name text, title text, level text, event_date date, place smallint, award text, score numeric)
language sql stable security definer set search_path = '' as $$
  select coalesce(s.full_name, t.full_name), p.class_at_event, e.title, e.level, e.event_date, p.place, p.award, p.score
  from public.participations p
  join public.events e on e.id = p.event_id
  left join public.students s on s.id = p.student_id
  left join public.teachers t on t.id = p.teacher_id
  where p.cert_code = upper(btrim(p_code)) and (p.place is not null or p.award is not null)
  limit 1;
$$;

create or replace function public.public_stats() returns jsonb
language sql stable security definer set search_path = '' as $$
  with pe as (select p.*, e.subject, e.level, e.event_date from public.participations p join public.events e on e.id = p.event_id and e.published)
  select jsonb_build_object(
    'events', (select count(*) from public.events where published),
    'open', (select count(*) from public.events where published and status = 'reg'),
    'participants', (select count(distinct coalesce(student_id, teacher_id)) from pe),
    'participations', (select count(*) from pe),
    'winners', (select count(*) from pe where place is not null),
    'first', (select count(*) from pe where place = 1),
    'by_subject', coalesce((select jsonb_agg(x order by x.n desc) from (select subject, count(*) n from pe where place is not null and subject is not null group by subject) x), '[]'),
    'by_year', coalesce((select jsonb_agg(x order by x.year) from (select public.academic_year(event_date) as year, count(*) filter (where place is not null) as winners, count(*) as total from pe group by 1) x), '[]'),
    'by_level', coalesce((select jsonb_agg(x) from (select level, count(*) n from pe where place is not null group by level) x), '[]'),
    'counts', coalesce((select jsonb_object_agg(event_id, n) from (select event_id, count(*) n from pe group by event_id) x), '{}')
  );
$$;

create or replace function public.public_hall(p_limit int default 12)
returns table (name text, class_name text, title text, subject text, level text, event_date date, place smallint, award text, score numeric)
language sql stable security definer set search_path = '' as $$
  select public.short_name(coalesce(s.full_name, t.full_name)), p.class_at_event, e.title, e.subject, e.level, e.event_date, p.place, p.award, p.score
  from public.participations p join public.events e on e.id = p.event_id and e.published
  left join public.students s on s.id = p.student_id left join public.teachers t on t.id = p.teacher_id
  where p.place = 1 or (p.place is null and p.award ilike '%гран%')
  order by array_position(array['Халықаралық','Республикалық','Облыстық','Қалалық','Аудандық','Мектепішілік'], e.level), e.event_date desc
  limit least(greatest(p_limit, 1), 60);
$$;

create or replace function public.public_mentors()
returns table (name text, subject text, wins bigint)
language sql stable security definer set search_path = '' as $$
  -- Жетекші: алдымен қатысушыға жазылған жетекші, болмаса іс-шараның жетекшісі
  select coalesce(nullif(btrim(p.mentor_name), ''), t.full_name) as name,
         max(coalesce(t2.subject, e.subject)) as subject,
         count(*) filter (where p.place is not null) as wins
  from public.participations p
  join public.events e on e.id = p.event_id and e.published
  left join public.teachers t on t.id = e.mentor_id
  left join public.teachers t2 on lower(t2.full_name) = lower(btrim(p.mentor_name))
  where p.student_id is not null and coalesce(nullif(btrim(p.mentor_name), ''), t.full_name) is not null
  group by 1 having count(*) filter (where p.place is not null) > 0
  order by 3 desc, 1 limit 30;
$$;

revoke execute on function public.public_results(uuid), public.verify_certificate(text), public.public_stats(), public.public_hall(int), public.public_mentors() from public;
grant execute on function public.public_results(uuid), public.verify_certificate(text), public.public_stats(), public.public_hall(int), public.public_mentors() to anon, authenticated;
grant execute on function public.is_admin(), public.short_name(text), public.academic_year(date) to anon, authenticated;
