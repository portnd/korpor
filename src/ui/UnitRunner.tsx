'use client';
import Link from 'next/link';
import { useRef, useState, type ReactNode } from 'react';
import { reachUnitAction } from '@/app/actions';
import type { Unit, UnitStep } from '@/content/schema';
import { GATE_PASS, GATE_SIZE, ROUND_SIZE, type UnitStage } from '@/engine/units';
import { SKILLS } from '@/engine/taxonomy';
import { BackButton } from './BackButton';
import { Drawer } from './Drawer';
import { Examples } from './Examples';
import { AfterTable, LessonTable, SeriesRow } from './LessonTable';
import { LinkPending } from './LinkPending';
import { Marked, Material } from './Question';
import { Scene } from './Scene';
import { Shape } from './Shape';
import { StartButton } from './StartButton';
import { picturesOf } from './unit-task';
import { finishHeading, Steps, WorkedTask } from './UnitTask';

/** The unit without its gate: those questions and keys never reach the page. */
export type OpenUnit = Pick<Unit, 'id' | 'skill' | 'title' | 'goal' | 'minutes' | 'steps' | 'again' | 'stimuli' | 'source'>;
interface Props { unit: OpenUnit; /** Topic and place in it, such as "เงื่อนไขสัญลักษณ์ บทที่ 2 จาก 5". */ topic: string;
  /** The screen to show first: the unit's front page, a page of it, or the second way after a failed test. */
  at: number | 'again' | 'cover';
  /** Where reading carries on from, as the front page offers it. */
  resume?: number | 'again'; stage: UnitStage; waiting: string | null; /** Practice questions not met yet; null when they never run out. */ left: number | null;
  /** Where "out" leads, by name. */
  exit: { href: string; label: string };
  /** The next unit of the topic, once this one is passed. */
  next: { href: string; title: string } | null;
  /** The units before and after this one in its topic, open to anyone who wants to go back or skip ahead. */
  around?: { before: { href: string; title: string } | null; after: { href: string; title: string } | null };
  /** A test of this unit was left half done. */
  testWaiting: boolean }

const LABEL: Record<UnitStep['kind'], string> = { try: 'ข้อแบบข้อสอบ ดูวิธีคิด', rule: 'หลักที่ต้องจำ', example: 'ดูวิธีทำ', finish: 'ดูวิธีทำจนจบ', do: 'อีกตัวอย่าง พร้อมเฉลย' };

/** What a screen is called in the contents: its heading, or what the learner does there. */
export const stepName = (s: UnitStep): string => (s.kind === 'finish' ? finishHeading(s.heading) ?? LABEL.finish : 'heading' in s ? s.heading : LABEL[s.kind]);

const MAIN = 'btn btn-main grow !px-3.5 sm:min-w-44 sm:grow-0';

/** One screen at a time: rules and questions worked out with their reasons, then a test at exam level. */
export function UnitRunner({ unit, topic, at: start, resume = start === 'cover' ? 0 : start, stage, waiting, left, exit, next: following, testWaiting, around = { before: null, after: null } }: Props): ReactNode {
  const last = unit.steps.length;
  const [at, setAt] = useState(start);
  const [shown, setShown] = useState(1);
  const contents = useRef<HTMLDialogElement>(null), heading = useRef<HTMLHeadingElement>(null);
  const step = at === 'cover' ? undefined : at === 'again' ? { kind: 'example' as const, ...unit.again } : unit.steps[at];
  const task = step !== undefined && 'task' in step ? step.task : null;
  const passage = step !== undefined && 'passage' in step ? unit.stimuli.find((s) => s.id === step.passage) : undefined;

  const move = (to: number | 'again' | 'cover'): void => {
    setAt(to); setShown(1);
    window.scrollTo({ top: 0 }); heading.current?.focus({ preventScroll: true });
    // Losing one save costs a screen at most, and the next screen saves again.
    if (typeof to === 'number') void reachUnitAction(unit.id, to).catch(() => undefined);
  };

  const width = passage === undefined ? 'max-w-3xl' : 'max-w-3xl split:max-w-6xl';
  const content = step === undefined ? null : (
    <div className="space-y-5">
      <p className="chip">{at === 'again' ? 'ยังไม่ผ่าน ไม่เป็นไร ดูวิธีทำอีกแบบก่อน' : LABEL[step.kind]}</p>
      {'heading' in step && (step.kind !== 'finish' || finishHeading(step.heading) !== null) && <h2 className="!text-2xl !leading-relaxed"><span className="marked">{step.kind === 'finish' ? finishHeading(step.heading) : step.heading}</span></h2>}
      {step.kind === 'rule' && (
        <>
          {step.paragraphs?.map((p) => <p key={p} className="read">{p}</p>)}
          {step.shape !== undefined && <Shape shape={step.shape} />}
          {step.row !== undefined && <SeriesRow terms={step.row} />}
          {step.table !== undefined && <LessonTable head={step.table.head} rows={step.table.rows} />}
          {step.after !== undefined && <AfterTable text={step.after} />}
          {step.list !== undefined && <ul className="list-disc space-y-2 pl-5 marker:text-print">{step.list.map((l) => <li key={l} className="read">{l}</li>)}</ul>}
          <Examples list={step.examples} />
          {unit.source !== undefined && <p className="text-sm text-soft">อ้างอิง: {unit.source}</p>}
        </>
      )}
      {(step.kind === 'example' || step.kind === 'finish') && <><p className="read font-[600]"><Marked text={step.question} /></p>{step.shape !== undefined && <Shape shape={step.shape} />}</>}
      {step.kind === 'example' && <><Steps list={step.steps} shown={shown} />{shown >= step.steps.length && <p className="read fade-in rounded-2xl bg-good-tint p-4"><strong className="text-good">คำตอบ </strong>{step.answer}</p>}</>}
      {step.kind === 'finish' && <Steps list={step.given} shown={step.given.length} />}
      {task !== null && <div className="scroll-mb-28"><WorkedTask key={String(at)} task={task} skill={unit.skill} name={`u${String(at)}`} seed={typeof at === 'number' ? at : last} beside={passage?.figures} /></div>}
    </div>
  );

  const next = (): void => { move(at === 'again' ? last : at === 'cover' ? 0 : at + 1); };
  // Every button says where it leads. On the test page the way back is out of the unit, not into the last screen of it.
  const out = `‹ ${exit.label}`;
  // The way out is at the top; the bottom bar only repeats it where there is no page before.
  const back = <BackButton onBack={at === 'again' || at === 'cover' || step === undefined ? null : () => { move(at === 0 ? 'cover' : at - 1); }} to={exit.href} label={at === 0 ? '‹ หน้าแรกของบท' : '‹ หน้าก่อน'} outLabel={out} />;
  const action = ((): ReactNode => {
    if (step?.kind === 'example' && shown < step.steps.length) return <button type="button" className={MAIN} onClick={() => { setShown(shown + 1); }}>ดูขั้นต่อไป</button>;
    return <button type="button" className={MAIN} onClick={next}>{at === 'again' ? 'กลับไปหน้าทดสอบ ›' : at === last - 1 ? 'ไปทดสอบท้ายบท ›' : 'หน้าถัดไป ›'}</button>;
  })();

  // Going back a unit or skipping ahead is open from the test page and from the contents on every page.
  const aroundOf = (inDrawer: boolean): ReactNode => around.before === null && around.after === null ? null : (
    <nav aria-label="บทอื่นในเรื่องนี้" className={`grid gap-3 sm:grid-cols-2 ${inDrawer ? 'mt-5' : 'mt-4'}`}>
              {around.before !== null && <Link href={around.before.href} className="sheet flex min-h-16 flex-col justify-center gap-0.5 p-4 active:bg-tint"><span className="font-semibold text-print">‹ บทก่อนหน้า</span><span className="line-clamp-2 text-sm text-soft">{around.before.title}</span><LinkPending /></Link>}
              {around.after !== null && <Link href={around.after.href} className="sheet flex min-h-16 flex-col justify-center gap-0.5 p-4 text-right active:bg-tint sm:col-start-2"><span className="font-semibold text-print">{stage > 0 ? 'บทถัดไป ›' : 'ข้ามไปบทถัดไป ›'}</span><span className="line-clamp-2 text-sm text-soft">{around.after.title}</span><LinkPending /></Link>}
            </nav>
  );
  const aroundNav = aroundOf(false);
  const testLabel = testWaiting ? 'ทำทดสอบที่ค้างไว้ต่อ' : stage > 0 ? `ทำข้อใหม่ ${String(GATE_SIZE)} ข้อ` : 'เริ่มทดสอบท้ายบท';
  const practice = <StartButton kind="unit-practice" unit={unit.id} plain>ฝึกบทนี้ {ROUND_SIZE} ข้อ</StartButton>;
  const status = stage === 3 ? 'บทนี้แม่นแล้ว' : stage > 0 ? 'ผ่านบทนี้แล้ว' : resume === 'again' ? 'ทดสอบรอบที่แล้วยังไม่ผ่าน' : resume === 0 ? 'ยังไม่ได้เริ่ม' : resume >= last ? 'อ่านครบแล้ว เหลือทดสอบท้ายบท' : `อ่านไปแล้ว ${String(resume)} จาก ${String(last)} หน้า`;
  // The front page: what the unit is and where the learner stands, then one main way in and the others a tap away.
  const coverButtons = ((): ReactNode => {
    const read = (label: string, plain: boolean, to: number | 'again' = 0): ReactNode => <button type="button" className={`btn ${plain ? 'btn-plain' : 'btn-main'}`} onClick={() => { move(to); }}>{label}</button>;
    const test = (plain: boolean): ReactNode => <StartButton kind="unit" unit={unit.id} plain={plain}>{testLabel}{plain ? '' : ' ›'}</StartButton>;
    if (testWaiting) return <>{test(false)}{read('อ่านบทนี้ตั้งแต่ต้น', true)}{practice}</>;
    if (stage > 0) return <>{following !== null && waiting !== null && <Link href={following.href} className="btn btn-main">เรียนบทถัดไป ›<LinkPending /></Link>}{test(waiting !== null)}{read('อ่านบทนี้อีกรอบ', true)}{practice}</>;
    if (resume === 'again') return <>{read('ดูวิธีทำอีกแบบ ›', false, 'again')}{waiting === null && test(true)}{read('อ่านบทนี้ตั้งแต่ต้น', true)}{practice}</>;
    if (resume >= last) return <>{test(false)}{read('อ่านบทนี้อีกรอบ', true)}{practice}</>;
    if (resume > 0) return <>{read(`เรียนต่อหน้า ${String(resume + 1)} จาก ${String(last)} ›`, false, resume)}{read('เริ่มอ่านใหม่ตั้งแต่ต้น', true)}{test(true)}{practice}</>;
    return <>{read('เริ่มเรียน ›', false)}{test(true)}{practice}</>;
  })();
  const cover = (
    <>
      <section className="sheet fade-in overflow-hidden">
        <div className="overflow-hidden bg-sky pt-3"><Scene className="block h-32 w-full sm:h-48" done={stage > 0 ? 7 : resume === 0 ? 1 : 4} /></div>
        <div className="space-y-3 p-5 sm:p-7">
          {topic !== '' && <p className="text-sm font-semibold text-print">{topic}</p>}
          <h2 className="!text-2xl !leading-snug">{unit.title}</h2>
          <p className="read">{unit.goal}</p>
          <p className="text-sm text-soft">อ่าน {last} หน้า ราว {unit.minutes} นาที พร้อมเฉลยทุกข้อ จบแล้วทดสอบท้ายบท {GATE_SIZE} ข้อ ถูก {GATE_PASS} ข้อขึ้นไปคือผ่าน</p>
          <p className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold ${stage > 0 ? 'bg-good-tint text-good' : 'bg-tint text-print'}`}>{status}</p>
          {waiting !== null && <p className="text-soft">{waiting}</p>}
          <div className="flex flex-wrap gap-3 pt-2">{coverButtons}</div>
        </div>
      </section>
      <details className="sheet mt-4 p-4 sm:px-5">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-print">ในบทนี้มี {last} หน้า ดูหัวข้อ</summary>
        <ol className="mt-2 space-y-1">
          {unit.steps.map((s, i) => <li key={i}><button type="button" className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-tint" onClick={() => { move(i); }}><span className="w-6 shrink-0 text-right text-sm tabular-nums text-soft">{i + 1}</span>{stepName(s)}</button></li>)}
        </ol>
      </details>
      {aroundNav}
    </>
  );
  return (
    <main data-subject={SKILLS[unit.skill].subject} className="pb-32 short:pb-20 [--beside-bottom:6rem] [--beside-top:1rem] short:[--beside-bottom:4.5rem]">
      <div className={`edge mx-auto ${width}`}>
        <header className="space-y-1.5 pb-5 pt-2 short:pb-3 short:pt-1">
          <div className="flex items-center justify-between gap-3 text-sm text-soft">
            <Link href={exit.href} className="btn btn-plain -ml-1 shrink-0 !min-h-11 !px-3.5 !text-base" aria-label={`${exit.label} ระบบจำหน้าที่เรียนค้างไว้`}>{out}</Link>
            <button type="button" className="btn btn-plain -mr-1 shrink-0 gap-2 !min-h-11 !px-3.5 !text-base tabular-nums" aria-label={`สารบัญบทนี้ เลือกไปหน้าไหนก็ได้${typeof at === 'number' && at < last ? ` ตอนนี้หน้า ${String(at + 1)} จาก ${String(last)}` : ''}`} onClick={() => { contents.current?.showModal(); contents.current?.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'center' }); }}><svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M2 4h12M2 8h12M2 12h12" /></svg>สารบัญ{typeof at === 'number' && at < last && <span className="text-sm font-normal text-soft">{String(at + 1)}/{String(last)}</span>}</button>
          </div>
          <h1 ref={heading} tabIndex={-1} className={at === 'cover' ? 'sr-only' : 'line-clamp-2 !text-base !leading-snug !outline-none'}>{unit.title}</h1>
          {at !== 'cover' && <div className="h-2.5 rounded-full bg-rule" role="progressbar" aria-label="เรียนไปแล้ว" aria-valuenow={typeof at === 'number' ? at : last} aria-valuemin={0} aria-valuemax={last}><div className="h-full rounded-full bg-pop transition-[width] duration-500" style={{ width: `${String((100 * (typeof at === 'number' ? at : last)) / last)}%` }} /></div>}
        </header>
        {at === 'cover' && cover}
        {at !== 'cover' && step === undefined
          ? (
            <section className="sheet fade-in overflow-hidden"><div className="overflow-hidden bg-sky pt-3"><Scene className="block h-36 w-full sm:h-52" done={stage > 0 ? 7 : 5} /></div><div className="p-5 sm:p-7">
              <h2 className="!text-2xl">{stage === 3 ? 'บทนี้แม่นแล้ว' : stage > 0 ? 'ผ่านบทนี้แล้ว' : 'ทดสอบท้ายบท'}</h2>
              <p className="mt-2">{stage > 0 ? waiting ?? 'ถึงเวลาเช็กว่ายังทำได้อยู่ไหม' : `ข้อใหม่ ${String(GATE_SIZE)} ข้อ ถูก ${String(GATE_PASS)} ข้อขึ้นไปคือผ่าน ข้อที่ติ๊กว่าเดาไม่นับว่าถูก`}</p>
              {stage === 0 && waiting !== null && <p className="mt-2 text-soft">{waiting}</p>}
              <div className="mt-5 flex flex-wrap gap-3">
                {following !== null && waiting !== null && <Link href={following.href} className="btn btn-main">เรียนบทถัดไป<LinkPending /></Link>}
                <StartButton kind="unit" unit={unit.id} plain={waiting !== null}>{testWaiting ? 'ทำทดสอบที่ค้างไว้ต่อ' : stage > 0 ? `ทำข้อใหม่ ${String(GATE_SIZE)} ข้อ` : 'เริ่มทดสอบ'}</StartButton>
                <StartButton kind="unit-practice" unit={unit.id} plain={waiting === null || following !== null}>ฝึกบทนี้ {ROUND_SIZE} ข้อ</StartButton>
                <button type="button" className="btn btn-plain" onClick={() => { move(0); }}>อ่านบทนี้ตั้งแต่ต้น</button>
              </div>
              <p className="mt-4 text-sm text-soft">{left === 0 ? 'คุณทำข้อฝึกของบทนี้ครบทุกข้อแล้ว รอบต่อไปจะเริ่มวนจากข้อที่ทำไว้นานที่สุด' : `ฝึกได้ทุกเมื่อ แม้ผ่านบทนี้แล้ว แต่ละรอบเป็นข้อที่ยังไม่เคยเจอ${left === null ? '' : ` ตอนนี้เหลืออีก ${String(left)} ข้อ`}`}</p>
            </div></section>
          )
          : null}
        {at !== 'cover' && step === undefined && aroundNav}
        {step === undefined ? null
          : passage === undefined ? <div key={String(at)} className="fade-in">{content}</div>
            : <div key={String(at)} className="fade-in space-y-5 split:grid split:grid-cols-2 split:items-start split:gap-8 split:space-y-0"><Material s={passage} beside={task === null ? undefined : picturesOf(task)} peek />{content}</div>}
      </div>
      {/* The test page has its own buttons, and the way out sits at the top: a second one below would only repeat it. */}
      {at !== 'cover' && step !== undefined && <footer className="dock"><div className={`edge mx-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3 short:py-1.5 ${width}`}>
        <div className="flex shrink-0 items-center gap-3">{back}</div>
        <div className="flex grow justify-end gap-2">{action}</div>
      </div></footer>}
      <Drawer ref={contents} title="สารบัญบทนี้">
        <ol className="space-y-1">
          <li><button type="button" aria-current={at === 'cover'} className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-tint ${at === 'cover' ? 'bg-tint font-semibold text-print' : ''}`} onClick={() => { contents.current?.close(); if (at !== 'cover') move('cover'); }}><span className="w-6 shrink-0" />หน้าแรกของบท</button></li>
          {[...unit.steps.map(stepName), 'ทดสอบท้ายบท'].map((name, i) => (
            <li key={i}><button type="button" aria-current={i === at} className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-tint ${i === at ? 'bg-tint font-semibold text-print' : ''}`} onClick={() => { contents.current?.close(); if (i !== at) move(i); }}><span className="w-6 shrink-0 text-right text-sm tabular-nums text-soft">{i < last ? i + 1 : ''}</span>{name}</button></li>
          ))}
        </ol>
        {aroundOf(true)}
      </Drawer>
    </main>
  );
}
