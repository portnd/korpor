import type { ReactNode } from 'react';
import type { Readiness } from '@/engine/readiness';
import { SUBJECT_IDS, SUBJECTS } from '@/engine/taxonomy';
import { chanceText } from './format';
import { Strip } from './Strip';

export function ReadinessPanel({ r }: { r: Readiness }): ReactNode {
  return (
    <section aria-labelledby="ready" className="sheet p-5 sm:p-7">
      <h2 id="ready">ถ้าสอบวันนี้</h2>
      <p className="mt-1 text-soft">โอกาสผ่านครบสามวิชา <strong className="block font-display text-3xl font-medium text-ink sm:text-4xl">{chanceText(r.pass)}</strong></p>
      <div className="mt-5 space-y-5">
        {SUBJECT_IDS.map((s) => {
          const x = r.subjects[s], low = Math.max(0, Math.round(x.expected - 1.28 * x.sd)), high = Math.min(x.total, Math.round(x.expected + 1.28 * x.sd));
          return (
            <div key={s} data-subject={s}>
              <div className="mb-1.5 flex flex-wrap justify-between gap-x-4"><h3>{SUBJECTS[s].nameTh}</h3><p className="text-sm text-soft">โอกาสผ่าน {chanceText(x.pass)}</p></div>
              <Strip total={x.total} filled={x.expected} need={x.need} label={`คาดว่าถูก ${String(Math.round(x.expected))} จาก ${String(x.total)} ข้อ ต้องได้ ${String(x.need)} ข้อ`} />
              <p className="mt-1.5 text-sm tabular-nums">คาดว่าถูก <strong>{Math.round(x.expected)}</strong> ข้อ <span className="text-soft">(ช่วง {low}-{high})</span> ต้องได้ <strong>{x.need}</strong> จาก {x.total}</p>
            </div>
          );
        })}
      </div>
      <p className="mt-5 text-sm text-soft">วงสีทองคือข้อที่ต้องไปให้ถึงจึงจะผ่าน ตัวเลขนี้คำนวณจากคำตอบของคุณ ยังไม่ได้เทียบกับผลสอบจริง ใช้ดูทิศทาง ไม่ใช่คำรับรองว่าจะผ่าน</p>
    </section>
  );
}
