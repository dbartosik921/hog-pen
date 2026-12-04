# The Hog Pen

The central landing page for the Arkansas Softball dashboards. It's a static site (HTML + CSS, no build step), deployed on Vercel at https://hog-pen.vercel.app.

## Dashboards linked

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

## Adding a dashboard

In `index.html`, add one link to the sidebar `<nav>` (under the right label) and one `<li>` tile in the matching `<section>`, using the same pattern as the existing ones. Push to `main`, and Vercel redeploys automatically.

## Files

- `index.html`: the page
- `styles.css`: all styling
- `assets/`: Razorback logos, favicon, and the Devon Park background photo (cropped so the stands sit near the top)
