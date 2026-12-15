/* eslint-disable @typescript-eslint/no-deprecated --
 * FSRS-6 is chosen on purpose: it is the version with published benchmarks, and this call is synchronous.
 * ts-fsrs 6 marks it as legacy in favour of an async FSRS-7 factory. The version is pinned; revisit in R2. */
import { createEmptyCard, fsrs, Rating, type Card, type Grade, type State } from 'ts-fsrs';

/** Spaced review (FSRS). Cards hold bank questions, or a generated method that should not fade. */
export interface MemoryCard {
  due: Date; stability: number; difficulty: number; reps: number; lapses: number; state: number;
  lastReview: Date | null; scheduledDays: number; learningSteps: number;
}

const scheduler = fsrs({ request_retention: 0.9, maximum_interval: 120, enable_fuzz: false, enable_short_term: false });

export function gradeAnswer(a: { correct: boolean; guessed: boolean; seconds: number; paceSeconds: number }): Grade {
  if (!a.correct) return Rating.Again;
  return a.guessed || a.seconds > a.paceSeconds * 1.8 ? Rating.Hard : Rating.Good;
}

const toCard = (m: MemoryCard): Card => ({
  ...createEmptyCard(m.due), due: m.due, stability: m.stability, difficulty: m.difficulty, reps: m.reps, lapses: m.lapses,
  state: m.state as State, scheduled_days: m.scheduledDays, learning_steps: m.learningSteps,
  ...(m.lastReview === null ? {} : { last_review: m.lastReview }),
});

/** Schedules the next review, pulled in so that everything is seen again before exam day. */
export function schedule(card: MemoryCard | null, grade: Grade, now: Date, examDate: Date | null): MemoryCard {
  const next = scheduler.next(card === null ? createEmptyCard(now) : toCard(card), now, grade).card;
  const lastChance = examDate === null ? null : new Date(examDate.getTime() - 2 * 86_400_000);
  const due = lastChance !== null && lastChance > now && next.due > lastChance ? lastChance : next.due;
  return {
    due, stability: next.stability, difficulty: next.difficulty, reps: next.reps, lapses: next.lapses, state: next.state,
    lastReview: now, scheduledDays: next.scheduled_days, learningSteps: next.learning_steps,
  };
}
