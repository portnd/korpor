import type { Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { balancedTemplate, close, gcd, inUnit, n, NAMES, need, whole, type Problem } from './problem.ts';

const BAHT = 'บาท', YEARS = 'ปี';

// ---------------------------------------------------------------- two kinds, one count, one total

interface Herd { a: string; b: string; /** Asks for all that the first kind brings in. */ sum: string; unit: string; per: readonly (readonly [number, number])[]; most: number; each: (what: string, v: string) => string; open: (count: string, total: string, a: string, b: string) => string; of: string }
const HERDS: readonly Herd[] = [
  { a: 'รถยนต์', b: 'จักรยานยนต์', sum: 'ล้อของรถยนต์รวมกันกี่ล้อ', unit: 'คัน', per: [[4, 2]], most: 60, of: 'ล้อ', each: (w, v) => `${w}คันละ ${v} ล้อ`, open: (c, t) => `ลานจอดมีรถยนต์สี่ล้อกับจักรยานยนต์สองล้อ รวม ${c} คัน นับล้อได้ ${t} ล้อ` },
  { a: 'หมู', b: 'ไก่', sum: 'ขาหมูรวมกันกี่ขา', unit: 'ตัว', per: [[4, 2]], most: 80, of: 'ขา', each: (w, v) => `${w}ตัวละ ${v} ขา`, open: (c, t) => `ฟาร์มเลี้ยงหมูกับไก่ รวม ${c} ตัว นับขาได้ ${t} ขา` },
  { a: 'เหรียญสิบ', b: 'เหรียญห้า', sum: 'เงินจากเหรียญสิบรวมกี่บาท', unit: 'เหรียญ', per: [[10, 5]], most: 60, of: BAHT, each: (w, v) => `${w}เหรียญละ ${v} บาท`, open: (c, t) => `ในกระปุกมีเหรียญสิบบาทกับเหรียญห้าบาท รวม ${c} เหรียญ เป็นเงิน ${t} บาท` },
  { a: 'บัตรผู้ใหญ่', b: 'บัตรเด็ก', sum: 'ค่าบัตรผู้ใหญ่รวมกี่บาท', unit: 'ใบ', per: [[50, 20], [80, 40], [60, 30], [100, 60], [40, 25], [120, 70]], most: 60, of: BAHT, each: (w, v) => `${w}ใบละ ${v} บาท`, open: (c, t, a, b) => `สวนสัตว์ขายบัตรผู้ใหญ่ใบละ ${a} บาท บัตรเด็กใบละ ${b} บาท ขายได้รวม ${c} ใบ เป็นเงิน ${t} บาท` },
  { a: 'โต๊ะใหญ่', b: 'โต๊ะเล็ก', sum: 'คนที่นั่งโต๊ะใหญ่มีกี่คน', unit: 'ตัว', per: [[8, 4], [10, 6], [6, 4], [10, 4], [8, 5]], most: 40, of: 'คน', each: (w, v) => `${w}ตัวละ ${v} คน`, open: (c, t, a, b) => `งานเลี้ยงจัดโต๊ะใหญ่นั่งได้ ${a} คน กับโต๊ะเล็กนั่งได้ ${b} คน รวม ${c} ตัว คนนั่งเต็มทุกตัวพอดี ${t} คน` },
  { a: 'ข้อยาก', b: 'ข้อง่าย', sum: 'คะแนนของข้อยากรวมกันกี่คะแนน', unit: 'ข้อ', per: [[5, 2], [4, 2], [3, 1], [5, 3], [4, 1]], most: 50, of: 'คะแนน', each: (w, v) => `${w}ข้อละ ${v} คะแนน`, open: (c, t, a, b) => `ข้อสอบชุดหนึ่งมี ${c} ข้อ ข้อยากข้อละ ${a} คะแนน ข้อง่ายข้อละ ${b} คะแนน คะแนนเต็ม ${t} คะแนน` },
  { a: 'กล่องใหญ่', b: 'กล่องเล็ก', sum: 'ไข่ในกล่องใหญ่มีกี่ฟอง', unit: 'กล่อง', per: [[12, 6], [20, 12], [24, 10], [15, 10], [9, 4]], most: 40, of: 'ฟอง', each: (w, v) => `${w}กล่องละ ${v} ฟอง`, open: (c, t, a, b) => `จัดไข่ใส่กล่องใหญ่กล่องละ ${a} ฟอง กล่องเล็กกล่องละ ${b} ฟอง ใส่เต็มทุกกล่อง ใช้กล่องรวม ${c} กล่อง ใส่ไข่ได้ ${t} ฟองพอดี` },
];
const headsLegs = balancedTemplate('math.heads-legs-2', 'math-equation', [2, 3], (level) => (level === 2 ? (['a', 'b'] as const) : (['a', 'b', 'gap', 'share'] as const)), (r, level, kind): Problem => {
  const s = r.pick(HERDS), [p, q] = r.pick(s.per), A = r.int(4, level === 2 ? 30 : 45), B = r.int(4, level === 2 ? 30 : 45), N = A + B, T = p * A + q * B, d = p - q, over = T - q * N, U = s.unit; need(N <= s.most && Math.abs(A - B) >= 3);
  const ask = kind === 'a' ? `มี${s.a}กี่${U}` : kind === 'b' ? `มี${s.b}กี่${U}` : kind === 'gap' ? `${A > B ? s.a : s.b}มีมากกว่า${A > B ? s.b : s.a}กี่${U}` : s.sum;
  const value = kind === 'a' ? A : kind === 'b' ? B : kind === 'gap' ? Math.abs(A - B) : p * A, wanted = kind === 'b' ? s.b : s.a, other = kind === 'b' ? s.a : s.b, show = inUnit(kind === 'share' ? s.of : U);
  const steps = [`คิดว่าเป็น${s.b}ทั้งหมดก่อน ได้ ${n(N)} × ${n(q)} = ${n(q * N)} ${s.of}`, `ขาดไป ${n(T)} − ${n(q * N)} = ${n(over)} ${s.of} เปลี่ยนเป็น${s.a} 1 ${U}ได้เพิ่ม ${n(p)} − ${n(q)} = ${n(d)}`, `${s.a}มี ${n(over)} ÷ ${n(d)} = ${n(A)} ${U}`], rest = `${s.b}มี ${n(N)} − ${n(A)} = ${n(B)} ${U}`;
  const swapped = `${n(p)} × ${n(B)} + ${n(q)} × ${n(A)} = ${n(p * B + q * A)} ไม่ใช่ ${n(T)}`, test = (a: number): string => `ถ้ามี${s.a} ${n(a)} ${U} จะได้ ${n(p * a + q * (N - a))} ${s.of} ไม่ใช่ ${n(T)}`;
  const base = { pattern: 'math.heads-legs', value, show, check: close(p * A + q * (N - A), T) && close((p * N - T) / d, B), stem: `${s.open(n(N), n(T), n(p), n(q))} ${ask}` };
  if (kind === 'share') return {
    ...base, trap: `หาจำนวน${s.a}ก่อน แล้วคูณด้วย ${n(p)} อีกครั้ง`, slips: whole([q * B, () => `นี่คือของ${s.b} คือ ${n(q)} × ${n(B)}`], [over, () => `${n(over)} คือส่วนที่เกินจากคิดเป็น${s.b}ทั้งหมด ยังไม่ใช่ของ${s.a}`], [p * B, () => `คูณ ${n(p)} กับจำนวน${s.b} ${n(B)} ต้องคูณกับ${s.a} ${n(A)}`], [q * A, () => `หา${s.a}ได้ ${n(A)} ถูกแล้ว แต่ต้องคูณ ${n(p)} ไม่ใช่ ${n(q)}`], [T / 2, () => `แบ่งครึ่ง ${n(T)} แต่สองอย่างไม่ได้เท่ากัน`], [p * (A + 1), () => `นับ${s.a}เป็น ${n(A + 1)} ${U}`], [p * (A - 1), () => `นับ${s.a}เป็น ${n(A - 1)} ${U}`], [T, () => `${n(T)} คือของทั้งสองอย่างรวมกัน`]), steps: [...steps, `${s.a}รวมได้ ${n(A)} × ${n(p)} = ${n(p * A)} ${s.of}`],
  };
  if (kind === 'gap') return {
    ...base, trap: `หาให้ครบทั้งสองอย่างก่อน แล้วค่อยลบกัน`, slips: whole([Math.max(A, B), () => `นี่คือจำนวน${A > B ? s.a : s.b} ยังไม่ได้ลบกับอีกอย่าง`], [Math.min(A, B), () => `นี่คือจำนวน${A > B ? s.b : s.a} โจทย์ถามผลต่าง`], [value / 2, () => `หารสองเกินมา ${n(Math.max(A, B))} − ${n(Math.min(A, B))} = ${n(value)} แล้ว`], [value + 2, () => `ถ้าต่างกัน ${n(value + 2)} ยอดรวมจะไม่ใช่ ${n(T)}`], [value - 2, () => `ถ้าต่างกัน ${n(value - 2)} ยอดรวมจะไม่ใช่ ${n(T)}`], [2 * value, () => `คูณสองเกินมา ผลต่างคือ ${n(value)}`], [N - value, () => `เอา ${n(N)} ลบ ${n(value)} โจทย์ถามแค่ผลต่าง`], [Math.abs(N / 2 - A), () => `เทียบกับครึ่งหนึ่งของ ${n(N)} ต้องเทียบระหว่างสองอย่าง`]), steps: [...steps, `${rest} ต่างกัน ${n(Math.max(A, B))} − ${n(Math.min(A, B))} = ${n(value)} ${U}`],
  };
  const a = kind === 'a';
  return {
    ...base, trap: `ได้จำนวนมาแล้ว ดูให้ชัดว่าเป็น${s.a}หรือ${s.b} โจทย์ถาม${wanted}`,
    slips: whole([a ? B : A, () => `นี่คือจำนวน${other} ถ้าสลับกัน ${swapped}`], [a ? over : N * p - T, () => `ได้ ${n(a ? over : N * p - T)} ${s.of}แล้วลืมหารด้วย ${n(d)}`], [N / 2, () => `แบ่งครึ่ง ${n(N)} แต่${test(N / 2)}`], [T / p, () => `เอา ${n(T)} หาร ${n(p)} เหมือนมีแต่${s.a}อย่างเดียว`], [a ? over / p : (N * p - T) / p, () => `หารด้วย ${n(p)} แต่ต้องหารด้วยส่วนที่ต่างกันต่อ 1 ${U} คือ ${n(p)} − ${n(q)} = ${n(d)}`], [value + 2, () => test(a ? A + 2 : A - 2)], [value - 2, () => test(a ? A - 2 : A + 2)], [value + 1, () => test(a ? A + 1 : A - 1)], [value - 1, () => test(a ? A - 1 : A + 1)]),
    steps: a ? steps : [...steps, rest],
  };
}, ['heads-legs']);

// ---------------------------------------------------------------- ages

const family = (r: Rng): { a: string; b: string; low: number; high: number; most: number } => {
  const name = r.pick(NAMES), son = r.pick(['ลูกชาย', 'ลูกสาว']);
  return r.pick([
    { a: 'พ่อ', b: 'ลูก', low: 20, high: 40, most: 75 }, { a: 'แม่', b: son, low: 18, high: 40, most: 75 }, { a: 'ป้า', b: 'หลาน', low: 15, high: 45, most: 78 }, { a: 'คุณครู', b: 'นักเรียน', low: 12, high: 40, most: 60 },
    { a: 'คุณยาย', b: name, low: 40, high: 65, most: 90 }, { a: 'พี่', b: 'น้อง', low: 3, high: 12, most: 40 }, { a: 'น้าชาย', b: name, low: 12, high: 35, most: 70 }, { a: 'หัวหน้า', b: name, low: 5, high: 30, most: 60 },
  ]);
};
const ages = balancedTemplate('math.ages-2', 'math-equation', [2, 3, 4], (level) => (level === 2 ? (['times', 'apart', 'times'] as const) : level === 3 ? (['times', 'past', 'apart', 'older'] as const) : (['past', 'become', 'become', 'were'] as const)), (r, level, kind): Problem => {
  const f = family(r), k = r.int(2, 6), older = kind === 'older' || (level > 2 && r.chance(0.35)), t = r.int(2, 15), show = inUnit(YEARS), y = r.int(5, f.low < 12 ? 30 : 45);
  const back = kind === 'past' || kind === 'were', sign = back ? -1 : 1, when = back ? `เมื่อ ${n(t)} ปีก่อน` : `อีก ${n(t)} ปีข้างหน้า`;
  const ratioNow = kind === 'times' || kind === 'past' || kind === 'older', x = ratioNow ? k * y : kind === 'apart' ? y + r.int(f.low, f.high) : k * (y + sign * t) - sign * t, d = x - y; need(d >= f.low && d <= f.high && x <= f.most && y + sign * t >= 3 && t !== y && (f.b !== 'นักเรียน' || y <= 18) && !(f.b === 'นักเรียน' && x < 23) && (f.a !== 'หัวหน้า' || y >= 20));
  const who = older ? f.a : f.b, value = older ? x : y, other = older ? y : x;
  if (kind === 'become' || kind === 'were') {
    const sum = x + y, told = r.chance(0.5), later = y + sign * t; need(x !== k * y && d % (k - 1) === 0);
    const start = told ? `ปัจจุบัน${f.a}กับ${f.b}อายุรวมกัน ${n(sum)} ปี` : `${f.a}อายุมากกว่า${f.b} ${n(d)} ปี`, S = sum + sign * 2 * t;
    return {
      pattern: 'math.ages', value, show, check: close(x + sign * t, k * (y + sign * t)), trap: `คำว่า ${n(k)} เท่าเป็นเรื่องของ${back ? 'อดีต' : 'อนาคต'} หาอายุตอนนั้นก่อน แล้ว${back ? 'บวก' : 'ลบ'} ${n(t)} กลับมาเป็นปัจจุบัน`,
      stem: `${start} ${when}${f.a}${back ? 'มีอายุ' : 'จะมีอายุ'}เป็น ${n(k)} เท่าของ${f.b} ปัจจุบัน${who}อายุกี่ปี`,
      slips: whole([value + sign * t, () => `นี่คืออายุของ${who}${when} ต้อง${back ? 'บวก' : 'ลบ'} ${n(t)} กลับมาเป็นปัจจุบัน`], [other, () => `นี่คืออายุปัจจุบันของ${older ? f.b : f.a}`], [value + 2 * sign * t, () => `${back ? 'ลบ' : 'บวก'} ${n(t)} ซ้ำ ทั้งที่ต้อง${back ? 'บวก' : 'ลบ'}เพื่อกลับมาเป็นปัจจุบัน`], [(told ? sum / (k + 1) : d / (k - 1)) * (older ? k : 1), () => `คิดว่าปัจจุบันเป็น ${n(k)} เท่าเลย แต่โจทย์บอกว่าเป็น ${n(k)} เท่า${when}`], [value - sign * t, () => `${back ? 'บวก' : 'ลบ'} ${n(t)} สองครั้ง`], [(told ? (sum + sign * t) / (k + 1) : d / k) * (older ? k : 1) - sign * t, () => (told ? `ปรับผลรวมแค่ ${n(t)} ปี แต่มีสองคน ต้องปรับ ${n(2 * t)} ปี` : `หารด้วย ${n(k)} แต่ผลต่างคือ ${n(k)} − 1 = ${n(k - 1)} เท่า`)], [value + 1, () => `ถ้า${who}อายุ ${n(value + 1)} ปี ${when}จะไม่ใช่ ${n(k)} เท่า`], [value - 1, () => `ถ้า${who}อายุ ${n(value - 1)} ปี ${when}จะไม่ใช่ ${n(k)} เท่า`]),
      steps: [...(told ? [`${when}อายุรวมกัน ${n(sum)} ${back ? '−' : '+'} ${n(t)} ${back ? '−' : '+'} ${n(t)} = ${n(S)} ปี คิดเป็น ${n(k + 1)} ส่วน`, `1 ส่วนคืออายุ${f.b}ตอนนั้น ${n(S)} ÷ ${n(k + 1)} = ${n(later)} ปี`] : [`ผลต่างอายุ ${n(d)} ปีไม่เปลี่ยน ${when}คิดเป็น ${n(k)} − 1 = ${n(k - 1)} เท่าของ${f.b}`, `อายุ${f.b}ตอนนั้น ${n(d)} ÷ ${n(k - 1)} = ${n(later)} ปี`]), `ปัจจุบัน${f.b}อายุ ${n(later)} ${back ? '+' : '−'} ${n(t)} = ${n(y)} ปี`, ...(older ? [told ? `${f.a}อายุ ${n(sum)} − ${n(y)} = ${n(x)} ปี` : `${f.a}อายุ ${n(y)} + ${n(d)} = ${n(x)} ปี`] : [])],
    };
  }
  const plain = level === 2 && r.chance(0.3), shift = plain ? 0 : t, S = x + y + 2 * sign * shift, sum = x + y, say = plain ? `ปัจจุบันอายุรวมกัน ${n(S)} ปี` : `${when}อายุรวมกัน${back ? 'ได้' : 'จะได้'} ${n(S)} ปี`;
  const first = plain ? [] : [`อายุรวมปัจจุบัน ${n(S)} ${back ? '+' : '−'} ${n(t)} ${back ? '+' : '−'} ${n(t)} = ${n(sum)} ปี`], fix = `${n(t)} ปีที่${back ? 'ผ่านมา' : 'จะมาถึง'}`;
  if (kind === 'apart') return {
    pattern: 'math.ages', value, show, check: x + y === sum && (sum - d) / 2 === y, trap: `${plain ? '' : `ปรับ ${fix}ให้ครบทั้งสองคน แล้ว`}เอาผลต่าง ${n(d)} ออกก่อนจึงหารสอง`, stem: `${f.a}อายุมากกว่า${f.b} ${n(d)} ปี ${say} ปัจจุบัน${who}อายุกี่ปี`,
    slips: whole([other, () => `นี่คืออายุของ${older ? f.b : f.a}`], [plain ? NaN : value + sign * t, () => `นี่คืออายุของ${who}${when} ไม่ใช่ปัจจุบัน`], [sum / 2, () => `เอาผลรวมหารสองเลย แต่${f.a}อายุมากกว่า${f.b} ${n(d)} ปี`], [sum - d, () => `${n(sum)} − ${n(d)} = ${n(sum - d)} ยังเป็นสองเท่าของอายุ${f.b} ต้องหารสอง`], [plain ? NaN : (S - sign * t - d) / 2 + (older ? d : 0), () => `ปรับผลรวมแค่ ${n(t)} ปี แต่มีสองคน ต้องปรับ ${n(2 * t)} ปี`], [plain ? NaN : value + 2 * sign * t, () => `ปรับอายุผิดทาง ปัจจุบัน${back ? 'อายุมากกว่า' : 'อายุน้อยกว่า'}ตอนนั้น`], [sum / 2 - d, () => `หารสองก่อนแล้วลบ ${n(d)} ต้องลบก่อนหาร`], [value + 2, () => `ถ้า${who}อายุ ${n(value + 2)} ปี ผลรวมจะไม่ใช่ ${n(sum)} ปี`], [value - 2, () => `ถ้า${who}อายุ ${n(value - 2)} ปี ผลรวมจะไม่ใช่ ${n(sum)} ปี`], [value - 4, () => `ถ้า${who}อายุ ${n(value - 4)} ปี ผลรวมจะไม่ใช่ ${n(sum)} ปี`]),
    steps: [...first, `ถ้า${f.a}อายุเท่า${f.b} ผลรวมจะเหลือ ${n(sum)} − ${n(d)} = ${n(sum - d)} ปี`, `${f.b}อายุ ${n(sum - d)} ÷ 2 = ${n(y)} ปี`, ...(older ? [`${f.a}อายุ ${n(y)} + ${n(d)} = ${n(x)} ปี`] : [])],
  };
  return {
    pattern: 'math.ages', value, show, check: x === k * y && x + y === sum, trap: `${plain ? '' : 'เวลาผ่านไป ทั้งสองคนอายุเปลี่ยนเท่ากัน ต้องปรับให้ครบสองคน '}รวมกันเป็น ${n(k)} + 1 = ${n(k + 1)} ส่วน`, stem: `ปัจจุบัน${f.a}อายุเป็น ${n(k)} เท่าของ${f.b} ${plain ? `อายุรวมกัน ${n(S)} ปี` : say} ${plain ? '' : 'ปัจจุบัน'}${who}อายุกี่ปี`,
    slips: whole([other, () => `นี่คืออายุของ${older ? f.b : f.a}`], [plain ? NaN : value + sign * t, () => `นี่คืออายุของ${who}${when} ไม่ใช่ปัจจุบัน`], [plain ? NaN : (S / (k + 1)) * (older ? k : 1), () => `เอา ${n(S)} มาหารเลย ยังไม่ได้ปรับ ${fix}`], [(sum / k) * (older ? k - 1 : 1), () => `แบ่งเป็น ${n(k)} ส่วน แต่ต้องนับส่วนของ${f.b}ด้วย เป็น ${n(k + 1)} ส่วน`], [plain ? NaN : ((S - sign * t) / (k + 1)) * (older ? k : 1), () => `ปรับผลรวมแค่ ${n(t)} ปี แต่มีสองคน ต้องปรับ ${n(2 * t)} ปี`], [sum / 2, () => `เอาผลรวม ${n(sum)} หารสอง แต่สองคนอายุไม่เท่ากัน`], [value - sign * shift, () => (plain ? '' : `${back ? 'บวก' : 'ลบ'} ${n(t)} ซ้ำ ทั้งที่ ${n(value)} เป็นอายุปัจจุบันแล้ว`)], [sum, () => `${n(sum)} คืออายุรวมของสองคน`], [value + (older ? k : 1), () => `ถ้า${f.b}อายุ ${n(y + 1)} ปี ผลรวมจะเป็น ${n((y + 1) * (k + 1))} ไม่ใช่ ${n(sum)}`], [value - (older ? k : 1), () => `ถ้า${f.b}อายุ ${n(y - 1)} ปี ผลรวมจะเป็น ${n((y - 1) * (k + 1))} ไม่ใช่ ${n(sum)}`], [(sum / (k + 2)) * (older ? k : 1), () => `แบ่งเป็น ${n(k + 2)} ส่วน ที่จริงคือ ${n(k)} + 1 = ${n(k + 1)} ส่วน`], [value - 2 * (older ? k : 1), () => `ถ้า${f.b}อายุ ${n(y - 2)} ปี ผลรวมจะเป็น ${n((y - 2) * (k + 1))} ไม่ใช่ ${n(sum)}`]),
    steps: [...first, `${f.b} 1 ส่วน ${f.a} ${n(k)} ส่วน รวม ${n(k + 1)} ส่วน`, `${f.b}อายุ ${n(sum)} ÷ ${n(k + 1)} = ${n(y)} ปี`, ...(older ? [`${f.a}อายุ ${n(y)} × ${n(k)} = ${n(x)} ปี`] : [])],
  };
}, ['ages']);

// ---------------------------------------------------------------- two bills, two prices

interface Shop { a: string; ua: string; b: string; ub: string; /** What the price is for, where the two things share no word but "ชิ้น". */ each?: string; pa: readonly [number, number, number]; pb: readonly [number, number, number] }
const SHOPS: readonly Shop[] = [
  { a: 'ปากกา', ua: 'ด้าม', b: 'สมุด', ub: 'เล่ม', pa: [5, 20, 1], pb: [12, 45, 1] }, { a: 'ข้าวแกง', ua: 'จาน', b: 'น้ำเปล่า', ub: 'ขวด', each: 'หน่วย', pa: [8, 14, 5], pb: [7, 15, 1] },
  { a: 'กาแฟ', ua: 'แก้ว', b: 'ขนมปัง', ub: 'ชิ้น', each: 'หน่วย', pa: [7, 16, 5], pb: [15, 38, 1] }, { a: 'ส้ม', ua: 'กิโลกรัม', b: 'ฝรั่ง', ub: 'กิโลกรัม', each: 'กิโลกรัม', pa: [9, 16, 5], pb: [25, 42, 1] },
  { a: 'บัตรผู้ใหญ่', ua: 'ใบ', b: 'บัตรเด็ก', ub: 'ใบ', each: 'ใบ', pa: [8, 24, 10], pb: [3, 12, 10] }, { a: 'ไข่ไก่', ua: 'แผง', b: 'นม', ub: 'กล่อง', each: 'หน่วย', pa: [95, 140, 1], pb: [10, 24, 1] },
  { a: 'เสื้อ', ua: 'ตัว', b: 'หมวก', ub: 'ใบ', pa: [12, 30, 10], pb: [6, 18, 10] }, { a: 'ไม้กวาด', ua: 'ด้าม', b: 'ผ้าเช็ดพื้น', ub: 'ผืน', pa: [9, 18, 5], pb: [15, 40, 1] },
];
const twoPrices = balancedTemplate('math.two-prices-2', 'math-equation', [2, 3], (level) => (level === 2 ? (['one', 'one', 'sum'] as const) : (['one', 'bundle', 'gap'] as const)), (r, level, kind): Problem => {
  const s0 = r.pick(SHOPS), s = r.chance(0.5) ? s0 : { ...s0, a: s0.b, ua: s0.ub, b: s0.a, ub: s0.ua, pa: s0.pb, pb: s0.pa }, x = r.int(s.pa[0], s.pa[1]) * s.pa[2], y = r.int(s.pb[0], s.pb[1]) * s.pb[2], [a, b, d] = [r.int(1, level === 2 ? 4 : 6), r.int(1, 5), r.int(1, 5)], c = level === 2 ? a * r.pick([1, 1, 2]) : r.int(1, 6), D = a * d - b * c;
  need(D !== 0 && x !== y && a + b >= 3 && c + d >= 3 && (level === 2 || (c % a !== 0 && a % c !== 0) || r.chance(0.2)));
  const T1 = a * x + b * y, T2 = c * x + d * y, show = inUnit(BAHT), L = (a / gcd(a, c)) * c, [m1, m2] = [L / a, L / c], [k1, k2] = [b * m1, d * m2], [up, down] = k1 > k2 ? [[m1, T1, k1], [m2, T2, k2]] as const : [[m2, T2, k2], [m1, T1, k1]] as const, left = up[2] - down[2], money = up[1] * up[0] - down[1] * down[0];
  const bill = (i: number, j: number): string => `${s.a} ${n(i)} ${s.ua}กับ${s.b} ${n(j)} ${s.ub}`, [W1, W2, buy, both] = r.pick([['ครั้งแรก', 'ครั้งที่สอง', 'ซื้อ', 'ทั้งสองครั้ง'], ['คนแรก', 'คนที่สอง', 'ซื้อ', 'ทั้งสองคน'], ['วันแรก', 'วันที่สอง', 'ซื้อ', 'ทั้งสองวัน'], ['ใบเสร็จใบแรก', 'ใบเสร็จใบที่สอง', 'มี', 'ทั้งสองใบเสร็จ']] as const), stem = `${W1}${buy}${bill(a, b)} ราคารวม ${n(T1)} บาท ${W2}${buy}${bill(c, d)} ราคารวม ${n(T2)} บาท ${s.each === 'ใบ' ? 'บัตรแบบเดียวกัน' : 'ของชนิดเดียวกัน'}ราคาต่อ${s.each ?? 'ชิ้น'}เท่ากัน${both}`, times = (m: number, from: string): string => (m === 1 ? from : `${from}คูณ ${n(m)}`);
  const steps = [m1 === 1 && m2 === 1 ? `${W1}กับ${W2}มี${s.a}เท่ากัน เอามาลบกันได้เลย` : `ทำให้${s.a}เท่ากันที่ ${n(L)} ${s.ua} โดย${[m1 === 1 ? '' : times(m1, W1), m2 === 1 ? '' : times(m2, W2)].filter(Boolean).join(' และ')}`, `ลบกัน ${n(up[1] * up[0])} − ${n(down[1] * down[0])} = ${n(money)} บาท คือ${s.b} ${n(left)} ${s.ub}`, `${s.b}${s.ub}ละ ${n(money)} ÷ ${n(left)} = ${n(y)} บาท`.replace(`${n(money)} ÷ 1 = `, '')], back = a === 1 ? `${s.a}${s.ua}ละ ${n(T1)} − ${n(b * y)} = ${n(x)} บาท` : `${s.a}${s.ua}ละ (${n(T1)} − ${n(b * y)}) ÷ ${n(a)} = ${n(x)} บาท`;
  need(left <= 14);
  const check = close((a * T2 - c * T1) / D, y) && close((T1 * d - T2 * b) / D, x), fail = (v: number): string => `ถ้า${s.b}${s.ub}ละ ${n(v)} บาท ${W1}กับ${W2}จะได้ราคา${s.a}ไม่เท่ากัน`, mean = (T1 + T2) / (a + b + c + d);
  if (kind === 'one') return {
    pattern: 'math.two-prices', value: y, show, check, trap: `ได้ราคามาแล้ว ดูว่าเป็นของ${s.b}ที่โจทย์ถาม ไม่ใช่${s.a}`, stem: `${stem} ${s.b}${s.ub}ละกี่บาท`,
    slips: whole([x, () => `นี่คือราคา${s.a}${s.ua}ละ ${n(x)} บาท`], [left === 1 ? NaN : money, () => `${n(money)} บาทคือ${s.b} ${n(left)} ${s.ub} ยังไม่ได้หาร`], [T1 / (a + b), () => `เอา ${n(T1)} หารจำนวนของทั้งหมด แต่สองอย่างราคาไม่เท่ากัน`], [T2 / (c + d), () => `เอา ${n(T2)} หารจำนวนของทั้งหมด แต่สองอย่างราคาไม่เท่ากัน`], [x + y, () => `นี่คือราคา${s.a}กับ${s.b}รวมกันอย่างละ 1`], [Math.abs(T1 - T2) === y ? NaN : Math.abs(T1 - T2), () => `เอาสองยอดมาลบกันเลย ทั้งที่จำนวน${s.a}ยังไม่เท่ากัน`], [Math.abs(x - y), () => `นี่คือราคาที่ต่างกันของสองอย่าง`], [y + (y > 40 ? 10 : 2), () => fail(y + (y > 40 ? 10 : 2))], [y - (y > 40 ? 10 : 2), () => fail(y - (y > 40 ? 10 : 2))]), steps,
  };
  if (kind === 'gap') { const g = Math.abs(x - y), [hi, lo] = x > y ? [s.a, s.b] : [s.b, s.a]; return {
    pattern: 'math.two-prices', value: g, show, check, trap: `หาราคาให้ครบทั้งสองอย่างก่อน แล้วค่อยลบกัน`, stem: `${stem} ${hi} 1 ${x > y ? s.ua : s.ub}แพงกว่า${lo} 1 ${x > y ? s.ub : s.ua}กี่บาท`,
    slips: whole([y, () => `นี่คือราคา${s.b} ยังไม่ได้ลบกับ${s.a}`], [x, () => `นี่คือราคา${s.a} ยังไม่ได้ลบกับ${s.b}`], [x + y, () => `เอามาบวกกัน โจทย์ถามว่าแพงกว่ากี่บาท ต้องลบ`], [Math.abs(T1 - T2), () => `นี่คือผลต่างของยอดรวมสองยอด ไม่ใช่ราคาต่อชิ้น`], [g + 5, () => `${n(Math.max(x, y))} − ${n(Math.min(x, y))} = ${n(g)} ไม่ใช่ ${n(g + 5)}`], [g - 5, () => `${n(Math.max(x, y))} − ${n(Math.min(x, y))} = ${n(g)} ไม่ใช่ ${n(g - 5)}`], [2 * g, () => `คิดผลต่างซ้ำสองครั้ง`], [g / 2, () => `หารผลต่างด้วยสองเกินมา`]), steps: [...steps, `${back} ต่างกัน ${n(g)} บาท`],
  }; }
  const [e, f] = kind === 'sum' ? [1, 1] : [r.int(1, 5), r.int(1, 5)], V = e * x + f * y; need(kind === 'sum' || (e + f >= 3 && !(e === a && f === b) && !(e === c && f === d) && e !== f && V !== T1 && V !== T2));
  return {
    pattern: 'math.two-prices', value: V, show, check, trap: `หาราคาต่อหน่วยของทั้งสองอย่างก่อน แล้วจึงคิดตามจำนวนที่ถาม`, stem: `${stem} ถ้าซื้อ${bill(e, f)} ต้องจ่ายกี่บาท`,
    slips: whole([f * x + e * y, () => `สลับราคากัน ที่จริง${s.a}${s.ua}ละ ${n(x)} บาท ${s.b}${s.ub}ละ ${n(y)} บาท`], [(e + f) * mean, () => `ใช้ราคาเฉลี่ย ${n(mean)} บาทกับทุกอย่าง แต่สองอย่างราคาไม่เท่ากัน`], [T1 - T2 > 0 ? T1 - T2 : T2 - T1, () => `เอาสองยอดมาลบกัน แต่จำนวนของที่เหลือไม่ใช่แบบที่ถาม`], [V + y, () => `คิด${s.b}เกินไป 1 ${s.ub}`], [V + x, () => `คิด${s.a}เกินไป 1 ${s.ua}`], [V - y, () => `คิด${s.b}ขาดไป 1 ${s.ub}`], [V - x, () => `คิด${s.a}ขาดไป 1 ${s.ua}`], [(e + f) * x, () => `คิดทุกชิ้นเป็นราคา${s.a}`], [(e + f) * y, () => `คิดทุกชิ้นเป็นราคา${s.b}`]),
    steps: [...steps, back, `ต้องจ่าย ${e === 1 ? '' : `${n(e)} × `}${n(x)} + ${f === 1 ? '' : `${n(f)} × `}${n(y)} = ${n(V)} บาท`],
  };
}, ['two-prices']);

// ---------------------------------------------------------------- numbers in a row

interface Line { gap: 1 | 2; from: readonly [number, number]; odd?: boolean; open: (k: string, total: string) => string; first: string; last: string; mid: string }
const LINES: readonly Line[] = [
  { gap: 1, from: [8, 180], open: (k, t) => `จำนวนเต็ม ${k} จำนวนที่เรียงติดกันรวมกันได้ ${t}`, first: 'จำนวนที่น้อยที่สุด', last: 'จำนวนที่มากที่สุด', mid: 'จำนวนที่อยู่ตรงกลาง' },
  { gap: 1, from: [12, 220], open: (k, t) => `เปิดหนังสือดูเลขหน้า ${k} หน้าที่เรียงติดกัน บวกเลขหน้าได้ ${t}`, first: 'เลขหน้าแรก', last: 'เลขหน้าสุดท้าย', mid: 'เลขหน้าตรงกลาง' },
  { gap: 1, from: [10, 95], open: (k, t) => `เพื่อน ${k} คนได้บัตรคิวเลขติดกัน เมื่อนำเลขคิวของทุกคนมาบวกกันได้ ${t}`, first: 'เลขคิวของคนแรก', last: 'เลขคิวของคนสุดท้าย', mid: 'เลขคิวของคนตรงกลาง' },
  { gap: 1, from: [2, 36], open: (k, t) => `ครอบครัวหนึ่งนั่ง ${k} ที่นั่งติดกันในโรงหนัง ที่นั่งแถวนี้มีเลขเรียงกันไปทีละหนึ่ง รวมเลขที่นั่งได้ ${t}`, first: 'เลขที่นั่งที่น้อยที่สุด', last: 'เลขที่นั่งที่มากที่สุด', mid: 'เลขที่นั่งตรงกลาง' },
  { gap: 1, from: [105, 480], open: (k, t) => `ใบเสร็จ ${k} ใบมีเลขที่เรียงติดกัน เมื่อนำเลขที่ของทุกใบมาบวกกันได้ ${t}`, first: 'เลขที่ของใบแรก', last: 'เลขที่ของใบสุดท้าย', mid: 'เลขที่ของใบตรงกลาง' },
  { gap: 1, from: [201, 224], open: (k, t) => `โรงแรมมีห้องพัก ${k} ห้องติดกันที่ใช้เลขเรียงกัน บวกเลขห้องได้ ${t}`, first: 'เลขห้องที่น้อยที่สุด', last: 'เลขห้องที่มากที่สุด', mid: 'เลขห้องตรงกลาง' },
  { gap: 2, from: [5, 110], odd: true, open: (k, t) => `จำนวนคี่ ${k} จำนวนที่เรียงติดกันรวมกันได้ ${t}`, first: 'จำนวนที่น้อยที่สุด', last: 'จำนวนที่มากที่สุด', mid: 'จำนวนที่อยู่ตรงกลาง' },
  { gap: 2, from: [5, 110], odd: false, open: (k, t) => `จำนวนคู่ ${k} จำนวนที่เรียงติดกันรวมกันได้ ${t}`, first: 'จำนวนที่น้อยที่สุด', last: 'จำนวนที่มากที่สุด', mid: 'จำนวนที่อยู่ตรงกลาง' },
  { gap: 2, from: [5, 70], odd: true, open: (k, t) => `บ้านฝั่งซ้ายของซอยใช้เลขคี่เรียงกันไป บ้าน ${k} หลังที่อยู่ติดกันมีเลขที่รวมกันได้ ${t}`, first: 'บ้านเลขที่น้อยที่สุด', last: 'บ้านเลขที่มากที่สุด', mid: 'บ้านเลขที่ตรงกลาง' },
  { gap: 2, from: [5, 70], odd: false, open: (k, t) => `ล็อกเกอร์แถวบนใช้เลขคู่เรียงกันไป ตู้ ${k} ตู้ที่อยู่ติดกันมีเลขรวมกันได้ ${t}`, first: 'เลขตู้ที่น้อยที่สุด', last: 'เลขตู้ที่มากที่สุด', mid: 'เลขตู้ตรงกลาง' },
];
const consecutive = balancedTemplate('math.consecutive-2', 'math-equation', [1, 2], (level) => (level === 1 ? (['last', 'first', 'mid'] as const) : (['last', 'first', 'ends'] as const)), (r, level, kind): Problem => {
  const s = r.pick(LINES.filter((l) => l.gap === level)), k = level === 1 ? 3 : r.pick([3, 4, 5, 5]), g = s.gap, v0 = r.int(...s.from), first = g === 1 ? v0 : 2 * v0 + (s.odd ? 1 : 0), last = first + g * (k - 1), total = (k * (first + last)) / 2, mean = total / k, list = Array.from({ length: k }, (_, i) => first + i * g), half = (g * (k - 1)) / 2;
  const value = kind === 'last' ? last : kind === 'first' ? first : kind === 'mid' ? mean : first + last, name = kind === 'last' ? s.last : kind === 'first' ? s.first : s.mid;
  const average = k % 2 === 1 ? `ตัวกลาง = ${n(total)} ÷ ${n(k)} = ${n(mean)}` : `ค่าเฉลี่ย = ${n(total)} ÷ ${n(k)} = ${n(mean)} อยู่กึ่งกลางระหว่างสองตัวกลาง`, proof = `ตรวจ: ${list.map(n).join(' + ')} = ${n(total)}`, wrong = (v: number): string => { const f = kind === 'last' ? v - g * (k - 1) : kind === 'first' ? v : v - half; return `ถ้าเป็น ${n(v)} ผลรวมจะได้ ${n(k * f + (g * k * (k - 1)) / 2)} ไม่ใช่ ${n(total)}`; };
  const base = { pattern: 'math.consecutive', value, show: n, check: list.reduce((a, b) => a + b, 0) === total };
  if (kind === 'ends') return {
    ...base, stem: `${s.open(n(k), n(total))} ${s.first}กับ${s.last}รวมกันได้เท่าใด`, trap: `ตัวน้อยสุดกับตัวมากสุดรวมกันเป็น 2 เท่าของค่าเฉลี่ย`, slips: whole([total - first - last, () => `นี่คือผลรวมของตัวที่เหลือ ไม่ใช่สองตัวริม`], [mean, () => `${n(mean)} คือค่าเฉลี่ย สองตัวรวมกันต้องคูณ 2`], [2 * mean + g, () => `ได้ ${n(2 * mean)} แล้วบวก ${n(g)} เกินมา`], [2 * mean - g, () => `ได้ ${n(2 * mean)} แล้วลบ ${n(g)} เกินมา`], [2 * last, () => `ใช้ตัวมากสุด ${n(last)} สองครั้ง`], [2 * first, () => `ใช้ตัวน้อยสุด ${n(first)} สองครั้ง`], [last - first, () => `เอาสองตัวมาลบกัน โจทย์ถามผลรวม`]), steps: [average, `ตัวน้อยสุด ${n(mean)} − ${n(half)} = ${n(first)} ตัวมากสุด ${n(mean)} + ${n(half)} = ${n(last)}`, `รวมกัน ${n(first)} + ${n(last)} = ${n(first + last)}`],
  };
  const move = kind === 'last' ? half : kind === 'first' ? -half : 0;
  return {
    ...base, stem: `${s.open(n(k), n(total))} ${name}คือเท่าใด`, trap: kind === 'mid' ? `หาร ${n(k)} แล้วได้ตัวกลางเลย ไม่ต้องบวกหรือลบอีก` : `หาร ${n(k)} แล้วได้${k % 2 === 1 ? 'ตัวกลาง' : 'ค่าเฉลี่ย'} ${n(mean)} ยังไม่ใช่ตัวที่ถาม`,
    slips: whole([kind === 'mid' ? last : mean, () => (kind === 'mid' ? `นี่คือตัวที่มากที่สุด` : `${n(mean)} คือ${k % 2 === 1 ? 'ตัวกลาง' : 'ค่าเฉลี่ย'} ยังต้อง${kind === 'last' ? 'บวก' : 'ลบ'} ${n(half)}`)], [kind === 'first' ? last : first, () => `นี่คือตัวที่${kind === 'first' ? 'มากที่สุด' : 'น้อยที่สุด'}`], [value + g, () => wrong(value + g)], [value - g, () => wrong(value - g)], [g === 2 && kind !== 'mid' ? mean + move / 2 : NaN, () => `ขยับทีละ 1 แต่เลข${s.odd ? 'คี่' : 'คู่'}ห่างกันทีละ 2`], [total / (k - 1), () => `หารด้วย ${n(k - 1)} แต่มี ${n(k)} จำนวน`], [total / (k + 1), () => `หารด้วย ${n(k + 1)} แต่มี ${n(k)} จำนวน`], [value + 2 * g, () => wrong(value + 2 * g)], [value - 2 * g, () => wrong(value - 2 * g)], [value + 3 * g, () => wrong(value + 3 * g)], [value - 3 * g, () => wrong(value - 3 * g)], [(total + (k - 1) * g) / k, () => `บวก ${n((k - 1) * g)} ก่อนหาร แต่ต้องหารให้ได้ตัวกลางก่อน`]),
    steps: [average, ...(kind === 'mid' ? [] : [`${name} = ${n(mean)} ${kind === 'last' ? '+' : '−'} ${n(half)} = ${n(value)}`]), proof],
  };
}, ['consecutive']);

export const classicEquation: Template[] = [headsLegs, ages, twoPrices, consecutive];
