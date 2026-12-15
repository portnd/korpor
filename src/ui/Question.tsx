'use client';
import { Fragment, type ReactNode } from 'react';
import { describeFigure } from '@/engine/generators/figure';
import type { Stimulus } from '@/engine/item';
import type { Feedback, PublicItem } from '@/server/study';
import { Figure } from './Figure';
import { LETTERS } from './format';

/** Find-the-error questions mark parts as `[(A) words]`; print them underlined with their label. */
export function Marked({ text }: { text: string }): ReactNode {
  return text.split(/(\[\([A-D]\) [^\]]+\])/).map((bit, i) => {
    const m = /^\[(\([A-D]\)) ([^\]]+)\]$/.exec(bit);
    return m === null ? <Fragment key={i}>{bit}</Fragment> : <span key={i}><span className="text-sm text-soft">{m[1]}</span>&nbsp;<u className="underline-offset-4">{m[2]}</u></span>;
  });
}

export function StimulusView({ s }: { s: Stimulus }): ReactNode {
  return (
    <section className="rounded-lg border border-rule bg-paper p-4 sm:p-5" aria-label={s.title}>
      <p className="mb-2 font-semibold text-print">{s.title}</p>
      {s.text !== undefined && <p className="read">{s.text}</p>}
      {s.table !== undefined && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[18rem] border-collapse tabular-nums">
            <caption className="pb-2 text-left text-sm text-soft">{s.table.caption} หน่วย: {s.table.unit}</caption>
            <thead><tr>{s.table.head.map((h, i) => <th key={h} scope="col" className={`border-b-2 border-rule px-2 py-1.5 font-semibold ${i === 0 ? 'text-left' : 'text-right'}`}>{h}</th>)}</tr></thead>
            <tbody>{s.table.rows.map((r) => <tr key={r[0]}>{r.map((c, i) => i === 0 ? <th key={i} scope="row" className="border-b border-rule px-2 py-1.5 text-left font-normal">{c}</th> : <td key={i} className="border-b border-rule px-2 py-1.5 text-right">{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
      {s.figures !== undefined && (
        <ol className="flex flex-wrap items-stretch gap-2">
          {s.figures.map((f, i) => <li key={i} className="grid min-h-20 min-w-20 place-items-center rounded border border-rule bg-sheet p-2"><span className="sr-only">{describeFigure(f)}</span><Figure figure={f} /></li>)}
          <li className="grid min-h-20 min-w-20 place-items-center rounded border-2 border-dashed border-print bg-sheet text-2xl font-semibold text-print">?</li>
        </ol>
      )}
    </section>
  );
}

interface Props { item: PublicItem; choice: number | null; feedback: Feedback | null; onChoose?: ((i: number) => void) | undefined; name: string }

export function Question({ item, choice, feedback, onChoose, name }: Props): ReactNode {
  return (
    <div className="space-y-5">
      {item.stimulus !== undefined && <StimulusView s={item.stimulus} />}
      <fieldset disabled={onChoose === undefined}>
        <legend className="read mb-4 font-[600]"><Marked text={item.stem} /></legend>
        <div className="grid gap-2.5">
          {item.choices.map((text, i) => {
            const right = feedback?.answer === i, wrong = feedback !== null && choice === i && !right, figure = item.choiceFigures?.[i];
            return (
              <label key={i} className={`flex min-h-12 items-center gap-3 rounded-lg border px-3 py-2 ${right ? 'border-print bg-tint' : wrong ? 'border-wrong bg-wrong-tint' : choice === i ? 'border-lead bg-sheet' : 'border-rule bg-sheet'} ${onChoose === undefined ? 'cursor-default' : 'hover:border-print'} has-focus-visible:outline-3 has-focus-visible:outline-pencil`}>
                <input type="radio" name={name} value={i} checked={choice === i} onChange={() => onChoose?.(i)} className="sr-only" />
                <span className={`bubble ${choice === i ? 'bubble-on' : ''}`} aria-hidden="true">{LETTERS[i]}</span>
                <span className="read grow !leading-relaxed">{figure === undefined ? text : <><span className="sr-only">{text}</span><Figure figure={figure} /></>}</span>
                {right && <strong className="shrink-0 text-sm text-print">คำตอบ</strong>}
                {wrong && <strong className="shrink-0 text-sm text-wrong">ที่คุณเลือก</strong>}
              </label>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

export function Solution({ f }: { f: Feedback }): ReactNode {
  return (
    <section className="space-y-3 rounded-lg border border-rule bg-paper p-4 sm:p-5">
      <h3>วิธีคิด</h3>
      <ol className="list-decimal space-y-1.5 pl-5">{f.steps.map((s, i) => <li key={i} className="read !text-base">{s}</li>)}</ol>
      {f.trap !== null && <p className="read !text-base"><strong>จุดพลาด </strong>{f.trap}</p>}
      {f.source !== null && <p className="text-sm text-soft">อ้างอิง: {f.source}</p>}
    </section>
  );
}
