'use client';
import { useState, type ReactNode } from 'react';
import { SKILLS } from '@/engine/taxonomy';
import type { PublicItem } from '@/server/study';
import { Question, Solution } from './Question';
import { Report } from './Report';

const FILTERS = [['missed', 'ข้อที่พลาด'], ['guessed', 'ข้อที่เดา'], ['all', 'ทุกข้อ']] as const;

export function ReviewList({ sessionId, items }: { sessionId: string; items: PublicItem[] }): ReactNode {
  const match = { missed: (i: PublicItem) => i.feedback?.correct !== true, guessed: (i: PublicItem) => i.guessed, all: () => true };
  const [filter, setFilter] = useState<keyof typeof match>(items.some(match.missed) ? 'missed' : 'all');
  const shown = items.filter(match[filter]);
  return (
    <section aria-label="ดูเฉลย">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto w-full sm:w-auto">เฉลยทีละข้อ</h2>
        {FILTERS.map(([k, label]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => { setFilter(k); }} className={`btn !min-h-11 !px-3 !py-1 text-sm sm:text-base btn-plain ${filter === k ? '!border-pop !bg-tint !text-print' : ''}`}>{label} {items.filter(match[k]).length}</button>)}
      </div>
      {shown.length === 0 && <p className="text-soft">ไม่มีข้อในกลุ่มนี้</p>}
      <ul className="space-y-2.5">
        {shown.map((i) => (
          <li key={i.position} data-subject={SKILLS[i.skill].subject}>
            <details className="sheet group">
              <summary className="flex min-h-12 items-center gap-3 px-4 py-2.5">
                <span className={`shrink-0 text-sm font-semibold ${i.feedback?.correct === true ? 'text-good' : 'text-wrong'}`}>{i.feedback?.correct === true ? 'ถูก' : i.choice === null ? 'ไม่ได้ตอบ' : 'ผิด'}</span>
                <span className="shrink-0 tabular-nums">ข้อ {i.position + 1}</span>
                <span className="truncate text-soft">{SKILLS[i.skill].nameTh}</span>
              </summary>
              <div className="space-y-4 border-t border-rule p-4 sm:p-5">
                <Question item={i} choice={i.choice} feedback={i.feedback} name={`r${String(i.position)}`} />
                {i.feedback !== null && <Solution f={i.feedback} />}
                <Report sessionId={sessionId} position={i.position} />
              </div>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}
