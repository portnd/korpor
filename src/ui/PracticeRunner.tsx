'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { answerAction, finishAction } from '@/app/actions';
import { SKILLS } from '@/engine/taxonomy';
import type { SessionView } from '@/server/study';
import { Question, Solution } from './Question';
import { Report } from './Report';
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
  const heading = useRef<HTMLHeadingElement>(null);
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
  return (
    <div className="mx-auto max-w-3xl px-4 pb-36 pt-5 sm:px-6">
      <header className="mb-5 space-y-2">
        <div className="flex items-baseline justify-between gap-3 text-sm text-soft">
          <h1 ref={heading} tabIndex={-1} className="!text-base !outline-none">{check ? 'วัดระดับ' : SKILLS[item.skill].nameTh}</h1>
          <span className="tabular-nums">ข้อ {at + 1} จาก {session.total}</span>
        </div>
        <div className="h-1.5 rounded-full bg-rule" role="progressbar" aria-label="ทำไปแล้ว" aria-valuenow={at} aria-valuemin={0} aria-valuemax={session.total}><div className="h-full rounded-full bg-print" style={{ width: `${String((100 * at) / session.total)}%` }} /></div>
        {check && at === 0 && <p className="text-soft">ข้อต่อไปจะยากขึ้นหรือง่ายลงตามคำตอบของคุณ ข้อไหนไม่รู้ให้ติ๊กว่าเดา แผนเรียนจะแม่นขึ้น</p>}
      </header>
      <div key={item.position} className="fade-in space-y-5">
        <Question item={item} choice={feedback === null ? choice : item.choice} feedback={feedback} onChoose={feedback === null && !busy ? setChoice : undefined} name={`q${String(item.position)}`} />
        {feedback !== null && (
          <div className="space-y-4">
            <p role="status" className={`text-lg font-semibold ${feedback.correct ? 'text-print' : 'text-wrong'}`}>{feedback.correct ? (item.guessed ? 'ถูก แต่ยังนับว่าเดา ดูวิธีคิดให้แน่ใจ' : 'ถูกต้อง') : 'ยังไม่ถูก ดูวิธีคิดด้านล่าง'}</p>
            <Solution f={feedback} />
            <Report sessionId={session.id} position={item.position} />
          </div>
        )}
      </div>
      <footer className="fixed inset-x-0 bottom-0 border-t border-rule bg-sheet pb-[env(safe-area-inset-bottom)]">
        {error !== null && <p role="alert" className="mx-auto max-w-3xl px-4 pt-2 text-wrong sm:px-6">{error}</p>}
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {feedback === null
            ? <label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" checked={guessed} onChange={(e) => { setGuessed(e.target.checked); }} className="size-5 accent-print" />ข้อนี้เดา</label>
            : <span />}
          <div className="flex gap-2">
            {!check && feedback === null && at > 0 && <button type="button" className="btn btn-plain" disabled={busy} onClick={() => void leave()}>พอแค่นี้</button>}
            {feedback === null
              ? <button type="button" className="btn btn-main" disabled={choice === null || busy} onClick={() => void submit()}>{busy ? 'กำลังส่ง' : check ? 'ตอบ' : 'ตรวจคำตอบ'}</button>
              : <button type="button" className="btn btn-main" onClick={next}>{over ? 'ดูสรุปผล' : 'ข้อต่อไป'}</button>}
          </div>
        </div>
      </footer>
    </div>
  );
}
