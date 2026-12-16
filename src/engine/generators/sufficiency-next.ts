import type { Draft, Level, Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { derive, type Equation } from './linear-reason.ts';
import { spaced } from './problem.ts';
import { settles, SUFFICIENT } from './quantity.ts';
import { say } from './series-more.ts';

/** The usual five answers. Four are printed under each question; the one left out is drawn by lot and is never the key. */
export const ENOUGH = [SUFFICIENT[0], SUFFICIENT[1], SUFFICIENT[2], 'ใช้ข้อมูลข้อใดข้อหนึ่งก็พอ จะเป็น (1) หรือ (2) ก็ได้', 'แม้ใช้ข้อมูล (1) และ (2) ร่วมกันก็ยังไม่พอ'] as const;
type Enough = 0 | 1 | 2 | 3 | 4;

type World = readonly number[];
interface Fact {
  text: string;
  holds: (w: World) => boolean;
  /** The same fact as an equation. A fact that only says "more than" has none. */
  eq?: Equation;
  /** Places of the unknowns it speaks of. */
  of: readonly number[];
  /** The fact in a few words, or the sum that reads it. */
  note?: string;
  /** Facts of one sort are not printed side by side. */
  sort?: string;
}
interface Story {
  given: string;
  question: string;
  /** Every whole-number world the opening line allows. */
  worlds: () => World[];
  /** A finer or wider set of worlds for the second route; not needed when the facts are equations. */
  wider?: () => World[];
  base: readonly Equation[];
  baseOf: readonly number[];
  asked?: readonly number[];
  names: readonly string[];
  facts: Fact[];
  truth: World;
  answer: (w: World) => number;
  /** How a reason shows one world, and what the question comes to in it when that cannot be seen at once. */
  tell: (w: World, of: ReadonlySet<number>) => string;
  comes?: (w: World) => string;
  /** What the learner does not know yet: "อายุของนิด". */
  thing: string;
  /** Why the facts are enough, when that is not a matter of equations. */
  reason?: (facts: readonly Fact[], left: readonly World[]) => string;
  yesNo?: boolean;
}
type MakeStory = (rng: Rng, level: Level) => Story | null;

const PEOPLE = ['นิด', 'แดง', 'เมย์', 'ก้อย', 'เอก', 'มาลี', 'เจน', 'ฝน', 'แก้ว', 'บอย'];
/** Works a list out when it is first needed. */
const lazy = (make: () => World[]): (() => World[]) => { let kept: World[] | undefined; return () => (kept ??= make()); };
const maybe = <T>(rng: Rng, p: number, list: readonly T[]): T | undefined => (rng.chance(p) ? rng.pick(list) : undefined);
const fit = (worlds: readonly World[], facts: readonly Fact[]): World[] => worlds.filter((w) => facts.every((f) => f.holds(w)));
/** Every list of whole numbers with each one between its low and its high. */
function grid(lows: readonly number[], highs: readonly number[], keep: (w: World) => boolean = () => true): World[] {
  const out: World[] = [], w = [...lows], step = (i: number): void => {
    if (i === lows.length) { const copy = [...w]; if (keep(copy)) out.push(copy); return; }
    for (let v = lows[i] ?? 0; v <= (highs[i] ?? 0); v++) { w[i] = v; step(i + 1); }
  };
  step(0);
  return out;
}
/** Around the true amounts, so that a reason can show numbers close to them. */
const around = (truth: World, room: number): [number, number] => [Math.max(1, Math.min(...truth) - room), Math.max(...truth) + room];
const dot = (row: readonly number[], w: World): number => row.reduce((s, c, i) => s + c * (w[i] ?? 0), 0);
const fact = (text: string, row: readonly number[], value: number, how?: string): Fact => ({ text, holds: (w) => dot(row, w) === value, eq: { row, value, how }, of: row.flatMap((c, i) => (c === 0 ? [] : [i])) });
/** A fact that names no amount. */
const loose = (text: string, of: readonly number[], holds: (w: World) => boolean, note?: string): Fact => ({ text, holds, of, sort: 'loose', ...(note === undefined ? {} : { note }) });

// ---------- people ----------

interface Scene {
  unit: string; low: number; high: number; note: string; ask: (p: string) => string; thing: (p: string) => string; gap: (p: string, q: string) => string;
  own: (p: string, v: number) => string; more: (p: string, q: string, by: string) => string; less: (p: string, q: string, by: string) => string; sum: (p: string, q: string, s: number) => string; times?: (p: string, q: string, k: number) => string;
  over: (p: string, v: number) => string; upTo: (p: string, v: number) => string; after: (p: string, k: number, end: string) => string; before: (p: string, k: number, end: string) => string; steps: readonly number[];
  /** How far p would be ahead of q after q gets k more. For ages both grow, so the lead stays. */
  later?: (p: string, q: string, k: number, left: number) => string;
}
const age: Scene = {
  unit: 'ปี', low: 9, high: 58, note: 'อายุนับเป็นปีเต็ม', ask: (p) => `${p}อายุกี่ปี`, thing: (p) => `อายุของ${p}`, gap: (p, q) => `${p}อายุมากกว่า${q}กี่ปี`, own: (p, v) => `${p}อายุ ${say(v)} ปี`, more: (p, q, by) => `${p}อายุมากกว่า${q}${by}`, less: (p, q, by) => `${p}อายุน้อยกว่า${q}${by}`,
  sum: (p, q, s) => `อายุของ${p}กับ${q}รวมกัน ${say(s)} ปี`, times: (p, q, k) => `อายุของ${p}เป็น ${say(k)} เท่าของอายุ${q}`, over: (p, v) => `${p}อายุเกิน ${say(v)} ปี`, upTo: (p, v) => `${p}อายุไม่เกิน ${say(v)} ปี`, after: (p, k, end) => `อีก ${say(k)} ปี ${p}จะอายุ${end} ปี`, before: (p, k, end) => `เมื่อ ${say(k)} ปีก่อน ${p}อายุ${end} ปี`, steps: [2, 3, 4, 5, 6, 7, 8],
};
const height: Scene = {
  unit: 'เซนติเมตร', low: 146, high: 188, note: 'ส่วนสูงเป็นจำนวนเต็มเซนติเมตร', ask: (p) => `${p}สูงกี่เซนติเมตร`, thing: (p) => `ส่วนสูงของ${p}`, gap: (p, q) => `${p}สูงกว่า${q}กี่เซนติเมตร`, own: (p, v) => `${p}สูง ${say(v)} เซนติเมตร`, more: (p, q, by) => `${p}สูงกว่า${q}${by}`, less: (p, q, by) => `${p}เตี้ยกว่า${q}${by}`,
  sum: (p, q, s) => `ส่วนสูงของ${p}กับ${q}รวมกัน ${say(s)} เซนติเมตร`, over: (p, v) => `${p}สูงเกิน ${say(v)} เซนติเมตร`, upTo: (p, v) => `${p}สูงไม่เกิน ${say(v)} เซนติเมตร`, after: (p, k, end) => `ถ้า${p}สูงขึ้นอีก ${say(k)} เซนติเมตร ${p}จะสูง${end} เซนติเมตร`, before: (p, k, end) => `ก่อนที่${p}จะสูงขึ้น ${say(k)} เซนติเมตรมาเท่าตอนนี้ ${p}สูง${end} เซนติเมตร`, steps: [2, 3, 4, 5, 6, 8], later: (p, q, k, left) => `ถ้า${q}สูงขึ้นอีก ${say(k)} เซนติเมตร ${q}จะยังเตี้ยกว่า${p}อยู่ ${say(left)} เซนติเมตร`,
};
const money: Scene = {
  unit: 'บาท', low: 15, high: 95, note: 'เงินเป็นจำนวนเต็มบาท', ask: (p) => `${p}มีเงินกี่บาท`, thing: (p) => `เงินของ${p}`, gap: (p, q) => `${p}มีเงินมากกว่า${q}กี่บาท`, own: (p, v) => `${p}มีเงิน ${say(v)} บาท`, more: (p, q, by) => `${p}มีเงินมากกว่า${q}${by}`, less: (p, q, by) => `${p}มีเงินน้อยกว่า${q}${by}`,
  sum: (p, q, s) => `${p}กับ${q}มีเงินรวมกัน ${say(s)} บาท`, times: (p, q, k) => `${p}มีเงินเป็น ${say(k)} เท่าของ${q}`, over: (p, v) => `${p}มีเงินเกิน ${say(v)} บาท`, upTo: (p, v) => `${p}มีเงินไม่เกิน ${say(v)} บาท`, after: (p, k, end) => `ถ้า${p}ได้เงินเพิ่ม ${say(k)} บาท ${p}จะมีเงิน${end} บาท`, before: (p, k, end) => `ถ้า${p}ใช้เงินไป ${say(k)} บาท ${p}จะเหลือเงิน${end} บาท`, steps: [5, 8, 10, 12, 15, 20], later: (p, q, k, left) => `ถ้า${q}ได้เงินเพิ่ม ${say(k)} บาท ${q}จะยังมีเงินน้อยกว่า${p}อยู่ ${say(left)} บาท`,
};
const score: Scene = {
  unit: 'คะแนน', low: 31, high: 96, note: 'คะแนนเป็นจำนวนเต็ม', ask: (p) => `${p}สอบได้กี่คะแนน`, thing: (p) => `คะแนนของ${p}`, gap: (p, q) => `${p}สอบได้มากกว่า${q}กี่คะแนน`, own: (p, v) => `${p}สอบได้ ${say(v)} คะแนน`, more: (p, q, by) => `${p}สอบได้มากกว่า${q}${by}`, less: (p, q, by) => `${p}สอบได้น้อยกว่า${q}${by}`,
  sum: (p, q, s) => `คะแนนของ${p}กับ${q}รวมกัน ${say(s)} คะแนน`, over: (p, v) => `${p}สอบได้เกิน ${say(v)} คะแนน`, upTo: (p, v) => `${p}สอบได้ไม่เกิน ${say(v)} คะแนน`, after: (p, k, end) => `ถ้า${p}ทำถูกเพิ่มอีก ${say(k)} คะแนน ${p}จะได้${end} คะแนน`, before: (p, k, end) => `ถ้า${p}ถูกหัก ${say(k)} คะแนน ${p}จะเหลือ${end} คะแนน`, steps: [3, 4, 5, 6, 8, 10], later: (p, q, k, left) => `ถ้า${q}ทำถูกเพิ่มอีก ${say(k)} คะแนน ${q}จะยังได้น้อยกว่า${p}อยู่ ${say(left)} คะแนน`,
};
const books: Scene = {
  unit: 'เล่ม', low: 6, high: 70, note: '', ask: (p) => `${p}มีหนังสือกี่เล่ม`, thing: (p) => `จำนวนหนังสือของ${p}`, gap: (p, q) => `${p}มีหนังสือมากกว่า${q}กี่เล่ม`, own: (p, v) => `${p}มีหนังสือ ${say(v)} เล่ม`, more: (p, q, by) => `${p}มีหนังสือมากกว่า${q}${by}`, less: (p, q, by) => `${p}มีหนังสือน้อยกว่า${q}${by}`,
  sum: (p, q, s) => `${p}กับ${q}มีหนังสือรวมกัน ${say(s)} เล่ม`, times: (p, q, k) => `${p}มีหนังสือเป็น ${say(k)} เท่าของ${q}`, over: (p, v) => `${p}มีหนังสือเกิน ${say(v)} เล่ม`, upTo: (p, v) => `${p}มีหนังสือไม่เกิน ${say(v)} เล่ม`, after: (p, k, end) => `ถ้า${p}ซื้อหนังสือเพิ่ม ${say(k)} เล่ม ${p}จะมีหนังสือ${end} เล่ม`, before: (p, k, end) => `ถ้า${p}ให้หนังสือคนอื่นไป ${say(k)} เล่ม ${p}จะเหลือหนังสือ${end} เล่ม`, steps: [2, 3, 4, 5, 6, 8], later: (p, q, k, left) => `ถ้า${q}ซื้อหนังสือเพิ่ม ${say(k)} เล่ม ${q}จะยังมีหนังสือน้อยกว่า${p}อยู่ ${say(left)} เล่ม`,
};
const SCENES: readonly Scene[] = [age, height, money, score, books];
const opening = (line: string, note: string): string => (line === '' || note === '' ? line + note : `${line} (${note})`);
const unitRow = (i: number, n: number): number[] => Array.from({ length: n }, (_, k) => (k === i ? 1 : 0));
const diffRow = (i: number, j: number, n: number): number[] => Array.from({ length: n }, (_, k) => (k === i ? 1 : k === j ? -1 : 0));

/** One person's own amount, told in a roundabout way. */
function told(rng: Rng, s: Scene, p: string, v: number, at: number, n: number): Fact[] {
  const [k, m] = [rng.pick(s.steps), rng.pick(s.steps)], row = unitRow(at, n);
  return [fact(s.after(p, k, ` ${say(v + k)}`), row, v, `${say(v + k)} − ${say(k)} = ${say(v)}`), ...(s === height || v - m < 1 ? [] : [fact(s.before(p, m, ` ${say(v - m)}`), row, v, `${say(v - m)} + ${say(m)} = ${say(v)}`)])].map((f) => ({ ...f, sort: `told${String(at)}` }));
}
/** "A is 5 more than B", said from either side. */
function apart(rng: Rng, s: Scene, names: readonly string[], w: World, i: number, j: number): Fact[] {
  const by = (w[i] ?? 0) - (w[j] ?? 0), [p, q] = [names[i] ?? '', names[j] ?? ''], amount = ` ${say(Math.abs(by))} ${s.unit}`;
  if (by === 0) return [];
  const up = by > 0 ? s.more(p, q, amount) : s.more(q, p, amount), down = by > 0 ? s.less(q, p, amount) : s.less(p, q, amount);
  return [{ ...fact(rng.pick([up, down]), diffRow(i, j, w.length), by), sort: `apart${String(i)}${String(j)}` }];
}
const multiple = (s: Scene, names: readonly string[], w: World, i: number, j: number): Fact[] => {
  const [a, b] = [w[i] ?? 0, w[j] ?? 0], say1 = s.times;
  if (say1 === undefined || a === b) return [];
  const [x, y, big, small] = a > b ? [i, j, a, b] : [j, i, b, a];
  return big % small === 0 && big / small <= 5 ? [fact(say1(names[x] ?? '', names[y] ?? '', big / small), unitRow(x, w.length).map((v, k) => (k === y ? -big / small : v)), 0)] : [];
};
const showPeople = (names: readonly string[]) => (w: World, of: ReadonlySet<number>): string => names.flatMap((p, i) => (of.has(i) ? [`${p} ${say(w[i] ?? 0)}`] : [])).join(' ');

const person: MakeStory = (rng) => {
  const s = rng.pick(SCENES), names = rng.shuffle(PEOPLE).slice(0, 2), [p = '', q = ''] = names, b = rng.int(s.low, s.high), a = s.times !== undefined && rng.chance(0.4) ? b * rng.int(2, 4) : rng.int(s.low, s.high);
  if (a === b || a > s.high || Math.abs(a - b) < 2 || (s === height && Math.abs(a - b) > 25)) return null;
  const truth = [a, b], links = [...apart(rng, s, names, truth, 0, 1), ...multiple(s, names, truth, 0, 1), fact(s.sum(p, q, a + b), [1, 1], a + b)], base = rng.chance(0.6) ? rng.pick(links) : undefined;
  const facts = [...told(rng, s, p, a, 0, 2), ...told(rng, s, q, b, 1, 2), fact(s.own(q, b), [0, 1], b), ...links.filter((f) => f !== base), loose(a > b ? s.more(p, q, '') : s.less(p, q, ''), [0, 1], (w) => Math.sign((w[0] ?? 0) - (w[1] ?? 0)) === Math.sign(a - b)), loose(s.over(p, a - rng.int(2, 6)), [0], (() => { const low = a - 7; return (w: World): boolean => (w[0] ?? 0) > low; })())];
  // The printed limit and the test must be the same number.
  const limit = a - rng.int(2, 6); facts[facts.length - 1] = loose(s.over(p, limit), [0], (w) => (w[0] ?? 0) > limit);
  const [low, high] = around(truth, 20);
  return { given: opening(base?.text ?? '', s.note), question: s.ask(p), names, truth, base: base?.eq === undefined ? [] : [base.eq], baseOf: base === undefined ? [] : [0, 1], asked: [1, 0], facts, worlds: lazy(() => grid([low, low], [high, high], (w) => base === undefined || base.holds(w))), answer: (w) => w[0] ?? 0, tell: showPeople(names), thing: s.thing(p) };
};

const gap: MakeStory = (rng) => {
  const s = rng.pick(SCENES), names = rng.shuffle(PEOPLE).slice(0, 3), truth = [0, 1, 2].map(() => rng.int(s.low, s.high)), [a = 0, b = 0, c = 0] = truth, [p = '', q = '', r = ''] = names;
  if (a - c < 2 || a === b || b === c || Math.max(...truth) - Math.min(...truth) > 20) return null;
  const sum = (i: number, j: number): Fact => fact(s.sum(names[i] ?? '', names[j] ?? '', (truth[i] ?? 0) + (truth[j] ?? 0)), [0, 1, 2].map((k) => (k === i || k === j ? 1 : 0)), (truth[i] ?? 0) + (truth[j] ?? 0)), links = [...apart(rng, s, names, truth, 0, 1), ...apart(rng, s, names, truth, 1, 2), sum(0, 1), sum(1, 2)];
  const base = rng.chance(0.45) ? rng.pick(links) : undefined, two = fact(s.sum(p, r, a + c), [1, 0, 1], a + c), k = rng.pick(s.steps), [low, high] = around(truth, 5);
  const far = s.later === undefined ? [fact(`อีก ${say(k)} ปี ${p}จะอายุมากกว่า${r} ${say(a - c)} ปี`, [1, 0, -1], a - c, `${say(a - c)} เท่าเดิม เพราะสองคนอายุเพิ่มเท่ากัน`)] : a - c > k ? [fact(s.later(p, r, k, a - c - k), [1, 0, -1], a - c, `${say(k)} + ${say(a - c - k)} = ${say(a - c)}`)] : [];
  const facts = [...far, ...links.filter((f) => f !== base), ...told(rng, s, p, a, 0, 3), ...told(rng, s, r, c, 2, 3), ...told(rng, s, q, b, 1, 3), fact(s.own(q, b), [0, 1, 0], b), two, loose(b > c ? s.more(q, r, '') : s.less(q, r, ''), [1, 2], (w) => Math.sign((w[1] ?? 0) - (w[2] ?? 0)) === Math.sign(b - c)), ...multiple(s, names, truth, 0, 2)];
  return { given: opening(base?.text ?? '', s.note), question: s.gap(p, r), names, truth, base: base?.eq === undefined ? [] : [base.eq], baseOf: base?.of ?? [], asked: [1, 0, -1], facts, worlds: lazy(() => grid([low, low, low], [high, high, high], (w) => (w[0] ?? 0) > (w[2] ?? 0) && (base === undefined || base.holds(w)))), answer: (w) => (w[0] ?? 0) - (w[2] ?? 0), tell: (w, of) => showPeople(names)(w, new Set([...of, 0, 2])), comes: (w) => `ต่างกัน ${say((w[0] ?? 0) - (w[2] ?? 0))}`, thing: 'ผลต่าง' };
};

// ---------- parts of a whole ----------

interface Whole { open: (kinds: string, total: number) => string; kinds: readonly string[]; one: string; be: string }
const WHOLES: readonly Whole[] = [
  { open: (k, n) => `กล่องใบหนึ่งมีลูกบอล${k} รวม ${say(n)} ลูก`, kinds: ['สีแดง', 'สีดำ', 'สีเขียว', 'สีขาว', 'สีฟ้า'], one: 'ลูก', be: 'ลูกบอล' }, { open: (k, n) => `ตะกร้าใบหนึ่งมี${k} รวม ${say(n)} ผล`, kinds: ['ส้ม', 'ฝรั่ง', 'ชมพู่', 'มะม่วง', 'มังคุด'], one: 'ผล', be: '' },
  { open: (k, n) => `ลานจอดรถมี${k} รวม ${say(n)} คัน`, kinds: ['รถเก๋ง', 'รถกระบะ', 'รถตู้', 'รถจักรยานยนต์'], one: 'คัน', be: '' }, { open: (k, n) => `ชั้นหนังสือมี${k} รวม ${say(n)} เล่ม`, kinds: ['นิยาย', 'การ์ตูน', 'ตำราอาหาร', 'นิตยสาร'], one: 'เล่ม', be: '' },
  { open: (k, n) => `ราวแขวนผ้ามีเสื้อ${k} รวม ${say(n)} ตัว`, kinds: ['สีขาว', 'สีดำ', 'สีเทา', 'สีชมพู'], one: 'ตัว', be: 'เสื้อ' }, { open: (k, n) => `แปลงดอกไม้มี${k} รวม ${say(n)} ต้น`, kinds: ['กุหลาบ', 'ดาวเรือง', 'มะลิ', 'ทานตะวัน'], one: 'ต้น', be: '' }, { open: (k, n) => `ห้องประชุมมี${k} รวม ${say(n)} คน`, kinds: ['ข้าราชการ', 'พนักงาน', 'นักศึกษา', 'วิทยากร'], one: 'คน', be: '' },
];
const parts: MakeStory = (rng, level) => {
  const s = rng.pick(WHOLES), n = level === 2 && rng.chance(0.4) ? 2 : 3, names = rng.shuffle(s.kinds).slice(0, n), truth = names.map(() => rng.int(5, 36)), total = truth.reduce((a, b) => a + b, 0), [a = 0, b = 0] = truth, all = truth.map((_, i) => i);
  if (new Set(truth).size < n) return null;
  const at = (i: number): string => `${s.be}${names[i] ?? ''}`, one = s.one, sum = (i: number, j: number): Fact => ({ ...fact(`${at(i)}กับ${names[j] ?? ''}รวมกัน ${say((truth[i] ?? 0) + (truth[j] ?? 0))} ${one}`, all.map((k) => (k === i || k === j ? 1 : 0)), (truth[i] ?? 0) + (truth[j] ?? 0)), sort: `sum${String(i)}${String(j)}` });
  const more = (i: number, j: number): Fact => { const d = (truth[i] ?? 0) - (truth[j] ?? 0), [x, y] = d > 0 ? [i, j] : [j, i]; return fact(rng.chance(0.5) ? `มี${at(x)}มากกว่า${names[y] ?? ''} ${say(Math.abs(d))} ${one}` : `มี${at(y)}น้อยกว่า${names[x] ?? ''} ${say(Math.abs(d))} ${one}`, diffRow(i, j, n), d); };
  const ratio = (i: number, j: number): Fact[] => { const [x, y] = [truth[i] ?? 0, truth[j] ?? 0]; return x > y && x % y === 0 && x / y <= 5 ? [fact(`จำนวน${at(i)}เป็น ${say(x / y)} เท่าของ${names[j] ?? ''}`, all.map((k) => (k === i ? 1 : k === j ? -x / y : 0)), 0)] : []; };
  const own = (i: number): Fact => fact(`มี${at(i)} ${say(truth[i] ?? 0)} ${one}`, unitRow(i, n), truth[i] ?? 0), take = rng.int(2, 4), notA: Fact = { ...fact(`ที่ไม่ใช่${names[0] ?? ''}มีทั้งหมด ${say(total - a)} ${one}`, all.map((k) => (k === 0 ? 0 : 1)), total - a), sort: 'sum12' };
  const gone: Fact[] = a <= take ? [] : [{ ...fact(`ถ้า${one === 'คน' ? `${names[0] ?? ''}ออกจากห้องไป` : `เอา${names[0] ?? ''}ออกไป`} ${say(take)} ${one} จะเหลือ${names[0] ?? ''} ${say(a - take)} ${one}`, unitRow(0, n), a, `${say(a - take)} + ${say(take)} = ${say(a)}`), sort: 'told0' }], half: Fact[] = total % a === 0 && total / a <= 5 ? [fact(`ถ้าแบ่งทั้งหมดเป็น ${say(total / a)} ส่วนเท่ากัน ${names[0] ?? ''}จะเท่ากับ 1 ส่วนพอดี`, unitRow(0, n), a, `${say(total)} ÷ ${say(total / a)} = ${say(a)}`)] : [];
  const vague = loose(a > b ? `มี${at(0)}มากกว่า${names[1] ?? ''}` : `มี${at(0)}น้อยกว่า${names[1] ?? ''}`, [0, 1], (w) => Math.sign((w[0] ?? 0) - (w[1] ?? 0)) === Math.sign(a - b));
  const facts = n === 2 ? [own(1), more(0, 1), ...ratio(0, 1), ...ratio(1, 0), ...gone, ...half, vague, loose(`มี${at(0)}ไม่ต่ำกว่า ${say(a - take)} ${one}`, [0], (w) => (w[0] ?? 0) >= a - take)]
    : [own(1), own(2), more(0, 1), more(0, 2), more(1, 2), sum(0, 1), sum(0, 2), sum(1, 2), ...ratio(0, 1), ...ratio(0, 2), ...ratio(1, 0), ...ratio(1, 2), notA, vague, ...gone, ...half];
  const base: Equation = { row: all.map(() => 1), value: total };
  return { given: s.open(n === 2 ? names.join('กับ') : `${names.slice(0, -1).join(' ')} และ${names.at(-1) ?? ''}`, total), question: `มี${at(0)}กี่${one}`, names, truth, base: [base], baseOf: all, asked: unitRow(0, n), facts, worlds: lazy(() => grid(all.slice(1).map(() => 1), all.slice(1).map(() => total)).map((w) => [total - w.reduce((x, y) => x + y, 0), ...w]).filter((w) => (w[0] ?? 0) >= 1)), answer: (w) => w[0] ?? 0, tell: showPeople(names), thing: `จำนวน${names[0] ?? ''}` };
};

// ---------- prices ----------

interface Ware { name: string; one: string; low: number; high: number }
const WARES: readonly (readonly [Ware, Ware])[] = [
  [{ name: 'ปากกา', one: 'ด้าม', low: 6, high: 30 }, { name: 'สมุด', one: 'เล่ม', low: 10, high: 40 }], [{ name: 'ส้ม', one: 'กิโลกรัม', low: 25, high: 70 }, { name: 'เงาะ', one: 'กิโลกรัม', low: 20, high: 60 }], [{ name: 'กาแฟ', one: 'แก้ว', low: 30, high: 70 }, { name: 'ขนมปัง', one: 'ชิ้น', low: 15, high: 45 }],
  [{ name: 'สบู่', one: 'ก้อน', low: 12, high: 40 }, { name: 'ยาสีฟัน', one: 'หลอด', low: 25, high: 75 }], [{ name: 'ไข่เจียว', one: 'จาน', low: 30, high: 60 }, { name: 'ต้มยำ', one: 'ถ้วย', low: 45, high: 95 }], [{ name: 'ตั๋วเด็ก', one: 'ใบ', low: 20, high: 60 }, { name: 'ตั๋วผู้ใหญ่', one: 'ใบ', low: 40, high: 95 }],
];
const price: MakeStory = (rng) => {
  const [x, y] = (rng.chance(0.5) ? rng.pick(WARES) : rng.pick(WARES).toReversed()) as [Ware, Ware], a = rng.int(x.low, x.high), b = rng.int(y.low, y.high), names = [x.name, y.name], truth = [a, b];
  if (Math.abs(a - b) < 2) return null;
  const basket = (m: number, n: number): Fact => ({ ...fact(`${x.name} ${say(m)} ${x.one}กับ${y.name} ${say(n)} ${y.one} ราคารวม ${say(m * a + n * b)} บาท`, [m, n], m * a + n * b), sort: `basket${String(m)}${String(n)}` });
  const many = (g: 0 | 1, k: number): Fact => { const [w, v] = g === 0 ? [x, a] : [y, b], note = [20, 50, 100, 500, 1000].find((t) => t > k * v); return note !== undefined && rng.chance(0.4) ? fact(`จ่ายธนบัตร ${say(note)} บาท ซื้อ${w.name} ${say(k)} ${w.one} ได้เงินทอน ${say(note - k * v)} บาท`, unitRow(g, 2), v, `(${say(note)} − ${say(note - k * v)}) ÷ ${say(k)} = ${say(v)}`) : fact(`ซื้อ${w.name} ${say(k)} ${w.one} จ่าย ${say(k * v)} บาท`, unitRow(g, 2).map((c) => c * k), k * v); };
  const [k, m, n] = [rng.int(2, 5), rng.int(1, 3), rng.int(1, 3)], apartBy = fact(a > b ? `${x.name}${x.one}หนึ่งแพงกว่า${y.name}${y.one}หนึ่ง ${say(a - b)} บาท` : `${x.name}${x.one}หนึ่งถูกกว่า${y.name}${y.one}หนึ่ง ${say(b - a)} บาท`, [1, -1], a - b);
  const vague = loose(a > b ? `${x.name}${x.one}หนึ่งแพงกว่า${y.name}${y.one}หนึ่ง` : `${x.name}${x.one}หนึ่งถูกกว่า${y.name}${y.one}หนึ่ง`, [0, 1], (w) => Math.sign((w[0] ?? 0) - (w[1] ?? 0)) === Math.sign(a - b));
  const pool = [basket(m, n), basket(m * 2, n * 2), basket(m + 1, n), basket(m, n + 1), apartBy], base = rng.chance(0.4) ? rng.pick(pool.slice(0, 2)) : undefined;
  return { given: `ร้านหนึ่งขาย${x.name}ทุก${x.one}ราคาเดียวกัน และ${y.name}ทุก${y.one}ราคาเดียวกัน (ราคาเป็นจำนวนเต็มบาท)${base === undefined ? '' : ` ${base.text}`}`, question: `${x.name}${x.one}ละกี่บาท`, names, truth, base: base?.eq === undefined ? [] : [base.eq], baseOf: base?.of ?? [], asked: [1, 0], facts: [...pool.filter((f) => f !== base), many(0, k), many(1, rng.int(2, 5)), vague], worlds: lazy(() => grid([1, 1], [105, 105], (w) => base === undefined || base.holds(w))), answer: (w) => w[0] ?? 0, tell: showPeople(names), thing: `ราคา${x.name}` };
};

// ---------- a product: price by amount, speed by time ----------

/** `open` says that every one costs or brings the same; without it the facts could not be put together. */
interface Product { open: string; openAmount: (v: number) => string; openRate: (v: number) => string; rate: (v: number) => string; amount: (v: number) => string; ask: string; rates: readonly number[]; amounts: readonly number[]; another: (v: number) => string; extra: (k: number, v: number) => string; whole: (v: number, rng: Rng) => [string, string] | null; over: (v: number) => string; names: readonly [string, string, string]; unit: string }
const change = (what: string) => (v: number): [string, string] | null => { const bill = [100, 500, 1000].find((b) => b > v); return bill === undefined ? null : [`จ่ายค่า${what}ด้วยเงิน ${say(bill)} บาท ได้เงินทอน ${say(bill - v)} บาท`, `${say(bill)} − ${say(bill - v)} = ${say(v)}`]; };
const buy = (who: string, what: string, one: string, rates: readonly number[]): Product => ({ open: `${what}ทุก${one}ราคาเท่ากัน`, openAmount: (v) => `${who}ซื้อ${what} ${say(v)} ${one} ทุก${one}ราคาเท่ากัน`, openRate: (v) => `${what}ราคา${one}ละ ${say(v)} บาท`, rate: (v) => `${what}ราคา${one}ละ ${say(v)} บาท`, amount: (v) => `${who}ซื้อ${what} ${say(v)} ${one}`, ask: `${who}จ่ายค่า${what}ทั้งหมดกี่บาท`, rates, amounts: [2, 3, 4, 5, 6, 7, 8, 9], another: (v) => `ถ้าซื้อเพิ่มอีก 1 ${one} จะจ่ายเพิ่ม ${say(v)} บาท`, extra: (k, v) => `ถ้าซื้อเพิ่มอีก ${say(k)} ${one} จะจ่ายทั้งหมด ${say(v)} บาท`, whole: change(what), over: (v) => `${who}ซื้อ${what}มากกว่า ${say(v)} ${one}`, names: [`${one}ละ`, 'จำนวน', 'จ่าย'], unit: 'บาท' });
const PRODUCTS: readonly Product[] = [
  buy('นิด', 'ส้ม', 'กิโลกรัม', [30, 35, 40, 45, 50, 55, 60]), buy('แดง', 'น้ำดื่ม', 'แพ็ก', [39, 45, 48, 52, 55]), buy('ก้อย', 'ต้นไม้', 'กระถาง', [25, 35, 45, 60, 80]), buy('เอก', 'ข้าวกล่อง', 'กล่อง', [40, 45, 50, 55, 60, 65]),
  { open: 'รถคันหนึ่งวิ่งด้วยความเร็วคงที่', openAmount: (v) => `รถคันหนึ่งวิ่งด้วยความเร็วคงที่มาแล้ว ${say(v)} ชั่วโมง`, openRate: (v) => `รถคันหนึ่งวิ่งด้วยความเร็วคงที่ ${say(v)} กิโลเมตรต่อชั่วโมง`, rate: (v) => `รถวิ่งเร็ว ${say(v)} กิโลเมตรต่อชั่วโมง`, amount: (v) => `รถวิ่งมาแล้ว ${say(v)} ชั่วโมง`, ask: 'รถคันนี้วิ่งไปแล้วกี่กิโลเมตร', rates: [40, 45, 50, 60, 65, 70, 75, 80, 90], amounts: [2, 3, 4, 5, 6, 7],
    another: (v) => `ถ้าวิ่งต่อด้วยความเร็วเท่าเดิมอีก 1 ชั่วโมง จะไกลขึ้นอีก ${say(v)} กิโลเมตร`, extra: (k, v) => `ถ้าวิ่งต่อด้วยความเร็วเท่าเดิมอีก ${say(k)} ชั่วโมง จะวิ่งได้รวม ${say(v)} กิโลเมตร`, whole: (v) => [`อีก ${say(700 - v)} กิโลเมตร จะวิ่งครบ 700 กิโลเมตร`, `700 − ${say(700 - v)} = ${say(v)}`], over: (v) => `รถวิ่งมาแล้วนานกว่า ${say(v)} ชั่วโมง`, names: ['ชั่วโมงละ', 'เวลา', 'ระยะทาง'], unit: 'กิโลเมตร' },
  { open: 'ช่างคนหนึ่งปูกระเบื้องได้จำนวนแผ่นเท่ากันทุกวัน', openAmount: (v) => `ช่างคนหนึ่งปูกระเบื้องมาแล้ว ${say(v)} วัน ได้จำนวนแผ่นเท่ากันทุกวัน`, openRate: (v) => `ช่างคนหนึ่งปูกระเบื้องได้วันละ ${say(v)} แผ่นเท่ากันทุกวัน`, rate: (v) => `ช่างปูกระเบื้องได้วันละ ${say(v)} แผ่น`, amount: (v) => `ช่างปูกระเบื้องมาแล้ว ${say(v)} วัน`, ask: 'ช่างปูกระเบื้องไปแล้วทั้งหมดกี่แผ่น', rates: [35, 40, 45, 48, 50, 60, 75, 80], amounts: [3, 4, 5, 6, 7, 8, 9],
    another: (v) => `ถ้าทำต่ออีก 1 วัน จะปูได้เพิ่มอีก ${say(v)} แผ่น`, extra: (k, v) => `ถ้าทำต่ออีก ${say(k)} วัน จะปูได้รวม ${say(v)} แผ่น`, whole: (v) => [`เดิมมีกระเบื้อง 800 แผ่น ตอนนี้ยังไม่ได้ปู ${say(800 - v)} แผ่น`, `800 − ${say(800 - v)} = ${say(v)}`], over: (v) => `ช่างทำงานมาแล้วมากกว่า ${say(v)} วัน`, names: ['วันละ', 'จำนวนวัน', 'ปูได้'], unit: 'แผ่น' },
];
const total: MakeStory = (rng) => {
  const s = rng.pick(PRODUCTS), r = rng.pick(s.rates), n = rng.pick(s.amounts), v = r * n, k = rng.int(2, 3), told1 = s.whole(v, rng), mode = rng.pick(['none', 'none', 'rate', 'amount'] as const), under = n - 1;
  const rate: Fact = { text: s.rate(r), holds: (w) => w[0] === r, of: [0], sort: 'rate', note: `${s.names[0]} ${say(r)}` }, amount: Fact = { text: s.amount(n), holds: (w) => w[1] === n, of: [1], sort: 'amount', note: `${s.names[1]} ${say(n)}` }, another: Fact = { text: s.another(r), holds: (w) => w[0] === r, of: [0], sort: 'rate', note: `${s.names[0]} ${say(r)}` };
  const extra: Fact = { text: s.extra(k, (n + k) * r), holds: (w) => (w[0] ?? 0) * ((w[1] ?? 0) + k) === (n + k) * r, of: [0, 1], note: `รวมกับที่เพิ่มอีก ${say(k)} ได้ ${say((n + k) * r)}` }, half: Fact = { text: `ครึ่งหนึ่งของ${s.names[2] === 'จ่าย' ? 'เงินที่จ่ายทั้งหมด' : s.names[2] === 'ระยะทาง' ? 'ระยะทางที่วิ่งไปแล้ว' : 'จำนวนที่ปูได้ทั้งหมด'}คือ ${say(v / 2)} ${s.unit}`, holds: (w) => (w[0] ?? 0) * (w[1] ?? 0) === v, of: [0, 1], sort: 'whole', note: `${say(v / 2)} × 2 = ${say(v)}` };
  const whole: Fact[] = [...(told1 === null ? [] : [{ text: told1[0], holds: (w: World): boolean => (w[0] ?? 0) * (w[1] ?? 0) === v, of: [0, 1], sort: 'whole', note: told1[1] }]), ...(v % 2 === 0 ? [half] : [])];
  const base = mode === 'rate' ? rate : mode === 'amount' ? amount : undefined, facts = [...(mode === 'rate' ? [amount, extra] : mode === 'amount' ? [rate, another, extra] : [rate, amount, another, extra]), ...whole, { ...loose(s.over(under), [1], (w) => (w[1] ?? 0) > under) }];
  const within = (top: number, many: number): World[] => grid([1, 1], [top, many], (w) => base === undefined || base.holds(w));
  return { given: mode === 'rate' ? s.openRate(r) : mode === 'amount' ? s.openAmount(n) : s.open, question: s.ask, names: s.names, truth: [r, n], base: [], baseOf: base?.of ?? [], facts, worlds: lazy(() => within(120, 20)), wider: lazy(() => within(400, 40)), answer: (w) => (w[0] ?? 0) * (w[1] ?? 0), thing: s.names[2] === 'จ่าย' ? 'เงินที่จ่าย' : s.names[2] === 'ระยะทาง' ? 'ระยะทาง' : 'จำนวนแผ่น',
    tell: (w) => `${s.names[0]} ${say(w[0] ?? 0)} ${s.names[1]} ${say(w[1] ?? 0)}`, comes: (w) => `${s.names[2]} ${say((w[0] ?? 0) * (w[1] ?? 0))}`,
    reason: (used) => {
      const direct = used.find((f) => f.sort === 'whole'); if (direct !== undefined) return direct.note ?? '';
      const has = (sort: string): boolean => used.some((f) => f.sort === sort) || base?.sort === sort, ending = used.includes(extra);
      if (has('rate') && has('amount')) return `${say(r)} × ${say(n)} = ${say(v)}`;
      if (ending && has('rate')) return `ตัดส่วนที่เพิ่มออก ${say((n + k) * r)} − ${say(k)} × ${say(r)} = ${say(v)}`;
      return ending && has('amount') ? `${s.names[0]} ${say((n + k) * r)} ÷ ${say(n + k)} = ${say(r)} แล้ว ${say(r)} × ${say(n)} = ${say(v)}` : '';
    } };
};

// ---------- places on a straight road ----------

const ROADS = [['บ้าน', 'ตลาด', 'โรงเรียน'], ['วัด', 'อนามัย', 'ตลาด'], ['สถานีรถไฟ', 'โรงแรม', 'ชายหาด'], ['ที่ทำงาน', 'ร้านอาหาร', 'ธนาคาร'], ['สนามบิน', 'ปั๊มน้ำมัน', 'โรงพยาบาล'], ['ด่านตรวจ', 'น้ำตก', 'จุดชมวิว'], ['ที่ว่าการอำเภอ', 'โรงพัก', 'ไปรษณีย์']] as const;
const road: MakeStory = (rng) => {
  const [A, B, C] = rng.shuffle(rng.pick(ROADS)) as [string, string, string], inside = rng.chance(0.65), b = rng.int(2, 14), c = inside ? b + (rng.chance(0.25) ? b : rng.int(2, 12)) : rng.pick([-1, 1]) * rng.int(2, 14), far = Math.abs(c), bc = Math.abs(c - b);
  if (b === c || far > 24 || bc < 2) return null;
  const km = 'กิโลเมตร', between = (w: World): boolean => ((w[0] ?? 0) < (w[1] ?? 0)), ab: Fact = { text: `${A}อยู่ห่างจาก${B} ${say(b)} ${km}`, holds: (w) => w[0] === b, of: [0], sort: 'ab' }, near: Fact = { text: `${B}อยู่ห่างจาก${C} ${say(bc)} ${km}`, holds: (w) => Math.abs((w[0] ?? 0) - (w[1] ?? 0)) === bc, of: [1], sort: 'bc' };
  const middle: Fact = { text: `${B}อยู่ระหว่าง${A}กับ${C}`, holds: between, of: [0, 1], sort: 'order' }, midpoint: Fact = { text: `${B}อยู่กึ่งกลางระหว่าง${A}กับ${C}พอดี`, holds: (w) => w[1] === 2 * (w[0] ?? 0), of: [0, 1], sort: 'order' }, round: Fact = { text: `ไปกลับระหว่าง${A}กับ${C} 1 รอบเป็นระยะ ${say(far * 2)} ${km}`, holds: (w) => Math.abs(w[1] ?? 0) === far, of: [1], sort: 'ac' };
  const quarter: Fact = { text: `${A}อยู่ห่างจาก${C}ไม่ถึง ${say(far + 5)} ${km}`, holds: (w) => Math.abs(w[1] ?? 0) < far + 5, of: [1], sort: 'loose' }, longer: Fact = { text: `${A}อยู่ใกล้${B}มากกว่าใกล้${C}`, holds: (w) => (w[0] ?? 0) < Math.abs(w[1] ?? 0), of: [0, 1], sort: 'loose' };
  const walk: Fact = { text: `ขับรถจาก${A}แวะ${B}แล้วไปต่อถึง${C} รวม ${say(b + bc)} ${km}`, holds: (w) => (w[0] ?? 0) + Math.abs((w[1] ?? 0) - (w[0] ?? 0)) === b + bc, of: [0, 1], sort: 'path' }, open = maybe(rng, 0.75, inside ? [middle, middle, ab, near] : [ab, near]);
  const facts = [ab, near, round, walk, ...(inside ? [middle] : []), ...(c === 2 * b ? [midpoint] : []), ...(far > b ? [longer] : []), quarter].filter((f) => f !== open && !(f === midpoint && open === middle && rng.chance(0.3)));
  const line = (step: number): World[] => { const out: World[] = []; for (let x = step; x <= 30; x += step) for (let y = -50; y <= 50; y += step) if (y !== 0 && y !== x && (open === undefined || open.holds([x, y]))) out.push([x, y]); return out; };
  const place = (w: World): string => { const row = ([[0, A], [w[0] ?? 0, B], [w[1] ?? 0, C]] as [number, string][]).sort((p, q) => p[0] - q[0]), [g, h] = [(row[1]?.[0] ?? 0) - (row[0]?.[0] ?? 0), (row[2]?.[0] ?? 0) - (row[1]?.[0] ?? 0)]; return `เรียง ${row.map(([, name]) => name).join(' ')} เว้นช่วง ${say(g)} กับ ${say(h)}`; };
  return { given: `${A} ${B} และ${C}อยู่บนถนนตรงเส้นเดียวกัน${open === undefined ? '' : ` ${open.text}`}`, question: `${A}อยู่ห่างจาก${C}กี่${km}`, names: [A, B, C], truth: [b, c], base: [], baseOf: [0, 1], facts, worlds: lazy(() => line(1)), wider: lazy(() => line(0.5)), answer: (w) => Math.abs(w[1] ?? 0), thing: `ระยะจาก${A}ถึง${C}`,
    tell: place, comes: (w) => `${A}ห่างจาก${C} ${say(Math.abs(w[1] ?? 0))}`,
    reason: (used) => {
      const on = [...used, ...(open === undefined ? [] : [open])], has = (f: Fact): boolean => on.includes(f);
      if (used.includes(round)) return `ไปกลับคือสองเที่ยว ${say(far * 2)} ÷ 2 = ${say(far)}`;
      if (has(walk) && (has(middle) || has(midpoint))) return `${B}อยู่ระหว่างทาง ไม่ได้ย้อนกลับ ระยะรวมจึงเท่ากับระยะจาก${A}ถึง${C} คือ ${say(far)}`;
      if (has(midpoint)) return `กึ่งกลางแปลว่าสองช่วงยาวเท่ากัน ${say(b)} × 2 = ${say(far)}`;
      if (has(ab) && has(near) && has(middle)) return `${B}อยู่ระหว่างทาง เอาสองช่วงมาต่อกัน ${say(b)} + ${say(bc)} = ${say(far)}`;
      return '';
    } };
};

// ---------- yes or no ----------

/** Is it over a limit? Facts that only give a bound can be enough. */
const limit: MakeStory = (rng) => {
  const s = rng.pick(SCENES), names = rng.shuffle(PEOPLE).slice(0, 2), [p = '', q = ''] = names, x = rng.int(s.low + 4, s.high), y = rng.int(s.low, s.high), t = x + rng.pick([-12, -9, -7, -6, -5, -4, -3, 0, 2, 3, 4, 5, 6, 7, 9, 12]), [k, m] = [rng.pick(s.steps), rng.pick(s.steps)];
  if (x === y || t < s.low || t > s.high || Math.abs(x - y) > 25) return null;
  const below = x - rng.int(1, 9), above = x + rng.int(0, 8), floor = x - rng.int(1, 9), roof = x + rng.int(0, 8), low2 = y - rng.int(1, 6), X = (w: World): number => w[0] ?? 0, Y = (w: World): number => w[1] ?? 0;
  const facts: Fact[] = [
    { text: s.after(p, k, `เกิน ${say(below + k)}`), holds: (w) => X(w) > below, of: [0], sort: 'x', note: `${say(below + k)} − ${say(k)} = ${say(below)} แปลว่าตอนนี้เกิน ${say(below)}` }, ...(floor === t ? [] : [{ text: s.over(p, floor), holds: (w: World) => X(w) > floor, of: [0], sort: 'x4', note: `${p} > ${say(floor)}` }]),
    { text: s.upTo(p, above), holds: (w) => X(w) <= above, of: [0], sort: 'x2', note: `${p} ไม่เกิน ${say(above)}` },
    ...(s === height || x - m < 1 ? [] : [{ text: s.before(p, m, `ไม่เกิน ${say(roof - m)}`), holds: (w: World) => X(w) <= roof, of: [0], sort: 'x3', note: `${say(roof - m)} + ${say(m)} = ${say(roof)} แปลว่าตอนนี้ไม่เกิน ${say(roof)}` }]),
    { text: x > y ? s.more(p, q, '') : s.less(p, q, ''), holds: (w) => Math.sign(X(w) - Y(w)) === Math.sign(x - y), of: [0, 1], sort: 'link', note: `${p} ${x > y ? '>' : '<'} ${q}` }, { text: x > y ? s.more(p, q, ` ${say(x - y)} ${s.unit}`) : s.less(p, q, ` ${say(y - x)} ${s.unit}`), holds: (w) => X(w) - Y(w) === x - y, of: [0, 1], sort: 'link', note: `${p} = ${q} ${x > y ? '+' : '−'} ${say(Math.abs(x - y))}` },
    { text: s.own(q, y), holds: (w) => Y(w) === y, of: [1], sort: 'y', note: `${q} = ${say(y)}` }, { text: s.over(q, low2), holds: (w) => Y(w) > low2, of: [1], sort: 'y', note: `${q} > ${say(low2)}` }, { text: s.upTo(q, y + 3), holds: (w) => Y(w) <= y + 3, of: [1], sort: 'y', note: `${q} ไม่เกิน ${say(y + 3)}` },
  ];
  const span = (room: number): World[] => { const [lo, hi] = around([x, y, t], room); return grid([lo, lo], [hi, hi]); };
  return { given: s.note, question: `${s.over(p, t)} ใช่หรือไม่`, names, truth: [x, y], base: [], baseOf: [], facts, worlds: lazy(() => span(12)), wider: lazy(() => span(30)), answer: (w) => Number(X(w) > t), yesNo: true, thing: 'คำตอบ', tell: (w, of) => showPeople(names)(w, new Set([...of, 0])),
    reason: (used, left) => { const all = left.map(X), yes = (all[0] ?? 0) > t, [least, most] = [Math.min(...all), Math.max(...all)]; return `${used.map((f) => f.note).join(' และ ')} ${s.thing(p)}${least === most ? `จึงเป็น ${say(least)} ซึ่ง${yes ? '' : 'ไม่'}` : yes ? `น้อยที่สุดคือ ${say(least)} ก็ยัง` : `มากที่สุดคือ ${say(most)} ยังไม่`}เกิน ${say(t)} ตอบได้แน่ว่า${yes ? 'ใช่' : 'ไม่ใช่'}`; } };
};
/** Is one ahead of the other? Facts that put the three in a row can be enough. */
const ahead: MakeStory = (rng) => {
  const s = rng.pick(SCENES), names = rng.shuffle(PEOPLE).slice(0, 3), [p = '', q = ''] = names, truth = [0, 1, 2].map(() => rng.int(s.low, s.high));
  if (new Set(truth).size < 3 || Math.max(...truth) - Math.min(...truth) > 14) return null;
  const at = (w: World, i: number): number => w[i] ?? 0, link = (i: number, j: number): Fact => { const up = (truth[i] ?? 0) > (truth[j] ?? 0), [a, b] = [names[i] ?? '', names[j] ?? '']; return { text: rng.chance(0.5) ? (up ? s.more(a, b, '') : s.less(a, b, '')) : up ? s.less(b, a, '') : s.more(b, a, ''), holds: (w) => at(w, i) > at(w, j) === up && at(w, i) !== at(w, j), of: [i, j], sort: `link${String(i)}${String(j)}`, note: up ? `${a} > ${b}` : `${b} > ${a}` }; };
  const exact = (i: number, j: number): Fact => { const d = (truth[i] ?? 0) - (truth[j] ?? 0), [a, b] = d > 0 ? [names[i] ?? '', names[j] ?? ''] : [names[j] ?? '', names[i] ?? '']; return { text: rng.chance(0.5) ? s.more(a, b, ` ${say(Math.abs(d))} ${s.unit}`) : s.less(b, a, ` ${say(Math.abs(d))} ${s.unit}`), holds: (w) => at(w, i) - at(w, j) === d, of: [i, j], sort: `link${String(i)}${String(j)}`, note: `${a} = ${b} + ${say(Math.abs(d))}` }; };
  const own = (i: number): Fact => ({ text: s.own(names[i] ?? '', truth[i] ?? 0), holds: (w) => at(w, i) === truth[i], of: [i], sort: `own${String(i)}`, note: `${names[i] ?? ''} = ${say(truth[i] ?? 0)}` });
  const base = maybe(rng, 0.6, [link(0, 2), link(1, 2), own(2)]), facts = [link(0, 2), link(1, 2), exact(0, 1), exact(0, 2), exact(1, 2), own(0), own(1), own(2)].filter((f) => f.text !== base?.text && !(base !== undefined && f.sort === base.sort));
  const open = (w: World): boolean => at(w, 0) !== at(w, 1) && (base === undefined || base.holds(w)), [lo, hi] = around(truth, 3);
  // Halves as well: an order that only holds because the amounts are whole is not asked.
  const halves = (): World[] => grid([lo, lo, lo].map((v) => 2 * v), [hi, hi, hi].map((v) => 2 * v)).map((w) => w.map((v) => v / 2)).filter(open);
  // The third person may be far from the two: "เธอมากกว่าบอย 12" says nothing of how much that is. So the third runs over a wide range and the others stay near the third or keep the printed amount.
  const far = (): World[] => { const out: World[] = []; for (let r = 1; r <= hi + 40; r++) { const near = (own: number): number[] => [...new Set([own, ...Array.from({ length: 33 }, (_, i) => r - 16 + i)])].filter((v) => v >= 1); for (const x of near(truth[0] ?? 0)) for (const y of near(truth[1] ?? 0)) { const w = [x, y, r]; if (open(w)) out.push(w); } } return out; };
  return { given: [base?.text ?? '', `${p}กับ${q}${s === height ? 'สูง' : s === age ? 'อายุ' : s === score ? 'ได้คะแนน' : s === money ? 'มีเงิน' : 'มีหนังสือ'}ไม่เท่ากัน`].filter((t) => t !== '').join(' '), question: `${s.more(p, q, '')} ใช่หรือไม่`, names, truth, base: [], baseOf: base?.of ?? [], facts, worlds: lazy(() => grid([lo, lo, lo], [hi, hi, hi], open)), wider: lazy(() => [...halves(), ...far()]), answer: (w) => Number(at(w, 0) > at(w, 1)), yesNo: true, thing: 'คำตอบ', tell: (w, of) => showPeople(names)(w, new Set([...of, 0, 1])),
    reason: (used, left) => { const yes = at(left[0] ?? [], 0) > at(left[0] ?? [], 1); return `${[...(base === undefined ? [] : [base]), ...used].map((f) => f.note).join(' และ ')} เรียงแล้ว${yes ? p : q} > ${yes ? q : p} ทุกแบบ ตอบได้แน่ว่า${yes ? 'ใช่' : 'ไม่ใช่'}`; } };
};
/** Does a number divide, or is it even? */
const divides: MakeStory = (rng) => {
  const n = rng.int(6, 90), d = rng.pick([2, 3, 4, 5, 6, 8, 9, 10, 12]), N = (w: World): number => w[0] ?? 0, by = (k: number): Fact => (n % k === 0 ? { text: rng.chance(0.5) ? `n หารด้วย ${say(k)} ลงตัว` : `${say(k)} เป็นตัวหารของ n`, holds: (w: World) => N(w) % k === 0, of: [0], sort: `by${String(k)}` } : { text: `n หารด้วย ${say(k)} เหลือเศษ ${say(n % k)}`, holds: (w: World) => N(w) % k === n % k, of: [0], sort: `by${String(k)}` });
  const odd = (v: number): string => (v % 2 === 0 ? 'คู่' : 'คี่'), shift = rng.pick([1, 3, 5, 7]), times = rng.pick([3, 5, 7]), low = n - rng.int(1, 5), high = n + rng.int(1, 5), next = rng.int(1, 6);
  const facts: Fact[] = [...[2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 16, 18, 20, 24].filter((k) => k !== d && (k <= 10 || k % d === 0)).map(by), { text: `n + ${say(shift)} เป็นจำนวน${odd(n + shift)}`, holds: (w: World) => (N(w) + shift) % 2 === (n + shift) % 2, of: [0], sort: 'by2' }, { text: `${say(times)} × n เป็นจำนวน${odd(n * times)}`, holds: (w: World) => (N(w) * times) % 2 === (n * times) % 2, of: [0], sort: 'by2' },
    { text: `n มากกว่า ${say(low)} แต่น้อยกว่า ${say(high)}`, holds: (w: World) => N(w) > low && N(w) < high, of: [0], sort: 'range' }, { text: `n + ${say(next)} หารด้วย ${say(d)} ลงตัว`, holds: (w: World) => (N(w) + next) % d === 0, of: [0], sort: 'shift' }].filter((f) => f.holds([n]));
  const span = (top: number): World[] => Array.from({ length: top }, (_, i) => [i + 1]), said = (w: World): string => `${say(N(w))} ${N(w) % d === 0 ? 'ลงตัว' : `เหลือเศษ ${say(N(w) % d)}`}`;
  return { given: 'n เป็นจำนวนเต็มบวก', question: `n หารด้วย ${say(d)} ลงตัวใช่หรือไม่`, names: ['n'], truth: [n], base: [], baseOf: [], facts, worlds: lazy(() => span(720)), wider: lazy(() => span(2160)), answer: (w) => Number(N(w) % d === 0), yesNo: true, thing: 'คำตอบ', tell: (w) => `n = ${say(N(w))}`,
    reason: (_, left) => { const yes = N(left[0] ?? []) % d === 0, show = left.slice(0, 3); return `n เป็นได้แค่ ${show.map((w) => say(N(w))).join(', ')}${left.length > 3 ? ' ไปเรื่อย ๆ' : ''} หารด้วย ${say(d)} แล้ว${yes ? 'ลงตัวทุกตัว' : `ไม่มีตัวไหนลงตัว เช่น ${said(show[0] ?? [])}`} ตอบได้แน่ว่า${yes ? 'ใช่' : 'ไม่ใช่'}`; } };
};

// ---------- the question ----------

const toEnough = (one: boolean, two: boolean, both: boolean): Enough => (one && two ? 3 : one ? 0 : two ? 1 : both ? 2 : 4);
/** Facts are enough when every world that fits them gives one answer. */
function single(s: Story, worlds: readonly World[], facts: readonly Fact[]): boolean {
  let first: number | undefined;
  for (const w of worlds) {
    if (!facts.every((f) => f.holds(w))) continue;
    const a = s.answer(w); first ??= a;
    if (a !== first) return false;
  }
  return first !== undefined;
}
/** Equations settle the question when it can be built out of them. Other facts are tried over the worlds. */
const quickly = (s: Story, facts: readonly Fact[]): boolean => (s.asked === undefined ? single(s, s.worlds(), facts) : settles([...s.base, ...facts.flatMap((f) => (f.eq === undefined ? [] : [f.eq]))].map((e) => [...e.row]), [...s.asked]));

interface Judged { enough: boolean; text: string }
/** Enough: the steps that reach the answer. Not enough: two worlds that fit and answer differently. */
function judge(s: Story, facts: readonly Fact[]): Judged | null {
  const left = fit(s.worlds(), facts), enough = quickly(s, facts);
  if (enough !== (s.asked === undefined ? single(s, s.wider?.() ?? [], facts) : single(s, left, []))) return null;
  if (enough) {
    if (s.asked === undefined) { const text = s.reason?.(facts, left) ?? ''; return text === '' ? null : { enough, text }; }
    const got = derive([...s.base, ...facts.flatMap((f) => (f.eq === undefined ? [] : [f.eq]))], s.asked, s.names);
    return got?.value !== s.answer(s.truth) ? null : { enough, text: got.trail.join(' แล้ว ') };
  }
  const own = s.answer(s.truth), off = (w: World): number => w.reduce((d, v, i) => d + Math.abs(v - (s.truth[i] ?? 0)), 0), of = new Set([...s.baseOf, ...facts.flatMap((f) => f.of)]);
  const others = left.filter((w) => s.answer(w) !== own), kinds = new Set(others.map(s.answer));
  // The nearest world whose answer is clearly another one.
  const score = (w: World): number => off(w) + (s.yesNo === true || Math.abs(s.answer(w) - own) > 2 ? 0 : 20), other = others.length === 0 ? undefined : others.reduce((best, w) => (score(w) < score(best) ? w : best));
  if (other === undefined || (s.yesNo !== true && kinds.size < 2)) return null;
  for (const [i] of (s.asked ?? []).entries()) if (s.asked?.[i] !== 0) of.add(i);
  if (s.yesNo === true) { const said = (w: World): string => (s.answer(w) === 1 ? 'ใช่' : 'ไม่ใช่'); return { enough, text: `ถ้า ${s.tell(s.truth, of)} ตอบว่า${said(s.truth)} ถ้า ${s.tell(other, of)} ตอบว่า${said(other)} ตรงข้อมูลทั้งสองแบบ` }; }
  const might = (w: World): string => `${s.tell(w, of)}${s.comes === undefined ? '' : ` ${s.comes(w)}`}`;
  return { enough, text: `อาจเป็น ${might(s.truth)} หรือ ${might(other)} ก็ตรงข้อมูล` };
}

const TRAPS: Readonly<Record<Enough, string>> = {
  0: 'ดู (2) ต้องปิด (1) ให้มิด ไม่อย่างนั้นจะเผลอคิดว่า (2) ก็พอ', 1: 'อย่าหยุดที่ (1) ไม่พอ ปิด (1) แล้วดู (2) ด้วยตัวมันเองก่อนจะเอามารวม', 2: 'แยกกันไม่พอ อย่าเพิ่งตอบว่าไม่พอ ต้องลองเอามารวมกันก่อน',
  3: 'เจอว่า (1) พอแล้วอย่าเพิ่งหยุด ต้องดูด้วยว่า (2) อย่างเดียวพอหรือไม่', 4: 'มีสองข้อมูลไม่ได้แปลว่าพอเสมอ ลองหาเลขสองชุดที่ตรงทั้งคู่แต่ให้คำตอบต่างกัน',
};
const STORIES: Partial<Record<Level, Record<string, MakeStory>>> = { 2: { person, total, parts, 'yes-limit': limit, 'yes-divides': divides }, 3: { parts, price, gap, distance: road, 'yes-limit': limit, 'yes-ahead': ahead, 'yes-divides': divides } };
const TRIES = 400;
/** A sure "no" is an answer too, and the question says so. */
const CERTAIN = ' (ถ้าตอบได้แน่ชัดว่าใช่หรือไม่ใช่ ถือว่าข้อมูลพอ)';

function draw(rng: Rng, level: Level): Draft | null {
  const [name, make] = rng.pick(Object.entries(STORIES[level] ?? {})), target = rng.int(0, 4) as Enough;
  for (let i = 0; i < TRIES; i++) {
    const s = make(rng, level);
    if (s === null) continue;
    // A fact that is true in every world of the opening line only repeats that line.
    const facts = rng.shuffle(s.facts).filter((f) => !s.worlds().every((w) => f.holds(w))), quick = new Map(facts.map((f) => [f, quickly(s, [f])]));
    const choice = facts.flatMap((f) => facts.flatMap((g): [Fact, Fact][] => (f === g || f.text === g.text || (f.sort !== undefined && f.sort === g.sort) || (quick.get(f) === true) !== (target === 0 || target === 3) || (quick.get(g) === true) !== (target === 1 || target === 3) ? [] : [[f, g]])));
    const found = choice.slice(0, 8).find(([f, g]) => toEnough(quick.get(f) === true, quick.get(g) === true, quickly(s, [f, g])) === target);
    if (found === undefined) continue;
    const [f, g] = found, [one, two, both] = [judge(s, [f]), judge(s, [g]), judge(s, [f, g])];
    if (one === null || two === null || both === null || toEnough(one.enough, two.enough, both.enough) !== target) continue;
    const many = s.yesNo === true ? 'ยังตอบได้ทั้งใช่และไม่ใช่' : `${s.thing}ยังมีได้หลายค่า`, got = s.yesNo === true ? 'ได้คำตอบแน่นอน' : 'ได้ค่าเดียว';
    const alone = (j: Judged, k: 1 | 2): string => `ดู (${String(k)}) อย่างเดียว ${j.text} ${j.enough ? 'พอ' : `${many} ไม่พอ`}`;
    const no = (j: Judged, k: 1 | 2): string => `(${String(k)}) อย่างเดียวยังไม่พอ ${j.text}`, yes = (j: Judged, k: 1 | 2): string => `(${String(k)}) อย่างเดียวก็พอ ${j.text}`;
    const why = (wrong: Enough): string => {
      if (wrong === 0) return one.enough ? `ไม่ใช่แค่ (1) เพราะ ${yes(two, 2)}` : no(one, 1);
      if (wrong === 1) return two.enough ? `ไม่ใช่แค่ (2) เพราะ ${yes(one, 1)}` : no(two, 2);
      if (wrong === 2) return one.enough ? `ไม่ต้องรอใช้ร่วมกัน เพราะ ${yes(one, 1)}` : two.enough ? `ไม่ต้องรอใช้ร่วมกัน เพราะ ${yes(two, 2)}` : `เอามารวมกันแล้ว ${both.text}`;
      if (wrong === 3) return one.enough ? `ไม่ใช่ข้อไหนก็ได้ เพราะ ${no(two, 2)}` : `ไม่ใช่ข้อไหนก็ได้ เพราะ ${no(one, 1)}`;
      return one.enough ? `หาคำตอบได้ เพราะ ${yes(one, 1)}` : two.enough ? `หาคำตอบได้ เพราะ ${yes(two, 2)}` : `หาคำตอบได้เมื่อเอามารวมกัน ${both.text}`;
    };
    const end = [`(1) ${got}ด้วยตัวเอง ส่วน (2) ไม่พอ จึงใช้ (1) อย่างเดียว`, `(2) ${got}ด้วยตัวเอง ส่วน (1) ไม่พอ จึงใช้ (2) อย่างเดียว`, `แยกกันไม่พอทั้งคู่ แต่รวมกันแล้ว${got} จึงต้องใช้ร่วมกัน`, `แต่ละข้อ${got}ด้วยตัวเอง ใช้ข้อไหนก็ได้`, `ใช้ครบทั้งสองข้อแล้ว${many} จึงไม่พอ`][target] ?? '';
    const offered = ([0, 1, 2, 3, 4] as const).filter((v) => v !== target), out = rng.pick(offered), wrong = offered.filter((v) => v !== out);
    return {
      pattern: `sufficiency.${name}`, stem: [spaced(s.given), `คำถาม   ${spaced(s.question)}${s.yesNo === true ? CERTAIN : ''}`, `ข้อมูล (1)   ${spaced(f.text)}`, `ข้อมูล (2)   ${spaced(g.text)}`].filter((l) => l !== '').join('\n'),
      correct: ENOUGH[target], wrong: wrong.map((v) => ENOUGH[v]), why: wrong.map((v) => spaced(why(v))), steps: [alone(one, 1), alone(two, 2), ...(one.enough || two.enough ? [] : [`ดูรวมกัน ${both.text} ${both.enough ? 'พอ' : `${many} ไม่พอ`}`]), end].map(spaced),
      trap: s.yesNo === true && s.answer(s.truth) === 0 && target !== 4 ? 'ตอบได้แน่ว่า “ไม่ใช่” ก็นับว่าข้อมูลพอ ไม่จำเป็นต้องได้คำตอบว่าใช่' : TRAPS[target],
    };
  }
  return null;
}

export const sufficiencyNextTemplates: Template[] = [
  { id: 'sufficiency-2', skill: 'sufficiency', levels: [2, 3], fixedOrder: ENOUGH, patterns: ['person', 'total', 'parts', 'price', 'gap', 'distance', 'yes-limit', 'yes-ahead', 'yes-divides'].map((p) => `sufficiency.${p}`), draw },
];
