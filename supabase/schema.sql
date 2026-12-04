-- tempoh: run this once in the tempoh Supabase project's SQL editor.
-- Then run lessons.sql for private lessons.
-- Every row belongs to the signed-in teacher, and row level security means
-- each account can only ever see and change its own dances, dancers and combos.

-- ---------- profile: first name, settings, calendar link ----------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  first_name text,
  settings jsonb not null default '{"dances": true, "combos": true, "calendarDue": true}',
  -- The private calendar link, encrypted by the app before it's saved (TOKEN_ENCRYPTION_KEY).
  calendar_url text,
  created_at timestamptz not null default now()
);

-- A profile is made for every new account. The first name comes from the sign-up form,
-- or from Google for Google sign-ins.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, first_name)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'first_name', ''),
      nullif(new.raw_user_meta_data ->> 'given_name', ''),
      nullif(split_part(new.raw_user_meta_data ->> 'full_name', ' ', 1), '')
    )
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- people ----------
create table public.choreographers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.dancers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  birthdate date,
  -- Set by hand when the birthdate isn't known. Ignored when there is a birthdate.
  age integer check (age between 0 and 120),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

-- ---------- dances ----------
create table public.dances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  choreographer_id uuid,
  progress text not null default 'Scheduled'
    check (progress in ('Scheduled', 'In choreography', 'Cleaning', 'Done', 'Waiting')),
  due_date date,
  -- Formatted text, the same segments the app already uses (src/lib/richtext.ts).
  notes jsonb not null default '[]',
  costume jsonb not null default '[]',
  song_title text not null default '',
  -- Solo only.
  contract text check (contract in ('Sent', 'Signed')),
  contract_date date,
  payment text check (payment in ('Unpaid', 'Partial paid', 'Paid')),
  amount_paid numeric(10, 2) check (amount_paid >= 0),
  payment_method text check (payment_method in ('Venmo', 'Cash', 'Check', 'Zelle', 'Card')),
  -- The song lives in the private Vercel Blob store; this is its link and file name.
  song_url text,
  song_name text,
  -- A shared Dropbox link (added in combo-song-part.sql).
  dropbox_url text,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  -- Only your own choreographer. Removing them leaves the dance without one.
  foreign key (choreographer_id, user_id)
    references public.choreographers (id, user_id) on delete set null (choreographer_id)
);

-- Which dancers are in which dance, in the order they were added.
create table public.dance_dancers (
  dance_id uuid not null,
  dancer_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  position integer not null default 0,
  primary key (dance_id, dancer_id),
  foreign key (dance_id, user_id) references public.dances (id, user_id) on delete cascade,
  foreign key (dancer_id, user_id) references public.dancers (id, user_id) on delete cascade
);

-- ---------- combos ----------
create table public.classes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.combos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  date date,
  -- Removing a class leaves its combos in Unsorted.
  class_id uuid,
  song_title text not null default '',
  notes text not null default '',
  song_url text,
  song_name text,
  -- Saved spots in the song to jump to, in seconds (added in combo-song-part.sql).
  song_marks jsonb not null default '[]' check (jsonb_typeof(song_marks) = 'array'),
  created_at timestamptz not null default now(),
  foreign key (class_id, user_id)
    references public.classes (id, user_id) on delete set null (class_id)
);

-- ---------- indexes ----------
create index choreographers_user_id_idx on public.choreographers (user_id);
create index dancers_user_id_idx on public.dancers (user_id);
create index dances_user_id_idx on public.dances (user_id);
create index dances_choreographer_idx on public.dances (choreographer_id, user_id);
create index dance_dancers_user_id_idx on public.dance_dancers (user_id);
create index dance_dancers_dancer_idx on public.dance_dancers (dancer_id, user_id);
create index dance_dancers_dance_idx on public.dance_dancers (dance_id, user_id);
create index classes_user_id_idx on public.classes (user_id);
create index combos_user_id_idx on public.combos (user_id);
create index combos_class_idx on public.combos (class_id, user_id);

-- ---------- row level security: your rows only ----------
alter table public.profiles enable row level security;
alter table public.choreographers enable row level security;
alter table public.dancers enable row level security;
alter table public.dances enable row level security;
alter table public.dance_dancers enable row level security;
alter table public.classes enable row level security;
alter table public.combos enable row level security;

-- Profiles are made by the trigger above and removed with the account, so no insert or delete.
create policy "read own profile" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "update own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "own choreographers" on public.choreographers
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "own dancers" on public.dancers
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "own dances" on public.dances
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "own dance dancers" on public.dance_dancers
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "own classes" on public.classes
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "own combos" on public.combos
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Signed-in accounts reach these tables through the app; signed-out visitors can't reach them at all.
revoke all on public.profiles, public.choreographers, public.dancers, public.dances,
  public.dance_dancers, public.classes, public.combos from anon;
grant select, update (first_name, settings, calendar_url) on public.profiles to authenticated;
grant select, insert, update, delete on public.choreographers, public.dancers, public.dances,
  public.dance_dancers, public.classes, public.combos to authenticated;
