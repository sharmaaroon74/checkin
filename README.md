
# Sunny Days – Supabase Skeleton (Vite + React + TS)

Minimal starter wired to Supabase (Auth, RPCs, Realtime). Use this to deploy quickly, then replace UI with your full Version 5 screens.

## Local setup
1) Create `.env.local` in project root with:
   VITE_SUPABASE_URL=YOUR_URL
   VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
2) Install & run:
   npm install
   npm run dev
3) Login with your Supabase Auth user.

## Realtime
Enable Realtime for `public.roster_status` in Supabase (Database → Replication/Realtime). The app also does an optimistic UI update on button click.

## What to replace next
- Swap the simple list with your Bus/Center/Skip pages.
- Call the same RPCs for status changes.
- Add CSV import and schedules management.
