'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { answerAction, finishAction } from '@/app/actions';
import { SKILLS } from '@/engine/taxonomy';
import type { SessionView } from '@/server/study';
import { isAnswered, PracticeBar } from './PracticeBar';
import { Question, Solution } from './Question';
import { Report } from './Report';
import { Verdict } from './Verdict';
import { useVisibleSeconds } from './useVisibleSeconds';

/** Practice, review and the level check: one question at a time, checked as soon as it is answered. Earlier questions can be looked at again, not changed. */
export function PracticeRunner({ session, exit }: { session: SessionView; exit: { href: string; label: string } }): ReactNode {
  const router = useRouter();
  const [items, setItems] = useState(session.items);
  const open = items.findIndex((i) => !isAnswered(i));
  const [at, setAt] = useState(Math.max(0, open));
  // These two belong to the open question and wait there while the learner looks back.
  const [choice, setChoice] = useState<number | null>(null);
  const [guessed, setGuessed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null), result = useRef<HTMLDivElement>(null), fresh = useRef(false);
  const seconds = useVisibleSeconds(open, at !== open);
  const item = items[at], check = session.kind === 'diagnostic';
  const feedback = item?.feedback ?? null, answered = item !== undefined && isAnswered(item);

  const move = useCallback((to: number) => {
    setAt(to); setError(null); fresh.current = false;
    window.scrollTo({ top: 0 }); heading.current?.focus({ preventScroll: true });
  }, []);

  /** The summary takes this page's place, so start it at the top, where the score is. */
  const finish = useCallback(() => { window.scrollTo({ top: 0 }); router.refresh(); }, [router]);

  const submit = useCallback(async () => {
    if (item === undefined || choice === null || busy || answered) return;
    setBusy(true); setError(null);
    try {
      const r = await answerAction(session.id, { position: item.position, choice, guessed, seconds: seconds() });
      if (!r.ok) { setError(r.error); return; }
      const { next, finished } = r.value;
      setItems((list) => [...list.map((i) => (i.position === item.position ? { ...i, choice, guessed, feedback: r.value.feedback } : i)), ...(next === null ? [] : [next])]);
      setOver(finished); setChoice(null); setGuessed(false); fresh.current = true;
      if (check) { if (finished) finish(); else move(at + 1); }
    } catch { setError('ส่งคำตอบไม่สำเร็จ เช็กอินเทอร์เน็ตแล้วกดอีกครั้ง'); } finally { setBusy(false); }
  }, [item, choice, busy, answered, session.id, guessed, seconds, check, finish, move, at]);

  const next = useCallback(() => {
    if (at + 1 < items.length) move(at + 1); else finish();
  }, [items.length, at, finish, move]);

  // On a phone the verdict and the method land below the fold, so bring them up.
  const shown = feedback !== null;
  useEffect(() => {
    const top = result.current?.getBoundingClientRect().top;
    if (!shown || !fresh.current || top === undefined || top < window.innerHeight * 0.6) return;
    result.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [shown, at]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target instanceof HTMLElement && e.target.closest('textarea, select, summary, a, button') !== null)) return;
      const n = ['1', '2', '3', '4'].indexOf(e.key);
      if (n >= 0 && !answered) setChoice(n);
      else if (e.key === 'ArrowLeft' && !(e.target instanceof HTMLInputElement) && at > 0 && !busy) move(at - 1);
      else if (e.key === 'Enter') { e.preventDefault(); if (answered) next(); else void submit(); }
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); };
  }, [answered, submit, next, at, busy, move]);

  if (item === undefined) return null;
  const done = open < 0 ? items.length : open;
  const leave = async (): Promise<void> => { setBusy(true); await finishAction(session.id); finish(); };
  const width = item.stimulus === undefined ? 'max-w-3xl' : 'max-w-3xl split:max-w-6xl';
  return (
    <div data-subject={SKILLS[item.skill].subject} className="pb-40 short:pb-20 [--beside-bottom:6rem] [--beside-top:1rem] short:[--beside-bottom:4.5rem]">
      <div className={`edge mx-auto ${width}`}>
        <header className="space-y-1.5 pb-5 pt-2 short:pb-3 short:pt-1">
          <div className="flex items-center justify-between gap-3 text-sm text-soft">
            <Link href={exit.href} className="btn btn-plain -ml-1 shrink-0 !min-h-11 !px-3.5 !text-base" aria-label={`${exit.label} ทำต่อทีหลังได้`}>‹ {exit.label}</Link>
            <span className="shrink-0 tabular-nums">ข้อ {at + 1} จาก {session.total}</span>
          </div>
          <h1 ref={heading} tabIndex={-1} className="truncate !text-base !outline-none">{check ? 'วัดระดับ' : SKILLS[item.skill].nameTh}</h1>
          <div className="h-2.5 rounded-full bg-rule" role="progressbar" aria-label="ทำไปแล้ว" aria-valuenow={done} aria-valuemin={0} aria-valuemax={session.total}><div className="h-full rounded-full bg-pop transition-[width] duration-500" style={{ width: `${String((100 * done) / session.total)}%` }} /></div>
          {check && at === 0 && <p className="pt-1 text-soft">ข้อต่อไปจะยากขึ้นหรือง่ายลงตามคำตอบของคุณ ข้อไหนไม่รู้ให้ติ๊กว่าเดา แผนเรียนจะแม่นขึ้น</p>}
        </header>
        <div key={item.position} className="fade-in">
          <Question item={item} choice={answered ? item.choice : choice} feedback={feedback} onChoose={!answered && !busy ? setChoice : undefined} name={`q${String(item.position)}`} peek>
            {feedback !== null && (
              <div ref={result} className="scroll-mt-14 space-y-4">
                <div role="status"><Verdict right={feedback.correct}>{feedback.correct ? (item.guessed ? 'ถูก แต่ยังนับว่าเดา ดูวิธีคิดให้แน่ใจ' : 'ถูกต้อง') : 'ยังไม่ถูก ดูวิธีคิดด้านล่าง'}</Verdict></div>
                <Solution f={feedback} />
                <Report sessionId={session.id} position={item.position} />
              </div>
            )}
          </Question>
        </div>
      </div>
      <footer className="dock">
        {error !== null && <p role="alert" className={`edge mx-auto pt-2 text-wrong ${width}`}>{error}</p>}
        <div className={`edge mx-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3 short:py-1.5 ${width}`}>
          <PracticeBar busy={busy} guessed={guessed} onGuess={setGuessed}
            sent={!answered ? null : feedback === null ? { text: 'ตอบไปแล้ว', right: null } : { text: feedback.correct ? 'ถูกต้อง' : 'ยังไม่ถูก', right: feedback.correct }}
            onBack={at > 0 ? () => { move(at - 1); } : null} backTo={exit.href} backLabel={`‹ ${exit.label}`}
            onStop={!check && session.kind !== 'unit' && at > 0 ? () => void leave() : null}
            send={{ label: check ? 'ตอบ' : 'ตรวจคำตอบ', ready: choice !== null, go: () => void submit() }}
            next={{ label: over && at + 1 === items.length ? 'ดูสรุปผล' : 'ข้อต่อไป', go: next }} />
        </div>
      </footer>
    </div>
  );
}
