import { describe, expect, it } from 'vitest';
import { generateSet, questionKey } from '../src/engine/generate.ts';
import { RULES } from '../src/engine/generators/operator-find.ts';
import { add, from, idle, insist, less, over, pickAt, root, undoSlips, walk } from '../src/engine/generators/operator-undo.ts';
import type { Item, Level } from '../src/engine/item.ts';
import { createRng } from '../src/engine/rng.ts';

const draw = (id: string, level: Level, n: number): Item[] => Array.from({ length: n }, (_, s) => generateSet(id, level, s * 53 + 9)).flat();
const FIND = ([1, 2, 3, 4] as Level[]).map((level) => ({ level, items: draw('operator-find', level, 1600) }));
const unknown = draw('operator-given', 3, 1600).filter((q) => q.pattern === 'operator.given-unknown'), missing = FIND.flatMap(({ items }) => items).filter((q) => q.stem.includes('☐'));
const why = (q: Item): string[] => (q.why ?? []).filter((_, i) => i !== q.answer);
const nearMiss = (w: string): boolean => w.startsWith('คิดเลขพลาดไป');

describe('the rules found from three examples', () => {
  it('are asked equally often on their level', () => {
    for (const { level, items } of FIND) {
      const ids = RULES.filter((r) => r.level === level).map((r) => `operator.${r.id}`);
      for (const id of ids) { const share = items.filter((q) => q.pattern === id).length / items.length; expect(Math.abs(share * ids.length - 1), `${id} ${share.toFixed(3)}`).toBeLessThan(0.2); }
    }
  });
  it('give 60 different questions in 60 draws, whatever the rule', () => {
    for (const { items } of FIND) for (const id of new Set(items.map((q) => q.pattern))) expect(new Set(items.filter((q) => q.pattern === id).slice(0, 60).map(questionKey)).size, id).toBe(60);
  });
  it('hide the first number as readily as the second', () => {
    for (const id of new Set(missing.map((q) => q.pattern))) {
      const own = missing.filter((q) => q.pattern === id), first = own.filter((q) => /☐ [∗⊕◇△☆]/.test(q.stem)).length;
      expect(first / own.length, id).toBeGreaterThan(0.3); expect(first / own.length, id).toBeLessThan(0.7);
    }
  });
  it('call a² − b + 1 what it is', () => {
    const own = FIND.flatMap(({ items }) => items).filter((q) => q.pattern === 'operator.square-minus-product');
    for (const q of own) { expect(q.steps.join(' ')).toMatch(/ตัวหน้ายกกำลังสอง − ตัวหลัง \+ 1|a² − b \+ 1$/); expect([...q.steps, q.trap, ...(q.why ?? [])].join(' ')).not.toMatch(/ลบผลคูณ|− ผลคูณ/); }
  });
});

describe('a question with a missing number', () => {
  it.each([['operator-given', unknown], ['operator-find', missing]] as [string, Item[]][])('%s: gives mistakes a person makes, and at most one near miss', (_, items) => {
    expect(items.length).toBeGreaterThan(700);
    let near = 0;
    for (const q of items) {
      const loose = why(q).filter(nearMiss).length;
      expect(loose, `${q.stem} ${q.choices.join(' ')}`).toBeLessThanOrEqual(1);
      near += loose;
      for (const w of why(q)) { expect(w, q.stem).not.toMatch(/= −|÷ 1 |หาร 1 |ได้ 0 /); if (!nearMiss(w)) expect(w.length, w).toBeGreaterThan(25); }
      // A reason that puts the choice back must land somewhere else than the printed result.
      for (const w of why(q).filter((t) => !/ผลลัพธ์ใหญ่กว่า [\d,]+ ไปมาก$/.test(t))) { const m = /= ([\d,]+) ไม่ใช่ ([\d,]+)/.exec(w); expect(m, w).not.toBeNull(); expect(m?.[1], w).not.toBe(m?.[2]); }
    }
    expect(near / items.length).toBeLessThan(0.45);
  });
  it('lets a wrong choice be the square when the root was forgotten', () => { expect([...unknown, ...missing].filter((q) => why(q).some((w) => w.startsWith('หยุดก่อนหาเลขที่คูณตัวเอง'))).length).toBeGreaterThan(40); });
  it('has no step that divides by one, and no brackets that are the same sum twice', () => {
    for (const q of [...unknown, ...missing]) expect(q.steps.join('\n'), q.stem).not.toMatch(/÷ 1 =|× 1 =/);
    const both = draw('operator-given', 3, 1600).filter((q) => q.pattern === 'operator.given-nested-both');
    expect(both.length).toBeGreaterThan(300);
    for (const q of both) { const m = /\((\d+ \S \d+)\) \S \((\d+ \S \d+)\)/.exec(q.stem); expect(m?.[1], q.stem).toBeDefined(); expect(m?.[1], q.stem).not.toBe(m?.[2]); }
  });
});

describe('the way back', () => {
  it('walks from the result to the missing number, for every rule and either side', () => {
    const value: Record<string, (a: number, b: number) => number> = {
      'product-plus-first': (a, b) => a * b + a, 'product-minus-second': (a, b) => a * b - b, 'double-sum': (a, b) => 2 * (a + b), 'product-plus-sum': (a, b) => a * b + a + b, 'square-plus-second': (a, b) => a ** 2 + b, 'weighted-sum': (a, b) => 2 * a + 3 * b, 'triple-minus': (a, b) => 3 * a - b,
      'sum-of-squares': (a, b) => a ** 2 + b ** 2, 'difference-of-squares': (a, b) => a ** 2 - b ** 2, 'double-product-plus': (a, b) => 2 * a * b + b, 'product-minus-sum': (a, b) => a * b - a - b, 'square-minus-product': (a, b) => a ** 2 - b + 1, 'sum-times-first': (a, b) => (a + b) * a, 'difference-times-sum': (a, b) => 2 * (a - b) + a * b, 'square-of-sum': (a, b) => (a + b) ** 2,
    };
    for (const r of RULES) for (const [a, b] of [[9, 4], [11, 5], [7, 3]] as const) {
      const result = value[r.id]?.(a, b) ?? NaN, one = r.backFirst(b);
      if (one.length > 0) expect(walk(one, result), r.id).toBe(a);
      expect(walk(r.backSecond(a), result), r.id).toBe(b);
      for (const s of [...undoSlips(one, result), ...undoSlips(r.backSecond(a), result)]) { expect(Number.isInteger(s.value) && s.value > 0).toBe(true); expect(s.why).toMatch(/[ก-๙]/); }
    }
  });
  it('names what goes wrong on the way', () => {
    // 3 × ☐ + 4 = 25: the way back is 25 − 4 = 21, 21 ÷ 3 = 7.
    const at = new Map(undoSlips([less(4), over(3)], 25).map((s) => [s.value, s.why]));
    expect(walk([less(4), over(3)], 25)).toBe(7);
    expect(at.get(21)).toBe('ลืมหารด้วย 3'); expect(at.get(18)).toBe('ลบ 3 แทนที่จะหาร');
    expect(undoSlips([add(3), root], 33).map((s) => s.value)).toContain(36);
    expect(undoSlips([from(20, [9, 'ใช้ 9'])], 5)).toEqual([{ value: 25, why: 'เอา 20 มาบวกแทนที่จะตั้งแล้วลบ' }, { value: 4, why: 'ใช้ 9' }]);
    expect([idle([over(1)]), idle([less(0)]), idle([less(4), over(3), root])]).toEqual([true, true, false]);
  });
  it('puts the key where it was told to, or says that it cannot', () => {
    const slips = [3, 5, 12, 14, 20].map((value) => ({ value, why: String(value) }));
    for (const [rank, can] of [[0, true], [1, true], [2, true], [3, false]] as const) { const got = pickAt(createRng(4), 8, slips, rank); expect(got !== null).toBe(can); if (got !== null) expect(got.filter((s) => s.value < 8)).toHaveLength(rank); }
    let n = 0;
    expect(insist(5, () => { n++; return n === 3 ? 'ok' : null; })).toBe('ok');
    expect(insist(5, () => null)).toBeNull();
  });
});
