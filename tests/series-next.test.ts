import { describe, expect, it } from 'vitest';
import { generateSet, questionKey, rebuild, TEMPLATES, allTemplatesFor } from '../src/engine/generate.ts';
import type { Item, Template } from '../src/engine/item.ts';
import { nextValues } from '../src/engine/generators/series-rules.ts';
import { digitsApart, loseCarry, seriesMoreTemplates, tens } from '../src/engine/generators/series-more.ts';
import { seriesNextTemplates } from '../src/engine/generators/series-next.ts';
import { equations, evaluate, valueOf } from './printed.ts';

const seeds = Array.from({ length: 150 }, (_, i) => i * 7919 + 3);
const draw = (t: Template, level: Item['level'], seed: number): Item => generateSet(t.id, level, seed)[0] as Item;
const made = new Map(seriesNextTemplates.flatMap((t) => t.levels.map((level): [string, Item[]] => [`${t.id} ${level}`, seeds.map((seed) => draw(t, level, seed))])));
const all = [...made.values()].flat();
const key = (q: Item): string => q.choices[q.answer] ?? '';
const printedRow = (q: Item): number[] => (q.stem.split('\n')[1] ?? '').replace('…', '').trim().split(/\s{2,}/).map(valueOf);
const wrongWhys = (q: Item): string[] => (q.why ?? []).filter((_, i) => i !== q.answer);

const last = (t: number[], back = 1): number => t[t.length - back] ?? NaN;
/** The one curve of the given degree through the last points; every earlier point must lie on it. */
const byCurve = (degree: 1 | 2 | 3) => (t: number[]): number => {
  const weights = { 1: [-1, 2], 2: [1, -3, 3], 3: [-1, 4, -6, 4] }[degree], next = (from: number): number => weights.reduce((sum, w, i) => sum + w * t[from + i]!, 0);
  for (let i = 0; i + weights.length < t.length; i++) expect(t[i + weights.length]).toBe(next(i));
  return next(t.length - weights.length);
};
/** Gaps in a fixed ratio: each number follows from the three before it without naming the ratio or the constant. */
const bySteadyRatio = (t: number[]): number => {
  const next = (a: number, b: number, c: number): number => c + (c - b) ** 2 / (b - a);
  t.slice(3).forEach((v, i) => { expect(v).toBeCloseTo(next(t[i]!, t[i + 1]!, t[i + 2]!), 9); });
  return next(last(t, 3), last(t, 2), last(t));
};
/** The step due now is the one done two steps ago, and four steps ago: the same difference, or else the same ratio. */
const byTurns = (t: number[]): number => {
  const same: [number, number][] = [];
  for (let i = t.length - 2; i >= 1; i -= 2) same.push([t[i - 1]!, t[i]!]);
  expect(same.length).toBeGreaterThan(1);
  const [x, y] = same[0]!;
  if (same.every(([a, b]) => b - a === y - x)) return last(t) + y - x;
  expect(same.every(([a, b]) => b * x === a * y)).toBe(true);
  return (last(t) * y) / x;
};
const byTwoBefore = (t: number[]): number => {
  const c = t[2]! - t[1]! - t[0]!;
  t.slice(2).forEach((v, i) => { expect(v).toBe(t[i]! + t[i + 1]! + c); });
  return last(t) + last(t, 2) + c;
};
const byClimb = (t: number[]): number => {
  const fits = [1, 2].flatMap((k) => { const c = t[1]! - k * t[0]!; return t.slice(1).every((v, i) => v === (k + i) * t[i]! + c) ? [(k + t.length - 1) * last(t) + c] : []; });
  return fits.length === 1 ? fits[0]! : NaN;
};
/** Only the numbers two, four and six places before the blank. */
const byStrand = (t: number[]): number => {
  const own = t.filter((_, i) => i % 2 === t.length % 2), d = own[1]! - own[0]!;
  if (own.slice(1).every((v, i) => v - own[i]! === d)) return last(own) + d;
  expect(own.slice(1).every((v, i) => v * own[0]! === own[i]! * own[1]!)).toBe(true);
  return (last(own) * own[1]!) / own[0]!;
};
const solvers: Record<string, (t: number[]) => number> = {
  'series.arithmetic': byCurve(1), 'series.geometric': bySteadyRatio, 'series.second-order': byCurve(2), 'series.difference-geometric': bySteadyRatio, 'series.cubes': byCurve(3), 'series.third-order': byCurve(3),
  'series.multiply-add': bySteadyRatio, 'series.alternating': byTurns, 'series.rising-multiplier': byClimb, 'series.additive': byTwoBefore, 'series.interleaved': byStrand, 'series.interleaved-mixed': byStrand,
};

describe('the series templates that replace the first one', () => {
  it('agree with a second solution worked out from the printed row', () => {
    for (const q of all) expect(solvers[q.pattern]?.(printedRow(q)), q.stem).toBeCloseTo(valueOf(key(q)), 6);
  });
  it('leave no other next number to any simple rule', () => {
    for (const q of all) expect([...nextValues(printedRow(q))], q.stem).toEqual([valueOf(key(q))]);
  });
  it('have four choices that differ in value, above 0, and the key in the last step', () => {
    for (const q of all) {
      const values = q.choices.map(valueOf);
      expect(new Set(values).size, q.stem).toBe(4);
      expect(Math.min(...values), q.stem).toBeGreaterThan(0);
      expect(q.steps.at(-1)).toContain(key(q));
      expect(q.steps.length).toBeGreaterThanOrEqual(2);
      expect(q.steps.length).toBeLessThanOrEqual(5);
      expect(JSON.stringify(q)).not.toMatch(/undefined|NaN|Infinity|\d-\d| -|−−|\d[ก-๙]|[ก-๙]\d/);
    }
  });
  it('explain every wrong choice with numbers of the question', () => {
    for (const q of all) {
      expect(q.why).toHaveLength(4);
      expect(new Set(wrongWhys(q)).size).toBe(3);
      for (const w of wrongWhys(q)) expect(w, q.stem).toMatch(/\d.*\d/);
    }
  });
  it('print only sums that are true', () => {
    let read = 0, printed = 0;
    for (const q of all) for (const line of [...q.steps, ...(q.why ?? [])]) {
      printed += line.split('=').length - 1;
      for (const e of equations(line)) for (const v of e.values.slice(1)) { read++; expect(v, `${e.text} in ${line}`).toBeCloseTo(e.values[0]!, 9); }
    }
    expect(read).toBe(printed);
    expect(read).toBeGreaterThan(5000);
  });
  it('ask in every promised way, on the promised level, and take the place of the old template', () => {
    const promised: Record<string, string[]> = {
      'series-plain 1': ['arithmetic', 'geometric'], 'series-gaps 2': ['second-order'], 'series-gaps 3': ['difference-geometric'], 'series-gaps 4': ['cubes'], 'series-gaps 5': ['third-order'],
      'series-steps 2': ['multiply-add'], 'series-steps 3': ['alternating'], 'series-steps 4': ['rising-multiplier'], 'series-pairs 3': ['additive'], 'series-woven 2': ['interleaved'], 'series-woven 5': ['interleaved-mixed'],
    };
    expect([...made.keys()].sort()).toEqual(Object.keys(promised).sort());
    for (const [name, patterns] of Object.entries(promised)) expect(new Set(made.get(name)?.map((q) => q.pattern)), name).toEqual(new Set(patterns.map((p) => `series.${p}`)));
    for (const t of seriesNextTemplates) expect([...(t.patterns ?? [])].sort()).toEqual([...new Set([...made].filter(([name]) => name.startsWith(`${t.id} `)).flatMap(([, q]) => q.map((i) => i.pattern)))].sort());
    expect(allTemplatesFor('series').map((t) => t.id)).toEqual(expect.arrayContaining(seriesNextTemplates.map((t) => t.id)));
    expect(TEMPLATES.find((t) => t.id === 'series')?.retired).toBe(true);
    expect(rebuild('gen:series:3:42')?.pattern).toMatch(/^series\./);
  });
  it('rarely repeat, and rebuild the same question from the same seed', () => {
    for (const [name, items] of made) {
      expect(new Set(items.map((q) => q.stem)).size, name).toBeGreaterThanOrEqual(100);
      for (const q of items.slice(0, 20)) expect(rebuild(q.ref)).toEqual(q);
    }
  });
  it('ask for a plus turn about as often as for a times turn', () => {
    const items = made.get('series-steps 3') ?? [], plus = items.filter((q) => { const t = printedRow(q); return valueOf(key(q)) - last(t) === last(t, 2) - last(t, 3) && last(t, 2) - last(t, 3) === last(t, 4) - last(t, 5); }).length;
    expect(plus / items.length).toBeGreaterThan(0.35);
    expect(plus / items.length).toBeLessThan(0.65);
  });
  it('leave the blank in either of two woven rows', () => {
    for (const name of ['series-woven 2', 'series-woven 5']) {
      const first = (made.get(name) ?? []).filter((q) => printedRow(q).length % 2 === 0).length / seeds.length;
      expect(first, name).toBeGreaterThan(0.35);
      expect(first, name).toBeLessThan(0.65);
    }
    // In the mixed rows each kind of rule is asked for.
    const grows = (made.get('series-woven 5') ?? []).filter((q) => { const t = printedRow(q); return valueOf(key(q)) * last(t, 4) === last(t, 2) ** 2; }).length / seeds.length;
    expect(grows).toBeGreaterThan(0.35);
    expect(grows).toBeLessThan(0.65);
  });
  it('name the layers and the way back up', () => {
    for (const q of made.get('series-gaps 2') ?? []) { expect(q.steps[1]).toMatch(/^ผลต่างชั้นที่ 2: (\+\d+), \1, \1 เท่ากันแล้ว$/); expect(q.steps[2]).toMatch(/^\d+ \+ \d+ = (\d+) จึงได้ [\d,]+ \+ \1 = [\d,]+$/); }
    for (const q of made.get('series-gaps 5') ?? []) expect(q.steps[3]).toMatch(/^ชั้นที่ 2 ได้ \d+ \+ \d+ = (\d+) ชั้นที่ 1 ได้ \d+ \+ \1 = (\d+) ตัวถัดไปคือ [\d,]+ \+ \2 = [\d,]+$/);
  });
});

describe('every series template in use', () => {
  const inUse = [...seriesNextTemplates, ...seriesMoreTemplates], DRAWS = 600;
  const drawn = new Map<string, Item[]>();
  for (const t of inUse) for (const level of t.levels) for (const pattern of t.patterns ?? []) drawn.set(`${t.id} ${level} ${pattern}`, []);
  for (const t of inUse) for (const level of t.levels) {
    const lists = [...drawn].filter(([name]) => name.startsWith(`${t.id} ${level} `)).map(([name, list]): [string, Item[]] => [name.split(' ')[2] ?? '', list]);
    for (let s = 1; s < 12_000 && lists.some(([, list]) => list.length < DRAWS); s++) {
      const q = draw(t, level, s * 101 + 7), list = lists.find(([p]) => p === q.pattern)?.[1];
      if (list !== undefined && list.length < DRAWS) list.push(q);
    }
  }
  const names = [...drawn.keys()].filter((name) => (drawn.get(name) ?? []).length > 0);
  it('never keeps the key at one place among the sorted choices', () => {
    for (const name of names) {
      const items = drawn.get(name) ?? [], at = [0, 0, 0, 0];
      expect(items, name).toHaveLength(DRAWS);
      for (const q of items) { const values = q.choices.map(valueOf), k = values[q.answer]!; at[values.filter((v) => v < k).length]!++; }
      for (const n of at) expect(n / DRAWS, `${name} ${at.join('/')}`).toBeLessThanOrEqual(0.55);
    }
  });
  it('has many different questions of every kind', () => {
    // Consecutive squares with nothing added, up to 20², printed 4 to 6 long in both directions: there are no more than 90 such rows.
    const few: Record<string, number> = { 'series-squares 3 series.squares': 75 };
    for (const name of names) expect(new Set((drawn.get(name) ?? []).map(questionKey)).size, name).toBeGreaterThanOrEqual(few[name] ?? 150);
  });
  it('shows the rising multiplier, and the fixed one, in the last pair', () => {
    for (const [name, items] of drawn) if (/rising-multiplier|multiply-add/.test(name)) for (const q of items) {
      const t = printedRow(q), ratio = last(t) / last(t, 2), first = [1, 2].find((k) => t.slice(1).every((v, i) => v - (k + i) * t[i]! === t[1]! - k * t[0]!)) ?? NaN, by = name.includes('rising') ? first + t.length - 2 : (last(t) - last(t, 2)) / (last(t, 2) - last(t, 3));
      expect(Math.abs(ratio - by), q.stem).toBeLessThan(0.5);
    }
  });
  it('never offers what three numbers of a multiplied strand would give if their gaps grew evenly', () => {
    for (let seed = 1; seed <= 1500; seed++) {
      const q = generateSet('series-woven', 5, seed)[0] as Item, t = printedRow(q), [a = 0, b = 0, c = 0] = t.filter((_, i) => i % 2 === t.length % 2).slice(-3), evenly = 3 * c - 3 * b + a;
      expect(q.choices.filter((x, i) => i !== q.answer && valueOf(x) === evenly), q.stem).toEqual([]);
    }
  });
  it('offers no gap of 0 and no gap that turns round in a row of changing gaps', () => {
    for (const [name, items] of drawn) if (/fall-|rise-slower/.test(name)) for (const q of items) {
      const t = printedRow(q), down = last(t) < last(t, 2);
      for (const [i, c] of q.choices.entries()) { expect(valueOf(c), q.stem).not.toBe(last(t)); if (valueOf(c) > last(t) === down) expect(q.why?.[i], q.stem).toContain('แต่เอาไป'); }
    }
  });
});

describe('helpers', () => {
  it('tens names the carry or the borrowing that went wrong', () => {
    expect(tens(54, 17).map((s) => s.value)).toEqual([61]);
    expect(tens(53, 14).map((s) => s.value)).toEqual([77]);
    expect(tens(52, -17).map((s) => s.value)).toEqual([45]);
    expect(tens(58, -13).map((s) => s.value)).toEqual([35]);
    // A small step that loses its carry would go the wrong way, which nobody believes.
    expect([tens(58, 5), tens(52, -7)]).toEqual([[], []]);
  });
  it('digitsApart and loseCarry make the two classic slips of written sums', () => {
    expect([digitsApart(65, 48), digitsApart(103, 96), digitsApart(40, 7)]).toEqual([23, 193, 47]);
    expect([loseCarry(84, 3), loseCarry(135, 3)]).toEqual([242, 395]);
  });
  it('the reader of printed sums knows cubes', () => { expect(evaluate('2³ + 3 × 2²')).toBe(20); });
});
