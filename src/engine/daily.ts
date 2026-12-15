import { DIAGNOSTIC_TOTAL } from './select.ts';
import { focusSkills, type SkillValue } from './planner.ts';
import { SKILLS, type SkillId } from './taxonomy.ts';

export type PlanStep =
  | { kind: 'diagnostic'; minutes: number; count: number }
  | { kind: 'review'; minutes: number; count: number }
  | { kind: 'lesson'; minutes: number; skill: SkillId }
  | { kind: 'practice'; minutes: number; count: number; skills: SkillId[]; why: 'raises-pass' | 'find-level' }
  | { kind: 'mock'; minutes: number };

export interface PlanInput {
  minutes: number;
  diagnosed: boolean;
  due: number;
  ranked: SkillValue[];
  lessonsRead: ReadonlySet<SkillId>;
  lessonMinutes: (skill: SkillId) => number;
  daysToExam: number | null;
  daysSinceMock: number | null;
  answered: number;
}

const REVIEW_MINUTES = 0.8;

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
  const focus = focusSkills(p.ranked, p.minutes <= 20 ? 1 : p.minutes <= 60 ? 2 : 3);
  // One new lesson a day: more than that is read, not learned.
  const fresh = focus.find((f) => !p.lessonsRead.has(f.skill));
  if (fresh !== undefined) {
    const minutes = p.lessonMinutes(fresh.skill);
    steps.push({ kind: 'lesson', minutes, skill: fresh.skill });
    left -= minutes;
  }
  if (focus.length > 0) {
    const pace = focus.reduce((s, f) => s + SKILLS[f.skill].paceSeconds + 35, 0) / focus.length / 60;
    const count = Math.max(5, Math.min(40, Math.round(Math.max(left, 6) / pace)));
    steps.push({ kind: 'practice', minutes: Math.round(count * pace), count, skills: focus.map((f) => f.skill), why: focus[0]?.reason ?? 'raises-pass' });
  }
  if (mockDue(p)) steps.push({ kind: 'mock', minutes: 180 });
  return steps;
}
