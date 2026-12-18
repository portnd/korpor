import { describe, expect, it } from 'vitest';
import { COMPLETE_TOPICS } from '../src/content/complete.ts';
import { pointersIn, pointsElsewhere } from '../src/content/references.ts';
import { contentStamp, drawsOf, everything, library, unitById, unitFor, unitPlace, unitsOf } from '../src/content/library.ts';
import { drawTaught, isTaught, taughtBy, taughtSupply, type Taught } from '../src/content/taught.ts';
import { shuffleChoices, variantOf } from '../src/content/variants.ts';
import { methodsOf, METHODS } from '../src/content/methods.ts';
import type { Task, Unit } from '../src/content/schema.ts';
import { proveSymbolic } from '../scripts/prove-symbolic.ts';
import { planDay, type OpenUnit } from '../src/engine/daily.ts';
import { generateSet, templatesFor, TEMPLATES } from '../src/engine/generate.ts';
import type { Item } from '../src/engine/item.ts';
import type { SkillValue } from '../src/engine/planner.ts';
import { createRng } from '../src/engine/rng.ts';
import { ALL_SKILL_IDS, HIDDEN_SKILLS, isShownSkill, SKILL_IDS, type SkillId } from '../src/engine/taxonomy.ts';
import { afterGate, drawGenerated, drawRound, gatePassed, GATE_SIZE, NEW_UNIT, pickFresh, pickFromPool, unitOpen, unitStatus, type UnitProgress } from '../src/engine/units.ts';
import { topicProgress } from '../src/ui/UnitList.tsx';
import { blankAnswer, isReady, isRight, mixed, typedNumber } from '../src/ui/unit-task.ts';

const DAY = 86_400_000;
const now = new Date('2027-01-10T04:00:00Z');
const after = (days: number): Date => new Date(now.getTime() + days * DAY);
const gate = (p: UnitProgress, right: number, at = now, exam: Date | null = null, total = GATE_SIZE): UnitProgress => afterGate(p, { right, total }, at, at, exam);

describe('hidden topics', () => {
  it('are the ones the recent papers leave out, and only those', () => {
    expect([...HIDDEN_SKILLS].sort()).toEqual(['figure', 'quantity', 'sufficiency', 'usage']);
    expect(SKILL_IDS).toHaveLength(ALL_SKILL_IDS.length - HIDDEN_SKILLS.size);
    expect(SKILL_IDS.some((k) => HIDDEN_SKILLS.has(k))).toBe(false);
    expect(['series', 'figure', 'nope'].map(isShownSkill)).toEqual([true, false, false]);
  });
  it('offer no lesson, unit or practice question, but their content stays', () => {
    const shown = library(), all = everything();
    for (const k of HIDDEN_SKILLS) {
      expect(shown.lessons.has(k)).toBe(false);
      expect(shown.catalog.has(k)).toBe(false);
      expect(unitsOf(k)).toEqual([]);
      expect(all.lessons.has(k)).toBe(true);
      expect(unitsOf(k, all).length).toBeGreaterThan(0);
      expect(unitById(unitsOf(k, all)[0]?.unit.id ?? '')).toBeNull();
    }
    // Units of basics, which had easy questions alone, are not offered either.
    const basics = all.units.filter((u) => !HIDDEN_SKILLS.has(u.unit.skill) && !shown.units.some((x) => x.unit.id === u.unit.id));
    expect(basics.map((u) => u.unit.id)).toEqual(expect.arrayContaining(['symbolic-walk', 'series-gap', 'equation-one']));
    expect(shown.units.length + basics.length + [...HIDDEN_SKILLS].reduce((n, k) => n + unitsOf(k, all).length, 0)).toBe(all.units.length);
    // A question answered before its topic was hidden can still be shown in a past result.
    const usage = all.catalog.get('usage')?.[0]?.[0];
    expect(usage !== undefined && shown.byRef.get(usage.ref)).toEqual(usage);
  });
});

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
  it('moves to the next source before it repeats, and repeats only when nothing new is left', () => {
    const test = pool.slice(0, 7), practice = pool.slice(10, 13), met = (list: Item[]): Map<string, number> => new Map(list.map((i, n): [string, number] => [i.ref, n]));
    const got = pickFresh([test, practice], 5, met(test.slice(0, 5)), createRng(2));
    expect(new Set(got.map((i) => i.ref))).toEqual(new Set([...test.slice(5), ...practice].map((i) => i.ref)));
    expect(pickFresh([test, practice], 5, met([...test, ...practice]), createRng(2))).toHaveLength(5);
    expect(pickFresh([[], practice], 10, met(practice), createRng(2))).toHaveLength(3);
  });
  it('asks every method of a round, never the same question twice', () => {
    const patterns = ['series.squares', 'series.squares-shift', 'series.additive'], draws = [{ template: 'series-squares', levels: [3] as const, patterns: patterns.slice(0, 2) }, { template: 'series-pairs', levels: [3] as const, patterns: patterns.slice(2) }], seen = new Map<string, number>();
    for (let round = 0; round < 5; round++) {
      const got = drawRound({ skill: 'series', count: 5, draws, seen, rng: createRng(round) });
      expect(got).toHaveLength(5);
      expect(new Set(got.map((i) => i.pattern))).toEqual(new Set(patterns));
      for (const i of got) { expect(seen.has(i.ref)).toBe(false); seen.set(i.ref, 0); }
    }
    expect(drawRound({ skill: 'series', count: 2, draws, seen, rng: createRng(9) })).toHaveLength(2);
  });
  it('draws new generated questions on the asked levels', () => {
    const got = drawGenerated({ skill: 'symbolic', count: 5, levels: [4], seen: new Map(), rng: createRng(3) });
    expect(got).toHaveLength(5);
    expect(new Set(got.map((i) => i.level))).toEqual(new Set([4]));
    // Easy levels are never drawn, even when asked for.
    expect(drawGenerated({ skill: 'symbolic', count: 5, levels: [1, 2], seen: new Map(), rng: createRng(3) })).toEqual([]);
    const again = drawGenerated({ skill: 'symbolic', count: 5, levels: [4], seen: new Map(got.map((i): [string, number] => [i.ref, 0])), rng: createRng(3) });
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
    const units = everything().units, walk = units.find((u) => u.unit.id === 'symbolic-walk');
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
  it('matches a generated question to the unit that draws its method', () => {
    const of = (id: string, patterns: string[]) => ({ unit: { ...unitsOf('symbolic')[0]?.unit as Unit, id, skill: 'series' as const, patterns, gate: { draws: [{ template: 'series-plain', levels: [1] as 1[], patterns }] } }, pool: null });
    const units = [of('a', ['series.arithmetic']), of('b', ['series.geometric'])], item = { ref: 'gen:series-plain:1:5', skill: 'series' as const, pattern: 'series.geometric', level: 1 as const };
    expect(unitFor(item, units)?.id).toBe('b');
    expect(unitFor({ ...item, pattern: 'series.cubes' }, units)).toBeUndefined();
    expect(drawsOf(unitsOf('good-gov')[0]?.unit as Unit)).toEqual([]);
  });
  it('believes a question that names its unit', () => {
    const item = { ref: 'bank:x', skill: 'good-gov' as const, pattern: 'good-gov.service', level: 2 as const }, units = unitsOf('good-gov');
    expect(unitFor({ ...item, unit: 'gov-open' }, units)?.id).toBe('gov-open');
    expect(unitFor({ ...item, unit: 'gone' }, units)?.id).toBe('gov-service');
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
  const walk = everything().units.find((u) => u.unit.id === 'symbolic-walk')?.unit;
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
    for (const [pattern, { skill }] of Object.entries(METHODS).filter(([id, m]) => methodsOf(m.skill).some((x) => x.id === id)))
      for (const difficulty of [-2, 0, 2]) {
        const got = drawGenerated({ skill, pattern, count: 10, difficulty, seen: new Map(), rng: createRng(7) });
        // A few methods have under ten different small-number series; a short set beats a repeated question.
        expect(got.length, pattern).toBeGreaterThanOrEqual(5);
        expect(new Set(got.map((i) => i.stem + (i.stimulus?.text ?? '') + JSON.stringify(i.stimulus?.table ?? i.stimulus?.figures ?? ''))).size).toBe(got.length);
        expect(new Set(got.map((i) => i.pattern)), pattern).toEqual(new Set([pattern]));
      }
  });
  it('offers no method that only easy questions asked', () => {
    expect(methodsOf('series').map((m) => m.id)).not.toContain('series.arithmetic');
    expect(methodsOf('series').map((m) => m.id)).toContain('series.interleaved-mixed');
  });
  it('lists every method of the topics it covers', () => {
    const covered = SKILL_IDS.filter((s) => methodsOf(s).length > 0);
    for (const skill of covered) {
      const made = new Set(templatesFor(skill).flatMap((t) => t.levels.flatMap((l) => Array.from({ length: 60 }, (_, s) => generateSet(t.id, l, s + 1).map((i) => i.pattern)).flat())));
      expect(new Set(methodsOf(skill).map((m) => m.id)), skill).toEqual(made);
    }
  });
});

describe('units in the daily plan', () => {
  const value = (skill: SkillValue['skill']): SkillValue => ({ skill, score: 1, reason: 'raises-pass' });
  const unit = (id: string, skill: OpenUnit['skill'], why: OpenUnit['why']): OpenUnit => ({ id, skill, why, minutes: 9 });
  const base = { minutes: 45, diagnosed: true, due: 0, ranked: [value('good-gov'), value('series')], lessonsRead: new Set<never>(), lessonMinutes: () => 6, daysToExam: 90, daysSinceMock: 1, answered: 30, taught: new Set<never>(), supply: () => Infinity };
  it('teaches a unit before the page on the same topic', () => {
    const two = [unit('a', 'good-gov', 'learn'), unit('b', 'good-gov', 'learn'), unit('c', 'good-gov', 'learn')], show = (minutes: number) => planDay({ ...base, minutes, units: two }).map((s) => (s.kind === 'unit' ? `${s.why}:${s.unit}` : s.kind));
    expect(show(20)).toEqual(['learn:a', 'practice']);
    // A long day holds a second unit of the same topic, and no more than two.
    expect(show(45)).toEqual(['learn:a', 'learn:b', 'practice']);
    expect(show(120)).toEqual(['learn:a', 'learn:b', 'practice']);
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

describe('methods that only some levels show', () => {
  it('are listed on exactly the levels that draw them', () => {
    const marked = TEMPLATES.filter((t) => t.shownOn !== undefined && t.retired !== true);
    expect(marked.length).toBeGreaterThan(0);
    for (const t of marked) {
      expect(Object.keys(t.shownOn ?? {}).sort(), t.id).toEqual([...t.patterns ?? []].sort());
      for (const level of t.levels) {
        const drawn = new Set(Array.from({ length: 20 }, (_, s) => generateSet(t.id, level, s + 1).map((i) => i.pattern)).flat());
        expect(drawn, `${t.id} ${String(level)}`).toEqual(new Set(Object.entries(t.shownOn ?? {}).filter(([, levels]) => levels.includes(level)).map(([p]) => p)));
      }
    }
  });
});

describe('practice on what was taught', () => {
  const none = new Map<string, number>(), rng = () => createRng(7);
  const taught = (units: string[], pages: SkillId[] = []): Taught => ({ units: new Set(units), pages: new Set(pages) });
  const draw = (skill: SkillId, t: Taught, count = 10) => drawTaught({ skill, count, difficulty: 0, taught: t, seen: none, rng: rng() });
  it('asks written questions only from the units taken', () => {
    const items = draw('good-gov', taught(['gov-basics', 'gov-plans']), 5000), all = unitsOf('good-gov');
    expect(items.length).toBe(taughtSupply('good-gov', taught(['gov-basics', 'gov-plans']), none));
    expect(new Set(items.map((i) => unitFor(i, all)?.id))).toEqual(new Set(['gov-basics', 'gov-plans']));
    expect(draw('good-gov', taught([], ['good-gov']), 5000).length).toBeGreaterThan(items.length);
  });
  it('asks generated questions only on the levels taken', () => {
    const items = draw('symbolic', taught(['symbolic-struck', 'symbolic-times']));
    expect(items).toHaveLength(10);
    expect(new Set(items.map((i) => i.level))).toEqual(new Set([3, 4]));
    expect(taughtSupply('symbolic', taught(['symbolic-struck']), none)).toBe(Infinity);
    expect(draw('series', taught([], ['series']))).toHaveLength(10);
  });
  it('asks nothing on a topic that was not taught, and counts only questions not met yet', () => {
    expect(draw('analogy', taught(['gov-basics']))).toEqual([]);
    expect(taughtSupply('analogy', taught([]), none)).toBe(0);
    expect(isTaught('analogy', taught([], ['analogy']))).toBe(true);
    const t = taught(['gov-basics']), one = draw('good-gov', t, 1)[0];
    expect(taughtSupply('good-gov', t, new Map([[one?.ref ?? '', 1]]))).toBe(taughtSupply('good-gov', t, none) - 1);
  });
  it('counts a unit as taught once its test was taken, passed or not', () => {
    expect(taughtBy([], new Map([['a', { ...NEW_UNIT, stage: 1 }], ['b', { ...NEW_UNIT, tries: 1 }], ['c', { ...NEW_UNIT, step: 9 }]])).units).toEqual(new Set(['a', 'b']));
  });
  it('does not take a recap page for the units of a topic', () => {
    expect(taughtBy(SKILL_IDS, new Map()).pages).toEqual(new Set(SKILL_IDS.filter((s) => unitsOf(s).length === 0)));
    expect(taughtBy(['good-gov'], new Map()).pages).toEqual(new Set());
  });
});

describe('questions that cannot be answered from memory', () => {
  const items = [...library().byRef.values()], all: Taught = { pages: new Set(SKILL_IDS), units: new Set(library().units.map((u) => u.unit.id)) };
  it('moves the choices and takes the key and the reasons along', () => {
    const places = new Set<number>(), withWhy = library().units.flatMap((u) => u.pool ?? []).slice(0, 200);
    expect(withWhy.length).toBeGreaterThan(100);
    for (const [n, item] of withWhy.entries()) {
      const next = shuffleChoices(item, createRng(n));
      places.add(next.answer);
      expect(next.choices[next.answer]).toBe(item.choices[item.answer]);
      expect([...next.choices].sort()).toEqual([...item.choices].sort());
      next.choices.forEach((c, i) => { expect(next.why?.[i]).toBe(item.why?.[item.choices.indexOf(c)]); });
    }
    expect(places.size).toBe(4);
  });
  it('leaves generated questions and choices that name the others in place', () => {
    const first = items[0] as Item, named = { ...first, choices: ['ก', 'ข', 'ค', 'ถูกทุกข้อ'] };
    expect(shuffleChoices(named, createRng(1))).toBe(named);
    const made = { ...first, ref: 'gen:x' };
    expect(shuffleChoices(made, createRng(1))).toBe(made);
  });
  it('asks a law fact again through another question on the same fact, the one met longest ago', () => {
    const { facts } = library();
    let changed = 0;
    for (const item of items.filter((i) => i.skill === 'good-gov')) {
      const next = variantOf(item, all, new Map([[item.ref, 0]]), createRng(3));
      if (next === item) continue;
      changed++;
      expect(next.pattern).toBe(item.pattern);
      expect(facts.get(next.ref)?.some((f) => facts.get(item.ref)?.includes(f))).toBe(true);
    }
    expect(changed).toBeGreaterThan(0);
    const grammar = items.filter((i) => i.skill === 'en-grammar'), item = grammar[0] as Item, mates = grammar.filter((i) => i.pattern === item.pattern && i !== item), last = mates.at(-1) as Item;
    const seen = new Map<string, number>([[item.ref, 0], ...mates.map((m, i): [string, number] => [m.ref, i + 1])]);
    expect(variantOf(item, all, seen, createRng(5)).ref).toBe(last.ref);
  });
  it('keeps the question when there is no other, when the others were never taught, and for single words', () => {
    const grammar = items.find((i) => i.skill === 'en-grammar') as Item, word = items.find((i) => i.skill === 'en-vocabulary') as Item;
    expect(variantOf(grammar, { pages: new Set(), units: new Set() }, new Map(), createRng(1))).toBe(grammar);
    expect(variantOf(word, all, new Map(), createRng(1))).toBe(word);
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
    // "Which sentence has a mistake?" may be asked often: the sentences make the question.
    const what = (i: Item): string => [i.stem, i.stimulus?.text ?? '', ...[...i.choices].sort()].join('\n');
    const shown = new Set([...catalog.values()].flat(2).map(what));
    for (const { unit, pool } of units) {
      if (pool === null) continue;
      // Easy questions are left out, so a written unit keeps three rounds of five at least.
      expect(pool.length).toBeGreaterThanOrEqual(GATE_SIZE * 3);
      for (const i of pool) { expect(byRef.has(i.ref)).toBe(false); expect(shown.has(what(i))).toBe(false); expect(i.why).toHaveLength(4); expect(unit.patterns).toContain(i.pattern); }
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

describe('what a lesson points at', () => {
  const POINTS = /(ตาราง|รูป|แผนภาพ|กราฟ)(นี้|ข้างล่าง|ข้างบน|ด้านล่าง|ด้านบน|ต่อไปนี้)/;
  it('is on the screen: a step that speaks of a table or a picture shows one', () => {
    for (const { unit } of everything().units) for (const st of unit.steps) {
      const shows = JSON.stringify(st).includes('"table"') || JSON.stringify(st).includes('"figures"') || 'shape' in st || st.passage !== undefined;
      const said = [...('paragraphs' in st ? st.paragraphs ?? [] : []), ...('list' in st ? st.list ?? [] : []), 'question' in st ? st.question : '', 'task' in st ? st.task.prompt : ''];
      for (const text of said) if (POINTS.test(text)) expect(shows, `${unit.id}: ${text.slice(0, 60)}`).toBe(true);
    }
  });
  it('shows the row a table is worked from, with every number of it in the table', () => {
    let rows = 0;
    for (const { unit } of everything().units) for (const st of unit.steps) {
      if (st.kind !== 'rule') continue;
      for (const p of st.paragraphs ?? []) expect(p, unit.id).not.toMatch(/ตารางนี้มาจากแถว/);
      if (st.row === undefined) continue;
      rows++;
      expect(st.table, unit.id).toBeDefined();
      const table = JSON.stringify(st.table);
      for (const piece of st.row.flatMap((t) => t.split('/'))) expect(table, `${unit.id} ${piece}`).toContain(piece);
    }
    expect(rows).toBeGreaterThanOrEqual(24);
  });
});
