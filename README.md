Blood Donor Network (React + Supabase)

A production-grade, real-time Blood Donor Network web application designed to connect blood donors with urgent regional requests. Built using React (Vite), Tailwind CSS, Supabase (PostgreSQL + PostGIS), and Supabase Edge Functions, deployed on Vercel.

The platform leverages geospatial proximity querying (PostGIS) to match compatible donors within a specified radius and dispatches real-time multi-channel alerts (SMS/Email via Twilio & Resend) for urgent blood requests.

Tech Stack
Frontend: React (Vite), React Router v6, Tailwind CSS, Lucide Icons, Leaflet / MapLibre (GIS Rendering)

Hosting: Vercel

Backend & Database: Supabase (Auth, Realtime, PostgreSQL + PostGIS, Row Level Security)

Edge Services: Supabase Edge Functions (Deno)

Notifications: Twilio API (SMS), Resend API (Email), In-App Realtime NotificationsDatabase 

Driver: @supabase/supabase-js

Features

Geospatial Donor Matching: Uses PostGIS (ST_DWithin, ST_Distance) to find nearby donors within a dynamic kilometer radius.

Universal Blood Group Compatibility: Automated PostgreSQL function handling medical blood type compatibility rules ($O-$, $AB+$, etc.).

Real-time Status Sync: Subscribes to Supabase Realtime channels to track donor pledges and fulfilled units on live dashboards without page refreshes.

Urgent Broadcast Dispatcher: Triggered via Edge Functions to notify eligible, available donors via in-app alerts, SMS, and Email.

Role-Based Access Control: Separate flows and Row Level Security (RLS) policies for Donors and Admins.



Local Setup & Development

Prerequisites
Node.js (v18+)
Supabase CLI

Installation
Clone the repository:

Bash
git clone https://github.com/JosephRVayalat/BloodDonor.git

cd BloodDonor


Install dependencies:

Bash
npm install

Configure Environment Variables:

Create a .env file in the root directory:

Code snippet

VITE_SUPABASE_URL=https://your-supabase-project.supabase.co

VITE_SUPABASE_ANON_KEY=your-supabase-anon-key

Set up the database:

In the Supabase Dashboard -> SQL Editor, run each file in supabase/migrations in order (oldest first). If your project already has the first schema file applied, just run the newer ones.

Start the development server:

Bash
npm run dev


License
This project is open-source and available under the MIT License.
