# Setting up tempoh's Supabase

One-time setup for tempoh's own sign-in and database (replacing Notion). Do these in order. Keys only ever go into `.env.local` and Vercel; don't paste them into chat.

## 1. Make the project
1. Go to https://supabase.com/dashboard and choose **New project**, using your personal organization (the same one as sprig and daybook).
2. Name it `tempoh`. Pick the region closest to you (East US).
3. Let Supabase make a database password and save it in your password manager. The app never needs it.

## 2. Add the tables
1. In the project, open **SQL Editor**, then **New query**.
2. Paste in everything from `supabase/schema.sql` and press **Run**. It should say "Success. No rows returned".
   Then do the same with `supabase/lessons.sql` and `supabase/booking-access.sql`, for private lessons and the booking page.
3. **Table Editor** should now show choreographers, classes, combos, dance_dancers, dancers, dances and profiles, each marked as protected by row level security.

## 3. Sign-in addresses
**Authentication**, then **URL Configuration**:
- Site URL: `https://hellotempoh.vercel.app`
- Redirect URLs, add both:
  - `https://hellotempoh.vercel.app/**`
  - `http://localhost:3457/**`

## 4. Email and password
**Authentication**, then **Sign In / Providers**, then **Email**:
- Email sign-in on, and **Confirm email** on.
- Minimum password length: `8`.

Supabase's built-in email sender only sends to people on your Supabase team and only a few emails an hour. That's fine while tempoh is just you. Before anyone else signs up, connect a real sender (Resend, like the MADN work) under **Authentication**, then **Emails**, then **SMTP Settings**.

## 5. Emails
**Authentication**, then **Emails**:
- **Confirm sign up**: paste in `supabase/email-templates/confirm-signup.html`.
- **Reset password**: paste in `supabase/email-templates/reset-password.html`.
- Set the subjects from `supabase/email-templates/SUBJECTS.md`.

## 6. Google sign-in
In Google Cloud (https://console.cloud.google.com):
1. Make a new project called `tempoh`, or use one you already have.
2. **APIs & Services**, then **OAuth consent screen** (now called **Google Auth Platform**):
   - App name `tempoh`.
   - Your email as the support and developer contact.
   - Audience **External**.
   - Under **Data access**, add the scopes `openid`, `.../auth/userinfo.email` and `.../auth/userinfo.profile`.
3. Under **Audience**, press **Publish app** so it isn't stuck in testing. Those three basic scopes don't need Google's review.
4. **Clients**, then **Create client**:
   - Type **Web application**, name `tempoh`.
   - Authorized JavaScript origins: `https://hellotempoh.vercel.app` and `http://localhost:3457`.
   - Authorized redirect URI: the **Callback URL** shown in Supabase under **Authentication**, then **Sign In / Providers**, then **Google**. It looks like `https://<your-project-ref>.supabase.co/auth/v1/callback`.
5. Copy the Client ID and Client secret into that same Supabase Google page, turn Google on and press **Save**.

## 7. Keys for the app
In Supabase, open **Project Settings**, then **API Keys** (the project URL is under **Data API**). Add two values to `~/choreo-hq/.env.local`, and to Vercel with `vercel env add <NAME> production` run from `~/choreo-hq`:

```
NEXT_PUBLIC_SUPABASE_URL=            # the project URL, https://<ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY= # starts with sb_publishable_
```

Both are safe in the browser; row level security protects the data. Don't add the secret key. The one-time Notion copy in phase 4 will say if it needs one, and only locally.

`TOKEN_ENCRYPTION_KEY` stays as it is. It still encrypts the calendar link.
