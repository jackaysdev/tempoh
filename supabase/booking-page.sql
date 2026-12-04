-- Booking page: your photo, prices, how students pay, how fast you confirm,
-- and how each student wants their confirmation sent.
-- Run once in the Supabase SQL editor, before deploying this change.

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
