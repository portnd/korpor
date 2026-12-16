import type { Table } from '../item.ts';
import { get } from './problem.ts';
import { sum, type Kind } from './table-kit.ts';

export type Place = readonly [row: number, col: number];
/** What ties the cells of a table together: a whole and its parts, or an old number, a new one and the change between them in %. */
export type Link = { whole: Place; parts: readonly Place[] } | { old: Place; now: Place; rate: Place };

/** Fills every "?" that the printed cells force, one after the other. Null when one of them stays open. */
export function fill(printed: readonly (readonly (number | null)[])[], links: readonly Link[]): number[][] | null {
  const cells = printed.map((row) => [...row]), at = ([r, c]: Place): number | null => get(get(cells, r), c);
  const put = ([r, c]: Place, v: number): true => { get(cells, r)[c] = v; return true; };
  const step = (l: Link): boolean => {
    if ('whole' in l) {
      const open = [l.whole, ...l.parts].filter((p) => at(p) === null), gone = open[0];
      if (open.length !== 1 || gone === undefined) return false;
      const rest = sum(l.parts.map((p) => at(p) ?? 0));
      return put(gone, gone === l.whole ? rest : (at(l.whole) ?? 0) - rest);
    }
    const old = at(l.old), now = at(l.now), rate = at(l.rate);
    if (old !== null && now === null && rate !== null) return put(l.now, old * (1 + rate / 100));
    if (old === null && now !== null && rate !== null) return put(l.old, now / (1 + rate / 100));
    return old !== null && now !== null && rate === null && put(l.rate, (now / old - 1) * 100);
  };
  while (links.some(step)) { /* each pass fills one cell */ }
  return cells.every((row) => row.every((v) => v !== null)) ? cells : null;
}

export const MARK = 'เครื่องหมาย ? คือช่องที่ไม่ได้บอกตัวเลข';
/** The table as printed, and the questions about it. Each question is a list of kinds to choose from. */
export interface Sheetful { text: string; table: Table; asks: readonly (readonly Kind[])[] }
