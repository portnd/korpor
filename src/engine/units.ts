import { generateSet, metQuestions, numbersIn, questionKey, templatesFor } from './generate.ts';
import type { Item, Level } from './item.ts';
import { nearestLevel, type Seen } from './select.ts';
import type { Rng } from './rng.ts';
import type { SkillId } from './taxonomy.ts';

/** A unit is passed on new questions, never on having been read. */
export const GATE_SIZE = 5;
export const GATE_PASS = 4;
/** One round of practice on a unit. Short, and open again as often as the learner likes. */
export const ROUND_SIZE = 10;
/** Days until the first and the second return. Both use new questions. */
const RETURN_GAPS = [2, 7] as const;
const DAY = 86_400_000;

/** 0 not passed yet, 1 passed once, 2 still known after the first return, 3 kept. */
export type UnitStage = 0 | 1 | 2 | 3;
export interface UnitProgress {
  /** The lesson screen the learner was last on, so they can stop and come back to it. */
  step: number;
  /** Gates failed since the last pass. */
  tries: number;
  stage: UnitStage;
  /** When the unit should come back; null when it waits for nothing. */
  dueAt: Date | null;
}
export const NEW_UNIT: UnitProgress = { step: 0, tries: 0, stage: 0, dueAt: null };
export type UnitStatus = 'new' | 'learning' | 'passed' | 'kept';
export const unitStatus = (p: UnitProgress): UnitStatus =>
  p.stage === 3 ? 'kept' : p.stage > 0 ? 'passed' : p.step > 0 || p.tries > 0 ? 'learning' : 'new';

/** Whether the unit has something for the learner today: a first pass, or a return that has come due. */
export const unitOpen = (p: UnitProgress, endOfDay: Date): boolean =>
  p.stage === 0 ? p.dueAt === null || p.dueAt <= endOfDay : p.stage < 3 && p.dueAt !== null && p.dueAt <= endOfDay;

/** Where a unit opens: on the page the learner left, like a book. A passed unit opens on its status, a failed test on another worked example. */
export const opensAt = (p: UnitProgress, last: number): number | 'again' =>
  p.stage > 0 ? last : p.step >= last || (p.tries > 0 && p.step === 0) ? (p.tries > 0 ? 'again' : last) : p.step;

export interface GateResult { right: number; total: number }
/** A guess that lands is not knowledge, so callers count it as wrong. */
export const gatePassed = (g: GateResult): boolean => g.total >= GATE_SIZE && g.right >= GATE_PASS;

/** Brings a return forward when it would fall on or after the exam. */
function returnAt(now: Date, days: number, exam: Date | null): Date {
  const wanted = now.getTime() + days * DAY;
  return new Date(exam === null ? wanted : Math.max(now.getTime() + DAY, Math.min(wanted, exam.getTime() - DAY)));
}

/** What one finished gate changes. `endOfDay` decides whether a return was due today. */
export function afterGate(p: UnitProgress, g: GateResult, now: Date, endOfDay: Date, exam: Date | null): UnitProgress {
  if (g.total < GATE_SIZE) return p;
  if (p.stage === 0) {
    if (gatePassed(g)) return { ...p, tries: 0, stage: 1, dueAt: returnAt(now, RETURN_GAPS[0], exam) };
    const tries = p.tries + 1;
    // Two misses in a row: the method needs another day, not another five questions.
    return { ...p, tries, dueAt: tries >= 2 ? returnAt(now, 1, null) : null };
  }
  // Extra practice before the date is welcome, but only a return after a gap shows the unit has stayed.
  if (p.stage === 3 || p.dueAt === null || p.dueAt > endOfDay) return p;
  if (!gatePassed(g)) return { ...p, tries: p.tries + 1, stage: 1, dueAt: returnAt(now, RETURN_GAPS[0], exam) };
  return p.stage === 1 ? { ...p, tries: 0, stage: 2, dueAt: returnAt(now, RETURN_GAPS[1], exam) } : { ...p, tries: 0, stage: 3, dueAt: null };
}

/** Questions from a unit's own pool: unseen first, then the ones met longest ago; a passage stays whole. */
export function pickFromPool(pool: readonly Item[], count: number, seen: Seen, rng: Rng): Item[] {
  const groups = new Map<string, Item[]>();
  for (const i of pool) { const key = i.stimulus?.id ?? i.ref; groups.set(key, [...(groups.get(key) ?? []), i]); }
  // `seen` counts answers since the last meeting, so a small number means a fresh memory.
  const freshness = (g: Item[]): number => Math.max(...g.map((i) => { const ago = seen.get(i.ref); return ago === undefined ? 0 : 1 / (1 + ago); }));
  const picked = [...groups.values()].map((g) => ({ g, fresh: freshness(g), tie: rng.next() })).sort((a, b) => a.fresh - b.fresh || a.tie - b.tie).flatMap((x) => x.g).slice(0, count);
  return picked.some((i) => i.stimulus !== undefined) ? picked : picked.sort((a, b) => a.level - b.level);
}

/** A round from the first source that still holds enough unmet questions, topped up from the next. Only when nothing unmet is left do the ones met longest ago come back. */
export function pickFresh(sources: readonly (readonly Item[])[], count: number, seen: Seen, rng: Rng): Item[] {
  const out: Item[] = [];
  for (const source of sources) {
    const left = source.filter((i) => !seen.has(i.ref));
    if (left.length > 0 && out.length < count) out.push(...pickFromPool(left, count - out.length, seen, rng));
  }
  return out.length >= Math.min(count, GATE_SIZE) ? out : pickFromPool(sources.flat(), count, seen, rng);
}

/** One generator a round may draw from, and the methods wanted when it makes several. */
export interface Draw { template?: string | undefined; levels?: readonly Level[] | undefined; patterns?: readonly string[] | undefined }
/** A round that asks every method in turn, so none can be skipped by luck; any question left over goes to one of them at random. */
export function drawRound({ skill, count, draws, seen, rng, printed }: { skill: SkillId; count: number; draws: readonly Draw[]; seen: Seen; rng: Rng; printed?: string }): Item[] {
  const wells = draws.flatMap(({ template, levels, patterns }) => (patterns ?? [undefined]).map((pattern) => ({ ...(template === undefined ? {} : { template }), ...(levels === undefined ? {} : { levels }), ...(pattern === undefined ? {} : { pattern }) })));
  const turns = rng.shuffle(wells), out: Item[] = [], met = new Map(seen);
  for (const [i, well] of turns.entries()) {
    const got = drawGenerated({ skill, count: Math.ceil((count - out.length) / (turns.length - i)), ...well, seen: met, rng, ...(printed === undefined ? {} : { printed }) });
    got.forEach((g) => met.set(g.ref, 0));
    out.push(...got);
  }
  return out;
}

export interface DrawRequest { skill: SkillId; count: number; levels?: readonly Level[]; template?: string; pattern?: string; difficulty?: number; seen: Seen; rng: Rng;
  /** Text of the lesson. A question whose numbers stand in it was worked there already. */
  printed?: string }
const MAX_TRIES = 600;
/** Draws after which a level that has not shown the wanted method once is taken not to have it. */
const GIVE_UP_AFTER = 12;
/** Fresh generated questions on chosen levels, or on one method. */
export function drawGenerated({ skill, count, levels, template: only, pattern, difficulty, seen, rng, printed }: DrawRequest): Item[] {
  const out: Item[] = [], met = metQuestions(skill, seen.keys()), shown = numbersIn(printed ?? '');
  const worked = (i: Item): boolean => { const n = numbersIn(i.stem); return n.trim().split(' ').length >= 3 && shown.includes(n); };
  const all = templatesFor(skill).filter((t) => only === undefined || t.id === only);
  // A template that lists the method is enough; the ones without a list are tried only when none does.
  const listed = pattern === undefined ? all : all.filter((t) => t.patterns?.includes(pattern));
  const templates = listed.length > 0 ? listed : all.filter((t) => t.patterns === undefined);
  /** How often a level of a template was drawn without showing the method asked for. A level that never does is left alone. */
  const misses = new Map<string, number>();
  for (let i = 0; out.length < count && i < MAX_TRIES && templates.length > 0; i++) {
    const template = rng.pick(templates);
    const shows = pattern === undefined ? undefined : template.shownOn?.[pattern];
    const allowed = template.levels.filter((l) => levels?.includes(l) !== false && shows?.includes(l) !== false);
    const having = allowed.filter((l) => (misses.get(`${template.id} ${String(l)}`) ?? 0) < GIVE_UP_AFTER), open = having.length > 0 ? having : allowed;
    if (open.length === 0) continue;
    // A method may exist only on some levels, so the search widens when the fitting level yields nothing.
    const level = difficulty === undefined || i % 4 === 3 ? rng.pick(open) : nearestLevel(open, difficulty);
    // A method with few different questions runs out of new ones; then one met before is better than none.
    const strict = i < MAX_TRIES / 2;
    const set = generateSet(template.id, level, rng.int(1, 2_000_000_000)), drawn = `${template.id} ${String(level)}`;
    if (pattern !== undefined) misses.set(drawn, set.some((i) => i.pattern === pattern) ? -Infinity : (misses.get(drawn) ?? 0) + 1);
    for (const item of set) {
      const key = questionKey(item);
      if (out.length >= count || (pattern !== undefined && item.pattern !== pattern) || seen.has(item.ref) || out.some((o) => questionKey(o) === key)) continue;
      if (!strict || (!met.has(key) && !worked(item))) out.push(item);
    }
  }
  return out;
}
