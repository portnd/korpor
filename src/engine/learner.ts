import { sigmoid, expectedSigmoid } from './stats.ts';
import { ALL_SKILL_IDS, SKILLS, type SkillId, type SubjectId } from './taxonomy.ts';

/**
 * Ability model. Within a subject, ability on a skill is `general + specific(skill)`.
 * The two parts are estimated jointly, so an answer about percentages also says a little about
 * ratios, and a skill nobody has tried yet starts from the learner's overall level.
 * `mean` and `cov` are ordered [general, ...skills].
 */
export interface SubjectState {
  subject: SubjectId;
  skills: SkillId[];
  mean: number[];
  cov: number[][];
  answered: Partial<Record<SkillId, number>>;
}

/** `guess` means the learner told us they did not know, whatever option they landed on. */
export type Outcome = 'correct' | 'wrong' | 'guess';

export const CHANCE = 0.25;
const GENERAL_VARIANCE = 1;
const SPECIFIC_VARIANCE = 0.5;
/** Ability moves while people study, so old evidence slowly loses weight. */
const DRIFT_PER_ANSWER = 0.005;
const MAX_SPECIFIC_VARIANCE = 1.2;

const get = (list: readonly number[], i: number): number => list[i] ?? 0;

export function newSubjectState(subject: SubjectId): SubjectState {
  // Hidden topics keep their place, so saved states and answers given before a topic was hidden still fit.
  const skills = ALL_SKILL_IDS.filter((id) => SKILLS[id].subject === subject);
  const size = skills.length + 1;
  return {
    subject, skills,
    mean: Array.from({ length: size }, () => 0),
    cov: Array.from({ length: size }, (_, i) =>
      Array.from({ length: size }, (_, j) => (i !== j ? 0 : i === 0 ? GENERAL_VARIANCE : SPECIFIC_VARIANCE))),
    answered: {},
  };
}

export interface Ability { mean: number; variance: number }

export function abilityOf(state: SubjectState, skill: SkillId): Ability {
  const k = state.skills.indexOf(skill) + 1;
  if (k === 0) throw new Error(`${skill} is not in ${state.subject}`);
  const c = state.cov;
  return {
    mean: get(state.mean, 0) + get(state.mean, k),
    variance: get(c[0] ?? [], 0) + get(c[k] ?? [], k) + 2 * get(c[0] ?? [], k),
  };
}

export const chanceCorrect = (a: Ability, difficulty: number): number =>
  CHANCE + (1 - CHANCE) * expectedSigmoid(a.mean - difficulty, a.variance);

function likelihood(theta: number, difficulty: number, outcome: Outcome): number {
  const knows = sigmoid(theta - difficulty);
  if (outcome === 'correct') return CHANCE + (1 - CHANCE) * knows;
  return outcome === 'wrong' ? (1 - CHANCE) * (1 - knows) : 1 - knows;
}

/** Mean and variance of ability after one answer, by direct numerical integration. */
export function posterior(prior: Ability, difficulty: number, outcome: Outcome): Ability {
  const sd = Math.sqrt(prior.variance), n = 80;
  let z = 0, m = 0, s = 0;
  for (let i = 0; i <= n; i++) {
    const u = -5 + (10 * i) / n, theta = prior.mean + sd * u;
    const w = Math.exp((-u * u) / 2) * likelihood(theta, difficulty, outcome);
    z += w; m += w * theta; s += w * theta * theta;
  }
  const mean = m / z;
  return { mean, variance: Math.max(1e-3, s / z - mean * mean) };
}

export function observe(state: SubjectState, skill: SkillId, difficulty: number, outcome: Outcome): SubjectState {
  const k = state.skills.indexOf(skill) + 1;
  const cov = state.cov.map((r) => [...r]);
  const own = cov[k];
  if (k === 0 || own === undefined) throw new Error(`${skill} is not in ${state.subject}`);
  own[k] = Math.min(MAX_SPECIFIC_VARIANCE, get(own, k) + DRIFT_PER_ANSWER);

  const prior = abilityOf({ ...state, cov }, skill);
  const after = posterior(prior, difficulty, outcome);
  const gain = state.mean.map((_, i) => (get(cov[i] ?? [], 0) + get(cov[i] ?? [], k)) / prior.variance);
  const shift = after.mean - prior.mean, shrink = prior.variance - after.variance;
  return {
    ...state,
    mean: state.mean.map((m, i) => m + get(gain, i) * shift),
    cov: cov.map((r, i) => r.map((c, j) => c - get(gain, i) * get(gain, j) * shrink)),
    answered: { ...state.answered, [skill]: (state.answered[skill] ?? 0) + 1 },
  };
}

/** Difficulty whose chance of success is `target`: about as often wrong as right, so every set stretches the learner. */
export function difficultyFor(ability: Ability, target = 0.6): number {
  const knows = Math.min(0.98, Math.max(0.02, (target - CHANCE) / (1 - CHANCE)));
  return ability.mean - Math.log(knows / (1 - knows));
}

export type Mastery = 'new' | 'building' | 'close' | 'strong';
/** Reported on typical exam difficulty; "strong" also needs enough answers to be believable. */
export function masteryOf(state: SubjectState, skill: SkillId): { label: Mastery; expected: number; answered: number } {
  const ability = abilityOf(state, skill), expected = chanceCorrect(ability, 0), answered = state.answered[skill] ?? 0;
  const cautious = CHANCE + (1 - CHANCE) * sigmoid(ability.mean - Math.sqrt(ability.variance));
  const label = answered === 0 ? 'new' : expected >= 0.8 && cautious >= 0.72 && answered >= 12 ? 'strong' : expected >= 0.65 ? 'close' : 'building';
  return { label, expected, answered };
}
