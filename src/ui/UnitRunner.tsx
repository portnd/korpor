'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { reachUnitAction } from '@/app/actions';
import type { Unit, UnitStep } from '@/content/schema';
import { GATE_PASS, GATE_SIZE, ROUND_SIZE, type UnitStage } from '@/engine/units';
import { SKILLS } from '@/engine/taxonomy';
import { BackButton } from './BackButton';
import { Drawer } from './Drawer';
import { Examples } from './Examples';
import { LessonTable } from './LessonTable';
import { LinkPending } from './LinkPending';
import { Marked, Material } from './Question';
import { Scene } from './Scene';
import { Shape } from './Shape';
import { StartButton } from './StartButton';
import { blankAnswer, isReady, isRight, picturesOf, type TaskAnswer } from './unit-task';
import { Steps, UnitTask } from './UnitTask';

/** The unit without its gate: those questions and keys never reach the page. */
export type OpenUnit = Pick<Unit, 'id' | 'skill' | 'title' | 'goal' | 'minutes' | 'steps' | 'again' | 'stimuli' | 'source'>;
interface Props { unit: OpenUnit; /** Topic and place in it, such as "เงื่อนไขสัญลักษณ์ บทที่ 2 จาก 5". */ topic: string; at: number | 'again'; stage: UnitStage; waiting: string | null; /** Practice questions not met yet; null when they never run out. */ left: number | null;
  /** Where "out" leads, by name. */
  exit: { href: string; label: string };
  /** The next unit of the topic, once this one is passed. */
  next: { href: string; title: string } | null;
  /** A test of this unit was left half done. */
  testWaiting: boolean }

const LABEL: Record<UnitStep['kind'], string> = { try: 'ข้อลอง ไม่คิดคะแนน', rule: 'หลักที่ต้องจำ', example: 'ดูวิธีทำ', finish: 'ทำต่อให้จบ', do: 'ทำเอง' };
const NONE: TaskAnswer = { picks: [], typed: '' };

/** The first teaching screen. Every unit opens with one question to try, and the lesson starts right after it. */
export const LESSON_STARTS = 1;

/** Says the lesson is coming, so the opening question is not mistaken for a test, and lets the learner go straight to it. */
export function UnitOpening({ minutes, goal, onSkip }: { minutes: number; goal: string; onSkip: () => void }): ReactNode {
  return (
    <div className="sheet mb-5 flex flex-wrap items-center justify-between gap-x-5 gap-y-3 p-4 sm:px-5">
      <div className="min-w-0 flex-1 basis-72">
        <p className="font-semibold">ลองทำก่อน 1 ข้อ แล้วเริ่มบทเรียน</p>
        <p className="mt-1 text-sm text-soft">ยังไม่เคยเรียนก็ลองได้ ตอบผิดไม่เป็นไร บทนี้ใช้เวลาราว {minutes} นาที เรียนจบแล้ว{goal}</p>
      </div>
      <button type="button" className="btn btn-plain" onClick={onSkip}>ข้ามไปบทเรียนเลย</button>
    </div>
  );
}

/** What a screen is called in the contents: its heading, or what the learner does there. */
export const stepName = (s: UnitStep): string => ('heading' in s ? s.heading : LABEL[s.kind]);

const MAIN = 'btn btn-main grow !px-3.5 sm:min-w-44 sm:grow-0';

/** One right answer can be luck, so the main button always leads to the lesson. The test is the side door for those who know it. */
export function AfterTry({ knows, onLesson, onTest }: { knows: boolean; onLesson: () => void; onTest: () => void }): ReactNode {
  return <>{knows && <button type="button" className="btn btn-plain !px-3.5" onClick={onTest}>ข้ามไปทดสอบ</button>}<button type="button" className={MAIN} onClick={onLesson}>เริ่มบทเรียน</button></>;
}

/** One screen at a time: try, read one rule, follow a solution, finish one, do some alone, then the test. */
export function UnitRunner({ unit, topic, at: start, stage, waiting, left, exit, next: following, testWaiting }: Props): ReactNode {
  const last = unit.steps.length;
  const [at, setAt] = useState(start);
  const [answer, setAnswer] = useState<TaskAnswer | null>(null);
  const [checked, setChecked] = useState(false);
  const [guessed, setGuessed] = useState(false);
  const [shown, setShown] = useState(1);
  const contents = useRef<HTMLDialogElement>(null), heading = useRef<HTMLHeadingElement>(null), result = useRef<HTMLDivElement>(null);
  const step = at === 'again' ? { kind: 'example' as const, ...unit.again } : unit.steps[at];
  const task = step !== undefined && 'task' in step ? step.task : null;
  const current = task === null ? NONE : answer ?? blankAnswer(task);
  const passage = step !== undefined && 'passage' in step ? unit.stimuli.find((s) => s.id === step.passage) : undefined;

  const move = (to: number | 'again'): void => {
    setAt(to); setAnswer(null); setChecked(false); setGuessed(false); setShown(1);
    window.scrollTo({ top: 0 }); heading.current?.focus({ preventScroll: true });
    // Losing one save costs a screen at most, and the next screen saves again.
    if (typeof to === 'number') void reachUnitAction(unit.id, to).catch(() => undefined);
  };
  // On a phone the reasons land below the fold, so bring them up.
  useEffect(() => {
    if (!checked) return;
    const top = result.current?.getBoundingClientRect();
    if (top !== undefined && top.bottom > window.innerHeight - 90) result.current?.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [checked, shown]);

  const width = passage === undefined ? 'max-w-3xl' : 'max-w-3xl split:max-w-6xl';
  const knows = step?.kind === 'try' && checked && task !== null && isRight(task, current) && !guessed;
  const content = step === undefined ? null : (
    <div className="space-y-5">
      <p className="chip">{at === 'again' ? 'ยังไม่ผ่าน ไม่เป็นไร ดูวิธีทำอีกแบบก่อน' : LABEL[step.kind]}</p>
      {'heading' in step && <h2 className="!text-2xl !leading-relaxed"><span className="marked">{step.heading}</span></h2>}
      {step.kind === 'rule' && (
        <>
          {step.paragraphs?.map((p) => <p key={p} className="read">{p}</p>)}
          {step.shape !== undefined && <Shape shape={step.shape} />}
          {step.table !== undefined && <LessonTable head={step.table.head} rows={step.table.rows} />}
          {step.list !== undefined && <ul className="list-disc space-y-2 pl-5 marker:text-print">{step.list.map((l) => <li key={l} className="read">{l}</li>)}</ul>}
          <Examples list={step.examples} />
          {unit.source !== undefined && <p className="text-sm text-soft">อ้างอิง: {unit.source}</p>}
        </>
      )}
      {(step.kind === 'example' || step.kind === 'finish') && <><p className="read font-[600]"><Marked text={step.question} /></p>{step.shape !== undefined && <Shape shape={step.shape} />}</>}
      {step.kind === 'example' && <><Steps list={step.steps} shown={shown} />{shown >= step.steps.length && <p className="read fade-in rounded-2xl bg-good-tint p-4"><strong className="text-good">คำตอบ </strong>{step.answer}</p>}</>}
      {step.kind === 'finish' && <Steps list={step.given} shown={step.given.length} />}
      {task !== null && <div className="scroll-mb-28"><UnitTask key={String(at)} task={task} skill={unit.skill} answer={current} checked={checked} onAnswer={setAnswer} name={`u${String(at)}`} seed={typeof at === 'number' ? at : last} beside={passage?.figures} /></div>}
      <div ref={result} className="scroll-mb-28" />
    </div>
  );

  const next = (): void => { move(at === 'again' ? last : at + 1); };
  const back = <BackButton onBack={at === 'again' || at === 0 ? null : () => { move(at - 1); }} to={exit.href} />;
  const action = ((): ReactNode => {
    if (task !== null && !checked) return <button type="button" className={MAIN} disabled={!isReady(task, current)} onClick={() => { setChecked(true); }}>ตรวจคำตอบ</button>;
    if (step?.kind === 'example' && shown < step.steps.length) return <button type="button" className={MAIN} onClick={() => { setShown(shown + 1); }}>ดูขั้นต่อไป</button>;
    if (step?.kind === 'try') return <AfterTry knows={knows} onLesson={next} onTest={() => { move(last); }} />;
    return <button type="button" className={MAIN} onClick={next}>ต่อไป</button>;
  })();

  return (
    <main data-subject={SKILLS[unit.skill].subject} className="pb-32 short:pb-20 [--beside-bottom:6rem] [--beside-top:1rem] short:[--beside-bottom:4.5rem]">
      <div className={`edge mx-auto ${width}`}>
        <header className="space-y-1.5 pb-5 pt-2 short:pb-3 short:pt-1">
          <div className="flex items-center justify-between gap-3 text-sm text-soft">
            <Link href={exit.href} className="-ml-2 inline-flex min-h-11 shrink-0 items-center px-2 font-semibold text-print" aria-label={`ออก ${exit.label} ระบบจำหน้าที่เรียนค้างไว้`}>ออก</Link>
            <h1 ref={heading} tabIndex={-1} className="truncate !text-base !outline-none">{unit.title}</h1>
            <button type="button" className="-mr-2 inline-flex min-h-11 shrink-0 items-center gap-1.5 px-2 font-semibold tabular-nums text-print" aria-label="สารบัญบทนี้ เลือกไปหน้าไหนก็ได้" onClick={() => { contents.current?.showModal(); contents.current?.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'center' }); }}>{typeof at === 'number' && at < last ? `${String(at + 1)} จาก ${String(last)}` : 'สารบัญ'}<svg aria-hidden="true" viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 4l4 4 4-4" /></svg></button>
          </div>
          {at === 0 && <p className="text-sm font-semibold text-print">{topic}</p>}
          <div className="h-2.5 rounded-full bg-rule" role="progressbar" aria-label="เรียนไปแล้ว" aria-valuenow={typeof at === 'number' ? at : last} aria-valuemin={0} aria-valuemax={last}><div className="h-full rounded-full bg-pop transition-[width] duration-500" style={{ width: `${String((100 * (typeof at === 'number' ? at : last)) / last)}%` }} /></div>
        </header>
        {at === 0 && !checked && <UnitOpening minutes={unit.minutes} goal={unit.goal} onSkip={() => { move(LESSON_STARTS); }} />}
        {step === undefined
          ? (
            <section className="sheet fade-in overflow-hidden"><div className="overflow-hidden bg-sky pt-3"><Scene className="block h-36 w-full sm:h-52" done={stage > 0 ? 7 : 5} /></div><div className="p-5 sm:p-7">
              <h2 className="!text-2xl">{stage === 3 ? 'บทนี้แม่นแล้ว' : stage > 0 ? 'ผ่านบทนี้แล้ว' : 'ทดสอบท้ายบท'}</h2>
              <p className="mt-2">{stage > 0 ? waiting ?? 'ถึงเวลาเช็กว่ายังทำได้อยู่ไหม' : `ข้อใหม่ ${String(GATE_SIZE)} ข้อ ถูก ${String(GATE_PASS)} ข้อขึ้นไปคือผ่าน ข้อที่ติ๊กว่าเดาไม่นับว่าถูก`}</p>
              {stage === 0 && waiting !== null && <p className="mt-2 text-soft">{waiting}</p>}
              <div className="mt-5 flex flex-wrap gap-3">
                {following !== null && waiting !== null && <Link href={following.href} className="btn btn-main">เรียนบทถัดไป<LinkPending /></Link>}
                <StartButton kind="unit" unit={unit.id} plain={waiting !== null}>{testWaiting ? 'ทำทดสอบที่ค้างไว้ต่อ' : stage > 0 ? `ทำข้อใหม่ ${String(GATE_SIZE)} ข้อ` : 'เริ่มทดสอบ'}</StartButton>
                <StartButton kind="unit-practice" unit={unit.id} plain={waiting === null || following !== null}>ฝึกบทนี้ {ROUND_SIZE} ข้อ</StartButton>
                <button type="button" className="btn btn-plain" onClick={() => { move(LESSON_STARTS); }}>เรียนบทนี้ตั้งแต่ต้น</button>
              </div>
              <p className="mt-4 text-sm text-soft">{left === 0 ? 'คุณทำข้อฝึกของบทนี้ครบทุกข้อแล้ว รอบต่อไปจะเริ่มวนจากข้อที่ทำไว้นานที่สุด' : `ฝึกได้ทุกเมื่อ แม้ผ่านบทนี้แล้ว แต่ละรอบเป็นข้อที่ยังไม่เคยเจอ${left === null ? '' : ` ตอนนี้เหลืออีก ${String(left)} ข้อ`}`}</p>
            </div></section>
          )
          : passage === undefined ? <div key={String(at)} className="fade-in">{content}</div>
            : <div key={String(at)} className="fade-in space-y-5 split:grid split:grid-cols-2 split:items-start split:gap-8 split:space-y-0"><Material s={passage} beside={task === null ? undefined : picturesOf(task)} peek />{content}</div>}
      </div>
      <footer className="dock"><div className={`edge mx-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3 short:py-1.5 ${width}`}>
        <div className="flex shrink-0 items-center gap-3">{back}{step?.kind === 'try' && !checked && <label className="flex min-h-11 shrink-0 items-center gap-2.5 pr-2"><input type="checkbox" checked={guessed} onChange={(e) => { setGuessed(e.target.checked); }} className="size-5 accent-print" />ข้อนี้เดา</label>}</div>
        {step !== undefined && <div className="flex grow justify-end gap-2">{action}</div>}
      </div></footer>
      <Drawer ref={contents} title="สารบัญบทนี้">
        <ol className="space-y-1">
          {[...unit.steps.map(stepName), 'ทดสอบท้ายบท'].map((name, i) => (
            <li key={i}><button type="button" aria-current={i === at} className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-tint ${i === at ? 'bg-tint font-semibold text-print' : ''}`} onClick={() => { contents.current?.close(); if (i !== at) move(i); }}><span className="w-6 shrink-0 text-right text-sm tabular-nums text-soft">{i < last ? i + 1 : ''}</span>{name}</button></li>
          ))}
        </ol>
      </Drawer>
    </main>
  );
}
