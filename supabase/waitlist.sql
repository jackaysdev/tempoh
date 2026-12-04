-- tempoh: a Waitlist status for people waiting to hear about lessons, and notes on each student.
-- Run once in the Supabase SQL editor. Running it again does no harm.

-- Students can now be active, paused, past or on the waitlist.
alter table public.dancers drop constraint if exists dancers_student_status_check;
alter table public.dancers add constraint dancers_student_status_check
  check (student_status in ('active', 'paused', 'past', 'waitlist'));

-- Your own notes on a student, such as where they asked about lessons and when you reached out.
alter table public.dancers add column if not exists student_notes text not null default '';
