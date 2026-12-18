import type { Item } from '../src/engine/item.ts';
import { newSubjectState } from '../src/engine/learner.ts';
import type { LearnerState } from '../src/engine/readiness.ts';
import type { Catalog } from '../src/engine/select.ts';
import { templatesFor } from '../src/engine/generate.ts';
import { SKILL_IDS, type SkillId } from '../src/engine/taxonomy.ts';
import { MIN_LEVEL, type Level } from '../src/engine/item.ts';

export const newLearner = (): LearnerState => ({ analytical: newSubjectState('analytical'), english: newSubjectState('english'), civics: newSubjectState('civics') });

/** Stand-in bank for skills whose questions are authored, so engine tests do not depend on content. */
export function fakeCatalog(perSkill = 60): Catalog {
  return new Map(SKILL_IDS.filter((s) => templatesFor(s).length === 0).map((skill): [SkillId, Item[][]] => [skill,
    Array.from({ length: perSkill }, (_, i) => [{
      ref: `bank:${skill}-${String(i)}`, skill, pattern: `${skill}.p${String(i % 6)}`, level: ((i % 3) + MIN_LEVEL) as Level,
      stem: `${skill} ${String(i)}`, choices: ['a', 'b', 'c', 'd'], answer: i % 4, steps: ['x'],
    }])]));
}
