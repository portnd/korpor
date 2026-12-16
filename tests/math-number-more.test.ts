import { describe, expect, it } from 'vitest';
import { eitherSide, get, listed, whole } from '../src/engine/generators/problem.ts';
import { exponentOf, ladder, mathNumberMoreTemplates, power, raised } from '../src/engine/generators/math-number-more.ts';
import { createRng } from '../src/engine/rng.ts';
import { at, checkTemplates, evaluate, keyOf, numbersIn, SEEDS, sharesIn, type Solver } from './word-problems.ts';
import { generateSet } from '../src/engine/generate.ts';

const num = (s: string | undefined): number => Number((s ?? '').replaceAll(',', ''));
const add = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);
const upTo = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);
/** The largest whole number that passes, looked for from the top down. */
const largest = (from: number, ok: (d: number) => boolean): number => upTo(from).reverse().find(ok) ?? NaN;
const smallest = (ok: (d: number) => boolean): number => upTo(5000).find(ok) ?? NaN;
/** The part of the stem that asks, from the last word before กี่, เท่าใด or เท่าไร. */
const question = (s: string): string => s.slice(s.lastIndexOf(' ') + 1);

const hcf: Solver = (s) => {
  if (/กี่โมง|เวลาใด/.test(s)) {
    const every = [...s.matchAll(/ทุก (\d+) นาที/g)].map((m) => num(m[1])), [, h, m] = /(\d\d)\.(\d\d) น\./.exec(s) ?? [];
    return num(h) * 60 + num(m) + smallest((t) => every.every((v) => t % v === 0));
  }
  const x = numbersIn(s);
  // The same amount left over for both sizes, and more than the number printed first.
  const spare = /^\S+มากกว่า (\d+)/.exec(s);
  if (spare) { const [least, a, left, b, left2] = x as [number, number, number, number, number]; expect(left2).toBe(left); return smallest((t) => t > least && t % a === left && t % b === left); }
  if (/มีน้อยที่สุดกี่|น้อยที่สุดที่หารด้วย/.test(s)) return smallest((t) => x.every((v) => t % v === 0));
  // The same number of both things, and the packs of one of them.
  const packs = /ต้องซื้อ(\S+?)กี่(กล่อง|แพ็ก|ถุง|ห่อ)$/.exec(s);
  if (packs) { const same = smallest((t) => x.every((v) => t % v === 0)), size = num(new RegExp(`${packs[1] ?? ''}ขาย\\S*ละ (\\d+)`).exec(s)?.[1]); return same / size; }
  if (/น้อยที่สุดกี่(คน|ผล|เซนติเมตร)|จัตุรัสที่เล็กที่สุด|อีกกี่วัน/.test(s)) return smallest((t) => t % at(x, 0) === 0 && t % at(x, 1) === 0);
  if (/เหลือ(เศษ|เก้าอี้)? \d/.test(s)) {
    const [a, b, p, q] = s.includes('เอาไปหาร') ? [at(x, 0), at(x, 2), at(x, 1), at(x, 3)] : [at(x, 0), at(x, 1), at(x, 2), at(x, 3)];
    return largest(Math.min(a, b), (d) => a % d === p && b % d === q);
  }
  const g = largest(Math.min(...x), (d) => x.every((v) => v % d === 0));
  if (/ทั้งหมดกี่|น้อยที่สุดกี่ใบ|กี่ต้น/.test(s)) return s.includes('เสา') ? (2 * (at(x, 0) + at(x, 1))) / g : s.includes('จัตุรัส') ? (at(x, 0) / g) * (at(x, 1) / g) : add(x.map((v) => v / g));
  const each = /(?:หนึ่งมี|แต่ละคนได้)([^\d ]+?)กี่/.exec(question(s))?.[1];
  // "ถุงหนึ่งมีส้มกี่ผล" asks for one thing; "แถวหนึ่งมีได้มากที่สุดกี่คน" asks for the size itself.
  if (each === undefined || each.startsWith('ได้')) return g;
  const all = new RegExp(`${each} (\\d+)`).exec(s)?.[1];
  return num(all) / g;
};

/** Unknown sizes of the four parts: first alone, second alone, both, neither. Solves the printed facts as four equations. */
const solveParts = (rows: readonly (readonly [number, number, number, number, number])[]): number[] => {
  const m = rows.map((r) => [...r]);
  for (let c = 0; c < 4; c++) {
    const p = m.findIndex((r, i) => i >= c && Math.abs(at(r, c)) > 1e-9), top = m[p], here = m[c];
    if (top === undefined || here === undefined) throw new Error(`not enough facts ${JSON.stringify(rows)}`);
    [m[c], m[p]] = [top, here];
    const lead = at(top, c), unit = top.map((v) => v / lead);
    m[c] = unit;
    for (const [i, r] of m.entries()) if (i !== c) { const k = at(r, c); m[i] = r.map((v, j) => v - k * at(unit, j)); }
  }
  return m.slice(0, 4).map((r) => at(r, 4));
};
const ACTS = ['ดื่มชา', 'ดื่มกาแฟ', 'ไปตลาดน้ำ', 'ไปไหว้พระ', 'เล่นกีฬา', 'เล่นดนตรี', 'ขับรถได้', 'พูดภาษาอังกฤษได้', 'ปลูกผัก', 'เลี้ยงไก่', 'ยืมนิยาย', 'ยืมนิตยสาร', 'ผ่านวิชาคณิตศาสตร์', 'ผ่านวิชาภาษาไทย', 'เปลี่ยนยาง', 'เปลี่ยนน้ำมันเครื่อง',
  'ใช้รถไฟฟ้า', 'ใช้รถเมล์', 'สั่งแกงเขียวหวาน', 'สั่งผัดกะเพรา', 'ติดเครื่องกรองน้ำ', 'ติดแผงโซลาร์', 'ลงเรียนภาษาอังกฤษ', 'ลงเรียนคอมพิวเตอร์', 'ซื้อผ้าไหม', 'ซื้อเครื่องเงิน', 'แนบสำเนาบัตร', 'แนบรูปถ่าย'];
const setPart: Solver = (s) => {
  const [P, Q] = ACTS.filter((a) => s.includes(a)), alone = '(?:อย่างเดียว|ที่เดียว|วิชาเดียว)', told = (re: string): number | undefined => { const m = new RegExp(`${re} ?(?:ร้อยละ )?(\\d+)`).exec(s); return m === null ? undefined : num(m[1]); };
  if (P === undefined || Q === undefined) throw new Error(s);
  const rows: [number, number, number, number, number][] = [], fact = (v: number | undefined, a: number, b: number, c: number, d: number): void => { if (v !== undefined) rows.push([a, b, c, d, v]); };
  fact(s.startsWith('จาก') ? 100 : s.search(new RegExp(`${P}|${Q}`)) < s.search(/\d/) ? undefined : at(numbersIn(s), 0), 1, 1, 1, 1);
  fact(told(P), 1, 0, 1, 0); fact(told(Q), 0, 1, 1, 0); fact(told(P + alone), 1, 0, 0, 0); fact(told(Q + alone), 0, 1, 0, 0);
  fact(told('ทั้งสอง(?:อย่าง|ที่|วิชา)'), 0, 0, 1, 0); fact(told('เลยสัก(?:อย่าง|ที่|วิชา)'), 0, 0, 0, 1);
  fact(told(`${P}${alone}มากกว่าพวกที่${Q}${alone}อยู่`), 1, -1, 0, 0); fact(told(`${Q}${alone}มากกว่าพวกที่${P}${alone}อยู่`), -1, 1, 0, 0);
  // With one whole group, the other group alone and the rest, the total does not depend on how many are in both.
  if (rows.length === 3 && rows.every((r) => r[0] + r[1] + r[2] + r[3] < 4)) rows.push([0, 0, 1, 0, 1]);
  expect(rows, s).toHaveLength(4);
  const [p, q, b, z] = solveParts(rows) as [number, number, number, number], ask = question(s), end = s.slice(-60);
  for (const v of [p, q, b, z]) expect(v, s).toBeGreaterThanOrEqual(0);
  if (end.includes('อย่างน้อยหนึ่ง')) return p + q + b;
  if (/เพียง(อย่างใดอย่างหนึ่ง|ที่ใดที่หนึ่ง|วิชาใดวิชาหนึ่ง)/.test(end)) return p + q;
  if (/เลยสัก(อย่าง|ที่|วิชา)(กี่|ร้อยละเท่าไร)/.test(end)) return z;
  const who = ask.includes(P) ? P : ask.includes(Q) ? Q : null;
  if (who === null) return p + q + b + z;
  return (who === P ? p : q) + (new RegExp(alone).test(ask) ? 0 : b);
};

const exponent: Solver = (s) => {
  const x = numbersIn(s);
  if (s.includes('พับครึ่ง')) return Array.from({ length: at(x, 0) }, () => 2).reduce((a, b) => a * b, 1);
  if (s.includes('ครึ่ง')) {
    const people = s.startsWith('แข่ง') ? [at(x, 0), at(x, 1)] : [at(x, 0), at(x, 1)]; let [v, t] = [at(people, 0), 0];
    if (/ครั้งที่เท่าไร|รอบที่เท่าไร|รวมกี่ครั้ง|กี่(วัน|สัปดาห์)จึงเหลือ/.test(s)) { while (v > at(people, 1)) { v -= v / 2; t += 1; } return v === at(people, 1) ? t : NaN; }
    return upTo(at(people, 1)).reduce((w) => w - w / 2, v);
  }
  if (s.includes('เท่าทุก')) {
    const k = at(x, 0);
    if (!/อีกกี่/.test(s)) return upTo(at(x, 2)).reduce((v) => v * k, at(x, 1));
    let v = at(x, 1), t = 0; while (v < at(x, 2)) { v *= k; t += 1; }
    return v === at(x, 2) ? t : NaN;
  }
  const known = /^ถ้า (\d+)ˣ = (\d+) แล้ว (\S+) มีค่าเท่าใด$/.exec(s);
  // x itself is not whole here. It is found by halving an interval.
  if (known) { let [lo, hi] = [0, 10]; for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (num(known[1]) ** mid < num(known[2])) lo = mid; else hi = mid; } return Math.round(evaluate(known[3] ?? '', { x: lo }) * 1e6) / 1e6; }
  const equation = /^ถ้า (.+) = (\S+) (?:แล้ว x|ค่าของ|จงหา)/.exec(s);
  if (equation) { const roots = Array.from({ length: 41 }, (_, i) => i - 20).filter((v) => { const a = evaluate(equation[1] ?? '', { x: v }), b = evaluate(equation[2] ?? '', { x: v }); return Math.abs(a / b - 1) < 1e-9; }); expect(roots, s).toHaveLength(1); return at(roots, 0); }
  if (s.includes('จัตุรัสสองแปลง')) { const [big, small] = [at(x, 0), at(x, 1)].map((v) => smallest((d) => d * d === v)) as [number, number]; return big - small; }
  if (/ต้องจ่ายค่า(รั้ว|ตาข่าย)/.test(s)) return 4 * smallest((v) => v * v === at(x, 0)) * at(x, 1);
  if (/จัตุรัส|ยกกำลังสองแล้วได้|คูณกับตัวมันเองได้/.test(s)) { const side = smallest((v) => v * v >= at(x, 0)); return side * side !== at(x, 0) ? NaN : /เดินรอบ|รั้วยาว/.test(s) ? 4 * side : side; }
  const over = /^เอา (\S+) ตั้ง หารด้วย (\S+) /.exec(s);
  if (over) return evaluate(over[1] ?? '') / evaluate(over[2] ?? '');
  return evaluate((/[\d(√][\d,(√)⁰¹²³⁴⁵⁶⁷⁸⁹ ×÷+−]*/.exec(s)?.[0] ?? '').trim());
};

/** The things in the bag, one entry for each. */
const bag = (s: string): string[] => [...s.slice(0, s.indexOf('โอกาสที่')).matchAll(/(สีแดง|สีขาว|สีเขียว|สีน้ำเงิน|สีดำ|น้ำส้ม|น้ำองุ่น|น้ำฝรั่ง|รางวัลใหญ่|รางวัลเล็ก|ใบเปล่า|รสส้ม|รสองุ่น|รสมะนาว|หลอดดี|หลอดเสีย|ผู้ชาย|ผู้หญิง|ภาษาไทย|ภาษาอังกฤษ|ภาษาจีน) (\d+) (?:ขวด|ด้าม|ลูก|ใบ|เม็ด|หลอด|คน|แผ่น)/g)].flatMap((m) => Array.from({ length: num(m[2]) }, () => m[1] ?? ''));
const share = <T>(list: readonly T[], ok: (v: T) => boolean): number => list.filter(ok).length / list.length;
const pairsOf = <T>(list: readonly T[]): [T, T][] => list.flatMap((a, i) => list.flatMap((b, j): [T, T][] => (i === j ? [] : [[a, b]])));
/** A rule about one number, as printed. */
const rule = (s: string): ((v: number) => boolean) => {
  const k = Number(/(\d+)(?= ลงตัว|(?: เป็นเท่าใด)?(?: โอกาสที่จะชนะเป็นเท่าใด)?$)/.exec(s)?.[1] ?? NaN);
  const yes = (v: number): boolean => s.includes('เลขคู่') ? v % 2 === 0 : s.includes('เลขคี่') ? v % 2 === 1 : s.includes('สองหลัก') ? v >= 10 : s.includes('ลงท้ายด้วย 5 หรือ 0') ? v % 5 === 0 : s.includes('ลงตัว') ? v % k === 0
    : s.includes('ไม่น้อยกว่า') ? !(v < k) : s.includes('น้อยกว่า') ? v < k : s.includes('ไม่เกิน') ? v <= k : s.includes('มากกว่า') ? v > k : NaN as never;
  return s.includes('จะไม่ได้') ? (v) => !yes(v) : yes;
};
/** A rule about one throw of a die, as printed. */
const throwRule = (s: string): ((v: number) => boolean) => {
  const [a = NaN, b = NaN] = numbersIn(s);
  const yes = (v: number): boolean => / \d+ หรือ \d+/.test(s) ? v === a || v === b : /ตั้งแต่ \d+ ถึง \d+/.test(s) ? a <= v && v <= b : s.includes('เลขคู่') ? v % 2 === 0 : s.includes('เลขคี่') ? v % 2 === 1 : s.includes('ลงตัว') ? v % a === 0
    : s.includes('ไม่น้อยกว่า') ? !(v < a) : s.includes('น้อยกว่า') ? v < a : s.includes('ไม่เกิน') ? !(v > a) : s.includes('มากกว่า') ? v > a : NaN as never;
  return s.includes('จะไม่ได้') ? (v) => !yes(v) : yes;
};
/** A rule about two throws, as printed: first what is looked at, then what is asked of it. */
const doubleRule = (s: string): ((a: number, b: number) => boolean) => {
  const k = numbersIn(s)[0] ?? NaN, at2 = (v: number): boolean => s.includes('ไม่น้อยกว่า') ? !(v < k) : s.includes('น้อยกว่า') ? v < k : s.includes('ไม่เกิน') ? !(v > k) : s.includes('มากกว่า') ? v > k : s.includes('ลงตัว') ? v % k === 0 : s.includes('เลขคู่') ? v % 2 === 0 : s.includes('เลขคี่') ? v % 2 === 1 : v === k;
  if (s.includes('ผลรวม')) return (a, b) => at2(a + b);
  if (s.includes('ผลคูณ')) return (a, b) => at2(a * b);
  if (s.includes('ต่างกัน')) return (a, b) => a - b === k || b - a === k;
  if (s.includes('มากที่สุด')) return (a, b) => [a, b].sort()[1] === k;
  if (s.includes('น้อยที่สุด')) return (a, b) => [a, b].sort()[0] === k;
  if (s.includes('เท่ากัน')) return (a, b) => a === b;
  if (/แรกมากกว่า/.test(s)) return (a, b) => a > b;
  if (s.includes('อย่างน้อยหนึ่ง')) return (a, b) => [a, b].includes(k);
  if (/เพียง(ลูก|ครั้ง)เดียว/.test(s)) return (a, b) => [a, b].filter((v) => v === k).length === 1;
  if (s.includes('ทั้งสอง')) return (a, b) => at2(a) && at2(b);
  throw new Error(s);
};
const DIE = upTo(6), COIN = ['หัว', 'ก้อย'];
const tosses = (k: number): string[][] => (k === 0 ? [[]] : tosses(k - 1).flatMap((t) => COIN.map((c) => [...t, c])));
const chance: Solver = (s) => {
  if (s.includes('%')) { const [a, b] = sharesIn(s) as [number, number]; const one = a * (1 - b) + (1 - a) * b, two = a * b, ask = s.slice(s.lastIndexOf('โอกาสที่'));
    return (ask.includes('อย่างน้อย 1') ? one + two : /เดียวเท่านั้น/.test(ask) ? one : /เลย/.test(ask) ? 1 - one - two : /ทั้งสอง/.test(ask) ? two : NaN) * 100;
  }
  const x = numbersIn(s), tail = s.slice(s.indexOf('โอกาสที่'));
  if (s.startsWith('โยนเหรียญ') || s.includes('ให้โยนเหรียญ')) {
    const face = s.includes('ออกหัว') ? 'หัว' : 'ก้อย';
    if (s.includes('ทอดลูกเต๋า')) {
      const ok = throwRule(s.slice(s.indexOf('ลูกเต๋าได้'))), sides = upTo(Number(/ลูกเต๋า (\d+) หน้า/.exec(s)?.[1] ?? 6));
      return share(tosses(at(x, 0)).flatMap((t) => sides.map((d) => [t, d] as const)), ([t, d]) => t.every((c) => c === face) && ok(d));
    }
    const all = tosses(at(x, 0)), heads = (t: readonly string[]): number => t.filter((c) => c === face).length;
    if (s.includes('จำนวนเท่ากัน')) return share(all, (t) => heads(t) * 2 === t.length);
    if (s.includes('มากกว่า')) return share(all, (t) => heads(t) * 2 > t.length);
    if (s.includes('ออกเหมือนกัน')) return share(all, (t) => new Set(t).size === 1);
    if (/ทุก(ครั้ง|อัน)/.test(s)) return share(all, (t) => heads(t) === t.length);
    return share(all, (t) => (s.includes('อย่างน้อย') ? heads(t) >= at(x, 1) : s.includes('ไม่เกิน') ? heads(t) <= at(x, 1) : heads(t) === at(x, 1)));
  }
  if (/ลูกเต๋าสองลูก|ลูกหนึ่งสองครั้ง/.test(s)) {
    const ok = doubleRule(tail);
    return share(DIE.flatMap((a) => DIE.map((b) => [a, b] as const)), ([a, b]) => ok(a, b));
  }
  if (s.includes('ลูกเต๋า')) return share(s.includes('พิเศษ') ? upTo(at(x, 0)) : DIE, throwRule(tail));
  if (s.includes('เลข 1 ถึง') || s.includes('เลขที่ 1 ถึง')) return share(upTo(num(/1 ถึง (\d+)/.exec(s)?.[1])), rule(tail));
  if (s.includes('ต้องเพิ่ม')) {
    const things = bag(s), X = things[0] ?? '', p = sharesIn(s)[0] ?? NaN, rest = things.filter((v) => v !== X).length;
    return upTo(200).find((more) => Math.abs((things.length - rest + more) / (things.length + more) - p) < 1e-9) ?? NaN;
  }
  const p = sharesIn(s)[0];
  if (p !== undefined) {
    // Try every size of bag until the printed number and the printed chance both fit.
    const told = at(x, x.length - 1), whole2 = s.includes('ถ้ามีทั้งหมด');
    const total = whole2 ? told : upTo(400).find((all) => Math.abs(told / all - p) < 1e-9) ?? NaN;
    return /มีทั้งหมดกี่/.test(s) ? total : total - Math.round(p * total);
  }
  const things = bag(s), named = [...new Set(things)].filter((k) => tail.includes(k));
  if (!/(หยิบ|ดึงออกมา|จับชื่อ) 2 |ใส่คืน จากนั้น/.test(s)) return share(things, (v) => named.includes(v) !== tail.includes('จะไม่ได้'));
  const twos = s.includes('ใส่คืน จากนั้น') ? things.flatMap((a) => things.map((b): [string, string] => [a, b])) : pairsOf(things);
  if (/เดียวกันทั้ง(คู่|สองครั้ง)/.test(tail)) return share(twos, ([a, b]) => a === b);
  if (tail.includes('อย่างน้อย 1')) return share(twos, ([a, b]) => named.includes(a) || named.includes(b));
  if (tail.includes('พอดี')) return share(twos, ([a, b]) => named.includes(a) !== named.includes(b));
  if (/ทั้ง(คู่|สองครั้ง)/.test(tail)) return share(twos, ([a, b]) => named.includes(a) && named.includes(b));
  expect(named, s).toHaveLength(2);
  return share(twos, ([a, b]) => a !== b && named.includes(a) && named.includes(b));
};

/** Squares of one unit inside w by l, counted one by one. */
const tiles = (w: number, l: number, ok: (i: number, j: number) => boolean = () => true): number => upTo(w).reduce((t, i) => t + upTo(l).filter((j) => ok(i, j)).length, 0);
const shape: Solver = (s0) => {
  const PI = s0.includes('3.14') ? 3.14 : 22 / 7, s = s0.replace(/ กำหนดให้ π เท่ากับ [\d./]+/, ''), x = numbersIn(s), [a, b, c] = [at(x, 0), x[1] ?? NaN, x[2] ?? NaN], round = (r: number): number => 2 * r * PI, disc = (r: number): number => r * r * PI;
  if (s0 !== s) {
    if (s.includes('พันรอบแกน')) return s.includes('หมุนกี่รอบ') ? (b * 100) / round(a) : (round(a) * b) / 100;
    if (s.startsWith('ใช้ล้อวัดระยะ')) return s.includes('หมุนกี่รอบ') ? (b * 100) / (a * PI) : (a * PI * b) / 100;
    if (s.includes('หมุนนาทีละ')) return upTo(c).reduce((way) => way + (round(a) * b) / 100, 0);
    if (s.startsWith('ล้อ')) { const r = s.includes('ผ่านศูนย์กลาง') ? a / 2 : a; return s.includes('หมุนกี่รอบ') ? (b * 100) / round(r) : (round(r) * b) / 100; }
    // Backwards: every whole radius is tried until one gives the printed size.
    const back = (size: (r: number) => number): number => { const r = upTo(200).find((v) => Math.abs(size(v) - a) < 1e-6) ?? NaN; return s.includes('เส้นผ่านศูนย์กลางยาวกี่') ? 2 * r : r; };
    if (/^\S*มีพื้นที่ \d/.test(s)) return back(disc);
    if (/^\S*วัดรอบขอบได้ \d/.test(s)) return back(round);
    if (s.includes('ครึ่งวงกลม')) return disc(s.includes('ด้านตรง') || s.includes('ผ่านศูนย์กลาง') ? a / 2 : a) / 2;
    if (s.includes('ขนาดเท่ากัน')) return a * disc(s.includes('ผ่านศูนย์กลาง') ? b / 2 : b);
    if (/ \d+ รอบ /.test(s)) return b * round(s.includes('ผ่านศูนย์กลาง') ? a / 2 : a);
    if (/มี(ทางเดิน|ลานปูน)กว้าง/.test(s)) return disc(a + b) - disc(a);
    if (s.includes('ตรงกลางเป็น')) return disc(a) - disc(b);
    const r = s.includes('ผ่านศูนย์กลาง') ? a / 2 : a;
    return s.includes('มีพื้นที่') ? disc(r) : round(r);
  }
  if (s.includes('เท่าของเดิม พื้นที่ใหม่กี่') || s.includes('ด้านยาวเท่าเดิม พื้นที่ใหม่กี่')) return x.reduce((p, v) => p * v, 1);
  if (s.startsWith('ขยาย')) return x.reduce((p, v) => p * v, 1);
  if (s.includes('มีพื้นที่มากกว่าอยู่')) return Math.abs(tiles(a, b) - tiles(c, at(x, 3)));
  if (s.includes('สามเหลี่ยม') && s.includes('บาท')) return (tiles(a, b) / 2) * c;
  if (s.includes('สามเหลี่ยม')) return s.includes('มีพื้นที่กี่') ? tiles(a, b) / 2 : smallest((h) => h * b >= 2 * a);
  if (s.includes('ใส่กล่องเล็ก')) return (a / at(x, 3)) * (b / at(x, 3)) * (c / at(x, 3));
  if (s.includes('น้ำสูงกี่เมตร')) return c / tiles(a, b);
  if (s.includes('ชั่วโมงละ')) return (tiles(a, b) * c) / at(x, 3);
  if (s.includes('ปริมาตรกี่')) return tiles(a, b) * c;
  if (/บันได|สายยึด|ทแยงมุม|ทางลาด/.test(s)) return smallest((v) => v * v + b * b >= a * a);
  if (/เดินไปทาง|ออกจากท่า|ขึงลวด|เดินตัด|ขับรถจากบ้าน/.test(s)) { const far = smallest((v) => v * v >= a * a + b * b); expect(far * far).toBe(a * a + b * b); return s.includes('สั้นกว่ากี่') ? a + b - far : far; }
  if (/ทางเดินกว้าง|เทปูนเป็นขอบ/.test(s)) return tiles(a + 2 * c, b + 2 * c) - tiles(a, b);
  if (/เว้นขอบ/.test(s)) return tiles(a, b, (i, j) => i <= c || i > a - c || j <= c || j > b - c);
  if (/ความยาวรอบ(ได้)? \d|วัดรอบได้ \d|ใช้รั้ว \d/.test(s)) { const other = a / 2 - b; return s.includes('บาท') ? tiles(b, other) * c : s.includes('มีพื้นที่กี่') ? tiles(b, other) : other; }
  if (/มีพื้นที่ \d/.test(s)) { const other = smallest((v) => v * b >= a); expect(other * b).toBe(a); return /บาท| รอบ ได้ระยะทาง/.test(s) ? 2 * (other + b) * c : /รั้วล้อมรอบ|เดินรอบ/.test(s) ? 2 * (other + b) : other; }
  const edge = 2 * (a + b);
  if (s.includes('เว้นทางเข้า')) return edge - c;
  if (s.includes('ค่ารั้ว')) return edge * c;
  if (s.includes('วิ่งรอบ')) return edge * c;
  if (s.includes('ความยาวโดยรอบ')) return edge;
  return tiles(a, b) * (s.includes('ค่าจ้างตารางเมตรละ') ? c : 1);
};

describe('whole numbers, groups, exponents, chance and shapes: the added templates', () => {
  checkTemplates(mathNumberMoreTemplates, { 'math.hcf': hcf, 'math.set-part': setPart, 'math.exponent': exponent, 'math.chance': chance, 'math.shape': shape }, {
    'math.hcf': { 2: ['math.hcf-size', 'math.hcf-sets', 'math.hcf-each', 'math.hcf-count'], 3: ['math.hcf-size', 'math.hcf-sets', 'math.hcf-each', 'math.hcf-count', 'math.hcf-left', 'math.hcf-lcm', 'math.hcf-lcm-clock'] },
    'math.set-part': { 2: ['math.set-part-only', 'math.set-part-one', 'math.set-part-none', 'math.set-part-least'], 3: ['math.set-part-only', 'math.set-part-one', 'math.set-part-none', 'math.set-part-group', 'math.set-part-gap', 'math.set-part-total'] },
    'math.exponent': { 2: ['math.exponent-combine', 'math.exponent-value', 'math.exponent-root', 'math.exponent-growth'], 3: ['math.exponent-combine', 'math.exponent-base', 'math.exponent-solve', 'math.exponent-value', 'math.exponent-root', 'math.exponent-growth'], 4: ['math.exponent-base', 'math.exponent-solve', 'math.exponent-then'] },
    'math.chance': { 2: ['math.chance-one', 'math.chance-not', 'math.chance-die', 'math.chance-coin', 'math.chance-coin-die', 'math.chance-number'], 3: ['math.chance-two', 'math.chance-two-back', 'math.chance-least', 'math.chance-free', 'math.chance-free-all', 'math.chance-free-one', 'math.chance-dice', 'math.chance-back'] },
    'math.shape': { 2: ['math.shape-area', 'math.shape-triangle', 'math.shape-edge', 'math.shape-circle', 'math.shape-volume'], 3: ['math.shape-path', 'math.shape-right', 'math.shape-volume', 'math.shape-back', 'math.shape-compare', 'math.shape-turns'] },
  });
  it('prints every chance in lowest terms, between 0 and 1', () => {
    for (const l of [2, 3] as const) for (const s of SEEDS) {
      const [i] = generateSet('math.chance', l, s); if (i === undefined || i.pattern === 'math.chance-back') continue;
      for (const c of i.choices) { const m = /^(\d+)\/(\d+)$/.exec(c); if (m) expect(upTo(num(m[1])).filter((d) => num(m[1]) % d === 0 && num(m[2]) % d === 0), c).toEqual([1]); }
      const v = keyOf(i) / (/%$/.test(i.choices[0] ?? '') ? 100 : 1);
      expect(v).toBeGreaterThan(0); expect(v).toBeLessThan(1);
    }
  });
});

describe('the tools the number templates use', () => {
  it('divides every amount by the same numbers until nothing is left to share', () => {
    expect(ladder([84, 126]).value).toBe(42);
    expect(ladder([60, 90, 210]).value).toBe(30);
    expect(ladder([8, 15]).value).toBe(1);
    expect(ladder([84, 126]).lines.join(' ')).toContain('หารทุกจำนวนด้วย');
  });
  it('raises numbers and letters', () => {
    expect([raised(0), raised(12), raised('2x+1'), power(2, 10), power(3, 'x-4')]).toEqual(['⁰', '¹²', '²ˣ⁺¹', '2¹⁰', '3ˣ⁻⁴']);
    expect(() => raised('y')).toThrow();
  });
  it('finds the exponent, or says there is none', () => {
    expect([exponentOf(2, 1), exponentOf(2, 256), exponentOf(5, 625), exponentOf(3, 10)]).toEqual([0, 8, 4, null]);
  });
  it('keeps only whole wrong answers, without wording the rest', () => {
    const said: string[] = [], why = (w: string) => (): string => { said.push(w); return w; };
    expect(whole([3, why('a')], [2.5, why('b')], [NaN, why('c')])).toEqual([{ value: 3, why: 'a' }]);
    expect(said).toEqual(['a']);
  });
  it('reads a place in a list and joins a list in Thai', () => {
    expect(get(['a', 'b'], 1)).toBe('b');
    expect(() => get([], 0)).toThrow();
    expect([listed([84]), listed([84, 126]), listed([1084, 'ก', 210])]).toEqual(['84', '84 และ 126', '1,084, ก และ 210']);
  });
  it('lets either side of the key lead', () => {
    const slips = [12, 14, 8, 10].map((value) => ({ value, why: String(value) })), led = SEEDS.map((s) => eitherSide(createRng(s), 10, slips));
    expect(new Set(led.map((l) => l[0]?.value))).toEqual(new Set([12, 8]));
    for (const l of led) expect(l.map((s) => s.value).sort((a, b) => a - b)).toEqual([8, 12, 14]);
  });
});

describe('the printed arithmetic the tests read', () => {
  it('works out brackets, powers, roots and signs', () => {
    expect([evaluate('(2³ × 2⁴) ÷ 2⁵'), evaluate('√169 + 7²'), evaluate('50 − 3y + 7', { y: 7 }), evaluate('−x²', { x: 3 }), evaluate('2²ˣ⁻¹', { x: 2 }), evaluate('1,200 + 4(x + 5)', { x: 1 })]).toEqual([4, 62, 36, -9, 8, 1224]);
    expect(() => evaluate('2z')).toThrow();
  });
});
