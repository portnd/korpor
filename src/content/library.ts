import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Item } from '../engine/item.ts';
import type { Catalog } from '../engine/select.ts';
import type { SkillId } from '../engine/taxonomy.ts';
import type { Draw } from '../engine/units.ts';
import { rebuild } from '../engine/generate.ts';
import { bankFileSchema, lessonSchema, unitSchema, type BankFile, type Lesson, type Unit } from './schema.ts';

const ROOT = join(process.cwd(), 'src/content');
const readAll = (folder: string): unknown[] =>
  readdirSync(join(ROOT, folder)).filter((n) => n.endsWith('.json')).sort().map((n) => JSON.parse(readFileSync(join(ROOT, folder, n), 'utf8')) as unknown);

interface Library { catalog: Catalog; byRef: ReadonlyMap<string, Item>; lessons: ReadonlyMap<SkillId, Lesson>; units: readonly LoadedUnit[]; size: number;
  /** The verified facts each practice question rests on. */
  facts: ReadonlyMap<string, readonly string[]> }
/** A unit with its gate questions ready to serve; `pool` is null when a generator supplies them. */
export interface LoadedUnit { unit: Unit; pool: Item[] | null }

/** Written questions as the engine uses them. */
function toItems(file: BankFile, prefix: string): { key: string; item: Item }[] {
  const stimuli = new Map(file.stimuli.map((s) => [s.id, s]));
  return file.items.map((q) => ({
    key: q.stimulusId ?? q.id,
    item: {
      ref: `${prefix}:${q.id}`, skill: q.skill, pattern: q.pattern, level: q.level, stem: q.stem, choices: q.choices, answer: q.answer, steps: q.steps,
      stimulus: q.stimulusId === undefined ? undefined : stimuli.get(q.stimulusId), trap: q.trap, why: q.why, source: q.source, unit: q.unit,
    },
  }));
}

function load(): Library {
  const byRef = new Map<string, Item>();
  const groups = new Map<SkillId, Map<string, Item[]>>(), facts = new Map<string, readonly string[]>();
  for (const file of readAll('bank').map((f) => bankFileSchema.parse(f))) {
    for (const q of file.items) if (q.factIds !== undefined) facts.set(`bank:${q.id}`, q.factIds);
    for (const { key, item } of toItems(file, 'bank')) {
      byRef.set(item.ref, item);
      const own = groups.get(item.skill) ?? new Map<string, Item[]>();
      own.set(key, [...(own.get(key) ?? []), item]);
      groups.set(item.skill, own);
    }
  }
  const catalog: Catalog = new Map([...groups].map(([skill, g]) => [skill, [...g.values()]]));
  const lessons = new Map(readAll('lessons').map((l) => lessonSchema.parse(l)).map((l) => [l.skill, l]));
  const units = readAll('units').map((u) => unitSchema.parse(u)).sort((a, b) => a.order - b.order)
    .map((unit): LoadedUnit => ({ unit, pool: 'items' in unit.gate ? toItems(unit.gate, 'unit').map((x) => x.item) : null }));
  return { catalog, byRef, lessons, units, size: byRef.size, facts };
}

/** Changes whenever a content file is added, removed or saved. */
export const contentStamp = (): string => ['bank', 'lessons', 'units'].flatMap((folder) =>
  readdirSync(join(ROOT, folder)).filter((n) => n.endsWith('.json')).map((n) => `${n}${String(statSync(join(ROOT, folder, n)).mtimeMs)}`)).join();

const LOOK_AGAIN_MS = 500;
let cache: { stamp: string; library: Library; looked: number } | undefined;
/**
 * Content is read and validated once; a bad file stops the start-up. While developing it is read again only after a file changes.
 * One page asks for it hundreds of times, so the folders are looked at no more than twice a second.
 */
export function library(): Library {
  if (cache !== undefined && (process.env.NODE_ENV === 'production' || performance.now() - cache.looked < LOOK_AGAIN_MS)) return cache.library;
  const stamp = process.env.NODE_ENV === 'production' ? '' : contentStamp();
  cache = { stamp, library: cache?.stamp === stamp ? cache.library : load(), looked: performance.now() };
  return cache.library;
}
export const itemByRef = (ref: string): Item | null => library().byRef.get(ref) ?? rebuild(ref);
export const unitsOf = (skill: SkillId): readonly LoadedUnit[] => library().units.filter((u) => u.unit.skill === skill);
/** Where a unit stands in its topic, counted from one. */
export function unitPlace(id: string): { skill: SkillId; n: number; total: number; next: Unit | null } | null {
  const unit = unitById(id)?.unit;
  if (unit === undefined) return null;
  const all = unitsOf(unit.skill), i = all.findIndex((u) => u.unit.id === id);
  return { skill: unit.skill, n: i + 1, total: all.length, next: all[i + 1]?.unit ?? null };
}
/** Where a unit's generated questions come from; empty when they are written. */
/** The text of a lesson, so that its worked questions are not asked again as new ones. */
export const printedIn = (unit: Unit): string => JSON.stringify(unit.steps);
export const drawsOf = ({ gate }: Unit): Draw[] => ('draws' in gate ? gate.draws : 'levels' in gate ? [{ levels: gate.levels, template: gate.template }] : []);
const makes = (d: Draw, item: Pick<Item, 'ref' | 'pattern' | 'level'>): boolean =>
  item.ref.startsWith(`gen:${d.template ?? ''}:`) && (d.patterns === undefined ? true : d.patterns.includes(item.pattern) && (d.levels?.includes(item.level) ?? true));
/** The unit that teaches this question: the one it names, the one tested with the same generator, else by method and, for a generated topic, level. */
export function unitFor(item: Pick<Item, 'ref' | 'skill' | 'pattern' | 'level' | 'unit'>, units: readonly LoadedUnit[]): Unit | undefined {
  const named = item.unit === undefined ? undefined : units.find((u) => u.unit.id === item.unit);
  if (named !== undefined) return named.unit;
  const all = units.map((u) => u.unit).filter((u) => u.skill === item.skill && u.patterns.includes(item.pattern));
  return all.find((u) => drawsOf(u).some((d) => d.template !== undefined && makes(d, item)))
    ?? all.find((u) => 'items' in u.gate || ('levels' in u.gate && u.gate.levels.includes(item.level)));
}
/** Practice questions on one unit; its test questions are never among them. */
export function practiceOf(unit: Unit): Item[] {
  const units = unitsOf(unit.skill);
  return (library().catalog.get(unit.skill) ?? []).flat().filter((i) => unitFor(i, units) === unit);
}
export const unitById = (id: string): LoadedUnit | null => library().units.find((u) => u.unit.id === id) ?? null;
