import type { Template } from '../item.ts';
import { classicPercent } from './math-classic-percent.ts';
import { classicEquation } from './math-classic-equation.ts';
import { classicNumber } from './math-classic-number.ts';
import { classicRate } from './math-classic-rate.ts';
import { classicRatio } from './math-classic-ratio.ts';
import { classicRatio3 } from './math-classic-ratio-3.ts';
import { classicRate3 } from './math-classic-rate-3.ts';

/** The everyday word problems of every maths topic. Each takes the place of a retired template in math.ts and keeps its pattern name. */
export const mathClassicTemplates: Template[] = [...classicPercent, ...classicRatio, ...classicRatio3, ...classicRate, ...classicRate3, ...classicNumber, ...classicEquation];
