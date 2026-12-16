import type { ReactNode } from 'react';
import type { Table } from '@/engine/item';

/** Letters across; Thai marks above and below a letter take no width. */
const letters = (s: string): number => s.replace(/\p{M}/gu, '').length;
const across = ({ head, rows }: Table): number => head.reduce((n, h, i) => n + Math.max(letters(h), ...rows.map((r) => letters(r[i] ?? ''))), 0);
export const UNKNOWN = '?';
/** What the table is about and, where the cells are amounts, what they count. */
export const captionOf = (t: Table): string => (t.unit === undefined ? t.caption : `${t.caption} หน่วย: ${t.unit}`);
/** Above this many letters a table cannot be read on a phone without moving it sideways. */
const PHONE = 28;
const isWide = (t: Table): boolean => across(t) > PHONE;
/** Tables with left-out cells, rows inside a row, a row of totals, or too many letters for a phone. All others keep the plain markup in StimulusView. */
export const needsDataTable = (t: Table): boolean => isWide(t) || t.sub !== undefined || t.total !== undefined || t.rows.some((r) => r.includes(UNKNOWN));

/** A table of data that moves sideways in its own box, with the row names in place. */
export function DataTable({ table: t }: { table: Table }): ReactNode {
  const wide = isWide(t), subs = new Set(t.sub);
  const mainOf = (i: number): string => { let at = i; while (at > 0 && subs.has(at)) at -= 1; return t.rows[at]?.[0] ?? ''; };
  const side = `sticky left-0 z-[1] ${subs.size > 0 ? 'min-w-28' : 'min-w-20'} max-w-32 bg-sheet py-1.5 pr-2 text-left sm:max-w-none ${wide ? 'border-r border-rule' : ''}`;
  return (
    <>
      <p aria-hidden="true" className="pb-2 text-sm text-soft">{captionOf(t)}</p>
      {wide && <p aria-hidden="true" className="pb-2 text-sm text-soft sm:hidden">ถ้าเห็นไม่ครบทุกช่อง ให้เลื่อนตารางไปทางซ้าย</p>}
      <div className="relative overflow-x-auto focus-visible:outline-3 focus-visible:outline-print" role="region" aria-label="ตาราง เลื่อนไปทางขวาได้" tabIndex={0}>
        <table className="w-full border-separate border-spacing-0 tabular-nums">
          <caption className="sr-only">{captionOf(t)}</caption>
          <thead><tr>{t.head.map((h, i) => <th key={i} scope="col" className={`border-b-2 border-rule font-semibold ${i === 0 ? `${side} align-bottom` : `${letters(h) > 10 ? 'min-w-24' : 'min-w-16'} px-1.5 py-1.5 text-right align-bottom sm:px-2`}`}>{h}</th>)}</tr></thead>
          <tbody>{t.rows.map((r, n) => {
            const sub = subs.has(n), total = n === t.total, strong = total || (subs.size > 0 && !sub) ? 'font-semibold' : 'font-normal', line = total ? 'border-y-2 border-rule' : 'border-b border-rule';
            return (
              <tr key={n}>{r.map((c, i) => i === 0
                ? <th key={i} scope="row" className={`${line} ${strong} ${side} ${sub ? 'pl-4' : ''}`}>{c}{sub && <span className="sr-only"> ส่วนหนึ่งของ{mainOf(n)}</span>}</th>
                : <td key={i} className={`${line} ${strong} whitespace-nowrap px-1.5 py-1.5 text-right sm:px-2`}>{c === UNKNOWN ? <><span aria-hidden="true" className="rounded border border-dashed border-print px-2 font-semibold text-print">?</span><span className="sr-only">ไม่ได้บอกค่า</span></> : c}</td>)}</tr>
            );
          })}</tbody>
        </table>
      </div>
    </>
  );
}
