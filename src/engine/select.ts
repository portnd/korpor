import { drawCounts, QUESTIONS, type Blueprint, type Forecast } from './blueprint.ts';
import { generateSet, metQuestions, questionKey, templatesFor } from './generate.ts';
import { levelToDifficulty, type Item, type Level } from './item.ts';
import { abilityOf, difficultyFor } from './learner.ts';
import type { LearnerState } from './readiness.ts';
import type { Rng } from './rng.ts';
import { SKILL_IDS, SKILLS, SUBJECT_IDS, type SkillId, type SubjectId } from './taxonomy.ts';

/** Authored questions, grouped so that questions about one passage stay together. */
export type Catalog = ReadonlyMap<SkillId, readonly (readonly Item[])[]>;
/** Question references this learner has met, with how many answers ago. */
export type Seen = ReadonlyMap<string, number>;

export const nearestLevel = (levels: readonly Level[], difficulty: number): Level =>
  [...levels].sort((a, b) => Math.abs(levelToDifficulty(a) - difficulty) - Math.abs(levelToDifficulty(b) - difficulty))[0] ?? 3;

const average = (list: number[]): number => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);

export interface PickRequest { skill: SkillId; count: number; difficulty: number; seen: Seen; rng: Rng; catalog: Catalog; spread?: number }

/** Questions on one skill near a difficulty: unseen first, patterns varied, passages kept whole. */
export function pickItems({ skill, count, difficulty, seen, rng, catalog, spread = 0.5 }: PickRequest): Item[] {
  const out: Item[] = [], used = new Map<string, number>();
  const authored = catalog.get(skill) ?? [];
  if (authored.length > 0) {
    const pool = authored.map((group) => ({ group, jitter: rng.next() * spread }));
    while (out.length < count && pool.length > 0) {
      const cost = ({ group, jitter }: (typeof pool)[number]): number => {
        const met = group.map((i) => seen.get(i.ref)).filter((n) => n !== undefined);
        const repeat = met.length === 0 ? 0 : 4 + 40 / (1 + Math.min(...met) / 10);
        const samePattern = average(group.map((i) => used.get(i.pattern) ?? 0));
        return Math.abs(average(group.map((i) => levelToDifficulty(i.level))) - difficulty) + jitter + repeat + samePattern * 0.8 + Math.max(0, group.length - (count - out.length)) * 0.5;
      };
      pool.sort((a, b) => cost(a) - cost(b));
      for (const item of pool.shift()?.group ?? []) {
        if (out.length >= count) break;
        out.push(item);
        used.set(item.pattern, (used.get(item.pattern) ?? 0) + 1);
      }
    }
    return out;
  }
  const templates = templatesFor(skill);
  if (templates.length === 0) return [];
  // Some templates draw one level only. Those more than about a level further off than the best would swamp the round, so they wait.
  const miss = (t: (typeof templates)[number]): number => Math.abs(levelToDifficulty(nearestLevel(t.levels, difficulty)) - difficulty);
  const best = Math.min(...templates.map(miss)), near = templates.filter((t) => miss(t) - best <= 1);
  const met = metQuestions(skill, seen.keys());
  let order: typeof near = [];
  for (let turn = 0; out.length < count && turn < count * 6; turn++) {
    if (order.length === 0) order = rng.shuffle(near).sort((a, b) => miss(a) - miss(b));
    const template = order.shift();
    if (template === undefined) break;
    const level = nearestLevel(template.levels, difficulty + (rng.next() - 0.5) * 2 * spread);
    for (const item of generateSet(template.id, level, rng.int(1, 2_000_000_000))) {
      if (out.length >= count) break;
      const key = questionKey(item);
      // The second half of the turns takes a question met before rather than come back short.
      if (!seen.has(item.ref) && !out.some((o) => questionKey(o) === key) && (turn >= count * 3 || !met.has(key))) out.push(item);
    }
  }
  return out;
}

/** Keeps questions that share a passage, table or condition set next to each other. */
function groupByStimulus(items: readonly Item[]): Item[][] {
  const groups = new Map<string, Item[]>();
  for (const i of items) {
    const key = i.stimulus?.id ?? i.ref;
    groups.set(key, [...(groups.get(key) ?? []), i]);
  }
  return [...groups.values()];
}

/** Mixes skills so neighbouring questions need different methods (interleaving). */
export function interleave(bySkill: readonly Item[][]): Item[] {
  const queues = bySkill.map(groupByStimulus).filter((q) => q.length > 0);
  const out: Item[] = [];
  while (queues.some((q) => q.length > 0)) for (const q of queues) out.push(...(q.shift() ?? []));
  return out;
}

export interface PracticeRequest { skills: SkillId[]; count: number; learner: LearnerState; seen: Seen; rng: Rng; catalog: Catalog }

export function buildPractice({ skills, count, learner, seen, rng, catalog }: PracticeRequest): Item[] {
  const share = Math.ceil(count / skills.length);
  const sets = skills.map((skill) => pickItems({
    skill, count: share, seen, rng, catalog,
    difficulty: difficultyFor(abilityOf(learner[SKILLS[skill].subject], skill)),
  }));
  return interleave(sets).slice(0, count);
}

export const DIAGNOSTIC_LENGTH: Record<SubjectId, number> = { analytical: 13, english: 6, civics: 6 };
export const DIAGNOSTIC_TOTAL = SUBJECT_IDS.reduce((s, x) => s + DIAGNOSTIC_LENGTH[x], 0);

/**
 * Next question of the first check: the skill whose uncertainty matters most to the score,
 * at the difficulty that says most about the learner. Null when the check is complete.
 */
export function nextDiagnostic(learner: LearnerState, blueprint: Blueprint, asked: readonly SkillId[], rng: Rng, catalog: Catalog): Item | null {
  const progress = SUBJECT_IDS.map((s) => ({ s, done: asked.filter((a) => SKILLS[a].subject === s).length / DIAGNOSTIC_LENGTH[s] }));
  const next = progress.filter((p) => p.done < 1).sort((a, b) => a.done - b.done)[0];
  if (next === undefined) return null;
  const state = learner[next.s];
  const ranked = blueprint.subjects[next.s].skills
    .map(({ skill, mean }) => ({ skill, value: (mean * Math.sqrt(abilityOf(state, skill).variance)) / (1 + 2 * asked.filter((a) => a === skill).length) }))
    .sort((a, b) => b.value - a.value);
  for (const { skill } of ranked) {
    const [item] = pickItems({ skill, count: 1, difficulty: abilityOf(state, skill).mean, seen: new Map(), rng, catalog, spread: 0.3 });
    if (item !== undefined) return item;
  }
  return null;
}

/** Difficulty mix of a full paper. No official figure exists, so it is centred on level 3. */
const PAPER_LEVELS: readonly Level[] = [1, 2, 2, 3, 3, 3, 3, 4, 4, 5];

export function buildMock(forecast: Forecast, seen: Seen, rng: Rng, catalog: Catalog): Item[] {
  return SUBJECT_IDS.flatMap((subject) => {
    const counts = drawCounts(forecast[subject], QUESTIONS[subject], rng);
    const questions = [...counts].flatMap(([topic, n]) => {
      if (n === 0) return [];
      const members = rng.shuffle(SKILL_IDS.filter((s) => SKILLS[s].topic === topic));
      const picked: Item[] = [];
      members.forEach((skill, i) => {
        const share = Math.floor(n / members.length) + (i < n % members.length ? 1 : 0);
        // Two draws at different difficulties give each topic both routine and demanding questions.
        const first = Math.ceil(share / 2);
        for (const part of [first, share - first]) {
          if (part === 0) continue;
          const taken = new Map([...seen, ...picked.map((p): [string, number] => [p.ref, 0])]);
          picked.push(...pickItems({ skill, count: part, difficulty: levelToDifficulty(rng.pick(PAPER_LEVELS)), seen: taken, rng, catalog }));
        }
      });
      return picked;
    });
    return questions;
  });
}

export const hasContent = (skill: SkillId, catalog: Catalog): boolean =>
  (catalog.get(skill)?.length ?? 0) > 0 || templatesFor(skill).length > 0;
