'use client';
import Link from 'next/link';
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { tellFigure } from '@/engine/generators/figure-words';
import type { Stimulus } from '@/engine/item';
import type { Feedback, PublicItem } from '@/server/study';
import { DataTable, needsDataTable } from './DataTable';
import { Drawer } from './Drawer';
import { Figure } from './Figure';
import { LETTERS } from './format';

/** Find-the-error questions mark parts as `[(A) words]`; print them underlined with their label. */
export function Marked({ text }: { text: string }): ReactNode {
  return text.split(/(\[\([A-D]\) [^\]]+\])/).map((bit, i) => {
    const m = /^\[(\([A-D]\)) ([^\]]+)\]$/.exec(bit);
    return m === null ? <Fragment key={i}>{bit}</Fragment> : <span key={i}><span className="text-sm text-soft">{m[1]}</span>&nbsp;<u className="underline-offset-4">{m[2]}</u></span>;
  });
}

/** A question that asks for the one that is NOT so underlines the word, as printed exams do: it is easy to read past. */
export function Stem({ text }: { text: string }): ReactNode {
  const m = /^([\s\S]*?ข้อใด(?:กล่าว|ใช้ภาษา)?)ไม่([\s\S]*)$/.exec(text);
  return m === null ? <Marked text={text} /> : <><Marked text={m[1] ?? ''} /><u className="font-bold underline-offset-4">ไม่</u><Marked text={m[2] ?? ''} /></>;
}

export function StimulusView({ s }: { s: Stimulus }): ReactNode {
  return (
    <section className="rounded-2xl border border-rule bg-sheet px-2.5 py-3.5 sm:p-6" aria-label={s.title}>
      <p className="chip mb-3">{s.title}</p>
      {s.text !== undefined && <p className="read">{s.text}</p>}
      {s.table !== undefined && (needsDataTable(s.table) ? <DataTable table={s.table} /> : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse tabular-nums">
            <caption className="pb-2 text-left text-sm text-soft">{s.table.caption} หน่วย: {s.table.unit}</caption>
            <thead><tr>{s.table.head.map((h, i) => <th key={h} scope="col" className={`border-b-2 border-rule px-1.5 py-1.5 sm:px-2 font-semibold ${i === 0 ? 'text-left' : 'text-right'}`}>{h}</th>)}</tr></thead>
            <tbody>{s.table.rows.map((r) => <tr key={r[0]}>{r.map((c, i) => i === 0 ? <th key={i} scope="row" className="border-b border-rule px-1.5 py-1.5 sm:px-2 text-left font-normal">{c}</th> : <td key={i} className="border-b border-rule px-1.5 py-1.5 sm:px-2 text-right">{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ))}
      {s.figures !== undefined && (
        <ol className={s.pair === true ? 'grid w-fit grid-cols-[auto_auto_auto] items-stretch gap-2' : 'flex flex-wrap items-stretch gap-2'}>
          {s.figures.map((f, i) => <Fragment key={i}><li className="relative grid min-h-20 min-w-20 place-items-center rounded border border-rule bg-sheet p-2">{s.pair === true && <span className="absolute top-0.5 left-1.5 text-sm text-soft">{i + 1}</span>}<span className="sr-only">{tellFigure(f)}</span><Figure figure={f} /></li>{s.pair === true && i % 2 === 0 && <li className="grid place-items-center text-xl text-soft" aria-label="เปลี่ยนเป็น">→</li>}</Fragment>)}
          <li className="grid min-h-20 min-w-20 place-items-center rounded border-2 border-dashed border-print bg-sheet text-2xl font-semibold text-print">?</li>
        </ol>
      )}
    </section>
  );
}

/** The material a question is about. Beside the question where there is room; otherwise above it, and one tap away once most of it has scrolled off. */
export function Material({ s, peek }: { s: Stimulus; peek: boolean }): ReactNode {
  const box = useRef<HTMLDivElement>(null), drawer = useRef<HTMLDialogElement>(null);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!peek || box.current === null) return;
    const watch = new IntersectionObserver(([e]) => { setGone(e !== undefined && !e.isIntersecting && e.boundingClientRect.top < 0); }, { rootMargin: '-50% 0px 0px' });
    watch.observe(box.current);
    return () => { watch.disconnect(); };
  }, [peek]);
  return (
    <div ref={box} className="split:sticky split:top-(--beside-top) split:max-h-[calc(100dvh-var(--beside-top)-var(--beside-bottom))] split:overflow-y-auto split:overscroll-contain split:rounded-2xl">
      <StimulusView s={s} />
      {peek && gone && <button type="button" className="fixed inset-x-0 top-(--bar,0px) z-[9] flex min-h-11 items-center justify-center gap-2 border-b border-rule bg-tint font-display font-medium text-print split:hidden" onClick={() => { drawer.current?.showModal(); }}>{s.table !== undefined ? 'ดูตารางอีกครั้ง' : s.figures !== undefined ? 'ดูชุดรูปอีกครั้ง' : 'ดูข้อความอีกครั้ง'}</button>}
      {peek && <Drawer ref={drawer} title="ข้อมูลของข้อนี้"><StimulusView s={s} /></Drawer>}
    </div>
  );
}

interface Props { item: PublicItem; choice: number | null; feedback: Feedback | null; onChoose?: ((i: number) => void) | undefined; name: string; peek?: boolean; children?: ReactNode }

export function Question({ item, choice, feedback, onChoose, name, peek = false, children }: Props): ReactNode {
  const ask = (
    <div className="space-y-5">
      <fieldset disabled={onChoose === undefined}>
        <legend className="read mb-4 font-[600]"><Stem text={item.stem} /></legend>
        <div className="grid gap-2.5">
          {item.choices.map((text, i) => {
            const right = feedback?.answer === i, wrong = feedback !== null && choice === i && !right, figure = item.choiceFigures?.[i];
            return (
              <label key={i} className={`flex min-h-13 items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 transition-colors short:min-h-11 short:py-1 ${right ? 'border-good bg-good-tint' : wrong ? 'border-wrong bg-wrong-tint' : choice === i ? 'border-pop bg-tint' : 'border-rule bg-sheet'} ${onChoose === undefined ? 'cursor-default' : 'hover:border-pop active:bg-tint'} has-focus-visible:outline-3 has-focus-visible:outline-print`}>
                <input type="radio" name={name} value={i} checked={choice === i} onChange={() => onChoose?.(i)} className="sr-only" />
                <span className={`bubble ${right ? 'bubble-good' : wrong ? 'bubble-wrong' : choice === i ? 'bubble-on' : ''}`} aria-hidden="true">{LETTERS[i]}</span>
                <span className="read grow !leading-relaxed">{figure === undefined ? text : <><span className="sr-only">{text}</span><Figure figure={figure} /></>}</span>
                {right && <strong className="shrink-0 text-sm text-good">คำตอบ</strong>}
                {wrong && <strong className="shrink-0 text-sm text-wrong">ที่คุณเลือก</strong>}
              </label>
            );
          })}
        </div>
      </fieldset>
      {children}
    </div>
  );
  if (item.stimulus === undefined) return ask;
  return <div className="space-y-5 split:grid split:grid-cols-2 split:items-start split:gap-8 split:space-y-0"><Material s={item.stimulus} peek={peek} />{ask}</div>;
}

export function Solution({ f }: { f: Feedback }): ReactNode {
  return (
    <section className="sheet space-y-3 p-4 sm:p-6">
      {f.why !== null && <p className="read !text-base"><strong className="text-wrong">ข้อที่คุณเลือก </strong>{f.why}</p>}
      <h3>วิธีคิด</h3>
      <ol className="list-decimal space-y-1.5 pl-5">{f.steps.map((s, i) => <li key={i} className="read !text-base">{s}</li>)}</ol>
      {f.trap !== null && <p className="read !text-base"><strong>จุดพลาด </strong>{f.trap}</p>}
      {f.source !== null && <p className="text-sm text-soft">อ้างอิง: {f.source}</p>}
      {f.learn !== null && <p className="border-t border-rule pt-3">ยังไม่แน่ใจ <Link className="link inline-flex min-h-11 items-center font-semibold" href={f.learn.href}>{f.learn.label}</Link></p>}
    </section>
  );
}
