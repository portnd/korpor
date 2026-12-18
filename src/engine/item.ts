import type { Rng } from './rng.ts';
import type { SkillId } from './taxonomy.ts';

export type Level = 1 | 2 | 3 | 4 | 5;
export const LEVELS: readonly Level[] = [1, 2, 3, 4, 5];

/** Starting difficulty (logits) of each level, before real answers recalibrate it. */
const LEVEL_DIFFICULTY: Record<Level, number> = { 1: -1.4, 2: -0.6, 3: 0.1, 4: 0.8, 5: 1.5 };
export const levelToDifficulty = (level: Level): number => LEVEL_DIFFICULTY[level];
/**
 * The easiest level a learner is given (founder's rule, 18 December 2026: no easy questions).
 * Levels 1 and 2 stay in the files and still rebuild for past results, but are never asked.
 */
export const MIN_LEVEL: Level = 3;
export const isServed = (level: Level): boolean => level >= MIN_LEVEL;

export interface Table {
  caption: string;
  /** Left out when the cells are not amounts of one thing. */
  unit?: string | undefined;
  head: string[];
  /** A cell the question leaves out is printed as "?". */
  rows: string[][];
  /** Places of the rows that are part of the main row above them, which already holds them. */
  sub?: number[] | undefined;
  /** Place of the row that adds up the main rows. */
  total?: number | undefined;
}

/** A drawable shape group, for picture-reasoning questions. `turn` is in degrees, clockwise. */
export interface Figure {
  shape: 'triangle' | 'square' | 'pentagon' | 'circle' | 'arrow' | 'ell';
  count: number;
  fill: 'empty' | 'half' | 'solid';
  turn: number;
}

/** Shared material (passage, table, condition set) that one or more questions refer to. */
export interface Stimulus {
  id: string;
  title: string;
  text?: string | undefined;
  table?: Table | undefined;
  /** Figures in reading order; the question mark takes the place after the last one. */
  figures?: Figure[] | undefined;
  /** Three figures read as "first becomes second, third becomes ?" instead of a row. */
  pair?: boolean | undefined;
  /** The row only shows something: no "?" box follows it. */
  whole?: boolean | undefined;
  /** Prints the place of each box under it, for a text that speaks of "รูปที่ 3". */
  numbered?: boolean | undefined;
}

export interface Item {
  /** `gen:<template>:<level>:<seed>[:<n>]` rebuilds the item; `bank:<id>` points at an authored one. */
  ref: string;
  skill: SkillId;
  /** The method being tested. Item statistics and repetition limits are kept per pattern. */
  pattern: string;
  level: Level;
  stimulus?: Stimulus | undefined;
  stem: string;
  choices: string[];
  /** Drawn in place of the text options; the text stays as the spoken description. */
  choiceFigures?: Figure[] | undefined;
  answer: number;
  /** Worked solution, one step per entry. */
  steps: string[];
  /** The mistake this question is built to catch. */
  trap?: string | undefined;
  /** One reason per choice, in the order of `choices`. */
  why?: string[] | undefined;
  /** Legal or factual basis. */
  source?: string | undefined;
  /** The unit that teaches it, when the method alone does not say. */
  unit?: string | undefined;
  /** In a review, the question whose memory this one tests in another form. */
  card?: string | undefined;
}

export interface Draft {
  pattern: string;
  stem: string;
  correct: string;
  wrong: string[];
  steps: string[];
  trap?: string | undefined;
  /** Why each wrong choice is wrong, in the order of `wrong`. */
  why?: string[] | undefined;
  stimulus?: Stimulus | undefined;
  /** Figure for each option text, when options are pictures. */
  figures?: Record<string, Figure> | undefined;
}

export interface Template {
  id: string;
  skill: SkillId;
  levels: readonly Level[];
  /** Returns one draft, or several that share a stimulus; null when this draw is unsuitable. */
  draw(rng: Rng, level: Level): Draft | Draft[] | null;
  /** Every method it can draw, so that a request for one method skips templates that never make it. */
  patterns?: readonly string[];
  /** The levels that show a method, for methods that only some levels have. */
  shownOn?: Readonly<Record<string, readonly Level[]>>;
  /** Replaced by a better template. Never drawn again, kept so that questions already answered still open. */
  retired?: boolean;
  /** Question types whose options are always worded the same way. The four a question offers are printed in this order. */
  fixedOrder?: readonly string[];
}

export const formatNumber = (n: number): string =>
  Number.isInteger(n)
    ? n.toLocaleString('en-US')
    : n.toLocaleString('en-US', { maximumFractionDigits: 2 });
