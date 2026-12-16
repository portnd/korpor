import { describe, expect, it } from 'vitest';
import { generateSet, rebuild } from '../src/engine/generate.ts';
import type { Item } from '../src/engine/item.ts';
import { nextFractions, nextValues } from '../src/engine/generators/series-rules.ts';
import { pickSlips, say, seriesMoreTemplates } from '../src/engine/generators/series-more.ts';
import { createRng } from '../src/engine/rng.ts';
import { equations, evaluate, valueOf } from './printed.ts';

const seeds = Array.from({ length: 150 }, (_, i) => i * 7919 + 3);
const made = new Map(seriesMoreTemplates.map((t) => [t.id, t.levels.flatMap((level) => seeds.map((seed) => generateSet(t.id, level, seed)[0] as Item))]));
const all = [...made.values()].flat();
const key = (q: Item): string => q.choices[q.answer] ?? '';
const printedRow = (q: Item): string[] => (q.stem.split('\n')[1] ?? '').replace('…', '').trim().split(/\s{2,}/);

const last = (t: number[], back = 1): number => t[t.length - back] ?? NaN;
/** Through the last three points runs one curve of second degree; it must pass through every earlier point as well. */
const byCurve = (t: number[]): number => {
  const next = (a: number, b: number, c: number): number => 3 * c - 3 * b + a;
  t.slice(3).forEach((v, i) => { expect(v).toBe(next(t[i]!, t[i + 1]!, t[i + 2]!)); });
  return next(last(t, 3), last(t, 2), last(t));
};
/** Gaps in a fixed ratio: each number follows from the three before it without naming the ratio. */
const bySteadyRatio = (t: number[]): number => {
  const next = (a: number, b: number, c: number): number => c + (c - b) ** 2 / (b - a);
  t.slice(3).forEach((v, i) => { expect(v).toBeCloseTo(next(t[i]!, t[i + 1]!, t[i + 2]!), 9); });
  return next(last(t, 3), last(t, 2), last(t));
};
const every = (t: number[], period: number, place: number): number[] => t.filter((_, i) => i % period === place);
const byNeighbour = (t: number[]): number => {
  const own = every(t, 2, 0), other = every(t, 2, 1), next = bySteadyRatio(own);
  if (t.length % 2 === 0) return next;
  const full = [...own, next];
  for (const shift of [0, 1]) {
    const ratios = other.map((v, i) => v / full[i + shift]!);
    if (ratios.every((r, i) => Number.isInteger(r) && r === ratios[0]! + i)) return full[other.length + shift]! * (ratios[0]! + other.length);
  }
  return NaN;
};
/** Eight numbers: in both full groups the third number is the square, or the root, of the second. */
const beside = (t: number[]): number => {
  const [, b1 = 0, c1 = 0, , b2 = 0, c2 = 0, , b3 = 0] = t;
  if (c1 === b1 ** 2 && c2 === b2 ** 2) return b3 ** 2;
  return c1 ** 2 === b1 && c2 ** 2 === b2 ? Math.sqrt(b3) : NaN;
};
const solvers: Record<string, (t: number[]) => number> = {
  'series.fall-faster': byCurve, 'series.fall-slower': byCurve, 'series.rise-slower': byCurve, 'series.below-zero': byCurve,
  'series.shrink-fall': bySteadyRatio, 'series.shrink-rise': bySteadyRatio, 'series.divide': bySteadyRatio, 'series.divide-add': bySteadyRatio,
  'series.arithmetic': byCurve, 'series.geometric': bySteadyRatio,
  // Divide each pair; the whole-number part climbs by one, and what is left over never changes.
  'series.rising-multiplier': (t) => {
    const fits = [1, 2].flatMap((k) => { const c = t[1]! - k * t[0]!; return t.slice(1).every((v, i) => v === (k + i) * t[i]! + c) ? [(k + t.length - 1) * last(t) + c] : []; });
    return fits.length === 1 ? fits[0]! : NaN;
  },
  'series.squares': byCurve, 'series.squares-shift': byCurve, 'series.squares-step': byCurve,
  'series.sum-three': (t) => { t.slice(3).forEach((v, i) => { expect(v).toBe(t[i]! + t[i + 1]! + t[i + 2]!); }); return last(t) + last(t, 2) + last(t, 3); },
  'series.groups-row': (t) => (t.length === 8 ? beside(t) : byCurve(every(t, 3, t.length % 3))), 'series.groups-column': (t) => byCurve(every(t, 3, t.length % 3)),
  'series.neighbour': byNeighbour,
};
/** The next top or bottom as p × top + q × bottom + c, with p, q and c solved from the first three pairs. */
const byPair = (part: number[], tops: number[], bottoms: number[]): number => {
  const rows = [0, 1, 2].map((i) => [tops[i]!, bottoms[i]!, 1, part[i + 1]!]);
  const det = (c: number[]): number => { const m = rows.map((r) => c.map((j) => r[j]!)) as [number[], number[], number[]]; const [x, y, z] = m; return x[0]! * (y[1]! * z[2]! - y[2]! * z[1]!) - x[1]! * (y[0]! * z[2]! - y[2]! * z[0]!) + x[2]! * (y[0]! * z[1]! - y[1]! * z[0]!); };
  const d = det([0, 1, 2]);
  if (d === 0) return NaN;
  const [p, q, c] = [det([3, 1, 2]) / d, det([0, 3, 2]) / d, det([0, 1, 3]) / d], next = (i: number): number => p * tops[i]! + q * bottoms[i]! + c;
  for (let i = 3; i < part.length - 1; i++) expect(part[i + 1]).toBeCloseTo(next(i), 6);
  return next(part.length - 1);
};
const byItself = (t: number[]): number => {
  const gaps = t.slice(1).map((v, i) => v - t[i]!), turns = gaps.slice(1).map((v, i) => v - gaps[i]!);
  if (turns.every((v) => v === turns[0])) return last(t) + last(gaps) + turns[0]!;
  const k = t[1]! / t[0]!;
  return t.slice(1).every((v, i) => v === k * t[i]!) ? last(t) * k : NaN;
};

describe('new series templates', () => {
  it('agree with a second solution worked out from the printed row', () => {
    for (const q of all) {
      const row = printedRow(q);
      if (q.pattern.startsWith('series.fraction')) {
        const tops = row.map((f) => Number(f.split('/')[0])), bottoms = row.map((f) => Number(f.split('/')[1]));
        const solve = (part: number[]): number => { const alone = byItself(part); return Number.isNaN(alone) || q.pattern === 'series.fraction-linked' ? byPair(part, tops, bottoms) : alone; };
        const [top, bottom] = key(q).split('/').map(Number);
        // When the pair equations do not settle it, the row itself must.
        const [a, b] = [solve(tops), solve(bottoms)].map((v, i) => (Number.isNaN(v) ? byItself([tops, bottoms][i]!) : v));
        expect(a, q.stem).toBeCloseTo(top!, 4);
        expect(b, q.stem).toBeCloseTo(bottom!, 4);
      } else expect(solvers[q.pattern]?.(row.map(valueOf)), q.stem).toBeCloseTo(valueOf(key(q)), 6);
    }
  });
  it('have four choices that differ in value, a reason for each, and the key in the last step', () => {
    for (const q of all) {
      expect(new Set(q.choices.map(valueOf)).size, q.stem).toBe(4);
      expect(q.why).toHaveLength(4);
      for (const w of q.why ?? []) expect(w.length).toBeGreaterThan(5);
      expect(q.steps.at(-1)).toContain(key(q));
      expect(q.steps.length).toBeGreaterThanOrEqual(2);
      expect(q.steps.length).toBeLessThanOrEqual(5);
      if (!q.pattern.endsWith('below-zero')) expect(Math.min(...q.choices.map(valueOf))).toBeGreaterThan(0);
      expect(JSON.stringify(q)).not.toMatch(/undefined|NaN|Infinity|\d-\d| -/);
    }
  });
  it('print only sums that are true', () => {
    let read = 0, printed = 0;
    for (const q of all) for (const line of [...q.steps, ...(q.why ?? [])]) {
      printed += line.split('=').length - 1;
      for (const e of equations(line)) for (const v of e.values.slice(1)) { read++; expect(v, `${e.text} in ${line}`).toBeCloseTo(e.values[0]!, 9); }
    }
    expect(read).toBe(printed);
    expect(read).toBeGreaterThan(3000);
  });
  it('ask in every promised way, on the promised level', () => {
    const promised: Record<string, [number, string[]]> = {
      'series-even': [1, ['arithmetic']], 'series-times': [1, ['geometric']], 'series-climb': [4, ['rising-multiplier']],
      'series-fall': [2, ['fall-faster', 'fall-slower', 'rise-slower', 'below-zero']], 'series-divide': [2, ['divide', 'divide-add']], 'series-shrink': [3, ['shrink-fall', 'shrink-rise']],
      'series-squares': [3, ['squares', 'squares-shift', 'squares-step']], 'series-sum3': [4, ['sum-three']], 'series-fraction': [4, ['fraction-separate', 'fraction-linked']],
      'series-groups': [5, ['groups-row', 'groups-column', 'neighbour']],
    };
    expect([...made.keys()].sort()).toEqual(Object.keys(promised).sort());
    for (const [id, [level, patterns]] of Object.entries(promised)) {
      expect(new Set(made.get(id)?.map((q) => q.pattern))).toEqual(new Set(patterns.map((p) => `series.${p}`)));
      expect([...(seriesMoreTemplates.find((t) => t.id === id)?.patterns ?? [])].sort()).toEqual(patterns.map((p) => `series.${p}`).sort());
      expect(made.get(id)?.every((q) => q.level === level)).toBe(true);
    }
  });
  it('rarely repeat, and rebuild the same question from the same seed', () => {
    for (const [id, items] of made) {
      expect(new Set(items.map((q) => q.stem)).size, id).toBeGreaterThanOrEqual(100);
      for (const q of items.slice(0, 20)) expect(rebuild(q.ref)).toEqual(q);
    }
  });
  it('leave the place of the blank open in long rows', () => {
    const places = [0, 0, 0];
    for (const q of made.get('series-groups') ?? []) if (q.pattern.startsWith('series.groups')) places[printedRow(q).length % 3]!++;
    for (const p of places) expect(p).toBeGreaterThan(15);
  });
  it('give nothing away in a fraction: every top and bottom of the key stands in one other choice', () => {
    for (const q of made.get('series-fraction') ?? []) for (const part of [0, 1]) expect(q.choices.filter((c) => c.split('/')[part] === key(q).split('/')[part])).toHaveLength(2);
  });
});

describe('reading a row in every simple way', () => {
  it.each<[string, number[], number]>([
    ['the same gap', [11, 17, 23, 29], 35], ['a changing gap', [90, 87, 82, 75, 66], 55], ['gaps divided', [800, 300, 200, 180], 176], ['divided', [405, 135, 45, 15], 5],
    ['the two before', [2, 5, 7, 12, 19, 31], 50], ['the three before', [1, 2, 4, 7, 13, 24, 44], 81], ['squares', [10, 17, 26, 37], 50], ['cubes', [2, 9, 28, 65, 126], 217],
    ['two rows', [3, 50, 6, 45, 9, 40, 12], 35], ['a number, a square, its root', [21, 4, 2, 24, 16, 4, 27, 36, 6, 30], 64],
    ['two squares seen in the third column', [5, 6, 9, 8, 9, 25, 11, 12], 49], ['made from the next number', [5, 22, 11, 69, 23, 188, 47], 475], ['primes', [5, 7, 11, 13, 17], 19],
  ])('%s', (_, row, next) => { expect([...nextValues(row)]).toEqual([next]); });
  it('sees when two readings give two answers', () => {
    // Doubling gives 32; adding the digits of each number gives 16 + 1 + 6 = 23.
    expect(nextValues([1, 2, 4, 8, 16])).toEqual(new Set([32, 23]));
    // Primes give 17, and another reading gives 23, so the row would be refused.
    expect(nextValues([3, 5, 7, 11, 13]).size).toBe(2);
    expect(nextValues([2, 3, 5, 8])).toContain(12);
    expect(nextValues([4, 1, 7, 5]).size).toBe(0);
  });
  it('reads fractions as tops, bottoms and links', () => {
    const f = (rows: [number, number][]): { top: number; bottom: number }[] => rows.map(([top, bottom]) => ({ top, bottom }));
    expect(nextFractions(f([[1, 3], [2, 9], [3, 27], [4, 81]]))).toMatchObject({ tops: new Set([5]), bottoms: new Set([243]) });
    expect(nextFractions(f([[2, 3], [6, 4], [11, 12], [24, 22], [47, 48]]))).toMatchObject({ tops: new Set([96]), bottoms: new Set([94]) });
    expect(nextFractions(f([[1, 2], [2, 4], [3, 6]])).values.length).toBeGreaterThan(0);
  });
});

describe('helpers', () => {
  it('pickSlips keeps three different wrong numbers and their reasons', () => {
    const slips = [4, 5, 5, 7, 9, -2].map((value, i) => ({ value, why: String(i) }));
    for (let s = 0; s < 30; s++) {
      const got = pickSlips(createRng(s), 7, slips);
      expect(new Set(got?.map((x) => x.value))).toEqual(new Set([4, 5, 9]));
      expect(got?.find((x) => x.value === 5)?.why).toBe('1');
    }
    expect(pickSlips(createRng(1), 7, slips.slice(0, 4))).toBeNull();
  });
  it('say prints commas and a real minus sign', () => { expect([say(1250), say(-3), say(0)]).toEqual(['1,250', '−3', '0']); });
  it('the reader of printed sums follows brackets, powers and signs', () => {
    expect(evaluate('3a + b²', { a: 2, b: 4 })).toBe(22);
    expect(evaluate('2 × (9 − 4) − 12 ÷ 4')).toBe(7);
    expect(equations('จาก 1,250 ÷ 5 = 250, −30 − 21 = −51 และ 5 ◇ 2 = 5 × 2 + 1 = 11').map((e) => e.values)).toEqual([[250, 250], [-51, -51], [11, 11]]);
  });
});
