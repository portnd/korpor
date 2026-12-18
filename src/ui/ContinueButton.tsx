'use client';
import { useActionState, type ReactNode } from 'react';
import { continueAction } from '@/app/actions';

/** Adds the next lesson to a finished plan and opens it. */
export function ContinueButton({ plain = false }: { plain?: boolean }): ReactNode {
  const [state, action, pending] = useActionState(continueAction, { error: null });
  return (
    <form action={action}>
      <button className={`btn ${plain ? 'btn-plain' : 'btn-main'} w-full sm:w-auto`} disabled={pending}>{pending ? 'กำลังเปิดบทถัดไป' : 'เรียนบทถัดไป ›'}</button>
      {state.error !== null && <p role="alert" className="mt-2 text-sm text-wrong">{state.error}</p>}
    </form>
  );
}
