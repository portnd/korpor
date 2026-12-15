'use client';
import { useActionState, type ReactNode } from 'react';
import { startAction } from '@/app/actions';

interface Props { kind: 'diagnostic' | 'practice' | 'review' | 'mock' | 'unit'; skills?: string[]; count?: number; unit?: string; pattern?: string; children: ReactNode; plain?: boolean; label?: string }

export function StartButton({ kind, skills = [], count = 10, unit, pattern, children, plain = false, label }: Props): ReactNode {
  const [state, action, pending] = useActionState(startAction, { error: null });
  return (
    <form action={action}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="count" value={count} />
      {skills.map((s) => <input key={s} type="hidden" name="skill" value={s} />)}
      {unit !== undefined && <input type="hidden" name="unit" value={unit} />}
      {pattern !== undefined && <input type="hidden" name="pattern" value={pattern} />}
      <button className={`btn ${plain ? 'btn-plain' : 'btn-main'}`} disabled={pending} aria-label={label}>{pending ? 'กำลังเตรียมข้อสอบ' : children}</button>
      {state.error !== null && <p role="alert" className="mt-2 text-sm text-wrong">{state.error}</p>}
    </form>
  );
}
