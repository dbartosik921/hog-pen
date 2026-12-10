'use client';
import { useFormStatus } from 'react-dom';
import { refreshPlanner } from '@/app/actions/auth';

function Button() {
  const { pending } = useFormStatus();
  const label = pending ? 'Refreshing from the Team Planner' : 'Refresh from the Team Planner';
  return (
    <button type="submit" className={`ac-refresh${pending ? ' spinning' : ''}`} disabled={pending} aria-label={label} title={label}>
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
      </svg>
    </button>
  );
}

export function PlannerRefresh() {
  return <form action={refreshPlanner} className="ac-refresh-form"><Button /></form>;
}
