# The Hog Pen

The staff home base for the Arkansas Softball dashboards, at https://hog-pen.vercel.app. Staff sign in with their own account. The page links every dashboard, and **Settings** (bottom of the left menu) holds account management.

## How it's built

- **App:** Next.js 15 (App Router, React 19, TypeScript), server actions only.
- **Database:** Neon Postgres connected through Vercel (`DATABASE_URL`). It holds only staff accounts and sign-in sessions.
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

Edit `lib/dashboards.ts`. The tiles and the sidebar are both built from that list, in its order and groups.

| Group | Tile | URL |
|---|---|---|
| (none) | The Lab | https://lab-dashboard-theta.vercel.app |
| (none) | Player Development | https://player-development-dashboard.vercel.app |
| (none) | Catcher Lab | https://catcher-movement-dashboard.vercel.app |
| (none) | Defense Lab | https://defense-lab-silk.vercel.app |
| Recruiting | Recruit Database | https://recruit-database.vercel.app |
| Recruiting | Recruit Meeting Dashboard | https://recruit-dashboard-delta.vercel.app |
| Analytics | Matchup Dashboard | https://softball-matchup-tool.vercel.app |
| Analytics | Outfield Positioning | https://of-catch-radius.vercel.app |
| Camp | Camp Manager | https://softball-camp-manager.vercel.app |
| Camp | Camp Metrics | https://camp-metrics-dashboard.vercel.app |

## Scores and standings (below the tiles)

- **D1 Scores** (`lib/scores.ts`, `components/ScoresBox.tsx`): today's NCAA Division I games from D1Softball's scoreboard feed
  (`/wp-content/plugins/integritive/dynamic-scores.php?date=YYYYMMDD`), refreshed every 5 minutes. All / Top 25 / SEC filters,
  Arkansas games first, then live, upcoming and final. Shows "No Games Today" when there are none.
- **SEC Standings** (`lib/standings.ts`): the SEC's official stats JSON (`stats.secsports.com/json/softball/<season>/overall/standings.json`),
  refreshed hourly; the season switches automatically when the SEC posts a new one. Arkansas is highlighted.
- If either source changes, Vercel runtime logs show `[scores]` / `[standings]` warnings and the box says the data isn't available.

## Files

- `app/page.tsx`: the dashboard hub (sign-in required)
- `app/login`, `app/setup`, `app/settings`: sign-in, first-admin setup, Settings
- `app/actions/auth.ts`: every account action
- `lib/auth.ts`, `lib/db.ts`: sessions, passwords, database
- `components/Sidebar.tsx`: left menu (Settings pinned at the bottom)
- `db/migrations/001_staff.sql`: `users`, `sessions`, `login_attempts`
- `public/assets/`: Razorback logos, favicon, Devon Park photo
