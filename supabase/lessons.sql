-- tempoh: private lessons. Run once in the Supabase SQL editor, after schema.sql.
-- Running it again does no harm.
--
-- Private students are dancers with is_student on. Lessons belong to one student.
-- lesson_settings holds your time zone, default Zoom link, weekly hours and booking page.
-- The public booking page never reads these tables from the browser: the app's server
-- looks up open times and adds requests itself, so signed-out visitors get no access here.

-- Lets the database refuse two lessons at overlapping times.
create extension if not exists btree_gist with schema extensions;

-- ---------- private students (extra fields on dancers) ----------
alter table public.dancers
  add column if not exists is_student boolean not null default false,
  add column if not exists email text check (email is null or (length(email) <= 320 and position('@' in email) > 1)),
  add column if not exists parent_name text,
  add column if not exists phone text,
  -- An IANA time zone, such as America/Los_Angeles.
  add column if not exists time_zone text,
  add column if not exists level text
    check (level in ('Beginner', 'Intermediate', 'Advanced', 'Pre-professional')),
  add column if not exists wants_to_work_on text not null default '',
  add column if not exists health_notes text not null default '',
  add column if not exists student_status text not null default 'active'
    check (student_status in ('active', 'paused', 'past', 'waitlist')),
  -- Your own notes, such as where they asked about lessons and when you reached out.
  add column if not exists student_notes text not null default '';

-- One student per email, so a booking with a known email links to that student.
create unique index if not exists dancers_email_idx
  on public.dancers (user_id, lower(email)) where email is not null;

-- ---------- lesson settings, one row per account ----------
create table if not exists public.lesson_settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  -- Your own time zone; lesson times are shown in it.
  time_zone text not null default 'America/New_York',
  -- Filled in on new lessons; each lesson can change it.
  default_zoom_url text,
  -- The public page is hellotempoh.vercel.app/book/<booking_slug>.
  booking_slug text unique check (booking_slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  booking_open boolean not null default false,
  -- Weekly open hours in your time zone: [{"day": 1, "start": "15:00", "end": "20:00"}, ...], day 0 is Sunday.
  weekly_hours jsonb not null default '[]' check (jsonb_typeof(weekly_hours) = 'array'),
  -- Lesson lengths offered on the booking page.
  lengths integer[] not null default '{30,45,60}'
    check (cardinality(lengths) between 1 and 8 and 10 <= all(lengths) and 240 >= all(lengths)),
  buffer_min integer not null default 15 check (buffer_min between 0 and 120),
  book_ahead_days integer not null default 28 check (book_ahead_days between 1 and 120),
  min_notice_hours integer not null default 24 check (min_notice_hours between 0 and 168),
  -- Your own booking page title and description; empty means the default text.
  booking_title text check (booking_title is null or char_length(booking_title) <= 80),
  booking_description text check (booking_description is null or char_length(booking_description) <= 500),
  created_at timestamptz not null default now()
);

-- ---------- lessons ----------
create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  dancer_id uuid not null,
  starts_at timestamptz not null,
  length_min integer not null check (length_min between 10 and 240),
  -- Saved by the app as starts_at plus the length, so overlaps can be checked.
  ends_at timestamptz not null,
  zoom_url text,
  status text not null default 'scheduled'
    check (status in ('requested', 'scheduled', 'done', 'cancelled', 'no_show')),
  -- What we worked on, and the stretch plan for home.
  notes text not null default '',
  home_plan text not null default '',
  video_url text,
  paid boolean not null default false,
  payment_method text check (payment_method in ('Venmo', 'Zelle', 'Cash', 'Card')),
  -- Where the lesson came from, and what a booking request said.
  source text not null default 'manual' check (source in ('manual', 'booking')),
  request_note text not null default '',
  created_at timestamptz not null default now(),
  check (ends_at = starts_at + make_interval(mins => length_min)),
  -- Only your own students. Removing a student removes their lessons.
  foreign key (dancer_id, user_id) references public.dancers (id, user_id) on delete cascade,
  -- Requested and scheduled lessons can't overlap, so two bookings can't take the same time.
  constraint lessons_no_overlap exclude using gist
    (user_id with =, tstzrange(starts_at, ends_at) with &&)
    where (status in ('requested', 'scheduled'))
);

create index if not exists lessons_user_start_idx on public.lessons (user_id, starts_at);
create index if not exists lessons_dancer_idx on public.lessons (dancer_id, user_id);

-- ---------- row level security: your rows only ----------
alter table public.lesson_settings enable row level security;
alter table public.lessons enable row level security;

drop policy if exists "own lesson settings" on public.lesson_settings;
create policy "own lesson settings" on public.lesson_settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own lessons" on public.lessons;
create policy "own lessons" on public.lessons
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Signed-out visitors, the booking page included, can't reach these tables at all.
revoke all on public.lesson_settings, public.lessons from anon;
grant select, insert, update, delete on public.lesson_settings, public.lessons to authenticated;

-- The booking page's server reads open times and adds requests with your secret key.
grant select on public.lesson_settings, public.profiles to service_role;
grant select, insert, update on public.dancers to service_role;
grant select, insert on public.lessons to service_role;

-- ---------- booking page extras (also in booking-page.sql) ----------
alter table public.lesson_settings
  -- A small photo (resized in the browser), saved as a data: link.
  add column if not exists photo text
    check (photo is null or (photo like 'data:image/%' and char_length(photo) <= 200000)),
  -- Price for each length, in whole dollars, like {"30": 30, "60": 50}.
  add column if not exists prices jsonb not null default '{}'
    check (jsonb_typeof(prices) = 'object'),
  add column if not exists venmo text
    check (venmo is null or venmo ~ '^[A-Za-z0-9_-]{1,30}$'),
  add column if not exists payment_note text
    check (payment_note is null or char_length(payment_note) <= 300),
  -- How fast you usually confirm, shown on the page. Null hides it.
  add column if not exists confirm_within text
    check (confirm_within is null or confirm_within in ('hours', 'day', '2days'));

alter table public.dancers
  add column if not exists contact_pref text
    check (contact_pref is null or contact_pref in ('email', 'text', 'both'));
