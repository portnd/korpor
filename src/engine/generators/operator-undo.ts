import type { Rng } from '../rng.ts';
import { say, type Slip } from './series-more.ts';

/** One step back from a result to the missing number. `wrong` holds other numbers people use in its place, and how they come by them. */
export interface Op { by: 'add' | 'less' | 'over' | 'from' | 'root'; n: number; wrong: readonly (readonly [number, string])[] }
type Wrong = readonly (readonly [number, string])[];
export const add = (n: number, ...wrong: Wrong): Op => ({ by: 'add', n, wrong });
export const less = (n: number, ...wrong: Wrong): Op => ({ by: 'less', n, wrong });
export const over = (n: number, ...wrong: Wrong): Op => ({ by: 'over', n, wrong });
/** n − what has been reached so far. */
export const from = (n: number, ...wrong: Wrong): Op => ({ by: 'from', n, wrong });
/** The number that gives what has been reached when multiplied by itself. */
export const root: Op = { by: 'root', n: 2, wrong: [] };

const step = ({ by, n }: Op, v: number): number => (by === 'add' ? v + n : by === 'less' ? v - n : by === 'over' ? v / n : by === 'from' ? n - v : v < 0 ? NaN : Math.sqrt(v));
/** Walks back from a result, step by step. */
export const walk = (ops: readonly Op[], result: number): number => ops.reduce((v, op) => step(op, v), result);
/** A step that changes nothing, such as ÷ 1, has no place in a worked answer. */
export const idle = (ops: readonly Op[]): boolean => ops.some(({ by, n }) => (by === 'over' ? n === 1 : by !== 'root' && by !== 'from' && n === 0));

const forgot = ({ by, n }: Op): string => (by === 'add' ? `ลืมบวก ${say(n)} กลับ` : by === 'less' ? `ลืมลบ ${say(n)} ออก` : by === 'over' ? `ลืมหารด้วย ${say(n)}` : 'หยุดก่อนหาเลขที่คูณตัวเอง');
const turned = (op: Op): [Op, string] | null => {
  const { by, n } = op;
  if (by === 'add') return [less(n), `ลบ ${say(n)} แทนที่จะบวกกลับ`];
  if (by === 'less') return [add(n), `บวก ${say(n)} แทนที่จะลบออก`];
  if (by === 'over') return [less(n), `ลบ ${say(n)} แทนที่จะหาร`];
  return by === 'from' ? [add(n), `เอา ${say(n)} มาบวกแทนที่จะตั้งแล้วลบ`] : [over(2), 'หาร 2 แทนการหาเลขที่คูณตัวเอง'];
};
const named = ({ by, n }: Op): string => (by === 'add' ? `บวก ${say(n)}` : by === 'less' ? `ลบ ${say(n)}` : `หาร ${say(n)}`);
/** What comes out when one step back goes wrong: left out, turned round, done with the wrong number, or done out of order. */
export function undoSlips(ops: readonly Op[], result: number): Slip[] {
  const swap = (i: number, op: Op): number => walk(ops.map((o, j) => (j === i ? op : o)), result);
  const out: Slip[] = ops.flatMap((op, i) => {
    const way = turned(op);
    return [
      ...(ops.length > 1 && op.by !== 'from' ? [{ value: walk(ops.filter((_, j) => j !== i), result), why: forgot(op) }] : []),
      ...(way === null ? [] : [{ value: swap(i, way[0]), why: way[1] }]),
      ...op.wrong.filter(([n]) => op.by !== 'over' || n > 1).map(([n, how]) => ({ value: swap(i, { ...op, n }), why: how })),
    ];
  });
  const [a, b] = ops;
  if (ops.length === 2 && a !== undefined && b !== undefined && [a, b].every((o) => o.by !== 'root' && o.by !== 'from') && (a.by === 'over' || b.by === 'over')) out.push({ value: walk([b, a], result), why: `${named(b)} ก่อน แล้วค่อย${named(a)} สลับลำดับกัน` });
  return out.filter((s) => Number.isInteger(s.value) && s.value > 0);
}

/** Three mistakes that leave the key in a given place among the sorted choices, or null when they are not to be had. */
export function pickAt(rng: Rng, key: number, slips: readonly Slip[], rank: number): Slip[] | null {
  const seen = new Set([key]), good = slips.filter((s) => Number.isInteger(s.value) && s.value > 0 && !seen.has(s.value) && seen.add(s.value).size > 0);
  const low = rng.shuffle(good.filter((s) => s.value < key)), high = rng.shuffle(good.filter((s) => s.value > key));
  return low.length < rank || high.length < 3 - rank ? null : [...low.slice(0, rank), ...high.slice(0, 3 - rank)];
}
/** Draws again with the same plan until it works out, so that what is hard to draw is asked as often as what is easy. */
export function insist<T>(tries: number, make: (attempt: number) => T | null): T | null {
  for (let i = 0; i < tries; i++) { const made = make(i); if (made !== null) return made; }
  return null;
}
