-- Booking page text and any lesson length.
-- Run once in the Supabase SQL editor, before deploying this change.

-- Your own title and description on the booking page. Empty means tempoh's default text.
alter table public.lesson_settings
  add column if not exists booking_title text
    check (booking_title is null or char_length(booking_title) <= 80),
  add column if not exists booking_description text
    check (booking_description is null or char_length(booking_description) <= 500);

-- Lesson lengths can be anything from 10 minutes to 4 hours, up to 8 offered at once.
alter table public.lesson_settings drop constraint if exists lesson_settings_lengths_check;
alter table public.lesson_settings add constraint lesson_settings_lengths_check
  check (cardinality(lengths) between 1 and 8 and 10 <= all(lengths) and 240 >= all(lengths));

alter table public.lessons drop constraint if exists lessons_length_min_check;
alter table public.lessons add constraint lessons_length_min_check
  check (length_min between 10 and 240);
