-- tempoh: saved marks in combo songs, and a Dropbox link on dances.
-- Run once in the Supabase SQL editor. Running it again does no harm.

-- Spots in a combo's song to jump to: a list of times in seconds, for example [12.5, 45, 90].
alter table public.combos
  add column if not exists song_marks jsonb not null default '[]'
    check (jsonb_typeof(song_marks) = 'array');

-- A shared Dropbox link for each dance.
alter table public.dances
  add column if not exists dropbox_url text;
