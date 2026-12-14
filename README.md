# The Hog Pen

> Taking this over? Read [HANDOFF.md](HANDOFF.md) first.

The staff home base for the Arkansas Softball dashboards, at https://hog-pen.vercel.app. Staff sign in with their own account. The page links every dashboard, and **Settings** (bottom of the left menu) holds account management.

## How it's built

- **App:** Next.js 15 (App Router, React 19, TypeScript), server actions only.
- **Database:** Neon Postgres connected through Vercel (`DATABASE_URL`). It holds staff accounts and sign-in sessions, the Today-strip overrides (`hub_info`) and the latest ArmCare read (`armcare_snapshot`).
- **Accounts:** the same design as the Recruit Database: email + password per person, scrypt hashes, server-side sessions (HttpOnly cookie; signed out after 12 hours idle or 3 days max), and a per-IP sign-in limit.
- **Build:** `npm run build` runs `scripts/migrate.mjs` (applies new files in `db/migrations/`), then `next build`. If a migration fails, the build stops and the previous version stays live.
- **Deploys:** every push to `main` deploys to production.

## Roles

| | Coach | Admin |
|---|---|---|
| Open The Hog Pen and every dashboard link | ✓ | ✓ |
| Settings: change own password, see/sign out own devices | ✓ | ✓ |
| Settings: add staff, switch coach ⇄ admin, reset passwords, turn accounts off/on, sign someone out everywhere | | ✓ |

Safeguards: there's always at least one active admin, and admins can't turn off their own account.

## First admin

1. Set `SETUP_TOKEN` in Vercel (already done at launch).
2. Open `https://hog-pen.vercel.app/setup?token=<SETUP_TOKEN>` and create the admin account. The page only works while there are no accounts.
3. Remove `SETUP_TOKEN` from Vercel afterwards.

Locked out? `DATABASE_URL=... node scripts/reset-password.mjs you@example.com "new-password-12+chars"`

## Dashboards

Edit `lib/dashboards.ts`. The tiles (on the home page's Dashboards tab) and the sidebar are both built from that list, in its order and groups.

| Group | Tile | URL |
|---|---|---|
| (none) | The Lab | https://lab-dashboard-theta.vercel.app |
| (none) | Team Planner | https://team-planner-dashboard.vercel.app |
| (none) | Player Development | https://player-development-dashboard.vercel.app |
| Recruiting | Recruit Database | https://recruit-database.vercel.app |
| Recruiting | Recruit Meeting Dashboard | https://recruit-dashboard-delta.vercel.app |
| Analytics | Matchup Dashboard | https://softball-matchup-tool.vercel.app |
| Analytics | Outfield Positioning | https://of-catch-radius.vercel.app |
| Analytics | Catcher Lab | https://catcher-movement-dashboard.vercel.app |
| Analytics | Defense Lab | https://defense-lab-silk.vercel.app |
| Camp | Camp Manager | https://softball-camp-manager.vercel.app |
| Camp | Camp Metrics | https://camp-metrics-dashboard.vercel.app |

## Scores and standings (bottom of The Rundown tab)

- **D1 Scores** (`lib/scores.ts`, `components/ScoresBox.tsx`): today's NCAA Division I games from D1Softball's scoreboard feed
  (`/wp-content/plugins/integritive/dynamic-scores.php?date=YYYYMMDD`), refreshed every 5 minutes. All / Top 25 / SEC filters,
  Arkansas games first, then live, upcoming and final. Shows "No Games Today" when there are none.
- **SEC Standings** (`lib/standings.ts`): the SEC's official stats JSON (`stats.secsports.com/json/softball/<season>/overall/standings.json`),
  refreshed hourly; the season switches automatically when the SEC posts a new one. Arkansas is highlighted.
- If either source changes, Vercel runtime logs show `[scores]` / `[standings]` warnings and the box says the data isn't available.

## ArmCare card (The Rundown)

- `lib/armcare.ts`, `components/ArmcareCard.tsx`, `components/ArmcareRefresh.tsx`, `db/migrations/003_armcare.sql`.
- Signs in to ArmCare as `ARMCARE_EMAIL` / `ARMCARE_PASSWORD` (Vercel, Production, Sensitive) via `POST https://server.armcare.com/token`,
  then reads the team Activity table from `https://newserver.armcare.com/v1/organizations/dashboard/activity-table` (the data behind
  lab.armcare.com's coaches dashboard).
- Its own full-width row under the Today strip. A table of Medical and Warning players (Medical first) with Strength, Recovery,
  Fresh-exam date and latest daily check-in (arm feels, body, sleep, date), from ArmCare's own alert levels; Watch as a
  count, and how many players have no Fresh exam in 7+ days. Only those rows and counts are stored (`armcare_snapshot`, one row).
- Read once each morning (first visit after 7:30 AM Central) and on the card's refresh button, at most once every 5 minutes for
  everyone. A failed read keeps the last good data. A rejected sign-in stops automatic reads until the next morning.
- To switch accounts, replace the two Vercel values; the next read uses them.

## Next 10 Days card (top of the home page)
- `lib/planner.ts`, `components/PlannerCard.tsx`, `components/PlannerRefresh.tsx`.
- Reads `https://team-planner-dashboard.vercel.app/api/hub?from=<today, Central>` with `Authorization: Bearer PLANNER_HUB_TOKEN`.
  That endpoint (in the Team-Planner-Dashboard repo, `api/hub.js`) returns the same list as the Team Planner Dashboard's
  "Next 10 days": calendar codes (with the planner's colors), events/holidays/45-day window, and saved practice plans per day.
- Cached 5 minutes; the refresh button clears the cache. If the planner can't be reached the card says so; runtime logs show `[planner] …`.
- Hidden if `PLANNER_HUB_TOKEN` isn't set.
- The same read also feeds **Today's practice**, the first card in The Rundown (`practiceToday` in `lib/planner.ts`): today's saved plan
  (title, start–end time, minutes; "+N more" if several), or the calendar label with "No practice plan saved yet", or "No practice" on an off day.
  It links to `https://team-planner-dashboard.vercel.app/#plans/<today>`, which opens that day's plan in the planner (or says none is saved).

## Files

- `app/page.tsx`: the home page, with two tabs: The Rundown (`/`) and Dashboards (`/?tab=dashboards`) (sign-in required)
- `app/login`, `app/setup`, `app/settings`: sign-in, first-admin setup, Settings
- `app/actions/auth.ts`: every account action
- `lib/auth.ts`, `lib/db.ts`: sessions, passwords, database
- `components/Sidebar.tsx`: left menu (Settings pinned at the bottom)
- `db/migrations/001_staff.sql`: `users`, `sessions`, `login_attempts`
- `public/assets/`: Razorback logos, favicon, Devon Park photo
