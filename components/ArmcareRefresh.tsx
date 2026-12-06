'use client';
import { useFormStatus } from 'react-dom';
import { refreshArmcare } from '@/app/actions/auth';

function Button({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  const label = pending ? 'Refreshing from ArmCare' : disabled ? 'Refreshed in the last 5 minutes' : 'Refresh from ArmCare';
  return (
    <button type="submit" className={`ac-refresh${pending ? ' spinning' : ''}`} disabled={disabled || pending} aria-label={label} title={label}>
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
      </svg>
    </button>
  );
}

export function ArmcareRefresh({ disabled }: { disabled: boolean }) {
  return <form action={refreshArmcare} className="ac-refresh-form"><Button disabled={disabled} /></form>;
}
