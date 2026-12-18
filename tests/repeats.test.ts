import { describe, expect, it } from 'vitest';
import { generateSet, metQuestions, numbersIn, questionKey, rebuild, templatesFor, TEMPLATES } from '../src/engine/generate.ts';
import type { Item } from '../src/engine/item.ts';
import { createRng } from '../src/engine/rng.ts';
import { pickItems } from '../src/engine/select.ts';
import { drawGenerated, drawRound } from '../src/engine/units.ts';
import { printedIn, unitsOf } from '../src/content/library.ts';

const one = (template: string, level: 1 | 2 | 3 | 4 | 5, seed: number): Item => generateSet(template, level, seed)[0] as Item;
const request = { skill: 'series', template: 'series-gaps', levels: [3], rng: createRng(1), seen: new Map<string, number>() } as const;

describe('a question asked for again', () => {
  it('comes back as it was, from what was kept or made anew', () => {
    const first = rebuild('gen:puzzle-pair:3:5:1'); expect(first).not.toBeNull();
    expect(rebuild('gen:puzzle-pair:3:5:1')).toBe(first); expect(rebuild('gen:puzzle-pair:3:5:2')).not.toEqual(first);
    for (let seed = 1; seed <= 450; seed++) rebuild(`gen:series-gaps:2:${String(seed)}`);
    expect(rebuild('gen:puzzle-pair:3:5:1')).toEqual(first); expect(rebuild('gen:puzzle-pair:3:5:9')).toBeNull();
  });
});

describe('a question already met', () => {
  it('reads numbers the same with commas, spaces or Thai around them', () => {
    expect(numbersIn('1,200   14.5 … 3')).toBe(' 1200 14.5 3 ');
    expect(numbersIn('ราคา 1,200 บาท ลด 14.5% ซื้อ 3 ชิ้น')).toBe(' 1200 14.5 3 ');
    expect(numbersIn('ไม่มีตัวเลข')).toBe('  ');
    expect(numbersIn('2³ × 2¹⁰')).toBe(' 2 3 2 10 ');
    expect(numbersIn('2³ × 2⁴')).not.toBe(numbersIn('2² × 2⁵'));
  });

  it('is the same question under another order of choices or other words, not under other numbers', () => {
    const q = one('series-gaps', 2, 1);
    expect(questionKey({ ...q, choices: q.choices.toReversed(), stem: q.stem.replace('จำนวนถัดไปคือข้อใด', 'ตัวต่อไปคือข้อใด') })).toBe(questionKey(q));
    expect(questionKey({ ...q, stem: q.stem.replace(/\d+/, '7') })).not.toBe(questionKey(q));
    expect(questionKey({ ...q, pattern: 'series.cubes' })).not.toBe(questionKey(q));
  });

  it('is told apart by its words or its material where numbers do not decide', () => {
    const q = { ...one('series-gaps', 2, 1), stem: 'ข้อใดถูกต้อง' }, at = (text: string): Item => ({ ...q, stimulus: { id: text, title: 'ก', text } });
    expect(questionKey({ ...q, stem: 'ข้อใดผิด' })).not.toBe(questionKey(q));
    expect(questionKey(at('หนึ่ง'))).not.toBe(questionKey(at('สอง')));
  });

  it('is remembered for its own topic only', () => {
    const q = one('series-gaps', 2, 1), other = one('math.discount-2', 2, 1);
    expect(metQuestions('series', [q.ref, other.ref, 'bank:an-001', 'gen:gone:1:1'])).toEqual(new Set([questionKey(q)]));
    expect(metQuestions('symbolic', [one('symbolic', 2, 1).ref]).size).toBe(0);
  });

  it('does not come back in a round, not even under another seed', () => {
    const first = drawGenerated({ ...request, count: 30 }), seen = new Map(first.map((i) => [i.ref, 1]));
    const again = drawGenerated({ ...request, count: 30, seen, rng: createRng(1) }), keys = new Set(first.map(questionKey));
    expect(again).toHaveLength(30);
    expect(again.filter((i) => keys.has(questionKey(i)))).toEqual([]);
    const picked = pickItems({ skill: 'series', count: 10, difficulty: 0, seen, rng: createRng(1), catalog: new Map() });
    expect(picked).toHaveLength(10);
    expect(picked.filter((i) => keys.has(questionKey(i)))).toEqual([]);
  });

  it('does not repeat a row worked in the lesson, unless nothing else is left', () => {
    const shown = drawGenerated({ ...request, count: 20, rng: createRng(3) }), printed = shown.map((i) => i.stem).join(' ฯ ');
    const round = drawGenerated({ ...request, count: 20, rng: createRng(3), printed }), keys = new Set(shown.map(questionKey));
    expect(round.filter((i) => keys.has(questionKey(i)))).toEqual([]);
    for (const { unit } of unitsOf('series')) {
      if (!('draws' in unit.gate)) throw new Error(`${unit.id} has no draws`);
      const lesson = printedIn(unit), got = drawRound({ skill: 'series', count: 10, draws: unit.gate.draws, seen: new Map(), rng: createRng(5), printed: lesson });
      expect(got, unit.id).toHaveLength(10);
      expect(got.filter((i) => numbersIn(lesson).includes(numbersIn(i.stem))).map((i) => i.stem), unit.id).toEqual([]);
    }
  });
});

describe('a retired template', () => {
  const retired = TEMPLATES.filter((t) => t.retired === true);
  it('is never drawn, though an answered question can still be opened', () => {
    expect(retired.map((t) => t.id)).toEqual(expect.arrayContaining(['series', 'math.discount', 'operator']));
    for (const t of retired) {
      expect(templatesFor(t.skill).map((x) => x.id)).not.toContain(t.id);
      const level = t.levels[0] as 1;
      expect(rebuild(`gen:${t.id}:${String(level)}:1`)?.ref).toBe(generateSet(t.id, level, 1)[0]?.ref);
    }
  });
});
