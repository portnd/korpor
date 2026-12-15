'use client';
import { useActionState, type ReactNode } from 'react';
import { reportAction } from '@/app/actions';

export function Report({ sessionId, position }: { sessionId: string; position: number }): ReactNode {
  const [state, action, pending] = useActionState(reportAction.bind(null, sessionId, position), { error: null });
  if (state.done === true) return <p role="status" className="text-sm text-soft">ได้รับแล้ว เราจะตรวจข้อนี้ ขอบคุณครับ</p>;
  return (
    <details className="text-sm">
      <summary className="link flex min-h-11 w-fit items-center">แจ้งปัญหาข้อนี้</summary>
      <form action={action} className="mt-2 grid max-w-md gap-3">
        <label>ปัญหาที่พบ
          <select name="reason" className="field mt-1" defaultValue="wrong-key">
            <option value="wrong-key">เฉลยผิด</option><option value="two-answers">ตอบได้มากกว่าหนึ่งข้อ</option><option value="unclear">โจทย์ไม่ชัด</option><option value="typo">พิมพ์ผิด</option><option value="other">อื่น ๆ</option>
          </select>
        </label>
        <label>รายละเอียด (ไม่ใส่ก็ได้)<textarea name="note" rows={2} maxLength={1000} className="field mt-1" /></label>
        {state.error !== null && <p role="alert" className="text-wrong">{state.error}</p>}
        <button className="btn btn-plain sm:w-fit" disabled={pending}>ส่งให้ตรวจ</button>
      </form>
    </details>
  );
}
