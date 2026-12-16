import type { Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { CROWDS, easy, some } from './math-classic-ratio.ts';
import { close, get, inPercent, inUnit, n, NAMES, need, whole, type Problem, type Slip } from './problem.ts';
import { believable, quotedTemplate } from './quote.ts';

/** These take the place of three templates in math-classic-ratio.ts, which stay as they were for questions already answered. */
const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);

// ---------------------------------------------------------------- a new member changes the average

interface Club { had: (k: string, v: string) => string; plus: (k: string) => string; now: string; /** "วันละ", between "เป็น" and the number. */ per?: string; newOne: string; newTwo: string; unit: string; thing: string; of: string; avg: readonly [number, number]; one: readonly [number, number]; /** How far from the average a newcomer can believably be. */ near: number; /** The most there can be before the newcomers. */ most: number }
const clubs = (r: Rng): Club[] => {
  const A = r.pick(NAMES);
  return [
    { had: (k, v) => `ผู้เข้าอบรม ${k} คน ได้คะแนนเฉลี่ย ${v} คะแนน`, plus: (k) => `มีคนมาเพิ่มอีก ${k} คน`, now: 'คะแนนเฉลี่ย', newOne: 'คนที่มาเพิ่มได้', newTwo: 'สองคนที่มาเพิ่มได้เฉลี่ยคนละ', unit: 'คะแนน', thing: 'คะแนน', of: 'คน', avg: [45, 78], one: [35, 100], near: 22, most: 14 },
    { had: (k, v) => `แผนกหนึ่งมีพนักงาน ${k} คน อายุเฉลี่ย ${v} ปี`, plus: (k) => `รับพนักงานใหม่อีก ${k} คน`, now: 'อายุเฉลี่ย', newOne: 'พนักงานใหม่อายุ', newTwo: 'พนักงานใหม่สองคนอายุเฉลี่ยคนละ', unit: 'ปี', thing: 'อายุ', of: 'คน', avg: [28, 45], one: [20, 59], near: 14, most: 14 },
    { had: (k, v) => `ร้านก๋วยเตี๋ยวเปิดมาแล้ว ${k} วัน ขายได้เฉลี่ยวันละ ${v} ชาม`, plus: (k) => `ขายอีก ${k} วัน`, now: 'ค่าเฉลี่ย', per: 'วันละ', newOne: 'วันที่ขายเพิ่มขายได้', newTwo: 'สองวันที่ขายเพิ่มขายได้เฉลี่ยวันละ', unit: 'ชาม', thing: 'จำนวนชาม', of: 'วัน', avg: [60, 150], one: [35, 200], near: 40, most: 14 },
    { had: (k, v) => `กล่องพัสดุ ${k} กล่อง หนักเฉลี่ยกล่องละ ${v} กิโลกรัม`, plus: (k) => `เอากล่องมาเพิ่มอีก ${k} กล่อง`, now: 'น้ำหนักเฉลี่ย', newOne: 'กล่องที่เพิ่มมาหนัก', newTwo: 'สองกล่องที่เพิ่มมาหนักเฉลี่ยกล่องละ', unit: 'กิโลกรัม', thing: 'น้ำหนัก', of: 'กล่อง', avg: [8, 30], one: [2, 45], near: 12, most: 14 },
    { had: (k, v) => `${A}สอบไปแล้ว ${k} วิชา ได้เฉลี่ยวิชาละ ${v} คะแนน`, plus: (k) => `สอบเพิ่มอีก ${k} วิชา`, now: 'คะแนนเฉลี่ย', newOne: 'วิชาที่สอบเพิ่มได้', newTwo: 'สองวิชาที่สอบเพิ่มได้เฉลี่ยวิชาละ', unit: 'คะแนน', thing: 'คะแนน', of: 'วิชา', avg: [50, 82], one: [40, 100], near: 18, most: 9 },
    { had: (k, v) => `แม่จดหน่วยไฟฟ้าที่บ้านใช้มาแล้ว ${k} เดือน เฉลี่ยเดือนละ ${v} หน่วย`, plus: (k) => `จดเพิ่มอีก ${k} เดือน`, now: 'ค่าเฉลี่ย', per: 'เดือนละ', newOne: 'เดือนที่จดเพิ่มใช้ไฟ', newTwo: 'สองเดือนที่จดเพิ่มใช้ไฟเฉลี่ยเดือนละ', unit: 'หน่วย', thing: 'จำนวนหน่วย', of: 'เดือน', avg: [110, 260], one: [70, 340], near: 70, most: 12 },
    { had: (k, v) => `นับผลทุเรียนในสวนไปแล้ว ${k} ต้น ได้เฉลี่ยต้นละ ${v} ลูก`, plus: (k) => `นับเพิ่มอีก ${k} ต้น`, now: 'ค่าเฉลี่ย', per: 'ต้นละ', newOne: 'ต้นที่นับเพิ่มมีผล', newTwo: 'สองต้นที่นับเพิ่มมีผลเฉลี่ยต้นละ', unit: 'ลูก', thing: 'จำนวนผล', of: 'ต้น', avg: [40, 90], one: [15, 130], near: 35, most: 14 },
  ];
};
const averageMember = quotedTemplate('math.average-member-3', 'math-ratio', [2, 3], (level) => (level === 2 ? (['one', 'one', 'mean'] as const) : (['one', 'two', 'two'] as const)), (r, level, kind): Problem => {
  const t = r.pick(clubs(r)), k = r.int(3, level === 2 ? 10 : 14), A = r.int(t.avg[0], t.avg[1]), shift = r.int(1, 5) * (r.chance(0.5) ? 1 : -1), B = A + shift, m = kind === 'two' ? 2 : 1, N = k + m;
  const before = k * A, after = N * B, joined = after - before, each = joined / m, show = inUnit(t.unit), word = `${shift > 0 ? 'เพิ่มเป็น' : 'ลดเหลือ'}${t.per ?? ' '}`.replace(/([ก-๙])$/, '$1 ');
  need(Number.isInteger(each) && each >= t.one[0] && each <= t.one[1] && Math.abs(each - A) <= t.near && k <= t.most);
  /** A choice far below or above what the story allows would be left out at a glance. */
  const fair = (...list: Parameters<typeof whole>): Slip[] => believable(whole(...list), Math.min(t.one[0], 0.7 * Math.min(A, each)), Math.max(t.one[1], 1.3 * each));
  const open = `${t.had(n(k), n(A))} เมื่อ${t.plus(n(m))}`, check = close((Array.from({ length: k }, () => A).reduce((x, y) => x + y, 0) + joined) / N, B), one = `${t.thing}รวมเดิม ${n(k)} × ${n(A)} = ${n(before)}`;
  if (kind === 'mean') return {
    pattern: 'math.average-member', value: B, show, check, stem: `${open} โดย${t.newOne} ${n(joined)} ${t.unit} ${t.now}จะเป็น${t.per ?? ''}กี่${t.unit}`,
    slips: fair(
      [(A + joined) / 2, () => `เอา ${n(A)} กับ ${n(joined)} มาหารสอง แต่ ${n(A)} เป็นค่าเฉลี่ยของ ${n(k)} ${t.of}`],
      [(before + joined) / k, () => `หารด้วย ${n(k)} แต่ตอนนี้มี ${n(N)} ${t.of}แล้ว`], [A, () => `คิดว่าค่าเฉลี่ยเท่าเดิม แต่ ${n(joined)} ไม่เท่ากับ ${n(A)}`],
      [A + 2 * shift, () => `จาก ${n(A)} ต้องเปลี่ยนไป ${n(Math.abs(joined - A))} ÷ ${n(N)} = ${n(Math.abs(shift))} แต่คิดซ้ำสองครั้ง`], [A - shift, () => `เปลี่ยนผิดทาง ${n(joined)} ${shift > 0 ? 'มาก' : 'น้อย'}กว่า ${n(A)} ค่าเฉลี่ยต้อง${shift > 0 ? 'เพิ่มขึ้น' : 'ลดลง'}`],
      [(before + joined) / (N + 1), () => `หารด้วย ${n(N + 1)} แต่ตอนนี้มี ${n(N)} ${t.of}`], [before / N, () => `หารใหม่แต่ลืมรวม ${n(joined)} เข้าไป`], [joined, () => `${n(joined)} คือ${t.thing}ที่เพิ่มเข้ามา ไม่ใช่ค่าเฉลี่ยของทั้ง ${n(N)} ${t.of}`],
      [(before + 2 * joined) / N, () => `บวก ${n(joined)} สองครั้ง ผลรวมจริงคือ ${n(before)} + ${n(joined)} = ${n(after)}`], [A + (shift * N) / k, () => `เอาส่วนที่ต่างจาก ${n(A)} ไปหาร ${n(k)} แต่ต้องเฉลี่ยให้ทั้ง ${n(N)} ${t.of}`],
    ),
    steps: [one, `รวมของใหม่ ${n(before)} + ${n(joined)} = ${n(after)}`, `หารด้วย ${n(N)}: ${n(after)} ÷ ${n(N)} = ${n(B)} ${t.unit}`], trap: `เอา ${n(A)} กับ ${n(joined)} มาหารสองไม่ได้ ต้องใช้ผลรวมของทั้ง ${n(N)} ${t.of}`,
  };
  const two = kind === 'two';
  return {
    pattern: 'math.average-member', value: each, show, check, stem: `${open} ${t.now}${word}${n(B)} ${t.unit} ${two ? t.newTwo : t.newOne}กี่${t.unit}`,
    slips: fair(
      [B, () => `${n(B)} คือค่าเฉลี่ยของทั้ง ${n(N)} ${t.of} ไม่ใช่ของ${t.of}ที่เพิ่มมา`],
      [A + shift * k, () => `เอาส่วนต่าง ${n(Math.abs(shift))} คูณแค่ ${n(k)} แล้วคิดจาก ${n(A)} ต้องใช้ผลรวมใหม่ ${n(after)}`],
      [two ? (k + 1) * B - before : each + shift, () => (two ? `คิดเหมือนเพิ่มมาแค่ 1 ${t.of} แต่เพิ่มมา 2 ${t.of}` : `นับเกินไป 1 ${t.of} เดิม ${n(k)} ตอนนี้ ${n(N)} ไม่ใช่ ${n(N + 1)}`)],
      [B + shift, () => `คิดเหมือนเดิมมีแค่ 1 ${t.of} แต่เดิมมี ${n(k)} ${t.of}`],
      [two ? joined : NaN, () => `${n(joined)} คือผลรวมของ 2 ${t.of}ที่เพิ่มมา ต้องหารสองก่อน`],
      [2 * A - each, () => `ไปผิดทาง ค่าเฉลี่ย${shift > 0 ? 'เพิ่มขึ้น' : 'ลดลง'} ของที่เพิ่มมาต้อง${shift > 0 ? 'มาก' : 'น้อย'}กว่า ${n(A)}`],
      [A, () => `คิดว่าที่เพิ่มมาเท่าค่าเฉลี่ยเดิม ถ้าเป็น ${n(A)} ค่าเฉลี่ยจะไม่เปลี่ยน`],
      [A - shift, () => `เอา ${n(Math.abs(shift))} ไป${shift > 0 ? 'ลบ' : 'บวก'}กับ ${n(A)} ทั้งผิดทางและลืมว่าเดิมมี ${n(k)} ${t.of}`],
      [N * Math.abs(shift), () => `เอาส่วนต่าง ${n(Math.abs(shift))} คูณ ${n(N)} แล้วหยุด ยังไม่ได้${shift > 0 ? 'บวกกับ' : 'ลบออกจาก'} ${n(A)}`],
      [each + A <= t.one[1] ? each + A : NaN, () => `ลบผลรวมเดิมแค่ ${n(k - 1)} ${t.of} แต่เดิมมี ${n(k)} ${t.of}`],
    ),
    steps: [one, `${t.thing}รวมใหม่ ${n(N)} × ${n(B)} = ${n(after)}`, `ที่เพิ่มมา${two ? 'รวม' : ''} ${n(after)} − ${n(before)} = ${n(joined)} ${t.unit}`, ...(two ? [`เฉลี่ย ${n(joined)} ÷ 2 = ${n(each)} ${t.unit}`] : [])], trap: `เปลี่ยนค่าเฉลี่ยเป็นผลรวมก่อนเสมอ อย่าเอา ${n(B)} กับ ${n(A)} มาลบกันตรง ๆ`,
  };
}, ['average-member']);

// ---------------------------------------------------------------- the joint average of groups of different size

const weighted = quotedTemplate('math.weighted-average-3', 'math-ratio', [3, 4], (level) => (level === 3 ? (['two'] as const) : (['two', 'three', 'above'] as const)), (r, _level, kind): Problem => {
  const t = r.pick(CROWDS), many = kind === 'three' ? 3 : 2, size = t.sizes === undefined ? some(r, t.size, many, t.falling ? 'down' : undefined) : [...r.pick(t.sizes.filter((x) => x.length === many))], avg = t.own === undefined ? some(r, t.avg, many, t.order) : t.own.slice(0, many).flatMap((range) => some(r, range, 1));
  const totals = size.map((k, i) => k * get(avg, i)), N = sum(size), total = sum(totals), M = total / N, plain = sum(avg) / many, show = inUnit(t.unit);
  need(new Set(size).size === many && new Set(avg).size === many && Number.isInteger(M) && M !== plain && (t.own !== undefined || Math.max(...avg) <= 2 * Math.min(...avg)) && N <= 100 && total <= 40000);
  const stem = `${t.open}${size.map((k, i) => t.say(get(t.group, i), n(k), n(get(avg, i)))).join(' ')}`, big = size.indexOf(Math.max(...size)), small = size.indexOf(Math.min(...size));
  const work = [size.map((k, i) => `${get(t.group, i)} ${n(k)} × ${n(get(avg, i))} = ${n(get(totals, i))}`).join(' '), `รวม ${totals.map(n).join(' + ')} = ${n(total)} หารด้วย ${size.map(n).join(' + ')} = ${n(N)} ${t.of}`, `${n(total)} ÷ ${n(N)} = ${n(M)} ${t.unit}`];
  const trap = `แต่ละกลุ่มมีจำนวนไม่เท่ากัน เอาค่าเฉลี่ย ${avg.map(n).join(' กับ ')} มาหาร ${n(many)} ตรง ๆ ไม่ได้`, check = close(sum(size.map((k, i) => k * (get(avg, i) - M))), 0);
  const halved = (): string => `เอา ${avg.map(n).join(' กับ ')} มาหาร ${n(many)} ตรง ๆ แต่${get(t.group, big)}มีมากกว่า`;
  const turned = (size.reduce((x, _, i) => x + get(size, i) * get(avg, many - 1 - i), 0)) / N;
  if (kind === 'above') {
    const i = r.int(0, 1), x = get(avg, i), g = get(t.group, i), up = M > x, value = Math.abs(M - x), other = get(avg, 1 - i); need(value >= 2);
    return {
      pattern: 'math.weighted-average', value, show, check, stem: `${stem} ${t.mean}${up ? 'สูง' : 'ต่ำ'}กว่าของ${g}กี่${t.unit}`,
      slips: whole(
        [Math.abs(plain - x), () => `${halved()} ค่าเฉลี่ยรวมจริงคือ ${n(M)}`], [Math.abs(M - other), () => `นี่คือส่วนต่างของ ${n(M)} กับ${get(t.group, 1 - i)} ${n(other)} โจทย์ถาม${g} ${n(x)}`], [Math.abs(x - other), () => `นี่คือส่วนต่างของสองกลุ่ม ต้องเทียบกับค่าเฉลี่ยรวม ${n(M)}`],
        [M, () => `${n(M)} คือค่าเฉลี่ยรวม ยังไม่ได้เทียบกับ ${n(x)}`], [Math.abs(turned - x), () => `สลับจำนวนของสองกลุ่ม ค่าเฉลี่ยรวมจริงคือ ${n(M)}`], 
        [Math.abs(M - plain), () => `เอา ${n(M)} ไปเทียบกับ ${n(plain)} ซึ่งเป็นค่ากลางของ ${n(x)} กับ ${n(other)} โจทย์ให้เทียบกับ ${n(x)}`], [Math.abs(total / Math.max(...size) - x), () => `หารผลรวม ${n(total)} ด้วย ${n(Math.max(...size))} ต้องหารด้วยทั้งหมด ${n(N)} ${t.of}`],
        [Math.abs(turned - other), () => `สลับจำนวนของสองกลุ่ม แล้วเทียบกับ${get(t.group, 1 - i)}ด้วย ค่าเฉลี่ยรวมจริงคือ ${n(M)}`],
      ),
      steps: [...work, `ต่างจาก${g} ${n(Math.max(M, x))} − ${n(Math.min(M, x))} = ${n(value)} ${t.unit}`], trap,
    };
  }
  const mixed = size.map((k, i) => [k, i] as const).filter(([, i]) => i !== small), part = mixed.reduce((x, [, i]) => x + get(totals, i), 0) / sum(mixed.map(([k]) => k));
  return {
    pattern: 'math.weighted-average', value: M, show, check, trap, steps: work, stem: `${stem} ${t.ask}กี่${t.unit}${t.per ?? ''}`,
    slips: whole(
      [plain, halved], [turned, () => `คูณจำนวนสลับกลุ่มกัน ${get(t.group, 0)}ต้องคูณ ${n(get(size, 0))} ไม่ใช่ ${n(get(size, many - 1))}`],
      [get(avg, big), () => `นี่คือของ${get(t.group, big)} ${n(get(size, big))} ${t.of}อย่างเดียว ต้องรวมทั้ง ${n(N)} ${t.of}`], [many === 3 ? part : get(avg, small), () => (many === 3 ? `ลืมรวม${get(t.group, small)}อีก ${n(get(size, small))} ${t.of}` : `นี่คือของ${get(t.group, small)} ${n(get(size, small))} ${t.of}อย่างเดียว ต้องรวมทั้ง ${n(N)} ${t.of}`)],
      [(M + plain) / 2, () => `ได้ ${n(M)} แล้วเอาไปเฉลี่ยกับ ${n(plain)} อีกครั้ง ทั้งที่ ${n(total)} ÷ ${n(N)} จบแล้ว`], [2 * M - plain, () => `จาก ${n(plain)} ต้องขยับไปทาง${get(t.group, big)}แค่ ${n(Math.abs(M - plain))} แต่ขยับสองเท่า`],
      [total / (N + many), () => `หารด้วย ${n(N + many)} เพราะนับจำนวนกลุ่มรวมเข้าไปด้วย ต้องหารด้วย ${n(N)}`], [Math.max(...avg), () => `นี่คือค่าที่สูงสุด ค่าเฉลี่ยรวมต้องต่ำกว่านี้`], [Math.min(...avg), () => `นี่คือค่าที่ต่ำสุด ค่าเฉลี่ยรวมต้องสูงกว่านี้`],
    ),
  };
}, ['weighted-average']);

// ---------------------------------------------------------------- water added, the substance stays

interface Brew { name: string; stuff: string; unit: string; grid: readonly [number, number, number]; /** Strongest it can believably be, and weakest after the water, in percent. */ most: number; least: number; /** Weakest it is believably sold, where that is strong. */ from?: number; /** The strongest that does for the use that is named. */ to: number; aim: string }
const BREWS: readonly Brew[] = [
  { name: 'น้ำยาฆ่าเชื้อ', stuff: 'ตัวยา', unit: 'ลิตร', grid: [1, 24, 5], most: 80, least: 4, to: 20, aim: 'ใช้เช็ดพื้น' },
  { name: 'น้ำเกลือ', stuff: 'เกลือ', unit: 'กรัม', grid: [2, 30, 20], most: 25, least: 4, to: 15, aim: 'ใช้ดองผัก' },
  { name: 'น้ำเชื่อม', stuff: 'น้ำตาล', unit: 'กรัม', grid: [2, 24, 50], most: 70, least: 10, to: 50, aim: 'ใช้ชงเครื่องดื่ม' },
  { name: 'แอลกอฮอล์', stuff: 'แอลกอฮอล์แท้', unit: 'มิลลิลิตร', grid: [2, 30, 30], most: 80, least: 20, to: 50, from: 60, aim: 'ใช้เช็ดกระจก' },
  { name: 'ปุ๋ยน้ำ', stuff: 'เนื้อปุ๋ย', unit: 'ลิตร', grid: [2, 30, 4], most: 50, least: 4, to: 30, aim: 'แบ่งใส่ขวดขาย' },
  { name: 'น้ำส้มสายชู', stuff: 'กรดน้ำส้ม', unit: 'มิลลิลิตร', grid: [2, 20, 50], most: 30, least: 4, to: 8, aim: 'ใช้ปรุงอาหาร' },
  { name: 'น้ำยาล้างรถ', stuff: 'เนื้อน้ำยา', unit: 'ลิตร', grid: [1, 24, 2], most: 60, least: 4, to: 30, aim: 'ใช้ล้างรถ' },
];
const mixture = quotedTemplate('math.mixture-3', 'math-ratio', [3, 4, 5], (level) => (level === 3 ? (['add', 'percent', 'percent'] as const) : level === 4 ? (['add', 'add', 'after'] as const) : (['more', 'more', 'add'] as const)), (r, level, kind): Problem => {
  const t = r.pick(BREWS), V = r.int(t.grid[0], t.grid[1]) * t.grid[2], f = r.pick([10, 12, 15, 20, 25, 30, 36, 40, 45, 50, 60, 70, 75, 80]), g = r.pick([4, 5, 6, 8, 10, 12, 15, 20, 24, 25, 30, 40, 50, 60]), S = (V * f) / 100, T = (S * 100) / g, w = T - V;
  need(g < f && f <= t.most && f >= (t.from ?? 0) && g >= t.least && g <= t.to && Number.isInteger(S) && Number.isInteger(w) && w >= 2 && T <= 12 * V && easy(V) && easy(T) && (level !== 3 || (f % 5 === 0 && g % 5 === 0)) && (level !== 5 || kind === 'more' || f % 10 !== 0 || g % 10 !== 0));
  const show = inUnit(t.unit), has = `${t.name}เข้มข้น ${n(f)}% อยู่ ${n(V)} ${t.unit}`, stuff = `${t.stuff}มี ${n(V)} × ${n(f)}/100 = ${n(S)} ${t.unit} เติมน้ำแล้วไม่เปลี่ยน`, check = close((S / (V + w)) * 100, g);
  const grown = `${n(S)} ${t.unit}ต้องเป็น ${n(g)}% ของทั้งหมด ทั้งหมดจึงเป็น ${n(S)} × 100/${n(g)} = ${n(T)} ${t.unit}`;
  if (kind === 'percent') need(V !== w && [f / 2, f - g, (f * w) / T, (S / (T + V)) * 100, f - w].filter((x) => Number.isInteger(x) && x > g / 12 && x < g).length >= 2);
  if (kind === 'percent') return {
    pattern: 'math.mixture', value: g, show: inPercent, check, stem: r.pick([`มี${has} เติมน้ำเปล่าลงไป ${n(w)} ${t.unit} จะเหลือความเข้มข้นกี่เปอร์เซ็นต์`, `มี${has} ถ้าเทน้ำเปล่าเพิ่มอีก ${n(w)} ${t.unit}เพื่อ${t.aim} จะได้ความเข้มข้นกี่เปอร์เซ็นต์`]),
    slips: whole(
      [(S / w) * 100, () => `เอา${t.stuff} ${n(S)} หารด้วยน้ำที่เติม ${n(w)} ต้องหารด้วยทั้งหมด ${n(T)}`], [f / 2, () => `คิดว่าเติมน้ำแล้วเหลือครึ่งหนึ่งเสมอ จะเหลือครึ่งเมื่อเติมเท่าของเดิม ${n(V)} ${t.unit}`],
      [f - g, () => `เอา ${n(f)}% ลบ ${n(g)}% นี่เป็นส่วนที่ลดลง ไม่ใช่ความเข้มข้นใหม่`], [100 - g, () => `นี่คือส่วนที่เป็นน้ำ ไม่ใช่${t.stuff}`], [(w / T) * 100, () => `นี่คือส่วนของน้ำที่เติมเทียบกับทั้งหมด โจทย์ถาม${t.stuff}`],
      [(f * w) / T, () => `เอา ${n(f)}% คูณส่วนของน้ำที่เติม ${n(w)}/${n(T)} ต้องคูณส่วนของ${t.name}เดิม ${n(V)}/${n(T)}`], [(V / T) * 100, () => `นี่คือส่วนของ${t.name}เดิมในทั้งหมด ยังไม่ได้คูณ ${n(f)}%`], [(S / (T + V)) * 100, () => `นับของเดิม ${n(V)} ${t.unit}ซ้ำ ทั้งหมดคือ ${n(T)}`], [(S / (T - S)) * 100, () => `เอา${t.stuff} ${n(S)} หารด้วยส่วนที่เป็นน้ำ ${n(T - S)} ต้องหารด้วยทั้งหมด ${n(T)}`],
      [f, () => `${n(f)}% คือก่อนเติมน้ำ เติมแล้วต้องจางลง`], [f - w, () => `เอา ${n(w)} ${t.unit}ไปลบจาก ${n(f)}% ตรง ๆ แต่คนละหน่วยกัน`],
    ).filter((x) => x.value < 100),
    steps: [stuff, `ทั้งหมดเป็น ${n(V)} + ${n(w)} = ${n(T)} ${t.unit}`, `ความเข้มข้น ${n(S)}/${n(T)} × 100 = ${n(g)}%`], trap: `ต้องหารด้วยปริมาณทั้งหมดหลังเติม ${n(T)} ${t.unit} ไม่ใช่ ${n(V)} หรือ ${n(w)}`,
  };
  const slips = whole(
    [kind === 'after' ? w : T, () => (kind === 'after' ? `${n(w)} ${t.unit}คือน้ำที่เติม โจทย์ถามปริมาณทั้งหมด` : `${n(T)} ${t.unit}คือปริมาณทั้งหมดหลังเติม ต้องหักของเดิม ${n(V)} ออก`)],
    [(V * (f - g)) / 100, () => `เอา ${n(f)} − ${n(g)} = ${n(f - g)}% ของ ${n(V)} แต่ปริมาณทั้งหมดเปลี่ยนไปแล้ว`],
    [(V * g) / f, () => `เทียบกลับด้าน เอา ${n(g)} หาร ${n(f)} แต่ยิ่งจาง ปริมาณต้องยิ่งมาก`],
    [T - S, () => `นี่คือน้ำทั้งหมดในส่วนผสม รวมน้ำที่มีอยู่เดิมด้วย`], [T + V, () => `เอาของเดิม ${n(V)} ไปบวก ${n(T)} แต่ ${n(T)} รวมของเดิมไว้แล้ว`], ...(kind === 'after' ? ([[T + w, () => `เอาน้ำที่เติม ${n(w)} ไปบวก ${n(T)} แต่ ${n(T)} รวมน้ำไว้แล้ว`], [T + S, () => `เอา${t.stuff} ${n(S)} ไปบวก ${n(T)} แต่ ${n(T)} รวม${t.stuff}ไว้แล้ว`]] as const) : []),
    [(V * (f - g)) / f, () => `เอาส่วนต่าง ${n(f - g)}% เทียบกับ ${n(f)}% ต้องเทียบกับ ${n(g)}%`], [V, () => (kind === 'after' ? `${n(V)} ${t.unit}คือของเดิมก่อนเติมน้ำ` : `เติมเท่าของเดิม ความเข้มข้นจะเหลือครึ่งเดียวคือ ${n(f / 2)}%`)], [w + S, () => `เอา${t.stuff} ${n(S)} ไปบวกกับน้ำที่เติม`], [S, () => `${n(S)} ${t.unit}คือ${t.stuff} ไม่ใช่${kind === 'after' ? 'ปริมาณทั้งหมด' : 'น้ำที่ต้องเติม'}`],
  );
  if (kind === 'after') return { pattern: 'math.mixture-total', value: T, show, check, stem: `มี${has} เติมน้ำเปล่าจนเหลือความเข้มข้น ${n(g)}% เพื่อ${t.aim} จะได้${t.name}ที่ผสมแล้วทั้งหมดกี่${t.unit}`, slips, steps: [stuff, grown, `ตรวจ: ${n(S)}/${n(T)} × 100 = ${n(g)}%`], trap: `ตัวที่ไม่เปลี่ยนคือ${t.stuff} ${n(S)} ${t.unit} ไม่ใช่ปริมาณทั้งหมด` };
  if (kind === 'add') return {
    pattern: 'math.mixture-add', value: w, show, check, stem: r.pick([`มี${has} ต้องเติมน้ำเปล่ากี่${t.unit}จึงจะเหลือความเข้มข้น ${n(g)}%`, `มี${has} อยากให้จางลงเหลือ ${n(g)}% เพื่อ${t.aim} ต้องเทน้ำเปล่าเพิ่มกี่${t.unit}`]), slips,
    steps: [stuff, grown, `เติมน้ำ ${n(T)} − ${n(V)} = ${n(w)} ${t.unit}`], trap: `โจทย์ถามน้ำที่เติม ไม่ใช่ปริมาณทั้งหมด ${n(T)} ${t.unit}`,
  };
  const poured = r.int(1, 6) * Math.max(1, Math.round(w / 10)), value = w - poured; need(poured < w && value >= 2 && value !== poured);
  return {
    pattern: 'math.mixture-more', value, show, check, stem: `มี${has} เติมน้ำเปล่าไปแล้ว ${n(poured)} ${t.unit} แต่ยังข้นเกินไป ต้องเติมอีกกี่${t.unit}จึงจะเหลือความเข้มข้น ${n(g)}%`,
    slips: whole(
      [w, () => `${n(w)} ${t.unit}คือน้ำที่ต้องเติมทั้งหมด แต่เติมไปแล้ว ${n(poured)}`], [T - poured, () => `เอา ${n(poured)} ไปหักจากปริมาณทั้งหมด ${n(T)} ลืมหักของเดิม ${n(V)}`], [w + poured, () => `เอาน้ำที่เติมไปแล้ว ${n(poured)} มาบวก ต้องหักออก`],
      [(V * (f - g)) / 100, () => `เอา ${n(f)} − ${n(g)} = ${n(f - g)}% ของ ${n(V)} แต่ปริมาณทั้งหมดเปลี่ยนไปแล้ว`], [((V + poured) * f) / g - V - poured, () => `คิดว่าหลังเติมรอบแรกยังเข้มข้น ${n(f)}% แต่จางลงแล้ว`],
      [poured, () => `${n(poured)} ${t.unit}คือน้ำที่เติมไปแล้ว`], [(V * g) / f, () => `เทียบกลับด้าน เอา ${n(g)} หาร ${n(f)} แต่ยิ่งจาง ปริมาณต้องยิ่งมาก`], [S, () => `${n(S)} ${t.unit}คือ${t.stuff} ไม่ใช่น้ำที่ต้องเติม`], [value - S, () => `หัก${t.stuff} ${n(S)} ออกอีก ทั้งที่ไม่ต้องหัก`],
    ),
    steps: [stuff, grown, `ต้องเติมน้ำทั้งหมด ${n(T)} − ${n(V)} = ${n(w)} ${t.unit}`, `เติมไปแล้ว ${n(poured)} ต้องเติมอีก ${n(w)} − ${n(poured)} = ${n(value)} ${t.unit}`], trap: `ต้องหักทั้งของเดิม ${n(V)} และน้ำที่เติมไปแล้ว ${n(poured)} ${t.unit}`,
  };
}, ['mixture', 'mixture-add', 'mixture-total', 'mixture-more']);
export const classicRatio3: Template[] = [averageMember, weighted, mixture];
