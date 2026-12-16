import { describe, expect, it } from 'vitest';
import { generateSet, rebuild } from '../src/engine/generate.ts';
import type { Item, Level } from '../src/engine/item.ts';
import { operatorMoreTemplates, possibleResults } from '../src/engine/generators/operator-more.ts';
import { equations, evaluate, valueOf } from './printed.ts';

const seeds = Array.from({ length: 150 }, (_, i) => i * 7919 + 3);
const sets = operatorMoreTemplates.flatMap((t) => t.levels.map((level): [string, Level, Item[]] => [t.id, level, seeds.map((seed) => generateSet(t.id, level, seed)[0] as Item)]));
const all = sets.flatMap(([, , items]) => items);
const key = (q: Item): number => valueOf(q.choices[q.answer] ?? '');
const SIGN = /[∗⊕◇△☆]/;
type Work = (a: number, b: number) => number;

/** The rule, from the formula or from the words of the question. */
function printedRule(line: string): Work {
  const formula = /([a-z]) [∗⊕◇△☆] ([a-z]) (?:=|มีความหมายว่า) (.+?)(?: เมื่อ .*)?$/.exec(line);
  if (formula) return (a, b) => evaluate(formula[3] ?? '', { [formula[1] ?? '']: a, [formula[2] ?? '']: b });
  const n = Number(/\d+/.exec(line)?.[0] ?? NaN);
  const words: [RegExp, Work][] = [
    [/เอาตัวหน้าคูณ \d+ แล้วบวกตัวหลัง/, (a, b) => n * a + b], [/เอาตัวหลังคูณ \d+ แล้วบวกตัวหน้า/, (a, b) => a + n * b], [/เอาตัวหน้าคูณ \d+ แล้วลบด้วยตัวหลัง/, (a, b) => n * a - b],
    [/ตัวหน้าคูณตัวหลัง แล้วบวกตัวหน้า/, (a, b) => a * (b + 1)], [/ตัวหน้าคูณตัวหลัง แล้วลบด้วยตัวหลัง/, (a, b) => (a - 1) * b], [/สองตัวคูณกัน แล้วบวก \d+/, (a, b) => a * b + n],
    [/ตัวหน้ายกกำลังสอง แล้วบวกตัวหลัง/, (a, b) => a ** 2 + b], [/ตัวหน้ายกกำลังสอง แล้วลบด้วยตัวหลัง/, (a, b) => a ** 2 - b], [/สองตัวบวกกัน แล้วคูณ \d+/, (a, b) => (a + b) * n],
    [/ตัวหน้าลบด้วยตัวหลัง แล้วคูณ \d+/, (a, b) => (a - b) * n], [/ผลคูณของสองตัว ลบด้วยผลบวกของสองตัว/, (a, b) => a * b - a - b], [/แต่ละตัวยกกำลังสอง แล้วบวกกัน/, (a, b) => a ** 2 + b ** 2],
  ];
  const hits = words.filter(([w]) => w.test(line));
  if (hits.length !== 1) throw new Error(`${String(hits.length)} rules read in ${line}`);
  return (hits[0] as [RegExp, Work])[1];
}
/** Works out "(2 ∗ 3) ∗ 4" from the inside, one sign at a time. */
function operate(text: string, f: Work): number {
  let t = text.trim();
  for (;;) {
    const step = /(\d+) [∗⊕◇△☆] (\d+)/.exec(t.replace(/\((\d+)\)/g, '$1')), flat = t.replace(/\((\d+)\)/g, '$1');
    if (step === null) return evaluate(flat);
    const inner = /\((\d+) [∗⊕◇△☆] (\d+)\)/.exec(flat) ?? step;
    t = flat.replace(inner[0], String(f(Number(inner[1]), Number(inner[2]))));
  }
}

describe('a printed rule', () => {
  it('gives the key when the printed text is worked out again', () => {
    for (const q of all.filter((x) => x.pattern.startsWith('operator.given'))) {
      const [rule = '', asked = ''] = q.stem.split('\n'), f = printedRule(rule);
      if (q.pattern === 'operator.given-unknown') {
        const eq = /(\S+) [∗⊕◇△☆] (\S+) = ([\d,]+)/.exec(asked) ?? [], result = valueOf(eq[3] ?? '');
        const fits = (v: number): boolean => f(...([eq[1], eq[2]].map((x) => (/^\d+$/.test(x ?? '') ? Number(x) : v)) as [number, number])) === result;
        expect(q.choices.map(valueOf).filter(fits), q.stem).toEqual([key(q)]);
        expect(Array.from({ length: 200 }, (_, v) => v).filter(fits)).toEqual([key(q)]);
        expect(Array.from({ length: 200 }, (_, v) => -v - 1).some(fits), q.stem).toBe(asked.includes('จำนวนบวก'));
        continue;
      }
      // "แล้ว" needs a "ถ้า" before it.
      expect(asked.startsWith('แล้ว '), q.stem).toBe(rule.startsWith('ถ้า '));
      const sums = asked.match(/\(?\(?\d+ [∗⊕◇△☆] [\d(][^ก-๙]*/g) ?? [];
      const value = q.pattern === 'operator.given-order' && sums.length === 2 ? operate(sums[0], f) - operate(sums[1] ?? '', f) : operate(sums.join(' '), f);
      expect(value, q.stem).toBe(key(q));
    }
  });
});

describe('a rule behind two examples', () => {
  /** Written apart from the generator: what a careful solver would try. */
  const tries: Work[] = [
    ...[-1, 1].flatMap((s): Work[] => [(a, b) => a * b + s * a, (a, b) => a * b + s * b, (a, b) => a * b + s * (a + b), (a, b) => a * a + s * b, (a, b) => b * b + s * a, (a, b) => a * a + s * b * b]),
    ...[1, 2, 3, 4].flatMap((p) => [1, 2, 3, 4].map((q): Work => (a, b) => p * a + q * b)),
    ...Array.from({ length: 21 }, (_, i) => i - 10).flatMap((c): Work[] => [(a, b) => Number(`${a}${b}`) + c, (a, b) => Number(`${b}${a}`) + c, (a, b) => a * b + c, (a, b) => a + b + c]),
    (a, b) => (a + b) ** 2, (a, b) => 2 * a * b, (a, b) => (a + b) * a, (a, b) => (a + b) * b,
  ];
  it('gives the key under every rule that fits both examples, and shows two examples only', () => {
    for (const q of all.filter((x) => x.pattern.startsWith('operator.two'))) {
      const pairs = [...q.stem.matchAll(/(\d+) [∗⊕◇△☆] (\d+)(?: = ([\d,]+))?/g)].map((m): [number, number, number] => [Number(m[1]), Number(m[2]), valueOf(m[3] ?? 'x')]);
      expect(pairs).toHaveLength(3);
      const asked = pairs.pop() as [number, number, number], fits = tries.filter((g) => pairs.every(([a, b, r]) => g(a, b) === r));
      expect(fits.length, q.stem).toBeGreaterThan(0);
      for (const g of fits) expect(g(asked[0], asked[1]), q.stem).toBe(key(q));
    }
  });
  it('puts the smaller number first in some questions and the larger first in others', () => {
    const smaller = all.filter((q) => q.pattern.startsWith('operator.two')).filter((q) => { const m = /(\d+) [∗⊕◇△☆] (\d+)/.exec(q.stem); return Number(m?.[1]) < Number(m?.[2]); }).length;
    expect(smaller).toBeGreaterThan(100);
    expect(smaller).toBeLessThan(250);
  });
  it('counts every simple rule that fits', () => {
    // 2 × 3 = 6 and 6 more; a × 6 and b × 4 fit as well, so this pair of numbers alone settles nothing.
    expect(possibleResults([[2, 3, 12]], 4, 5).size).toBeGreaterThan(3);
    expect([...possibleResults([[7, 12, 77], [5, 9, 40]], 6, 10)]).toContain(54);
    expect(possibleResults([[3, 4, 1000], [5, 9, 17]], 2, 2).size).toBe(0);
  });
});

describe('both new operator templates', () => {
  it('have four choices that differ in value, a reason for each, and the key in the last step', () => {
    for (const q of all) {
      expect(new Set(q.choices.map(valueOf)).size, q.stem).toBe(4);
      expect(Math.min(...q.choices.map(valueOf))).toBeGreaterThan(0);
      expect(q.why).toHaveLength(4);
      for (const w of q.why ?? []) expect(w.length).toBeGreaterThan(5);
      expect(q.steps.at(-1)).toContain(q.choices[q.answer]);
      expect(q.steps.length).toBeLessThanOrEqual(5);
      expect(q.stem).toMatch(SIGN);
      expect(JSON.stringify(q)).not.toMatch(/undefined|NaN|Infinity|\d-\d| -/);
    }
  });
  it('print only sums that are true', () => {
    let read = 0;
    for (const q of all) for (const line of [...q.steps, ...(q.why ?? [])]) for (const e of equations(line)) for (const v of e.values.slice(1)) { read++; expect(v, `${e.text} in ${line}`).toBeCloseTo(e.values[0]!, 9); }
    expect(read).toBeGreaterThan(2500);
  });
  it('ask in every promised way, on the promised level', () => {
    const promised: Record<string, string[]> = {
      'operator-given 1': ['given-once'], 'operator-given 2': ['given-nested-left', 'given-nested-right', 'given-order'], 'operator-given 3': ['given-nested-both', 'given-unknown'],
      'operator-two 2': ['two-product-one', 'two-product-sum'], 'operator-two 3': ['two-joined', 'two-squares', 'two-sum'],
    };
    expect(sets.map(([id, level]) => `${id} ${level}`).sort()).toEqual(Object.keys(promised).sort());
    for (const t of operatorMoreTemplates) expect([...(t.patterns ?? [])].sort()).toEqual([...new Set(sets.filter(([id]) => id === t.id).flatMap(([, , items]) => items.map((q) => q.pattern)))].sort());
    for (const [id, level, items] of sets) expect([...new Set(items.map((q) => q.pattern))].sort()).toEqual(promised[`${id} ${level}`]?.map((p) => `operator.${p}`));
  });
  it('rarely repeat, and rebuild the same question from the same seed', () => {
    for (const [id, , items] of sets) {
      expect(new Set(items.map((q) => q.stem)).size, id).toBeGreaterThanOrEqual(100);
      for (const q of items.slice(0, 10)) expect(rebuild(q.ref)).toEqual(q);
    }
  });
});
