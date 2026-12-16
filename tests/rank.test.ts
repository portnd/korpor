import { describe, expect, it } from 'vitest';
import { TEMPLATES } from '../src/engine/generate.ts';
import type { Level, Template } from '../src/engine/item.ts';
import { createRng } from '../src/engine/rng.ts';

/** A learner must not be able to score by always picking, say, the second smallest choice. */
const DRAWS = 400, LIMIT = 0.6;
/** A pattern whose first draws give no numbers to rank asks for statements, and is not drawn further. */
const PROBE = 30;
/** Patterns still known to lean, each with the reason. Take a line out as soon as its template is rebuilt. */
const EXCEPTIONS: readonly { pattern: RegExp; reason: string }[] = [];

/** The size of a choice that is one number, a fraction or a length of time, with or without its unit. */
export function sizeOf(choice: string): number | null {
  const text = choice.replaceAll(',', '').replaceAll('−', '-').trim();
  const time = /^(\d+) ชั่วโมง(?: (\d+) นาที)?$/.exec(text);
  if (time) return Number(time[1]) + Number(time[2] ?? 0) / 60;
  if (/^\d+ นาที$/.test(text)) return Number.parseInt(text, 10) / 60;
  const fraction = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(text);
  if (fraction) return Number(fraction[1] ?? 0) + Number(fraction[2]) / Number(fraction[3]);
  const one = /^[^\d-]*(-?\d+(?:\.\d+)?)[^\d]*$/.exec(text);
  return one ? Number(one[1]) : null;
}
const NUMBER = /\d[\d,]*(?:\.\d+)?/g;
/** How many choices are smaller than the key, or null when the choices are not four sizes of the same thing. */
export function rankOf(choices: readonly string[], key: string): number | null {
  const rank = (sizes: readonly (number | null)[]): number | null => {
    const own = sizes[choices.indexOf(key)] ?? null;
    return own === null || sizes.includes(null) || new Set(sizes).size !== 4 ? null : sizes.filter((s) => s !== null && s < own).length;
  };
  if (choices.every((c) => /^[\d /]+$|ชั่วโมง|นาที$/.test(c))) return rank(choices.map(sizeOf));
  if (new Set(choices.map((c) => c.replace(NUMBER, '#').replace('−', ''))).size > 1) return null;
  // The same words around several numbers, as in "3 circles turned 90°": judge by the one number that changes.
  const rows = choices.map((c) => c.match(NUMBER) ?? []), changing = (rows[0] ?? []).flatMap((_, i) => (new Set(rows.map((r) => r[i])).size > 1 ? [i] : []));
  return (rows[0]?.length ?? 0) === 1 ? rank(choices.map(sizeOf)) : changing.length === 1 ? rank(rows.map((r) => sizeOf(r[changing[0] ?? 0] ?? ''))) : null;
}

/** Keys of one template and level by pattern and rank, drawn until every pattern has been seen `DRAWS` times. */
function tally(t: Template, level: Level): Map<string, number[]> {
  const ranks = new Map<string, number[]>(), seen = new Map<string, number>();
  for (let seed = 1; seed <= DRAWS * 12; seed += 1) {
    const drawn = t.draw(createRng(seed * 7919 + level), level);
    for (const d of drawn === null ? [] : [drawn].flat()) {
      const count = (seen.get(d.pattern) ?? 0) + 1; seen.set(d.pattern, count);
      if (count > DRAWS) continue;
      const rank = rankOf([d.correct, ...d.wrong], d.correct);
      if (rank === null) continue;
      const row = ranks.get(d.pattern) ?? [0, 0, 0, 0]; ranks.set(d.pattern, row);
      row[rank] = (row[rank] ?? 0) + 1;
    }
    if (seed >= (t.skill === 'symbolic' ? 8 : PROBE * 4) && [...seen].every(([p, v]) => v >= (ranks.has(p) ? DRAWS : t.skill === 'symbolic' ? 1 : PROBE))) break;
  }
  return ranks;
}

describe('the place of the key among the four choices', () => {
  const live = TEMPLATES.filter((t) => t.retired !== true), uneven = new Set<string>();

  it.each(live.map((t) => [t.id, t] as const))('%s: no size of choice holds more than 60 of 100 keys', (_, t) => {
    for (const level of t.levels) for (const [pattern, row] of tally(t, level)) {
      const total = row.reduce((a, b) => a + b, 0), top = Math.max(...row) / total;
      // A pattern that seldom asks for a number gives too few draws to judge.
      if (total < 100) continue;
      if (top > LIMIT || row.includes(0)) uneven.add(pattern);
      if (!EXCEPTIONS.some((e) => e.pattern.test(pattern))) expect.soft(top, `${pattern}, level ${String(level)}: ${row.join('/')}`).toBeLessThanOrEqual(LIMIT);
    }
  });

  it('keeps no exception that is no longer needed', () => {
    for (const e of EXCEPTIONS) expect([...uneven].some((p) => e.pattern.test(p)), `${String(e.pattern)}: ${e.reason}`).toBe(true);
  });

  it('reads numbers, fractions and times, and leaves statements alone', () => {
    expect(['1,250 บาท', '−3', '1/4', '1 1/2', '2 ชั่วโมง 30 นาที', '45 นาที', 'ร้อยละ 12.5', 'ก', '3 : 4'].map(sizeOf)).toEqual([1250, -3, 0.25, 1.5, 2.5, 0.75, 12.5, null, null]);
    expect(rankOf(['5 บาท', '7 บาท', '9 บาท', '20 บาท'], '9 บาท')).toBe(2);
    expect(rankOf(['5 บาท', '5 บาท', '9 บาท', '20 บาท'], '9 บาท')).toBeNull();
    expect(rankOf(['3 รูป หมุน 90°', '1 รูป หมุน 90°', '2 รูป หมุน 90°', '4 รูป หมุน 90°'], '4 รูป หมุน 90°')).toBe(3);
    expect(rankOf(['−3', '−5', '2', '4'], '−3')).toBe(1);
    expect(rankOf(['ก ได้ 5', 'ข ได้ 7', 'ค ได้ 9', 'ง ได้ 20'], 'ค ได้ 9')).toBeNull();
  });
});
