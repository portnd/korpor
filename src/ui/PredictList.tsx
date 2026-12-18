'use client';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import type { SkillId } from '@/engine/taxonomy';
import type { Feedback, Predicted, PublicItem } from '@/server/study';
import { Question, Solution } from './Question';

const LETTERS = ['ก', 'ข', 'ค', 'ง'];
/** Level 3 is typical of the real paper, 5 is harder than it (docs/CONTENT_SPEC.md). */
export const levelLabel = (level: number): string => (level >= 5 ? 'ยากกว่าข้อสอบจริง' : level === 4 ? 'ข้อยากของข้อสอบ' : 'ระดับข้อสอบจริง');

/** What a predicted question shows once the learner has answered it or asked to see how. */
export function solutionOf(q: Predicted, choice: number | null): Feedback {
  return { correct: choice === q.answer, answer: q.answer, steps: q.steps, trap: q.trap, source: q.source, why: choice === null || choice === q.answer ? null : q.why?.[choice] ?? null, learn: q.learn };
}

/** Why each wrong choice is wrong: the traps the exam sets with them. */
export function WrongChoices({ q }: { q: Predicted }): ReactNode {
  const wrong = q.choices.map((c, i) => ({ c, i, why: q.why?.[i] })).filter((x) => x.i !== q.answer && x.why !== undefined && x.why !== '');
  if (wrong.length === 0) return null;
  return (
    <section className="sheet space-y-2 p-4 sm:p-6">
      <h3>ตัวเลือกที่เหลือผิดเพราะอะไร</h3>
      <ul className="space-y-2">{wrong.map((x) => <li key={x.i} className="read !text-base"><strong>{LETTERS[x.i]} </strong>{x.why}</li>)}</ul>
    </section>
  );
}

function One({ q, n, skill }: { q: Predicted; n: number; skill: SkillId }): ReactNode {
  const [choice, setChoice] = useState<number | null>(null), [open, setOpen] = useState(false);
  const shown = open || choice !== null, feedback = shown ? solutionOf(q, choice) : null;
  const item: PublicItem = { position: n, skill, stem: q.stem, choices: q.choices, choiceFigures: q.choiceFigures, stimulus: q.stimulus, choice, guessed: false, flagged: false, seconds: 0, feedback };
  return (
    <li className="space-y-4 border-t border-rule pt-8 first:border-0 first:pt-0">
      <p className="flex flex-wrap items-center gap-3"><strong className="font-display text-lg">ข้อ {n}</strong><span className="chip">{levelLabel(q.level)}</span></p>
      <Question item={item} choice={choice} feedback={feedback} onChoose={shown ? undefined : setChoice} name={`p${String(n)}`} />
      {!shown && <button type="button" className="btn btn-plain" onClick={() => { setOpen(true); }}>ดูวิธีทำเลย</button>}
      {feedback !== null && (
        <div className="fade-in space-y-4">
          <p className={`font-semibold ${choice === null ? '' : feedback.correct ? 'text-good' : 'text-wrong'}`}>{choice === null ? `คำตอบคือ ${LETTERS[q.answer] ?? ''}` : feedback.correct ? 'ถูก ดูวิธีทำให้ครบ จะได้รู้ว่าเร็วกว่านี้ได้ไหม' : `ยังไม่ถูก คำตอบคือ ${LETTERS[q.answer] ?? ''}`}</p>
          <Solution f={feedback} />
          <WrongChoices q={q} />
        </div>
      )}
    </li>
  );
}

/** Hard questions of one topic, each worked out on demand. Nothing is scored: the point is to see how a hard question is solved. */
export function PredictList({ items, skill, set }: { items: readonly Predicted[]; skill: SkillId; set: number }): ReactNode {
  return (
    <>
      <ol className="space-y-8">{items.map((q, i) => <One key={`${String(set)}-${q.ref}`} q={q} n={i + 1} skill={skill} />)}</ol>
      <div className="mt-10 flex flex-wrap gap-3"><Link href={`/predict/${skill}?set=${String(set + 1)}`} className="btn btn-main">ชุดถัดไป อีก {items.length} ข้อ</Link><Link href="/predict" className="btn btn-plain">เก็งข้อสอบเรื่องอื่น</Link></div>
    </>
  );
}
