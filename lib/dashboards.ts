// Every dashboard The Hog Pen links to, in display order. The tiles and the sidebar menu are both built from this list.
// To add one: add an entry to the right group (or a new group), pick an icon from lib/icons.ts, and push to main.
import type { IconName } from './icons';

export type Dashboard = { name: string; url: string; icon: IconName; purpose: string };
export type Group = { title: string | null; dashboards: Dashboard[] };

export const GROUPS: Group[] = [
  {
    title: null,
    dashboards: [
      { name: 'The Lab', url: 'https://lab-dashboard-theta.vercel.app', icon: 'lab', purpose: 'Softball analytics for staff' },
      { name: 'Team Planner', url: 'https://team-planner-dashboard.vercel.app', icon: 'clipboard', purpose: 'Season calendar and practice plans' },
      { name: 'Player Development', url: 'https://player-development-dashboard.vercel.app', icon: 'trend', purpose: 'Development plans and progress' },
    ],
  },
  {
    title: 'Recruiting',
    dashboards: [
      { name: 'Recruit Database', url: 'https://recruit-database.vercel.app', icon: 'database', purpose: 'Recruiting database' },
      { name: 'Recruit Meeting Dashboard', url: 'https://recruit-dashboard-delta.vercel.app', icon: 'users', purpose: 'Recruit meeting board' },
    ],
  },
  {
    title: 'Analytics',
    dashboards: [
      { name: 'Matchup Dashboard', url: 'https://softball-matchup-tool.vercel.app', icon: 'versus', purpose: 'Pitcher–hitter matchups' },
      { name: 'Outfield Positioning', url: 'https://of-catch-radius.vercel.app', icon: 'target', purpose: 'Outfield positioning and catch radius' },
      { name: 'Catcher Lab', url: 'https://catcher-movement-dashboard.vercel.app', icon: 'catcher', purpose: 'Catcher movement and receiving' },
      { name: 'Defense Lab', url: 'https://defense-lab-silk.vercel.app', icon: 'shield', purpose: 'Defensive metrics' },
    ],
  },
  {
    title: 'Camp',
    dashboards: [
      { name: 'Camp Manager', url: 'https://softball-camp-manager.vercel.app', icon: 'calendar', purpose: 'Campers, teams, schedules, staff' },
      { name: 'Camp Metrics', url: 'https://camp-metrics-dashboard.vercel.app', icon: 'bars', purpose: 'Camp performance metrics' },
    ],
  },
];

export const ALL_DASHBOARDS = GROUPS.flatMap((g) => g.dashboards.map((d) => ({ ...d, group: g.title })));
