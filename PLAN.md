# NYE Escape: Architecture, Implementation & Deployment Plan (v2)

> **Status:** Phase 1 (plan + visual mockups). Full implementation starts after sign-off.
> **Event date:** Thursday 31 December 2026. **Time remaining at v2:** about 25 days.
> **Confirmed scale:** one house, 1 host, **12 guests in 3 teams of about 4**, 4 rooms.

---

## ✅ Confirmed Decisions (6 Dec)

| Topic | Decision | What it changes in the plan |
|---|---|---|
| Time limit | **Yes, but keep it stress-free** | See **3.8 Calm Time Model**. No ticking clocks on phones, no public per-team times during play, gentle heads-ups only, and a celebratory wrap-up instead of a "fail" screen. |
| Headcount | **12 guests, 3 teams** | With 3 teams and 4 rooms, **there's always a free room**, so routing never makes a team share or wait. Team size is capped at 5 to keep teams balanced. |
| Other 3 rooms | **Host photographs them** | Photo shot-list added (3.4). Photos are needed by **14 Dec** so AI drafts and the in-room verify can finish by 19 Dec. |
| Rewards | **Animated card only** | Video upload/playback is **removed from scope**. Every room escape and the game finish use the animated celebration card. |
| Store packaging | **Post-NYE, optional** | Stays in Phase 7 and doesn't block anything. |
| AI nudges | **Free** | No time cost for nudges. Tiered hints keep their small cost, which only counts as a tiebreak (3.8). |
| Timezone | Assumed **Europe/London** | Configurable in admin. |

---

## 0. v2 Review: What Changed and Why

A second pass on v1 turned up some real correctness problems, some unneeded scope, and some risks specific to party night. Each one is listed here so the reasons for the changes are clear.

### 0.1 Correctness fixes (v1 was wrong or misleading)
| # | v1 said | Problem | v2 fix |
|---|---|---|---|
| 1 | "Local/seed fallback (`localStorage` + `BroadcastChannel`) keeps teams synced" | `BroadcastChannel` only syncs tabs **on the same device**. It can't sync several phones. | Renamed to **Solo/Demo mode**: one device only, for development, demos and screenshots. Multiplayer requires Supabase. Stated plainly everywhere. |
| 2 | Haptics via `navigator.vibrate` | **iOS Safari doesn't support the Vibration API.** | Haptics only where available (Android). On iOS, sound and visual feedback carry the moment. Native haptics only in the optional Capacitor build. |
| 3 | Sound effects "just work" | iOS needs a **user gesture to unlock `AudioContext`**, and the ring/silent switch mutes Web Audio. | Unlock audio on the first "Join Team" tap. Show a one-time "🔔 Sound on? Check your silent switch" tip. Never rely on audio alone for feedback. |
| 4 | QR scanned with the native camera opens the deep link | On iOS, an **installed PWA has storage separate from Safari**. A native-camera scan opens Safari, where there's **no team session**, so the player gets "logged out". | (a) The **in-app scanner is the main path**. (b) The 4-digit PIN is always offered. (c) **Rejoin flow:** enter the team code and pick your nickname to restore the session on any browser. (d) Don't push iOS home-screen install. Playing in a Safari tab is the recommended default. |
| 5 | `BarcodeDetector` + `jsqr` fallback | `BarcodeDetector` isn't available in iOS Safari, so most iPhone guests would use the fallback. | Use a single scanning library (`jsqr` or `qr-scanner`) on all platforms for consistent behaviour. Treat `BarcodeDetector` as an optional fast path only. |
| 6 | Tables readable with the anon key | With default access, **`accepted_answers`, `hints` and `entry_code` would be readable** from the browser. Anyone could skip rooms or read answers in DevTools. | **RLS deny-by-default.** Clients read only safe views (`v_team_state`, `v_leaderboard`, `v_task_public`). **All writes go through Postgres RPCs** (`SECURITY DEFINER`). Answers, hints and entry codes never reach the client until earned. |
| 7 | Answer check in an API route, then a separate state update | Two teammates submitting at the same moment could **double-advance the room** or double-count. | A single transactional RPC `submit_answer()` does row locking and idempotent "already solved" handling. |
| 8 | Staggered routing via fixed `k % 4` rotation | Works for ≤4 teams moving at the same pace. With 5+ teams, or a fast team catching a slow one, rooms **collide anyway**. | **Dynamic routing:** start rooms are staggered. After that, each "next room" is the **least-occupied unvisited room** (tie-break: the team's rotation order). Host can override. |
| 9 | 3-digit lock (`224`) with unlimited guesses | The 1,000-combination space can be **brute-forced** by spamming. | **Wrong-guess cooldown:** after 5 wrong answers in 60 s, a 20 s cooldown applies, synced to the team. |
| 10 | AI nudge calls Gemini on every wrong guess | This adds latency and cost, fails offline, and risks **the model leaking the answer** (it's in the prompt). | **Deterministic partial-match feedback first** (`answer_parts`, e.g. "2 of 3 parts correct"). Gemini nudges are optional, rate-limited, and **post-filtered** so they never contain answer tokens the team hasn't already guessed. |
| 11 | Admin PIN `2026` shown in the admin header mockup; host controls on `/leaderboard` | The TV is a public surface, and `2026` is the most guessable PIN on NYE. | PIN is env-configurable (default `2026` as requested) and never displayed. Admin auth is rate-limited. `/leaderboard` is **read-only**. Broadcast and override controls live only in `/admin`. |

### 0.2 Scope changes (focus on what matters by 31 Dec)
- **App Store / Play Store packaging moved to optional Phase 7 (post-NYE).** Apple review takes time, and a single-event party app is at real risk of rejection under Guideline 4.2 (Minimum Functionality). The PWA in a browser tab is the most reliable path for guests on the night. `packaging/` docs and configs are still written, but they don't block launch.
- **Gemini puzzle generation is a host drafting tool, not a source of truth.** Vision models are unreliable at **counting** (balls, handles, wings). Every generated puzzle needs a **host in-room verification** before it can be published.

### 0.3 Party-night risk additions (new in v2)
- **Physical-state drift:** casserole pots may be **in use cooking dinner** on NYE, croquet balls get moved, magnets slide. New **Pre-Game Room Check** screen lists each task's physical dependencies as a checklist, and accepted answers can be **edited live**.
- **Wi-Fi dead zones:** auto-reconnect Realtime, queue submissions locally, and show a calm "Reconnecting…" pill. Printable **paper backup pack** (clue cards + host answer sheet).
- **Phones sleeping / TV dimming:** Screen Wake Lock API on `/play` and `/leaderboard`.
- **Supabase free-tier pause:** inactive free projects can be paused. Keep the project active (CI ping or rehearsal) in the days before NYE and **verify the status on 31 Dec**.
- **"Call the Host" button** in the hint drawer sends an alert to the admin console.
- **Game end before midnight:** play stops at a configurable time (default **23:45**) so everyone is at the TV for the countdown. The TV switches to a full-screen **midnight takeover** at 23:59.

---

## 1. Product Vision & Visual Direction ("Uncluttered Modern")

A real-time multiplayer house escape room. Guests play on their phones in teams, move between 4 physical rooms, and solve zero-prop observation puzzles. The host runs things from an admin console and casts a live leaderboard to the living-room TV.

### Design principles (unchanged from v1, as shown in the mockups)
- **One thing at a time:** current room, progress segments, active clue, answer field, discreet QR/sound icons, hint drawer, and a calm team-sync footer. No sidebars or dense widgets on mobile.
- **Palette:** canvas `#0C0E13`, card `#141821`, input well `#1B202C`, border `rgba(255,255,255,0.08)`, text `#F5F7FA` / `#98A2B3`, gold `#E5B85B` (CTA, active, #1), emerald `#34D399` (solved/online), coral `#F87171` (wrong/penalty).
- **Type:** Inter / Plus Jakarta Sans for UI. JetBrains Mono with `tabular-nums` for codes and timers. **Self-hosted** via `next/font` (works offline, no layout shift).
- **Ergonomics:** ≥48px targets, `viewport-fit=cover` + `env(safe-area-inset-*)`, `inputmode="numeric"` and `autocomplete="off"` / `autocapitalize="characters"` on answer fields, native `<dialog>` for sheets and modals, ARIA live region for guess results, `prefers-reduced-motion` respected (confetti off).
- **Error states are designed, not left as defaults:** wrong guess (coral shake + partial count), cooldown, reconnecting, wrong room, game paused/ended.

---

## 2. Architecture & Stack

```mermaid
flowchart TB
  subgraph Clients["Clients"]
    Mobile["Player PWA (/play, /enter/[slug], /join)"]
    Admin["Host Admin (/admin)"]
    TV["TV Leaderboard (/leaderboard, read-only)"]
  end

  subgraph Netlify["Netlify"]
    Next["Next.js App Router (OpenNext runtime)"]
    Fn["Route handlers: AI generate, AI nudge, admin auth, uploads"]
  end

  subgraph Supabase["Supabase"]
    DB[("Postgres + RLS (safe views only)")]
    RPC["RPCs: join_team, unlock_room, submit_answer, reveal_hint"]
    RT["Realtime: postgres_changes + Presence"]
    ST["Storage: room photos"]
  end

  Gemini["Gemini API (gemini-2.5-flash)"]

  Mobile -- "RPC (anon key)" --> RPC
  RPC --> DB
  DB --> RT
  RT -. "live updates" .-> Mobile
  RT -. "live updates" .-> TV
  RT -. "live updates" .-> Admin
  Admin --> Fn
  Mobile -- "optional nudge" --> Fn
  Fn -- "service role" --> DB
  Fn --> Gemini
  Fn --> ST
```

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js (App Router, TS) + Tailwind | Zero-config on Netlify, server routes keep Gemini/service keys private. |
| Game logic | **Postgres RPCs in Supabase** | Atomic and race-free. Answers never leave the DB. One source of truth for phones, TV and admin. |
| Realtime | Supabase `postgres_changes` (team rows, events) + **Presence** (phones online per team / room) | Sub-second sync, built-in reconnect. |
| AI | `@google/genai` with **`gemini-2.5-flash`**, server-only | Multimodal drafting + short nudges. Structured JSON output with schema validation (`zod`). |
| QR | `qrcode` (SVG posters) + `qr-scanner`/`jsqr` (in-app scan) | Works the same on iOS and Android. |
| Sound | Web Audio synth (`src/lib/audio.ts`), unlocked on first gesture | No audio assets. Mute persisted in `localStorage`. |
| Solo/Demo mode | `MemoryGameStore` behind the same `GameStore` interface | **Single-device** demos and dev without Supabase. **Not multiplayer.** |

---

## 3. Core Features

### 3.1 Teams, identity & sync
- `/` → nickname → **Create team** (4-letter code from an unambiguous alphabet, no `I O 0 1`, plus a profanity blocklist) or **Join** (`/join?code=STAR` link via `navigator.share()` with clipboard fallback).
- Identity is a random `device_id` (localStorage) + `team_id`. No accounts.
- **Rejoin:** enter the team code and tap your nickname. Fixes lost sessions, browser switches and the iOS PWA/Safari split.
- Everything visible on the team (solves, hints, room unlocks, cooldowns) syncs to all phones. The footer shows `TEAM STAR · 3 phones online` via Presence.
- Optional team size limit (default 6) to keep teams balanced.

### 3.2 Room entry, anti-skip & routing
- **Gate:** a team's next room is locked until they scan its doorway QR (`/enter/<slug>?k=<token>`) or type its 4-digit PIN. The `unlock_room()` RPC validates:
  - correct room → unlock and start the room timer
  - a different room → friendly redirect ("You're at **The Plug**, but your next stop is **The Kitchen**")
  - rate-limited per team (stops PIN guessing)
- **Routing:**
  1. **Start room:** rotate through the 4 rooms in team-creation order (Team A Kitchen, Team B Plug, Team C Green Room, Team D Great Hall, Team E Kitchen…).
  2. **Next room:** the least-occupied room the team hasn't cleared yet (occupancy = teams currently unlocked in it). Tie-break: the team's rotation order.
  3. **Host override:** reassign or force-unlock from `/admin`.
- The next room is assigned **when the previous room is escaped** and shown on the reward screen (as in mockup 02).
- **With 3 teams:** start rooms are Kitchen, The Plug and The Green Room. The Great Hall starts empty, so whoever escapes first always has an unoccupied room to go to. No team ever waits or shares a room.
- **Posters (`/admin/posters`):** A4 print CSS (`@page { size: A4; margin: 14mm }`), one per page: room name, large QR, backup PIN, short instructions. Also prints a **host answer sheet** and **paper clue cards** (backup pack).

### 3.3 Puzzles, answers & hints
- **Normalization**, implemented once in SQL and mirrored in TS (shared test vectors keep them in sync):
  ```sql
  upper(regexp_replace(unaccent(input), '[^A-Za-z0-9]', '', 'g'))
  ```
- **Answer parts** (new) give deterministic partial feedback without AI:
  ```ts
  // Task 2: The Hearth & The Casseroles
  answer_parts: [["CUISINE"], ["ORANGE", "RED"], ["WHITE"]]
  // Guess "CUISINE ORANGE" → "Close: 2 of 3 parts right"
  ```
  Feedback reveals **how many** parts are right, not which ones.
- **Tiered hints** (team-wide, synced, unlock in order): Tier 1 `+30s`, Tier 2 `+60s`, Tier 3 `+120s`. These costs count **only as a tiebreak** in the final ranking. Phones show "Hint used" rather than a penalty number (see 3.8).
- **AI smart nudge (free):** after 2+ wrong guesses on a task, the drawer offers "Get a nudge". `/api/ai/nudge` sends the task, its parts, and the team's last guesses to Gemini with a "never reveal" instruction. Then a **server-side post-filter** rejects any reply containing answer tokens the team hasn't already guessed, falling back to the next unrevealed hint text. Max 1 nudge per task per 2 minutes. **No time cost.**
- **Stuck helper:** if a team has been on one task for 8+ minutes, the hint drawer gently pulses with "Want a free nudge?" Players are never forced to take it.
- **Cooldown:** 5 wrong in 60 s → 20 s team cooldown (shown as a calm countdown on the submit button).

### 3.4 AI puzzle drafting (host tool)
1. Host uploads 3–6 photos per room (resized client-side to ≤1600px before upload). **Shot-list for best results:**
   - One wide shot from the doorway, then one from the opposite corner.
   - Close-ups of anything with **words, numbers or logos** (signs, books, magnets, labels, posters, clocks).
   - Close-ups of **countable or colourful groups** (cushions, frames, candles, handles, ornaments).
   - Daytime light plus the lights you'll actually have on NYE (fairy lights, lamps), with no people in shot.
   - Only things that **will still be there and unchanged on 31 Dec**: skip food, drinks, coats and anything you'll tidy away.
2. `/api/ai/generate-puzzles` → `gemini-2.5-flash`, `responseMimeType: application/json` + schema → 3–5 **draft** tasks: `title, prompt, input_type, accepted_answers[], answer_parts[], hints[3], physical_dependencies[], confidence`.
3. Drafts land as `status = 'draft'`. Any task with a **count-based answer is flagged "verify in room"**.
4. **Verify mode:** host walks the room with their phone, confirms or edits each answer, and publishes. Only `published` tasks are playable.

### 3.5 Sound, rewards & celebration
- Sounds: unlock, wrong, hint, solved, room escaped, game complete, midnight fanfare (TV only). Mute toggle in the header.
- **Reward card (only reward type):** on room escape, an animated celebration card (mockup 02) with a gold shimmer, gentle confetti, a per-room message (editable in admin), "Rooms cleared 1/4", and the next room. Task solves get a lighter inline emerald "Solved ✓" moment. Confetti is skipped under reduced motion. **No video upload or playback** (removed from scope, along with `reward_video_url`).
- **Game complete** screen: rooms and tasks cleared, a fun stat ("Fewest hints!", "Fastest Kitchen!"), and "Head to the TV for midnight 🥂". Total time is revealed there, not before.

### 3.6 Host admin (`/admin`)
- PIN gate → `HttpOnly`, `SameSite=Lax`, signed session cookie (8 h). 5 wrong attempts → 5 min lockout.
- Tabs:
  1. **Rooms & Puzzles:** edit rooms/tasks/answers/hints, upload media, AI drafting, verify & publish.
  2. **Live Control:** teams, current rooms, presence, help requests, force unlock/reassign, adjust penalties, **pause/resume game**, broadcast banner, end game.
  3. **Pre-Game Check (new):** checklist built from every task's `physical_dependencies` ("2 lidded pots on range cooker: orange left, white right"), plus Supabase/Realtime health and a test-team dry-run.
  4. **Print:** posters, answer sheet, clue cards.
- **Game states:** `setup → lobby → live → paused → wrap_up → ended`. Game window defaults to 90 min with `end_at` set from the start time, plus a +10 min extend button.

### 3.7 TV leaderboard (`/leaderboard`)
- Read-only, 16:9, readable from 3 m+, no scrollbars, cursor hidden, wake lock on.
- Header countdown to midnight. Ranked standings. 2×2 room occupancy grid. One-line activity ticker. Host broadcast banner.
- **Ranking:** rooms cleared ↓, then tasks solved ↓, then effective time (elapsed + hint costs) ↑.
- **During play the TV shows progress, not times** (rooms and tasks cleared, current room). Times and the tiebreak are revealed only on the end-of-game podium.
- **Phases:** lobby (join QR on screen + team list) → live (as in mockup 04) → ended (podium) → **midnight takeover** at 23:59:00 (full-screen countdown, fanfare at 00:00).

### 3.8 Calm Time Model (new)
Goal: a real finish line that doesn't make anyone anxious.
- **One game window, not per-room clocks.** Default **90 minutes** (e.g. 22:00–23:30, set in admin), leaving a buffer before midnight. Times are still recorded per room for the post-game stats.
- **Phones show no countdown and no elapsed timer during play.** (The `14:22` clock is removed from mockup 01.)
- **Gentle heads-ups only:** a soft banner and chime at **20 minutes left** ("About 20 minutes to go, no rush 🥂") and at **5 minutes left** ("Last few minutes, finish the clue you're on").
- **Wrap-up, not lockout:** when the window ends, teams can **finish the task they're currently on** (2-minute grace), then see a celebration card ("Time's up, brilliant effort! You cleared 3 of 4 rooms"). There's no "failed" or "game over" wording anywhere.
- **Host flex:** admin can **extend by +10 min** or pause, e.g. if dinner runs late.
- **TV keeps the midnight countdown** (festive), not a game-ending countdown.

---

## 4. Data Model (Supabase)

```sql
-- Tables (RLS enabled, NO direct client select/insert/update)
games(id, slug, title, status, start_at, end_at, midnight_at timestamptz,
      timezone text default 'Europe/London', broadcast text, broadcast_at, paused_at)

rooms(id, game_id, slug unique, name, subtitle, sort_order,
      entry_code char(4), qr_token text, reward_message, photo_urls jsonb)

tasks(id, room_id, sort_order, status text default 'draft',  -- draft | published
      title, prompt, input_type, placeholder,
      accepted_answers jsonb, answer_parts jsonb, hints jsonb,
      physical_dependencies jsonb)

teams(id, game_id, code char(4) unique, name, rotation_index int,
      visited_rooms text[] default '{}', current_room_slug text,
      current_room_unlocked bool, room_started_at timestamptz,
      penalty_seconds int default 0, cooldown_until timestamptz,
      started_at, finished_at)

team_members(id, team_id, nickname, device_id, last_seen_at, unique(team_id, device_id))

team_task_progress(team_id, task_id, solved bool, solved_by, solved_at,
                   hints_revealed int, attempts int, recent_wrong jsonb,  -- last 5 guesses + timestamps
                   last_nudge_at, primary key(team_id, task_id))

activity_events(id, game_id, team_id, type, message, created_at)
help_requests(id, team_id, room_slug, created_at, resolved_at)
```

**Client-readable views** (`security_invoker` off, granted to `anon`):
- `v_task_public`: published tasks **without** `accepted_answers`, `answer_parts` or locked hint text.
- `v_team_state(team_id)`: room, progress, revealed hints, cooldown, penalties.
- `v_leaderboard`: team names, rooms/tasks cleared, effective time, current room. No codes.

**RPCs** (all `SECURITY DEFINER`, validate `device_id` membership):
`create_team`, `join_team`, `rejoin_team`, `unlock_room(team, slug, code_or_token)`, `submit_answer(team, task, guess)` → `{correct, parts_correct, parts_total, cooldown_until, room_escaped, next_room}`, `reveal_hint(team, task, tier)`, `request_help(team)`.

---

## 5. Pre-Seeded NYE Instance (`supabase/seed.sql` + `src/data/seed-nye.ts`)

| Room | Slug | PIN | Content |
|---|---|---|---|
| The Kitchen | `the-kitchen` | 4821 | 4 published tasks (below) |
| The Plug (Playroom / Snug) | `the-plug` | 7390 | Draft placeholder → AI draft + verify |
| The Green Room | `the-green-room` | 5164 | Draft placeholder → AI draft + verify |
| The Great Hall | `the-great-hall` | 9026 | Draft placeholder → AI draft + verify |

> PINs are seed defaults. Rotate them in admin before printing posters.

**The Kitchen tasks**

1. **The Fridge Magnets & The Elements**
   - Prompt: Find the silver word magnet above the water dispenser and turn that number into its Periodic Table symbol. Then pair it with the souvenir magnet near the "Notes For Old Beans" board.
   - Accepted: `CKNOSSOS`, `C-KNOSSOS`, `CARBONKNOSSOS` · Parts: `[["C","CARBON"],["KNOSSOS"]]`
   - Hints: (1) Look above the water dispenser for a silver number word. (2) `SIX` → element 6 is Carbon, `C`. (3) Add the Mediterranean souvenir magnet name: `KNOSSOS`.
   - Physical check: `SIX` magnet above the dispenser; Knossos magnet near the board.
2. **The Hearth & The Casseroles**
   - Prompt: Read the wooden word beneath the extractor hood, then add the colours of the two lidded pots on the range cooker, left to right.
   - Accepted: `CUISINEORANGEWHITE`, `CUISINEREDWHITE` (spaced variants normalize to these) · Parts: `[["CUISINE"],["ORANGE","RED"],["WHITE"]]`
   - Hints: (1) Look directly under the extractor hood. (2) The sign says `CUISINE`; now check the two lidded pots, left to right. (3) Left pot is orange-red, right pot is white.
   - ⚠️ Physical check: **both pots on the range cooker, in order, on the night (not in use for cooking!).**
3. **The Arched Windows & The Lawn Game**
   - Prompt: Name the lawn game beside the cream cabinet by the fairy-lit arched windows, then add how many balls are in its stand.
   - Accepted: `CROQUET2`, `CROQUETTWO` · Parts: `[["CROQUET"],["2","TWO"]]`
   - Hints: (1) Go to the fairy-lit arched windows, beside the cream cabinet. (2) It's a mallet-and-ball game: croquet. (3) Count the balls in the stand.
   - ⚠️ Physical check: **exactly 2 balls in the stand.**
4. **The Midnight Countdown Lock** (`input_type: digits`, 3 digits, room finale)
   - Prompt: Count (1) the angel wings in the middle arched window, (2) the silver vertical handles on the upper double-cupboard above the bread bin, (3) the curved metal cup-handles on the drawer stack left of the range cooker.
   - Accepted: `224` · Parts: positional digits (feedback reports how many digits are right)
   - Hints: (1) Middle arched window, count the wings. (2) Upper double-cupboard above the bread bin. (3) The drawer stack left of the range cooker has cup-handles. Count them all.
   - Physical check: angel wings visible in the middle window.

> Hint 3 for Task 4 deliberately avoids the full code. On a 3-digit lock, a full giveaway ends the puzzle instantly.

---

## 6. Repository Layout

```text
escape-room/
├── .github/workflows/ci.yml          # lint, typecheck, unit tests, build
├── public/
│   ├── manifest.webmanifest
│   ├── icons/ (192, 512, maskable-192, maskable-512, apple-touch-icon)
│   └── .well-known/assetlinks.json   # only if Phase 7 TWA ships
├── src/
│   ├── app/
│   │   ├── page.tsx                  # nickname + create/join
│   │   ├── join/page.tsx             # ?code= deep link + rejoin
│   │   ├── play/page.tsx             # player experience
│   │   ├── enter/[roomSlug]/page.tsx # QR deep link → unlock_room
│   │   ├── admin/(…)/page.tsx        # rooms, live, pre-game check, print
│   │   ├── leaderboard/page.tsx      # TV
│   │   ├── sw.ts                     # service worker (via @serwist/next or hand-rolled)
│   │   └── api/
│   │       ├── admin/auth/route.ts
│   │       ├── ai/generate-puzzles/route.ts
│   │       ├── ai/nudge/route.ts
│   │       └── uploads/route.ts      # signed Storage upload URLs
│   ├── components/{player,admin,leaderboard,pwa,ui}/
│   ├── lib/
│   │   ├── store/ (GameStore, SupabaseGameStore, MemoryGameStore)
│   │   ├── normalize.ts, routing.ts, scoring.ts   # pure + unit-tested
│   │   ├── audio.ts, wakelock.ts, haptics.ts
│   │   └── gemini.ts                 # server-only, gemini-2.5-flash
│   └── data/seed-nye.ts
├── supabase/
│   ├── migrations/ (001_schema.sql, 002_rls_views.sql, 003_rpcs.sql)
│   └── seed.sql
├── tests/ (unit/, e2e/)
├── packaging/ (android-twa/, ios-capacitor/)   # Phase 7, optional
├── screenshots/ (mockups/ + PNGs)
├── .env.example, .gitignore, netlify.toml, next.config.ts, PLAN.md
```

---

## 7. PWA (launch) & Store Packaging (optional)

### 7.1 PWA (ships for NYE)
- Manifest: `display: standalone`, `start_url: /play?source=pwa`, `theme_color`/`background_color: #0C0E13`, standard + maskable icons.
- Service worker: precache app shell, fonts and icons. `stale-while-revalidate` for static assets. **Network-only for Supabase and `/api/*`.** Offline page explains "Reconnect to Wi-Fi to keep playing".
- Install prompts are **low-key**: Android `beforeinstallprompt` button in the lobby only. iOS gets no install push (see 0.1 #4).
- `sw.js` served with `Cache-Control: no-cache`. New deploys take effect on the next load. **Code freeze on 30 Dec** avoids mid-party updates.

### 7.2 Store wrappers (Phase 7, post-NYE, optional)
- **Google Play:** Bubblewrap TWA (`com.nyeescape.app`) + `assetlinks.json` with the Play App Signing SHA-256. Internal testing track.
- **Apple:** Capacitor iOS (`@capacitor/haptics`, `share`, `status-bar`), `NSCameraUsageDescription`, TestFlight. Expect Guideline 4.2 scrutiny. Native features must add real value.

---

## 8. GitHub & Netlify

### 8.1 Repository
- `main` = production (protected). Feature branches → PR → Netlify **Deploy Preview** → merge.
- `.gitignore`: `node_modules/`, `.next/`, `.env*` (keep `.env.example`), `.netlify`, `*.keystore`, `packaging/ios-capacitor/ios/App/Pods/`.
- `.env.example`:
  ```dotenv
  # Public (safe in browser)
  NEXT_PUBLIC_SUPABASE_URL=
  NEXT_PUBLIC_SUPABASE_ANON_KEY=
  NEXT_PUBLIC_GAME_SLUG=nye-2026
  # Server-only (never NEXT_PUBLIC_)
  SUPABASE_SERVICE_ROLE_KEY=
  GEMINI_API_KEY=
  ADMIN_PIN=2026
  ADMIN_SESSION_SECRET=
  ```
- CI (`.github/workflows/ci.yml`): `npm ci`, lint, typecheck, Vitest, `next build`. Optional Playwright smoke against the Deploy Preview URL.
- Supabase migrations applied with the Supabase CLI (`supabase db push`), not by hand-editing in the dashboard.

### 8.2 `netlify.toml`
```toml
"$schema" = "https://open-api.netlify.com/netlify.schema.json"

[build]
  command = "npm run build"
  publish = ".next"

[build.environment]
  NODE_VERSION = "22"

# No SPA catch-all: the Next.js runtime handles routing, SSR and API routes.

[[headers]]
  for = "/sw.js"
  [headers.values]
    Cache-Control = "no-cache, no-store, must-revalidate"
    Service-Worker-Allowed = "/"

[[headers]]
  for = "/manifest.webmanifest"
  [headers.values]
    Content-Type = "application/manifest+json; charset=utf-8"

[[headers]]
  for = "/*"
  [headers.values]
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"
    Permissions-Policy = "camera=(self), microphone=(), geolocation=()"
```
> Static-file headers don't apply to SSR/function responses. Security headers for those are set in `next.config.ts` `headers()`.

### 8.3 Deploy steps
1. Create the Supabase project (EU region), run migrations + seed.
2. Connect the GitHub repo in Netlify (Git CD). PRs get Deploy Previews.
3. Set env vars via UI/CLI (never in `netlify.toml`). Mark secrets with `--secret`:
   `netlify env:set GEMINI_API_KEY "<key>" --secret` (same for `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PIN`, `ADMIN_SESSION_SECRET`). Env changes need a redeploy.
4. Optional custom domain. HTTPS is automatic on `*.netlify.app`, which is enough for camera access and PWA.
5. Bad deploy? Fix forward: revert the commit and let CI redeploy.

---

## 9. Testing & Rehearsal

| Layer | Tool | Cases |
|---|---|---|
| Unit | Vitest | Normalization (all Kitchen variants **and** SQL/TS parity vectors), answer-part scoring, routing (1–8 teams, uneven speeds), ranking, cooldown logic. |
| DB | Supabase local + pgTAP or Vitest against local DB | RLS: anon **cannot** read answers/codes. RPC idempotency (double submit → one solve). Wrong-room unlock. Rate limits. |
| AI | Vitest with mocked `@google/genai` | Schema validation, nudge post-filter blocks leaked answers, graceful fallback on 429/timeout. |
| E2E | Playwright (2–3 mobile contexts) | Create/join/rejoin, synced solve + hint, QR deep-link unlock, wrong-room message, reward fallback card, leaderboard updates, game end at `end_at`. |
| Device | Real iPhone (Safari) + Android (Chrome) | Camera scan, audio unlock + silent switch, safe areas, wake lock, poster print preview, Wi-Fi drop/reconnect in each room. |
| **Dress rehearsal** | 2–3 friends, real house | Full run through all 4 rooms with real posters. Time it. Tune hints and penalties. |

---

## 10. Timeline to 31 December 2026

| Dates | Phase | Exit criteria |
|---|---|---|
| 7–11 Dec | **2. Foundation:** scaffold, Supabase schema/RLS/RPCs, seed, create/join/rejoin, `/play` with Kitchen tasks, sounds, reward fallback | One team can play the Kitchen end-to-end on 2 phones |
| 12–15 Dec | **3. Rooms & routing:** QR/PIN gate, dynamic routing, posters + backup pack, cooldowns, partial feedback | Two teams rotate through 4 rooms without collisions |
| **by 14 Dec** | **📸 Host task:** photograph The Plug, Green Room and Great Hall (shot-list in 3.4) | Photos uploaded |
| 16–19 Dec | **4. Admin & AI:** PIN admin, live control, AI drafting + verify mode, nudges, pre-game check | Host drafts and verifies The Plug, Green Room and Great Hall |
| 20–22 Dec | **5. TV & PWA:** leaderboard phases + midnight takeover, manifest/SW/icons, wake lock | TV runs for 2 h without intervention |
| 23–24 Dec | **6. Deploy & test:** GitHub CI, Netlify prod, device QA | All tests green on prod URL |
| ~27 Dec | **Dress rehearsal** in the house | Issues triaged and fixed |
| 30 Dec | **Code & content freeze**, print posters | — |
| 31 Dec | Pre-game check from ~18:00, game ~21:30–23:45, midnight on TV | 🥂 |
| Jan 2027+ | **7. Optional:** store packaging | — |

---

## 11. Sign-Off Status
All 6 decisions are locked in (see **Confirmed Decisions** above). Plan and mockups are ready for Phase 2 implementation (`Next.js` + `Supabase` + `Netlify`).
