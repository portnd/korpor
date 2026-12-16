import { describe, expect, it } from 'vitest';
import { generateSet, questionKey, TEMPLATES } from '../src/engine/generate.ts';
import { FORMULAS, operatorFindTemplates } from '../src/engine/generators/operator-find.ts';
import { fittingRules } from '../src/engine/generators/operator-more.ts';
import type { Item, Level } from '../src/engine/item.ts';
import { evaluate } from './word-problems.ts';

const SEEDS = Array.from({ length: 150 }, (_, i) => i * 7919 + 11);
const LEVELS = [1, 2, 3, 4] as const;
const num = (s: string | undefined): number => Number((s ?? '').replaceAll(',', '').replace('−', '-'));
type Rule = (a: number, b: number) => number;

/** Rules a person would try, built here from scratch: so many of each number, with a product, a square or a bracket, and a little added or taken away at the end. */
const FAMILY: readonly { name: string; f: Rule }[] = ((): { name: string; f: Rule }[] => {
  const list: { name: string; f: Rule }[] = [], k = [0, 1, 2, 3, 4], signs = [1, -1];
  for (const i of k) for (const j of k) for (const s of signs) list.push({ name: `${String(i)}a ${String(s * j)}b`, f: (a, b) => i * a + s * j * b }, { name: `${String(i)}b ${String(s * j)}a`, f: (a, b) => i * b + s * j * a });
  for (const m of [1, 2, 3]) for (const i of [0, 1, 2]) for (const j of [0, 1, 2]) for (const s of signs) for (const t of signs) list.push({ name: `${String(m)}ab ${String(s * i)}a ${String(t * j)}b`, f: (a, b) => m * a * b + s * i * a + t * j * b });
  for (const i of [0, 1, 2]) for (const s of signs) list.push({ name: `a² ${String(s * i)}b`, f: (a, b) => a * a + s * i * b }, { name: `b² ${String(s * i)}a`, f: (a, b) => b * b + s * i * a }, { name: `a² ${String(s * i)}a`, f: (a) => a * a + s * i * a });
  list.push({ name: 'a² + b²', f: (a, b) => a * a + b * b }, { name: 'a² − b²', f: (a, b) => a * a - b * b }, { name: '(a + b)²', f: (a, b) => (a + b) ** 2 }, { name: '(a − b)²', f: (a, b) => (a - b) ** 2 });
  for (const s of signs) list.push({ name: '(a ± b)a', f: (a, b) => (a + s * b) * a }, { name: '(a ± b)b', f: (a, b) => (a + s * b) * b }, { name: 'a² ± ab', f: (a, b) => a * a + s * a * b }, { name: 'b² ± ab', f: (a, b) => b * b + s * a * b });
  return list.flatMap(({ name, f }) => [0, 1, -1, 2, -2].map((c) => ({ name: `${name} ${String(c)}`, f: (a: number, b: number) => f(a, b) + c })));
})();
const SIGN = '[^\\d\\sa-z☐()=+×÷−]', LINE = new RegExp(`^(\\d+) ${SIGN} (\\d+) = ([\\d,−]+)$`);
/** The three printed examples, and the line that asks. */
const read = (q: Item): { examples: (readonly [number, number, number])[]; ask: string } => {
  const lines = q.stem.split('\n').map((l) => l.trim());
  return { examples: lines.flatMap((l) => { const m = LINE.exec(l); return m ? [[num(m[1]), num(m[2]), num(m[3])] as const] : []; }), ask: lines.at(-1) ?? '' };
};
const kindOf = (ask: string): 'value' | 'missing' | 'rule' => (ask.includes('☐') ? 'missing' : /[a-z]/.test(ask) ? 'rule' : 'value');
const draws = (level: Level): Item[] => SEEDS.flatMap((s) => generateSet('operator-find', level, s));

describe('operator: find the rule from three examples', () => {
  it('replaces the old template, which stays only for answers already given', () => {
    const old = TEMPLATES.find((t) => t.id === 'operator'), now = operatorFindTemplates[0];
    expect(old?.retired).toBe(true);
    expect(now?.waiting ?? false).toBe(false);
    for (const level of LEVELS) {
      const names = (id: string): Set<string> => new Set(Array.from({ length: 500 }, (_, s) => generateSet(id, level, s)[0]?.pattern ?? ''));
      expect(names('operator-find'), String(level)).toEqual(names('operator'));
    }
  });

  it.each(LEVELS)('level %i: the printed examples alone give the key, whatever simple rule is tried', (level) => {
    for (const q of draws(level)) {
      const { examples, ask } = read(q), key = q.choices[q.answer] ?? '', fits = FAMILY.filter(({ f }) => examples.every(([a, b, c]) => f(a, b) === c));
      expect(examples, q.stem).toHaveLength(3);
      if (kindOf(ask) === 'rule') {
        const right = q.choices.filter((c) => examples.every(([a, b, v]) => evaluate(c, { a, b }) === v));
        expect(right, q.stem).toEqual([key]);
        continue;
      }
      expect(fits.length, q.stem).toBeGreaterThan(0);
      const m = /(\d+|☐) \S (\d+|☐)/.exec(ask), result = /= ([\d,−]+)/.exec(ask)?.[1];
      for (const { name, f } of fits) {
        if (kindOf(ask) === 'value') { expect(f(num(m?.[1]), num(m?.[2])), `${q.stem} ${name}`).toBe(num(key)); continue; }
        const found = Array.from({ length: 200 }, (_, i) => i + 1).filter((v) => f(m?.[1] === '☐' ? v : num(m?.[1]), m?.[2] === '☐' ? v : num(m?.[2])) === num(result));
        expect(found.map(String).filter((v) => q.choices.includes(v)), `${q.stem} ${name}`).toEqual([key]);
      }
    }
  });

  it.each(LEVELS)('level %i: four different choices, reasons for the wrong ones, clean steps, the same question for the same seed', (level) => {
    for (const s of SEEDS) {
      const [q] = generateSet('operator-find', level, s);
      expect(generateSet('operator-find', level, s)[0]).toEqual(q);
      if (q === undefined) throw new Error('nothing drawn');
      expect(new Set(q.choices).size).toBe(4);
      expect(q.steps.length).toBeGreaterThanOrEqual(2);
      q.why?.forEach((w, i) => { expect(w.trim(), q.stem).not.toBe(''); if (i !== q.answer) expect(w, q.stem).toMatch(/\d/); });
      expect(new Set(q.why).size, q.stem).toBe(4);
      for (const text of [q.stem, ...q.steps, q.trap ?? '', ...(q.why ?? [])]) expect(text).not.toMatch(/undefined|NaN|Infinity| {2}|[–—]/);
    }
    expect(new Set(draws(level).map((q) => q.stem)).size).toBeGreaterThanOrEqual(140);
  });

  it('asks every pattern in three ways, hardly ever twice the same, with the key at every rank', () => {
    const seen = new Map<string, { ways: Set<string>; keys: Set<string>; ranks: number[]; n: number }>();
    for (const level of LEVELS) for (let s = 0; s < 3000; s++) for (const q of generateSet('operator-find', level, s * 31 + 7)) {
      const at = seen.get(q.pattern) ?? { ways: new Set(), keys: new Set(), ranks: [0, 0, 0, 0], n: 0 }, way = kindOf(read(q).ask); seen.set(q.pattern, at);
      at.ways.add(way); at.keys.add(questionKey(q)); at.n += 1;
      if (way !== 'rule') { const v = q.choices.map(num), i = v.filter((x) => x < (v[q.answer] ?? 0)).length; at.ranks[i] = (at.ranks[i] ?? 0) + 1; }
    }
    for (const [pattern, { ways, keys, ranks, n }] of seen) {
      expect([...ways].sort(), pattern).toEqual(['missing', 'rule', 'value']);
      expect(keys.size, pattern).toBeGreaterThanOrEqual(Math.min(n * 0.9, 150));
      expect(Math.max(...ranks) / ranks.reduce((a, b) => a + b, 0), `${pattern} ${ranks.join('/')}`).toBeLessThanOrEqual(0.55);
    }
  });

  it('prints each formula as the sum it stands for', () => {
    for (const [text, f] of Object.entries(FORMULAS)) for (const [a, b] of [[7, 3], [10, 4], [12, 5]] as const) expect(evaluate(text, { a, b }), text).toBe(f(a, b));
  });

  it('knows when examples leave more than one rule', () => {
    expect(fittingRules([[2, 2, 4]]).length).toBeGreaterThan(3);
    for (const f of fittingRules([[7, 3, 24], [5, 4, 24], [9, 2, 27]])) expect(f(6, 5)).toBe(35);
  });
});
