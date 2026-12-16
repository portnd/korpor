import { formatNumber, type Draft, type Level, type Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import type { SkillId } from '../taxonomy.ts';

/** The result of one named real mistake, and the reason it is wrong. */
export interface Slip {
  value: number;
  why: string;
  /** Printed instead of the number, for ratios and fractions. */
  text?: string | undefined;
}

export interface Problem {
  pattern: string;
  stem: string;
  value: number;
  show: (v: number) => string;
  /** Printed instead of the number, for ratios and fractions. */
  text?: string | undefined;
  /** Most tempting first. The first that survives is always among the choices. */
  slips: Slip[];
  steps: string[];
  trap: string;
  /** Re-derives the result from the stated facts by another route. */
  check: boolean;
  /** Least distance between two choices. */
  apart?: number | undefined;
  /** Results may be below zero, as with a loss printed as "ขาดทุน 5%". */
  signed?: boolean | undefined;
}

/** Thrown when a step would print a rounded number; the draw is then refused. */
class Unclean extends Error {}

export const close = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
export const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
export const lcm = (a: number, b: number): number => (a / gcd(a, b)) * b;
const round = (v: number, places: number): number => Math.round(v * 10 ** places + 1e-7) / 10 ** places;
const places = (v: number): number => [0, 1, 2].find((p) => close(round(v, p), v)) ?? 2;

/** A number as printed. Refuses the draw when two decimals cannot show it exactly. */
export function n(v: number): string {
  if (!Number.isFinite(v) || !close(round(v, 2), v)) throw new Unclean(String(v));
  return formatNumber(round(v, 2));
}
/** A number that may be rounded, said as such: "ประมาณ 16.67". */
export const about = (v: number): string => (close(round(v, 2), v) ? n(v) : `ประมาณ ${formatNumber(round(v, 2))}`);
export const inUnit = (unit: string) => (v: number): string => `${n(v)} ${unit}`;
export const inPercent = (v: number): string => `${n(v)}%`;
/** Digits that take part in a sum by hand: 4,800 counts as 2. */
export const weight = (v: number): number => String(Math.round(v * 100)).replace(/0+$/, '').length;
/** Refuses the draw unless the statement holds. */
export function need(ok: boolean): asserts ok { if (!ok) throw new Unclean('refused'); }

/** A fraction in lowest terms. */
export const reduced = (a: number, b: number): string => { const d = gcd(a, b); return `${n(a / d)}/${n(b / d)}`; };
export const ratioText = (a: number, b: number): string => { const d = gcd(a, b); return `${n(a / d)} : ${n(b / d)}`; };

const subsets = <T>(list: readonly T[], size: number): T[][] =>
  size === 0 ? [[]] : list.flatMap((x, i) => subsets(list.slice(i + 1), size - 1).map((s) => [x, ...s]));

/**
 * Three wrong choices out of the mistakes that gave a believable number. The place of the key among the
 * sorted choices is drawn first, so "never the biggest" or "take the middle one" does not work.
 */
export function pickSlips(rng: Rng, p: Pick<Problem, 'value' | 'slips' | 'apart' | 'signed'>): Slip[] | null {
  const digits = places(p.value), gap = p.apart ?? 0;
  const far = (a: number, b: number): boolean => Math.abs(a - b) > Math.max(1e-9, gap - 1e-9);
  const kept: Slip[] = [];
  for (const s of p.slips) {
    if (!Number.isFinite(s.value)) continue;
    const value = s.text === undefined ? round(s.value, digits) : s.value, size = Math.abs(value / p.value);
    if ((p.signed ? value === 0 : value <= 0) || size > 12 || size < 1 / 12) continue;
    if (far(value, p.value) && kept.every((k) => far(value, k.value))) kept.push({ ...s, value });
  }
  const [first, ...others] = kept;
  if (first === undefined || others.length < 2) return null;
  const target = rng.int(0, 3);
  const miss = (s: Slip[]): number => Math.abs(s.filter((x) => x.value < p.value).length - target);
  return subsets(others, 2).map((s) => [first, ...s]).reduce((best, s) => (miss(s) < miss(best) ? s : best));
}

/** A space between a number or % and the Thai word after it, however the sentence was put together. */
export const spaced = (text: string): string => text.replace(/([\d%])(?=[ก-๙])/g, '$1 ').replace(/ {2,}/g, ' ');

const TRIES = 400;
/**
 * A word-problem generator. Every wrong choice is a named mistake; a draw without three of them is refused.
 * The kind of question is settled first and kept while numbers are redrawn, so a kind whose numbers rarely
 * come out clean is asked as often as the others.
 */
export function problemTemplate<K extends string>(
  id: string, skill: SkillId, levels: Level[], kinds: (level: Level) => readonly K[],
  make: (rng: Rng, level: Level, kind: K) => Problem, patterns: readonly string[],
): Template {
  const attempt = (rng: Rng, level: Level, kind: K): Draft | null => {
    try {
      const p = make(rng, level, kind);
      if (!p.check || (p.signed ? p.value === 0 : p.value <= 0)) return null;
      const wrong = pickSlips(rng, p);
      if (wrong === null) return null;
      return {
        pattern: p.pattern, stem: spaced(p.stem), correct: p.text ?? p.show(p.value), wrong: wrong.map((s) => s.text ?? p.show(s.value)),
        steps: p.steps.map(spaced), trap: spaced(p.trap), why: wrong.map((s) => spaced(s.why)),
      };
    } catch (e) {
      if (e instanceof Unclean) return null;
      throw e;
    }
  };
  return {
    id, skill, levels, patterns: patterns.map((p) => `math.${p}`),
    draw(rng, level): Draft | null {
      const kind = rng.pick(kinds(level));
      for (let i = 0; i < TRIES; i++) { const d = attempt(rng, level, kind); if (d !== null) return d; }
      return null;
    },
  };
}

export const NAMES = ['สมศรี', 'วิชัย', 'มาลี', 'ประเสริฐ', 'กิตติ', 'อารีย์', 'จินตนา', 'ธนพล', 'รัตนา', 'พรชัย', 'ศิริพร', 'อนันต์', 'นภา', 'มนัส', 'ลัดดา', 'สุรชัย'] as const;
export const twoNames = (r: Rng): [string, string] => r.shuffle(NAMES).slice(0, 2) as [string, string];
/** "ร้อยละ 20" or "20%": the exam prints both. Begins with a space where the sign needs one. */
export const rateText = (r: Rng, p: number): string => (r.chance(0.5) ? `ร้อยละ ${n(p)}` : ` ${n(p)}%`);

/** Slips whose number is whole. The reason is put together only for those, so one that does not divide evenly costs nothing. */
export const whole = (...list: (readonly [number, () => string])[]): Slip[] => list.filter(([v]) => Number.isInteger(v)).map(([value, why]) => ({ value, why: why() }));
/** The entry at a place; a missing one is a fault in the generator. */
export const get = <T>(list: readonly T[], i: number): T => { const v = list.at(i); if (v === undefined) throw new RangeError(`no entry ${String(i)}`); return v; };
/** "84 และ 126", "84, 126 และ 210" */
export const listed = (list: readonly (number | string)[]): string => {
  const said = list.map((v) => (typeof v === 'number' ? n(v) : v));
  return said.length < 2 ? said.join('') : `${said.slice(0, -1).join(', ')} และ ${said.at(-1) ?? ''}`;
};

/** Half the time the first slip on the other side of the key leads, so that the key is not always the smaller or always the larger of the pair. */
export const eitherSide = (rng: Rng, value: number, slips: readonly Slip[]): Slip[] => {
  const live = slips.filter((s) => Number.isFinite(s.value) && s.value !== value), first = live[0];
  const other = first === undefined ? undefined : live.find((s) => s.value < value !== first.value < value && s.value / value < 12 && s.value / value > 1 / 12);
  return other === undefined || rng.chance(0.5) ? live : [other, ...live.filter((s) => s !== other)];
};

/**
 * Three of the mistakes, with the place of the key among the sorted choices drawn evenly from the places they allow.
 * The most tempting on each side come first, and half the time the place must leave room for the most tempting of all. A number that would have to be rounded beside the key is left out.
 */
export function spreadSlips(rng: Rng, p: Pick<Problem, 'value' | 'slips' | 'apart' | 'signed'>): Slip[] {
  const digits = places(p.value), gap = Math.max(1e-9, (p.apart ?? 0) - 1e-9), kept: Slip[] = [];
  for (const s of p.slips) {
    const size = Math.abs(s.value / p.value);
    if (!Number.isFinite(s.value) || (p.signed ? s.value === 0 : s.value <= 0) || size > 12 || size < 1 / 12) continue;
    if (s.text === undefined && !close(round(s.value, digits), s.value)) continue;
    if ([p.value, ...kept.map((k) => k.value)].every((v) => Math.abs(v - s.value) > gap)) kept.push(s);
  }
  const below = kept.filter((s) => s.value < p.value), above = kept.filter((s) => s.value > p.value);
  const open = [0, 1, 2, 3].filter((k) => below.length >= k && above.length >= 3 - k);
  const lead = kept[0] !== undefined && kept[0].value < p.value ? open.filter((k) => k > 0) : open.filter((k) => k < 3);
  need(open.length > 0);
  const rank = rng.pick(lead.length > 0 && rng.chance(0.5) ? lead : open);
  return [...below.slice(0, rank), ...above.slice(0, 3 - rank)];
}
/** The same problem, keeping three of its mistakes by `spreadSlips`. */
export const spread = (rng: Rng, p: Problem): Problem => ({ ...p, slips: spreadSlips(rng, p) });
/** A word-problem template whose key is as often the smallest choice as the largest or one in the middle. */
export const balancedTemplate = <K extends string>(
  id: string, skill: SkillId, levels: Level[], kinds: (level: Level) => readonly K[],
  make: (rng: Rng, level: Level, kind: K) => Problem, patterns: readonly string[],
): Template => problemTemplate(id, skill, levels, kinds, (r, level, kind) => spread(r, make(r, level, kind)), patterns);

/** The place values that take part in a sum by hand: the zeros shared at the end are only copied down. */
const columns = (a: number, b: number): number[] => {
  const out: number[] = [];
  for (let d = 1; d <= Math.max(a, b); d *= 10) if (out.length > 0 || a % (d * 10) !== 0 || b % (d * 10) !== 0) out.push(d);
  return out;
};
/** a + b with one carry forgotten, or one carried that was not due. `then` leads from the wrong sum to the answer it gives. */
export function addSlips(a: number, b: number, then: (wrong: number) => number = (v) => v): Slip[] {
  if (![a, b].every((v) => Number.isInteger(v) && v > 0)) return [];
  return columns(a, b).filter((d) => d * 10 <= Math.max(a, b) * 2).map((d) => {
    const due = (a % (d * 10)) + (b % (d * 10)) >= d * 10, wrong = a + b + (due ? -1 : 1) * d * 10;
    return { value: then(wrong), why: `บวก ${n(a)} + ${n(b)} แล้ว${due ? 'ลืมทด' : 'ทดเกิน'} ได้ ${n(wrong)} ที่ถูกคือ ${n(a + b)}` };
  });
}
/** a − b with one borrow forgotten, or one taken that was not due. */
export function subSlips(a: number, b: number, then: (wrong: number) => number = (v) => v): Slip[] {
  if (![a, b].every((v) => Number.isInteger(v) && v > 0) || a <= b) return [];
  return columns(a, b).filter((d) => d * 10 <= a).map((d) => {
    const due = a % (d * 10) < b % (d * 10), wrong = a - b + (due ? 1 : -1) * d * 10;
    return { value: wrong <= 0 ? NaN : then(wrong), why: `ลบ ${n(a)} − ${n(b)} แล้ว${due ? 'ลืมยืม' : 'ยืมเกิน'} ได้ ${n(wrong)} ที่ถูกคือ ${n(a - b)}` };
  });
}
/** a × k counted one round short or one round over. */
export const tableSlips = (a: number, k: number, then: (wrong: number) => number = (v) => v): Slip[] => [k - 1, k + 1].filter((m) => m > 0).map((m) => ({
  value: then(a * m), why: `คูณ${m < k ? 'ขาด' : 'เกิน'}ไปหนึ่งรอบ ${n(a)} × ${n(m)} = ${n(a * m)} แต่ต้องคูณ ${n(k)}`,
}));

/** "20%" as "ร้อยละ 20", with the space in front only where a number or a sign stands before it. */
const asRate = (text: string): string => text.replace(/กี่เปอร์เซ็นต์/g, 'ร้อยละเท่าไร').replace(/เปอร์เซ็นต์/g, 'ร้อยละ').replace(/([฀-๿]) ?(?=\d[\d,]*(?:\.\d+)?%)/g, '$1').replace(/(\d[\d,]*(?:\.\d+)?)%/g, 'ร้อยละ $1');
/** A question that says ร้อยละ says it all the way through: in its choices, reasons and steps as well. */
export const oneStyle = (t: Template): Template => ({
  ...t,
  draw(rng, level) {
    const d = t.draw(rng, level);
    if (d === null || Array.isArray(d) || !d.stem.includes('ร้อยละ')) return d;
    return { ...d, stem: asRate(d.stem), correct: asRate(d.correct), wrong: d.wrong.map(asRate), steps: d.steps.map(asRate), trap: asRate(d.trap ?? ''), ...(d.why === undefined ? {} : { why: d.why.map(asRate) }) };
  },
});
