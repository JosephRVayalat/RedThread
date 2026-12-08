# RedThread

RedThread is a web app that connects blood donors with hospitals that need blood nearby.

When a hospital needs blood, an admin posts a request. RedThread finds donors who have a compatible blood type, are marked as available, and live within a set distance of the hospital. Those donors get an alert in the app, and for urgent requests also a text message and an email. Donors can then pledge to help, and admins track each request until it is filled.

> RedThread was previously called **Blood Donor Network**. You may still see the old name in a few places, such as `package.json`.

---

## Contents

- [What it does](#what-it-does)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Setup](#setup)
- [Deploying to Vercel](#deploying-to-vercel)
- [Security notes](#security-notes)
- [Known limitations](#known-limitations)

---

## What it does

There are two kinds of users: **donors** and **admins**. Everyone who signs up is a donor. An admin is a donor that you promote by hand (see [Make yourself an admin](#7-make-yourself-an-admin)).

### For donors

- **Sign up** with name, phone, email, password, blood group, and location. The location is picked on a map or by address.
- **See requests near you.** The dashboard lists open requests that need your blood type and are within range of where you live. Urgent ones come first.
- **Pledge to donate** on a request with one click. The admin then confirms the pledge and arranges the donation.
- **Turn availability on or off.** When you are off, you won't be alerted.
- **Get live alerts.** A notification bell shows new alerts as they arrive, without refreshing the page.
- **Reset a forgotten password** by email.

### For admins

- **Create blood requests** with hospital, blood group, units needed, urgency (normal or urgent), search radius in km, and a "required by" date.
- **Broadcast an alert** for a request. This notifies every matching donor:
  - Everyone gets an in-app notification.
  - For **urgent** requests, donors also get an SMS (Twilio) and an email (Resend).
  - A donor is never alerted twice for the same request, even if the button is pressed again.
  - Each admin can send at most **10 broadcasts per hour** (you can change this).
- **Manage pledges.** Confirm a donor's pledge, then mark it completed after they donate. Completing a pledge counts one unit toward the request and closes the request automatically when enough units are in.
- **Close requests** by marking them fulfilled or cancelled.
- **See analytics:** donations arranged, requests fulfilled, donor response rate, available donors by blood group, and recent requests.

---

## How it works

```
 Browser (React app on Vercel)
        │
        ├── sign in, read and write data ──►  Supabase
        │                                      • Auth (accounts, password reset)
        │                                      • Postgres + PostGIS (data, distance search)
        │                                      • Row Level Security (who can see what)
        │                                      • Realtime (live updates)
        │
        └── "Broadcast alert" ──►  Edge Function: dispatch-broadcast
                                     ├── checks the caller is an admin
                                     ├── checks the hourly limit
                                     ├── finds matching donors (PostGIS)
                                     ├── saves in-app notifications
                                     └── urgent only: SMS (Twilio) + email (Resend)
```

**Matching donors.** The database decides who is a match:

- **Blood type:** a function called `get_compatible_donors` holds the standard compatibility rules. For example, O- can give to everyone, and AB+ can receive from everyone.
- **Distance:** PostGIS measures the real distance between the donor's location and the hospital, and only keeps donors inside the request's radius.
- **Availability:** donors who switched availability off are skipped.

---

## Tech stack

| Part | What it uses |
| --- | --- |
| Frontend | React 18, Vite, React Router 6, Tailwind CSS, Lucide icons |
| Maps | Leaflet with react-leaflet, OpenStreetMap tiles, Nominatim for address lookup |
| Backend | Supabase: Auth, Postgres with PostGIS, Row Level Security, Realtime |
| Server code | One Supabase Edge Function (`dispatch-broadcast`), written in TypeScript for Deno |
| SMS | Twilio |
| Email | Resend |
| Hosting | Vercel |

---

## Project structure

```
src/
  pages/            One file per screen (sign in, donor dashboard, admin dashboard,
                    analytics, request detail, reset password)
  components/
    admin/          Create request form, broadcast button, pledge list
    donor/          Request card, availability switch, location picker (map)
    common/         Navbar, notification bell, route guard
    ui/             Shared building blocks (buttons, cards, badges, fields)
  context/          AuthContext: who is signed in and whether they are an admin
  hooks/            Live updates for a request, the donor's saved location
  services/         supabaseClient.js: the connection to Supabase
supabase/
  migrations/       Database setup, as SQL files you run in order
  functions/
    dispatch-broadcast/   The Edge Function that sends alerts
vercel.json         Makes page links like /reset-password work on Vercel
```

---

## Setup

You will need:

- [Node.js](https://nodejs.org/) version 18 or newer
- A free [Supabase](https://supabase.com/) account and project
- The [Supabase CLI](https://supabase.com/docs/guides/cli), to deploy the Edge Function
- Optional, for SMS and email alerts: a [Twilio](https://www.twilio.com/) account and a [Resend](https://resend.com/) account

### 1. Get the code

```bash
git clone https://github.com/JosephRVayalat/BloodDonor.git
cd BloodDonor
npm install
```

### 2. Connect the app to Supabase

Create a file called `.env` in the project folder (next to `package.json`) with:

```
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

You'll find both values in the Supabase dashboard under **Project Settings → API**.

- Use the **anon / public** key here. Never put the `service_role` key in this file. The frontend is public, and that key bypasses all security rules.
- `.env` is already in `.gitignore`, so it won't be committed.

### 3. Set up the database

The database is built from the SQL files in `supabase/migrations/`. Run them **by hand, one at a time, in this order**:

1. Open your project in the Supabase dashboard and go to **SQL Editor**.
2. For each file below, open it, copy everything, paste it into a new query, and click **Run**.

| Order | File | What it does |
| --- | --- | --- |
| 1 | `20260101000000_schema.sql` | Creates the tables, blood type rules, distance search, and security rules |
| 2 | `20261205000000_fix_admin_rls.sql` | Fixes the admin security rules, and stops users from making themselves admin |
| 3 | `20261205010000_dedupe_broadcast_notifications.sql` | Makes sure a donor gets only one alert per request |
| 4 | `20261208000000_broadcast_rate_limit.sql` | Adds the hourly broadcast limit |

Files 2 to 4 are safe to run more than once. File 1 is not: run it only on a new, empty project. If your project already has file 1, just run the newer ones.

### 4. Turn on live updates (Realtime)

Live updates are off by default in Supabase. In the SQL Editor, run:

```sql
ALTER PUBLICATION supabase_realtime ADD TABLE
  public.blood_requests, public.request_pledges, public.notifications;
```

Or turn on replication for those three tables under **Database → Replication**.

### 5. Set up sign-in and password reset

In the Supabase dashboard, go to **Authentication → URL Configuration**:

- **Site URL:** your app's address, for example `https://your-app.vercel.app` (use `http://localhost:5173` while testing on your computer).
- **Redirect URLs:** add `https://your-app.vercel.app/reset-password`, and `http://localhost:5173/reset-password` for local testing.

Without these, the link in the "reset your password" email won't open the app.

Also under **Authentication → Providers → Email**, keep **Confirm email turned off** for now. The sign-up form saves the donor's blood group and location straight after creating the account. With email confirmation on, there is no signed-in session yet at that moment, so that step fails. (See [Known limitations](#known-limitations).)

### 6. Run the app on your computer

```bash
npm run dev
```

Open the address it prints (usually http://localhost:5173) and create an account.

Other commands:

- `npm run build` makes a production build in `dist/`.
- `npm run preview` serves that build locally so you can check it.

### 7. Make yourself an admin

New accounts are always donors. To make an account an admin, sign up in the app first, then run this in the Supabase SQL Editor with your own email:

```sql
UPDATE public.profiles SET role = 'admin' WHERE email = 'you@example.com';
```

Sign out and back in. You'll now see the admin screens. Users can't make themselves admin from the app: a database rule blocks it.

### 8. Deploy the alert function (Edge Function)

The **Broadcast alert** button calls the `dispatch-broadcast` Edge Function. Deploy it with the Supabase CLI:

```bash
supabase login
supabase link --project-ref your-project-ref
supabase functions deploy dispatch-broadcast
```

Run the deploy command again whenever you change `supabase/functions/dispatch-broadcast/index.ts`.

### 9. Add the function's secrets (for SMS and email)

The function reads its keys from Supabase secrets, not from `.env`. Set them with:

```bash
supabase secrets set RESEND_API_KEY=your-resend-api-key
supabase secrets set TWILIO_ACCOUNT_SID=your-twilio-account-sid TWILIO_AUTH_TOKEN=your-twilio-auth-token TWILIO_PHONE_NUMBER=+15551234567
```

| Secret | Needed for | Required? |
| --- | --- | --- |
| `RESEND_API_KEY` | Sending emails | Only if you want email alerts |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` | Sending text messages | Only if you want SMS alerts |
| `BROADCAST_LIMIT_PER_HOUR` | Broadcasts each admin can send per hour | No, defaults to 10 |

- If a key is missing, that channel is simply skipped. In-app alerts always work.
- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided to the function automatically. You don't set them.
- **Change the "from" email address.** In `supabase/functions/dispatch-broadcast/index.ts`, replace `alerts@donornetwork.org` with an address on a domain you have verified in Resend, then deploy the function again.

---

## Deploying to Vercel

1. Push the code to GitHub.
2. In [Vercel](https://vercel.com/), click **Add New → Project** and import the repository. Vercel detects Vite on its own (build command `npm run build`, output folder `dist`).
3. Under **Settings → Environment Variables**, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` with the same values as your `.env`.
4. Deploy. Every push to `main` deploys again automatically.
5. Put your Vercel address into Supabase's Site URL and Redirect URLs (see [step 5](#5-set-up-sign-in-and-password-reset)).

`vercel.json` sends every page address to the app, so links like `/reset-password` or `/requests/123` work when opened directly.

---

## Security notes

- **Row Level Security (RLS)** is on for every table. In short:
  - Donors can only see and change their own profile, pledges, and notifications.
  - Donors can see open requests, but cannot create or change them.
  - Donors can only pledge as "willing" or cancel. Only admins can confirm or complete a pledge.
  - Admins can see and manage everything.
- **Nobody can promote themselves to admin** from the app. Role changes must come from an admin or the SQL Editor.
- **The alert function checks who is calling.** It refuses anyone who isn't signed in as an admin, so the public key alone can't trigger alerts.
- **Broadcasts are rate limited** (10 per admin per hour by default), so a misused account can't send a flood of paid SMS and emails.
- **Keep secrets out of the code.** Only the Supabase URL and anon key go in the frontend. Twilio, Resend, and the service role key live only in Supabase secrets. Never commit a `.env` file.

---

## Known limitations

- **Email confirmation must stay off** (see [step 5](#5-set-up-sign-in-and-password-reset)). Supporting it means saving the donor's details after they confirm, which the app doesn't do yet.
- **Units donated are counted by the browser.** When an admin completes a pledge, the app updates the request's count from the admin's browser. It works, but two admins doing this at the same moment could miscount. Moving it into the database would fix that.
- **Database changes are run by hand** in the SQL Editor, in order. There is no automatic migration step.
- **There are no automated tests yet.**
