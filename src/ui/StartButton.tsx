'use client';
import { usePathname } from 'next/navigation';
import { useActionState, type ReactNode } from 'react';
import { startAction } from '@/app/actions';

interface Props { kind: 'diagnostic' | 'practice' | 'review' | 'mock' | 'unit' | 'unit-practice'; skills?: string[]; count?: number; unit?: string; pattern?: string;
  /** The page to lead back to; the page this button is on when left out. */
  from?: string;
  /** Ask only what this learner has been taught. */
  taughtOnly?: boolean; children: ReactNode; plain?: boolean; label?: string }

export function StartButton({ kind, skills = [], count = 10, unit, pattern, taughtOnly = false, children, plain = false, label, from }: Props): ReactNode {
  const [state, action, pending] = useActionState(startAction, { error: null }), here = usePathname();
  return (
    <form action={action}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="count" value={count} />
      <input type="hidden" name="from" value={from ?? here} />
      {skills.map((s) => <input key={s} type="hidden" name="skill" value={s} />)}
      {unit !== undefined && <input type="hidden" name="unit" value={unit} />}
      {pattern !== undefined && <input type="hidden" name="pattern" value={pattern} />}
      {taughtOnly && <input type="hidden" name="taughtOnly" value="1" />}
      <button className={`btn ${plain ? 'btn-plain' : 'btn-main'}`} disabled={pending} aria-label={label}>{pending ? 'กำลังเตรียมข้อสอบ' : children}</button>
      {state.error !== null && <p role="alert" className="mt-2 text-sm text-wrong">{state.error}</p>}
    </form>
  );
}
