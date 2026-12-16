import type { Rng } from '../rng.ts';
import { n, need, type Problem } from './problem.ts';

/** A reason that opens with "นี่คือ" opens with the number of its own choice instead, so that it quotes what it explains: "12 คือจำนวนชุด". */
export const numbered = (p: Problem): Problem => ({
  ...p, slips: p.slips.map((s) => (s.why.startsWith('นี่คือ') && (s.text !== undefined || Number.isInteger(s.value * 100)) ? { ...s, why: `${s.text ?? n(s.value)} ${s.why.slice(3)}` } : s)),
});

/**
 * Most draws whose key could not stand at every place among the choices are refused: without three mistakes below it
 * the key is never the largest, and without three above it never the smallest. Some pass, so that no numbers are shut out.
 */
export const roomy = (r: Rng, p: Problem): Problem => {
  const all = [...new Set(p.slips.map((s) => s.value))].filter((v) => v > 0 && v !== p.value && v / p.value <= 12 && v / p.value >= 1 / 12), below = all.filter((v) => v < p.value).length;
  need((below >= 3 && all.length - below >= 3) || r.chance(0.3));
  return p;
};

/** An answer such as 61/121 or 161/225 cannot be checked at a glance. Most draws that end in one are refused. */
export const tidyAnswer = (r: Rng, p: Problem): Problem => {
  need(Number(p.text?.split('/')[1]?.replaceAll(',', '') ?? 1) <= 100 || r.chance(0.08));
  return p;
};
