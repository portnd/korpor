import { describe, expect, it } from 'vitest';
import { mathEquationMoreTemplates, ordered, placed, signed, times, truthOnGrid } from '../src/engine/generators/math-equation-more.ts';
import { at, checkTemplates, evaluate, numbersIn, rootOf, type Solver } from './word-problems.ts';

const num = (s: string | undefined): number => Number((s ?? '').replaceAll(',', ''));
const add = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);
const upTo = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);
/** The single entry of a list. Two entries would mean two right answers. */
const only = (list: readonly number[], s: string): number => { const set = [...new Set(list.map((v) => Math.round(v * 1e6) / 1e6))]; expect(set, s).toHaveLength(1); return at(set, 0); };
const last = (s: string): string => s.slice(s.lastIndexOf(' ') + 1);

// ---------------------------------------------------------------- one unknown

/** Each story told forwards: from a guess at the answer to the amount the stem prints. */
const STORIES: readonly (readonly [RegExp, (v: number, x: readonly number[]) => number])[] = [
  [/เพิ่มค่าแรง/, (v, x) => at(x, 0) * (v + at(x, 1)) - at(x, 2)],
  [/จ่ายค่าของไป/, (v, x) => (v - at(x, 0)) / at(x, 1) - at(x, 2)], [/หักค่ารถ/, (v, x) => (v - at(x, 0)) / at(x, 1) - at(x, 2)],
  [/แม่ให้เพิ่ม/, (v, x) => (v + at(x, 0)) / at(x, 1) - at(x, 2)], [/ค่าอาหารมื้อหนึ่ง/, (v, x) => (v + at(x, 0)) / at(x, 1) - at(x, 2)],
  [/ไข่แตก/, (v, x) => at(x, 0) * (v - at(x, 1)) - at(x, 2)], [/ไปเที่ยวกัน/, (v, x) => at(x, 0) * (at(x, 1) + v) - at(x, 2)],
  [/เสื้อลดราคา/, (v, x) => at(x, 1) * (v - at(x, 0)) - at(x, 2)], [/จัดของขวัญ/, (v, x) => at(x, 0) * (at(x, 1) + v) - at(x, 3)],
  [/ได้ส่วนลดรวม/, (v, x) => at(x, 0) * v - at(x, 1) - at(x, 2)], [/จัดเก้าอี้/, (v, x) => at(x, 0) * v - at(x, 1) - at(x, 2)], [/ขายข้าวกล่อง/, (v, x) => at(x, 0) * v - at(x, 1) - at(x, 2)],
  [/มีเงินเก็บอยู่แล้ว/, (v, x) => at(x, 0) + at(x, 1) * v - at(x, 2)], [/เช่าห้อง/, (v, x) => at(x, 0) * v + at(x, 1) - at(x, 2)], [/แบ่งขนม/, (v, x) => at(x, 1) * v + at(x, 2) - at(x, 0)],
  [/กับแฟ้ม 1 แฟ้ม/, (v, x) => at(x, 0) * v + at(x, 2) - at(x, 3)], [/รถขนของ/, (v, x) => at(x, 0) + at(x, 1) * v - at(x, 2)],
  [/กินส่วนของตัวเอง/, (v, x) => v / at(x, 0) - at(x, 1) - at(x, 2)], [/เอาส่วนของตัวเองไปรวม/, (v, x) => v / at(x, 0) + at(x, 1) - at(x, 2)],
  [/เก็บเพิ่มเดือนละ .* เก็บเพิ่มเดือนละ/, (v, x) => at(x, 0) + at(x, 1) * v - at(x, 2) - at(x, 3) * v], [/คิดค่าส่งเริ่มต้น/, (v, x) => at(x, 0) + at(x, 1) * v - at(x, 2) - at(x, 3) * v],
  [/ถังแรก|คิวแรก/, (v, x) => at(x, 0) - at(x, 1) * v - at(x, 2) - at(x, 3) * v],
];
const unknown: Solver = (s) => {
  const x = numbersIn(s), solve = (f: (v: number) => number): number => { const a = f(0), v = a / (a - f(1)); expect(Math.abs(f(v)), s).toBeLessThan(1e-6); return v; };
  const bare = /^ถ้า (.+=.+?) (?:แล้ว ?)?(?:x|ค่าของ) ?/.exec(s);
  if (bare) return rootOf(bare[1] ?? '');
  // Two shares of one whole.
  const parts = [...s.matchAll(/1\/(\d+)/g)].map((m) => num(m[1]));
  if (parts.length === 2) {
    const c = at(x, x.length - 1), [p, q] = [at(parts, 0), at(parts, 1)];
    return solve((v) => (/มากกว่า/.test(s) ? v / p - v / q : /เหลือ|พ้นน้ำ/.test(s) ? v - v / p - v / q : v / p + v / q) - c);
  }
  const than = /^(\d+) เท่าของจำนวนหนึ่งมากกว่า|^จำนวนหนึ่งคูณด้วย (\d+) แล้วได้มากกว่า/.exec(s);
  if (than) return solve((v) => at(x, 0) * v - (x.length === 3 ? at(x, 1) : 1) * v - at(x, x.length - 1));
  // "จำนวนหนึ่งคูณด้วย 5 แล้วบวก 24 ได้ 99", one act after another as printed.
  const acts = [...(/^(?:เอา)?จำนวนหนึ่ง(.*?) ได้/.exec(s)?.[1] ?? '').matchAll(/(คูณด้วย|หารด้วย|บวก|ลบ) (\d+)/g)];
  if (acts.length === 2) return solve((v) => acts.reduce((w, m) => { const k = num(m[2]); return m[1] === 'บวก' ? w + k : m[1] === 'ลบ' ? w - k : m[1] === 'คูณด้วย' ? w * k : w / k; }, v) - at(x, 2));
  const told = STORIES.filter(([re]) => re.test(s)); expect(told, s).toHaveLength(1);
  return solve((v) => told[0]?.[1](v, x) ?? NaN);
};

// ---------------------------------------------------------------- letters in place of letters

/** Fills in letters one at a time from the links, starting from what is known. */
const fill = (links: readonly string[], start: Record<string, number>): Record<string, number> => {
  const known = { ...start };
  for (let round = 0; round < 4; round++) for (const link of links) {
    const missing = [...new Set(link.match(/[a-z]/g) ?? [])].filter((c) => known[c] === undefined), [c] = missing;
    if (missing.length === 1 && c !== undefined) known[c] = rootOf(Object.entries(known).reduce((t, [k, v]) => t.replaceAll(k, `(${String(v)})`), link).replaceAll(c, 'x'));
  }
  return known;
};
const substitute: Solver = (s, item) => {
  const x = numbersIn(s);
  const into = /^ถ้า ([a-z]) = (\d+) แล้ว (.+) มีค่าเท่าใด$/.exec(s) ?? /^แทน ([a-z]) ด้วย (\d+) ใน (.+) จะได้เท่าใด$/.exec(s);
  if (into) return evaluate(into[3] ?? '', { [into[1] ?? '']: num(into[2]) });
  if (item.pattern === 'math.substitute-story') {
    const links = [...s.matchAll(/(\S+)เป็น (\d) เท่าของ(\S+)/g)].map((m) => [(m[1] ?? '').replace(/^ใช้|(มีเงิน|มีหนังสือ|มีพนักงาน|หนัก)$/g, '').replace(/(มีเงิน|มีหนังสือ|มีพนักงาน|หนัก)$/, ''), num(m[2]), m[3] ?? ''] as const);
    const size: Record<string, number> = {}, base = links.map((l) => l[2]).find((b) => !links.some((l) => l[0] === b)) ?? ''; size[base] = 1;
    for (let round = 0; round < 2; round++) for (const [a, k, b] of links) { const v = size[b]; if (v !== undefined) size[a] = k * v; }
    const all = add(Object.values(size)); expect(Object.keys(size), s).toHaveLength(3);
    if (s.includes('ทั้งสามรวมกันเป็นกี่')) { expect(s.slice(s.indexOf('ถ้า'))).toContain(base); return all * at(x, 2); }
    const who = Object.keys(size).filter((k) => last(s).includes(k)); expect(who, s).toHaveLength(1);
    return (at(x, 2) / all) * (size[who[0] ?? ''] ?? NaN);
  }
  if (item.pattern === 'math.substitute-squares') {
    if (s.startsWith('ที่ดิน')) return at(x, 0) ** 2 - at(x, 1) ** 2;
    if (/^\d/.test(s)) return evaluate(s.replace(' มีค่าเท่าใด', ''));
    const pairs = upTo(80).flatMap((a) => upTo(80).map((b) => [a, b] as const));
    if (s.startsWith('สองจำนวน')) return only(pairs.filter(([a, b]) => a + b === at(x, 0) && a - b === at(x, 1)).map(([a, b]) => a * a - b * b), s);
    const [, one = '', two = '', ask = ''] = /^ถ้า (.+) และ (.+) แล้ว (.+) มีค่าเท่าใด$/.exec(s) ?? [], [p = '', q = ''] = new Set(one.match(/[a-z]/g) ?? []);
    const fits = (e: string, v: Record<string, number>): boolean => { const [l = '', r = ''] = e.split(' = '); return evaluate(l, v) === num(r); };
    return only(pairs.map(([a, b]) => ({ [p]: a, [q]: b })).filter((v) => fits(one, v) && fits(two, v)).map((v) => evaluate(ask, v)), s);
  }
  const [, given = '', rest = ''] = /^ถ้า (.+?) แล้ว (.+)$/.exec(s) ?? [], facts = given.split(/, | และ /), ask = rest.replace(/ (เท่ากับข้อใด|มีค่าเท่าใด|เขียนโดยใช้).*$/, '');
  if (item.pattern === 'math.substitute-letters') { const base = /[a-z]/.exec(item.choices[0] ?? '')?.[0] ?? ''; return evaluate(ask, fill(facts, { [base]: 1 })); }
  const told = facts.find((f) => /^[a-z] = \d+$/.test(f));
  if (told !== undefined) return evaluate(ask, fill(facts.filter((f) => f !== told), { [told[0] ?? '']: num(told.slice(4)) }));
  // Only the total is known: give one letter 1, then stretch everything until the total fits.
  const total = facts.find((f) => f.includes('+')) ?? '', [left = '', right = ''] = total.split(' = '), links = facts.filter((f) => f !== total), one = fill(links, { [links[0]?.[0] ?? '']: 1 });
  return (evaluate(ask, one) * num(right)) / evaluate(left, one);
};

// ---------------------------------------------------------------- total and gap

const VERB = /(ขายได้|มีเงิน|ใช้กระดาษ|ยาว)$/, bareName = (s: string): string => s.replace(/^มี(?!เงิน)/, '').replace(VERB, '');
const sumGap: Solver = (s, item) => {
  // Every comparison printed: "A มากกว่า [k เท่าของ]B อยู่ g", "A เป็น k เท่าของ B".
  const facts: { a: string; b: string; fits: (a: number, b: number) => boolean }[] = [];
  for (const m of s.matchAll(/(?:^| |และ)([^ ]+?)(มาก|น้อย|ยาว|สั้น)กว่า ?(?:(\d) เท่าของ)?([^ ]+?)อยู่ ([\d,]+)/g)) {
    const sign = /มาก|ยาว/.test(m[2] ?? '') ? 1 : -1, k = num(m[3] ?? '1'), g = num(m[5]);
    facts.push({ a: bareName((m[1] ?? '').replace(/^และ/, '')), b: m[4] ?? '', fits: (a, b) => a - k * b === sign * g });
  }
  // "เงินของ A เท่ากับ k เท่าของเงิน B บวกอีก c": the part that follows the times is added to, or taken from, those times.
  for (const m of s.matchAll(/(?:เงินของ|จำนวน|ความยาว|กระดาษที่)([^ ]+?)(?:ที่ขายได้|ใช้)?เท่ากับ (\d) เท่าของ([^ ]+) (บวกอีก|ลบออก) ([\d,]+)/g)) {
    const k = num(m[2]), c = num(m[5]) * (m[4] === 'บวกอีก' ? 1 : -1);
    facts.push({ a: m[1] ?? '', b: (m[3] ?? '').replace(/^เงิน/, ''), fits: (a, b) => a === k * b + c });
  }
  for (const m of s.matchAll(/([^ ]+?)เป็น (\d) เท่าของ([^ ]+)/g)) facts.push({ a: bareName(m[1] ?? ''), b: m[3] ?? '', fits: (a, b) => a === num(m[2]) * b });
  const ask = last(s), total = item.pattern === 'math.sum-gap-ratio' ? null : num(/([\d,]+) (?:คน|ตัว|เล่ม|คัน|ใบ|บาท|เมตร|รีม)/.exec(s)?.[1]);
  const named = facts.filter((f) => ask.includes(f.a) || ask.includes(f.b)), about = named.length === 0 ? facts : named, first = about[0];
  expect(about.length, s).toBe(total === null ? 2 : 1);
  if (first === undefined) return NaN;
  const both = total === null ? upTo(1500).flatMap((b) => upTo(9).map((k) => [k * b, b] as const)).flatMap(([p, q]) => [[p, q], [q, p]] as const) : upTo(total - 1).map((a) => [a, total - a] as const);
  const pairs = both.filter(([a, b]) => about.every((f) => (f.a === first.a ? f.fits(a, b) : f.fits(b, a))));
  return only(pairs.map(([a, b]) => (named.length === 0 ? a + b : ask.includes(first.a) ? a : b)), s);
};

// ---------------------------------------------------------------- numbers in a row

const consecutiveAsk: Solver = (s) => {
  const x = numbersIn(s), count = s.includes('สองหน้า') ? 2 : /ห้า(จำนวน|หลัง|วัน)|^(เพื่อน|เก็บเงิน|จัดที่นั่ง) 5 /.test(s) ? 5 : 3, total = at(x, x.length - 1);
  const step = /จำนวนคี่|จำนวนคู่|ฝั่งเลข/.test(s) ? 2 : s.includes('หารด้วย 5 ลงตัว') ? 5 : /^วัน\S+สามครั้ง/.test(s) ? 7 : /จัดที่นั่ง|เก็บเงิน/.test(s) ? at(x, 1) : 1;
  const starts = upTo(1000).filter((a) => add(Array.from({ length: count }, (_, i) => a + i * step)) === total && (/จำนวนคู่|เลขคู่/.test(s) ? a % 2 === 0 : /จำนวนคี่|เลขคี่/.test(s) ? a % 2 === 1 : s.includes('หารด้วย 5') ? a % 5 === 0 : true));
  const a = only(starts, s), row = Array.from({ length: count }, (_, i) => a + i * step), [z, y] = [at(row, count - 1), at(row, count - 2)], ask = last(s);
  if (/เดือนเดียวกัน/.test(s)) expect(z, s).toBeLessThanOrEqual(31);
  // An open book shows an even page on the left.
  if (s.includes('เปิดหนังสือ')) expect(a % 2, s).toBe(0);
  if (ask.includes('ผลคูณ')) return ask.includes('สองจำนวนที่น้อยที่สุด') ? a * at(row, 1) : ask.includes('สองจำนวนที่มากที่สุด') ? z * y : a * z;
  if (ask.includes('บวกกันได้')) return ask.includes('สองจำนวนที่น้อยที่สุด') ? a + at(row, 1) : ask.includes('สองจำนวนที่มากที่สุด') ? z + y : a + z;
  if (/น้อยที่สุด|น้อยกว่า|แรก/.test(ask)) return a;
  expect(ask).toMatch(/มากที่สุด|มากกว่า|สุดท้าย/);
  return z;
};

// ---------------------------------------------------------------- ages

const agesGap: Solver = (s) => {
  const gap = /ตอนนี้(\S+?)อายุ(มาก|น้อย)กว่า(\S+) (\d+) ปี/.exec(s), plain = /^ตอนนี้(\S+?)อายุ (\d+) ปี (\S+?)อายุ (\d+) ปี/.exec(s);
  const [A, B] = gap ? [gap[1] ?? '', gap[3] ?? ''] : [plain?.[1] ?? '', plain?.[3] ?? ''];
  const when = /(อีก|เมื่อ) (\d+) ปี/.exec(s), shift = when === null ? 0 : (when[1] === 'อีก' ? 1 : -1) * num(when[2]);
  const fold = /(?:ก่อน ?|ปี |จึงจะ)(?:จึง)?([^ \d]+?)(?:จึงจะ|จะ)?มีอายุเป็น (\d+) เท่าของ(\S+)/.exec(s), sum = /รวมกัน(?:ได้)? (\d+) ปี/.exec(s), now = /และ(\S+?)อายุ (\d+) ปี/.exec(s);
  const of = (name: string, a: number, b: number): number => { expect([A, B], s).toContain(name); return name === A ? a : b; };
  const ages = upTo(110).flatMap((a) => upTo(110).map((b) => [a, b] as const)).filter(([a, b]) => (gap ? a - b === (gap[2] === 'มาก' ? 1 : -1) * num(gap[4]) : a === num(plain?.[2]) && b === num(plain?.[4])) && (now === null || of(now[1] ?? '', a, b) === num(now[2])));
  const asked = /กี่ปี(ก่อน)?/.exec(s);
  if (/อีกกี่ปี|เมื่อกี่ปีก่อน/.test(s)) {
    const back = asked?.[1] === 'ก่อน', told = /กี่ปี(?:ก่อน)?(\S+?)(?:จึงจะ)?มีอายุเป็น (\d+) เท่าของ(\S+)/.exec(s);
    return only(ages.flatMap(([a, b]) => upTo(100).filter((t) => { const d = back ? -t : t; return b + d > 0 && a + d > 0 && of(told?.[1] ?? '', a + d, b + d) === num(told?.[2]) * of(told?.[3] ?? '', a + d, b + d); })), s);
  }
  const then = ages.filter(([a, b]) => a + shift > 0 && b + shift > 0 && (sum ? a + b + 2 * shift === num(sum[1]) : of(fold?.[1] ?? '', a + shift, b + shift) === num(fold?.[2]) * of(fold?.[3] ?? '', a + shift, b + shift)));
  const who = /ตอนนี้(\S+?)อายุกี่ปี$/.exec(s)?.[1] ?? '';
  return only(then.map(([a, b]) => of(who, a, b)), s);
};

// ---------------------------------------------------------------- inequalities

const TRY = [-9, -7, -4, -3, -2, -1.5, -1, -0.5, -0.1, 0, 0.1, 0.5, 0.9, 1, 1.5, 2, 3, 4, 7, 9];
const compare = (a: number, sign: string, b: number): boolean => sign === '>' ? a > b + 1e-9 : sign === '<' ? a < b - 1e-9 : sign === '≥' ? a >= b - 1e-9 : a <= b + 1e-9;
/** Whether each printed statement holds at every allowed point, tried on another set of numbers than the generator uses. */
const truths = (given: string, choices: readonly string[]): ('all' | 'some' | 'none')[] => {
  const [order = '', ...others] = given.split(' และ '), names = [...new Set(given.match(/[a-z]/g) ?? [])], rules: ((v: Record<string, number>) => boolean)[] = [];
  for (const t of [order, ...others]) {
    const sign = /^([a-z]) เป็นจำนวน(บวก|ลบ|จริงใด ๆ|ที่ไม่ติดลบ)$/.exec(t);
    if (sign) { const c = sign[1] ?? ''; rules.push((v) => { const k = v[c] ?? NaN; return sign[2] === 'บวก' ? k > 0 : sign[2] === 'ลบ' ? k < 0 : sign[2] === 'ที่ไม่ติดลบ' ? k >= 0 : true; }); continue; }
    const [a = '', s1 = '', b = '', s2, c] = t.split(' '); expect(s1, given).toMatch(/^[<>]$/);
    rules.push((v) => compare(evaluate(a, v), s1, evaluate(b, v)) && (s2 === undefined || compare(evaluate(b, v), s2, evaluate(c ?? '', v))));
  }
  const spots = names.reduce<Record<string, number>[]>((list, c) => list.flatMap((v) => TRY.map((t) => ({ ...v, [c]: t }))), [{}]).filter((v) => rules.every((ok) => ok(v)));
  expect(spots.length, given).toBeGreaterThan(30);
  return choices.map((text) => {
    const [, l = '', sign = '', r = ''] = /^(.+) ([<>]) (.+)$/.exec(text) ?? [], held = spots.filter((v) => compare(evaluate(l, v), sign, evaluate(r, v))).length;
    return held === spots.length ? 'all' : held === 0 ? 'none' : 'some';
  });
};
const inequality: Solver = (s, item) => {
  const x = numbersIn(s), claim = /^(?:ถ้า|กำหนดให้) (.+) ข้อใด(.+)$/.exec(s);
  if (claim) {
    const found = truths(claim[1] ?? '', item.choices), wrong = /ไม่ถูกต้อง|ไม่มีทางเป็นจริง/.test(claim[2] ?? '');
    const places = found.flatMap((t, i) => ((wrong ? t !== 'all' : t === 'all') ? [i] : [])); expect(places, `${s} ${item.choices.join(' | ')}`).toHaveLength(1);
    if (wrong) expect(found[at(places, 0)], s).toBe('none');
    return at(places, 0);
  }
  const bare = /(\d\S* [+−] \S+) ([<>≤≥]) ([\d,]+)/.exec(s);
  if (bare) {
    const ok = Array.from({ length: 400 }, (_, i) => i - 150).filter((v) => compare(evaluate(bare[1] ?? '', { x: v }), bare[2] ?? '', num(bare[3])));
    return s.includes('มากที่สุด') ? Math.max(...ok) : Math.min(...ok);
  }
  const most = (ok: (v: number) => boolean): number => Math.max(...upTo(500).filter(ok)), least = (ok: (v: number) => boolean): number => Math.min(...upTo(500).filter(ok));
  const [a, b, c, d] = [at(x, 0), x[1] ?? NaN, x[2] ?? NaN, x[3] ?? NaN];
  if (s.startsWith('ลิฟต์')) return most((v) => b + c * v <= a);
  if (s.includes('อยากได้ของราคา')) return least((v) => b + c * v >= a);
  if (s.startsWith('ผู้อบรม')) return least((v) => b + c * v >= a);
  if (s.startsWith('โรงงาน')) return least((v) => b + c * v >= a);
  if (s.includes('จ่ายค่าส่ง')) return most((v) => b + c * v <= a);
  if (s.includes('เงินที่เหลือซื้อ')) return most((v) => c + d * v <= a);
  if (s.startsWith('ฟิตเนส') || s.startsWith('ร้านแรก')) return least((v) => a + b * v < c * v);
  if (s.includes('คะแนนเฉลี่ย')) { const got = x.slice(1, 1 + a); return least((v) => (add(got) + v) / (a + 1) >= at(x, x.length - 1)); }
  throw new Error(s);
};

/** One step only: the number that gives the printed result when it goes through the printed act. */
const oneStepSolver: Solver = (s) => {
  const x = numbersIn(s), bare = /(x .+ = \d+|\d+x = \d+|x\/\d+ = \d+)/.exec(s);
  if (bare) return rootOf(bare[1] ?? '');
  const act = /^(?:เอา)?จำนวนหนึ่ง(บวก|ลบ|คูณด้วย|หารด้วย) \d+ ได้/.exec(s)?.[1] ?? (/ราคาเท่ากัน/.test(s) ? 'คูณด้วย' : /ได้\S*ละ|จ่ายคนละ/.test(s) ? 'หารด้วย' : /เหลือ/.test(s) ? 'ลบ' : /เพิ่ม|อ่านต่ออีก/.test(s) ? 'บวก' : ''), [b, c] = [at(x, 0), at(x, 1)];
  expect(act, s).not.toBe(''); expect(x, s).toHaveLength(2);
  return only(upTo(5000).filter((v) => (act === 'บวก' ? v + b : act === 'ลบ' ? v - b : act === 'คูณด้วย' ? v * b : v / b) === c), s);
};

describe('unknowns, letters, ages and inequalities: the added templates', () => {
  checkTemplates(mathEquationMoreTemplates, { 'equation-one-step': oneStepSolver, 'math.unknown': unknown, 'math.substitute': substitute, 'math.sum-gap': sumGap, 'math.consecutive-ask': consecutiveAsk, 'math.ages-gap': agesGap, 'math.inequality': inequality }, {
    'equation-one-step': { 1: ['math.one-step'] },
    'math.unknown': { 1: ['math.unknown-undo', 'math.unknown-write'], 2: ['math.unknown-undo', 'math.unknown-bracket', 'math.unknown-write', 'math.unknown-fraction'], 3: ['math.unknown-bracket', 'math.unknown-fraction', 'math.unknown-sides'] },
    'math.substitute': { 2: ['math.substitute-letters', 'math.substitute-number', 'math.substitute-into', 'math.substitute-story'], 3: ['math.substitute-letters', 'math.substitute-back', 'math.substitute-story', 'math.substitute-squares'] },
    'math.sum-gap': { 1: ['math.sum-gap-less', 'math.sum-gap-more', 'math.sum-gap-times'], 2: ['math.sum-gap-less', 'math.sum-gap-more', 'math.sum-gap-times', 'math.sum-gap-times-extra', 'math.sum-gap-extra', 'math.sum-gap-ratio'] },
    'math.consecutive-ask': { 2: ['math.consecutive-ask-end', 'math.consecutive-ask-two', 'math.consecutive-ask-story', 'math.consecutive-ask-step'], 3: ['math.consecutive-ask-end', 'math.consecutive-ask-product', 'math.consecutive-ask-two', 'math.consecutive-ask-story', 'math.consecutive-ask-step'] },
    'math.ages-gap': { 3: ['math.ages-gap-future', 'math.ages-gap-past', 'math.ages-gap-when', 'math.ages-gap-total'] },
    'math.inequality': { 2: ['math.inequality-true', 'math.inequality-false', 'math.inequality-true-signs', 'math.inequality-false-signs', 'math.inequality-least', 'math.inequality-most', 'math.inequality-story'], 3: ['math.inequality-true', 'math.inequality-false', 'math.inequality-true-signs', 'math.inequality-false-signs', 'math.inequality-least', 'math.inequality-turn', 'math.inequality-story'] },
  }, ['math.inequality-true', 'math.inequality-false', 'math.inequality-true-signs', 'math.inequality-false-signs']);
});

describe('the tools the equation templates use', () => {
  it('prints a true minus and leaves out a one before a letter', () => {
    expect([signed(-1200), signed(0), signed(7), times(1, 'x'), times(12, 'x')]).toEqual(['−1,200', '0', '7', 'x', '12x']);
  });
  it('agrees with the grid on every statement about two numbers in order', () => {
    for (const up of [true, false]) for (const sign of ['positive', 'negative', 'any', 'least0'] as const) for (const k of [2, 3, 5]) {
      const g = ordered(['x', 'y', 'm'], up, sign, k);
      for (const t of g.statements) expect(truthOnGrid(t, g), `${g.text}: ${t.text}`).toBe(t.truth);
    }
  });
  it('agrees with the grid on every statement about the sign of two numbers', () => {
    for (const kind of ['apart', 'above', 'below'] as const) {
      const g = placed(['a', 'b'], kind); expect(g.statements.length).toBeGreaterThan(5);
      for (const t of g.statements) expect(truthOnGrid(t, g), `${g.text}: ${t.text}`).toBe(t.truth);
    }
  });
  it('marks multiplying by a number of unknown sign as not certain', () => {
    const truth = (sign: 'positive' | 'negative' | 'any'): string[] => { const g = ordered(['x', 'y', 'm'], true, sign, 2); return g.statements.filter((t) => t.text === 'mx > my').map((t) => t.truth); };
    expect([truth('positive'), truth('negative'), truth('any')]).toEqual([['always'], ['never'], ['sometimes']]);
  });
});
