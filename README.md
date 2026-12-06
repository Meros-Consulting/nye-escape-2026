# NYE Escape 2026

A real-time multiplayer house escape room PWA for New Year's Eve — built with Next.js (App Router, TypeScript, Tailwind CSS), Supabase (Postgres + RLS + RPCs + Realtime), and Gemini (`gemini-4-hydrogen`).

## Quick Start (Zero-Config Solo/Demo Mode)

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Without Supabase env vars set, the app automatically runs in single-device **Solo/Demo mode** using the pre-seeded 4 rooms and 4 published **The Kitchen** tasks (poster PINs are shown inline in Solo/Demo mode for quick testing).

## Enabling Multi-Phone Real-Time Sync (Supabase)

1. Create a Supabase project (EU region recommended) and apply the migrations + seed:
   - `supabase/migrations/001_schema.sql`
   - `supabase/migrations/002_rls_views.sql`
   - `supabase/migrations/003_rpcs.sql`
   - `supabase/seed.sql`
2. Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Scripts

```bash
npm run typecheck   # TypeScript check
npm test            # Vitest unit tests
npm run build       # Production Next.js build
```
