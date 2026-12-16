import type { Draft } from '../item.ts';
import type { Verdict } from '../linear.ts';
import type { Rng } from '../rng.ts';
import { VERDICT_CHOICES, VERDICT_TH, verdictChoice } from './verdicts.ts';

/** One printed condition. `W` is one full arrangement of people and things. */
export interface Clue<W> { text: string; test: (w: W) => boolean;
  /** A clue that says two things: each half must rule something out too. */
  halves?: readonly ((w: W) => boolean)[] | undefined;
  /** It names one fact outright, so whatever it settles by itself is only read back. */
  plain?: boolean | undefined;
  /** The same for two conditions that hold in the same arrangements. */
  key?: string | undefined }
export interface Claim<W> {
  /** The way it is worded. Chosen before its verdict, so the words never give the answer away. */
  kind: string;
  /** What it speaks about, so one question never asks the same thing twice. */
  about: string;
  text: string;
  test: (w: W) => boolean;
  /** What one arrangement shows about it, as a sentence. */
  say: (w: W) => string;
  /** For "if": only the arrangements where the first part happens can show whether the sentence holds. */
  when?: { text: string; test: (w: W) => boolean } | undefined;
  /** The same for two conclusions that hold in the same arrangements, whoever the people are. */
  key?: string | undefined;
}

/** No name stands inside another one, or inside the words of a setting ("นภา" is hidden in "เรียนภาษา"). */
export const NAMES = [
  'กิตติ', 'กมล', 'ขวัญใจ', 'จิราพร', 'จันทนา', 'ชูชัย', 'ณัฐวุฒิ', 'ดวงใจ', 'ทวี', 'ธีระ', 'นิดา', 'บุญมี', 'ปรีชา', 'ประไพ', 'พรทิพย์',
  'พิมพ์ใจ', 'มานะ', 'มาลี', 'ยุพิน', 'รัตนา', 'วิชัย', 'วิมล', 'ศักดิ์ชัย', 'สมชาย', 'สมหญิง', 'สุดา', 'สุรชัย', 'อนันต์', 'อารี', 'อุไร',
] as const;

/** "กิตติ มาลี และสุดา" */
export const listed = (words: readonly string[]): string =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(' ')} และ${words.at(-1) ?? ''}`;
const RANGES = new Map<number, readonly number[]>();
export function upTo(n: number): readonly number[] {
  const known = RANGES.get(n);
  if (known !== undefined) return known;
  const made = Array.from({ length: n }, (_, i) => i);
  RANGES.set(n, made);
  return made;
}
export const at = <T>(list: readonly T[], i: number): T => {
  const v = list[i];
  if (v === undefined) throw new Error(`nothing at place ${String(i)}`);
  return v;
};

export function permutations(n: number): number[][] {
  if (n === 0) return [[]];
  return permutations(n - 1).flatMap((p) => upTo(n).map((i) => [...p.slice(0, i), n - 1, ...p.slice(i)]));
}

export function judgeClaim<W>(worlds: readonly W[], claim: { test: (w: W) => boolean }): Verdict {
  const hits = worlds.filter(claim.test).length;
  return hits === worlds.length ? 'true' : hits === 0 ? 'false' : 'uncertain';
}

/** A set of arrangements, one bit for each. The puzzles for five people have 14,400 of them, and thousands of sets are compared. */
type Bits = Uint32Array<ArrayBuffer>;
export const bitsOf = <W>(all: readonly W[], test: (w: W) => boolean): Bits => {
  const made = new Uint32Array((all.length + 31) >> 5);
  all.forEach((w, i) => { if (test(w)) made[i >> 5] = (made[i >> 5] ?? 0) | (1 << (i & 31)); });
  return made;
};
const everything = (size: number): Bits => {
  const made = new Uint32Array((size + 31) >> 5).fill(0xffffffff);
  if ((size & 31) !== 0) made[made.length - 1] = 2 ** (size & 31) - 1;
  return made;
};
/** Those of `a` that are in `b` too, or with `keep` false, those that are not. */
const within = (a: Bits, b: Bits, keep = true): Bits => a.map((word, i) => word & (keep ? (b[i] ?? 0) : ~(b[i] ?? 0)));
const countOf = (bits: Bits): number => {
  let n = 0;
  for (const word of bits) { let v = word - ((word >>> 1) & 0x55555555); v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); n += (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; }
  return n;
};
const HELD = new WeakMap<readonly unknown[], Map<string, Bits>>();
/** Where a test holds. Conditions come back thousands of times while a puzzle is being made, so each is worked out once. */
function holds<W>(all: readonly W[], key: string | undefined, test: (w: W) => boolean): Bits {
  const known = HELD.get(all) ?? new Map<string, Bits>(), old = key === undefined ? undefined : known.get(key);
  if (old !== undefined) return old;
  const made = bitsOf(all, test);
  if (key !== undefined) { known.set(key, made); HELD.set(all, known); }
  return made;
}

/** No clue, and no half of one, can be left out: for each there is an arrangement that breaks nothing else. */
export function allNeeded<W>(all: readonly W[], clues: readonly Clue<W>[]): boolean {
  const kept = clues.map((c) => holds(all, c.key, c.test));
  return clues.every((c, i) => {
    const halves = (c.halves ?? []).map((h, n) => holds(all, c.key === undefined ? undefined : `${c.key}#${String(n)}`, h));
    // With one half kept, the arrangement must still be shut out by the other half alone.
    const shutOut = (n: number): number => kept.reduce((word, k, o) => word & (o === i ? ~(k[n] ?? 0) : (k[n] ?? 0)), all.length - n * 32 >= 32 ? -1 : (1 << (all.length & 31)) - 1);
    const found = halves.map(() => false);
    for (let n = 0; n < at(kept, i).length; n++) {
      const word = shutOut(n);
      if (word === 0) continue;
      if (halves.length === 0) return true;
      halves.forEach((h, k) => { if ((word & (h[n] ?? 0)) !== 0) found.forEach((_, o) => { if (o !== k) found[o] = true; }); });
      if (found.every(Boolean)) return true;
    }
    return false;
  });
}

/**
 * Exactly `size` true clues that leave between `low` and `high` arrangements, none of them useless.
 * `next` hands out true clues at random; the last one is searched for, so that the count comes out.
 */
export function chooseClues<W, C extends Clue<W>>(rng: Rng, all: readonly W[], size: number, [low, high]: readonly [number, number], next: () => C | null, fits: (chosen: readonly C[], c: C) => boolean): { clues: C[]; worlds: W[] } | null {
  let left = everything(all.length), spare = new Uint32Array(left.length), many = all.length;
  const clues: C[] = [];
  for (let turn = 0; clues.length < size && turn < size * 3; turn++) {
    const clue = next();
    if (clue === null) continue;
    const ok = holds(all, clue.key, clue.test);
    for (let i = 0; i < left.length; i++) spare[i] = (left[i] ?? 0) & (ok[i] ?? 0);
    // A condition already given shuts nothing out, so it never comes twice.
    const count = countOf(spare);
    if (count === many || count < low || (clues.length === size - 1 ? count > high : count <= low) || !fits(clues, clue)) continue;
    [left, spare, many] = [spare, left, count];
    clues.push(clue);
  }
  return clues.length === size && allNeeded(all, clues) ? { clues: rng.shuffle(clues), worlds: all.filter((_, i) => ((left[i >> 5] ?? 0) >>> (i & 31) & 1) === 1) } : null;
}

/**
 * No two "not sure" conclusions of one set may agree every time or disagree every time, for then they ask one thing twice.
 * Two arrangements leave room for one such conclusion, three for three, four for seven.
 */
const roomFor = (arrangements: number): number => 2 ** (arrangements - 1) - 1;
export interface Plan { solved: boolean; pairs: [Verdict, Verdict][] }
/**
 * The answers are fixed before the puzzle is made, so each of the four comes up one time in four.
 * A set with one arrangement can never be "not sure", so the sets with several carry more of those.
 */
export function planSet(rng: Rng, questions: number, solvedShare: number, high: number): Plan {
  // Plans with too many "not sure" are drawn again below, so they start more often.
  const solved = rng.chance(solvedShare), room = roomFor(high), unsure = solved ? 0 : ((room < 4 ? (questions > 2 ? 0.46 : 0.31) : 0.25) / (1 - solvedShare));
  const make = (): [Verdict, Verdict][] => upTo(questions).map((): [Verdict, Verdict] => {
    if (rng.chance(unsure)) return ['uncertain', 'uncertain'];
    const kind = rng.pick(['true', 'false', 'mixed'] as const);
    if (kind !== 'mixed') return [kind, kind];
    const [a, b] = rng.shuffle(solved ? (['true', 'false'] as const) : (['true', 'false', 'uncertain'] as const));
    return [a ?? 'true', b ?? 'false'];
  });
  // Three questions with one and the same answer look like a mistake, and reward whoever repeats the last answer.
  const answer = ([a, b]: readonly [Verdict, Verdict]): string => (a === b ? a : 'mixed');
  let pairs = make();
  while ((questions > 2 && new Set(pairs.map(answer)).size === 1) || pairs.flat().filter((v) => v === 'uncertain').length > room) pairs = make();
 return { solved, pairs };
}

export function openRange(plan: Plan, [low, high]: readonly [number, number]): readonly [number, number] {
  if (plan.solved) return [1, 1];
  let least = low;
  while (roomFor(least) < plan.pairs.flat().filter((v) => v === 'uncertain').length) least++;
  return [least, high];
}

/**
 * How the two conclusions of each question are worded, drawn before there is a puzzle to ask about. A generator keeps to one
 * wording over many tries: if every failed try chose again, the wordings that are easy to make true would give themselves away.
 */
export function wordsFor(rng: Rng, plan: Plan, kinds: readonly string[], rare: Readonly<Record<string, number>> = {}): [string, string][] {
  // Some wordings seldom come out with some verdicts. Those are asked for more often, so that in the end each is as common as the others.
  const pick = (from: readonly string[], verdict: Verdict): string => rng.pick(from.flatMap((x) => Array.from({ length: rare[`${x}=${verdict}`] ?? 1 }, () => x)));
  return plan.pairs.map(([a, b]) => { const first = pick(kinds, a); return [first, pick(kinds.filter((x) => x !== first), b)]; });
}

/** It holds in all of these arrangements or in none of them. */
function constant(ws: Bits, t: Bits): boolean {
  let some = false, others = false;
  for (let i = 0; i < ws.length; i++) {
    const word = ws[i] ?? 0, yes = word & (t[i] ?? 0);
    some ||= yes !== 0; others ||= yes !== word >> 0;
    if (some && others) return false;
  }
  return some || others;
}
/** Both are true together every time, or one is true exactly when the other is false: two ways to say one fact. */
export const oneFact = (ws: Bits, a: Bits, b: Bits): boolean => constant(ws, a.map((word, i) => word ^ (b[i] ?? 0)));

export interface Ask<W> { plan: Plan; all: readonly W[]; clues: readonly Clue<W>[]; worlds: readonly W[]; claims: readonly Claim<W>[]; words: readonly (readonly [string, string])[];
  /** How many conclusions of the whole set one clue alone may settle. */
  easy: number;
  /** How many times in the whole set one conclusion may follow from another. */
  again: number }
/**
 * Two conclusions per question with the planned verdicts, or null when this puzzle has none.
 * No conclusion reads a condition back, and no two of a set rest on one fact: once the plain conditions are filled in,
 * knowing the one must never settle the other.
 */
export function askPairs<W>(rng: Rng, { plan, all, clues, worlds, claims, words, easy, again }: Ask<W>): [Claim<W>, Claim<W>][] | null {
  const clueBits = clues.map((c) => holds(all, c.key, c.test)), whole = everything(all.length), left = everything(worlds.length);
  const filled = clues.reduce((ws, c, i) => (c.plain === true ? within(ws, at(clueBits, i)) : ws), whole);
  const told = clues.flatMap((c, i) => [at(clueBits, i), ...(c.halves ?? []).map((h, n) => holds(all, c.key === undefined ? undefined : `${c.key}#${String(n)}`, h))]);
  const memo = <T>(make: (c: Claim<W>) => T): ((c: Claim<W>) => T) => { const known = new Map<Claim<W>, T>(); return (c) => { const old = known.get(c); if (old !== undefined) return old; const made = make(c); known.set(c, made); return made; }; };
  const bits = memo((c) => holds(all, c.key === undefined ? undefined : `claim ${c.key}`, c.test)), bitsLeft = memo((c) => bitsOf(worlds, c.test));
  const alone = memo((c) => clueBits.some((ws) => constant(ws, bits(c)))), judged = memo((c) => judgeClaim(worlds, c));
  const useless = memo((c) => clues.some((clue, i) => clue.plain === true && constant(at(clueBits, i), bits(c))) || told.some((t) => oneFact(whole, t, bits(c))));
  const pools = new Map<string, Claim<W>[]>();
  for (const c of claims) pools.set(c.kind, [...(pools.get(c.kind) ?? []), c]);
  // Looked at from nothing at all, with the conditions filled in that give one fact, and with all the plain ones.
  const facts = clues.reduce((ws, c, i) => (c.plain === true && c.halves === undefined ? within(ws, at(clueBits, i)) : ws), whole);
  const grounds = [whole, facts, filled].filter((ws, i, list) => i === 0 || countOf(ws) < countOf(at(list, i - 1)));
  const before = memo((c) => grounds.map((ws) => constant(ws, bits(c))));
  const given = (a: Claim<W>): Bits[] => grounds.map((ws) => within(ws, bits(a), judged(a) === 'true'));
  const sameAsk = (g: Claim<W>, c: Claim<W>): boolean => g.about === c.about || oneFact(whole, bits(g), bits(c)) || (before(c).at(-1) === false && oneFact(filled, bits(g), bits(c))) || (judged(g) === 'uncertain' && judged(c) === 'uncertain' && oneFact(left, bitsLeft(g), bitsLeft(c)));
  const follows = (g: Claim<W>, c: Claim<W>, known: readonly Bits[]): boolean => judged(g) !== 'uncertain' && judged(c) !== 'uncertain'
    && (known.some((ws, k) => before(c)[k] === false && constant(ws, bits(c))) || given(c).some((ws, k) => before(g)[k] === false && constant(ws, bits(g))));
  // Most puzzles have nothing at all for one of the places, and that is quick to see.
  if (plan.pairs.some((pair, q) => pair.some((verdict, i) => !(pools.get(words[q]?.[i] ?? '') ?? []).some((c) => judged(c) === verdict && !useless(c) && (verdict === 'uncertain' || easy > 0 || !alone(c)))))) return null;
  // Which conclusion is taken first decides what is left for the others, so a puzzle gets a few goes.
  for (let turn = 0; turn < 4; turn++) {
    const asked: { c: Claim<W>; known: readonly Bits[] }[] = [], out: [Claim<W>, Claim<W>][] = [];
    let simple = 0, twice = 0;
    const count = (c: Claim<W>): number => asked.filter((g) => follows(g.c, c, g.known)).length;
    for (const [q, pair] of plan.pairs.entries()) {
      const got: Claim<W>[] = [];
      for (const [i, verdict] of pair.entries()) {
        const found = rng.shuffle(pools.get(words[q]?.[i] ?? '') ?? []).find((c) => judged(c) === verdict && !useless(c) && (verdict === 'uncertain' || simple < easy || !alone(c)) && !asked.some((g) => sameAsk(g.c, c)) && twice + count(c) <= again);
        if (found === undefined) break;
        if (verdict !== 'uncertain' && alone(found)) simple++;
        twice += count(found);
        asked.push({ c: found, known: verdict === 'uncertain' ? [] : given(found) });
        got.push(found);
      }
      if (got.length < 2) break;
      out.push([at(got, 0), at(got, 1)]);
    }
    if (out.length === plan.pairs.length) return out;
  }
  return null;
}

const REASON: Record<Verdict, string> = { true: 'เป็นจริง', false: 'เป็นเท็จ', uncertain: 'ไม่แน่ชัด' };
/** Why one conclusion is true, false or not sure, read off the arrangements. */
export function reason<W>(worlds: readonly W[], c: Claim<W>, board: string): string {
  const verdict = judgeClaim(worlds, c), said = worlds.map(c.say), seen = upTo(worlds.length).filter((i) => c.when?.test(at(worlds, i)) !== false);
  if (verdict === 'uncertain') {
    const yes = seen.find((i) => c.test(at(worlds, i))) ?? 0, no = seen.find((i) => !c.test(at(worlds, i))) ?? 0;
    const part = (i: number): string => `แบบที่ ${String(i + 1)} ${at(said, i)} (${i === yes ? 'ตรง' : 'ไม่ตรง'})`;
    return `${part(Math.min(yes, no))} แต่${part(Math.max(yes, no))} ทั้งสองแบบใช้ได้ จึงตอบแน่ไม่ได้`;
  }
  if (c.when !== undefined && worlds.length > 1) return `ดูแบบที่${c.when.text} คือ${seen.map((i) => `แบบที่ ${String(i + 1)}`).join(' กับ')} ${verdict === 'true' ? 'ส่วนหลังเป็นจริงทุกครั้ง' : 'ส่วนหลังไม่เป็นจริงเลย'}`;
  if (worlds.length === 1) return verdict === 'true' && at(said, 0) === c.text ? `ตรงกับ${board}` : `${board}บอกว่า${at(said, 0)}`;
  if (new Set(said).size === 1) return verdict === 'true' && at(said, 0) === c.text ? `ทั้ง ${String(worlds.length)} แบบตรงกับข้อสรุปนี้` : `ทั้ง ${String(worlds.length)} แบบบอกว่า${at(said, 0)}`;
  return `ทั้ง ${String(worlds.length)} แบบมีแต่ ${[...new Set(said)].map((s) => `“${s}”`).join(' กับ ')} ${verdict === 'true' ? 'ตรงกับข้อสรุปทุกแบบ' : 'ไม่มีแบบใดตรงกับข้อสรุป'}`;
}

export interface Told<W> { pattern: string; claims: readonly [Claim<W>, Claim<W>]; worlds: readonly W[]; solved: readonly string[]; board: string; stimulus: string;
  /** The mistake this family of puzzles is built to catch, used when the answer itself names none. */
  trap: string }
/** Turns a puzzle and two conclusions into a question with its worked solution. */
export function tell<W>({ pattern, claims, worlds, solved, board, stimulus, trap }: Told<W>): Draft {
  const verdicts = claims.map((c) => judgeClaim(worlds, c)) as [Verdict, Verdict];
  const because = claims.map((c) => reason(worlds, c, board)), key = verdictChoice(...verdicts);
  const line = (i: number): string => `ข้อสรุปที่ ${String(i + 1)} ${REASON[at(verdicts, i)]}`;
  const wrong = VERDICT_CHOICES.flatMap((text, i) => {
    if (i === key) return [];
    if (i === 3) return [{ text, why: `ทั้งสองข้อได้ผลเดียวกัน คือ ${VERDICT_TH[verdicts[0]]} ไม่ใช่คนละผล` }];
    const meant = (['true', 'false', 'uncertain'] as const)[i] ?? 'true', off = verdicts[0] === meant ? 1 : 0;
    return [{ text, why: `${line(off)} เพราะ${at(because, off)}` }];
  });
  const first = verdicts[0] === 'uncertain' ? 2 : 1;
  const slip = verdicts.includes('uncertain')
    ? 'เติมได้แบบหนึ่งแล้วหยุด ทั้งที่ยังมีแบบอื่นที่ตรงทุกเงื่อนไข ให้หาแบบที่ได้ผลตรงข้าม เจอเมื่อไรก็ตอบว่าไม่แน่ชัดได้เลย'
    : key === 3 ? `ตรวจข้อสรุปที่ ${String(first)} แล้วรีบตอบ โดยไม่ตรวจอีกข้อหนึ่ง` : trap;
  return {
    pattern, stimulus: { id: '', title: 'เงื่อนไข', text: stimulus },
    stem: claims.map((c, i) => `ข้อสรุปที่ ${String(i + 1)}   ${c.text}`).join('\n'),
    correct: VERDICT_CHOICES[key] ?? '', wrong: wrong.map((w) => w.text), why: wrong.map((w) => w.why),
    steps: [...solved, ...claims.map((_, i) => `${line(i)}: ${at(because, i)}`)], trap: slip,
  };
}

/** The printed conditions, numbered so that a solution can point at them. */
export const numbered = (clues: readonly { text: string }[]): string[] => clues.map((c, i) => `${String(i + 1)}. ${c.text}`);
export const cite = (clues: readonly { text: string }[], i: number): string => `เงื่อนไข ${String(i + 1)} “${at(clues, i).text}”`;
