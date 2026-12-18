'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { finishAction, saveMockAction } from '@/app/actions';
import { SKILLS, SUBJECTS, SUBJECT_IDS } from '@/engine/taxonomy';
import type { SessionView } from '@/server/study';
import { Drawer } from './Drawer';
import { clock } from './format';
import { nextMatch } from './next-match';
import { Question } from './Question';

interface Mark { choice: number | null; guessed: boolean; flagged: boolean; seconds: number }

/** The full paper: free movement, every change saved at once, the server's deadline on screen. */
export function MockRunner({ session }: { session: SessionView }): ReactNode {
  const router = useRouter(), { items, id } = session;
  const [marks, setMarks] = useState<Mark[]>(() => items.map(({ choice, guessed, flagged, seconds }) => ({ choice, guessed, flagged, seconds })));
  const [at, setAt] = useState(() => Math.max(0, items.findIndex((i) => i.choice === null)));
  const [left, setLeft] = useState(session.secondsLeft ?? 0);
  const [pending, setPending] = useState<ReadonlySet<number>>(new Set());
  const [failed, setFailed] = useState(false);
  const [sending, setSending] = useState(false);
  const latest = useRef(marks), entered = useRef(0), dialog = useRef<HTMLDialogElement>(null), sheet = useRef<HTMLDialogElement>(null), saving = useRef(false);
  const queue = useRef(new Set<number>());

  const flush = useCallback(async () => {
    if (saving.current) return;
    saving.current = true;
    try {
      for (let [n] = queue.current; n !== undefined; [n] = queue.current) {
        queue.current.delete(n);
        try {
          const r = await saveMockAction(id, { position: n, ...latest.current[n] });
          if (!r.ok) { router.refresh(); return; }
          setFailed(false);
        } catch { queue.current.add(n); setFailed(true); return; }
      }
    } finally { saving.current = false; setPending(new Set(queue.current)); }
  }, [id, router]);

  const update = useCallback((n: number, change: Partial<Mark>) => {
    const now = performance.now(), mark = latest.current[n];
    if (mark === undefined) return;
    const seconds = mark.seconds + (document.hidden ? 0 : (now - entered.current) / 1000);
    entered.current = now;
    latest.current = latest.current.map((m, i) => (i === n ? { ...m, seconds, ...change } : m));
    setMarks(latest.current);
    queue.current.add(n);
    setPending(new Set(queue.current));
    void flush();
  }, [flush]);
  const go = useCallback((n: number) => {
    if (n < 0 || n >= items.length) return;
    update(at, {});
    setAt(n); sheet.current?.close(); window.scrollTo({ top: 0 });
  }, [at, items.length, update]);

  const handIn = useCallback(async () => {
    setSending(true);
    update(at, {});
    // Give unsaved answers a moment to land; the server marks only what it has.
    for (let i = 0; i < 20 && (saving.current || queue.current.size > 0); i++) { await new Promise((r) => setTimeout(r, 250)); void flush(); }
    try { await finishAction(id); router.refresh(); } catch { setFailed(true); setSending(false); }
  }, [at, flush, id, router, update]);
  const handInRef = useRef(handIn);
  useEffect(() => { handInRef.current = handIn; }, [handIn]);

  useEffect(() => {
    entered.current = performance.now();
    const end = performance.now() + (session.secondsLeft ?? 0) * 1000;
    let done = false;
    const timer = setInterval(() => {
      const s = (end - performance.now()) / 1000;
      setLeft(s);
      if (s <= 0 && !done) { done = true; void handInRef.current(); }
    }, 500);
    return () => { clearInterval(timer); };
  }, [session.secondsLeft]);
  useEffect(() => { const t = setInterval(() => { if (queue.current.size > 0) void flush(); }, 4000); return () => { clearInterval(t); }; }, [flush]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent): void => { if (queue.current.size > 0) e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => { window.removeEventListener('beforeunload', warn); };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (dialog.current?.open === true || sheet.current?.open === true || e.ctrlKey || e.metaKey || e.altKey) return;
      const n = ['1', '2', '3', '4'].indexOf(e.key);
      if (n >= 0) update(at, { choice: n }); else if (e.key === 'ArrowRight' && !(e.target instanceof HTMLInputElement)) go(at + 1); else if (e.key === 'ArrowLeft' && !(e.target instanceof HTMLInputElement)) go(at - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); };
  }, [at, go, update]);

  const item = items[at], mark = marks[at];
  if (item === undefined || mark === undefined) return null;
  const blank = marks.filter((m) => m.choice === null).length, flagged = marks.filter((m) => m.flagged).length, last = at === items.length - 1;
  const openSheet = (): void => { sheet.current?.showModal(); sheet.current?.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'center' }); };
  const ask = (): void => { sheet.current?.close(); dialog.current?.showModal(); };
  /** To the next question that still needs something. */
  const jump = (wanted: (m: Mark) => boolean): void => {
    const n = nextMatch(marks, at, wanted);
    if (n === undefined) return;
    if (n === at) sheet.current?.close(); else go(n);
  };
  const grid = (
    <div className="space-y-4" data-grid>
      {(blank > 0 || flagged > 0) && (
        <div className="flex flex-wrap gap-2">
          {blank > 0 && <button type="button" className="btn btn-plain !min-h-11 grow !px-3 text-sm" onClick={() => { jump((m) => m.choice === null); }}>ไปข้อที่ยังไม่ตอบ ({blank})</button>}
          {flagged > 0 && <button type="button" className="btn btn-plain !min-h-11 grow !px-3 text-sm" onClick={() => { jump((m) => m.flagged); }}><span aria-hidden="true" className="size-2.5 rounded-full bg-pencil" />ไปข้อที่ปักไว้ ({flagged})</button>}
        </div>
      )}
      {SUBJECT_IDS.map((s) => (
        <section key={s} data-subject={s} aria-label={SUBJECTS[s].nameTh}>
          <p className="mb-1.5 font-display text-sm font-medium text-print">{SUBJECTS[s].shortTh}</p>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5">
            {items.map((q, n) => SKILLS[q.skill].subject === s && (
              <button key={n} type="button" onClick={() => { go(n); }} aria-current={n === at} aria-label={`ข้อ ${String(n + 1)} ${marks[n]?.choice === null ? 'ยังไม่ตอบ' : 'ตอบแล้ว'}${marks[n]?.flagged === true ? ' ปักไว้' : ''}`}
                className={`relative grid aspect-square place-items-center rounded-full border-2 text-sm tabular-nums ${marks[n]?.choice === null ? 'border-pop text-print' : 'border-print bg-print text-print-ink'} ${n === at ? 'ring-4 ring-pencil' : ''}`}>
                {n + 1}{marks[n]?.flagged === true && <span className="absolute right-0 top-0 size-3 rounded-full border-2 border-sheet bg-pencil" />}
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
  return (
    <div data-subject={SKILLS[item.skill].subject} className="pb-32 short:pb-20 [--bar:3.25rem] [--beside-bottom:6rem] [--beside-top:4.75rem] short:[--beside-bottom:4.5rem] short:[--beside-top:3.5rem]">
      <header className="sticky top-0 z-10 border-b border-rule bg-sheet">
        <div className="edge mx-auto flex min-h-13 max-w-7xl items-center justify-between gap-x-4 short:min-h-11">
          <h1 className="!text-base">{SUBJECTS[SKILLS[item.skill].subject].shortTh} <span className="whitespace-nowrap font-normal text-soft">ข้อ {at + 1}</span></h1>
          <p className="shrink-0 text-sm text-soft" role="status">{failed ? <span className="text-wrong">บันทึกไม่ได้ กำลังลองใหม่</span> : pending.size > 0 ? 'กำลังบันทึก' : 'บันทึกแล้ว'}</p>
          <p className={`shrink-0 text-lg font-semibold tabular-nums ${left < 600 ? 'text-wrong' : ''}`} aria-label="เวลาที่เหลือ">{clock(left)}</p>
        </div>
      </header>
      <div className="edge mx-auto grid max-w-7xl gap-8 pt-6 short:pt-3 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <main key={at} className={item.stimulus === undefined ? 'mx-auto w-full max-w-3xl' : ''}>
          <Question item={item} choice={mark.choice} feedback={null} onChoose={sending ? undefined : (c) => { update(at, { choice: c }); }} name={`q${String(at)}`} peek>
            <div className="flex flex-wrap gap-x-6 gap-y-1">
              <label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" className="size-5 accent-print" checked={mark.flagged} onChange={(e) => { update(at, { flagged: e.target.checked }); }} />ปักไว้กลับมาดู</label>
              <label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" className="size-5 accent-print" checked={mark.guessed} onChange={(e) => { update(at, { guessed: e.target.checked }); }} />ข้อนี้เดา</label>
              {mark.choice !== null && <button type="button" className="link min-h-11" onClick={() => { update(at, { choice: null }); }}>ล้างคำตอบ</button>}
            </div>
          </Question>
        </main>
        <aside className="sheet sticky top-19 hidden h-fit max-h-[calc(100dvh-11rem)] overflow-y-auto overscroll-contain p-4 xl:block">{grid}</aside>
      </div>
      <footer className="dock">
        {/* Back and forward sit under the two thumbs of someone holding a tablet. */}
        <div className="edge mx-auto flex max-w-7xl items-center justify-between gap-2 py-3 short:py-1.5">
          <button type="button" className="btn btn-plain !px-3 sm:min-w-36" disabled={at === 0} onClick={() => { go(at - 1); }}>‹ ข้อก่อน</button>
          <div className="flex gap-2">
            <button type="button" className="btn btn-plain !px-3 tabular-nums xl:hidden" aria-label={`กระดาษคำตอบ ตอบแล้ว ${String(items.length - blank)} จาก ${String(items.length)} ข้อ`} onClick={openSheet}><span className="hidden min-[22.5rem]:inline">ตอบแล้ว</span>{items.length - blank}/{items.length}</button>
            {!last && <button type="button" className="btn btn-plain hidden sm:inline-flex" disabled={sending} onClick={ask}>{sending ? 'กำลังส่ง' : 'ส่งข้อสอบ'}</button>}
          </div>
          {last
            ? <button type="button" className="btn btn-main !px-3 sm:min-w-36" disabled={sending} onClick={ask}>{sending ? 'กำลังส่ง' : 'ส่งข้อสอบ'}</button>
            : <button type="button" className="btn btn-main min-w-24 !px-3 sm:min-w-36" disabled={sending} onClick={() => { go(at + 1); }}>ข้อถัดไป ›</button>}
        </div>
      </footer>
      <Drawer ref={sheet} title="กระดาษคำตอบ" foot={<button type="button" className="btn btn-main w-full" disabled={sending} onClick={ask}>ส่งข้อสอบ</button>}>{grid}</Drawer>
      <dialog ref={dialog} aria-labelledby="hand-in" className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl border border-rule bg-sheet p-6 text-ink backdrop:bg-black/50">
        <h2 id="hand-in">ส่งข้อสอบเลยไหม</h2>
        <p className="mt-2 text-soft">{blank === 0 ? 'ตอบครบทุกข้อแล้ว' : `ยังไม่ตอบ ${String(blank)} ข้อ ข้อที่เว้นไว้ไม่ได้คะแนน`}{flagged > 0 && ` ปักไว้ ${String(flagged)} ข้อ`} ส่งแล้วแก้คำตอบไม่ได้</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-plain" onClick={() => { dialog.current?.close(); }}>ทำต่อ</button>
          <button type="button" className="btn btn-main" onClick={() => { dialog.current?.close(); void handIn(); }}>ส่งข้อสอบ</button>
        </div>
      </dialog>
    </div>
  );
}
