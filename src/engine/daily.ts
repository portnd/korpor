import { DIAGNOSTIC_TOTAL } from './select.ts';
import { focusSkills, type SkillValue } from './planner.ts';
import { SKILLS, type SkillId } from './taxonomy.ts';

/** `today`: what was just taught. `mix`: several topics taught before. Plans saved before December 2026 hold the other two. */
export type PracticeWhy = 'today' | 'mix' | 'raises-pass' | 'find-level';
/** `since` marks work added after the first plan was done: only sessions started from then on count for it. */
export type PlanStep =
  | { kind: 'diagnostic'; minutes: number; count: number }
  | { kind: 'review'; minutes: number; count: number; since?: string }
  | { kind: 'lesson'; minutes: number; skill: SkillId }
  | { kind: 'unit'; minutes: number; unit: string; why: 'learn' | 'return' }
  | { kind: 'practice'; minutes: number; count: number; skills: SkillId[]; why: PracticeWhy; since?: string }
  | { kind: 'mock'; minutes: number };

/** A unit with work for today, in teaching order. */
export interface OpenUnit { id: string; skill: SkillId; minutes: number; why: 'learn' | 'return' }

export interface PlanInput {
  minutes: number;
  diagnosed: boolean;
  due: number;
  ranked: SkillValue[];
  lessonsRead: ReadonlySet<SkillId>;
  lessonMinutes: (skill: SkillId) => number;
  units: readonly OpenUnit[];
  /** Topics with something taught already. */
  taught: ReadonlySet<SkillId>;
  /** Questions not met yet on what was taught in a topic, counting today's lessons as taught. */
  supply: (skill: SkillId, today: readonly string[]) => number;
  daysToExam: number | null;
  daysSinceMock: number | null;
  answered: number;
}

const REVIEW_MINUTES = 0.8;
/** Five new questions, checked one by one. */
const RETURN_MINUTES = 5;
/** How far down the list of topics worth studying to look for one that has units. */
const UNIT_REACH = 8;
/** Questions after a lesson the learner asked for on top of today's plan. */
const MORE_COUNT = 10;
const MIN_PRACTICE = 3;
/** Minutes worth filling with one more thing. */
const MIN_LEFT = 5;

type Fresh = Extract<PlanStep, { kind: 'unit' | 'lesson' }>;
/** The next new thing to learn. A unit teaches until the learner can do it, so any worthwhile topic with one comes before a summary page. */
function nextToLearn(p: PlanInput, focus: readonly SkillId[]): { skill: SkillId; step: Fresh } | undefined {
  const worthwhile = [...focus, ...p.ranked.slice(0, UNIT_REACH).map((r) => r.skill)];
  const unit = worthwhile.map((k) => p.units.find((u) => u.skill === k && u.why === 'learn')).find((u) => u !== undefined);
  if (unit !== undefined) return { skill: unit.skill, step: { kind: 'unit', minutes: unit.minutes, unit: unit.id, why: 'learn' } };
  const page = focus.find((k) => !p.lessonsRead.has(k) && p.units.every((u) => u.skill !== k));
  return page === undefined ? undefined : { skill: page, step: { kind: 'lesson', minutes: p.lessonMinutes(page), skill: page } };
}
function reviewStep(due: number, minutes: number): Extract<PlanStep, { kind: 'review' }> {
  const count = Math.max(1, Math.min(due, Math.floor((minutes * 0.35) / REVIEW_MINUTES)));
  return { kind: 'review', minutes: Math.max(1, Math.round(count * REVIEW_MINUTES)), count };
}
/** Minutes one question takes, with time to read its explanation. */
const paceOf = (skills: readonly SkillId[]): number => skills.reduce((t, k) => t + SKILLS[k].paceSeconds + 35, 0) / skills.length / 60;
type Practice = Extract<PlanStep, { kind: 'practice' }>;
/** A practice of what was taught, never longer than the questions there are; nothing when there are too few to be worth it. */
function practise(p: PlanInput, skills: SkillId[], minutes: number, why: 'today' | 'mix', today: readonly string[] = []): Practice | undefined {
  const pace = paceOf(skills), supply = skills.reduce((n, k) => n + p.supply(k, today), 0);
  const count = Math.min(40, supply, Math.max(5, Math.round(minutes / pace)));
  return count < MIN_PRACTICE ? undefined : { kind: 'practice', minutes: Math.max(1, Math.round(count * pace)), count, skills, why };
}
/** Topics to mix: only ones already taught, because telling methods apart helps once each is known. */
const toMix = (p: PlanInput, count: number, except?: SkillId): SkillId[] =>
  focusSkills(p.ranked.filter((r) => r.skill !== except && p.taught.has(r.skill) && p.supply(r.skill, []) >= MIN_PRACTICE), count).map((r) => r.skill);

/** A mock costs three hours, so it is offered on its own rhythm, denser near the exam. */
export function mockDue(p: Pick<PlanInput, 'daysToExam' | 'daysSinceMock' | 'answered'>): boolean {
  if (p.answered < 120 || (p.daysToExam !== null && p.daysToExam < 2)) return false;
  const gap = p.daysToExam === null || p.daysToExam > 60 ? 21 : p.daysToExam > 21 ? 10 : 5;
  return p.daysSinceMock === null || p.daysSinceMock >= gap;
}

/** Fills the minutes a learner has: fading memories first, then whatever raises the odds most. */
export function planDay(p: PlanInput): PlanStep[] {
  if (!p.diagnosed) return [{ kind: 'diagnostic', minutes: 25, count: DIAGNOSTIC_TOTAL }];
  const steps: PlanStep[] = [];
  let left = p.minutes;
  if (p.due > 0) {
    const review = reviewStep(p.due, p.minutes);
    steps.push(review);
    left -= review.minutes;
  }
  // Units that have come back are short and lose their value when late, so they go before new material.
  for (const u of p.units.filter((x) => x.why === 'return').slice(0, p.minutes <= 30 ? 1 : 2)) {
    steps.push({ kind: 'unit', minutes: RETURN_MINUTES, unit: u.id, why: 'return' });
    left -= RETURN_MINUTES;
  }
  const focus = focusSkills(p.ranked, p.minutes <= 20 ? 1 : p.minutes <= 60 ? 2 : 3).map((f) => f.skill);
  // One topic is taught a day. A second unit of it follows when the day is long enough.
  const fresh = nextToLearn(p, focus);
  if (fresh !== undefined) {
    const second = fresh.step.kind === 'unit' ? p.units.filter((u) => u.skill === fresh.skill && u.why === 'learn')[1] : undefined;
    const today: Fresh[] = [fresh.step, ...(second !== undefined && left - fresh.step.minutes - second.minutes >= MIN_LEFT ? [{ kind: 'unit' as const, minutes: second.minutes, unit: second.id, why: 'learn' as const }] : [])];
    const own = practise(p, [fresh.skill], left - today.reduce((t, s) => t + s.minutes, 0), 'today', today.map((s) => (s.kind === 'unit' ? s.unit : s.skill)));
    steps.push(...today, ...(own === undefined ? [] : [own]));
    left -= [...today, ...(own === undefined ? [] : [own])].reduce((t, s) => t + s.minutes, 0);
  }
  const mix = toMix(p, p.minutes <= 20 ? 1 : p.minutes <= 60 ? 2 : 3, fresh?.skill);
  if (mix.length > 0 && (fresh === undefined || left >= MIN_LEFT)) {
    const mixed = practise(p, mix, left, 'mix');
    if (mixed !== undefined) steps.push(mixed);
  }
  if (mockDue(p)) steps.push({ kind: 'mock', minutes: 180 });
  return steps;
}

const isOldPractice = (s: PlanStep): boolean => s.kind === 'practice' && (s.why === 'raises-pass' || s.why === 'find-level');
/** A plan saved before practice was limited to what was taught: its open steps can ask for things the learner has not learned. */
export const isOldPlan = (steps: readonly PlanStep[], done: readonly boolean[]): boolean => steps.some((s, i) => done[i] !== true && isOldPractice(s));
/**
 * Today's saved plan, kept to what can still be done. A review with nothing due left goes, because it could never be finished and would hold up the rest.
 * With `fresh`, a plan made under today's rules, everything still open is replaced by it and only finished steps stay.
 */
export function keepPlan(steps: readonly PlanStep[], done: readonly boolean[], due: number, fresh?: { steps: readonly PlanStep[]; since: string }): PlanStep[] {
  if (fresh === undefined) return steps.filter((s, i) => done[i] === true || s.kind !== 'review' || due > 0);
  const kept = steps.filter((_, i) => done[i] === true), has = (s: PlanStep): boolean => kept.some((k) => k.kind === s.kind && (s.kind === 'review' || (s.kind === 'unit' && k.kind === 'unit' && k.unit === s.unit)));
  return [...kept, ...fresh.steps.filter((s) => !has(s)).map((s) => (s.kind === 'practice' ? { ...s, since: fresh.since } : s))];
}

/**
 * What comes next when a learner has finished today's plan and wants to go on: anything still due today, the next lesson, and a short practice of it.
 * Reviews due on later days stay there, because the gap is what makes them work. Topics in `resting` hold a unit missed twice today, so nothing is built on them yet.
 */
export function planMore(p: PlanInput, resting: ReadonlySet<SkillId>): PlanStep[] {
  if (!p.diagnosed) return [];
  const open = { ...p, ranked: p.ranked.filter((r) => !resting.has(r.skill)), units: p.units.filter((u) => !resting.has(u.skill)) };
  const fresh = nextToLearn(open, focusSkills(open.ranked, 2).map((f) => f.skill)), back = p.units.find((u) => u.why === 'return'), mix = toMix(open, 2);
  const time = (skills: SkillId[]): number => MORE_COUNT * paceOf(skills);
  const own = fresh !== undefined ? practise(open, [fresh.skill], time([fresh.skill]), 'today', [fresh.step.kind === 'unit' ? fresh.step.unit : fresh.skill]) : mix.length > 0 ? practise(open, mix, time(mix), 'mix') : undefined;
  return [
    ...(p.due > 0 ? [reviewStep(p.due, p.minutes)] : []),
    ...(back === undefined ? [] : [{ kind: 'unit' as const, minutes: RETURN_MINUTES, unit: back.id, why: 'return' as const }]),
    ...(fresh === undefined ? [] : [fresh.step]),
    ...(own === undefined ? [] : [own]),
  ];
}
