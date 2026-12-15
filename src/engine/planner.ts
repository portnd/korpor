import type { Blueprint } from './blueprint.ts';
import { abilityOf, type SubjectState } from './learner.ts';
import { subjectReadiness, type LearnerState } from './readiness.ts';
import { SKILLS, SUBJECT_IDS, type SkillId } from './taxonomy.ts';

export interface SkillValue { skill: SkillId; score: number; reason: 'raises-pass' | 'find-level' }

/** Rough ability gain from one well-explained question; only relative sizes matter to the ranking. */
const GAIN_PER_QUESTION = 0.06;
const REVIEW_SECONDS = 35;
const KNOWN_ENOUGH = 6;

/**
 * Ranks skills by how much an extra minute of study raises the log-chance of passing the whole
 * exam. The log keeps a failing subject on top even when its chance is close to zero, which is
 * right: a high total is worthless if one subject misses its mark.
 */
export function rankSkills(learner: LearnerState, blueprint: Blueprint): SkillValue[] {
  const out: SkillValue[] = [];
  for (const subject of SUBJECT_IDS) {
    const state: SubjectState = learner[subject], plan = blueprint.subjects[subject];
    const floor = 1e-6;
    const base = Math.log(Math.max(floor, subjectReadiness(state, plan).pass));
    const zBase = zOf(state, plan);
    for (const { skill } of plan.skills) {
      const minutes = (SKILLS[skill].paceSeconds + REVIEW_SECONDS) / 60;
      const lifted = subjectReadiness(state, plan, { skill, by: GAIN_PER_QUESTION });
      // Far below the pass mark the probability saturates, so fall back on the margin itself.
      const gain = Math.max(Math.log(Math.max(floor, lifted.pass)) - base, 0) || Math.max(0, (zLift(lifted) - zBase) * 3);
      const unsure = Math.max(0, 1 - (state.answered[skill] ?? 0) / KNOWN_ENOUGH) * abilityOf(state, skill).variance;
      out.push({ skill, score: (gain / minutes) * (1 + unsure), reason: unsure > 0.4 ? 'find-level' : 'raises-pass' });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}
const zLift = (r: { expected: number; need: number; sd: number }): number => (r.expected - r.need + 0.5) / r.sd;
const zOf = (state: SubjectState, plan: Blueprint['subjects']['analytical']): number => zLift(subjectReadiness(state, plan));

/** Two or three focus skills for today, never all from one subject when another also needs work. */
export function focusSkills(ranked: SkillValue[], count: number): SkillValue[] {
  const chosen: SkillValue[] = [];
  for (const v of ranked) {
    if (chosen.length === count) break;
    const sameSubject = chosen.filter((c) => SKILLS[c.skill].subject === SKILLS[v.skill].subject).length;
    if (sameSubject >= Math.max(1, count - 1)) continue;
    chosen.push(v);
  }
  return chosen;
}
