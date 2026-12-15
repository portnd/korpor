import { describe, expect, it } from 'vitest';
import { COMPLETE_TOPICS } from '../src/content/complete.ts';
import { pointersIn, pointsElsewhere } from '../src/content/references.ts';
import { contentStamp, library, unitFor, unitPlace, unitsOf } from '../src/content/library.ts';
import { methodsOf, METHODS } from '../src/content/methods.ts';
import type { Task, Unit } from '../src/content/schema.ts';
import { proveSymbolic } from '../scripts/prove-symbolic.ts';
import { planDay, type OpenUnit } from '../src/engine/daily.ts';
import { generateSet, TEMPLATES } from '../src/engine/generate.ts';
import type { Item } from '../src/engine/item.ts';
import type { SkillValue } from '../src/engine/planner.ts';
import { createRng } from '../src/engine/rng.ts';
import { SKILL_IDS } from '../src/engine/taxonomy.ts';
import { afterGate, drawGenerated, gatePassed, GATE_SIZE, NEW_UNIT, pickFromPool, unitOpen, unitStatus, type UnitProgress } from '../src/engine/units.ts';
import { topicProgress } from '../src/ui/UnitList.tsx';
import { blankAnswer, isReady, isRight, mixed, typedNumber } from '../src/ui/unit-task.ts';

const DAY = 86_400_000;
const now = new Date('2027-01-10T04:00:00Z');
const after = (days: number): Date => new Date(now.getTime() + days * DAY);
const gate = (p: UnitProgress, right: number, at = now, exam: Date | null = null, total = GATE_SIZE): UnitProgress => afterGate(p, { right, total }, at, at, exam);

describe('unit progress', () => {
  it('needs four of five on a whole test', () => {
    expect([3, 4, 5].map((right) => gatePassed({ right, total: 5 }))).toEqual([false, true, true]);
    expect(gatePassed({ right: 4, total: 4 })).toBe(false);
  });
  it('returns after two days, then a week, and is then kept', () => {
    const one = gate({ ...NEW_UNIT, step: 10 }, 4);
    expect(one).toEqual({ step: 10, tries: 0, stage: 1, dueAt: after(2) });
    const two = gate(one, 5, after(2));
    expect(two).toMatchObject({ stage: 2, dueAt: after(9) });
    expect(gate(two, 4, after(9))).toMatchObject({ stage: 3, dueAt: null });
  });
  it('counts nothing before a return is due, so one long evening cannot finish a unit', () => {
    const one = gate(NEW_UNIT, 5);
    expect(gate(one, 5, after(1))).toBe(one);
    expect(gate(one, 0, after(1))).toBe(one);
    const kept: UnitProgress = { step: 1, tries: 0, stage: 3, dueAt: null };
    expect(gate(kept, 0)).toBe(kept);
  });
  it('starts the returns again after a failed one', () => {
    const p: UnitProgress = { step: 9, tries: 0, stage: 2, dueAt: now };
    expect(gate(p, 3)).toEqual({ step: 9, tries: 1, stage: 1, dueAt: after(2) });
  });
  it('sends a learner to rest after the second failure', () => {
    const first = gate(NEW_UNIT, 2), second = gate(first, 3);
    expect(first).toMatchObject({ tries: 1, stage: 0, dueAt: null });
    expect(second).toMatchObject({ tries: 2, stage: 0, dueAt: after(1) });
    expect([unitOpen(first, now), unitOpen(second, now), unitOpen(second, after(1))]).toEqual([true, false, true]);
  });
  it('ignores a test that was left early', () => { expect(gate(NEW_UNIT, 4, now, null, 4)).toBe(NEW_UNIT); });
  it('brings the return in front of the exam', () => {
    expect(gate(NEW_UNIT, 5, now, after(2)).dueAt).toEqual(after(1));
    expect(gate(NEW_UNIT, 5, now, after(60)).dueAt).toEqual(after(2));
  });
  it('names the state for the learner', () => {
    expect([NEW_UNIT, { ...NEW_UNIT, step: 2 }, { ...NEW_UNIT, tries: 1 }, { ...NEW_UNIT, stage: 2 as const }, { ...NEW_UNIT, stage: 3 as const }].map(unitStatus)).toEqual(['new', 'learning', 'learning', 'passed', 'kept']);
    expect([unitOpen(NEW_UNIT, now), unitOpen({ ...NEW_UNIT, stage: 1, dueAt: after(1) }, now), unitOpen({ ...NEW_UNIT, stage: 3 }, now)]).toEqual([true, false, false]);
  });
});

describe('choosing unit questions', () => {
  const item = (n: number, text?: string): Item => ({ ref: `unit:${String(n)}`, skill: 'good-gov', pattern: 'good-gov.plans', level: ((n % 5) + 1) as Item['level'], stem: String(n), choices: ['a', 'b', 'c', 'd'], answer: 0, steps: ['x'], ...(text === undefined ? {} : { stimulus: { id: text, title: text, text } }) });
  const pool = Array.from({ length: 20 }, (_, i) => item(i));
  it('uses the whole pool before repeating, then the ones met longest ago', () => {
    const seen = new Map<string, number>();
    const age = (by: Item[]): void => { for (const [k, v] of seen) seen.set(k, v + by.length); by.forEach((i, n) => seen.set(i.ref, n)); };
    const rounds = Array.from({ length: 4 }, (_, r) => { const got = pickFromPool(pool, 5, seen, createRng(r + 1)); age(got); return got; });
    expect(new Set(rounds.flat().map((i) => i.ref)).size).toBe(20);
    expect(new Set(pickFromPool(pool, 5, seen, createRng(9)).map((i) => i.ref))).toEqual(new Set(rounds[0]?.map((i) => i.ref)));
  });
  it('keeps a passage and its questions together', () => {
    const texts = Array.from({ length: 10 }, (_, i) => item(i, i < 5 ? 't1' : 't2'));
    expect(new Set(pickFromPool(texts, 5, new Map(), createRng(1)).map((i) => i.stimulus?.id)).size).toBe(1);
  });
  it('draws new generated questions on the asked levels', () => {
    const got = drawGenerated({ skill: 'symbolic', count: 5, levels: [1], seen: new Map(), rng: createRng(3) });
    expect(got).toHaveLength(5);
    expect(new Set(got.map((i) => i.level))).toEqual(new Set([1]));
    const again = drawGenerated({ skill: 'symbolic', count: 5, levels: [1], seen: new Map(got.map((i): [string, number] => [i.ref, 0])), rng: createRng(3) });
    expect(again.filter((i) => got.some((g) => g.ref === i.ref))).toEqual([]);
    expect(drawGenerated({ skill: 'good-gov', count: 5, seen: new Map(), rng: createRng(3) })).toEqual([]);
  });
});

describe('units of a topic', () => {
  it('numbers them in order and names the next one', () => {
    for (const skill of SKILL_IDS) {
      const ids = unitsOf(skill).map((u) => u.unit.id);
      expect(ids.map((id) => unitPlace(id)?.n)).toEqual(ids.map((_, i) => i + 1));
      expect(ids.map((id) => unitPlace(id)?.next?.id ?? null)).toEqual([...ids.slice(1), null].slice(0, ids.length));
    }
    expect(unitPlace('nope')).toBeNull();
  });
  it('finds the unit that teaches a question by its template first, then by its level or method', () => {
    const units = library().units, walk = units.find((u) => u.unit.id === 'symbolic-walk');
    if (walk === undefined) throw new Error('no unit');
    const own: Unit = { ...walk.unit, id: 'own', gate: { levels: [1], template: 'symbolic-part' } };
    const item = (ref: string, level: Item['level']): Pick<Item, 'ref' | 'skill' | 'pattern' | 'level'> => ({ ref, skill: 'symbolic', pattern: walk.unit.patterns[0] ?? '', level });
    const both = [walk, { unit: own, pool: null }];
    expect(unitFor(item('gen:symbolic-part:1:5:0', 1), both)?.id).toBe('own');
    expect(unitFor(item('gen:symbolic:1:5:0', 1), both)?.id).toBe('symbolic-walk');
    expect(unitFor(item('gen:symbolic:5:5:0', 5), both)).toBeUndefined();
    expect(unitFor({ ...item('bank:x', 1), pattern: 'series.geometric', skill: 'series' }, units)).toBeUndefined();
    for (const { unit, pool } of units) for (const i of pool ?? []) expect(unitFor(i, units)?.patterns, `${unit.id} ${i.ref}`).toContain(i.pattern);
  });
  it('never reads one passed unit as a passed topic', () => {
    const passed: UnitProgress = { ...NEW_UNIT, stage: 1, dueAt: after(2) };
    for (const skill of SKILL_IDS) {
      const ids = unitsOf(skill).map((u) => u.unit.id), total = ids.length;
      if (total === 0) continue;
      expect(topicProgress(skill, new Map())).toMatchObject({ passed: 0, total, text: `${String(total)} บท` });
      const one = topicProgress(skill, new Map([[ids[0] ?? '', passed]]));
      expect(one).toMatchObject({ passed: 1, complete: COMPLETE_TOPICS.includes(skill) });
      expect(one.text).toBe(one.complete ? `ผ่าน 1 จาก ${String(total)} บท` : 'ผ่าน 1 บท');
    }
  });
});

describe('solving the symbol units again', () => {
  const walk = library().units.find((u) => u.unit.id === 'symbolic-walk')?.unit;
  if (walk === undefined) throw new Error('no unit');
  const unit = (text: string, prompt: string, answer: number): Unit => ({
    ...walk, stimuli: [{ id: 'p', title: 'x', text }],
    steps: [{ kind: 'do', passage: 'p', task: { type: 'choose', prompt, answer, options: ['จริงทั้งคู่', 'เท็จทั้งคู่', 'ไม่แน่ชัดทั้งคู่', 'ผลไม่เหมือนกัน'].map((t) => ({ text: t, why: 'x' })) } }],
  });
  it('accepts a right key and refuses a wrong one, with sums, multiples and fractions', () => {
    const cases: [string, string, number][] = [
      ['1.  A > B ≥ C', 'ข้อสรุปที่ 1   A > C\nข้อสรุปที่ 2   C < A', 0],
      ['1.  A > B + C', 'ข้อสรุปที่ 1   A > B\nข้อสรุปที่ 2   C ≥ A', 3],
      ['1.  A = B/2', 'ข้อสรุปที่ 1   2A = B\nข้อสรุปที่ 2   A < B', 0],
      ['1.  A + B > C', 'ข้อสรุปที่ 1   A > C\nข้อสรุปที่ 2   B > C', 2],
    ];
    for (const [text, prompt, key] of cases) {
      expect(proveSymbolic(unit(text, prompt, key)), prompt).toEqual({ errors: [], unproved: [], proved: 1 });
      expect(proveSymbolic(unit(text, prompt, (key + 1) % 4)).errors).toHaveLength(1);
    }
  });
  it('refuses conditions that contradict each other', () => { expect(proveSymbolic(unit('1.  A > B > A', 'ข้อสรุปที่ 1   A > B', 0)).errors.join()).toContain('contradict'); });
});

describe('practising one method', () => {
  it('finds at least five different questions for every listed method at any ability', () => {
    for (const [pattern, { skill }] of Object.entries(METHODS))
      for (const difficulty of [-2, 0, 2]) {
        const got = drawGenerated({ skill, pattern, count: 10, difficulty, seen: new Map(), rng: createRng(7) });
        // A few methods have under ten different small-number series; a short set beats a repeated question.
        expect(got.length, pattern).toBeGreaterThanOrEqual(5);
        expect(new Set(got.map((i) => i.stem + (i.stimulus?.text ?? '') + JSON.stringify(i.stimulus?.table ?? ''))).size).toBe(got.length);
        expect(new Set(got.map((i) => i.pattern)), pattern).toEqual(new Set([pattern]));
      }
  });
  it('lists every method of the topics it covers', () => {
    const covered = SKILL_IDS.filter((s) => methodsOf(s).length > 0);
    for (const skill of covered) {
      const made = new Set(TEMPLATES.filter((t) => t.skill === skill).flatMap((t) => t.levels.flatMap((l) => Array.from({ length: 60 }, (_, s) => generateSet(t.id, l, s + 1).map((i) => i.pattern)).flat())));
      expect(new Set(methodsOf(skill).map((m) => m.id)), skill).toEqual(made);
    }
  });
});

describe('units in the daily plan', () => {
  const value = (skill: SkillValue['skill']): SkillValue => ({ skill, score: 1, reason: 'raises-pass' });
  const unit = (id: string, skill: OpenUnit['skill'], why: OpenUnit['why']): OpenUnit => ({ id, skill, why, minutes: 9 });
  const base = { minutes: 45, diagnosed: true, due: 0, ranked: [value('good-gov'), value('series')], lessonsRead: new Set<never>(), lessonMinutes: () => 6, daysToExam: 90, daysSinceMock: 1, answered: 30 };
  it('teaches a unit before the page on the same topic', () => {
    expect(planDay({ ...base, units: [unit('a', 'good-gov', 'learn'), unit('b', 'good-gov', 'learn')] }).map((s) => (s.kind === 'unit' ? `${s.why}:${s.unit}` : s.kind))).toEqual(['learn:a', 'practice']);
    expect(planDay({ ...base, units: [] }).map((s) => s.kind)).toEqual(['lesson', 'practice']);
  });
  it('does not push a unit on a topic that is not today’s', () => {
    expect(planDay({ ...base, units: [unit('a', 'ethics', 'learn')] }).map((s) => s.kind)).toEqual(['lesson', 'practice']);
  });
  it('puts units that came back first, a few at a time', () => {
    const units = ['a', 'b', 'c'].map((id) => unit(id, 'ethics', 'return'));
    expect(planDay({ ...base, units }).filter((s) => s.kind === 'unit')).toHaveLength(2);
    expect(planDay({ ...base, minutes: 20, units }).filter((s) => s.kind === 'unit')).toHaveLength(1);
    expect(planDay({ ...base, units })[0]).toMatchObject({ kind: 'unit', why: 'return' });
  });
});

describe('tasks inside a unit', () => {
  const tasks: Record<Task['type'], Task> = {
    choose: { type: 'choose', prompt: 'x', options: [{ text: 'a', why: 'x' }, { text: 'b', why: 'x' }], answer: 1 },
    number: { type: 'number', prompt: 'x', unit: 'x', answer: 2575, why: 'x', mistakes: [] },
    sort: { type: 'sort', prompt: 'x', groups: ['a', 'b'], items: [0, 1, 0].map((group, i) => ({ text: String(i), group, why: 'x' })) },
    order: { type: 'order', prompt: 'x', items: ['a', 'b', 'c'], why: 'x' },
  };
  it('cannot be checked while blank', () => { for (const t of Object.values(tasks)) expect(isReady(t, blankAnswer(t))).toBe(false); });
  it('marks each kind', () => {
    const cases: [Task, number[], string, boolean][] = [
      [tasks.choose, [1], '', true], [tasks.choose, [0], '', false], [tasks.sort, [0, 1, 0], '', true], [tasks.sort, [0, 1, 1], '', false],
      [tasks.order, [0, 1, 2], '', true], [tasks.order, [1, 0, 2], '', false], [tasks.number, [], '๒,๕๗๕', true], [tasks.number, [], '2576', false],
    ];
    for (const [t, picks, typed, right] of cases) { expect(isReady(t, { picks, typed })).toBe(true); expect(isRight(t, { picks, typed })).toBe(right); }
    expect(isReady(tasks.sort, { picks: [0, -1, 0], typed: '' })).toBe(false);
    expect(isReady(tasks.order, { picks: [0, 1], typed: '' })).toBe(false);
  });
  it('reads numbers as people type them', () => { expect(['1,250', ' 12 ', '๓.๕', '-4', '', 'ห้า', '1.2.3'].map(typedNumber)).toEqual([1250, 12, 3.5, -4, null, null, null]); });
  it('never shows an order task already solved', () => {
    for (let seed = 0; seed < 300; seed++) { const m = mixed(3, seed); expect(m.every((x, i) => x === i)).toBe(false); expect([...m].sort()).toEqual([0, 1, 2]); }
  });
});

describe('unit content', () => {
  it('keeps every gate question out of practice and mocks', () => {
    const { units, byRef, catalog } = library();
    const shown = new Set([...catalog.values()].flat(2).map((i) => i.stem + (i.stimulus?.text ?? '')));
    for (const { unit, pool } of units) {
      if (pool === null) continue;
      expect(pool.length).toBeGreaterThanOrEqual(GATE_SIZE * 4);
      for (const i of pool) { expect(byRef.has(i.ref)).toBe(false); expect(shown.has(i.stem + (i.stimulus?.text ?? ''))).toBe(false); expect(i.why).toHaveLength(4); expect(unit.patterns).toContain(i.pattern); }
    }
  });
});

describe('library', () => {
  it('reads the content once, not on every call', () => {
    expect(library()).toBe(library());
    expect(contentStamp()).toBe(contentStamp());
    expect(contentStamp().split(',').length).toBeGreaterThan(60);
  });
});

describe('explanations stand on their own', () => {
  it('spots text that sends the learner elsewhere', () => {
    for (const t of ['อบจ. เป็นท้องถิ่น ให้ดูแถวแรกของตาราง', 'ตรงกับส่วนที่สองในตาราง', 'เป็นลูกจ้างเหมือนตัวอย่างที่แล้ว', 'ตัวกลางเหมือนข้อก่อน', 'ตรงกับข้อแรกและข้อสองในรายการ']) expect(pointsElsewhere(t), t).toBe(true);
    for (const t of ['อบจ. เป็นท้องถิ่น ใช้มาตรา 52', 'ตรวจให้ครบทุกข้อก่อน แล้วเลือก', 'หยิบตัวเว้นตัว แถวแรกคือ 5, 7, 9', 'เขาอ่านรายการของทีละข้อ']) expect(pointsElsewhere(t), t).toBe(false);
  });
  it('reads explanations only, at any depth', () => {
    const bad = 'ดูแถวแรกของตาราง';
    expect(pointersIn({ steps: [{ paragraphs: [bad], examples: [{ show: bad, notes: ['ok', bad], answer: 'ok' }] }] })).toEqual([bad]);
    const { units, lessons } = library();
    expect(pointersIn([units, [...lessons.values()]])).toEqual([]);
  });
});
