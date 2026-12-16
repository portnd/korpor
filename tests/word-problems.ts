import { describe, expect, it } from 'vitest';
import { generateSet, rebuild } from '../src/engine/generate.ts';
import type { Item, Level, Template } from '../src/engine/item.ts';

export const SEEDS = Array.from({ length: 150 }, (_, i) => i * 6151 + 11);
/** Every number in a text, in reading order. Both numbers of a fraction count. */
export const numbersIn = (s: string): number[] => (s.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((x) => Number(x.replaceAll(',', '')));
export const at = (list: readonly number[], i: number): number => { const v = list[i]; if (v === undefined) throw new Error(`no number ${i} in ${list.join(' ')}`); return v; };
/** The percent or fraction named first in a text, as a share of 1. */
export const sharesIn = (s: string): number[] => [...s.matchAll(/ร้อยละ (\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)%|(\d+)\/(\d+)/g)].map((m) => (m[3] === undefined ? Number(m[1] ?? m[2]) / 100 : Number(m[3]) / Number(m[4])));
const SMALL = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/**
 * Works out a printed expression by reading it left to right: + − × ÷ /, brackets, roots, raised numbers and letters,
 * with two things side by side multiplied. A letter takes its value from `letters`.
 */
export function evaluate(text: string, letters: Readonly<Record<string, number>> = {}): number {
  const s = text.replaceAll(',', '').replaceAll(' ', '').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹ˣ⁺⁻]+/g, (m) => `^(${Array.from(m, (c) => (c === 'ˣ' ? 'x' : c === '⁺' ? '+' : c === '⁻' ? '−' : String(SMALL.indexOf(c)))).join('')})`);
  let i = 0;
  const atom = (): number => {
    const c = s[i] ?? '';
    if (c === '(') { i += 1; const v = sum(); if (s[i] !== ')') throw new Error(`no closing bracket in ${text}`); i += 1; return v; }
    if (c === '√') { i += 1; return Math.sqrt(atom()); }
    const d = /^\d+(?:\.\d+)?/.exec(s.slice(i))?.[0];
    if (d !== undefined) { i += d.length; return Number(d); }
    const v = letters[c]; if (v === undefined) throw new Error(`cannot read "${text}" at ${i}`);
    i += 1; return v;
  };
  const raised = (): number => { const v = atom(); if (s[i] !== '^') return v; i += 1; return v ** atom(); };
  const signed = (): number => { if (s[i] !== '−') return raised(); i += 1; return -signed(); };
  // Side by side binds tighter than ÷, as in 2x ÷ 3y.
  const joined = (): number => { let v = signed(); while (/[(a-z√\d]/.test(s[i] ?? '')) v *= raised(); return v; };
  const product = (): number => { let v = joined(); while (/[×÷/]/.test(s[i] ?? '')) { const o = s[i]; i += 1; const w = joined(); v = o === '×' ? v * w : v / w; } return v; };
  function sum(): number { let v = product(); while (/[+−]/.test(s[i] ?? '')) { const o = s[i]; i += 1; const w = product(); v = o === '+' ? v + w : v - w; } return v; }
  const v = sum(); if (i !== s.length) throw new Error(`cannot read "${text}" at ${i}`);
  return v;
}
/** The x that makes a first-degree equation true. */
export function rootOf(equation: string): number {
  const [left = '', right = ''] = equation.split('='), off = (x: number): number => evaluate(left, { x }) - evaluate(right, { x });
  return off(0) / (off(0) - off(1));
}

/** The value of a choice: a number, a fraction, a ratio, a clock time in minutes, a signed percent, a power, a number of letters such as 7b, or an equation, which counts as its root. */
export function valueOf(choice: string): number {
  const clock = /^(\d+)\.(\d\d) น\.$/.exec(choice);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  const span = /^(?:(\d+) ชั่วโมง)? ?(?:(\d+) นาที)$/.exec(choice);
  if (span) return Number(span[1] ?? 0) * 60 + Number(span[2]);
  if (choice.includes('=')) return rootOf(choice);
  if (/^\d+[⁰¹²³⁴⁵⁶⁷⁸⁹]+$|^−\d/.test(choice)) return evaluate(choice);
  const letter = /^(\d*)[a-z]$/.exec(choice);
  if (letter) return letter[1] === '' ? 1 : Number(letter[1]);
  const n = numbersIn(choice);
  if (/^\d+\/\d+$/.test(choice)) return at(n, 0) / at(n, 1);
  if (/^\d+ : \d+$/.test(choice)) return at(n, 0) / at(n, 1);
  expect(n, choice).toHaveLength(1);
  return at(n, 0) * (/^(ขาดทุน|ลดลง)/.test(choice) ? -1 : 1);
}
export const keyOf = (i: Item): number => valueOf(i.choices[i.answer] ?? '');

export type Solver = (stem: string, item: Item) => number;
/** Checks that hold for every word-problem template, and a second solve from nothing but the printed text. */
export function checkTemplates(templates: readonly Template[], solvers: Record<string, Solver>, patterns: Record<string, Partial<Record<Level, readonly string[]>>>, wordy: readonly string[] = []): void {
  // A wordy pattern offers statements, not values. Its solver gives the place of the right one.
  const isWordy = (i: Item): boolean => wordy.includes(i.pattern), rightOf = (i: Item): number => (isWordy(i) ? i.answer : keyOf(i));
  it('has a solver and a pattern list for every template', () => {
    const ids = templates.map((t) => t.id).sort();
    expect(Object.keys(solvers).sort()).toEqual(ids);
    expect(Object.keys(patterns).sort()).toEqual(ids);
    for (const t of templates) expect([...(t.patterns ?? [])].sort(), t.id).toEqual([...new Set(Object.values(patterns[t.id] ?? {}).flat())].sort());
  });
  describe.each(templates.flatMap((t) => t.levels.map((l) => [t.id, l] as const)))('%s level %i', (id, level) => {
    const items = SEEDS.map((s) => { const [i] = generateSet(id, level, s); if (i === undefined) throw new Error('empty'); return i; });
    it('gives the key again when solved from the printed text', () => {
      for (const i of items) expect(Math.abs((solvers[id]?.(i.stem, i) ?? NaN) - rightOf(i)), `${i.ref} ${i.stem}`).toBeLessThan(/ประมาณ/.test(i.stem) ? 0.5001 : 1e-6);
    });
    it('offers four choices of four different values, in one form', () => {
      for (const i of items) {
        expect(new Set(i.choices).size, i.choices.join(' | ')).toBe(4);
        if (isWordy(i)) continue;
        const values = i.choices.map(valueOf);
        for (const [a, x] of values.entries()) for (const y of values.slice(a + 1)) expect(Math.abs(x - y), `${i.ref} ${i.choices.join(' | ')}`).toBeGreaterThan(1e-6);
        expect(new Set(i.choices.map((c) => c.replace(/^.*=.*$/, 'equation').replace(/^−/, '').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/, '^').replace(/^(?=[a-z]$)/, '1').replace(/[\d,./:]+/g, '#').replace(/^(กำไร|ขาดทุน|เพิ่มขึ้น|ลดลง) ?/, '').replace(/^# ชั่วโมง( # นาที)?$|^# นาที$/, 'time'))).size, i.choices.join(' | ')).toBe(1);
        // A whole key among fractions, or the other way round, would give itself away.
        if (Number.isInteger(keyOf(i)) && !/[/:=]/.test(i.choices[0] ?? '')) expect(values.every(Number.isInteger), i.choices.join(' | ')).toBe(true);
      }
    });
    it('explains every choice and every step with clean text', () => {
      for (const i of items) {
        expect(i.steps.length, i.ref).toBeGreaterThanOrEqual(2);
        expect(i.steps.length, i.ref).toBeLessThanOrEqual(5);
        expect(i.why, i.ref).toHaveLength(4);
        expect(new Set(i.why).size, `${i.ref} ${(i.why ?? []).join(' | ')}`).toBe(4);
        for (const text of [i.stem, ...i.steps, i.trap ?? '', ...(i.why ?? [])]) {
          expect(text.trim(), i.ref).not.toBe('');
          expect(text, i.ref).not.toMatch(/undefined|NaN|Infinity|[\d%][ก-๙]| {2}|^ | $|[–—]|\?/);
        }
      }
    });
    it('makes every kind of question it promises, and no other', () => {
      expect([...new Set(items.map((i) => i.pattern))].sort()).toEqual([...(patterns[id]?.[level] ?? [])].sort());
    });
    it('asks at least 100 different questions in 150 draws, and the same one for the same seed', () => {
      expect(new Set(items.map((i) => i.stem)).size).toBeGreaterThanOrEqual(100);
      for (const i of items.slice(0, 20)) expect(rebuild(i.ref)).toEqual(i);
    });
    it('does not give the key away by its size among the choices', () => {
      const rank = [0, 0, 0, 0];
      for (const i of items) {
        if (isWordy(i)) continue;
        const k = keyOf(i), r = i.choices.map(valueOf).filter((v) => v < k).length; rank[r] = (rank[r] ?? 0) + 1; }
      for (const r of rank) expect(r, rank.join(' ')).toBeLessThan(items.length * 0.6);
    });
  });
}
