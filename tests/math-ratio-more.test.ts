import { describe } from 'vitest';
import { mathRatioMoreTemplates } from '../src/engine/generators/math-ratio-more.ts';
import { NAMES } from '../src/engine/generators/problem.ts';
import { at, checkTemplates, numbersIn, type Solver } from './word-problems.ts';

const THINGS = [...NAMES, 'หนังสือภาษาอังกฤษ', 'หนังสือภาษาไทย', 'หนังสือเรียน', 'หนังสือเด็ก', 'นิตยสาร', 'นิยาย', 'น้ำเชื่อม', 'น้ำส้ม', 'โซดา', 'น้ำตาล', 'แป้ง', 'เนย', 'ปูน', 'ทราย', 'หิน', 'ผู้ชาย', 'ผู้หญิง', 'ที่นา', 'ที่สวน', 'บ่อน้ำ',
  'มะม่วง', 'ขนุน', 'ลำไย', 'ฝ่ายบัญชี', 'ฝ่ายขาย', 'ฝ่ายช่าง', 'ฝ่ายบุคคล', 'ส้ม', 'ฝรั่ง', 'องุ่น', 'รถเก๋ง', 'รถกระบะ', 'รถตู้', 'รถจักรยานยนต์', 'ลูกบอลสีแดง', 'ลูกบอลสีขาว', 'วัว', 'แพะ'];
const FIND = new RegExp([...THINGS].sort((a, b) => b.length - a.length).join('|'), 'g');
const named = (s: string): string[] => s.match(FIND) ?? [];
const RATIO = /\d+(?: : \d+)+/g;
/** The text around the printed ratios, and the ratios. */
const cut = (s: string): { text: string[]; ratios: number[][] } => ({ text: s.split(RATIO), ratios: (s.match(RATIO) ?? []).map(numbersIn) });
const part = (list: readonly string[], i: number): string => { const v = list[i]; if (v === undefined) throw new Error(`no part ${i}`); return v; };
const total = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);
const tail = (s: string): string => s.slice((/.*\d/.exec(s)?.[0] ?? '').length);

const solvers: Record<string, Solver> = {
  'math.ratio-part': (s) => {
    const { text, ratios } = cut(s), names = named(part(text, 0)), parts = ratios[0] ?? [], rest = part(text, 1), end = tail(rest), told = rest.slice(0, rest.length - end.length);
    const of = (name: string | undefined): number => at(parts, names.indexOf(name ?? ''));
    const [first, second] = named(told), known = at(numbersIn(told), 0) / (told.includes('มากกว่า') ? of(first) - of(second) : of(first)), asked = named(end);
    return known * (asked.length === 0 ? total(parts) : end.includes('มากกว่า') ? of(asked[0]) - of(asked[1]) : of(asked[0]));
  },
  'math.ratio-join': (s) => {
    const { text, ratios } = cut(s), [p = [], q = []] = ratios, one = named(part(text, 0)), two = named(part(text, 1)).slice(0, 2), rest = part(text, 2), shared = one.filter((x) => two.includes(x));
    if (shared.length !== 1 || one.length !== 2 || two.length !== 2) return NaN;
    // The shared name counts as 1, wherever each sentence puts it.
    const parts = (names: readonly string[], list: readonly number[]): [string, number][] => names.map((x, i) => [x, at(list, i) / at(list, names.indexOf(part(shared, 0)))]);
    const size = new Map<string | undefined, number>([...parts(one, p), ...parts(two, q)]), of = (name: string | undefined): number => size.get(name) ?? NaN, all = total([...size.values()]);
    if (rest.includes('เป็นเท่าไร')) { const [x, y] = named(rest); return of(x) / of(y); }
    const end = tail(rest), told = rest.slice(0, rest.length - end.length), [asked] = named(end);
    return (at(numbersIn(told), 0) / (told.includes('ทั้งสาม') ? all : of(named(told)[0]))) * (asked === undefined ? all : of(asked));
  },
  'math.ratio-change': (s) => {
    const { text, ratios } = cut(s), [old = [], now = []] = ratios, [A, B] = named(part(text, 0)), [a, b] = [at(old, 0), at(old, 1)], rest = part(text, 1), amounts = numbersIn(rest);
    const told = /^.*?\d[\d,]*/.exec(rest)?.[0] ?? '', start = (): number => at(amounts, 0) / (named(told)[0] === A ? a : b);
    if (rest.includes('จึงจะเป็น')) return ((a * start() * at(now, 1)) / at(now, 0) - b * start()) * (/ต้อง(?:ย้าย|ถอน|หยิบ|ขาย)/.test(rest) ? -1 : 1);
    const event = now.length === 0 ? rest.slice(told.length) : rest, up = /เพิ่ม|ขึ้นเงินเดือน|ผ่านไป|ข้างหน้า/.test(event) ? 1 : -1, change = up * at(amounts, amounts.length - 1);
    const every = /ฝั่งละ|ทั้งสองคน|สีละ|อย่างละ|ผ่านไป|ข้างหน้า|ย้อนกลับ/.test(event), who = named(event)[0], da = every || who === A ? change : 0, db = every || who === B ? change : 0;
    if (now.length === 0) return (a * start() + da) / (b * start() + db);
    // (a·t + da) ÷ (b·t + db) = c ÷ d
    const [c, d] = [at(now, 0), at(now, 1)], t = (c * db - d * da) / (a * d - b * c), end = part(text, 2), [asked] = named(end), first = asked === A;
    if (end.includes('รวมกัน')) return (a + b) * t;
    return end.includes('หลังจากนั้น') ? (first ? a * t + da : b * t + db) : (first ? a : b) * t;
  },
  'math.average-change': (s) => {
    const x = numbersIn(s), [k, m] = [at(x, 0), at(x, 1)], all = k * m;
    if (s.includes('ถ้าอยากให้')) return at(x, 2) * at(x, 3) - all;
    if (s.includes('ที่จริง')) return (all - at(x, 3) + at(x, 2)) / k;
    return at(x, 2) === 1 ? all - (k - 1) * at(x, 3) : (all - at(x, 2)) / (k - 1);
  },
  'math.group-size': (s) => {
    const x = numbersIn(s), [a, b, mean, count] = [at(x, 0), at(x, 1), at(x, 2), at(x, 3)];
    // count·a + y·b = (count + y)·mean, or (count − y)·a + y·b = count·mean
    return /ถ้า(?:มี|ขาย)ทั้งหมด/.test(s) ? (count * (mean - a)) / (b - a) : (count * (mean - a)) / (b - mean);
  },
  'math.blend': (s) => {
    const x = numbersIn(s), [p, q, r] = [at(x, 0), at(x, 1), at(x, 2)];
    if (s.includes('ต้องต้ม')) return p - (p * q) / r;
    if (s.includes('ระเหยไป')) return (p * q) / (p - r);
    return /ต้องผสม|ต้องเติม/.test(s) ? (q * (p - at(x, 3))) / (at(x, 3) - r) : (p * q + r * at(x, 3)) / (q + at(x, 3));
  },
  'math.statistics': (s) => {
    const [k, ...list] = numbersIn(s);
    if (list.length !== k) return NaN;
    const count = (v: number): number => list.filter((w) => w === v).length, most = Math.max(...list.map(count)), modes = [...new Set(list.filter((v) => count(v) === most))];
    const order = [...list].sort((a, b) => a - b), median = (at(order, Math.floor((k - 1) / 2)) + at(order, Math.ceil((k - 1) / 2))) / 2;
    if (modes.length !== 1) return NaN;
    if (s.includes('มัธยฐานกับฐานนิยม')) return Math.abs(median - at(modes, 0));
    return s.includes('มัธยฐาน') ? median : s.includes('ฐานนิยม') ? at(modes, 0) : s.includes('พิสัย') ? Math.max(...list) - Math.min(...list) : total(list) / k;
  },
};

describe('ratios, averages, mixtures, statistics: the added templates', () => {
  checkTemplates(mathRatioMoreTemplates, solvers, {
    'math.ratio-part': { 2: ['math.ratio-part-share', 'math.ratio-part-gap'] },
    'math.ratio-join': { 3: ['math.ratio-join-ratio', 'math.ratio-join-amount'] },
    'math.ratio-change': { 3: ['math.ratio-change-new'], 4: ['math.ratio-change-start', 'math.ratio-change-need', 'math.ratio-change-leave'] },
    'math.average-change': { 3: ['math.average-change-leaves', 'math.average-change-needed', 'math.average-change-copied'] },
    'math.group-size': { 4: ['math.group-size-other', 'math.group-size-total'] },
    'math.blend': { 4: ['math.blend-pour', 'math.blend-boil', 'math.blend-add', 'math.blend-price', 'math.blend-price-add'] },
    'math.statistics': { 2: ['math.statistics-median', 'math.statistics-mode', 'math.statistics-range', 'math.statistics-mean'], 3: ['math.statistics-median', 'math.statistics-mode', 'math.statistics-range', 'math.statistics-compare'] },
  });
});
