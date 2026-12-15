import { DIAGNOSTIC_TOTAL } from './select.ts';
import { focusSkills, type SkillValue } from './planner.ts';
import { SKILLS, type SkillId } from './taxonomy.ts';

export type PlanStep =
  | { kind: 'diagnostic'; minutes: number; count: number }
  | { kind: 'review'; minutes: number; count: number }
  | { kind: 'lesson'; minutes: number; skill: SkillId }
  | { kind: 'unit'; minutes: number; unit: string; why: 'learn' | 'return' }
  | { kind: 'practice'; minutes: number; count: number; skills: SkillId[]; why: 'raises-pass' | 'find-level' }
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
  daysToExam: number | null;
  daysSinceMock: number | null;
  answered: number;
}

const REVIEW_MINUTES = 0.8;
/** Five new questions, checked one by one. */
const RETURN_MINUTES = 5;
/** How far down the list of topics worth studying to look for one that has units. */
const UNIT_REACH = 8;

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
    const count = Math.max(1, Math.min(p.due, Math.floor((p.minutes * 0.35) / REVIEW_MINUTES)));
    const minutes = Math.max(1, Math.round(count * REVIEW_MINUTES));
    steps.push({ kind: 'review', minutes, count });
    left -= minutes;
  }
  // Units that have come back are short and lose their value when late, so they go before new material.
  for (const u of p.units.filter((x) => x.why === 'return').slice(0, p.minutes <= 30 ? 1 : 2)) {
    steps.push({ kind: 'unit', minutes: RETURN_MINUTES, unit: u.id, why: 'return' });
    left -= RETURN_MINUTES;
  }
  const focus = focusSkills(p.ranked, p.minutes <= 20 ? 1 : p.minutes <= 60 ? 2 : 3).map((f) => f.skill);
  // One new lesson a day: more than that is read, not learned. A unit teaches until the learner can do it, so any worthwhile topic with one comes before a summary page.
  const worthwhile = [...focus, ...p.ranked.slice(0, UNIT_REACH).map((r) => r.skill)];
  const unit = worthwhile.map((k) => p.units.find((u) => u.skill === k && u.why === 'learn')).find((u) => u !== undefined), page = focus.find((k) => !p.lessonsRead.has(k) && p.units.every((u) => u.skill !== k));
  const fresh: PlanStep | undefined = unit !== undefined ? { kind: 'unit', minutes: unit.minutes, unit: unit.id, why: 'learn' } : page !== undefined ? { kind: 'lesson', minutes: p.lessonMinutes(page), skill: page } : undefined;
  // What is taught today is also practised today.
  const skills = unit === undefined || focus.includes(unit.skill) ? focus : [unit.skill, ...focus.slice(0, -1)];
  if (fresh !== undefined) {
    steps.push(fresh);
    left -= fresh.minutes;
  }
  if (skills.length > 0) {
    const pace = skills.reduce((t, k) => t + SKILLS[k].paceSeconds + 35, 0) / skills.length / 60;
    const count = Math.max(5, Math.min(40, Math.round(Math.max(left, 6) / pace)));
    steps.push({ kind: 'practice', minutes: Math.round(count * pace), count, skills, why: p.ranked.find((r) => r.skill === skills[0])?.reason ?? 'raises-pass' });
  }
  if (mockDue(p)) steps.push({ kind: 'mock', minutes: 180 });
  return steps;
}
