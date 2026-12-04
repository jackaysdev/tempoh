# tempoh

A choreography tracker for dance teachers. It keeps every dance's dancers, stage, song, costume, notes and performance date together, plus the quick combos you teach in class. Each teacher signs in to their own private account.

Live at https://hellotempoh.vercel.app. There's a step by step guide at [/guide](https://hellotempoh.vercel.app/guide).

## What it does

- **Home.** A greeting, cards for Dances and Combos, Quick add, and this week from your calendar with tempoh due dates alongside.
- **Dances.** Each dance shows its type (solo, duo, trio, group) from how many dancers are in it, the dancers' ages, and a stage: scheduled, in choreography, cleaning, done or waiting. Filter by stage and type, and switch between cards and a list. Solos also track the contract (sent, signed) and payment (unpaid, partial paid, paid).
- **Dancers and choreographers.** Dancers have a birthdate, so their age stays current, or an age set by hand.
- **Songs.** Drag an MP3 or M4A onto a dance or combo. The player has a large timeline and 5 second skips.
- **Combos and classes.** Quick class combos with a name, date, class, optional song and notes. Removing one has an undo. Classes are managed on their own tab.
- **Calendar.** Paste a Google, Apple or Outlook calendar's private iCal link in Settings, and its events show on Home. It's view only.
- **Private lessons.** One on one Zoom lessons: private students (dancers marked as students), lessons with both time zones, notes, an at-home plan, a recording link and paid or unpaid. Home shows the next lesson with Join Zoom, this week's lessons, and what needs you. Availability sets weekly hours, and a public booking page at `/book/<your-link>` takes requests you approve or decline.
- **Settings.** Turn Dances, Combos or Lessons on or off. Nothing is deleted.

## How it works

- **Accounts.** Sign in with email and password (with forgot password) or with Google, through Supabase Auth. New accounts start empty.
- **Data.** Supabase Postgres holds each account's dances, dancers, choreographers, combos, classes, settings and calendar link. Row level security means an account can only ever read or change its own rows. The tables, security rules and the trigger that makes each new profile are in `supabase/schema.sql`.
- **Songs** upload straight from the browser to a private Vercel Blob store. Each dance or combo keeps a link to its song, and the player gets a fresh link that lasts an hour. Removing a dance or combo deletes its song too.
- **Calendar links** are encrypted with AES-256-GCM before they're saved.
- **The demo** gives each visitor a private copy of sample data in the server's memory, so no account is needed.

## Run it

```bash
npm install
cp .env.example .env.local
npm run dev
```

With no settings filled in, only the demo works. To sign in locally, set up Supabase first (below).

| Setting | What it's for |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The Supabase project. Both are safe in the browser. |
| `TOKEN_ENCRYPTION_KEY` | Encrypts calendar links |
| `SUPABASE_SECRET_KEY` | Server only, for the public booking page. Never in the browser. |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob, for song uploads |
| `APP_URL` | The site's address, for share previews |

## Set up Supabase

`supabase/SETUP.md` walks through it: make the project, run `supabase/schema.sql`, `supabase/lessons.sql` and `supabase/booking-access.sql`, set the sign-in addresses, turn on email confirmation, and connect Google sign-in. Styled sign-up and reset emails are in `supabase/email-templates/`. Supabase only lets you use them once a custom email sender (SMTP) is connected.

## Database

| Table | Columns |
| --- | --- |
| profiles | first name, settings, encrypted calendar link (one per account, made on sign-up) |
| dances | name, choreographer, stage, due date, notes, costume, song title, contract, contract date, payment, amount paid, payment method, song link and file name |
| dance_dancers | which dancers are in each dance, in order |
| dancers | name, birthdate, set age |
| choreographers | name |
| combos | name, date, class, song title, notes, song link and file name |
| classes | name |

Notes and costumes keep their formatting as JSON (see `src/lib/richtext.ts`).

## History

tempoh first used each teacher's own Notion as its database, with Sign in with Notion. In November 2026 it moved to its own Supabase accounts and database.
