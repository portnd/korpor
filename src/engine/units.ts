import { generateSet, templatesFor } from './generate.ts';
import type { Item, Level } from './item.ts';
import { nearestLevel, type Seen } from './select.ts';
import type { Rng } from './rng.ts';
import type { SkillId } from './taxonomy.ts';

/** A unit is passed on new questions, never on having been read. */
export const GATE_SIZE = 5;
export const GATE_PASS = 4;
/** Days until the first and the second return. Both use new questions. */
const RETURN_GAPS = [2, 7] as const;
const DAY = 86_400_000;

/** 0 not passed yet, 1 passed once, 2 still known after the first return, 3 kept. */
export type UnitStage = 0 | 1 | 2 | 3;
export interface UnitProgress {
  /** Last lesson screen reached, so a learner can stop and come back. */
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

export interface DrawRequest { skill: SkillId; count: number; levels?: readonly Level[]; template?: string; pattern?: string; difficulty?: number; seen: Seen; rng: Rng }
const MAX_TRIES = 600;
/** Fresh generated questions on chosen levels, or on one method. */
export function drawGenerated({ skill, count, levels, template: only, pattern, difficulty, seen, rng }: DrawRequest): Item[] {
  const out: Item[] = [];
  const templates = templatesFor(skill).filter((t) => only === undefined || t.id === only);
  for (let i = 0; out.length < count && i < MAX_TRIES && templates.length > 0; i++) {
    const template = rng.pick(templates);
    const open = levels === undefined ? template.levels : template.levels.filter((l) => levels.includes(l));
    if (open.length === 0) continue;
    // A method may exist only on some levels, so the search widens when the fitting level yields nothing.
    const level = difficulty === undefined || i % 4 === 3 ? rng.pick(open) : nearestLevel(open, difficulty);
    for (const item of generateSet(template.id, level, rng.int(1, 2_000_000_000)))
      if (out.length < count && (pattern === undefined || item.pattern === pattern) && !seen.has(item.ref) && !out.some((o) => o.stem === item.stem && o.stimulus?.text === item.stimulus?.text)) out.push(item);
  }
  return out;
}
