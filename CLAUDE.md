@AGENTS.md

# tempoh

A choreography tracker for dance teachers (the folder is still `choreo-hq`; the product name is tempoh). It keeps each dance's dancers, progress, song, notes, costumes and performance date together, and tracks solo contracts (sent/signed) and payments (unpaid/partial/paid). Each teacher has their own account; Supabase is the database.

Live: https://hellotempoh.vercel.app

## Stack
Next.js (App Router, see the AGENTS.md note: this Next version differs from older docs, read `node_modules/next/dist/docs/` before changing framework code), React, TypeScript. Supabase (Auth and Postgres, through `@supabase/ssr`) for accounts and data, Vercel Blob for songs, TipTap for rich notes, Tabler icons, ical.js for the calendar.

## Commands
```bash
npm run dev      # runs on http://localhost:3457
npm run build
npm run lint
```
With an empty `.env.local`, only the demo works.

## How it works
- Sign in with email and password (with forgot password) or Google, through Supabase Auth. Pages: `/welcome` (sign in), `/signup`, `/forgot`, `/reset`; email links and Google land on `/auth/callback`. Routes in `src/app/api/auth/`.
- `src/proxy.ts` refreshes the Supabase session on every request and sends signed-out visitors to `/welcome`. `src/lib/supabase.ts` has `currentUser()`; `src/lib/store/supabase.ts` is the data store.
- Tables, row level security and the new-profile trigger are in `supabase/schema.sql` (run by hand in the Supabase SQL editor). Every row has `user_id`; each account can only reach its own rows. Calendar links are encrypted with AES-256-GCM using `TOKEN_ENCRYPTION_KEY` before they're saved in `profiles`.
- Setup steps are in `supabase/SETUP.md`. Supabase project ref `leipzgfydpkjnbwigfxx`, in Jackie's personal Supabase organization. Google sign-in uses a Google Cloud project named tempoh.
- Sections: Dances, Combos and Lessons can each be off (all at once leaves just Home), and `settings.order` sets their order in the top bar and on Home, from the arrows in Settings.
- Settings is a full page (`src/components/SettingsPage.tsx`, opened from the header or `/?go=settings`) with groups You (first name, time zone), Sections, Calendar, Lessons, Account (sign-in method, password, sign out everywhere, delete account) and Help. Changes save as you go. Deleting an account (`src/app/api/account/delete`) needs the typed email, removes the account's songs, then deletes the Supabase user, which cascades all its rows.
- Private lessons (a section turned on in Settings, off by default): private students are dancers with `isStudent` (status active, waitlist, paused or past, plus their own `studentNotes`; `supabase/waitlist.sql`), lessons are in the `lessons` table, and `lesson_settings` holds the teacher's time zone, default Zoom link, weekly hours, booking link, offered lengths (any 10 to 240 minutes, up to 8), the booking page's own title and description, which fall back to the default text when empty, her photo (a small data URL), a price per length, her Venmo username, a payment note and how fast she usually confirms (`supabase/lessons.sql`, `supabase/booking-access.sql`, `supabase/booking-text.sql`, `supabase/booking-page.sql`). Students also keep how they want links sent (`contact_pref`: email, text or both). Times are stored as exact moments and shown in the teacher's and the student's time zones (`src/lib/tz.ts`, `src/lib/lessons.ts`). Lesson status colors are in `STATUS_COLORS`.
- The public booking page is `/book/<slug>` (`/book/demo` is a sample that saves nothing). Its routes in `src/app/api/book/[slug]` use the server-only `SUPABASE_SECRET_KEY` (`src/lib/supabase-admin.ts`) to read one teacher's open times and add requests; they only return the first name, photo, title, description, lengths, prices, Venmo, payment note, confirm speed, time zone and open times. The page shows a week grid, times grouped by morning, afternoon and evening, and a request form (dancer, age, optional parent, email, phone, how to send the link, optional goal); a request with an email that matches a student fills in what's missing on that student. When the signed-in teacher views her own page, a bar at the top links back to tempoh. Open times come from `src/lib/booking.ts` and skip requested and scheduled lessons, the buffer, and timed calendar events. The database refuses overlapping requested or scheduled lessons.
- No emails or texts go to students yet: approving a request shows the confirmation message on Home with Open in Messages or Open in Mail (by the student's choice) and Copy text. Real sending waits on a custom SMTP sender.
- "Try the demo" gives each visitor private sample data in server memory (`src/app/api/demo`), including sample students and lessons.
- API routes are in `src/app/api/` (dances, dancers, choreographers, classes, combos, songs, calendar, auth).

## Rules
- Changing a table or column means a new SQL file in `supabase/` that Jackie runs in the SQL editor, plus updating `schema.sql` and `src/lib/store/supabase.ts`. Every new table needs row level security and a `user_id` policy.
- Songs upload from the browser to a private Vercel Blob store (up to 100 MB, 4 MB in the demo); each dance or combo keeps a link to its song. Removing a dance or combo deletes its song.
- Never log or return secrets; keep them in `.env.local`. Only the Supabase URL and publishable key belong in the browser. `SUPABASE_SECRET_KEY` is only for the booking routes, server side, and must also be set in Vercel for the live booking page.
- Supabase's built-in email sender only reaches Jackie's own team address. Before anyone else signs up, a custom SMTP sender (Resend) is needed; then paste in `supabase/email-templates/`.

## Look and feel
Quiet, monochrome, rounded.
- Font: Plus Jakarta Sans (400-800)
- Colors (in `src/app/globals.css`): frame `#e9e9ec`, panel `#f6f6f7`, tiles `#ffffff`, ink `#18181b`, muted `#6b6b73`, danger `#b4233c`
- Radius 28px, soft lift shadow
- Type colors (`TYPE_COLORS` in `src/lib/derive.ts`, badges in `globals.css`): solos lavender `#cdbff7`/`#4e3399`, duos and trios pink `#f5bbd6`/`#8c2459`, groups green `#bedc93`/`#3f5e16`
- Logo: the "turn" mark (open circle, center dot, small dot) in white on a black circle (`src/components/LogoMark.tsx`, `src/app/icon1.svg`)

## Working here
- Deploy: `cd ~/choreo-hq && vercel deploy --prod`. Always run it from this folder; running it from `~` tries to upload the whole home folder. Ask before each production deploy.
- Code is on GitHub at https://github.com/jackaysdev/tempoh (public). Commit only when Jackie asks. This repo's local git config commits as Jacqueline Kosky and pushes through the jackaysdev gh login (renamed from jmariedev); don't change the global git identity. Never commit `.env.local` or real student names.
- The old addresses, https://tempohapp.vercel.app and https://choreo-hq.vercel.app, forward to the same path on hellotempoh with a 308 (`src/proxy.ts`). Keep both on the Vercel project. `APP_URL` is the hellotempoh address.
- tempoh used Notion as its database until November 2026. The old Notion pages were moved to Notion's trash on 2026-11-29 after the data was copied into Supabase.
- Songs upload to a private Vercel Blob store ("choreo-hq-songs") and play through hour-long presigned links.
- Copy and UI rules: no em dashes, no emojis, no eyebrow labels above titles, no gradients. Color is only for stages, dance types and lesson statuses. Use icons instead of emoji.

## Updates and to-dos (Notion)
Ideas, bugs and changes for tempoh are tracked in Jackie's "app updates" Notion database:
https://app.notion.com/p/d25a73a0c1bb47f28b57919e217c066a (data source `collection://a240fba4-441f-4f7e-9ec7-86e38c22651d`).
Each row links to its app through the `project` relation. This app's project page is https://app.notion.com/p/d5b7b64e63844395a14102439e992ed2.
Fields: `name`, `type` (idea, bug, update, polish), `status` (inbox, next, in progress, done), `priority` (high, medium, low), `notes`, `done on`.

- Before starting work, check this app's open items (status inbox, next or in progress) and mention any that relate to the task.
- When Jackie asks what's next, answer from this list: `next` first, then by priority.
- When you start an item, set its status to `in progress`. When it ships, set status `done`, set `done on` to today, and add a one-line note of what changed.
- If you notice a bug or idea outside the current task, add it as a new row (status `inbox`, the right `type`, linked to this project) instead of fixing it unasked.
- If the Notion tools aren't available, list the changes at the end of your reply so Jackie can update the database.

## Keep Notion in sync
This file is mirrored in the "claude context" toggle at the bottom of the tempoh page in Jackie's Notion projects database:
https://app.notion.com/p/d5b7b64e63844395a14102439e992ed2

Whenever you change this file, or change anything it describes (stack, commands, folder layout, rules, colors, fonts, logo), also:
1. Update this file so it stays accurate.
2. Update the "claude context" toggle on the Notion page to match. Use the Notion tools if they're connected; edit only that toggle and leave the rest of the page (description, to-do lists, cover, icon) alone.
3. If the project's status, live URL, tech stack or one-line notes changed, update those properties on the same Notion page too.

If the Notion tools aren't available, say so at the end of your reply and list what needs updating, so Jackie can do it.
