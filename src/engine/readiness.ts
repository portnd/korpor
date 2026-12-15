import type { Blueprint } from './blueprint.ts';
import { abilityOf, CHANCE, type SubjectState } from './learner.ts';
import { expectedSigmoid, normalCdf } from './stats.ts';
import { SUBJECT_IDS, type SkillId, type SubjectId } from './taxonomy.ts';

export interface SubjectReadiness { expected: number; sd: number; need: number; total: number; pass: number }
export interface Readiness { subjects: Record<SubjectId, SubjectReadiness>; pass: number }
export type LearnerState = Record<SubjectId, SubjectState>;

/** Spread of difficulty between questions inside a real paper (logits²). */
const ITEM_VARIANCE = 0.64;

/**
 * Probability of clearing one subject. The score is a sum over questions whose count per topic,
 * difficulty and the learner's ability are all uncertain; a normal approximation with every
 * variance source included is accurate at 25–50 questions (checked against simulation in tests).
 */
export function subjectReadiness(
  state: SubjectState, blueprint: Blueprint['subjects'][SubjectId], nudge?: { skill: SkillId; by: number },
): SubjectReadiness {
  const parts = blueprint.skills.map(({ skill, mean: n, variance }) => {
    const a = abilityOf(state, skill);
    const m = a.mean + (nudge?.skill === skill ? nudge.by : 0);
    const p = CHANCE + (1 - CHANCE) * expectedSigmoid(m, a.variance + ITEM_VARIANCE);
    const h = 0.05;
    const slope = ((1 - CHANCE) * (expectedSigmoid(m + h, ITEM_VARIANCE) - expectedSigmoid(m - h, ITEM_VARIANCE))) / (2 * h);
    return { skill, n, variance, p, slope };
  });
  const expected = parts.reduce((s, x) => s + x.n * x.p, 0);
  const overall = expected / blueprint.total;
  const size = state.mean.length;
  const weight = Array.from({ length: size }, () => 0);
  let spread = 0;
  for (const x of parts) {
    spread += x.n * x.p * (1 - x.p) + x.variance * (x.p - overall) ** 2;
    const k = state.skills.indexOf(x.skill) + 1;
    weight[0] = (weight[0] ?? 0) + x.n * x.slope;
    weight[k] = (weight[k] ?? 0) + x.n * x.slope;
  }
  for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) spread += (weight[i] ?? 0) * (weight[j] ?? 0) * (state.cov[i]?.[j] ?? 0);
  const sd = Math.sqrt(spread);
  return { expected, sd, need: blueprint.need, total: blueprint.total, pass: normalCdf((expected - (blueprint.need - 0.5)) / sd) };
}

export function readiness(learner: LearnerState, blueprint: Blueprint): Readiness {
  const subjects = Object.fromEntries(SUBJECT_IDS.map((s) => [s, subjectReadiness(learner[s], blueprint.subjects[s])])) as Record<SubjectId, SubjectReadiness>;
  // Every subject must be passed in the same sitting, so the chances multiply.
  return { subjects, pass: SUBJECT_IDS.reduce((p, s) => p * subjects[s].pass, 1) };
}
