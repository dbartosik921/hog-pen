# The Hog Pen

The central landing page for the Arkansas Softball dashboards. It's a static site (HTML + CSS, no build step), deployed on Vercel.

## Dashboards linked

| Tile | URL |
|---|---|
| The Lab | https://lab-dashboard-theta.vercel.app |
| Player Development | https://player-development-dashboard.vercel.app |
| Catcher Lab | https://catcher-movement-dashboard.vercel.app |
| Defense Lab | https://defense-lab-silk.vercel.app |
| Outfield Catch Radius | https://of-catch-radius.vercel.app |
| Matchup | https://softball-matchup-tool.vercel.app |
| Recruiting | https://recruit-dashboard-delta.vercel.app |
| Recruit Database | https://recruit-database.vercel.app |
| Camp Manager | https://softball-camp-manager.vercel.app |

## Adding a dashboard

In `index.html`, add one link to the sidebar `<nav>` and one `<li>` tile to `.tiles`, using the same pattern as the existing ones. Push to `main`, and Vercel redeploys automatically.

## Files

- `index.html`: the page
- `styles.css`: all styling
- `assets/`: Razorback logos, favicon, and the Devon Park background photo
