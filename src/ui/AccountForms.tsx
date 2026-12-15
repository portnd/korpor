'use client';
import { useActionState, type ReactNode } from 'react';
import { deleteAccountAction, outcomeAction } from '@/app/actions';
import { SUBJECT_IDS, SUBJECTS } from '@/engine/taxonomy';

export function OutcomeForm(): ReactNode {
  const [state, action, pending] = useActionState(outcomeAction, { error: null });
  if (state.done === true) return <p role="status">บันทึกผลแล้ว ขอบคุณครับ ผลจริงของคุณช่วยให้การประเมินแม่นขึ้น</p>;
  return (
    <form action={action} className="space-y-2">
      {SUBJECT_IDS.map((s) => <label key={s} className="flex min-h-11 items-center gap-3"><input type="checkbox" name={s} className="size-5 accent-print" />ผ่านวิชา{SUBJECTS[s].nameTh}</label>)}
      {state.error !== null && <p role="alert" className="text-wrong">{state.error}</p>}
      <button className="btn btn-plain" disabled={pending}>แจ้งผลสอบ</button>
    </form>
  );
}
export function DeleteForm(): ReactNode {
  const [state, action, pending] = useActionState(deleteAccountAction, { error: null });
  return (
    <details>
      <summary className="link flex min-h-11 w-fit items-center">ลบบัญชี</summary>
      <form action={action} className="mt-3 max-w-sm space-y-3">
        <p>ลบบัญชี คำตอบ และผลสอบทั้งหมดทันที กู้คืนไม่ได้</p>
        <label className="block">รหัสผ่าน<input className="field mt-1" type="password" name="password" autoComplete="current-password" required maxLength={200} /></label>
        {state.error !== null && <p role="alert" className="text-wrong">{state.error}</p>}
        <button className="btn border-wrong text-wrong" disabled={pending}>ลบบัญชีถาวร</button>
      </form>
    </details>
  );
}
