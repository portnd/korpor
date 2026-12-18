import { describe, expect, it } from 'vitest';
import { generateSet, questionKey, TEMPLATES, allTemplatesFor } from '../src/engine/generate.ts';
import { mathClassicTemplates } from '../src/engine/generators/math-classic.ts';
import { mathTemplates } from '../src/engine/generators/math.ts';
import { spreadSlips, type Problem, type Slip } from '../src/engine/generators/problem.ts';
import { createRng } from '../src/engine/rng.ts';
import { at, checkTemplates, keyOf, numbersIn, sharesIn, valueOf, type Solver } from './word-problems.ts';

// Every solver below reads only the printed question. Where the answer can be found by trying or by counting, it is.
const num = (s: string | undefined): number => Number((s ?? 'none').replaceAll(',', ''));
const add = (v: readonly number[]): number => v.reduce((a, b) => a + b, 0);
const upTo = (k: number): number[] => Array.from({ length: k }, (_, i) => i + 1);
const only = (found: readonly number[], s: string): number => { expect(found, s).toHaveLength(1); return at(found, 0); };
const tail = (s: string, mark: string): string => s.slice(s.lastIndexOf(mark) + mark.length);
const clockIn = (s: string): number => { const m = /(\d\d)\.(\d\d) น\./.exec(s); return m === null ? NaN : Number(m[1]) * 60 + Number(m[2]); };

const discount: Solver = (s) => {
  const price = at(numbersIn(s), 0), paid = sharesIn(s).reduce((left, off) => left - left * off, price), cash = /จ่ายด้วยเงิน ([\d,]+)/.exec(s);
  if (cash) return num(cash[1]) - paid;
  return /ประหยัด|น้อยกว่า/.test(s) ? price - paid : paid;
};
const costPrice: Solver = (s) => {
  const sold = at(numbersIn(s), 0), [first = NaN, second] = sharesIn(s), gain = s.search(/ได้กำไร/), lost = s.search(/ขาดทุน/), up = lost < 0 || (gain >= 0 && gain < lost) ? 1 : -1, ask = tail(s, 'ของต้นทุน');
  const cost = sold / (1 + up * first);
  if (second !== undefined) return cost + cost * second;
  return /กำไร|ขาดทุน/.test(ask) ? Math.abs(sold - cost) : cost;
};
const percentChain: Solver = (s) => {
  const moves = [...s.matchAll(/(เพิ่มขึ้น|ลดลง)(?:ร้อยละ)? (\d+)/g)].map((m) => (m[1] === 'ลดลง' ? -1 : 1) * Number(m[2])), go = (v: number): number => moves.reduce((x, p) => x + (x * p) / 100, v);
  expect(moves, s).toHaveLength(2);
  if (s.includes('อย่างไร')) return go(100) - 100;
  return s.startsWith('เดิม') ? go(at(numbersIn(s), 0)) : at(numbersIn(tail(s, 'ตอนนี้')), 0) / (go(1e6) / 1e6);
};
const interest: Solver = (s) => {
  const money = at(numbersIn(s), 0), rates = sharesIn(s), years = num(/ครบ (\d+) ปี/.exec(s)?.[1]);
  if (s.includes('ต่างกัน')) return Math.abs(at(rates, 0) - at(rates, 1)) * money * years;
  let now = money; for (let y = 0; y < years; y += 1) now += at(rates, 0) * (s.includes('ทบต้น') ? now : money);
  return /รวมดอกเบี้ย|พร้อมดอกเบี้ย|ทั้งต้นและดอกเบี้ย|จ่ายคืน|คืนเงินทั้งหมด|ในบัญชี/.test(tail(s, ' ปี ')) ? now : now - money;
};
const shareRatio: Solver = (s) => {
  const total = at(numbersIn(s), 0), m = /(?:บาทให้|กระสอบให้|แบ่งให้|แบ่งเป็น|เป็น|จาก)(\S+(?: \S+)*?) (?:ตาม|ใน)อัตราส่วน ([\d :]+) (\D.*)$/.exec(s), ask = m?.[3] ?? '';
  const names = (m?.[1] ?? '').split(/ และ| |กับ/).filter((x) => x !== ''), parts = (m?.[2] ?? '').split(' : ').map(Number); expect(names, s).toHaveLength(parts.length);
  const asked = names.flatMap((name, i) => (ask.includes(name) ? [(total * at(parts, i)) / add(parts)] : []));
  expect(asked.length, s).toBeGreaterThan(0); expect(asked.length, s).toBeLessThan(3);
  return ask.includes('มากกว่า') ? Math.abs(at(asked, 0) - at(asked, 1)) : add(asked);
};
const averageMember: Solver = (s) => {
  const [n = NaN, a = NaN, k = NaN, x = NaN] = numbersIn(s);
  return /จะเป็น\S*กี่/.test(s) ? (n * a + x) / (n + k) : ((n + k) * x - n * a) / k;
};
const weightedAverage: Solver = (s) => {
  const ask = /กว่าของ(.+?)กี่/.exec(s)?.[1], x = numbersIn(s), counts = x.filter((_, i) => i % 2 === 0), values = x.filter((_, i) => i % 2 === 1), mean = add(counts.map((c, i) => c * at(values, i))) / add(counts);
  if (ask === undefined) return mean;
  const own = at(values, numbersIn(s.slice(0, s.indexOf(ask))).length / 2);
  return s.includes('สูงกว่า') ? mean - own : own - mean;
};
const mixture: Solver = (s) => {
  const percents = [...s.matchAll(/(\d+)%/g)].map((m) => Number(m[1])), [q = NaN, w = NaN] = numbersIn(s.replace(/\d+%/g, '')), pure = (q * at(percents, 0)) / 100;
  if (percents.length === 1) return (pure / (q + w)) * 100;
  const whole = pure / (at(percents, 1) / 100);
  return s.includes('ทั้งหมดกี่') ? whole : s.includes('ไปแล้ว') ? whole - q - w : whole - q;
};
const meeting: Solver = (s) => {
  const far = at(numbersIn(s), 0), who = [...s.matchAll(/(\S+?)(?:เดิน|ขี่จักรยาน|แล่น|วิ่ง|ทาสีได้)(?:ด้วยความเร็ว |ชั่วโมงละ |นาทีละ |วันละ )([\d,]+)/g)].map((m) => ({ name: m[1] ?? '', v: num(m[2]) })); expect(who, s).toHaveLength(2);
  const [a, b] = [at(who.map((w) => w.v), 0), at(who.map((w) => w.v), 1)], behind = /ตามหลัง|ข้างหน้า|นำหน้า/.test(s);
  if (behind) { const chaser = /(?:ข้างหน้า|นำหน้า)(\S+?)(?:อยู่)? \d/.exec(s)?.[1] ?? /(?:^|\s)(\S+?)(?:เดิน)?ตามหลัง/.exec(s)?.[1] ?? 'none'; expect(who[1]?.name.endsWith(chaser.replace('ตอนนี้', '')), `${s} ${chaser}`).toBe(true); }
  const time = far / (behind ? b - a : a + b), last = s.slice(s.lastIndexOf(' ') + 1);
  if (s.includes('เวลาใด')) return clockIn(s) + time * (s.includes('นาทีละ') ? 1 : 60);
  const runner = /จะตามทัน(?:ใน|เวลา)/.test(last) ? undefined : who.find((w) => last.startsWith(w.name));
  return runner === undefined ? time : runner.v * time;
};
const averageSpeed: Solver = (s) => {
  const mean = num(/ความเร็วเฉลี่ยทั้งไปและกลับเท่ากับ (\d+)/.exec(s)?.[1]), [a = NaN, b = NaN] = [...s.matchAll(/ความเร็ว (\d+) กิโลเมตรต่อ/g)].map((m) => Number(m[1])), road = 3600;
  return Number.isNaN(mean) ? (2 * road) / (road / a + road / b) : road / ((2 * road) / mean - road / a);
};
const workTogether: Solver = (s) => {
  const alone = [...s.matchAll(/(\S+?)(?:ทำ|ทา|เกี่ยว|พิมพ์|ขุด)(?:คน|คัน|เครื่อง|กลุ่ม|ทีม)เดียวเสร็จใน (\d+)/g)].map((m) => ({ name: m[1] ?? '', t: Number(m[2]) })), inOne = add(alone.map((w) => 1 / w.t)), both = /แต่ถ้า.+จะเสร็จใน (\d+)/.exec(s);
  if (both) return 1 / (1 / Number(both[1]) - inOne);
  const lots = /ถ้ามี\S+(?:แบบ|เท่า)นี้ (\d+) /.exec(s), faster = /เร็วกว่า(\S+?)ทำ\S*เดียวกี่/.exec(s);
  if (faster) return (alone.find((w) => w.name === faster[1])?.t ?? NaN) - 1 / inOne;
  return (lots ? Number(lots[1]) : s.includes('ครึ่งหนึ่ง') ? 0.5 : 1) / inOne;
};
const workersDays: Solver = (s) => {
  const [w = NaN, d = NaN, x = NaN, k = NaN] = numbersIn(s);
  if (s.includes('พอทำไป')) { let left = w * d - w * x, day = 0; const now = s.includes('มาเพิ่มอีก') ? w + k : w - k; while (left > 0) { left -= now; day += 1; } expect(left, s).toBe(0); return day; }
  if (/ต้องการให้เสร็จ|มีเวลาให้/.test(s)) return (w * d) / x - (s.includes('มาเพิ่มอีก') ? w : 0);
  const days = (w * d) / x;
  return s.includes('เร็วขึ้น') ? d - days : s.includes('ช้าลง') ? days - d : days;
};
const lcmBells: Solver = (s) => {
  const gaps = [...s.matchAll(/ทุก (\d+)/g)].map((m) => Number(m[1])), within = /ภายใน ([\d,]+) (ชั่วโมง|นาที|วัน|วินาที)/.exec(s), together = (t: number): boolean => gaps.every((g) => t % g === 0);
  if (within) return upTo(num(within[1]) * (within[2] === 'ชั่วโมง' || (within[2] === 'นาที' && s.includes('วินาที')) ? 60 : 1)).filter(together).length;
  const next = upTo(100000).find(together) ?? NaN;
  return s.includes('เวลาใด') ? clockIn(s) + next : next;
};
const twoSets: Solver = (s) => {
  const [all = NaN, a = NaN, b = NaN, c = 0] = numbersIn(s);
  if (s.includes('ร้อยละ')) return ((a + b + c - 100) * all) / 100;
  if (/เพียง\S+?เดียวจากสอง/.test(s)) return (a + b - c) / 2;
  return /(?:อย่าง|ที่|วิชา)เดียว/.test(s) ? all - a - b - c : a + b + c - all;
};
const handshakes: Solver = (s) => {
  const pairs = (k: number): number => upTo(k).flatMap((a) => upTo(k).filter((b) => b > a)).length, [a = NaN, b = NaN] = numbersIn(s);
  if (s.includes('นับได้รวม')) return only(upTo(60).filter((k) => pairs(k) === a), s);
  if (s.includes('สามีภรรยา')) return pairs(a) - b;
  if (s.includes('กันเอง')) return pairs(a) - pairs(b);
  if (/เพิ่มอีก \d+ คน/.test(s)) return pairs(a + b) - pairs(a);
  const games = pairs(a) * (/เหย้าและเยือน|คู่ละสอง/.test(s) ? 2 : 1);
  return s.includes('กี่วัน') ? games / b : games;
};
const posts: Solver = (s) => {
  const [a = NaN, b = NaN] = numbersIn(s), ring = /รอบ/.test(s);
  if (/แนวตรง|วงรอบ/.test(s)) return (ring ? a : a - 1) * b;
  if (s.includes('แต่ละช่วงห่างกันกี่')) return a / (ring ? b : b - 1);
  const spots = [0, ...upTo(a)].filter((x) => x % b === 0 && !(ring && x === a) && !(s.includes('มีป้ายอยู่แล้ว') && x === 0) && !(s.includes('ทั้งสองที่') && x === a)).length;
  return s.includes('รวมสองฝั่ง') ? spots * 2 : spots;
};
const drawBalls: Solver = (s) => {
  const [have = '', rest = ''] = s.split('พร้อมกัน'), kinds = [...have.matchAll(/(\S+) (\d+)/g)].map((m) => ({ name: m[1] ?? '', count: Number(m[2]) })), things = kinds.flatMap((k) => Array.from({ length: k.count }, () => k.name)), take = at(numbersIn(rest), 0);
  let sets: string[][] = [[]], from: number[] = [-1];
  for (let i = 0; i < take; i += 1) { const next = sets.flatMap((set, j) => things.flatMap((t, p) => (p > at(from, j) ? [{ set: [...set, t], p }] : []))); sets = next.map((x) => x.set); from = next.map((x) => x.p); }
  const wanted = /ได้(\S+?)(?:ทั้ง|อย่างน้อย)/.exec(rest)?.[1] ?? '', is = (t: string): boolean => t.endsWith(wanted);
  const good = sets.filter((set) => (/(?:อย่าง|สี|ชนิด|เพศ|ไส้)ละ/.test(rest) ? new Set(set).size === take : /(?:แบบ|สี|ชนิด|เพศ|ไส้)เดียวกัน/.test(rest) ? new Set(set).size === 1 : rest.includes('อย่างน้อย') ? set.some(is) : set.every(is))).length;
  return s.includes('กี่วิธี') ? good : good / sets.length;
};
const HERDS: readonly (readonly [string, string, number?, number?])[] = [['รถยนต์', 'จักรยานยนต์', 4, 2], ['หมู', 'ไก่', 4, 2], ['เหรียญสิบ', 'เหรียญห้า', 10, 5], ['บัตรผู้ใหญ่', 'บัตรเด็ก'], ['โต๊ะใหญ่', 'โต๊ะเล็ก'], ['ข้อยาก', 'ข้อง่าย'], ['กล่องใหญ่', 'กล่องเล็ก']];
const headsLegs: Solver = (s) => {
  const herd = HERDS.find(([a, b]) => s.includes(a) && s.includes(b)), x = numbersIn(s); if (herd === undefined) throw new Error(s);
  const [a, b, p0, q0] = herd, [p, q, all, total] = p0 !== undefined && q0 !== undefined ? [p0, q0, at(x, 0), at(x, 1)] : s.startsWith('ข้อสอบ') ? [at(x, 1), at(x, 2), at(x, 0), at(x, 3)] : [at(x, 0), at(x, 1), at(x, 2), at(x, 3)];
  const A = only(upTo(all).filter((k) => p * k + q * (all - k) === total), s), B = all - A, ask = s.slice(s.lastIndexOf(' ') + 1);
  if (/^(?:ล้อของ|ขา|เงินจาก|ค่า|คนที่|คะแนนของ|ไข่ใน)/.test(ask)) return p * A;
  if (ask.includes('มีมากกว่า')) return ask.startsWith(a) ? A - B : B - A;
  return ask.startsWith(`มี${a}`) ? A : ask.startsWith(`มี${b}`) ? B : NaN;
};
const ages: Solver = (s) => {
  const x = (re: RegExp): number => num(re.exec(s)?.[1]), elder = /^(?:ปัจจุบัน)?(\S+?)(?:กับ|อายุ)/.exec(s)?.[1] ?? '', later = /อีก \d+ ปีข้างหน้า/.test(s) ? x(/อีก (\d+) ปี/) : /เมื่อ \d+ ปีก่อน/.test(s) ? -x(/เมื่อ (\d+) ปี/) : 0;
  const gap = x(/อายุมากกว่า\S* (\d+) ปี/), sumNow = x(/(?:ปัจจุบัน\S*)?อายุรวมกัน (\d+) ปี/), sumThen = x(/อายุรวมกัน(?:จะ)?ได้ (\d+) ปี/), now = x(/ปัจจุบัน\S*?อายุเป็น (\d+) เท่า/), then = x(/มีอายุเป็น (\d+) เท่า/);
  const fits = (v: number, want: number): boolean => Number.isNaN(want) || v === want;
  const found = upTo(80).flatMap((y) => upTo(120).filter((e) => e > y && y + later > 0 && fits(e - y, gap) && fits(e + y, sumNow) && fits(e + y + 2 * later, sumThen) && fits(e / y, now) && fits((e + later) / (y + later), then)).map((e) => ({ y, e }))); expect(found, s).toHaveLength(1);
  return tail(s, ' ').replace('ปัจจุบัน', '').length > 0 && new RegExp(`(^|ปัจจุบัน)${elder}อายุกี่ปี$`).test(s.slice(s.lastIndexOf(' ') + 1)) ? (found[0]?.e ?? NaN) : (found[0]?.y ?? NaN);
};
const twoPrices: Solver = (text) => {
  const s = text.replace(/ (?:ของชนิด|บัตรแบบ)เดียวกันราคาต่อ\S+เท่ากันทั้งสอง\S+ /, ' '); expect(s, text).not.toBe(text);
  const m = /(?:ซื้อ|มี)([^\s\d]+) (\d+) \S+?กับ([^\s\d]+) (\d+) /.exec(s), [a = NaN, b = NaN, S = NaN, c = NaN, d = NaN, T = NaN, e = NaN, f = NaN] = numbersIn(s), A = m?.[1] ?? '', B = m?.[3] ?? '', ask = s.slice(s.lastIndexOf('บาท ') + 4);
  const det = a * d - b * c, P = (S * d - b * T) / det, Q = (a * T - S * c) / det;
  if (ask.startsWith('ถ้าซื้อ')) return ask.startsWith(`ถ้าซื้อ${A}`) ? e * P + f * Q : e * Q + f * P;
  if (ask.includes('แพงกว่า')) return ask.startsWith(A) ? P - Q : Q - P;
  return ask.startsWith(A) ? P : ask.startsWith(B) ? Q : NaN;
};
const consecutive: Solver = (s) => {
  const [k = NaN, total = NaN] = numbersIn(s), step = /เลขคู่|เลขคี่|จำนวนคู่|จำนวนคี่/.test(s) ? 2 : 1, parity = /คู่/.test(s) ? 0 : 1, run = (a: number): number[] => Array.from({ length: k }, (_, i) => a + i * step);
  const list = run(only(upTo(total).filter((a) => add(run(a)) === total && (step === 1 || a % 2 === parity)), s)), ask = s.slice(s.lastIndexOf(' ') + 1), low = Math.min(...list), high = Math.max(...list);
  return ask.includes('รวมกัน') ? low + high : /น้อยที่สุด|แรก/.test(ask) ? low : /มากที่สุด|สุดท้าย/.test(ask) ? high : ask.includes('ตรงกลาง') ? at(list, (k - 1) / 2) : NaN;
};
const solvers: Record<string, Solver> = {
  'math.discount-2': discount, 'math.cost-price-2': costPrice, 'math.percent-chain-2': percentChain, 'math.interest-2': interest, 'math.share-ratio-2': shareRatio, 'math.average-member-2': averageMember, 'math.weighted-average-2': weightedAverage, 'math.mixture-2': mixture, 'math.average-member-3': averageMember, 'math.weighted-average-3': weightedAverage, 'math.mixture-3': mixture,
  'math.meeting-2': meeting, 'math.average-speed-2': averageSpeed, 'math.work-together-2': workTogether, 'math.workers-days-2': workersDays, 'math.meeting-3': meeting, 'math.average-speed-3': averageSpeed, 'math.work-together-3': workTogether, 'math.workers-days-3': workersDays,
  'math.lcm-bells-2': lcmBells, 'math.two-sets-2': twoSets, 'math.handshakes-2': handshakes, 'math.posts-2': posts, 'math.draw-balls-2': drawBalls,
  'math.lcm-bells-3': lcmBells, 'math.two-sets-3': twoSets, 'math.handshakes-3': handshakes, 'math.posts-3': posts, 'math.draw-balls-3': drawBalls,
  'math.heads-legs-2': headsLegs, 'math.ages-2': ages, 'math.two-prices-2': twoPrices, 'math.consecutive-2': consecutive,
  'math.heads-legs-3': headsLegs, 'math.ages-3': ages, 'math.two-prices-3': twoPrices, 'math.consecutive-3': consecutive,
};
/** Everything a learner reads in one question. */
const said = (i: ReturnType<typeof generateSet>[number]): string => [i.stem, ...i.choices, ...i.steps, i.trap ?? '', ...(i.why ?? [])].join(' ');
const named = (id: string): string => id.replace(/-[23]$/, '');
/** The templates on offer. Those retired only rebuild questions already answered. */
const live = mathClassicTemplates.filter((t) => t.retired !== true);
/** Kinds that have a pattern name of their own since the third version, by level. */
const SPLIT: Readonly<Record<string, Readonly<Record<number, readonly string[]>>>> = {
  'math.mixture-3': { 3: ['math.mixture', 'math.mixture-add'], 4: ['math.mixture-add', 'math.mixture-total'], 5: ['math.mixture-more', 'math.mixture-add'] },
  'math.workers-days-3': { 3: ['math.workers-days', 'math.workers-days-midway'] },
  'math.two-sets-3': { 2: ['math.two-sets'], 3: ['math.two-sets', 'math.two-sets-one', 'math.two-sets-parts', 'math.two-sets-percent'] },
  'math.handshakes-3': { 2: ['math.handshakes', 'math.handshakes-join'], 3: ['math.handshakes-twice', 'math.handshakes-back', 'math.handshakes-apart'] },
  'math.posts-3': { 1: ['math.posts', 'math.posts-ring'], 2: ['math.posts-sides', 'math.posts-open', 'math.posts-gap'] },
  'math.draw-balls-3': { 3: ['math.draw-balls', 'math.draw-balls-ways'], 4: ['math.draw-balls', 'math.draw-balls-least', 'math.draw-balls-three'] },
  'math.two-prices-3': { 2: ['math.two-prices', 'math.two-prices-times'], 3: ['math.two-prices', 'math.two-prices-times', 'math.two-prices-both'] },
};
const patternsOf = (id: string, level: number): readonly string[] => SPLIT[id]?.[level] ?? [named(id)];

describe('the old word problems', () => {
  it('each have a live template with the same pattern, skill and levels, and are retired', () => {
    expect(live.map((t) => named(t.id)).sort()).toEqual(mathTemplates.map((t) => t.id).sort());
    for (const old of mathTemplates) {
      const now = live.find((t) => named(t.id) === old.id);
      expect(old.retired, old.id).toBe(true); expect(now?.retired, old.id).toBeUndefined();
      expect([now?.skill, now?.levels], old.id).toEqual([old.skill, old.levels]);
      expect(TEMPLATES.filter((t) => t.id === old.id || t.id === now?.id), old.id).toHaveLength(2);
      const offered = allTemplatesFor(old.skill).map((t) => t.id); expect(offered).toContain(now?.id); expect(offered).not.toContain(old.id);
    }
  });
});
describe('the word problems that took their place', () => {
  checkTemplates(mathClassicTemplates, solvers, Object.fromEntries(mathClassicTemplates.map((t) => [t.id, Object.fromEntries(t.levels.map((l) => [l, patternsOf(t.id, l)]))])));
});

const printed = (id: string): string[] => mathClassicTemplates.filter((t) => t.id === id).flatMap((t) => t.levels.flatMap((l) => Array.from({ length: 200 }, (_, s) => generateSet(id, l, s * 131 + 7)[0]?.stem ?? '')));
describe('the wording and the size of the numbers', () => {
  it('says % or ร้อยละ in one question, never both', () => {
    for (const t of mathClassicTemplates) for (const l of t.levels) for (let s = 1; s <= 120; s += 1) for (const i of generateSet(t.id, l, s * 389 + 3)) expect(said(i).includes('%') && said(i).includes('ร้อยละ'), `${i.ref} ${said(i)}`).toBe(false);
  });
  it('pays interest as banks, bonds and lenders do', () => {
    for (const s of printed('math.interest-2')) {
      const top = Math.max(...sharesIn(s)) * 100, most = s.includes('พันธบัตร') || s.includes('สหกรณ์ออมทรัพย์') ? 5 : /ฝากเงิน|เงินฝาก/.test(s) ? 4 : 12;
      expect(top, s).toBeLessThanOrEqual(most); if (s.includes('ทบต้น')) expect(s).not.toContain('พันธบัตร');
    }
  });
  it('sells at no more than a believable loss', () => { for (const s of printed('math.cost-price-2')) if (s.includes('ขาดทุน')) expect(at(sharesIn(s), 0), s).toBeLessThanOrEqual(0.3); });
  it('drives at road speeds, and for no more than 6 hours one way', () => {
    for (const s of printed('math.average-speed-3').filter((x) => x.includes('ขับรถไปบ้านญาติ'))) {
      const speeds = [...s.matchAll(/ความเร็ว (\d+) กิโลเมตรต่อ/g)].map((m) => Number(m[1])), road = num(/ห่างออกไป ([\d,]+)/.exec(s)?.[1]);
      for (const v of speeds) { expect(v, s).toBeGreaterThanOrEqual(60); expect(v, s).toBeLessThanOrEqual(110); if (!Number.isNaN(road)) expect(road / v, s).toBeLessThanOrEqual(6); }
    }
  });
  it('digs a village pond with 2 to 8 excavators', () => {
    for (const s of printed('math.workers-days-3').filter((x) => x.includes('รถขุด'))) for (const m of s.matchAll(/(\d+) คัน/g)) expect(Number(m[1]), s).toBeLessThanOrEqual(8);
  });
  it('gives a food stall the working days and weekends of a real month or two', () => {
    for (const s of printed('math.weighted-average-3').filter((x) => x.includes('วันธรรมดา'))) {
      const days = (g: string): number => num(new RegExp(`${g} (\\d+) วัน`).exec(s)?.[1]), share = days('วันเสาร์อาทิตย์') / days('วันธรรมดา');
      expect(share, s).toBeGreaterThanOrEqual(0.33); expect(share, s).toBeLessThanOrEqual(0.56);
    }
  });
  it('names what the second percent is taken from', () => {
    for (const s of printed('math.percent-chain-2')) expect(s).toMatch(/(?:เดือน|ปี)ต่อมา\S+ ?\S* ?\S* จาก(?:เดือน|ปี)ก่อนหน้า/);
  });
  it('wants a higher gain after a gain, not a lower one', () => {
    for (const s of printed('math.cost-price-2').filter((x) => x.includes('ถ้าอยากได้กำไร') && x.split('ถ้าอยากได้กำไร')[0]?.includes('ได้กำไร') === true)) { const [now = 0, next = 0] = sharesIn(s); expect(next, s).toBeGreaterThan(now); }
  });
  it('says whether a meeting at the very end of the time counts', () => {
    const asked = printed('math.lcm-bells-3').filter((x) => x.includes('กี่ครั้ง')); expect(asked.length).toBeGreaterThan(0);
    for (const s of asked) expect(s).toContain('ตอนครบเวลาพอดีให้นับด้วย');
  });
  it('counts only the time on the road in an average speed', () => { for (const s of printed('math.average-speed-3')) expect(s).toContain('ถ้าไม่นับเวลาพัก ความเร็วเฉลี่ย'); });
  it('gives a running track a believable length', () => {
    for (const s of printed('math.posts-3').filter((x) => x.startsWith('ลู่วิ่ง'))) expect(num(/รอบละ (\d+) เมตร/.exec(s)?.[1]), s).toBeGreaterThanOrEqual(150);
  });
  it('says one side where a road or a walk has two', () => {
    for (const s of printed('math.posts-3').filter((x) => /^(?:ถนน|ทางเข้าวัด|ริมทางเดิน)/.test(x))) expect(s).toMatch(/ฝั่งเดียว|ทั้งสองฝั่ง/);
  });
});

/** Draws until `count` questions of one pattern are found at a level. */
const draw = (id: string, level: number, pattern: string, count: number): ReturnType<typeof generateSet> => {
  const found = []; for (let s = 1; found.length < count && s < count * 30; s += 1) for (const i of generateSet(id, level as 1, s * 977 + 5)) if (i.pattern === pattern) found.push(i);
  return found.slice(0, count);
};
// Patterns that the arithmetic holds under 150 different questions are listed with what they can give.
const WIDENED: readonly (readonly [template: string, level: number, pattern: string, different: number])[] = [
  ['math.meet', 2, 'math.meet-away', 150], ['math.substitute', 2, 'math.substitute-number', 150], ['math.exponent', 2, 'math.exponent-growth', 130], ['math.exponent', 3, 'math.exponent-growth', 95], ['math.exponent', 4, 'math.exponent-then', 150], ['math.speed-legs', 3, 'math.speed-legs-back', 400], ['math.distance', 2, 'math.distance-far', 400], ['math.distance', 2, 'math.distance-speed', 400],
  ['math.chance', 2, 'math.chance-die', 150], ['math.chance', 2, 'math.chance-coin', 80], ['math.chance', 3, 'math.chance-dice', 150], ['math.shape', 2, 'math.shape-circle', 150], ['math.shape', 3, 'math.shape-turns', 150],
];
/** What the arithmetic allows where the numbers must stay small: a group of at most 30, or a bag of about twenty whose chance is a tidy fraction. */
const FEWER: Record<string, number> = { 'math.handshakes': 130, 'math.handshakes-twice': 75, 'math.handshakes-apart': 130, 'math.handshakes-back': 100, 'math.draw-balls': 120, 'math.draw-balls-three': 35 };
describe('the place of the key and the store of questions, over 600 draws', () => {
  const rows = [...live.flatMap((t) => t.levels.flatMap((l) => patternsOf(t.id, l).map((p) => [t.id, l, p, FEWER[p] ?? 150] as const))), ...WIDENED];
  it.each(rows)('%s level %i, %s', (id, level, pattern, different) => {
    const items = draw(id, level, pattern, 600), rank = [0, 0, 0, 0]; expect(items).toHaveLength(600);
    for (const i of items) { const k = keyOf(i), r = i.choices.filter((c) => valueOf(c) < k - 1e-9).length; rank[r] = (rank[r] ?? 0) + 1; }
    for (const r of rank) expect(r, rank.join(' ')).toBeLessThanOrEqual(330);
    expect(new Set(items.map(questionKey)).size).toBeGreaterThanOrEqual(different);
  }, 240_000);
});

describe('spreadSlips', () => {
  const p = (value: number, slips: Slip[]): Problem => ({ pattern: 'math.x', value, slips, show: String, stem: '', steps: [], trap: '', check: true });
  const slip = (value: number): Slip => ({ value, why: `why ${String(value)}` }), eight = [10, 20, 30, 40, 60, 70, 80, 90].map(slip);
  it('keeps three given mistakes and puts the key in every place', () => {
    const places = new Set<number>();
    for (let seed = 1; seed <= 200; seed += 1) { const kept = spreadSlips(createRng(seed), p(50, eight)); expect(kept).toHaveLength(3); for (const k of kept) expect(eight).toContainEqual(k); places.add(kept.filter((k) => k.value < 50).length); }
    expect([...places].sort()).toEqual([0, 1, 2, 3]);
  });
  it('drops mistakes that repeat the key or another mistake, fall to zero, or are far too large', () => {
    for (let seed = 1; seed <= 50; seed += 1) expect(spreadSlips(createRng(seed), p(50, [50, 25, 25, 0, -5, 5000, NaN, 75, 100].map(slip))).map((k) => k.value).sort((a, b) => a - b)).toEqual([25, 75, 100]);
  });
  it('gives the same choice for the same seed', () => { expect(spreadSlips(createRng(7), p(50, eight))).toEqual(spreadSlips(createRng(7), p(50, eight))); });
});
