import { describe, expect, it } from 'vitest';
import { generateSet } from '../src/engine/generate.ts';
import { fittingRules, lopsided } from '../src/engine/generators/operator-more.ts';
import type { Item, Level } from '../src/engine/item.ts';

/**
 * A printed wrong choice must never have a rule of its own. A reviewer found 8 ◇ 7 = 84 and 9 ◇ 6 = 93 with a × 9 + 12 leading to a
 * printed choice: a + b was 15 in both lines, so the second number said nothing new. The rules below are written apart from the generator.
 */
type Rule = { name: string; f: (a: number, b: number) => number };
const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const PARTS: Rule[] = [
  { name: 'a', f: (a) => a }, { name: 'b', f: (_, b) => b }, { name: 'a + b', f: (a, b) => a + b }, { name: 'a − b', f: (a, b) => a - b }, { name: 'b − a', f: (a, b) => b - a }, { name: 'a × b', f: (a, b) => a * b },
  { name: 'a²', f: (a) => a * a }, { name: 'b²', f: (_, b) => b * b }, { name: 'a² + b²', f: (a, b) => a * a + b * b }, { name: 'a² − b²', f: (a, b) => a * a - b * b }, { name: '(a + b)²', f: (a, b) => (a + b) ** 2 }, { name: '(a − b)²', f: (a, b) => (a - b) ** 2 },
  { name: 'ab side by side', f: (a, b) => a * (b > 9 ? 100 : 10) + b }, { name: 'ba side by side', f: (a, b) => b * (a > 9 ? 100 : 10) + a },
];
const PLAIN: Rule[] = [
  // One part, taken up to twelve times, with up to twenty added or taken away: a × 9 + 12.
  ...PARTS.flatMap(({ name, f }) => range(1, 12).flatMap((k) => range(-20, 20).map((c): Rule => ({ name: `${name} × ${String(k)} + ${String(c)}`, f: (a, b) => k * f(a, b) + c })))),
  // So many of the first with so many of the second, and a small number.
  ...range(1, 6).flatMap((p) => range(-6, 6).filter((q) => q !== 0).flatMap((q) => range(-5, 5).map((c): Rule => ({ name: `a × ${String(p)} + b × ${String(q)} + ${String(c)}`, f: (a, b) => p * a + q * b + c })))),
  // The product or a square with one of the numbers added or taken away, once or twice.
  ...PARTS.slice(5, 10).flatMap(({ name, f }) => [-2, -1, 1, 2].flatMap((k) => PARTS.slice(0, 3).map((t): Rule => ({ name: `${name} + ${String(k)} × (${t.name})`, f: (a, b) => f(a, b) + k * t.f(a, b) })))),
];
const num = (s: string | undefined): number => Number((s ?? '').replaceAll(',', ''));
const LINE = /(\d+) [∗⊕◇△☆] (\d+) = ([\d,]+)/g;
const read = (q: Item): { examples: [number, number, number][]; a: number | null; b: number | null; result: number | null } => {
  const asked = [...q.stem.matchAll(/(\d+|☐) [∗⊕◇△☆] (\d+|☐)(?: = ([\d,]+))?/g)].at(-1), cell = (s: string | undefined): number | null => (s === undefined || s === '☐' ? null : num(s));
  const lines = [...q.stem.matchAll(LINE)].map((m): [number, number, number] => [num(m[1]), num(m[2]), num(m[3])]);
  return { examples: lines, a: cell(asked?.[1]), b: cell(asked?.[2]), result: cell(asked?.[3]) };
};
const FROM: [string, Level, number][] = [['operator-two', 2, 2], ['operator-two', 3, 2], ['operator-find', 1, 3], ['operator-find', 2, 3], ['operator-find', 3, 3], ['operator-find', 4, 3]];

describe('a rule found from examples', () => {
  it.each(FROM)('%s level %i: no rule that fits every example leads to a printed wrong choice, over 1,500 seeds', (id, level, shown) => {
    let asked = 0;
    for (let seed = 0; seed < 1500; seed++) {
      const [q] = generateSet(id, level, seed * 977 + 5);
      if (q === undefined) throw new Error('nothing drawn');
      const { examples, a, b, result } = read(q);
      expect(examples, q.stem).toHaveLength(shown);
      for (const same of [(x: number, y: number): number => x + y, (x: number, y: number): number => Math.abs(x - y)]) expect(new Set(examples.map(([x, y]) => same(x, y))).size, q.stem).toBeGreaterThan(1);
      if (/[a-z]/.test(q.stem)) continue;
      asked++;
      const fits = PLAIN.filter(({ f }) => examples.every(([x, y, r]) => f(x, y) === r));
      q.choices.forEach((c, i) => {
        if (i === q.answer) return;
        const lure = fits.find(({ f }) => (a !== null && b !== null ? f(a, b) === num(c) : f(a ?? num(c), b ?? num(c)) === result));
        expect(lure?.name, `${q.stem}\nchoice ${c}`).toBeUndefined();
      });
    }
    expect(asked).toBeGreaterThan(1000);
  }, 60_000);

  it('would have refused the question of the reviewer', () => {
    const examples = [[8, 7, 84], [9, 6, 93]] as const;
    expect(lopsided(examples)).toBe(true);
    expect(fittingRules(examples, true).some((g) => g(7, 5) === 7 * 9 + 12)).toBe(true);
    expect(lopsided([[4, 6, 24], [9, 11, 99]])).toBe(true);
    expect(lopsided([[4, 6, 24], [9, 12, 108]])).toBe(false);
  });

  it('says that the number is above zero when one below zero would fit too', () => {
    let said = 0;
    for (const [id, level] of [['operator-given', 3], ['operator-find', 2], ['operator-find', 3], ['operator-find', 4]] as const) for (let seed = 0; seed < 600; seed++) {
      const [q] = generateSet(id, level, seed * 31 + 2), box = /(?:^|\s)(\S+) [∗⊕◇△☆] (\S+) = ([\d,]+)/.exec(q?.stem.split('\n').at(-1) ?? '');
      if (q === undefined || box === null || [box[1], box[2]].every((s) => /^\d+$/.test(s ?? ''))) continue;
      // The squared number is the unknown one exactly when its formula carries a square; its mirror image below zero then fits as well.
      const unknownFirst = !/^\d+$/.test(box[1] ?? ''), rule = [...q.steps, q.stem].join(' '), key = num(q.choices[q.answer]), known = num(unknownFirst ? box[2] : box[1]);
      const squares = { first: /(ตัวหน้า|[axmp])( ?ยกกำลังสอง|²)/.test(rule), second: /(ตัวหลัง|[bynq])( ?ยกกำลังสอง|²)/.test(rule), both: /แต่ละตัวยกกำลังสอง/.test(rule), sum: /\((ตัวหน้า|a) \+ (ตัวหลัง|b)\) ?(ยกกำลังสอง|²)/.test(rule) };
      const mirrored = squares.both || squares.sum || (unknownFirst ? squares.first : squares.second) || /\(ตัวหน้า \+ ตัวหลัง\) × ตัวหน้า/.test(rule) && unknownFirst;
      expect(/จำนวนบวก/.test(q.stem), `${q.stem}\n${rule}\n${String(key)} ${String(known)}`).toBe(mirrored);
      if (mirrored) said++;
    }
    expect(said).toBeGreaterThan(50);
  });
});
