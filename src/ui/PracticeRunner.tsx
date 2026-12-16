'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { answerAction, finishAction } from '@/app/actions';
import { SKILLS } from '@/engine/taxonomy';
import type { SessionView } from '@/server/study';
import { Question, Solution } from './Question';
import { Report } from './Report';
import { Verdict } from './Verdict';
import { useVisibleSeconds } from './useVisibleSeconds';

/** Practice, review and the level check: one question at a time, checked as soon as it is answered. */
export function PracticeRunner({ session }: { session: SessionView }): ReactNode {
  const router = useRouter();
  const [items, setItems] = useState(session.items);
  const firstOpen = session.items.findIndex((i) => i.feedback === null && i.choice === null);
  const [at, setAt] = useState(Math.max(0, firstOpen));
  const [choice, setChoice] = useState<number | null>(null);
  const [guessed, setGuessed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null), result = useRef<HTMLDivElement>(null);
  const seconds = useVisibleSeconds(at);
  const item = items[at], check = session.kind === 'diagnostic';
  const feedback = item?.feedback ?? null;

  const move = useCallback((to: number) => {
    setAt(to); setChoice(null); setGuessed(false); setError(null);
    window.scrollTo({ top: 0 }); heading.current?.focus({ preventScroll: true });
  }, []);

  const submit = useCallback(async () => {
    if (item === undefined || choice === null || busy || feedback !== null) return;
    setBusy(true); setError(null);
    try {
      const r = await answerAction(session.id, { position: item.position, choice, guessed, seconds: seconds() });
      if (!r.ok) { setError(r.error); return; }
      const { next, finished } = r.value;
      setItems((list) => [...list.map((i) => (i.position === item.position ? { ...i, choice, guessed, feedback: r.value.feedback } : i)), ...(next === null ? [] : [next])]);
      setOver(finished);
      if (check) { if (finished) router.refresh(); else move(at + 1); }
    } catch { setError('ส่งคำตอบไม่สำเร็จ เช็กอินเทอร์เน็ตแล้วกดอีกครั้ง'); } finally { setBusy(false); }
  }, [item, choice, busy, feedback, session.id, guessed, seconds, check, router, move, at]);

  const next = useCallback(() => {
    const open = items.findIndex((i, n) => n > at && i.feedback === null);
    if (over || open < 0) router.refresh(); else move(open);
  }, [items, at, over, router, move]);

  // On a phone the verdict and the method land below the fold, so bring them up.
  const shown = feedback !== null;
  useEffect(() => {
    const top = result.current?.getBoundingClientRect().top;
    if (!shown || top === undefined || top < window.innerHeight * 0.6) return;
    result.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [shown, at]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target instanceof HTMLElement && e.target.closest('textarea, select, summary, a, button') !== null)) return;
      const n = ['1', '2', '3', '4'].indexOf(e.key);
      if (n >= 0 && feedback === null) setChoice(n);
      else if (e.key === 'Enter') { e.preventDefault(); if (feedback === null) void submit(); else next(); }
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); };
  }, [feedback, submit, next]);

  if (item === undefined) return null;
  const leave = async (): Promise<void> => { setBusy(true); await finishAction(session.id); router.refresh(); };
  const width = item.stimulus === undefined ? 'max-w-3xl' : 'max-w-3xl split:max-w-6xl';
  return (
    <div data-subject={SKILLS[item.skill].subject} className="pb-32 short:pb-20 [--beside-bottom:6rem] [--beside-top:1rem] short:[--beside-bottom:4.5rem]">
      <div className={`edge mx-auto ${width}`}>
        <header className="space-y-1.5 pb-5 pt-2 short:pb-3 short:pt-1">
          <div className="flex items-center justify-between gap-3 text-sm text-soft">
            <Link href="/home" className="-ml-2 inline-flex min-h-11 shrink-0 items-center px-2 font-semibold text-print" aria-label="ออกไปหน้าวันนี้ ทำต่อทีหลังได้">ออก</Link>
            <h1 ref={heading} tabIndex={-1} className="truncate !text-base !outline-none">{check ? 'วัดระดับ' : SKILLS[item.skill].nameTh}</h1>
            <span className="shrink-0 tabular-nums">ข้อ {at + 1} จาก {session.total}</span>
          </div>
          <div className="h-2.5 rounded-full bg-rule" role="progressbar" aria-label="ทำไปแล้ว" aria-valuenow={at} aria-valuemin={0} aria-valuemax={session.total}><div className="h-full rounded-full bg-pop transition-[width] duration-500" style={{ width: `${String((100 * at) / session.total)}%` }} /></div>
          {check && at === 0 && <p className="pt-1 text-soft">ข้อต่อไปจะยากขึ้นหรือง่ายลงตามคำตอบของคุณ ข้อไหนไม่รู้ให้ติ๊กว่าเดา แผนเรียนจะแม่นขึ้น</p>}
        </header>
        <div key={item.position} className="fade-in">
          <Question item={item} choice={feedback === null ? choice : item.choice} feedback={feedback} onChoose={feedback === null && !busy ? setChoice : undefined} name={`q${String(item.position)}`} peek>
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
        <div className={`edge mx-auto flex items-center justify-between gap-3 py-3 short:py-1.5 ${width}`}>
          {feedback === null
            ? <label className="flex min-h-11 shrink-0 items-center gap-2.5 pr-2"><input type="checkbox" checked={guessed} onChange={(e) => { setGuessed(e.target.checked); }} className="size-5 accent-print" />ข้อนี้เดา</label>
            : <strong aria-hidden="true" className={feedback.correct ? 'text-good' : 'text-wrong'}>{feedback.correct ? 'ถูกต้อง' : 'ยังไม่ถูก'}</strong>}
          <div className="flex grow justify-end gap-2">
            {!check && session.kind !== 'unit' && feedback === null && at > 0 && <button type="button" className="btn btn-plain !px-3.5" disabled={busy} onClick={() => void leave()}>พอแค่นี้</button>}
            {feedback === null
              ? <button type="button" className="btn btn-main grow !px-3.5 sm:min-w-44 sm:grow-0" disabled={choice === null || busy} onClick={() => void submit()}>{busy ? 'กำลังส่ง' : check ? 'ตอบ' : 'ตรวจคำตอบ'}</button>
              : <button type="button" className="btn btn-main max-w-72 grow sm:min-w-44 sm:grow-0" onClick={next}>{over ? 'ดูสรุปผล' : 'ข้อต่อไป'}</button>}
          </div>
        </div>
      </footer>
    </div>
  );
}
