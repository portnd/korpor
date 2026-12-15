'use client';
import { useState, type ReactNode } from 'react';
import type { Feedback, PublicItem } from '@/server/study';
import { Question, Solution } from './Question';

/** One open question on the front page, so a visitor can judge the product by using it. */
export function DemoQuestion({ item, solution }: { item: PublicItem; solution: Omit<Feedback, 'correct'> }): ReactNode {
  const [choice, setChoice] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const feedback = checked ? { ...solution, correct: choice === solution.answer } : null;
  return (
    <div className="sheet p-5 sm:p-6">
      <h2 className="mb-4 !text-base text-print">ลองหนึ่งข้อ</h2>
      <Question item={item} choice={choice} feedback={feedback} onChoose={checked ? undefined : setChoice} name="demo" />
      <div className="mt-4" aria-live="polite">
        {feedback === null
          ? <button type="button" className="btn btn-plain" disabled={choice === null} onClick={() => { setChecked(true); }}>ตรวจคำตอบ</button>
          : <div className="space-y-3"><p className={`font-semibold ${feedback.correct ? 'text-print' : 'text-wrong'}`}>{feedback.correct ? 'ถูกต้อง' : 'ยังไม่ถูก ดูวิธีคิดด้านล่าง'}</p><Solution f={feedback} /></div>}
      </div>
    </div>
  );
}
