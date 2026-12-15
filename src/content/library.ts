import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Item } from '../engine/item.ts';
import type { Catalog } from '../engine/select.ts';
import type { SkillId } from '../engine/taxonomy.ts';
import { rebuild } from '../engine/generate.ts';
import { bankFileSchema, lessonSchema, unitSchema, type BankFile, type Lesson, type Unit } from './schema.ts';

const ROOT = join(process.cwd(), 'src/content');
const readAll = (folder: string): unknown[] =>
  readdirSync(join(ROOT, folder)).filter((n) => n.endsWith('.json')).sort().map((n) => JSON.parse(readFileSync(join(ROOT, folder, n), 'utf8')) as unknown);

interface Library { catalog: Catalog; byRef: ReadonlyMap<string, Item>; lessons: ReadonlyMap<SkillId, Lesson>; units: readonly LoadedUnit[]; size: number }
/** A unit with its gate questions ready to serve; `pool` is null when a generator supplies them. */
export interface LoadedUnit { unit: Unit; pool: Item[] | null }

/** Written questions as the engine uses them. */
function toItems(file: BankFile, prefix: string): { key: string; item: Item }[] {
  const stimuli = new Map(file.stimuli.map((s) => [s.id, s]));
  return file.items.map((q) => ({
    key: q.stimulusId ?? q.id,
    item: {
      ref: `${prefix}:${q.id}`, skill: q.skill, pattern: q.pattern, level: q.level, stem: q.stem, choices: q.choices, answer: q.answer, steps: q.steps,
      stimulus: q.stimulusId === undefined ? undefined : stimuli.get(q.stimulusId), trap: q.trap, why: q.why, source: q.source,
    },
  }));
}

function load(): Library {
  const byRef = new Map<string, Item>();
  const groups = new Map<SkillId, Map<string, Item[]>>();
  for (const file of readAll('bank').map((f) => bankFileSchema.parse(f))) {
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
  return { catalog, byRef, lessons, units, size: byRef.size };
}

/** Changes whenever a content file is added, removed or saved. */
export const contentStamp = (): string => ['bank', 'lessons', 'units'].flatMap((folder) =>
  readdirSync(join(ROOT, folder)).filter((n) => n.endsWith('.json')).map((n) => `${n}${String(statSync(join(ROOT, folder, n)).mtimeMs)}`)).join();

let cache: { stamp: string; library: Library } | undefined;
/** Content is read and validated once; a bad file stops the start-up. While developing it is read again only after a file changes, because one page asks for it dozens of times. */
export function library(): Library {
  const stamp = process.env.NODE_ENV === 'production' ? '' : contentStamp();
  if (cache?.stamp !== stamp) cache = { stamp, library: load() };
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
/** The unit that teaches this question: the one tested with the same generator, else by method and, for a generated topic, level. */
export function unitFor(item: Pick<Item, 'ref' | 'skill' | 'pattern' | 'level'>, units: readonly LoadedUnit[]): Unit | undefined {
  const all = units.map((u) => u.unit).filter((u) => u.skill === item.skill && u.patterns.includes(item.pattern));
  return all.find((u) => 'levels' in u.gate && u.gate.template !== undefined && item.ref.startsWith(`gen:${u.gate.template}:`))
    ?? all.find((u) => !('levels' in u.gate) || u.gate.levels.includes(item.level));
}
export const unitById = (id: string): LoadedUnit | null => library().units.find((u) => u.unit.id === id) ?? null;
