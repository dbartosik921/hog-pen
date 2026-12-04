// Every dashboard The Hog Pen links to, in display order. The tiles and the sidebar menu are both built from this list.
// To add one: add an entry to the right group (or a new group) and push to main.

export type Dashboard = { name: string; mono: string; url: string };
export type Group = { title: string | null; dashboards: Dashboard[] };

export const GROUPS: Group[] = [
  {
    title: null,
    dashboards: [
      { name: 'The Lab', mono: 'LB', url: 'https://lab-dashboard-theta.vercel.app' },
      { name: 'Player Development', mono: 'PD', url: 'https://player-development-dashboard.vercel.app' },
      { name: 'Catcher Lab', mono: 'CL', url: 'https://catcher-movement-dashboard.vercel.app' },
      { name: 'Defense Lab', mono: 'DL', url: 'https://defense-lab-silk.vercel.app' },
    ],
  },
  {
    title: 'Recruiting',
    dashboards: [
      { name: 'Recruit Database', mono: 'RD', url: 'https://recruit-database.vercel.app' },
      { name: 'Recruit Meeting Dashboard', mono: 'RM', url: 'https://recruit-dashboard-delta.vercel.app' },
    ],
  },
  {
    title: 'Analytics',
    dashboards: [
      { name: 'Matchup Dashboard', mono: 'MU', url: 'https://softball-matchup-tool.vercel.app' },
      { name: 'Outfield Positioning', mono: 'OP', url: 'https://of-catch-radius.vercel.app' },
    ],
  },
  {
    title: 'Camp',
    dashboards: [
      { name: 'Camp Manager', mono: 'CM', url: 'https://softball-camp-manager.vercel.app' },
      { name: 'Camp Metrics', mono: 'MX', url: 'https://camp-metrics-dashboard.vercel.app' },
    ],
  },
];
