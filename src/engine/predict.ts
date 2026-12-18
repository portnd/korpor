import { generateSet, questionKey, templatesFor } from './generate.ts';
import { MIN_LEVEL, type Item } from './item.ts';
import type { Rng } from './rng.ts';
import type { Catalog } from './select.ts';
import type { SkillId } from './taxonomy.ts';

export interface PredictRequest { skill: SkillId; count: number; rng: Rng; catalog: Catalog }

/**
 * Questions like the hardest the exam is expected to ask on a topic, each with its worked solution, hardest first.
 * Written topics give their top two levels; a generated topic draws every method on its top level in turn.
 */
export function predictSet({ skill, count, rng, catalog }: PredictRequest): Item[] {
  const written = catalog.get(skill) ?? [];
  const out: Item[] = [];
  if (written.length > 0) {
    const top = Math.max(...written.flat().map((i) => i.level)), floor = Math.max(MIN_LEVEL, top - 1);
    for (const group of rng.shuffle(written.filter((g) => g.some((i) => i.level >= floor)))) {
      if (out.length >= count) break;
      // A passage keeps its questions together, but only the hard ones are shown.
      out.push(...group.filter((i) => i.level >= floor).slice(0, count - out.length));
    }
  } else {
    const templates = templatesFor(skill);
    const keys = new Set<string>();
    for (let turn = 0, order = rng.shuffle(templates); out.length < count && turn < count * 6 && templates.length > 0; turn++) {
      if (order.length === 0) order = rng.shuffle(templates);
      const template = order.shift();
      if (template === undefined) break;
      const level = Math.max(...template.levels) as Item['level'];
      const item = generateSet(template.id, level, rng.int(1, 2_000_000_000)).find((i) => !keys.has(questionKey(i)));
      if (item === undefined) continue;
      keys.add(questionKey(item));
      out.push(item);
    }
  }
  return [...out].sort((a, b) => b.level - a.level);
}
