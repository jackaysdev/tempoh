-- tempoh: lets the booking page's server read your open times and add requests.
-- Run once in the Supabase SQL editor. Running it again does no harm.
--
-- The booking page has no signed-in account, so its server uses your secret key (the service role).
-- Newer Supabase projects don't give that role table access on their own, so it's granted here,
-- only for what booking needs: read lesson settings and your first name and calendar link,
-- look up students by email, and add students and requested lessons.
-- Signed-out visitors in the browser still can't reach any of these tables.
grant select on public.lesson_settings, public.profiles to service_role;
grant select, insert, update on public.dancers to service_role;
grant select, insert on public.lessons to service_role;
