# Xchange — Project Summary

Xchange is a peer-learning web app for college students. Students share skills, book
one-to-one sessions, ask doubts, join study pods, and pay each other with points instead
of money.

- **Repo:** https://github.com/rimshaagrawal/Xchange (default branch `main`)
- **Live site:** https://xchange-tawny.vercel.app
- **Stack:** Vite 7, React 18, TypeScript 5, Tailwind CSS 3, lucide-react icons, Supabase JS client
- **Language:** TypeScript and TSX. One CSS file (`src/index.css`, about 850 lines).

## How to run it

```bash
npm ci            # install from package-lock.json
npm run dev       # Vite dev server, default http://localhost:5173
npm run build     # production build into dist/
npm run preview   # serve the built dist/
npm run typecheck # tsc --noEmit (fails right now, see "Known issues")
npm run lint      # eslint
```

There is no README in the repo. `.env.example` lists the optional settings:

- `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` — Supabase project URL and key.
- `VITE_GOOGLE_CLIENT_ID` — Google OAuth web client ID (Calendar and Meet).

`src/lib/api.ts` imports the Supabase client, but does not use it yet. Data is kept in
browser localStorage. `.env` is not needed to build or run the app; `src/lib/supabase.ts`
has fallback values in the code.

`vercel.json` rewrites every path to `/index.html`, so page routes work on refresh when
deployed to Vercel.

## Folder layout

| Path | What is in it |
| --- | --- |
| `src/main.tsx` | Entry point. Mounts `App` into `#root`. |
| `src/App.tsx` | Main file (about 4,600 lines). All pages, route handling, layout, state, and most UI in one file. |
| `src/Admin.tsx` | Admin console, shown at `/admin`. |
| `src/components.tsx` | Shared UI parts used across pages. |
| `src/index.css` | All app styles. |
| `src/lib/` | Data and logic layer. |
| `src/services/` | Quiz and session recap services. |
| `src/data/` | Mock data. |
| `src/features/` | Feature modules added in a later build. |
| `src/settings/` | Standalone settings pages (not imported by `App.tsx` yet). |
| `public/` | Static files, including `public/plugins/situ-design/` (about 6 MB of icons, fonts, and bundles). |
| `package.json`, `package-lock.json` | Dependencies and scripts. |
| `tsconfig*.json`, `vite.config.ts` | TypeScript and Vite config. Vite alias `@` points to `src`. |
| `eslint.config.js`, `tailwind.config.js`, `postcss.config.js` | Lint, Tailwind, and PostCSS config. |
| `skillswap-campus.zip` | Old zip file left in the repo root. Not used by the app. |
| `summary.md` | This file. |

## Pages and routes (from `src/App.tsx`)

Routing is simple and hand-made. The app reads `window.location.pathname` and switches
on the string. There is no router library. Navigation uses a `go(path)` helper that
calls `history.pushState`.

Public routes (no login):

- `/` — Landing page with hero, how it works, skills, points economy, testimonials, and call to action.
- `/explore` — Skill and student search.
- `/how-it-works` — Explainer page.
- `/login`, `/signup` — Auth screens.

App routes (inside the sidebar and header layout):

- `/dashboard` — Start page with overview of matches and sessions.
- `/matches` — Find study partners, with compatibility scores and request/booking modal.
- `/favorites` — Saved students.
- `/sessions` — List of sessions.
- `/sessions/:id` — Session details, request accept/decline, calendar links.
- `/sessions/:id/room` — Meeting room (camera, chat, safety controls).
- `/sessions/:id/quiz` — Post-session quiz.
- `/recaps`, `/recaps/:id` — Session recaps with notes, chat, and action items.
- `/doubts` — Doubt feed and exam-week bounty board (two tabs).
- `/pods`, `/pods/:id` — Study pods and pod details.
- `/communities`, `/communities/:id` — Communities and details.
- `/wallet` — Points balance, transactions, and points economy panel.
- `/messages` — Messages.
- `/leaderboard` — Leaderboard.
- `/notifications` — Notification list.
- `/settings` — Settings with tabs: account, privacy and safety, notifications, connected tools, blocked users.
- `/profile`, `/profile/:id` — Own and other student profiles.
- `/admin` — Admin console.

There is one demo account, Jordan Davis. The same account can tutor some courses and
learn other courses. The profile shows both groups in one place with "Tutoring" and
"Learning" sections.

## Main features

**Accounts and profiles**
- Landing, login, and signup screens.
- Profile pages with skills, ratings, verification, intro video, languages, and skill endorsements.

**Matching and booking**
- Match list with a compatibility score. The score uses shared skills, goals, and
  availability (`src/lib/scheduling.ts`).
- Weekly availability calendar with fixed days and time slots.
- Request modal for booking a session. It supports learning goals, duration (15, 30, or
  60 minutes), online or campus mode, and multi-part sessions.
- Instant "available now" requests and double-booking checks.
- Google Calendar and Meet connection state. Only the browser part is built; no real OAuth flow.
- Import of `.ics` calendar files to mark busy slots (`src/lib/ics.ts`).

**Sessions**
- Session lifecycle: pending, confirmed, completed, cancelled.
- Session details and meeting room with local media controls and meeting chat.
- Session safety controls, no-show dispute modal, and trust and safety card.
- Points are earned or spent when sessions complete (`src/lib/store.ts`).

**Quiz and recaps**
- Post-session quiz with several question types (concept MCQ, scenario, true/false with
  reason, open-ended). Includes grading, confidence levels, topic breakdown, and
  understanding levels (`src/services/quiz.ts`, `src/lib/types.ts`).
- Question generation and grading sit behind a `QuizService` interface. The current
  implementation is a local mock. A real AI endpoint can replace it later.
- Session recaps with notes, action items, and meeting chat (`src/services/recap.ts`).

**Social learning**
- Doubts feed with a video recorder and tutor suggestions.
- Bounty board: create, claim, and solve doubts for points.
- Study pods with a group availability finder, tutor rotation, and seasonal events.
- Communities, messages, leaderboard, and notifications.

**Points economy**
- Wallet with balance (default 275 points), transaction list, streaks, and multipliers.
- Points panel, earning rules, and history (`src/features/PointsEconomy.tsx`).

**Trust, safety, and verification**
- College email domain check and OTP code demo (`src/features/ProfileVerification.tsx`).
- Blocked users, reports, moderation states, and dispute flow.
- Profile verification, intro video, and endorsements.

**Admin console** (`src/Admin.tsx`, `/admin`)
- Five tabs: Overview, Users, Disputes, Moderation, and Transactions.
- User status (active, cooldown, suspended), strikes, and reliability events.
- Dispute resolution, moderation log, and suspicious transaction review.
- Uses mock admin data from `src/data/adminMock.ts`.

## Code map

**`src/lib/`**
- `types.ts` — Shared types: accounts, sessions, quiz questions and results, and more.
- `store.ts` — localStorage persistence and seed data for sessions, points, streaks,
  and bounties. Has a comment that lists what must move to a server before production.
- `api.ts` — Data functions the UI calls: sessions, points, study-buddy contracts, and
  bounties. All functions are synchronous and work on localStorage.
- `scheduling.ts` — Availability, compatibility score, slot formatting, and Google
  Calendar state helpers.
- `ics.ts` — Parse `.ics` files and map busy times onto app slots.
- `supabase.ts` — Supabase client with fallback URL and key in the code.

**`src/services/`**
- `quiz.ts` — Quiz topics, question generation, grading, attempts, and scores.
- `recap.ts` — Session recaps, action items, and chat messages.

**`src/data/`**
- `mock.ts` — Seed skills, students, sessions, pods, communities, questions,
  transactions, leaderboard, notifications, contracts, bounties, and recaps.
- `adminMock.ts` — Seed admin users, disputes, moderation log, and flagged transactions.

**`src/features/`**
- `ProfileVerification.tsx` — College OTP, domain allowlist, language, intro video, endorsements.
- `PointsEconomy.tsx` — Points economy panel.
- `DoubtExtras.tsx` — Available tutors for a doubt, short video recorder.
- `PodsCommunitiesExtras.tsx` — Group availability finder, pod tutor and rotation, seasonal events.
- `SessionExtras.tsx` — Session safety controls bar.
- `TrustSafety.tsx` — Student trust and safety card, no-show dispute modal.

**`src/components.tsx`**
Shared parts: Logo, Avatar, Button, Badge, Card, PageTitle, SectionHeading, Stars, Modal,
StudentCard, EmptyState, ProgressBar, Kicker, WeeklyCalendar, OverlappingCalendar,
StudyBuddyCard, StudyBuddyOrbitPicker, BountyCard, FavoriteButton.

## Data and storage

All state lives in the browser. There is no backend and no database in use yet. Keys used:

- `xchange-sessions-v2`, `xchange-points`, `xchange-streaks`, `xchange-bounties`
- `xchange-quiz-topics`, `xchange-quiz-attempts`
- `xchange-recaps`
- `xchange-ics-busy-v1`

A code comment in `src/lib/store.ts` says these must move to server-side rules before
production: access control, quiz grading, double-booking prevention, and atomic points
updates.

## Known issues

- `npm run typecheck` fails with 4 errors (`TS2657: JSX expressions must have one parent
  element`). One error is in each settings file (`BlockedUsersPage.tsx`,
  `NotificationsPage.tsx`, `PrivacyPage.tsx`, `SafetyPage.tsx`). Each file returns two
  elements side by side without a wrapper element. `npm run build` does not run `tsc`, so
  the build still passes. These files are not imported by `App.tsx`.
- `src/lib/supabase.ts` has a Supabase URL and publishable key written in the code. Move
  them to environment variables and rotate the key if the repo should stay private.
- `skillswap-campus.zip` is an old file in the repo root.
- `npm ci` reports 16 dependency advisories (audit only).
