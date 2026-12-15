import type { Rng } from './rng.ts';
import type { SkillId } from './taxonomy.ts';

export type Level = 1 | 2 | 3 | 4 | 5;
export const LEVELS: readonly Level[] = [1, 2, 3, 4, 5];

/** Starting difficulty (logits) of each level, before real answers recalibrate it. */
const LEVEL_DIFFICULTY: Record<Level, number> = { 1: -1.4, 2: -0.6, 3: 0.1, 4: 0.8, 5: 1.5 };
export const levelToDifficulty = (level: Level): number => LEVEL_DIFFICULTY[level];

export interface Table {
  caption: string;
  unit: string;
  head: string[];
  rows: string[][];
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
}

export interface Draft {
  pattern: string;
  stem: string;
  correct: string;
  wrong: string[];
  steps: string[];
  trap?: string | undefined;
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
  /** Question types whose four options are always printed the same way, in this order. */
  fixedOrder?: readonly string[];
}

export const formatNumber = (n: number): string =>
  Number.isInteger(n)
    ? n.toLocaleString('en-US')
    : n.toLocaleString('en-US', { maximumFractionDigits: 2 });
