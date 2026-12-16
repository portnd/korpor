/**
 * Every simple way to read a printed row. A row may be asked only when all readings that fit give the same next number.
 * Wider than `plausibleNext` in series.ts, which stays frozen because answered questions are rebuilt through it.
 */
import { plausibleNext } from './series.ts';

type Row = readonly number[];

const at = (t: Row, i: number): number => {
  const v = t[i < 0 ? t.length + i : i];
  if (v === undefined) throw new RangeError(`index ${String(i)} outside row`);
  return v;
};
const gaps = (t: Row): number[] => t.slice(1).map((v, i) => v - at(t, i));
const equal = (t: Row): boolean => t.every((v) => v === t[0]);
const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** The gaps are equal after one to four rounds of subtracting, seen at least twice. */
const layers = (t: Row): number[] => {
  let row: Row = t, add = 0;
  for (let depth = 0; depth <= 4 && row.length >= 2; depth++) {
    if (equal(row) && (depth > 0 || row.length >= 3)) return [add + at(row, -1)];
    add += at(row, -1);
    row = gaps(row);
  }
  return [];
};
/** Each number is the one before × p/q. */
const ratio = (t: Row): number[] =>
  t.length >= 3 && !t.includes(0) && t.slice(1).every((v, i) => v * at(t, 0) === at(t, i) * at(t, 1)) ? [(at(t, -1) * at(t, 1)) / at(t, 0)] : [];
/** Each gap is the gap before × p/q; the same thing as "multiply or divide, then add". */
const gapRatio = (t: Row): number[] => (t.length >= 4 ? ratio(gaps(t)).map((g) => at(t, -1) + g) : []);

/** A number made from the two before it: p × first + q × second + c. */
const fromTwo = (t: Row): number[] => {
  if (t.length < 5) return [];
  const out: number[] = [];
  for (const p of range(-3, 3)) for (const q of range(-3, 3)) {
    const rest = t.slice(2).map((v, i) => v - p * at(t, i) - q * at(t, i + 1));
    if ((p !== 0 || q !== 0) && equal(rest)) out.push(p * at(t, -2) + q * at(t, -1) + at(rest, 0));
  }
  const products = t.slice(2).map((v, i) => v - at(t, i) * at(t, i + 1));
  if (equal(products)) out.push(at(t, -1) * at(t, -2) + at(products, 0));
  return out;
};
/** The sum of the three before it, or of everything before it, plus c. */
const fromMany = (t: Row): number[] => {
  const out: number[] = [];
  const sum = (list: Row): number => list.reduce((a, b) => a + b, 0);
  const three = t.slice(3).map((v, i) => v - sum(t.slice(i, i + 3)));
  if (three.length >= 3 && equal(three)) out.push(sum(t.slice(-3)) + at(three, 0));
  const all = t.slice(2).map((v, i) => v - sum(t.slice(0, i + 2)));
  if (all.length >= 3 && equal(all)) out.push(sum(t) + at(all, 0));
  return out;
};
/** The multiplier changes evenly from gap to gap, and the number added may change evenly too. */
const movingMultiplier = (t: Row): number[] => {
  if (t.length < 4) return [];
  const out: number[] = [], last = t.length - 1;
  for (const s of range(-2, 2)) for (const k of range(1, 12)) {
    if (k + s * last <= 0) continue;
    const added = t.slice(1).map((v, i) => v - (k + s * i) * at(t, i));
    const small = Math.abs(at(added, 0)) <= 20;
    if (small && equal(added)) out.push((k + s * last) * at(t, -1) + at(added, 0));
    if (small && t.length >= 5 && equal(gaps(added)) && Math.abs(at(added, 1) - at(added, 0)) <= 10) out.push((k + s * last) * at(t, -1) + 2 * at(added, -1) - at(added, -2));
    if (t.slice(1).every((v, i) => v * (k + s * i) === at(t, i))) out.push(at(t, -1) / (k + s * last));
  }
  return out;
};
/** Two or three operations taking turns, each one plus, minus, times or divide. */
const turns = (t: Row): number[] => {
  const out: number[] = [];
  for (const period of [2, 3]) {
    if (t.length < 2 * period + 1) continue;
    const pairs = range(0, period - 1).map((turn) => t.slice(1).map((v, i): [number, number] => [at(t, i), v]).filter((_, i) => i % period === turn));
    const added = (p: [number, number][]): boolean => equal(p.map(([x, y]) => y - x));
    const times = (p: [number, number][]): boolean => p.every(([x, y]) => x !== 0 && y * (p[0]?.[0] ?? 0) === x * (p[0]?.[1] ?? 0));
    if (!pairs.every((p) => added(p) || times(p))) continue;
    const next = pairs[(t.length - 1) % period] ?? [], [x, y] = next[0] ?? [1, 1];
    if (added(next)) out.push(at(t, -1) + y - x);
    if (times(next)) out.push((at(t, -1) * y) / x);
  }
  return out;
};
/** Squares or cubes of evenly spaced numbers, plus c. `short` accepts two pure squares, which only a group of columns may use. */
const powers = (t: Row, short = false): number[] => {
  if (t.length < (short ? 2 : 3)) return [];
  const out: number[] = [];
  for (const p of [2, 3]) for (const c of short ? [0] : range(-6, 10)) {
    const roots = t.map((v) => Math.round(Math.max(0, v - c) ** (1 / p)));
    const step = at(roots, 1) - at(roots, 0);
    if (step === 0 || Math.abs(step) > 4 || !roots.every((r, i) => r ** p + c === at(t, i)) || !equal(gaps(roots))) continue;
    if (at(roots, -1) + step >= 0) out.push((at(roots, -1) + step) ** p + c);
  }
  return out;
};
const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97, 101];
/** Primes in order, each number squared then shifted, or a number plus its own digits. */
const curiosities = (t: Row): number[] => {
  if (t.length < 4) return [];
  const out: number[] = [];
  for (const c of range(-2, 2)) {
    const from = PRIMES.indexOf(at(t, 0) - c), next = PRIMES[from + t.length];
    if (from >= 0 && next !== undefined && t.every((v, i) => PRIMES[from + i] === v - c)) out.push(next + c);
  }
  const squared = t.slice(1).map((v, i) => v - at(t, i) ** 2);
  if (equal(squared)) out.push(at(t, -1) ** 2 + at(squared, 0));
  const digits = (v: number): number => { let sum = 0; for (let n = Math.abs(v); n > 0; n = Math.floor(n / 10)) sum += n % 10; return sum; };
  const own = t.slice(1).map((v, i) => v - at(t, i) - digits(at(t, i)));
  if (equal(own)) out.push(at(t, -1) + digits(at(t, -1)) + at(own, 0));
  return out;
};
const single = (t: Row): number[] => [layers, ratio, gapRatio, fromTwo, fromMany, movingMultiplier, turns, powers, curiosities].flatMap((rule) => rule(t));

const strand = (t: Row, period: number, place: number): number[] => t.filter((_, i) => i % period === place);
/** One row read alone, its gaps read as a row of their own, and the gaps split in two. */
const oneRow = (t: Row): number[] => {
  const g = gaps(t), out = single(t);
  if (g.length >= 4) out.push(...single(g).map((v) => at(t, -1) + v));
  if (g.length >= 6) out.push(...single(strand(g, 2, g.length % 2)).map((v) => at(t, -1) + v));
  return out;
};
/** Two or three rows woven together. Whether the other rows make sense is ignored: that can only refuse more. */
const woven = (t: Row): number[] => [2, 3].flatMap((period) => {
  const own = strand(t, period, t.length % period);
  if (own.length >= 3) return single(own);
  const others = range(0, period - 1).filter((p) => p !== t.length % period).map((p) => strand(t, period, p));
  return period === 3 && others.every((o) => single(o).length > 0) ? powers(own, true) : [];
});
/** A number made from the one or two printed just before it, at every second or third place. */
const fromNeighbours = (t: Row): number[] => {
  const out: number[] = [], n = t.length;
  for (const period of [2, 3]) {
    const before = (need: number): number[] => range(need, n - 1).filter((i) => i % period === n % period);
    const two = before(2), one = before(1);
    if (two.length >= 3) {
      for (const p of range(-3, 5)) for (const q of range(-3, 5)) {
        const rest = two.map((i) => at(t, i) - p * at(t, i - 2) - q * at(t, i - 1));
        if (equal(rest)) out.push(p * at(t, -2) + q * at(t, -1) + at(rest, 0));
      }
      const rest = two.map((i) => at(t, i) - at(t, i - 2) * at(t, i - 1));
      if (equal(rest)) out.push(at(t, -1) * at(t, -2) + at(rest, 0));
    }
    if (one.length < 3) continue;
    const squares = one.map((i) => at(t, i) - at(t, i - 1) ** 2);
    if (equal(squares)) out.push(at(t, -1) ** 2 + at(squares, 0));
    if (one.every((i) => at(t, i) ** 2 === at(t, i - 1))) out.push(Math.sqrt(at(t, -1)));
    for (const s of range(-2, 2)) for (const k of range(1, 12))
      if (one.every((i, j) => at(t, i) === (k + s * j) * at(t, i - 1))) out.push((k + s * one.length) * at(t, -1));
  }
  return out;
};
/** Every second number is the one after it × 2, 3, 4: find the one after the blank first. */
const fromFollowing = (t: Row): number[] => {
  const n = t.length, places = range(0, n - 2).filter((i) => i % 2 === n % 2);
  if (places.length < 3) return [];
  return single(strand(t, 2, (n + 1) % 2)).flatMap((after) => range(-2, 2).flatMap((s) => range(1, 12).flatMap((k) => {
    const rest = places.map((i, j) => at(t, i) - (k + s * j) * at(t, i + 1));
    return equal(rest) && (s === 0 || rest[0] === 0) ? [(k + s * places.length) * after + at(rest, 0)] : [];
  })));
};

/** Every number that some simple reading of the row puts next. */
export const nextValues = (t: Row): Set<number> =>
  new Set([...plausibleNext(t), ...oneRow(t), ...woven(t), ...fromNeighbours(t), ...fromFollowing(t)]);

export interface Fraction { top: number; bottom: number }
export const sameValue = (a: Fraction, b: Fraction): boolean => a.top * b.bottom === b.top * a.bottom;

/** Every top and every bottom that some simple reading of a row of fractions puts next, and every next value of the row as numbers. */
export function nextFractions(row: readonly Fraction[]): { tops: Set<number>; bottoms: Set<number>; values: Fraction[] } {
  const t = row.map((f) => f.top), b = row.map((f) => f.bottom);
  const linked = (made: Row): number[] => range(-3, 5).flatMap((p) => range(-3, 5).flatMap((q) => {
    const rest = made.slice(1).map((v, i) => v - p * at(t, i) - q * at(b, i));
    return rest.length >= 3 && equal(rest) ? [p * at(t, -1) + q * at(b, -1) + at(rest, 0)] : [];
  }));
  /** `made` comes from `from` inside the same fraction, possibly with the last `made` added. */
  const inside = (made: Row, from: Row, next: Iterable<number>): number[] => [...next].flatMap((x) => [
    ...range(1, 5).flatMap((k) => [0, 1].flatMap((keep) => {
      const rest = made.slice(keep).map((v, i) => v - k * at(from, i + keep) - keep * at(made, i));
      return rest.length >= 3 && equal(rest) ? [k * x + keep * at(made, -1) + at(rest, 0)] : [];
    })),
    ...(equal(made.map((v, i) => v - at(from, i) ** 2)) ? [x ** 2 + at(made, 0) - at(from, 0) ** 2] : []),
  ]);
  const tops = new Set([...oneRow(t), ...linked(t)]), bottoms = new Set([...oneRow(b), ...linked(b)]);
  for (const v of inside(b, t, [...tops])) bottoms.add(v);
  for (const v of inside(t, b, [...bottoms])) tops.add(v);
  const values: Fraction[] = [];
  const minus = (x: Fraction, y: Fraction): Fraction => ({ top: x.top * y.bottom - y.top * x.bottom, bottom: x.bottom * y.bottom });
  const over = (x: Fraction, y: Fraction): Fraction => ({ top: x.top * y.bottom, bottom: x.bottom * y.top });
  const pairs = row.slice(1).map((f, i): [Fraction, Fraction] => [f, row[i] as Fraction]), last = row.at(-1) as Fraction;
  for (const move of [minus, over]) {
    const steps = pairs.map(([x, y]) => move(x, y)), first = steps[0] as Fraction;
    if (steps.length < 2 || !steps.every((s) => sameValue(s, first))) continue;
    values.push(move === minus
      ? { top: last.top * first.bottom + first.top * last.bottom, bottom: last.bottom * first.bottom }
      : { top: last.top * first.top, bottom: last.bottom * first.bottom });
  }
  return { tops, bottoms, values };
}
