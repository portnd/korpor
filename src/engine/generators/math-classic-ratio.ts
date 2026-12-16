import type { Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { balancedTemplate, close, gcd, get, inPercent, inUnit, n, NAMES, need, weight, whole, type Problem } from './problem.ts';

const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);

// ---------------------------------------------------------------- sharing by a ratio

interface Pool { whole: (v: string, size: number) => string; parts: readonly [string, string, string]; how: string; unit: string; /** "ต้องใช้ปูน", with the name of a part put in. */ ask: (x: string) => string; grid: readonly [number, number, number]; /** Ratios are only believable from small to large. */ rising?: true; /** The greatest believable total. */ most?: number }
const pools = (r: Rng): Pool[] => {
  const [a = '', b = '', c = ''] = r.shuffle(NAMES);
  return [
    { whole: (v) => `แบ่งเงิน ${v} บาทให้`, parts: [a, b, c], how: 'ตามอัตราส่วน', unit: 'บาท', ask: (x) => `${x}ได้เงิน`, grid: [3, 40, 100] },
    { whole: (v, size) => `ช่างเตรียมส่วนผสมแห้งของ${size === 2 ? 'ปูนก่อ' : 'คอนกรีต'} ${v} กิโลกรัม จาก`, parts: ['ปูน', 'ทราย', 'หิน'], how: 'ในอัตราส่วน', unit: 'กิโลกรัม', ask: (x) => `ต้องใช้${x}`, grid: [4, 40, 5], rising: true },
    { whole: (v) => `สำนักงานมีเจ้าหน้าที่ ${v} คน เป็น`, parts: ['ข้าราชการ', 'พนักงานราชการ', 'ลูกจ้าง'], how: 'ในอัตราส่วน', unit: 'คน', ask: (x) => `มี${x}`, grid: [3, 30, 1] },
    { whole: (v) => `ที่ดิน ${v} ตารางวา แบ่งเป็น`, parts: ['ที่ปลูกบ้าน', 'สวนผลไม้', 'บ่อน้ำ'], how: 'ในอัตราส่วน', unit: 'ตารางวา', ask: (x) => `เป็น${x}`, grid: [4, 30, 5] },
    { whole: (v) => `กรมแบ่งงบ ${v} ล้านบาทให้`, parts: ['งานอบรม', 'งานวิจัย', 'งานเผยแพร่'], how: 'ตามอัตราส่วน', unit: 'ล้านบาท', ask: (x) => `${x}ได้งบ`, grid: [3, 40, 1] },
    { whole: (v) => `แจกข้าวสาร ${v} กระสอบให้`, parts: ['บ้านเหนือ', 'บ้านใต้', 'บ้านกลาง'], how: 'ตามอัตราส่วน', unit: 'กระสอบ', ask: (x) => `${x}ได้ข้าวสาร`, grid: [5, 40, 2] },
    { whole: (v) => `สวนแห่งหนึ่งปลูกไม้ผล ${v} ต้น เป็น`, parts: ['มะม่วง', 'ทุเรียน', 'มังคุด'], how: 'ในอัตราส่วน', unit: 'ต้น', ask: (x) => `มีต้น${x}`, grid: [4, 40, 1] },
    { whole: (v) => `${a}มีเวลาอ่านหนังสือวันละ ${v} นาที แบ่งให้`, parts: ['วิชาภาษาไทย', 'วิชาภาษาอังกฤษ', 'วิชาคณิตศาสตร์'], how: 'ตามอัตราส่วน', unit: 'นาที', ask: (x) => `${x}ได้เวลา`, grid: [2, 12, 5], most: 300 },
  ];
};
const shareRatio = balancedTemplate('math.share-ratio-2', 'math-ratio', [1, 2], (level) => (level === 1 ? (['one', 'one', 'gap'] as const) : (['one', 'one', 'pair', 'gap'] as const)), (r, level, kind): Problem => {
  const t = r.pick(pools(r)), size = level === 1 ? 2 : 3, u = r.int(t.grid[0], t.grid[1]) * t.grid[2], drawn = Array.from({ length: size }, () => r.int(1, 9)), ratio = t.rising ? [...drawn].sort((x, y) => x - y) : drawn, s = sum(ratio), T = u * s;
  need(new Set(ratio).size === size && ratio.reduce(gcd) === 1 && s <= 18 && u !== s && T <= (t.most ?? 6000) && (!t.rising || get(ratio, 1) >= 1.5 * get(ratio, 0)));
  const order = r.shuffle(ratio.map((_, i) => i)), [i = 0, j = 0] = order, a = get(ratio, i), b = get(ratio, j), third = size === 3 ? get(ratio, get(order, 2)) : 0;
  const X = get(t.parts, i), Y = get(t.parts, j), stem = `${t.whole(n(T), size)}${size === 2 ? `${t.parts[0]}กับ${t.parts[1]}` : `${t.parts[0]} ${t.parts[1]} และ${t.parts[2]}`} ${t.how} ${ratio.map(n).join(' : ')}`, show = inUnit(t.unit);
  const first = `รวม ${ratio.map(n).join(' + ')} = ${n(s)} ส่วน ส่วนละ ${n(T)} ÷ ${n(s)} = ${n(u)} ${t.unit}`, check = close(sum(ratio.map((x) => x * u)), T);
  const perHead = (k: number): readonly [number, () => string] => [(T / size) * k, () => `แบ่งเท่ากัน ${n(size)} ส่วน แต่อัตราส่วนไม่เท่ากัน ต้องแบ่งเป็น ${n(s)} ส่วน`];
  if (kind === 'one') return {
    pattern: 'math.share-ratio', value: a * u, show, check, stem: `${stem} ${t.ask(X)}กี่${t.unit}`,
    slips: whole(
      [b * u, () => `นี่คือส่วนของ${Y} ซึ่งมี ${n(b)} ส่วน แต่${X}มี ${n(a)} ส่วน`],
      [a === 1 ? NaN : T / a, () => `เอา ${n(T)} หาร ${n(a)} แต่ต้องหารด้วยส่วนรวม ${n(s)} ก่อน`],
      [u, () => `นี่คือ 1 ส่วน แต่${X}มี ${n(a)} ส่วน`],
      [T - a * u, () => `นี่คือส่วนที่เหลือหลังหัก${X}ออก`],
      [third * u || NaN, () => `นี่คือของอีกส่วนที่มี ${n(third)} ส่วน ไม่ใช่${X}`],
      perHead(1),
      [third === 0 ? NaN : (T * a) / (a + b), () => `รวมแค่ ${n(a)} กับ ${n(b)} ลืมอีก ${n(third)} ส่วน`],
      [(a + 1) * u, () => `นับเกินไป 1 ส่วน ${X}มี ${n(a)} ส่วน`],
      [(a - 1) * u, () => `นับขาดไป 1 ส่วน ${X}มี ${n(a)} ส่วน`],
    ),
    steps: [first, `${X}มี ${n(a)} ส่วน: ${n(a)} × ${n(u)} = ${n(a * u)} ${t.unit}`], trap: `ต้องหารด้วยผลรวมของอัตราส่วนคือ ${n(s)} ไม่ใช่หารด้วย ${n(a)}`,
  };
  if (kind === 'pair') return {
    pattern: 'math.share-ratio', value: (a + b) * u, show, check, stem: `${stem} ${t.ask(`${X}กับ${Y}รวมกัน`)}กี่${t.unit}`,
    slips: whole(
      [third * u, () => `นี่คือส่วนที่เหลือ ไม่ใช่ของ${X}กับ${Y}`],
      [a * u, () => `นี่คือของ${X}อย่างเดียว ต้องรวม${Y}อีก ${n(b)} ส่วน`], [b * u, () => `นี่คือของ${Y}อย่างเดียว ต้องรวม${X}อีก ${n(a)} ส่วน`],
      [(T * 2) / 3, () => `คิดว่าทั้งสามส่วนเท่ากัน แล้วเอามา 2 ใน 3`], [T / 2, () => `แบ่งครึ่ง ${n(T)} แต่สองส่วนนี้รวมเป็น ${n(a + b)} จาก ${n(s)} ส่วน`],
      [(a + b + 1) * u, () => `นับเกินไป 1 ส่วน รวมแล้วมี ${n(a + b)} ส่วน`], [(a + third) * u, () => `รวม${X}กับอีกส่วนหนึ่งผิดตัว ต้องรวมกับ${Y}`], [(b + third) * u, () => `รวม${Y}กับอีกส่วนหนึ่งผิดตัว ต้องรวมกับ${X}`],
    ),
    steps: [first, `${X}กับ${Y}รวม ${n(a)} + ${n(b)} = ${n(a + b)} ส่วน`, `${n(a + b)} × ${n(u)} = ${n((a + b) * u)} ${t.unit}`], trap: `ต้องหา 1 ส่วนก่อน แล้วคูณ ${n(a + b)} ส่วนที่โจทย์ถาม`,
  };
  need(a >= b + 2);
  return {
    pattern: 'math.share-ratio', value: (a - b) * u, show, check, stem: `${stem} ${t.ask(X)}มากกว่า${Y}กี่${t.unit}`,
    slips: whole(
      [b * u, () => `นี่คือส่วนของ${Y} โจทย์ถามว่า${X}มากกว่าเท่าไร`], [a * u, () => `นี่คือส่วนของ${X} ยังไม่ได้ลบส่วนของ${Y}`],
      [a - b === 1 ? NaN : u, () => `นี่คือ 1 ส่วน แต่ต่างกัน ${n(a - b)} ส่วน`], [a - b === 1 ? NaN : T / (a - b), () => `เอา ${n(T)} หาร ${n(a - b)} แต่ต้องหารด้วยส่วนรวม ${n(s)} ก่อน`],
      [(a + b) * u, () => `เอาส่วนของ${X}กับ${Y}มาบวกกัน โจทย์ถามว่าต่างกันเท่าไร`], [(a - b + 1) * u, () => `นับเกินไป 1 ส่วน ${n(a)} − ${n(b)} = ${n(a - b)} ส่วน`], [(a - b) * u / 2, () => `แบ่งครึ่งส่วนต่าง ${n((a - b) * u)} อีกที ทั้งที่ได้คำตอบแล้ว`], perHead(1),
    ),
    steps: [first, `${X}มากกว่า${Y} ${n(a)} − ${n(b)} = ${n(a - b)} ส่วน`, `${n(a - b)} × ${n(u)} = ${n((a - b) * u)} ${t.unit}`], trap: `ต่างกัน ${n(a - b)} ส่วน ต้องคูณด้วยค่าของ 1 ส่วนคือ ${n(u)}`,
  };
}, ['share-ratio']);

// ---------------------------------------------------------------- the average moves when somebody joins

interface Club { had: (k: string, avg: string) => string; plus: (k: string) => string; now: string; /** "ต้นละ", before the new average. */ per?: string; newOne: string; newTwo: string; unit: string; thing: string; /** What is counted: people, days, boxes. */ of: string; avg: readonly [number, number]; one: readonly [number, number] }
const clubs = (r: Rng): Club[] => {
  const A = r.pick(NAMES);
  return [
    { had: (k, v) => `ผู้เข้าอบรม ${k} คน ได้คะแนนเฉลี่ย ${v} คะแนน`, plus: (k) => `มีคนมาเพิ่มอีก ${k} คน`, now: 'คะแนนเฉลี่ย', newOne: 'คนที่มาเพิ่มได้', newTwo: 'สองคนที่มาเพิ่มได้เฉลี่ยคนละ', unit: 'คะแนน', thing: 'คะแนน', of: 'คน', avg: [45, 78], one: [20, 100] },
    { had: (k, v) => `แผนกหนึ่งมีพนักงาน ${k} คน อายุเฉลี่ย ${v} ปี`, plus: (k) => `รับพนักงานใหม่อีก ${k} คน`, now: 'อายุเฉลี่ย', newOne: 'พนักงานใหม่อายุ', newTwo: 'พนักงานใหม่สองคนอายุเฉลี่ยคนละ', unit: 'ปี', thing: 'อายุ', of: 'คน', avg: [28, 45], one: [20, 59] },
    { had: (k, v) => `ร้านก๋วยเตี๋ยวเปิดมาแล้ว ${k} วัน ขายได้เฉลี่ยวันละ ${v} ชาม`, plus: (k) => `ขายอีก ${k} วัน`, now: 'ค่าเฉลี่ย', per: 'วันละ', newOne: 'วันที่ขายเพิ่มขายได้', newTwo: 'สองวันที่ขายเพิ่มขายได้เฉลี่ยวันละ', unit: 'ชาม', thing: 'จำนวนชาม', of: 'วัน', avg: [60, 150], one: [25, 240] },
    { had: (k, v) => `กล่องพัสดุ ${k} กล่อง หนักเฉลี่ยกล่องละ ${v} กิโลกรัม`, plus: (k) => `เอากล่องมาเพิ่มอีก ${k} กล่อง`, now: 'น้ำหนักเฉลี่ย', newOne: 'กล่องที่เพิ่มมาหนัก', newTwo: 'สองกล่องที่เพิ่มมาหนักเฉลี่ยกล่องละ', unit: 'กิโลกรัม', thing: 'น้ำหนัก', of: 'กล่อง', avg: [8, 30], one: [2, 60] },
    { had: (k, v) => `${A}สอบไปแล้ว ${k} วิชา ได้เฉลี่ยวิชาละ ${v} คะแนน`, plus: (k) => `สอบเพิ่มอีก ${k} วิชา`, now: 'คะแนนเฉลี่ย', newOne: 'วิชาที่สอบเพิ่มได้', newTwo: 'สองวิชาที่สอบเพิ่มได้เฉลี่ยวิชาละ', unit: 'คะแนน', thing: 'คะแนน', of: 'วิชา', avg: [50, 82], one: [30, 100] },
    { had: (k, v) => `แม่จดหน่วยไฟฟ้าที่บ้านใช้มาแล้ว ${k} เดือน เฉลี่ยเดือนละ ${v} หน่วย`, plus: (k) => `จดเพิ่มอีก ${k} เดือน`, now: 'ค่าเฉลี่ย', per: 'เดือนละ', newOne: 'เดือนที่จดเพิ่มใช้ไฟ', newTwo: 'สองเดือนที่จดเพิ่มใช้ไฟเฉลี่ยเดือนละ', unit: 'หน่วย', thing: 'จำนวนหน่วย', of: 'เดือน', avg: [110, 260], one: [60, 400] },
    { had: (k, v) => `นับผลทุเรียนในสวนไปแล้ว ${k} ต้น ได้เฉลี่ยต้นละ ${v} ลูก`, plus: (k) => `นับเพิ่มอีก ${k} ต้น`, now: 'ค่าเฉลี่ย', per: 'ต้นละ', newOne: 'ต้นที่นับเพิ่มมีผล', newTwo: 'สองต้นที่นับเพิ่มมีผลเฉลี่ยต้นละ', unit: 'ลูก', thing: 'จำนวนผล', of: 'ต้น', avg: [40, 90], one: [10, 160] },
  ];
};
const averageMember = balancedTemplate('math.average-member-2', 'math-ratio', [2, 3], (level) => (level === 2 ? (['one', 'one', 'mean'] as const) : (['one', 'two', 'two'] as const)), (r, level, kind): Problem => {
  const t = r.pick(clubs(r)), k = r.int(3, level === 2 ? 10 : 14), A = r.int(t.avg[0], t.avg[1]), shift = r.int(1, 5) * (r.chance(0.5) ? 1 : -1), B = A + shift, m = kind === 'two' ? 2 : 1, N = k + m;
  const before = k * A, after = N * B, joined = after - before, each = joined / m, show = inUnit(t.unit), word = `${shift > 0 ? 'เพิ่มเป็น' : 'ลดเหลือ'}${t.per ?? ' '}`.replace(/([ก-๙])$/, '$1 ');
  need(Number.isInteger(each) && each >= t.one[0] && each <= t.one[1]);
  const open = `${t.had(n(k), n(A))} เมื่อ${t.plus(n(m))}`, check = close((Array.from({ length: k }, () => A).reduce((x, y) => x + y, 0) + joined) / N, B), one = `${t.thing}รวมเดิม ${n(k)} × ${n(A)} = ${n(before)}`;
  if (kind === 'mean') return {
    pattern: 'math.average-member', value: B, show, check, stem: `${open} โดย${t.newOne} ${n(joined)} ${t.unit} ${t.now}จะเป็น${t.per ?? ''}กี่${t.unit}`,
    slips: whole(
      [(A + joined) / 2, () => `เอา ${n(A)} กับ ${n(joined)} มาหารสอง แต่ ${n(A)} เป็นค่าเฉลี่ยของ ${n(k)} ${t.of}`],
      [(before + joined) / k, () => `หารด้วย ${n(k)} แต่ตอนนี้มี ${n(N)} ${t.of}แล้ว`], [A, () => `คิดว่าค่าเฉลี่ยเท่าเดิม แต่ ${n(joined)} ไม่เท่ากับ ${n(A)}`],
      [A + 2 * shift, () => `${n(A + 2 * shift)} × ${n(N)} = ${n((A + 2 * shift) * N)} แต่ผลรวมจริงคือ ${n(after)}`], [A - shift, () => `เปลี่ยนผิดทาง ${n(joined)} ${shift > 0 ? 'มาก' : 'น้อย'}กว่า ${n(A)} ค่าเฉลี่ยต้อง${shift > 0 ? 'เพิ่มขึ้น' : 'ลดลง'}`],
      [(before + joined) / (N + 1), () => `หารด้วย ${n(N + 1)} แต่ตอนนี้มี ${n(N)} ${t.of}`], [before / N, () => `หารใหม่แต่ลืมรวม ${n(joined)} เข้าไป`], [joined, () => `${n(joined)} คือ${t.thing}ที่เพิ่มเข้ามา ไม่ใช่ค่าเฉลี่ยของทั้ง ${n(N)} ${t.of}`],
      [B + 3 * shift, () => `${n(B + 3 * shift)} × ${n(N)} = ${n((B + 3 * shift) * N)} แต่ผลรวมจริงคือ ${n(after)}`],
    ),
    steps: [one, `รวมของใหม่ ${n(before)} + ${n(joined)} = ${n(after)}`, `หารด้วย ${n(N)}: ${n(after)} ÷ ${n(N)} = ${n(B)} ${t.unit}`], trap: `เอา ${n(A)} กับ ${n(joined)} มาหารสองไม่ได้ ต้องใช้ผลรวมของทั้ง ${n(N)} ${t.of}`,
  };
  const two = kind === 'two';
  return {
    pattern: 'math.average-member', value: each, show, check, stem: `${open} ${t.now}${word}${n(B)} ${t.unit} ${two ? t.newTwo : t.newOne}กี่${t.unit}`,
    slips: whole(
      [B, () => `${n(B)} คือค่าเฉลี่ยของทั้ง ${n(N)} ${t.of} ไม่ใช่ของ${t.of}ที่เพิ่มมา`],
      [A + shift * k, () => `เอาส่วนต่าง ${n(Math.abs(shift))} คูณแค่ ${n(k)} แล้วคิดจาก ${n(A)} ต้องใช้ผลรวมใหม่ ${n(after)}`],
      [two ? (k + 1) * B - before : each + shift, () => (two ? `คิดเหมือนเพิ่มมาแค่ 1 ${t.of} แต่เพิ่มมา 2 ${t.of}` : `นับเกินไป 1 ${t.of} เดิม ${n(k)} ตอนนี้ ${n(N)} ไม่ใช่ ${n(N + 1)}`)],
      [B + shift, () => `คิดเหมือนเดิมมีแค่ 1 ${t.of} แต่เดิมมี ${n(k)} ${t.of}`],
      [two ? joined : NaN, () => `${n(joined)} คือผลรวมของ 2 ${t.of}ที่เพิ่มมา ต้องหารสองก่อน`],
      [2 * A - each, () => `ไปผิดทาง ค่าเฉลี่ย${shift > 0 ? 'เพิ่มขึ้น' : 'ลดลง'} ของที่เพิ่มมาต้อง${shift > 0 ? 'มาก' : 'น้อย'}กว่า ${n(A)}`],
      [A, () => `คิดว่าที่เพิ่มมาเท่าค่าเฉลี่ยเดิม ถ้าเป็นแบบนั้นค่าเฉลี่ยจะไม่เปลี่ยน`],
      [A - shift, () => `เอา ${n(Math.abs(shift))} ไป${shift > 0 ? 'ลบ' : 'บวก'}กับ ${n(A)} ทั้งผิดทางและลืมว่าเดิมมี ${n(k)} ${t.of}`],
      [N * Math.abs(shift), () => `เอาส่วนต่าง ${n(Math.abs(shift))} คูณ ${n(N)} แล้วหยุด ยังไม่ได้${shift > 0 ? 'บวกกับ' : 'ลบออกจาก'} ${n(A)}`],
      [each + A <= t.one[1] ? each + A : NaN, () => `ลบผลรวมเดิมแค่ ${n(k - 1)} ${t.of} แต่เดิมมี ${n(k)} ${t.of}`],
    ),
    steps: [one, `${t.thing}รวมใหม่ ${n(N)} × ${n(B)} = ${n(after)}`, `ที่เพิ่มมา${two ? 'รวม' : ''} ${n(after)} − ${n(before)} = ${n(joined)} ${t.unit}`, ...(two ? [`เฉลี่ย ${n(joined)} ÷ 2 = ${n(each)} ${t.unit}`] : [])], trap: `เปลี่ยนค่าเฉลี่ยเป็นผลรวมก่อนเสมอ อย่าเอา ${n(B)} กับ ${n(A)} มาลบกันตรง ๆ`,
  };
}, ['average-member']);

// ---------------------------------------------------------------- the joint average of groups of different size

interface Crowd { group: readonly [string, string, string]; say: (g: string, k: string, v: string) => string; open: string; ask: string; mean: string; unit: string; of: string; size: readonly [number, number, number]; avg: readonly [number, number, number]; /** The first group is the biggest, as it is in life. */ falling?: true; /** The averages only make sense from high to low, or from low to high. */ order?: 'down' | 'up'; /** A range of averages for each group, where one range for all would not be believable. */ own?: readonly (readonly [number, number, number])[]; /** The only believable sets of sizes, such as the days of one month. */ sizes?: readonly (readonly number[])[]; /** Said after the unit in the question. */ per?: string }
/** Days open in one month or two: working days, Saturdays and Sundays, and public holidays where there are three groups. */
const MONTHS = [[20, 8], [21, 9], [22, 8], [20, 10], [21, 10], [22, 9], [23, 8], [40, 20], [42, 18], [43, 18], [44, 17], [44, 18], [18, 8, 2], [18, 9, 3], [19, 8, 3], [18, 8, 4], [18, 10, 2], [19, 9, 3], [20, 8, 3], [18, 9, 4], [19, 8, 4], [17, 9, 4], [38, 18, 4], [40, 16, 4]];
export const CROWDS: readonly Crowd[] = [
  { open: 'ค่ายติวสอบมี', group: ['กลุ่มเช้า', 'กลุ่มบ่าย', 'กลุ่มค่ำ'], say: (g, k, v) => `${g} ${k} คน ได้คะแนนเฉลี่ย ${v} คะแนน`, ask: 'คะแนนเฉลี่ยของทั้งค่ายเท่ากับ', mean: 'คะแนนเฉลี่ยของทั้งค่าย', unit: 'คะแนน', of: 'คน', size: [1, 8, 5], avg: [45, 85, 1] },
  { open: 'แม่ค้ารับส้มมาขาย', group: ['รอบแรก', 'รอบที่สอง', 'รอบที่สาม'], say: (g, k, v) => `${g} ${k} กิโลกรัม กิโลกรัมละ ${v} บาท`, ask: 'ส้มทั้งหมดมีต้นทุนเฉลี่ยกิโลกรัมละ', mean: 'ต้นทุนเฉลี่ยต่อกิโลกรัมของส้มทั้งหมด', unit: 'บาท', of: 'กิโลกรัม', size: [1, 10, 5], avg: [25, 50, 1] },
  { open: 'โรงงานจ้าง', group: ['คนงานประจำ', 'คนงานชั่วคราว', 'คนงานฝึกหัด'], say: (g, k, v) => `${g} ${k} คน ค่าแรงคนละ ${v} บาทต่อวัน`, ask: 'คนงานทั้งหมดได้ค่าแรงเฉลี่ยคนละ', mean: 'ค่าแรงเฉลี่ยต่อคนของคนงานทั้งหมด', per: 'ต่อวัน', order: 'down', unit: 'บาท', of: 'คน', size: [2, 20, 2], avg: [35, 70, 10] },
  { open: 'ร้านข้าวแกงเปิดขาย', group: ['วันธรรมดา', 'วันเสาร์อาทิตย์', 'วันหยุดราชการ'], say: (g, k, v) => `${g} ${k} วัน ขายได้เฉลี่ยวันละ ${v} จาน`, ask: 'รวมทุกวันแล้วขายได้เฉลี่ยวันละ', mean: 'เมื่อรวมทุกวัน ยอดขายเฉลี่ยต่อวัน', unit: 'จาน', of: 'วัน', size: [1, 1, 1], sizes: MONTHS, avg: [12, 50, 5] },
  { open: 'ค่ายอาสามี', group: ['นักศึกษา', 'อาจารย์', 'ชาวบ้าน'], say: (g, k, v) => `${g} ${k} คน อายุเฉลี่ย ${v} ปี`, ask: 'อายุเฉลี่ยของทุกคนในค่ายเท่ากับ', mean: 'อายุเฉลี่ยของทุกคนในค่าย', falling: true, unit: 'ปี', of: 'คน', size: [2, 40, 1], avg: [19, 60, 1], own: [[19, 23, 1], [30, 55, 1], [40, 65, 1]] },
  { open: 'รถขนของบรรทุก', group: ['กล่องใหญ่', 'กล่องกลาง', 'กล่องเล็ก'], say: (g, k, v) => `${g} ${k} กล่อง หนักกล่องละ ${v} กิโลกรัม`, ask: 'กล่องทั้งหมดหนักเฉลี่ยกล่องละ', mean: 'น้ำหนักเฉลี่ยของกล่องทั้งหมด', order: 'down', unit: 'กิโลกรัม', of: 'กล่อง', size: [2, 30, 1], avg: [4, 40, 1] },
];
export const some = (r: Rng, [from, to, step]: readonly [number, number, number], count: number, order?: 'down' | 'up'): number[] => {
  const list = Array.from({ length: count }, () => r.int(from, to) * step);
  return order === undefined ? list : list.sort((a, b) => (order === 'up' ? a - b : b - a));
};
const weighted = balancedTemplate('math.weighted-average-2', 'math-ratio', [3, 4], (level) => (level === 3 ? (['two'] as const) : (['two', 'three', 'above'] as const)), (r, _level, kind): Problem => {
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
        [Math.abs(plain - x), () => `${halved()} ค่าเฉลี่ยรวมจริงคือ ${n(M)}`], [Math.abs(M - other), () => `นี่คือส่วนต่างจาก${get(t.group, 1 - i)} โจทย์ถาม${g}`], [Math.abs(x - other), () => `นี่คือส่วนต่างของสองกลุ่ม ต้องเทียบกับค่าเฉลี่ยรวม ${n(M)}`],
        [M, () => `${n(M)} คือค่าเฉลี่ยรวม ยังไม่ได้เทียบกับ ${n(x)}`], [Math.abs(turned - x), () => `สลับจำนวนของสองกลุ่ม ค่าเฉลี่ยรวมจริงคือ ${n(M)}`], [2 * value, () => `นับส่วนต่าง ${n(value)} สองครั้ง`],
        [value + 1, () => `${n(x)} ห่างจาก ${n(M)} อยู่ ${n(value)} ไม่ใช่ ${n(value + 1)}`], [value - 1, () => `${n(x)} ห่างจาก ${n(M)} อยู่ ${n(value)} ไม่ใช่ ${n(value - 1)}`],
      ),
      steps: [...work, `ต่างจาก${g} ${n(Math.max(M, x))} − ${n(Math.min(M, x))} = ${n(value)} ${t.unit}`], trap,
    };
  }
  const mixed = size.map((k, i) => [k, i] as const).filter(([, i]) => i !== small), part = mixed.reduce((x, [, i]) => x + get(totals, i), 0) / sum(mixed.map(([k]) => k));
  return {
    pattern: 'math.weighted-average', value: M, show, check, trap, steps: work, stem: `${stem} ${t.ask}กี่${t.unit}${t.per ?? ''}`,
    slips: whole(
      [plain, halved], [turned, () => `คูณจำนวนสลับกลุ่มกัน ${get(t.group, 0)}ต้องคูณ ${n(get(size, 0))} ไม่ใช่ ${n(get(size, many - 1))}`],
      [get(avg, big), () => `นี่คือของ${get(t.group, big)}อย่างเดียว ต้องรวมทุกกลุ่ม`], [many === 3 ? part : get(avg, small), () => (many === 3 ? `ลืมรวม${get(t.group, small)}อีก ${n(get(size, small))} ${t.of}` : `นี่คือของ${get(t.group, small)}อย่างเดียว ต้องรวมทุกกลุ่ม`)],
      [(M + plain) / 2, () => `ใกล้แล้ว แต่ ${n((M + plain) / 2)} × ${n(N)} = ${n(((M + plain) / 2) * N)} ไม่เท่ากับผลรวม ${n(total)}`], [2 * M - plain, () => `เอนไปทาง${get(t.group, big)}มากเกินไป ${n(2 * M - plain)} × ${n(N)} = ${n((2 * M - plain) * N)} ไม่เท่ากับผลรวม ${n(total)}`],
      [total / (N + many), () => `หารด้วย ${n(N + many)} เพราะนับจำนวนกลุ่มรวมเข้าไปด้วย ต้องหารด้วย ${n(N)}`], [Math.max(...avg), () => `นี่คือค่าที่สูงสุด ค่าเฉลี่ยรวมต้องต่ำกว่านี้`], [Math.min(...avg), () => `นี่คือค่าที่ต่ำสุด ค่าเฉลี่ยรวมต้องสูงกว่านี้`],
    ),
  };
}, ['weighted-average']);

// ---------------------------------------------------------------- water added, the substance stays

interface Brew { name: string; stuff: string; unit: string; grid: readonly [number, number, number]; /** Strongest it can believably be, and weakest after the water, in percent. */ most: number; least: number; /** Weakest it is believably sold, where that is strong. */ from?: number; aim: string }
const BREWS: readonly Brew[] = [
  { name: 'น้ำยาฆ่าเชื้อ', stuff: 'ตัวยา', unit: 'ลิตร', grid: [1, 24, 5], most: 80, least: 4, aim: 'ใช้เช็ดพื้น' },
  { name: 'น้ำเกลือ', stuff: 'เกลือ', unit: 'กรัม', grid: [2, 30, 20], most: 25, least: 4, aim: 'ใช้ดองผัก' },
  { name: 'น้ำเชื่อม', stuff: 'น้ำตาล', unit: 'กรัม', grid: [2, 24, 50], most: 70, least: 10, aim: 'ใช้ชงเครื่องดื่ม' },
  { name: 'แอลกอฮอล์', stuff: 'แอลกอฮอล์แท้', unit: 'มิลลิลิตร', grid: [2, 30, 30], most: 80, least: 20, from: 60, aim: 'ใช้เช็ดกระจก' },
  { name: 'ปุ๋ยน้ำ', stuff: 'เนื้อปุ๋ย', unit: 'ลิตร', grid: [2, 30, 4], most: 50, least: 4, aim: 'แบ่งใส่ขวดขาย' },
  { name: 'น้ำส้มสายชู', stuff: 'กรดน้ำส้ม', unit: 'มิลลิลิตร', grid: [2, 20, 50], most: 30, least: 4, aim: 'ใช้ปรุงอาหาร' },
  { name: 'น้ำยาล้างรถ', stuff: 'เนื้อน้ำยา', unit: 'ลิตร', grid: [1, 24, 2], most: 60, least: 4, aim: 'ใช้ล้างรถ' },
];
/** Amounts easy to take a percent of by hand. */
export const easy = (v: number): boolean => v <= 100 || weight(v) <= 2;
const mixture = balancedTemplate('math.mixture-2', 'math-ratio', [3, 4, 5], (level) => (level === 3 ? (['add', 'percent', 'percent'] as const) : level === 4 ? (['add', 'add', 'after'] as const) : (['more', 'more', 'add'] as const)), (r, level, kind): Problem => {
  const t = r.pick(BREWS), V = r.int(t.grid[0], t.grid[1]) * t.grid[2], f = r.pick([10, 12, 15, 20, 25, 30, 36, 40, 45, 50, 60, 70, 75, 80]), g = r.pick([4, 5, 6, 8, 10, 12, 15, 20, 24, 25, 30, 40, 50, 60]), S = (V * f) / 100, T = (S * 100) / g, w = T - V;
  need(g < f && f <= t.most && f >= (t.from ?? 0) && g >= t.least && Number.isInteger(S) && Number.isInteger(w) && w >= 2 && T <= 12 * V && easy(V) && easy(T) && (level !== 3 || (f % 5 === 0 && g % 5 === 0)) && (level !== 5 || kind === 'more' || f % 10 !== 0 || g % 10 !== 0));
  const show = inUnit(t.unit), has = `${t.name}เข้มข้น ${n(f)}% อยู่ ${n(V)} ${t.unit}`, stuff = `${t.stuff}มี ${n(V)} × ${n(f)}/100 = ${n(S)} ${t.unit} เติมน้ำแล้วไม่เปลี่ยน`, check = close((S / (V + w)) * 100, g);
  const grown = `${n(S)} ${t.unit}ต้องเป็น ${n(g)}% ของทั้งหมด ทั้งหมดจึงเป็น ${n(S)} × 100/${n(g)} = ${n(T)} ${t.unit}`;
  if (kind === 'percent') need(V !== w && [f / 2, f - g, (f * w) / T, (S / (T + V)) * 100, f - w].filter((x) => Number.isInteger(x) && x > g / 12 && x < g).length >= 2);
  if (kind === 'percent') return {
    pattern: 'math.mixture', value: g, show: inPercent, check, stem: r.pick([`มี${has} เติมน้ำเปล่าลงไป ${n(w)} ${t.unit} จะเหลือความเข้มข้นกี่เปอร์เซ็นต์`, `มี${has} ถ้าเทน้ำเปล่าเพิ่มอีก ${n(w)} ${t.unit}เพื่อ${t.aim} จะได้ความเข้มข้นกี่เปอร์เซ็นต์`]),
    slips: whole(
      [(S / w) * 100, () => `เอา${t.stuff} ${n(S)} หารด้วยน้ำที่เติม ${n(w)} ต้องหารด้วยทั้งหมด ${n(T)}`], [f / 2, () => `คิดว่าเติมน้ำแล้วเหลือครึ่งหนึ่งเสมอ จะเหลือครึ่งเมื่อเติมเท่าของเดิม ${n(V)} ${t.unit}`],
      [f - g, () => `นี่คือส่วนที่ลดลงจาก ${n(f)}% ไม่ใช่ความเข้มข้นใหม่`], [100 - g, () => `นี่คือส่วนที่เป็นน้ำ ไม่ใช่${t.stuff}`], [(w / T) * 100, () => `นี่คือส่วนของน้ำที่เติมเทียบกับทั้งหมด โจทย์ถาม${t.stuff}`],
      [(f * w) / T, () => `เอา ${n(f)}% คูณส่วนของน้ำที่เติม ต้องคูณส่วนของ${t.name}เดิม`], [(V / T) * 100, () => `นี่คือส่วนของ${t.name}เดิมในทั้งหมด ยังไม่ได้คูณ ${n(f)}%`], [(S / (T + V)) * 100, () => `นับของเดิม ${n(V)} ${t.unit}ซ้ำ ทั้งหมดคือ ${n(T)}`], [(S / (T - S)) * 100, () => `เอา${t.stuff}หารด้วยส่วนที่เป็นน้ำ ต้องหารด้วยทั้งหมด`],
      [f, () => `${n(f)}% คือก่อนเติมน้ำ เติมแล้วต้องจางลง`], [f - w, () => `เอา ${n(w)} ${t.unit}ไปลบจาก ${n(f)}% ตรง ๆ แต่คนละหน่วยกัน`],
    ).filter((x) => x.value < 100),
    steps: [stuff, `ทั้งหมดเป็น ${n(V)} + ${n(w)} = ${n(T)} ${t.unit}`, `ความเข้มข้น ${n(S)}/${n(T)} × 100 = ${n(g)}%`], trap: `ต้องหารด้วยปริมาณทั้งหมดหลังเติม ${n(T)} ${t.unit} ไม่ใช่ ${n(V)} หรือ ${n(w)}`,
  };
  const slips = whole(
    [kind === 'after' ? w : T, () => (kind === 'after' ? `${n(w)} ${t.unit}คือน้ำที่เติม โจทย์ถามปริมาณทั้งหมด` : `${n(T)} ${t.unit}คือปริมาณทั้งหมดหลังเติม ต้องหักของเดิม ${n(V)} ออก`)],
    [(V * (f - g)) / 100, () => `เอา ${n(f)} − ${n(g)} = ${n(f - g)}% ของ ${n(V)} แต่ปริมาณทั้งหมดเปลี่ยนไปแล้ว`],
    [(V * g) / f, () => `เทียบกลับด้าน เอา ${n(g)} หาร ${n(f)} แต่ยิ่งจาง ปริมาณต้องยิ่งมาก`],
    [T - S, () => `นี่คือน้ำทั้งหมดในส่วนผสม รวมน้ำที่มีอยู่เดิมด้วย`], [T + V, () => `เอาของเดิม ${n(V)} ไปบวก ${n(T)} แต่ ${n(T)} รวมของเดิมไว้แล้ว`],
    [(V * (f - g)) / f, () => `เอาส่วนต่าง ${n(f - g)}% เทียบกับ ${n(f)}% ต้องเทียบกับ ${n(g)}%`], [V, () => (kind === 'after' ? `${n(V)} ${t.unit}คือของเดิมก่อนเติมน้ำ` : `เติมเท่าของเดิม ความเข้มข้นจะเหลือครึ่งเดียวคือ ${n(f / 2)}%`)], [w + S, () => `เอา${t.stuff} ${n(S)} ไปบวกกับน้ำที่เติม`], [S, () => `${n(S)} ${t.unit}คือ${t.stuff} ไม่ใช่${kind === 'after' ? 'ปริมาณทั้งหมด' : 'น้ำที่ต้องเติม'}`],
  );
  if (kind === 'after') return { pattern: 'math.mixture', value: T, show, check, stem: `มี${has} เติมน้ำเปล่าจนเหลือความเข้มข้น ${n(g)}% เพื่อ${t.aim} จะได้${t.name}ที่ผสมแล้วทั้งหมดกี่${t.unit}`, slips, steps: [stuff, grown, `ตรวจ: ${n(S)}/${n(T)} × 100 = ${n(g)}%`], trap: `ตัวที่ไม่เปลี่ยนคือ${t.stuff} ${n(S)} ${t.unit} ไม่ใช่ปริมาณทั้งหมด` };
  if (kind === 'add') return {
    pattern: 'math.mixture', value: w, show, check, stem: r.pick([`มี${has} ต้องเติมน้ำเปล่ากี่${t.unit}จึงจะเหลือความเข้มข้น ${n(g)}%`, `มี${has} อยากให้จางลงเหลือ ${n(g)}% เพื่อ${t.aim} ต้องเทน้ำเปล่าเพิ่มกี่${t.unit}`]), slips,
    steps: [stuff, grown, `เติมน้ำ ${n(T)} − ${n(V)} = ${n(w)} ${t.unit}`], trap: `โจทย์ถามน้ำที่เติม ไม่ใช่ปริมาณทั้งหมด ${n(T)} ${t.unit}`,
  };
  const poured = r.int(1, 6) * Math.max(1, Math.round(w / 10)), value = w - poured; need(poured < w && value >= 2 && value !== poured);
  return {
    pattern: 'math.mixture', value, show, check, stem: `มี${has} เติมน้ำเปล่าไปแล้ว ${n(poured)} ${t.unit} แต่ยังข้นเกินไป ต้องเติมอีกกี่${t.unit}จึงจะเหลือความเข้มข้น ${n(g)}%`,
    slips: whole(
      [w, () => `${n(w)} ${t.unit}คือน้ำที่ต้องเติมทั้งหมด แต่เติมไปแล้ว ${n(poured)}`], [T - poured, () => `เอา ${n(poured)} ไปหักจากปริมาณทั้งหมด ${n(T)} ลืมหักของเดิม ${n(V)}`], [w + poured, () => `เอาน้ำที่เติมไปแล้ว ${n(poured)} มาบวก ต้องหักออก`],
      [(V * (f - g)) / 100, () => `เอา ${n(f)} − ${n(g)} = ${n(f - g)}% ของ ${n(V)} แต่ปริมาณทั้งหมดเปลี่ยนไปแล้ว`], [((V + poured) * f) / g - V - poured, () => `คิดว่าหลังเติมรอบแรกยังเข้มข้น ${n(f)}% แต่จางลงแล้ว`],
      [poured, () => `${n(poured)} ${t.unit}คือน้ำที่เติมไปแล้ว`], [(V * g) / f, () => `เทียบกลับด้าน เอา ${n(g)} หาร ${n(f)} แต่ยิ่งจาง ปริมาณต้องยิ่งมาก`], [S, () => `${n(S)} ${t.unit}คือ${t.stuff} ไม่ใช่น้ำที่ต้องเติม`], [value - S, () => `หัก${t.stuff} ${n(S)} ออกอีก ทั้งที่ไม่ต้องหัก`],
    ),
    steps: [stuff, grown, `ต้องเติมน้ำทั้งหมด ${n(T)} − ${n(V)} = ${n(w)} ${t.unit}`, `เติมไปแล้ว ${n(poured)} ต้องเติมอีก ${n(w)} − ${n(poured)} = ${n(value)} ${t.unit}`], trap: `ต้องหักทั้งของเดิม ${n(V)} และน้ำที่เติมไปแล้ว ${n(poured)} ${t.unit}`,
  };
}, ['mixture']);
/** The three that math-classic-ratio-3.ts replaces stay as they are, so that questions already answered still open. */
export const classicRatio: Template[] = [shareRatio, ...[averageMember, weighted, mixture].map((t): Template => ({ ...t, retired: true }))];
