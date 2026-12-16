import type { Level, Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import type { SkillId } from '../taxonomy.ts';
import { balancedTemplate, close, type Problem, type Slip } from './problem.ts';

/** A reason that opens with "นี่คือ" names the number it is about: "36 คน คือจำนวนของผู้หญิง". */
const named = (p: Problem, s: Slip): Slip => {
  const printable = s.text !== undefined || close(Math.round(s.value * 100) / 100, s.value);
  return printable && s.why.startsWith('นี่คือ') ? { ...s, why: s.why.replace('นี่คือ', `${s.text ?? p.show(s.value)} คือ`) } : s;
};
/** A balanced word-problem template whose reasons quote the number they speak of. */
export const quotedTemplate = <K extends string>(
  id: string, skill: SkillId, levels: Level[], kinds: (level: Level) => readonly K[],
  make: (rng: Rng, level: Level, kind: K) => Problem, patterns: readonly string[],
): Template => balancedTemplate(id, skill, levels, kinds, (r, level, kind) => { const p = make(r, level, kind); return { ...p, slips: p.slips.map((s) => named(p, s)) }; }, patterns);
/** Only mistakes whose result a reader could believe: between `low` and `high`. */
export const believable = (slips: readonly Slip[], low: number, high: number): Slip[] => slips.filter((s) => s.value >= low && s.value <= high);
