# The Hog Pen: handoff

_Last updated: December 14, 2026_

The Hog Pen is the Arkansas Softball staff's home page. It links every staff dashboard and shows a Next 10 Days card from the Team Planner, The Rundown (next game, record, recruiting period, ArmCare alerts), today's D1 scores and the SEC standings. Every staff member signs in with their own account.

- **Live site:** https://hog-pen.vercel.app (installable as an app)
- **Code:** https://github.com/dbartosik921/hog-pen, branch `main`
- **Hosting:** Vercel project `hog-pen` (team "dbartosik921's projects"). **Every push to `main` deploys to production.**
- **Database:** Neon Postgres, connected through Vercel
- **README.md** covers the build in more depth. Start with this file.

---

## 1. Current state

Everything below is built, deployed and working.

| Area | Status |
|---|---|
| Staff accounts, sign-in, Settings, admin tools | Done |
| Home page tabs: The Rundown (default) and Dashboards | Done |
| Dashboard tiles (Dashboards tab), sidebar, search (⌘K / Ctrl+K), Online / Not responding checks | Done |
| Next 10 Days card (from the Team Planner, refresh button) | Done |
| The Rundown (formerly the Today strip): Today's practice (from the Team Planner, links to today's plan), Next game and Record (from arkansasrazorbacks.com), Recruiting period (NCAA calendar) | Done |
| ArmCare card (Medical / Warning players, Watch count, overdue exams, refresh button) | Done, **but it uses a stopgap login** (see Open items) |
| D1 Scores box and SEC Standings box | Done |
| Light / dark mode per person, Devon Park background | Done |

**Latest change (Dec 14):** The home page now has two tabs in a row under the "Home · Arkansas Softball" header: **The Rundown** (the default, at `/`) holds Next 10 Days, The Rundown strip, ArmCare, D1 Scores and SEC Standings; **Dashboards** (`/?tab=dashboards`) holds every dashboard tile. The left menu is unchanged. Each tab loads only its own data, so the Online / Not responding checks run only on the Dashboards tab.

**Previous change (Dec 9):** Added the **Next 10 Days** card at the top of the home page (read from the Team Planner), renamed the Today strip to **The Rundown**, and added a **Team Planner** tile between The Lab and Player Development. The main Dashboards row now has three equal tiles (they stack on phones).

---

## 2. Open items

1. **Switch ArmCare to the staff account.** The card currently signs in with one staff member's personal ArmCare login. Once the admin creates the generic staff account and adds it to the team as an extra coach, replace `ARMCARE_EMAIL` and `ARMCARE_PASSWORD` in Vercel (Production). No code change is needed. The next read uses the new login.
2. **Remove `SETUP_TOKEN` from Vercel** if it's still there. It's only needed to create the very first admin.
3. **Each August: enter the new recruiting calendar.** The dates are typed into `lib/recruiting.ts` by hand from the NCAA's Division I Softball recruiting calendar PDF (the PDF's text doesn't tie dates to period types). Until the new year is entered, the card says "Calendar not entered" and links to the new PDF. URL pattern: `.../calendar/2027-28/2027-28D1Rec_WSBRecruitingCalendar.pdf`.
4. **Not built yet (ideas on the list):**
   - **Trackman sync status:** last game and last pitch from the Supabase project "trackman" (`games.game_date`, `pitches.created_at`).
   - **Camp registrations:** from Camp Manager's Neon database (`scm_docs`, collection `registrations`, `data->>'regDate'`, from Ryzer).
   - Each needs a **read-only** connection string added to the hog-pen project in Vercel.

---

## 3. Everyday tasks

### Add, move or rename a dashboard tile
Edit **`lib/dashboards.ts`**. The tiles, the sidebar menu and search are all built from that one list, in its order.
- The tiles show on the home page's **Dashboards** tab (`/?tab=dashboards`).
- The first group (`title: null`) is the main Dashboards row, currently The Lab, Team Planner and Player Development, in three equal columns.
- Every other group shows as a titled box (Recruiting, Analytics, Camp).
- Each entry needs `name`, `url`, `icon` (a name from `lib/icons.tsx`) and a one-line `purpose`.
- Push to `main` and Vercel deploys it in about a minute.

### Current dashboards
| Group | Tile | URL |
|---|---|---|
| (main row) | The Lab | https://lab-dashboard-theta.vercel.app |
| (main row) | Team Planner | https://team-planner-dashboard.vercel.app |
| (main row) | Player Development | https://player-development-dashboard.vercel.app |
| Recruiting | Recruit Database | https://recruit-database.vercel.app |
| Recruiting | Recruit Meeting Dashboard | https://recruit-dashboard-delta.vercel.app |
| Analytics | Matchup Dashboard | https://softball-matchup-tool.vercel.app |
| Analytics | Outfield Positioning | https://of-catch-radius.vercel.app |
| Analytics | Catcher Lab | https://catcher-movement-dashboard.vercel.app |
| Analytics | Defense Lab | https://defense-lab-silk.vercel.app |
| Camp | Camp Manager | https://softball-camp-manager.vercel.app |
| Camp | Camp Metrics | https://camp-metrics-dashboard.vercel.app |

### Staff accounts (in the app)
Open **Settings** from your name at the bottom of the left menu.
- **Everyone:** change their own password, see and sign out their own devices, switch light / dark.
- **Admins:** add staff, switch Coach ⇄ Admin, reset passwords, turn accounts off and on, sign someone out everywhere, and fill in the Today-strip overrides.
- The app always keeps at least one active admin, and admins can't turn off their own account.

### Fix a wrong Next game or Record
Admins: **Settings → The Rundown**. A filled-in field overrides what's read from arkansasrazorbacks.com (useful for a rainout that isn't posted yet). Clear the field to go back to the automatic value.

### Locked out of every admin account
From a computer with the repo:
```
DATABASE_URL="<from Vercel>" node scripts/reset-password.mjs you@example.com "new-password-12+chars"
```

### First admin on a brand-new database
Set `SETUP_TOKEN` in Vercel, open `https://hog-pen.vercel.app/setup?token=<SETUP_TOKEN>`, create the account, then remove `SETUP_TOKEN`. The page only works while there are no accounts.

---

## 4. Where the data comes from

| Feature | Source | Refresh | Code |
|---|---|---|---|
| Next game, Record | arkansasrazorbacks.com JSON API (since the site's Dec 2026 redesign): `/website-api/schedules` (softball = `sport_id` 37, newest `season_id` = current; 2026-27 = schedule 1, 2025-26 = 21), `/website-api/schedule-events?filter[schedule_id]=<id>&include=scheduleEventResult`, `/website-api/schedules/<id>/statistics` | Daily, midnight Central | `lib/schedule.ts` |
| Recruiting period | Hand-entered NCAA D1 Softball calendar | Code change each August | `lib/recruiting.ts` |
| ArmCare | ArmCare's coach dashboard data (`server.armcare.com/token`, then `newserver.armcare.com/v1/organizations/dashboard/activity-table`) | First visit after 7:30 AM Central, plus the refresh button (at most once per 5 min, shared) | `lib/armcare.ts`, `components/ArmcareCard.tsx`, `components/ArmcareRefresh.tsx` |
| D1 Scores | D1Softball scoreboard feed (`/wp-content/plugins/integritive/dynamic-scores.php?date=YYYYMMDD`) | Every 5 min | `lib/scores.ts`, `components/ScoresBox.tsx` |
| SEC Standings | `stats.secsports.com/json/softball/<season>/overall/standings.json` | Hourly | `lib/standings.ts` |
| Online / Not responding | Each dashboard URL, checked from the server | Every 5 min | `lib/hub.ts` |

**When a source breaks:** that box hides or says the data isn't available, and the rest of the page keeps working. Check **Vercel → hog-pen → Logs** for `[schedule]`, `[armcare]`, `[scores]` or `[standings]` warnings. The usual cause is the outside site changing its layout, which means the parser in the matching `lib/` file needs updating.

**ArmCare safety rules:** a failed read keeps the last good data and shows "Not updated". A rejected sign-in stops automatic reads until the next morning, so a wrong password can't lock the ArmCare account. Only the flagged players and the counts are stored.

Ruled out: ESPN's softball scoreboard API (no events) and ESPN's SEC standings page (404).

---

## 5. How it's built

- **App:** Next.js 15 (App Router, React 19, TypeScript), server actions only. Node 22.
- **Libraries:** `pg` (database), `node-html-parser` (reading the schedule and scores pages). Nothing else.
- **Build:** `npm run build` runs `scripts/migrate.mjs` first (applies any new file in `db/migrations/`), then `next build`. If a migration fails, the build stops and the previous version stays live.
- **Accounts:** the same design as the Recruit Database: scrypt password hashes (12+ characters), server-side sessions in an HttpOnly cookie (signed out after 12 hours idle or 3 days max), and a per-IP sign-in limit.
- **Security headers:** set in `next.config.ts` (strict CSP, no framing, `noindex`).
- **Vercel protection:** Standard Protection, so the production URL is reachable and the app's own sign-in is what gates it.

### Database tables (Neon)
| Table | Purpose | Migration |
|---|---|---|
| `users`, `sessions`, `login_attempts` | Staff accounts and sign-ins | `001_staff.sql` |
| `hub_info` | Admin overrides for the Rundown | `002_hub_info.sql` |
| `armcare_snapshot` | The latest ArmCare read (one row) | `003_armcare.sql` |

To change the schema, add a new numbered file (e.g. `004_...sql`). Never edit a migration that has already run.

### Environment variables (Vercel → hog-pen → Settings → Environment Variables)
| Name | What it is |
|---|---|
| `DATABASE_URL` | Neon connection string (added by the Neon integration; `POSTGRES_URL` also works) |
| `ARMCARE_EMAIL`, `ARMCARE_PASSWORD` | ArmCare login for the card (Production, Sensitive) |
| `PLANNER_HUB_TOKEN` | Shared token for the Next 10 Days card. Must equal `HUB_TOKEN` in the team-planner-dashboard project (Production, Sensitive). To change it, set the same new value in both projects and redeploy both. |
| `SETUP_TOKEN` | One-time first-admin token. Remove after use. |

### Key files
| Path | What's there |
|---|---|
| `app/page.tsx` | The home page and its two tabs: `RundownTab` (Next 10 Days, Rundown, ArmCare, scores, standings) and `DashboardsTab` (tiles). The tab comes from `?tab=` |
| `app/login`, `app/setup`, `app/settings` | Sign-in, first-admin setup, Settings |
| `app/actions/auth.ts` | Every server action (accounts, Today-strip overrides, ArmCare refresh) |
| `app/globals.css` | All styling (`.core-grid` is the main Dashboards row) |
| `components/Shell.tsx`, `Sidebar.tsx`, `Search.tsx`, `UserMenu.tsx` | Page frame (top bar plus an optional tab row, `tabs` prop), left menu, ⌘K search, account menu |
| `lib/dashboards.ts` | **The list of dashboards** |
| `lib/auth.ts`, `lib/db.ts` | Sessions, passwords, database connection |
| `lib/icons.tsx` | Tile and menu icons |
| `public/assets/` | Razorback logos, favicon, Devon Park photo |

### Working on it locally
```
git clone https://github.com/dbartosik921/hog-pen
cd hog-pen
npm ci
cp .env.example .env.local   # paste DATABASE_URL from Vercel
npm run dev                  # http://localhost:3000
npm run typecheck            # before pushing
```
Pushing to `main` goes live right away. For anything risky, push a branch first: Vercel gives every branch its own preview URL.

---

## 6. Related projects

- **Recruit Database** (https://recruit-database.vercel.app): The Hog Pen's account system is copied from it.
- **Camp Manager** (https://softball-camp-manager.vercel.app): separate Vercel + Neon app; the source for a future Camp registrations card.
- **Trackman database:** Supabase project "trackman", used by several dashboards; the source for a future Trackman sync card.
