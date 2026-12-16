import { describe, expect, it } from 'vitest';
import { addSlips, oneStyle, subSlips, tableSlips } from '../src/engine/generators/problem.ts';
import type { Draft, Template } from '../src/engine/item.ts';
import { createRng } from '../src/engine/rng.ts';

const values = (slips: { value: number }[]): number[] => slips.map((s) => s.value);

describe('mistakes made in a sum by hand', () => {
  it('forgets a carry that was due, or carries one that was not', () => {
    expect(addSlips(47, 38)).toEqual([{ value: 75, why: 'บวก 47 + 38 แล้วลืมทด ได้ 75 ที่ถูกคือ 85' }]);
    expect(values(addSlips(41, 32))).toContain(83);
  });
  it('forgets a borrow that was due, or takes one that was not, and never falls to zero', () => {
    expect(subSlips(52, 27)[0]).toEqual({ value: 35, why: 'ลบ 52 − 27 แล้วลืมยืม ได้ 35 ที่ถูกคือ 25' });
    expect(values(subSlips(58, 27))).toContain(21);
    expect(values(subSlips(15, 11)).every((v) => Number.isNaN(v) || v > 0)).toBe(true);
    expect(subSlips(27, 52)).toEqual([]);
  });
  it('leaves the zeros shared at the end alone, and numbers that are not whole', () => {
    expect(values(addSlips(4700, 3800))).not.toContain(8510);
    expect(values(addSlips(4700, 3800))).toContain(7500);
    expect(addSlips(1.5, 2)).toEqual([]);
    expect(subSlips(2.5, 1)).toEqual([]);
  });
  it('counts a product one round short or over, and follows the mistake to its answer', () => {
    expect(tableSlips(12, 5)).toEqual([{ value: 48, why: 'คูณขาดไปหนึ่งรอบ 12 × 4 = 48 แต่ต้องคูณ 5' }, { value: 72, why: 'คูณเกินไปหนึ่งรอบ 12 × 6 = 72 แต่ต้องคูณ 5' }]);
    expect(values(tableSlips(12, 1))).toEqual([24]);
    expect(values(tableSlips(12, 5, (v) => 100 - v))).toEqual([52, 28]);
    expect(values(addSlips(47, 38, (v) => v * 2))).toContain(150);
  });
});

describe('one way of writing a rate within a question', () => {
  const draft = (stem: string): Draft => ({ pattern: 'math.x', stem, correct: '20%', wrong: ['5%', '12.5%', '1,200%'], steps: ['ลด 20% เหลือ 80% ของราคา'], trap: 'คิด 20% จากราคาเดิม', why: ['เอา 5% มาใช้', 'ก 12.5%', 'คิดเป็น 1,200%'] });
  const drawn = (stem: string): Draft => [oneStyle({ id: 'x', skill: 'math', levels: [1], draw: () => draft(stem) } as unknown as Template).draw(createRng(1), 1)].flat()[0] as Draft;
  it('says ร้อยละ all the way through when the question does', () => {
    const d = drawn('ลดราคาร้อยละ 20');
    expect(d.correct).toBe('ร้อยละ 20');
    expect(d.wrong).toEqual(['ร้อยละ 5', 'ร้อยละ 12.5', 'ร้อยละ 1,200']);
    expect(d.steps).toEqual(['ลดร้อยละ 20 เหลือร้อยละ 80 ของราคา']);
    expect(JSON.stringify(d)).not.toContain('%');
  });
  it('leaves a question that uses % as it is', () => { expect(drawn('ลดราคา 20%')).toEqual(draft('ลดราคา 20%')); });
});
