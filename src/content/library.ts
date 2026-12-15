import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Item } from '../engine/item.ts';
import type { Catalog } from '../engine/select.ts';
import type { SkillId } from '../engine/taxonomy.ts';
import { rebuild } from '../engine/generate.ts';
import { bankFileSchema, lessonSchema, type Lesson } from './schema.ts';

const ROOT = join(process.cwd(), 'src/content');
const readAll = (folder: string): unknown[] =>
  readdirSync(join(ROOT, folder)).filter((n) => n.endsWith('.json')).sort().map((n) => JSON.parse(readFileSync(join(ROOT, folder, n), 'utf8')) as unknown);

interface Library { catalog: Catalog; byRef: ReadonlyMap<string, Item>; lessons: ReadonlyMap<SkillId, Lesson>; size: number }

function load(): Library {
  const byRef = new Map<string, Item>();
  const groups = new Map<SkillId, Map<string, Item[]>>();
  for (const file of readAll('bank').map((f) => bankFileSchema.parse(f))) {
    const stimuli = new Map(file.stimuli.map((s) => [s.id, s]));
    for (const q of file.items) {
      const item: Item = {
        ref: `bank:${q.id}`, skill: q.skill, pattern: q.pattern, level: q.level, stem: q.stem, choices: q.choices, answer: q.answer, steps: q.steps,
        stimulus: q.stimulusId === undefined ? undefined : stimuli.get(q.stimulusId), trap: q.trap, source: q.source,
      };
      byRef.set(item.ref, item);
      const own = groups.get(q.skill) ?? new Map<string, Item[]>();
      const key = q.stimulusId ?? q.id;
      own.set(key, [...(own.get(key) ?? []), item]);
      groups.set(q.skill, own);
    }
  }
  const catalog: Catalog = new Map([...groups].map(([skill, g]) => [skill, [...g.values()]]));
  const lessons = new Map(readAll('lessons').map((l) => lessonSchema.parse(l)).map((l) => [l.skill, l]));
  return { catalog, byRef, lessons, size: byRef.size };
}

let cache: Library | undefined;
/** Content is read once per process and validated as it loads; a bad file stops the start-up. */
export const library = (): Library => (process.env.NODE_ENV === 'production' ? (cache ??= load()) : load());
export const itemByRef = (ref: string): Item | null => library().byRef.get(ref) ?? rebuild(ref);
