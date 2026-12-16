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
