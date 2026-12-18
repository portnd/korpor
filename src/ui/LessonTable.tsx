import type { ReactNode } from 'react';

/** Widest cell per column, added up: past this many letters a phone cannot show the columns side by side. */
const FITS_A_PHONE = 30;
/** Thai vowels and tone marks above or below a letter take no width. */
const width = (s: string): number => s.replace(/\p{M}/gu, '').length;

/** Short tables stay tables everywhere. Tables of sentences become cards on a phone; the roles keep them tables for screen readers. */
export function LessonTable({ head, rows }: { head: string[]; rows: string[][] }): ReactNode {
  const widest = head.reduce((sum, h, i) => sum + Math.max(width(h), ...rows.map((r) => width(r[i] ?? ''))), 0);
  return (
    <div className="overflow-x-auto rounded-2xl border border-rule bg-sheet">
      <table role="table" className={`w-full text-left ${widest > FITS_A_PHONE ? 'cards' : ''}`}>
        <thead role="rowgroup"><tr role="row">{head.map((h, i) => <th key={i} role="columnheader" scope="col" className="border-b-2 border-rule bg-tint px-3.5 py-2.5 font-semibold">{h}</th>)}</tr></thead>
        <tbody role="rowgroup">{rows.map((r, i) => <tr key={i} role="row">{r.map((c, j) => <td key={j} role="cell" data-head={head[j]} className="border-b border-rule px-3.5 py-2.5 align-top">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

/** The row a table is worked from, written as the exam writes a series, with the place still to find at the end. */
export function SeriesRow({ terms }: { terms: readonly string[] }): ReactNode {
  return (
    <figure className="rounded-2xl border border-rule bg-sheet p-4">
      <figcaption className="mb-2 text-sm font-semibold text-print">โจทย์</figcaption>
      <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 font-display text-xl tabular-nums" aria-label={`${terms.join(', ')} แล้วตัวถัดไป`}>
        {terms.map((t, i) => <span key={i}>{t}</span>)}<span className="text-print" aria-hidden="true">…</span>
      </p>
    </figure>
  );
}
/** What the table above shows, said once it has been read. */
export const AfterTable = ({ text }: { text: string }): ReactNode => <p className="read rounded-2xl bg-good-tint p-4"><strong className="text-good">สรุป </strong>{text}</p>;
