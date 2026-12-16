import type { Level, Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import type { SkillId } from '../taxonomy.ts';
import { numbered } from './numbered.ts';
import { balancedTemplate, type Problem, type Slip } from './problem.ts';

/** A wording of the second version and what the third one says in its place. */
export type Say = readonly (readonly [RegExp, string])[];
/** A question of the second version, with the mistakes that only the third one offers. They are put together only when asked for, so the second version draws as it always did. */
export type Offer = Problem & { more?: () => Slip[]; /** What the third version says in another way. */ third?: () => Partial<Problem>; /** Reasons of the second version that quoted no number, and what the third one says. */ now?: () => Say };
/** How the third version differs as a whole: its kinds, the name of each way to solve, and the draws it refuses. */
export interface Third<K extends string> { kinds?: (level: Level) => readonly K[]; names?: Readonly<Record<K, string>>; patterns?: readonly string[]; fit?: (r: Rng, p: Problem) => void }
/** The mistakes of the third version: those that are only a number tried near the key are left out, and the new ones follow. */
export const onlyReal = (offer: Offer, guess: RegExp, say: Say = []): Problem => {
  const { more, third, now, ...first } = offer, p: Problem = { ...first, ...third?.() };
  const reason = (text: string): string => [...say, ...(now?.() ?? [])].reduce((t, [from, to]) => t.replace(from, to), text);
  const put = (text: string): string => say.reduce((t, [from, to]) => t.replace(from, to), text);
  return numbered({ ...p, steps: p.steps.map(put), trap: put(p.trap), slips: [...p.slips.filter((s) => !guess.test(s.why)).map((s) => ({ ...s, why: reason(s.why) })), ...(more?.() ?? [])] });
};
/**
 * One way to make a question, in two versions. The second is no longer drawn, but it rebuilds the questions already answered,
 * so nothing about it may change. The third asks the same questions and offers only choices with a real mistake behind them.
 */
export const versions = <K extends string>(
  id: string, skill: SkillId, levels: Level[], kinds: (level: Level) => readonly K[], make: (r: Rng, level: Level, kind: K, /** True for the third version, which may use a wider range of numbers. */ wide: boolean) => Offer, patterns: readonly string[], guess: RegExp, say: Say = [], third: Third<K> = {},
): [Template, Template] => [
  { ...balancedTemplate(`${id}-2`, skill, levels, kinds, (r, level, kind) => make(r, level, kind, false), patterns), retired: true },
  balancedTemplate(`${id}-3`, skill, levels, third.kinds ?? kinds, (r, level, kind) => {
    const p = onlyReal(make(r, level, kind, true), guess, say); third.fit?.(r, p);
    return third.names === undefined ? p : { ...p, pattern: `math.${third.names[kind]}` };
  }, third.names === undefined ? third.patterns ?? patterns : [...new Set(Object.values<string>(third.names))]),
];
