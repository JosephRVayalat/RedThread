# RedThread

RedThread is a web app that connects blood donors with hospitals that need blood nearby.

When a hospital needs blood, an admin posts a request. RedThread finds donors who have a compatible blood type, are marked as available, and live within a set distance of the hospital. Those donors get an alert in the app, and for urgent requests also a text message and an email. Donors can then pledge to help, and admins track each request until it is filled.

<p>
  <img src="docs/screenshots/03-donor-dashboard.jpg" alt="Donor dashboard" width="62%" />
  <img src="docs/screenshots/13-mobile-dashboard.jpg" alt="Donor dashboard on a phone" width="22%" />
</p>

More screenshots are in [`docs/screenshots`](docs/screenshots).

---

## Contents

- [What it does](#what-it-does)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Setup](#setup)
- [Upgrading an existing project](#upgrading-an-existing-project)
- [Tests and checks](#tests-and-checks)
- [Deploying to Vercel](#deploying-to-vercel)
- [Security notes](#security-notes)
- [Known limitations](#known-limitations)

---

## What it does

There are two kinds of users: **donors** and **admins**. Everyone who signs up is a donor. An admin is a donor that you promote by hand (see [Make yourself an admin](#7-make-yourself-an-admin)).

### For donors

- **Sign up** with name, phone, email, password, blood group, and location. Search an address, tap the map, or use your current location. Sign-up works with or without email confirmation.
- **Your donor card** shows your blood group, who your blood can help, whether you can donate today, and an on/off switch for alerts.
- **Donation cooldown.** After a donation, RedThread counts down to the day you can give again (90 days by default) and doesn't alert you until then. Donated somewhere else? Add the date on your profile.
- **Requests near you.** Open requests that need your blood group, within range of your saved address (or your current location, if you ask). Urgent and soonest first; requests past their date are hidden.
- **Pledge in one tap,** and **withdraw** if plans change. You can pledge again later.
- **Request page** with a map, directions, how many units are still needed, and a **Share** button that sends a ready-made message to WhatsApp, SMS or anywhere else.
- **Upcoming donations and history.** Active pledges sit at the top of your dashboard; past donations and your total are on your profile.
- **Profile page** to change your name, phone, blood group, location and last donation date.
- **Live notifications.** The bell shows new alerts as they arrive; clicking one opens its request.
- **Install it on your phone** from the browser menu ("Add to Home screen"). On phones the app has a bottom tab bar.
- **Reset a forgotten password** by email.

### For admins

- **Requests dashboard** with counts of open, urgent and overdue requests and pledges waiting for confirmation, plus search and status filters.
- **Create blood requests** with hospital (search its address or tap the map), blood group, units needed, urgency, alert radius and a "needed by" date.
- **Broadcast an alert** for a request. This notifies every matching donor who is available and not in their cooldown:
  - Everyone gets an in-app notification.
  - For **urgent** requests, donors also get an SMS (Twilio) and an email (Resend), with a link to the request.
  - A donor is never alerted twice for the same request, even if the button is pressed again.
  - Each admin can send at most **10 broadcasts per hour** (you can change this).
- **Manage pledges.** Call or email the donor, confirm them, then mark the donation done (or mark a no-show). The database counts the unit, records the donor's donation date, and closes the request when enough units are in.
- **Donor directory.** Every donor with their status (ready, recovering, paused), donation count and contact buttons. Filter by blood group and status, or search.
- **Analytics:** donations, requests fulfilled, response rate, donors ready now, a 12-week donations chart, and donors by blood group split into ready and recovering.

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
- **Cooldown:** donors who gave blood less than `donation_interval_days()` ago (90 by default) are skipped. A donor can still pledge to a request whose date falls after their cooldown ends.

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
  pages/            One file per screen, each loaded only when opened
  components/
    admin/          Create request form, broadcast button, pledge list, weekly chart
    donor/          Donor card, request card, upcoming donations, blood group picker,
                    compatibility guide
    requests/       Share button
    map/            Location picker (address search + map) and read-only map,
                    loaded only on pages that show a map
    common/         Navbar, mobile tab bar, notification bell, route guard
    ui/             Shared building blocks (buttons, cards, badges, fields, toasts,
                    dialog, switch, empty states)
  context/          AuthContext: who is signed in, their profile and donor profile
  hooks/            Live request data, the donor's pledges, device location
  lib/              Blood group rules, cooldown, formatting, chart helpers (+ tests)
  services/         supabaseClient.js: the connection to Supabase
supabase/
  migrations/       Database setup, as SQL files you run in order
  tests/            Database tests (run on a local Postgres + PostGIS)
  functions/
    dispatch-broadcast/   The Edge Function that sends alerts
public/             App icon and web app manifest
.github/workflows/  CI: lint, unit tests, build, database tests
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
git clone https://github.com/JosephRVayalat/RedThread.git
cd RedThread
npm install
```

### 2. Connect the app to Supabase

Copy `.env.example` to `.env` in the project folder (next to `package.json`) and fill it in:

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
| 5 | `20261213000000_donor_lifecycle.sql` | Donation cooldown, records donations when a pledge is completed, sign-up that works with email confirmation, the "requests near me" search, safer pledging, and live updates |

Files 2 to 5 are safe to run more than once. File 1 is not: run it only on a new, empty project. If your project already has file 1, just run the newer ones.

### 4. Turn on live updates (Realtime)

File 5 turns these on for you. If live updates still don't arrive, check that the three tables are listed under **Database → Replication**, or run this in the SQL Editor:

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

**Confirm email** (under **Authentication → Providers → Email**) can be on or off. With it on, new donors see a "check your email" message after signing up; their blood group and location are already saved by the database. Add your site's address (for example `https://your-app.vercel.app/`) to the Redirect URLs so the confirmation link opens the app.

### 6. Run the app on your computer

```bash
npm run dev
```

Open the address it prints (usually http://localhost:5173) and create an account.

Other commands:

- `npm run build` makes a production build in `dist/`.
- `npm run preview` serves that build locally so you can check it.
- `npm run lint` and `npm test` check the code (see [Tests and checks](#tests-and-checks)).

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
supabase secrets set APP_URL=https://your-app.vercel.app
supabase secrets set RESEND_API_KEY=your-resend-api-key RESEND_FROM="RedThread <alerts@your-domain.org>"
supabase secrets set TWILIO_ACCOUNT_SID=your-twilio-account-sid TWILIO_AUTH_TOKEN=your-twilio-auth-token TWILIO_PHONE_NUMBER=+15551234567
```

| Secret | Needed for | Required? |
| --- | --- | --- |
| `APP_URL` | Links to the request in SMS and email | Recommended |
| `RESEND_API_KEY`, `RESEND_FROM` | Sending emails. `RESEND_FROM` must be on a domain you verified in Resend | Only if you want email alerts |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` | Sending text messages | Only if you want SMS alerts |
| `BROADCAST_LIMIT_PER_HOUR` | Broadcasts each admin can send per hour | No, defaults to 10 |

- If a key is missing, that channel is simply skipped. In-app alerts always work.
- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided to the function automatically. You don't set them.

---

## Deploying to Vercel

1. Push the code to GitHub.
2. In [Vercel](https://vercel.com/), click **Add New → Project** and import the repository. Vercel detects Vite on its own (build command `npm run build`, output folder `dist`).
3. Under **Settings → Environment Variables**, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` with the same values as your `.env`.
4. Deploy. Every push to `main` deploys again automatically.
5. Put your Vercel address into Supabase's Site URL and Redirect URLs (see [step 5](#5-set-up-sign-in-and-password-reset)).

`vercel.json` sends every page address to the app, so links like `/reset-password` or `/requests/123` work when opened directly.

---

## Upgrading an existing project

If your Supabase project already runs an earlier version of RedThread, do these once, in order:

1. Run any of migrations 3 to 5 that you haven't run yet (see [step 3](#3-set-up-the-database)). File 5 is new in this version.
2. Redeploy the alert function: `supabase functions deploy dispatch-broadcast`.
3. Set the new secrets `APP_URL` and `RESEND_FROM` (see [step 9](#9-add-the-functions-secrets-for-sms-and-email)).
4. Deploy the frontend (Vercel does this when the change reaches `main`).

Deploy the frontend and run file 5 close together: the new app uses database functions that file 5 adds, and file 5 removes a rule the old app used for pledging.

To change the cooldown from 90 days, edit `donation_interval_days()` near the top of file 5 and run that statement again, and change `DONATION_INTERVAL_DAYS` in `src/lib/blood.js` to match.

---

## Tests and checks

| Command | What it checks |
| --- | --- |
| `npm run lint` | ESLint, including the rules of React hooks |
| `npm test` | Unit tests for blood group compatibility, cooldown dates and formatting |
| `npm run test:db` | Runs every migration on an empty Postgres + PostGIS database, twice, then tests the database rules: sign-up, the donor feed, pledging and withdrawing, cooldown, donation counting and who can see what |

`npm run test:db` needs a throwaway Postgres server with PostGIS. It creates and drops its own database. With Docker:

```bash
docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=postgres postgis/postgis:16-3.4
DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres npm run test:db
```

GitHub Actions runs all three on every pull request (`.github/workflows/ci.yml`).

---

## Security notes

- **Row Level Security (RLS)** is on for every table. In short:
  - Donors can only see and change their own profile, pledges, and notifications.
  - Only signed-in users can see requests. Donors see open requests, plus any request they pledged to.
  - Donors pledge through one database function that checks the request is open, their blood group is compatible and they are out of their cooldown. They can withdraw a pledge; only admins can confirm or complete one.
  - Admins can see and manage everything.
- **Nobody can promote themselves to admin** from the app. Role changes must come from an admin or the SQL Editor.
- **The "requests near me" search uses the signed-in donor,** so nobody can ask for another donor's matches.
- **The alert function checks who is calling.** It refuses anyone who isn't signed in as an admin, so the public key alone can't trigger alerts.
- **Broadcasts are rate limited** (10 per admin per hour by default), so a misused account can't send a flood of paid SMS and emails.
- **Keep secrets out of the code.** Only the Supabase URL and anon key go in the frontend. Twilio, Resend, and the service role key live only in Supabase secrets. Never commit a `.env` file.

---

## Known limitations

- **Database changes are run by hand** in the SQL Editor, in order. There is no automatic migration step.
- **One cooldown for everyone.** Guidelines differ by country and sex (India's NBTC: 90 days for men, 120 for women). RedThread uses one interval for all donors.
- **Address search uses OpenStreetMap's free Nominatim service,** which allows about one search a second. For heavy use, switch to a paid geocoder.
