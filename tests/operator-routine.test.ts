import { describe, expect, it } from 'vitest';
import { generateSet } from '../src/engine/generate.ts';
import { RULES } from '../src/engine/generators/operator-find.ts';
import { lopsided } from '../src/engine/generators/operator-more.ts';
import { heavy, look, order, routine, startLine } from '../src/engine/generators/operator-routine.ts';
import type { Level } from '../src/engine/item.ts';

const RUNS = ([['operator-find', [1, 2, 3, 4]], ['operator-two', [2, 3]], ['operator-given', [1, 2, 3]]] as [string, Level[]][]).flatMap(([id, levels]) => levels.map((level) => ({ id, level, items: Array.from({ length: 900 }, (_, s) => generateSet(id, level, s * 71 + 5)).flat() })));
/** Examples as printed: "8 ☆ 10 = 46". The line that is asked has a letter, a box or no result. */
const printed = (stem: string): [number, number, number][] => [...stem.matchAll(/(\d+) [∗⊕◇△☆] (\d+) = (\d+)/g)].map((m) => [Number(m[1]), Number(m[2]), Number(m[3])]);
const put = (a: number, b: number): string => `${String(a)} ☆ ${String(b)}`;

describe('worked answers follow the routine of the lessons', () => {
  const hidden = RUNS.filter(({ id }) => id !== 'operator-given').flatMap(({ items }) => items);
  it('start from the line whose numbers multiply to the most, and say whether it is near', () => {
    for (const q of hidden.filter((i) => !/ a | a$|^a /m.test(i.stem) && i.pattern !== 'operator.two-joined')) {
      const lines = printed(q.stem), most = Math.max(...lines.map(([a, b]) => a * b)), [a, b, r] = printed(q.steps[0] ?? '')[0] ?? [0, 0, 0];
      expect(a * b, `${q.stem}\n${q.steps.join('\n')}`).toBe(most);
      const gap = Math.abs(r - a * b);
      expect(q.steps[0]).toContain(gap <= a + b ? 'จึงใกล้ผลคูณ' : r > a * b ? 'จึงใหญ่กว่าผลคูณมาก' : 'จึงเล็กกว่าผลคูณมาก');
      expect(q.steps[0]).toContain(`ผลคูณ ${String(a * b)} `);
      expect(q.steps.some((s) => s.includes('กฎที่คิดได้คือ'))).toBe(true);
      expect(q.steps.length, q.steps.join('\n')).toBeLessThanOrEqual(7);
    }
  });
  it('put the lines into every choice when the rule itself is asked', () => {
    const asked = hidden.filter((i) => i.choices.some((c) => c.includes('a')));
    expect(asked.length).toBeGreaterThan(300);
    for (const q of asked) { for (const c of q.choices) expect(q.steps[0]).toContain(`${c} ได้`); expect(q.steps.at(-1)).toContain(q.choices[q.answer]); }
  });
  it('never use examples that share one sum, gap, product or ratio', () => { for (const q of hidden) expect(lopsided(printed(q.stem)), q.stem).toBe(false); });
});

describe('arithmetic a person can do by hand', () => {
  it.each(RUNS.map((r) => [`${r.id} ${String(r.level)}`, r.items] as const))('%s: no long multiplication and no result below zero', (_, items) => {
    for (const q of items) {
      for (const s of q.steps) expect(heavy(s), s).toBe(false);
      for (const t of [...q.steps, q.trap, ...(q.why ?? [])]) expect(t, t).not.toMatch(/(=|ได้|จะได้) −\d/);
      for (const w of q.why ?? []) expect(heavy(w), w).toBe(false);
    }
  });
  it('knows a long multiplication when it sees one', () => {
    expect(['27 × 13 = 351', '5 × 14 = 70', '14² = 196', '(8 + 7)² = 225', '8 × 12 × 2 + 12', '204 ÷ 17 = 12', '☐ × 16 = 64'].map(heavy)).toEqual([false, false, false, false, false, false, false]);
    expect(['27 × 16 = 432', '16² = 256', '(9 + 8)² = 289', '3 × 112 = 336', '26 × 22 − (26 + 22)', '119² − 2² = 14,157'].map(heavy)).toEqual([true, true, true, true, true, true]);
  });
});

describe('the ways of looking', () => {
  it('read a line as the lessons do', () => {
    expect(look(1, [3, 8, 35], false)).toEqual({ found: '+sum', text: 'ส่วนต่าง 11 ไม่ใช่ 3 ไม่ใช่ 8 แต่ 3 + 8 = 11' });
    expect(look(1, [12, 5, 74], true).found).toBe('+gap'); expect(look(1, [12, 5, 74], false).found).toBeNull();
    expect([look(2, [8, 5, 69], true), look(2, [11, 8, 185], true), look(2, [4, 7, 10], true), look(2, [9, 8, 73], true), look(2, [10, 6, 160], true)].map((s) => s.found)).toEqual(['+b', '+b²', '-b+1', '-b', null]);
    expect([look(3, [10, 6, 160], true), look(3, [3, 8, 121], true), look(3, [10, 9, 38], false), look(3, [9, 7, 48], false), look(3, [7, 6, 32], false)].map((s) => s.found)).toEqual(['a', 'sum', '2', '3', null]);
    expect(look(4, [8, 6, 102], true).found).toBe('+b');
    expect([look(5, [8, 10, 46], false), look(5, [12, 5, 31], false), look(5, [7, 10, 39], true)].map((s) => s.found)).toEqual(['2,3', '3,-1', null]);
    for (const [a, b] of [[7, 4], [9, 5], [12, 7]] as const) expect(look(1, [a, b, a * b], true).found).toBe('same');
  });
  it('go through them in the order of the lesson', () => {
    expect([order([9, 8, 73], 'far'), order([10, 6, 160], 'far'), order([7, 10, 39], 'far')]).toEqual([[1, 2, 3, 5], [2, 3, 4, 1], [3, 5, 2, 1]]);
    expect([order([7, 6, 32], 'sum'), order([8, 10, 46], 'sum'), order([5, 10, 60], 'near'), order([10, 6, 160], 'near')]).toEqual([[1, 3, 5], [3, 5], [1], []]);
  });
  it('give up when something else turns up first', () => {
    const goal = { lesson: 'far', way: 1, found: '+gap' } as const;
    expect(startLine([[6, 3, 24], [10, 7, 76]])).toEqual([10, 7, 76]);
    expect(routine(goal, [[6, 3, 24], [10, 7, 76]], put)).toEqual(['เริ่มที่บรรทัดที่คูณได้มากที่สุด 10 ☆ 7 = 76 ผลคูณ 70 ผลลัพธ์เกินมา 6 ไม่ถึงผลบวก 17 จึงใกล้ผลคูณ', 'ส่วนต่าง 6 ไม่ใช่ 10, 7 หรือ 17 แต่ 10 − 7 = 3 และ 3 × 2 = 6']);
    // 12 ☆ 6 = 84 looks like "product plus first".
    expect(routine(goal, [[12, 6, 84], [5, 4, 22]], put)).toBeNull();
  });
  it('has a goal for every rule', () => { for (const r of RULES) expect(r.goal.found.length, r.id).toBeGreaterThan(0); });
});
