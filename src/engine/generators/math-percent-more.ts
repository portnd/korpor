import type { Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { about, addSlips, balancedTemplate, close, gcd, inPercent, inUnit, n, NAMES, need, oneStyle, rateText, reduced, subSlips, tableSlips, weight, type Problem, type Slip } from './problem.ts';

type Pair = readonly [number, number];
const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);
const product = (list: readonly number[]): number => list.reduce((a, b) => a * b, 1);

// ---------------------------------------------------------------- part of a whole

/** One setting, worded so that every question about the part, the rest and the whole can be built from it. */
interface Share { unit: string; from: number; to: number; step: number; whole: (v: string) => string; did: string; of: string; rest: string; tail?: string; open: string; askWhole: string; /** The largest believable part. */ most?: number }
const shares = (name: string): Share[] => [
  { unit: 'หน้า', from: 40, to: 480, step: 4, whole: (v) => `หนังสือเล่มหนึ่งมี ${v} หน้า`, did: 'อ่านไปแล้ว', of: 'ของทั้งเล่ม', rest: 'ยังไม่ได้อ่านอีก', open: `${name}อ่านหนังสือไปแล้ว`, askWhole: 'หนังสือเล่มนี้มีกี่หน้า' },
  { unit: 'บาท', from: 9000, to: 40000, step: 400, most: 0.4, whole: (v) => `${name}ได้เงินเดือน ${v} บาท`, did: 'เก็บออม', of: 'ของเงินเดือน', rest: 'เหลือไว้ใช้', open: `${name}เก็บออมเดือนละ`, askWhole: `${name}ได้เงินเดือนกี่บาท` },
  { unit: 'คน', from: 20, to: 480, step: 4, whole: (v) => `สำนักงานแห่งหนึ่งมีเจ้าหน้าที่ ${v} คน`, did: 'เป็นผู้หญิง', of: 'ของทั้งหมด', rest: 'เป็นผู้ชาย', open: 'สำนักงานแห่งหนึ่งมีเจ้าหน้าที่ผู้หญิง', askWhole: 'สำนักงานนี้มีเจ้าหน้าที่ทั้งหมดกี่คน' },
  { unit: 'เมตร', from: 200, to: 6000, step: 40, whole: (v) => `ถนนสายหนึ่งยาว ${v} เมตร`, did: 'ซ่อมเสร็จแล้ว', of: 'ของทั้งสาย', rest: 'ยังต้องซ่อมอีก', open: 'ช่างซ่อมถนนสายหนึ่งเสร็จแล้ว', askWhole: 'ถนนสายนี้ยาวกี่เมตร' },
  { unit: 'ลิตร', from: 40, to: 900, step: 10, whole: (v) => `ถังใบหนึ่งจุน้ำได้ ${v} ลิตร`, did: 'มีน้ำอยู่แล้ว', of: 'ของความจุถัง', rest: 'ต้องเติมอีก', tail: 'จึงจะเต็มถัง', open: 'ถังใบหนึ่งมีน้ำอยู่', askWhole: 'ถังใบนี้จุน้ำได้กี่ลิตร' },
  { unit: 'ผล', from: 40, to: 600, step: 10, whole: (v) => `แม่ค้ามีส้ม ${v} ผล`, did: 'ขายไปแล้ว', of: 'ของทั้งหมด', rest: 'ยังเหลือ', open: 'แม่ค้าขายส้มไปแล้ว', askWhole: 'เดิมแม่ค้ามีส้มกี่ผล' },
  { unit: 'ตารางวา', from: 80, to: 800, step: 20, whole: (v) => `ที่ดินแปลงหนึ่งมี ${v} ตารางวา`, did: 'ใช้ปลูกผัก', of: 'ของทั้งแปลง', rest: 'ไม่ได้ปลูกผัก', open: 'ที่ดินแปลงหนึ่งใช้ปลูกผัก', askWhole: 'ที่ดินแปลงนี้มีกี่ตารางวา' },
  { unit: 'คน', from: 20, to: 400, step: 10, whole: (v) => `โครงการอบรมรับได้ ${v} คน`, did: 'มีคนสมัครแล้ว', of: 'ของจำนวนที่รับ', rest: 'ยังรับได้อีก', open: 'โครงการอบรมแห่งหนึ่งมีคนสมัครแล้ว', askWhole: 'โครงการนี้รับได้ทั้งหมดกี่คน' },
  { unit: 'ข้อ', from: 20, to: 120, step: 4, whole: (v) => `ข้อสอบชุดหนึ่งมี ${v} ข้อ ${name}ทำครบทุกข้อ`, did: 'ทำถูก', of: 'ของทั้งหมด', rest: 'ทำผิด', open: `${name}ทำข้อสอบถูก`, askWhole: 'ข้อสอบชุดนี้มีกี่ข้อ' },
];
const wholeOf = (r: Rng, s: Share): number => r.int(Math.ceil(s.from / s.step), Math.floor(s.to / s.step)) * s.step;

const partOf = balancedTemplate('math.part-of', 'math-percent', [1, 2], (level) => (level === 1 ? (['part', 'left', 'percent'] as const) : (['part', 'left', 'percent', 'rest', 'fraction', 'whole'] as const)), (r, level, asked): Problem => {
  const s = r.pick(shares(r.pick(NAMES))), whole = wholeOf(r, s), tail = s.tail ?? '', show = inUnit(s.unit);
  need(weight(whole) <= 2);
  const kind = asked === 'rest' ? 'percent' : asked;
  if (kind === 'percent') {
    const share = r.pick(level === 1 ? [10, 20, 25, 30, 40, 50, 60, 75] : [5, 12.5, 15, 35, 37.5, 45, 55, 60, 62.5, 65, 70, 80, 85]);
    const part = (whole * share) / 100, left = whole - part, flip = asked === 'rest', value = flip ? 100 - share : share;
    need(Number.isInteger(part) && (level === 2 || whole % 20 === 0) && share <= 100 * (s.most ?? 1));
    const below = (list: Slip[]): Slip[] => list.filter((x) => x.value < 100);
    const top = flip ? left : part;
    return {
      pattern: 'math.part-of-percent', value, show: inPercent, apart: 2,
      stem: `${s.whole(n(whole))} ${s.did} ${n(part)} ${s.unit} ${flip ? `${s.rest}ร้อยละเท่าไร` : 'คิดเป็นร้อยละเท่าไร'}${s.of}${flip ? tail : ''}`,
      slips: below([
        { value: 100 - value, why: `นี่คือร้อยละของอีกส่วนหนึ่ง คือ ${n(whole - top)} ${s.unit}จาก ${n(whole)} ${s.unit}` },
        { value: top, why: `${n(top)} คือจำนวน${s.unit} ยังไม่ได้เทียบเป็นส่วนของ 100` },
        { value: (top / (whole - top)) * 100, why: `เอา ${n(top)} ไปหารด้วยอีกส่วนหนึ่งคือ ${n(whole - top)} ที่จริงต้องหารด้วยทั้งหมด ${n(whole)}` },
        { value: whole - top, why: `${n(whole - top)} คือจำนวน${s.unit}ของอีกส่วนหนึ่ง ไม่ใช่ร้อยละ` },
        { value: whole / top, why: `หารกลับด้าน เอา ${n(whole)} ÷ ${n(top)}` },
        { value: whole / gcd(top, whole), why: `เห็นเศษส่วน ${reduced(top, whole)} แล้วอ่านตัวล่างเป็นร้อยละ` },
        { value: (100 * top) / gcd(top, whole) / 10, why: `ตัดทอนได้ ${reduced(top, whole)} แล้วคิดว่าตัวล่างเป็น 10` },
      ]),
      steps: [
        ...(flip ? [`หาอีกส่วนก่อน: ${n(whole)} − ${n(part)} = ${n(left)} ${s.unit}`] : []),
        `เขียนเป็นส่วนของทั้งหมด: ${n(top)}/${n(whole)}${gcd(top, whole) > 1 ? ` ตัดทอนได้ ${reduced(top, whole)}` : ''}`,
        `ทำให้เป็นส่วนของ 100: ${reduced(top, whole)} × 100 = ${n(value)} จึงเป็น ${n(value)}%`,
      ],
      trap: flip ? `โจทย์ให้ส่วนหนึ่งมา แต่ถามอีกส่วนหนึ่ง ต้องลบจาก ${n(whole)} ก่อน` : `ตัวหารคือทั้งหมด ${n(whole)} ไม่ใช่ส่วนที่เหลือ`,
      check: close((whole * value) / 100, top) && part + left === whole,
    };
  }
  const q = r.int(2, level === 1 ? 5 : 10), p = level === 1 && r.chance(0.5) ? 1 : r.int(1, q - 1);
  need(gcd(p, q) === 1 && whole % q === 0 && (level === 1 || p > 1) && p / q <= (s.most ?? 1));
  const part = (whole / q) * p, one = whole / q, frac = `${n(p)}/${n(q)}`;
  if (kind === 'fraction') {
    const flip = r.chance(0.4), top = flip ? q - p : p, other = q - top, k = one;
    const f = (a: number, b: number, why: string): Slip => ({ value: a / b, text: reduced(a, b), why });
    const total = `${n(top * k)}/${n(whole)}`;
    return {
      pattern: 'math.part-of-fraction', value: top / q, text: `${n(top)}/${n(q)}`, show: n,
      stem: `${s.whole(n(whole))} ${s.did} ${n(part)} ${s.unit} ${flip ? s.rest : ''}คิดเป็นเศษส่วนเท่าไร${s.of}${flip ? tail : ''}`,
      slips: [
        f(other, q, `นี่คืออีกส่วนหนึ่ง ${n(other * k)} ${s.unit}จาก ${n(whole)} ${s.unit}`),
        f(Math.min(top, other), Math.max(top, other), `เอาสองส่วนมาเทียบกันเอง ตัวล่างต้องเป็นทั้งหมด ${n(whole)} ${s.unit}`),
        f(top, q + top, `เอา ${n(top * k)} ไปรวมกับ ${n(whole)} เป็นตัวล่างอีก ทั้งที่ ${n(whole)} คือทั้งหมดอยู่แล้ว`),
        ...(top + 1 < q ? [f(top + 1, q, `ตัวบนต้องเป็น ${n(top * k)} ÷ ${n(k)} = ${n(top)} ไม่ใช่ ${n(top + 1)}`)] : []),
        ...(top > 1 ? [f(top - 1, q, `ตัวบนต้องเป็น ${n(top * k)} ÷ ${n(k)} = ${n(top)} ไม่ใช่ ${n(top - 1)}`)] : []),
        f(top, q + 1, `ตัวล่างต้องเป็น ${n(whole)} ÷ ${n(k)} = ${n(q)} ไม่ใช่ ${n(q + 1)}`),
      ],
      steps: [
        ...(flip ? [`หาอีกส่วนก่อน: ${n(whole)} − ${n(part)} = ${n(top * k)} ${s.unit}`] : []),
        `ตัวบนคือส่วนที่ถาม ตัวล่างคือทั้งหมด: ${total}`,
        `หารทั้งบนและล่างด้วย ${n(k)} ได้ ${n(top)}/${n(q)}`,
      ],
      trap: `ตัวล่างคือทั้งหมด ${n(whole)} ${s.unit} ไม่ใช่ส่วนที่เหลือ`,
      check: top * whole === (flip ? whole - part : part) * q,
    };
  }
  if (kind === 'whole') return {
    pattern: 'math.part-of-whole', value: whole, show,
    stem: `${s.open} ${n(part)} ${s.unit} คิดเป็น ${frac} ${s.of} ${s.askWhole}`,
    slips: [
      { value: (part * p) / q, why: `เอา ${frac} ไปคูณ ${n(part)} แต่ ${n(part)} เป็นส่วนหนึ่งของทั้งหมดแล้ว ไม่ใช่ทั้งหมด` },
      { value: part * q, why: `คูณ ${n(q)} เลย โดยลืมหารด้วย ${n(p)} ก่อน` },
      { value: whole - part, why: 'นี่คือส่วนที่เหลือ ยังไม่ใช่ทั้งหมด' },
      { value: whole + part, why: `นับ ${n(part)} ซ้ำสองครั้ง` },
      { value: part + (part * p) / q, why: `เอา ${frac} ของ ${n(part)} มาบวกเพิ่ม ทั้งที่ ${frac} คิดจากทั้งหมด` },
      { value: one, why: `นี่คือ 1 ส่วน ทั้งหมดมี ${n(q)} ส่วน` },
      { value: 2 * part, why: `คิดว่าอีกส่วนหนึ่งเท่ากับ ${n(part)} แต่ ${frac} ไม่ใช่ครึ่งหนึ่ง` },
      { value: one * (q + 1), why: `คูณเกินไปหนึ่งส่วน ทั้งหมดมี ${n(q)} ส่วน ไม่ใช่ ${n(q + 1)} ส่วน` },
      { value: one * (q - 1), why: `คูณขาดไปหนึ่งส่วน ทั้งหมดมี ${n(q)} ส่วน ไม่ใช่ ${n(q - 1)} ส่วน` },
      { value: one * (p + q), why: `เอา ${n(p)} + ${n(q)} = ${n(p + q)} ส่วนไปคูณ แต่ ${n(p)} ส่วนรวมอยู่ใน ${n(q)} ส่วนแล้ว` },
    ],
    steps: [`${n(part)} ${s.unit}คือ ${n(p)} ส่วน จากทั้งหมด ${n(q)} ส่วน`, `1 ส่วน = ${n(part)} ÷ ${n(p)} = ${n(one)} ${s.unit}`, `ทั้งหมด ${n(q)} ส่วน = ${n(one)} × ${n(q)} = ${n(whole)} ${s.unit}`],
    trap: `${n(part)} คือส่วนหนึ่ง ไม่ใช่ทั้งหมด จึงเอา ${frac} ไปคูณไม่ได้`,
    check: close(whole * p, part * q) && whole > part,
  };
  const flip = kind === 'left', value = flip ? whole - part : part, top = flip ? q - p : p;
  return {
    pattern: 'math.part-of-amount', value, show,
    stem: `${s.whole(n(whole))} ${s.did} ${frac} ${s.of} ${flip ? s.rest : s.did}กี่${s.unit}${flip ? tail : ''}`,
    slips: [
      { value: whole - value, why: flip ? `นี่คือ ${frac} ของทั้งหมด โจทย์ถามอีกส่วนหนึ่ง` : 'นี่คืออีกส่วนหนึ่ง โจทย์ไม่ได้ถาม' },
      ...(top > 1 ? [{ value: one, why: `นี่คือ 1 ส่วนจาก ${n(q)} ส่วน โจทย์ถาม ${n(top)} ส่วน` }, { value: whole / top, why: `เอา ${n(whole)} ไปหารด้วย ${n(top)} ที่จริงต้องแบ่งเป็น ${n(q)} ส่วนตามตัวล่าง` }] : []),
      { value: (whole * top) / (p + q), why: `แบ่งเป็น ${n(p)} + ${n(q)} = ${n(p + q)} ส่วน แต่ตัวล่าง ${n(q)} คือจำนวนส่วนทั้งหมดอยู่แล้ว` },
      ...(top + 1 < q ? [{ value: one * (top + 1), why: `นับเกินไป 1 ส่วน ต้องเอาแค่ ${n(top)} ส่วน` }] : []),
      { value: (whole * top) / (q - 1), why: `แบ่ง ${n(whole)} เป็น ${n(q - 1)} ส่วน แต่ตัวล่างบอกว่า ${n(q)} ส่วน` },
      ...(p === 1 && !flip ? [{ value: (whole * q) / 100, why: `อ่าน ${frac} เป็น ${n(q)}% แต่ ${frac} คือ 1 ใน ${n(q)} ส่วน` }] : []),
      ...(top > 2 ? [{ value: one * (top - 1), why: `นับขาดไป 1 ส่วน ต้องเอา ${n(top)} ส่วน` }] : []),
    ],
    steps: [
      `แบ่ง ${n(whole)} ${s.unit}เป็น ${n(q)} ส่วนเท่ากัน ได้ส่วนละ ${n(whole)} ÷ ${n(q)} = ${n(one)} ${s.unit}`,
      ...(flip ? [`${s.did} ${n(p)} ส่วน จึงเหลืออีก ${n(q)} − ${n(p)} = ${n(top)} ส่วน`] : []),
      top === 1 ? `1 ส่วนคือ ${n(value)} ${s.unit}` : `${n(top)} ส่วนคือ ${n(one)} × ${n(top)} = ${n(value)} ${s.unit}`,
    ],
    trap: flip ? `${frac} คือส่วนที่โจทย์บอกมา แต่โจทย์ถามอีกส่วนหนึ่ง` : `ตัวล่าง ${n(q)} บอกว่าแบ่งเป็นกี่ส่วน ตัวบน ${n(p)} บอกว่าเอามากี่ส่วน`,
    check: close((whole * top) / q, value) && close(value / whole, flip ? 1 - p / q : p / q),
  };
}, ['part-of-amount', 'part-of-percent', 'part-of-fraction', 'part-of-whole']);

// ---------------------------------------------------------------- one change forwards

/** Things with the prices they are believably bought at, in hundreds of baht. */
type Good = readonly [name: string, low: number, high: number];
const GOODS: readonly Good[] = [['เครื่องพิมพ์', 20, 90], ['โต๊ะทำงาน', 12, 80], ['พัดลม', 5, 20], ['กระเป๋าเดินทาง', 8, 50], ['ตู้เก็บเอกสาร', 15, 70], ['รองเท้ากีฬา', 6, 45], ['หม้อหุงข้าว', 5, 25], ['จักรยาน', 18, 90], ['นาฬิกาข้อมือ', 5, 60], ['โทรทัศน์', 40, 200]];
/** `rates` limits the percents that are believable in this setting. `grid` is [step, how many steps at most]. */
interface Change { unit: string; grid: Pair; least?: number; rates?: readonly number[]; tell: (c: string, p: string) => string; total: string; amount: string }
const rises = (name: string, [goods, low, high]: Good): Change[] => [
  { unit: 'บาท', grid: [100, high], least: low * 100, tell: (c, p) => `${name}ซื้อ${goods}มาราคา ${c} บาท ต้องการขายให้ได้กำไร${p}`, total: 'ต้องขายราคากี่บาท', amount: 'ต้องได้กำไรกี่บาท' },
  { unit: 'บาท', grid: [1000, 40], least: 9000, rates: [3, 5, 6, 7, 8, 10], tell: (c, p) => `${name}ได้เงินเดือน ${c} บาท ปีหน้าจะได้เงินเดือนเพิ่มขึ้น${p}`, total: 'เงินเดือนใหม่เป็นกี่บาท', amount: 'จะได้เพิ่มเดือนละกี่บาท' },
  { unit: 'บาท', grid: [20, 100], least: 120, rates: [5, 10], tell: (c, p) => `ค่าอาหารมื้อหนึ่งเป็นเงิน ${c} บาท ร้านคิดค่าบริการเพิ่มอีก${p}`, total: 'ต้องจ่ายรวมกี่บาท', amount: 'ค่าบริการเป็นเงินกี่บาท' },
  { unit: 'บาท', grid: [100, high], least: low * 100, rates: [7], tell: (c, p) => `${goods}ราคา ${c} บาท ยังไม่รวมภาษีมูลค่าเพิ่ม${p}`, total: 'รวมภาษีแล้วต้องจ่ายกี่บาท', amount: 'ภาษีเป็นเงินกี่บาท' },
  { unit: 'คน', grid: [20, 100], least: 100, tell: (c, p) => `ปีที่แล้วห้องสมุดแห่งหนึ่งมีสมาชิก ${c} คน ปีนี้สมาชิกเพิ่มขึ้น${p}`, total: 'ปีนี้มีสมาชิกกี่คน', amount: 'ปีนี้มีสมาชิกเพิ่มขึ้นกี่คน' },
  { unit: 'บาท', grid: [500, 20], least: 2000, rates: [5, 6, 8, 10, 12, 15, 20], tell: (c, p) => `${name}เช่าบ้านเดือนละ ${c} บาท เจ้าของบ้านจะขึ้นค่าเช่า${p}`, total: 'ค่าเช่าใหม่เดือนละกี่บาท', amount: 'ต้องจ่ายเพิ่มเดือนละกี่บาท' },
  { unit: 'กิโลกรัม', grid: [100, 90], least: 500, tell: (c, p) => `ปีก่อนสวนแห่งหนึ่งเก็บมะม่วงได้ ${c} กิโลกรัม ปีนี้เก็บได้มากขึ้น${p}`, total: 'ปีนี้เก็บมะม่วงได้กี่กิโลกรัม', amount: 'ปีนี้เก็บได้มากกว่าปีก่อนกี่กิโลกรัม' },
];
const falls = (name: string, [goods, low, high]: Good): Change[] => [
  { unit: 'บาท', grid: [100, high], least: low * 100, rates: [3, 5, 6, 8, 10, 12, 15, 20, 25, 30], tell: (c, p) => `${name}ซื้อ${goods}มาราคา ${c} บาท ขายต่อแล้วขาดทุน${p}`, total: 'ขายไปราคากี่บาท', amount: 'ขาดทุนกี่บาท' },
  { unit: 'บาท', grid: [100, 50], least: 500, rates: [3, 5, 6, 7, 8, 10, 12, 15, 20, 25, 30], tell: (c, p) => `เดือนก่อนบ้านของ${name}จ่ายค่าไฟ ${c} บาท เดือนนี้ค่าไฟลดลง${p}`, total: 'เดือนนี้จ่ายค่าไฟกี่บาท', amount: 'เดือนนี้จ่ายน้อยลงกี่บาท' },
  { unit: 'บาท', grid: [20, 50], least: 160, rates: [5, 10, 15, 20, 25, 30, 35, 50], tell: (c, p) => `ตั๋วรถทัวร์ราคา ${c} บาท ผู้สูงอายุได้ลด${p}`, total: 'ผู้สูงอายุต้องจ่ายกี่บาท', amount: 'ผู้สูงอายุได้ลดกี่บาท' },
  { unit: 'ลิตร', grid: [100, 90], least: 1000, rates: [3, 5, 6, 7, 8, 10, 12, 15, 20, 25, 30], tell: (c, p) => `โรงงานแห่งหนึ่งเคยใช้น้ำวันละ ${c} ลิตร หลังซ่อมท่อแล้วใช้น้ำน้อยลง${p}`, total: 'หลังซ่อมท่อใช้น้ำวันละกี่ลิตร', amount: 'ประหยัดน้ำได้วันละกี่ลิตร' },
  { unit: 'คน', grid: [20, 90], least: 200, rates: [3, 5, 6, 7, 8, 10, 12, 15, 20, 25], tell: (c, p) => `ปีที่แล้วโรงเรียนแห่งหนึ่งมีนักเรียน ${c} คน ปีนี้นักเรียนลดลง${p}`, total: 'ปีนี้มีนักเรียนกี่คน', amount: 'ปีนี้นักเรียนลดลงกี่คน' },
  { unit: 'บาท', grid: [10000, 90], least: 50000, tell: (c, p) => `โครงการหนึ่งของบไว้ ${c} บาท แต่ถูกตัดงบ${p}`, total: 'เหลืองบกี่บาท', amount: 'ถูกตัดงบไปกี่บาท' },
];

const raise = balancedTemplate('math.raise', 'math-percent', [1, 2], () => ['up', 'up', 'down', 'down', 'amount'] as const, (r, level, kind): Problem => {
  const amount = kind === 'amount', up = amount ? r.chance(0.5) : kind === 'up', t = r.pick((up ? rises : falls)(r.pick(NAMES), r.pick(GOODS)));
  const p = r.pick(level === 1 ? [5, 10, 20, 25, 30, 50] : [3, 6, 7, 8, 12, 15, 35, 40]), base = t.grid[0] * r.int(2, t.grid[1]);
  need((t.rates ?? [p]).includes(p) && base >= (t.least ?? 60) && weight(base) <= 2);
  const change = (base * p) / 100, total = up ? base + change : base - change, sign = up ? '+' : '−', way = up ? 100 + p : 100 - p;
  need(Number.isInteger(change) && (level === 2 || base % 100 === 0 || base < 1000));
  const value = amount ? change : total, dir = up ? 1 : -1;
  const asBaht = { value: base + dir * p, why: `เอา ${n(p)} ไป${up ? 'บวก' : 'ลบ'}ตรง ๆ แต่ ${n(p)}% ของ ${n(base)} คือ ${n(change)} ${t.unit}` };
  const point = p < 10 ? change * 10 : change / 10, misread = p < 10 ? p * 10 : p / 10;
  return {
    pattern: amount ? 'math.raise-amount' : up ? 'math.raise-up' : 'math.raise-down', value, show: inUnit(t.unit),
    stem: `${t.tell(n(base), rateText(r, p))} ${amount ? t.amount : t.total}`,
    slips: amount ? [
      { value: total, why: `นี่คือยอดหลัง${up ? 'เพิ่ม' : 'ลด'}แล้ว โจทย์ถามเฉพาะส่วนที่${up ? 'เพิ่ม' : 'ลด'}` },
      { value: point, why: `เลื่อนจุดทศนิยมผิดไปหนึ่งหลัก ได้ ${n(misread)}% แทน ${n(p)}%` },
      { value: base / p, why: `เอา ${n(base)} ÷ ${n(p)} แต่ ${n(p)}% คือคูณ ${n(p)} แล้วหาร 100` },
      { value: p, why: `${n(p)} คือเปอร์เซ็นต์ ยังไม่ได้คิดเป็น${t.unit}` },
      { value: 2 * change, why: `คิดเป็น ${n(2 * p)}% มากเป็นสองเท่าของที่โจทย์บอก` },
      { value: change / 2, why: `คิดเป็น ${n(p / 2)}% ขาดไปครึ่งหนึ่ง` },
      { value: base - dir * change, why: `คิดถูกว่า ${n(p)}% คือ ${n(change)} แต่เอาไป${up ? 'ลบ' : 'บวก'} โจทย์ถามแค่ ${n(change)}` },
    ] : [
      { value: change, why: `นี่คือส่วนที่${up ? 'เพิ่ม' : 'ลด'}อย่างเดียว ต้องเอาไป${up ? 'บวกกับ' : 'ลบออกจาก'} ${n(base)}` },
      asBaht,
      { value: base - dir * change, why: `${up ? 'ลบแทนที่จะบวก' : 'บวกแทนที่จะลบ'} ${n(change)} ${t.unit}` },
      { value: base + dir * point, why: `เลื่อนจุดทศนิยมผิดไปหนึ่งหลัก คิดเป็น ${n(misread)}% แทน ${n(p)}%` },
      { value: base + (dir * base) / p, why: `คิด ${n(p)}% เป็น ${n(base)} ÷ ${n(p)} ที่จริงต้องคูณ ${n(p)} แล้วหาร 100` },
      { value: base + dir * 2 * change, why: `${up ? 'บวก' : 'ลบ'} ${n(change)} ซ้ำสองครั้ง` },
    ],
    steps: amount
      ? [`${n(p)}% คือ ${n(p)} ใน 100 ส่วน`, `${n(p)}% ของ ${n(base)} คือ ${n(base)} × ${n(p)}/100 = ${n(change)} ${t.unit}`]
      : [`${n(p)}% ของ ${n(base)} คือ ${n(base)} × ${n(p)}/100 = ${n(change)} ${t.unit}`, `${n(base)} ${sign} ${n(change)} = ${n(total)} ${t.unit}`, `คิดรวดเดียวก็ได้: ${n(base)} × ${n(way)}/100 = ${n(total)} ${t.unit}`],
    trap: amount ? `โจทย์ถามเฉพาะส่วนที่${up ? 'เพิ่ม' : 'ลด'} ไม่ใช่ยอดใหม่` : `โจทย์ถามยอดใหม่ ไม่ใช่แค่ ${n(change)} ${t.unit}ที่${up ? 'เพิ่มขึ้น' : 'ลดลง'}`,
    check: close((base * way) / 100, total) && close(Math.abs(total - base), change),
  };
}, ['raise-up', 'raise-down', 'raise-amount']);

// ---------------------------------------------------------------- profit as a percent of cost

const gainText = (v: number): string => `${v > 0 ? 'กำไร' : 'ขาดทุน'} ${n(Math.abs(v))}%`;
/** Single sales: what was paid in one or two parts, and what came back. */
const sales = (name: string, [goods, low, high]: Good): { /** For each part of the cost: step, and the fewest and most steps. */ paid: readonly (readonly [number, number, number])[]; /** The second part is at most this share of the first. */ small?: number; tell: (c: string[], s: string) => string; two?: string }[] => [
  { paid: [[100, low, high]], tell: ([c = ''], s) => `${name}ซื้อ${goods}มา ${c} บาท แล้วขายไป ${s} บาท` },
  { paid: [[2, 3, 25]], tell: ([c = ''], s) => `ร้านขนมทำขนมขาย ต้นทุนชิ้นละ ${c} บาท ขายชิ้นละ ${s} บาท` },
  { paid: [[20, 4, 20]], tell: ([c = ''], s) => `ร้านหนังสือรับหนังสือมาเล่มละ ${c} บาท ขายเล่มละ ${s} บาท` },
  { paid: [[50000, 4, 40]], tell: ([c = ''], s) => `${name}ซื้อที่ดินมาราคา ${c} บาท หลายปีต่อมาขายได้ ${s} บาท` },
  { paid: [[500, 14, 60], [100, 5, 50]], small: 0.35, two: 'ค่าซ่อม', tell: ([c = '', d = ''], s) => `${name}ซื้อจักรยานยนต์เก่ามา ${c} บาท จ่ายค่าซ่อมอีก ${d} บาท แล้วขายไป ${s} บาท` },
  { paid: [[500, 4, 20], [100, 3, 20]], small: 0.5, two: 'ค่าเช่าที่', tell: ([c = '', d = ''], s) => `${name}ออกร้านในงานวัด ลงทุนค่าของ ${c} บาท ค่าเช่าที่ ${d} บาท ขายได้เงินทั้งหมด ${s} บาท` },
  { paid: [[100, 15, 70], [50, 8, 30]], small: 0.5, two: 'ค่าเปลี่ยนหน้าจอ', tell: ([c = '', d = ''], s) => `${name}ซื้อโทรศัพท์มือสองมา ${c} บาท เสียค่าเปลี่ยนหน้าจอ ${d} บาท แล้วขายต่อได้ ${s} บาท` },
  { paid: [[100, low, high], [50, 1, 8]], small: 0.15, two: 'ค่าส่ง', tell: ([c = '', d = ''], s) => `${name}สั่ง${goods}มาขาย ราคา ${c} บาท ค่าส่ง ${d} บาท ขายได้ ${s} บาท` },
];
/** Lots: many bought, some lost or sold cheaper. `each` is the cost of one, in steps. */
const lots = (name: string): { count: Pair; each: readonly number[]; unit: string; buy: (k: string) => string; lost: (b: string) => string; noun: string }[] => [
  { count: [20, 10], each: [2, 3, 4, 5], unit: 'ฟอง', noun: 'ไข่', buy: (k) => `แม่ค้าซื้อไข่มา ${k} ฟอง`, lost: (b) => `ไข่แตก ${b} ฟอง` },
  { count: [10, 10], each: [20, 25, 30, 40, 50, 60], unit: 'ใบ', noun: 'แก้ว', buy: (k) => `ร้านค้ารับแก้วมา ${k} ใบ`, lost: (b) => `ขนส่งแล้วแตก ${b} ใบ` },
  { count: [10, 12], each: [20, 24, 25, 30, 40], unit: 'กิโลกรัม', noun: 'ส้ม', buy: (k) => `พ่อค้าซื้อส้มมา ${k} กิโลกรัม`, lost: (b) => `ส้มเน่า ${b} กิโลกรัม` },
  { count: [10, 12], each: [12, 15, 20, 25, 30, 40], unit: 'ต้น', noun: 'ต้นกล้า', buy: (k) => `${name}ซื้อต้นกล้ามา ${k} ต้น`, lost: (b) => `ต้นกล้าตาย ${b} ต้น` },
  { count: [10, 10], each: [8, 10, 12, 15, 20], unit: 'เล่ม', noun: 'สมุด', buy: (k) => `ร้านเครื่องเขียนซื้อสมุดมา ${k} เล่ม`, lost: (b) => `แจกฟรี ${b} เล่ม` },
  { count: [10, 8], each: [60, 80, 100, 120, 150], unit: 'ตัว', noun: 'เสื้อ', buy: (k) => `${name}ซื้อเสื้อมาขาย ${k} ตัว`, lost: (b) => `เสื้อมีตำหนิจนขายไม่ได้ ${b} ตัว` },
];

const profitRate = balancedTemplate('math.profit-rate', 'math-percent', [2, 3], (level) => (level === 2 ? (['one', 'one', 'baht'] as const) : (['one', 'lot', 'lot', 'prices'] as const)), (r, level, kind): Problem => {
  const name = r.pick(NAMES), open = level === 3 && r.chance(0.5);
  /** Rates a little off or half as large, each with the amount it would give. */
  const nearby = (cost: number, diff: number): Slip[] => [size / 2, size - 5, size - 10, size + 5].filter((v) => v > 0).map((v) => ({ value: Math.sign(rate) * v, why: `ลองคิดกลับ: ${n(v)}% ของ ${n(cost)} คือ ${n((cost * v) / 100)} บาท ไม่ใช่ ${n(Math.abs(diff))} บาท` }));
  const rate = r.chance(0.65) ? r.pick([5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 50, 60]) : -r.pick([4, 5, 8, 10, 12, 15, 20, 25, 30]);
  const word = rate > 0 ? 'กำไร' : 'ขาดทุน', size = Math.abs(rate);
  /** Open questions print the direction in the choices; the others ask for the size only. */
  const ask = (pattern: string, stem: string, slips: Slip[], rest: Pick<Problem, 'steps' | 'trap' | 'check'>): Problem => ({
    pattern, ...rest, apart: 2,
    stem: `${stem} ${open ? 'ได้กำไรหรือขาดทุนร้อยละเท่าไร' : `${rate > 0 ? 'ได้กำไร' : 'ขาดทุน'}ร้อยละเท่าไร`}`,
    ...(open
      ? { value: rate, signed: true, show: gainText, slips: [...slips.slice(0, 1), { value: -rate, why: 'ตัวเลขถูก แต่สลับกำไรกับขาดทุน ต้องดูว่าเงินที่ขายได้มากกว่าหรือน้อยกว่าต้นทุน' }, ...slips.slice(1)].map((s) => ({ ...s, value: s.value })) }
      : { value: size, show: inPercent, slips: slips.map((s) => ({ ...s, value: Math.abs(s.value) })) }),
  });
  if (kind === 'one') {
    const twoCosts = level === 3 || r.chance(0.3), t = r.pick(sales(name, r.pick(GOODS)).filter((s) => (s.paid.length === 2) === twoCosts));
    const paid = t.paid.map(([step, least, most]) => step * r.int(least, most)), cost = sum(paid), back = (cost * (100 + rate)) / 100, diff = back - cost;
    need(Number.isInteger(back) && weight(cost) <= 2 && (cost >= 100 || size >= 10) && (paid[1] ?? 0) <= (t.small ?? 1) * (paid[0] ?? 0));
    const both = paid.map(n).join(' + '), [first = 0] = paid;
    return ask('math.profit-one', t.tell(paid.map(n), n(back)), [
      { value: (diff / back) * 100, why: `เอา ${n(Math.abs(diff))} ไปหารราคาขาย ${n(back)} ที่จริงต้องหารต้นทุน ${n(cost)}` },
      ...(t.two === undefined ? [] : [{ value: ((back - first) / first) * 100, why: `ลืมนับ${t.two} ต้นทุนจริงคือ ${both} = ${n(cost)} บาท` }]),
      { value: (rate > 0 ? back / cost : -back / cost) * 100, why: `นี่คือราคาขายเทียบกับต้นทุน ${n(back)}/${n(cost)} ยังไม่ได้หาเฉพาะส่วนที่${word}` },
      { value: (rate > 0 ? cost / back : -cost / back) * 100, why: `เอาต้นทุนหารราคาขาย ต้องเอาส่วนที่${word} ${n(Math.abs(diff))} มาหารต้นทุน` },
      ...(Math.abs(diff) <= 100 ? [{ value: diff, why: `${n(Math.abs(diff))} คือจำนวนบาทที่${word} ยังไม่ได้เทียบกับต้นทุน` }] : []),
      { value: (diff / (cost + back)) * 100, why: `เอา ${n(Math.abs(diff))} ไปหารต้นทุนรวมกับราคาขาย ${n(cost + back)} ตัวหารคือต้นทุน ${n(cost)} อย่างเดียว` },
      ...(t.two === undefined ? [] : paid.map((v) => ({ value: (diff / v) * 100, why: `เอา ${n(Math.abs(diff))} ไปหาร ${n(v)} ซึ่งเป็นต้นทุนแค่ส่วนเดียว ต้นทุนทั้งหมดคือ ${n(cost)} บาท` }))),
      ...subSlips(Math.max(back, cost), Math.min(back, cost), (v) => (Math.sign(rate) * v * 100) / cost),
      { value: rate * 2, why: `ลองคิดกลับ: ${n(2 * size)}% ของ ${n(cost)} คือ ${n((cost * 2 * size) / 100)} บาท มากกว่าที่${word}จริง` },
      ...[size + 5, size + 10, size - 5].filter((v) => v > 0).map((v) => ({ value: Math.sign(rate) * v, why: `ลองคิดกลับ: ${n(v)}% ของ ${n(cost)} คือ ${n((cost * v) / 100)} บาท ไม่ใช่ ${n(Math.abs(diff))} บาท` })),
      { value: rate / 2, why: `ลองคิดกลับ: ${n(size / 2)}% ของ ${n(cost)} คือ ${n((cost * size) / 200)} บาท น้อยกว่าที่${word}จริง` },
    ], {
      steps: [...(t.two === undefined ? [] : [`ต้นทุนทั้งหมด ${both} = ${n(cost)} บาท`]), `${word} ${n(Math.max(back, cost))} − ${n(Math.min(back, cost))} = ${n(Math.abs(diff))} บาท`, `เทียบกับต้นทุน: ${n(Math.abs(diff))}/${n(cost)} × 100 = ${n(size)} คิดเป็น ${n(size)}%`],
      trap: 'กำไรและขาดทุนเทียบกับต้นทุนเสมอ ไม่ใช่เทียบกับราคาขาย',
      check: close(cost + (cost * rate) / 100, back),
    });
  }
  const t = r.pick(lots(name)), count = t.count[0] * r.int(2, t.count[1]), each = r.pick(t.each), cost = count * each, whole = r.chance(0.5);
  const paid = whole ? `เป็นเงินรวม ${n(cost)} บาท` : `ราคา${t.unit}ละ ${n(each)} บาท`;
  const costStep = whole ? `ต้นทุนทั้งหมด ${n(cost)} บาท` : `ต้นทุนทั้งหมด ${n(count)} × ${n(each)} = ${n(cost)} บาท`;
  if (kind === 'prices') {
    const first = count * r.pick([0.5, 0.6, 0.75, 0.8]), rest = count - first, high = each + r.int(1, Math.ceil(each * 0.8)), low = each + r.int(-Math.ceil(each * 0.5), Math.ceil(each * 0.2));
    const back = first * high + rest * low, diff = back - cost;
    need(Number.isInteger(first) && low > 0 && low < high && close((diff / cost) * 100, rate));
    return ask('math.profit-lot', `${t.buy(n(count))} ${paid} ขาย ${n(first)} ${t.unit}แรก ราคา${t.unit}ละ ${n(high)} บาท ที่เหลือลดเหลือ${t.unit}ละ ${n(low)} บาท จนขายหมด`, [
      { value: (diff / back) * 100, why: `เอา ${n(Math.abs(diff))} ไปหารเงินที่ขายได้ ${n(back)} ที่จริงต้องหารต้นทุน ${n(cost)}` },
      { value: ((high + low) / 2 / each - 1) * 100, why: `เอาราคาขายสองราคามาหารสอง แต่จำนวนที่ขายไม่เท่ากัน ${n(first)} กับ ${n(rest)} ${t.unit}` },
      { value: (high / each - 1) * 100, why: `คิดเหมือนขายได้${t.unit}ละ ${n(high)} บาททั้งหมด` },
      { value: (rate > 0 ? back / cost : -back / cost) * 100, why: `นี่คือเงินที่ขายได้เทียบกับต้นทุน ยังไม่ได้หาเฉพาะส่วนที่${word}` },
      { value: (low / each - 1) * 100, why: `คิดเหมือนขายได้${t.unit}ละ ${n(low)} บาททั้งหมด` },
      { value: (diff / (cost + back)) * 100, why: `เอา ${n(Math.abs(diff))} ไปหารต้นทุนรวมกับเงินที่ขายได้ ${n(cost + back)} ตัวหารคือต้นทุน ${n(cost)} อย่างเดียว` },
      ...nearby(cost, diff),
      ...(Math.abs(diff) <= 100 ? [{ value: diff, why: `${n(Math.abs(diff))} คือจำนวนบาทที่${word} ยังไม่ได้เทียบกับต้นทุน` }] : []),
    ], {
      steps: [costStep, `ขายได้ ${n(first)} × ${n(high)} + ${n(rest)} × ${n(low)} = ${n(first * high)} + ${n(rest * low)} = ${n(back)} บาท`, `${word} ${n(Math.max(back, cost))} − ${n(Math.min(back, cost))} = ${n(Math.abs(diff))} บาท`, `เทียบกับต้นทุน: ${n(Math.abs(diff))}/${n(cost)} × 100 = ${n(size)} คิดเป็น ${n(size)}%`],
      trap: 'ขายสองราคาต้องคิดเงินที่ขายได้ทีละส่วน แล้วค่อยเทียบกับต้นทุนทั้งหมด', check: close(first * (high - each) + rest * (low - each), (cost * rate) / 100),
    });
  }
  const broken = kind === 'baht' && r.chance(0.2) ? 0 : r.pick([0.04, 0.05, 0.1, 0.15, 0.2, 0.25]) * count, sold = count - broken;
  need(Number.isInteger(broken));
  const price = kind === 'lot' ? (cost * (1 + rate / 100)) / sold : each + r.int(1, Math.ceil(each * 0.6)), back = sold * price, diff = back - cost;
  need(Number.isInteger(price) && diff !== 0);
  const told = `${t.buy(n(count))} ${paid} ${broken === 0 ? `ขายหมดในราคา${t.unit}ละ ${n(price)} บาท` : `${t.lost(n(broken))} ที่เหลือขายหมดในราคา${t.unit}ละ ${n(price)} บาท`}`;
  const back1 = broken === 0 ? `ขายได้เงิน ${n(count)} × ${n(price)} = ${n(back)} บาท` : `เหลือขาย ${n(count)} − ${n(broken)} = ${n(sold)} ${t.unit} ได้เงิน ${n(sold)} × ${n(price)} = ${n(back)} บาท`;
  if (kind === 'baht') {
    need(diff > 0);
    return {
      pattern: 'math.profit-baht', value: diff, show: inUnit('บาท'), stem: `${told} ได้กำไรทั้งหมดกี่บาท`,
      slips: [
        ...(broken === 0 ? [] : [
          { value: sold * (price - each), why: `คิดกำไรเฉพาะ ${n(sold)} ${t.unit}ที่ขายได้ แต่ต้นทุนของ ${n(broken)} ${t.unit}ที่เสียไปก็ต้องจ่าย` },
          { value: count * (price - each), why: `คิดเหมือนขายได้ครบ ${n(count)} ${t.unit}` }]),
        { value: back, why: `นี่คือเงินที่ขายได้ ยังไม่ได้หักต้นทุน ${n(cost)} บาท` },
        { value: price - each, why: `นี่คือส่วนต่างราคาของ 1 ${t.unit} ยังไม่ได้คูณจำนวน` },
        { value: cost, why: 'นี่คือต้นทุนทั้งหมด ไม่ใช่กำไร' },
        { value: back + cost, why: 'เอาเงินที่ขายได้ไปบวกต้นทุน ต้องลบกัน' },
        ...(broken === 0 ? [] : [
          { value: diff - broken * each, why: `หักค่าของที่เสีย ${n(broken)} ${t.unit}ซ้ำ ทั้งที่รวมอยู่ในต้นทุน ${n(cost)} บาทแล้ว` },
          { value: diff - broken * price, why: `หักราคาขายของ ${n(broken)} ${t.unit}ที่เสียไปซ้ำ ทั้งที่ไม่ได้นับเป็นเงินที่ขายได้อยู่แล้ว` },
          { value: broken * each, why: `นี่คือต้นทุนของ ${n(broken)} ${t.unit}ที่เสียไป ไม่ใช่กำไร` }]),
        ...tableSlips(price, sold, (v) => v - cost),
        ...subSlips(back, cost),
      ],
      steps: [costStep, back1, `กำไร ${n(back)} − ${n(cost)} = ${n(diff)} บาท`],
      trap: broken === 0 ? 'หาเงินที่ขายได้ทั้งหมดก่อน แล้วลบต้นทุนทั้งหมด' : `ของที่ขายไม่ได้ ${n(broken)} ${t.unit} ยังเป็นต้นทุนอยู่`,
      check: close(sold * (price - each) - broken * each, diff),
    };
  }
  return ask('math.profit-lot', told, [
    { value: (price / each - 1) * 100, why: `เทียบราคาขาย ${n(price)} กับต้นทุน${t.unit}ละ ${n(each)} เลย โดยลืมว่ามี ${n(broken)} ${t.unit}ที่ขายไม่ได้` },
    { value: (diff / back) * 100, why: `เอา ${n(Math.abs(diff))} ไปหารเงินที่ขายได้ ${n(back)} ที่จริงต้องหารต้นทุน ${n(cost)}` },
    { value: (price / each - 1) * 100 - (broken / count) * 100, why: `เอา ${about(Math.abs(price / each - 1) * 100)}% กับ ${n((broken / count) * 100)}% มา${price > each ? 'หักกัน' : 'รวมกัน'}ไม่ได้ ตัวแรกคิดจากต้นทุน${t.unit}ละ ${n(each)} บาท ตัวหลังคิดจาก${t.noun}ทั้งหมด ${n(count)} ${t.unit}` },
    { value: (rate > 0 ? back / cost : -back / cost) * 100, why: `นี่คือเงินที่ขายได้เทียบกับต้นทุน ยังไม่ได้หาเฉพาะส่วนที่${word}` },
    ...(Math.abs(diff) <= 100 ? [{ value: diff, why: `${n(Math.abs(diff))} คือจำนวนบาทที่${word} ยังไม่ได้เทียบกับต้นทุน` }] : []),
    { value: (diff / (cost + back)) * 100, why: `เอา ${n(Math.abs(diff))} ไปหารต้นทุนรวมกับเงินที่ขายได้ ${n(cost + back)} ตัวหารคือต้นทุน ${n(cost)} อย่างเดียว` },
    ...nearby(cost, diff),
    { value: -(broken / count) * 100, why: `นี่คือร้อยละของ${t.noun}ที่ขายไม่ได้ ${n(broken)}/${n(count)}` },
  ], {
    steps: [costStep, back1, `${word} ${n(Math.max(back, cost))} − ${n(Math.min(back, cost))} = ${n(Math.abs(diff))} บาท`, `เทียบกับต้นทุน: ${n(Math.abs(diff))}/${n(cost)} × 100 = ${n(size)} คิดเป็น ${n(size)}%`],
    trap: `ของที่ขายไม่ได้ ${n(broken)} ${t.unit} ยังเป็นต้นทุน ต้องเทียบกับต้นทุนทั้งหมด ${n(cost)} บาท`,
    check: close(cost * (1 + rate / 100), sold * price),
  });
}, ['profit-one', 'profit-lot', 'profit-baht']);

// ---------------------------------------------------------------- going back to the start

interface Before { unit: string; grid: Pair; least?: number; rates: readonly number[]; tell: (t: string, p: string) => string; start: string; amount: string }
const grown = (name: string, [goods, low, high]: Good): Before[] => [
  { unit: 'บาท', grid: [100, high], least: low * 100, rates: [7], tell: (t, p) => `${goods}ราคา ${t} บาท รวมภาษีมูลค่าเพิ่ม${p} แล้ว`, start: 'ราคาก่อนรวมภาษีคือกี่บาท', amount: 'ในราคานี้เป็นภาษีกี่บาท' },
  { unit: 'บาท', grid: [500, 60], least: 9000, rates: [3, 4, 5, 6, 8, 10], tell: (t, p) => `หลังได้ขึ้นเงินเดือน${p} ${name}ได้เงินเดือน ${t} บาท`, start: 'เดิมได้เงินเดือนกี่บาท', amount: 'ได้เพิ่มจากเดิมกี่บาท' },
  { unit: 'คน', grid: [20, 100], least: 200, rates: [5, 10, 15, 20, 25, 30, 40, 50, 60], tell: (t, p) => `ปีนี้มีผู้สมัครสอบ ${t} คน มากกว่าปีที่แล้ว${p}`, start: 'ปีที่แล้วมีผู้สมัครสอบกี่คน', amount: 'มากกว่าปีที่แล้วกี่คน' },
  { unit: 'บาท', grid: [100, 90], least: 2000, rates: [4, 5, 8, 10, 15, 20], tell: (t, p) => `เจ้าของบ้านขึ้นค่าเช่า${p} ทำให้ค่าเช่าใหม่เดือนละ ${t} บาท`, start: 'ค่าเช่าเดิมเดือนละกี่บาท', amount: 'ต้องจ่ายเพิ่มเดือนละกี่บาท' },
  { unit: 'บาท', grid: [20, 100], least: 120, rates: [5, 10], tell: (t, p) => `ร้านอาหารคิดค่าบริการเพิ่ม${p} ลูกค้าจ่ายรวม ${t} บาท`, start: 'ค่าอาหารก่อนคิดค่าบริการคือกี่บาท', amount: 'ค่าบริการเป็นเงินกี่บาท' },
  { unit: 'กิโลกรัม', grid: [100, 90], least: 1000, rates: [5, 10, 15, 20, 25, 30, 40], tell: (t, p) => `ปีนี้นาแปลงหนึ่งได้ข้าว ${t} กิโลกรัม เพิ่มขึ้นจากปีก่อน${p}`, start: 'ปีก่อนได้ข้าวกี่กิโลกรัม', amount: 'เพิ่มขึ้นจากปีก่อนกี่กิโลกรัม' },
];
const shrunk = (name: string, [goods, low, high]: Good): Before[] => [
  { unit: 'บาท', grid: [100, high], least: low * 100, rates: [10, 15, 20, 25, 30, 40, 50], tell: (t, p) => `${goods}ลดราคา${p} แล้วเหลือ ${t} บาท`, start: 'ราคาเดิมคือกี่บาท', amount: 'ลดราคาไปกี่บาท' },
  { unit: 'กรัม', grid: [100, 60], least: 500, rates: [20, 25, 30, 35, 40, 50, 60], tell: (t, p) => `เนื้อหมูตากแห้งแล้วน้ำหนักหายไป${p} เหลือ ${t} กรัม`, start: 'ก่อนตากเนื้อหนักกี่กรัม', amount: 'น้ำหนักหายไปกี่กรัม' },
  { unit: 'บาท', grid: [500, 60], least: 9000, rates: [3, 4, 5, 10, 12, 15], tell: (t, p) => `${name}ถูกหักเงินเดือน${p} เหลือรับจริง ${t} บาท`, start: 'เงินเดือนก่อนหักคือกี่บาท', amount: 'ถูกหักไปกี่บาท' },
  { unit: 'คน', grid: [20, 100], least: 200, rates: [4, 5, 8, 10, 15, 20, 25], tell: (t, p) => `ปีนี้โรงเรียนมีนักเรียน ${t} คน น้อยกว่าปีที่แล้ว${p}`, start: 'ปีที่แล้วมีนักเรียนกี่คน', amount: 'น้อยกว่าปีที่แล้วกี่คน' },
  { unit: 'ลิตร', grid: [10, 90], rates: [10, 15, 20, 30, 35, 40, 45, 60], tell: (t, p) => `ใช้น้ำในถังไป${p} เหลือน้ำ ${t} ลิตร`, start: 'เดิมมีน้ำในถังกี่ลิตร', amount: 'ใช้น้ำไปกี่ลิตร' },
  { unit: 'หน้า', grid: [20, 25], least: 100, rates: [10, 15, 20, 25, 30, 35, 40, 60], tell: (t, p) => `${name}อ่านหนังสือไปแล้ว${p} ยังเหลืออีก ${t} หน้า`, start: 'หนังสือเล่มนี้มีกี่หน้า', amount: 'อ่านไปแล้วกี่หน้า' },
];
const COUNTED: readonly (readonly [string, string, readonly number[]])[] = [
  ['เก้าอี้', 'ตัว', [300, 350, 400, 450, 500, 600, 700, 800]], ['พัดลม', 'เครื่อง', [500, 600, 700, 800, 900, 1200]], ['กระเป๋าผ้า', 'ใบ', [50, 60, 80, 90, 100, 120]], ['เสื้อยืด', 'ตัว', [100, 120, 150, 180, 200]],
  ['แฟ้มเอกสาร', 'แฟ้ม', [40, 50, 60, 70, 80]], ['กระดาษถ่ายเอกสาร', 'รีม', [100, 110, 120, 130]], ['หมึกพิมพ์', 'ตลับ', [500, 800, 1000, 1500]], ['โคมไฟตั้งโต๊ะ', 'อัน', [200, 250, 300, 400]],
];

const before = balancedTemplate('math.before', 'math-percent', [2, 3], (level) => (level === 2 ? (['rise', 'fall'] as const) : (['rise', 'fall', 'amount', 'unit', 'unit'] as const)), (r, level, kind): Problem => {
  const name = r.pick(NAMES), hard = level === 3;
  if (kind === 'unit') {
    const [goods, unit, prices] = r.pick(COUNTED), count = r.pick([3, 4, 5, 6, 8, 9, 10, 12, 15, 18, 20, 24, 25, 30, 40]), each = r.pick(prices), bill = count * each, paid = (bill * 107) / 100;
    need(Number.isInteger(paid));
    return {
      pattern: 'math.before-unit', value: each, show: inUnit('บาท'),
      stem: `${r.pick(['สำนักงานแห่งหนึ่ง', 'โรงเรียนแห่งหนึ่ง', 'โรงพยาบาลแห่งหนึ่ง', 'บริษัทแห่งหนึ่ง'])}ซื้อ${goods} ${n(count)} ${unit} จ่ายเงิน ${n(paid)} บาท ซึ่งรวมภาษีมูลค่าเพิ่ม 7% แล้ว ราคาก่อนภาษี${unit}ละกี่บาท`,
      slips: [
        { value: paid / count, why: `หารจำนวนแล้ว แต่ ${n(paid)} ยังมีภาษีรวมอยู่` },
        { value: (paid * 0.93) / count, why: `เอา 7% ของ ${n(paid)} ไปหักออก แต่ภาษี 7% คิดจากราคาก่อนภาษี` },
        { value: bill, why: `นี่คือราคาก่อนภาษีของทั้ง ${n(count)} ${unit} ยังไม่ได้หารจำนวน` },
        { value: (bill - paid + bill) / count, why: `หักภาษี ${n(paid - bill)} บาทออกจาก ${n(bill)} อีก ทั้งที่ ${n(bill)} เป็นราคาก่อนภาษีแล้ว` },
        { value: (paid * 1.07) / count, why: 'บวกภาษีเข้าไปอีก ทั้งที่เงินที่จ่ายรวมภาษีแล้ว' },
        { value: paid / count - 7, why: `หารได้ ${n(paid / count)} แล้วลบ 7 บาท แต่ 7% ไม่ใช่ 7 บาท` },
        { value: each - 7, why: `ได้ราคาก่อนภาษี ${n(each)} บาทแล้ว ยังลบ 7 ออกอีก` },
        { value: bill / (count - 1), why: `หารด้วย ${n(count - 1)} แต่ซื้อมา ${n(count)} ${unit}` },
        { value: bill / (count + 1), why: `หารด้วย ${n(count + 1)} แต่ซื้อมา ${n(count)} ${unit}` },
        { value: bill / count / 2, why: `หาร ${n(count)} แล้วหาร 2 อีกครั้ง` },
      ],
      steps: ['ราคาก่อนภาษีเป็น 100 ส่วน รวมภาษีแล้วเป็น 107 ส่วน', `107 ส่วนคือ ${n(paid)} บาท ก่อนภาษี = ${n(paid)} × 100/107 = ${n(bill)} บาท`, `หาร ${n(count)} ${unit}: ${n(bill)} ÷ ${n(count)} = ${n(each)} บาท`],
      trap: `${n(paid)} บาทคือ 107 ส่วน ไม่ใช่ 100 ส่วน ลบ 7% ออกตรง ๆ ไม่ได้`,
      check: close(each * count * 1.07, paid),
    };
  }
  const amount = kind === 'amount', up = amount ? r.chance(0.5) : kind === 'rise', t = r.pick((up ? grown : shrunk)(name, r.pick(GOODS))), p = r.pick(t.rates), base = t.grid[0] * r.int(3, t.grid[1]);
  const easy = [5, 10, 20, 25, 50].includes(p) || p === 7;
  const change = (base * p) / 100, now = up ? base + change : base - change, dir = up ? 1 : -1, way = 100 + dir * p;
  need(easy !== hard || (p === 7 && amount));
  need(Number.isInteger(now) && base >= (t.least ?? 40) && weight(base) <= 2);
  const wrongBack = now - dir * (now * p) / 100, word = up ? 'เพิ่ม' : 'ลด';
  return {
    pattern: amount ? 'math.before-amount' : up ? 'math.before-rise' : 'math.before-fall', value: amount ? change : base, show: inUnit(t.unit),
    stem: `${t.tell(n(now), rateText(r, p))} ${amount ? t.amount : t.start}`,
    slips: amount ? [
      { value: (now * p) / 100, why: `เอา ${n(p)}% ไปคิดจาก ${n(now)} แต่ ${n(p)}% คิดจากยอดเดิม` },
      { value: base, why: 'นี่คือยอดเดิม โจทย์ถามเฉพาะส่วนต่าง' },
      { value: p, why: `${n(p)} คือเปอร์เซ็นต์ ไม่ใช่จำนวน${t.unit}` },
      { value: now / p, why: `เอา ${n(now)} ÷ ${n(p)} แต่ ${n(now)} คือ ${n(way)} ส่วน` },
      { value: 2 * change, why: 'คิดส่วนต่างซ้ำสองครั้ง' },
      { value: (now * p) / (100 - dir * p), why: `ใช้ ${n(100 - dir * p)} ส่วนเป็นตัวหาร แต่ ${n(now)} คือ ${n(way)} ส่วน` },
      { value: change / 2, why: `คิดเป็น ${n(p / 2)}% ขาดไปครึ่งหนึ่ง` },
      { value: base / 100, why: `นี่คือ 1% ของยอดเดิม ${n(base)} โจทย์ต้องการ ${n(p)}%` },
      { value: change + p, why: `ได้ส่วนต่าง ${n(change)} แล้วเอา ${n(p)} มาบวกอีก` },
    ] : [
      { value: wrongBack, why: `เอา ${n(p)}% ของ ${n(now)} ไป${up ? 'หักออก' : 'บวกกลับ'} แต่ ${n(p)}% คิดจากยอดเดิม ไม่ใช่จาก ${n(now)}` },
      { value: now - dir * p, why: `${up ? 'ลบ' : 'บวก'} ${n(p)} ตรง ๆ แต่ ${n(p)}% ไม่ใช่ ${n(p)} ${t.unit}` },
      { value: change, why: `นี่คือส่วนที่${word} โจทย์ถามยอดเดิม` },
      { value: (now * 100) / (100 - dir * p), why: `หารด้วย ${n(100 - dir * p)} ส่วน แต่ยอดใหม่คือ ${n(way)} ส่วน เพราะ${word}${up ? 'ขึ้น' : 'ลง'}จาก 100` },
      { value: (now * way) / 100, why: `คูณ ${n(way)}/100 อีกครั้ง ได้ยอดหลัง${word}ซ้ำ ไม่ใช่ยอดเดิม` },
      ...(up ? [] : [{ value: (now * 100) / p, why: `เอา ${n(now)} ไปหารด้วย ${n(p)} ส่วนที่หายไป แต่ ${n(now)} คือ ${n(way)} ส่วนที่เหลือ` }]),
      { value: base - dir * change, why: `หายอดเดิมได้แล้วยัง${up ? 'ลบ' : 'บวก'}ส่วนต่างอีกรอบ` },
      ...(up ? [{ value: now + change, why: `ส่วนที่เพิ่มคือ ${n(change)} แต่เอาไปบวกกับ ${n(now)} ต้องเอาไปลบ` }, { value: now + p, why: `บวก ${n(p)} ตรง ๆ แต่ ${n(p)}% ไม่ใช่ ${n(p)} ${t.unit} และยอดเดิมต้องน้อยกว่า ${n(now)}` }]
        : [{ value: base + p, why: `หายอดเดิม ${n(base)} ได้แล้วยังบวก ${n(p)} เข้าไปอีก` }, { value: 2 * now, why: `คิดว่าลดไปครึ่งหนึ่ง จึงเอา ${n(now)} คูณ 2 แต่ลดไปแค่ ${n(p)}%` }]),
    ],
    steps: [`ให้ยอดเดิมเป็น 100 ส่วน ${word}${up ? 'ขึ้น' : 'ลง'} ${n(p)} ส่วน ยอดใหม่เป็น ${n(way)} ส่วน`, `${n(way)} ส่วนคือ ${n(now)} ${t.unit} ดังนั้นยอดเดิม = ${n(now)} × 100/${n(way)} = ${n(base)} ${t.unit}`,
      ...(amount ? [`ส่วนต่าง = ${n(Math.max(now, base))} − ${n(Math.min(now, base))} = ${n(change)} ${t.unit}`] : [`ตรวจ: ${n(base)} × ${n(way)}/100 = ${n(now)} ตรงกับโจทย์`])],
    trap: `${n(now)} คือ ${n(way)} ส่วน ไม่ใช่ 100 ส่วน จึงคิด ${n(p)}% จาก ${n(now)} ไม่ได้`,
    check: close((base * way) / 100, now) && close(Math.abs(now - base), change),
  };
}, ['before-rise', 'before-fall', 'before-amount', 'before-unit']);

// ---------------------------------------------------------------- the percent needed to return

const wholePercent = (v: number): string => `${n(Math.round(v))}%`;
const moreLess = (v: number): string => `${v > 0 ? 'เพิ่มขึ้น' : 'ลดลง'} ${n(Math.round(Math.abs(v)))}%`;
const recover = (name: string, [goods, low, high]: Good): { unit: string; grid: Pair; least?: number; rates?: readonly number[]; tell: (p: string) => string; from: (b: string) => string; ask: (about: string) => string }[] => [
  { unit: 'บาท', grid: [4000, 10], rates: [15, 20, 25, 30, 40], tell: (p) => `${name}ถูกลดเงินเดือน${p}`, from: (b) => `${name}เคยได้เงินเดือน ${b} บาท แล้วถูกลดเงินเดือน`, ask: (a) => `ต้องได้ขึ้นเงินเดือน${a}จึงจะกลับไปได้เท่าเดิม` },
  { unit: 'บาท', grid: [100, high], least: low * 100, rates: [10, 15, 20, 25, 30, 40, 50], tell: (p) => `ร้านค้าลดราคา${goods}ลง${p}ช่วงปีใหม่`, from: (b) => `ร้านค้าขาย${goods}ราคา ${b} บาท ช่วงปีใหม่ลดราคาลง`, ask: (a) => `หลังปีใหม่ต้องขึ้นราคา${a}จึงจะกลับเป็นราคาเดิม` },
  { unit: 'บาท', grid: [20000, 40], least: 100000, rates: [15, 20, 25, 30, 40, 50, 60], tell: (p) => `ปีนี้โครงการหนึ่งถูกตัดงบ${p}`, from: (b) => `โครงการหนึ่งเคยได้งบปีละ ${b} บาท ปีนี้ถูกตัดงบ`, ask: (a) => `ปีหน้าต้องได้งบเพิ่มขึ้น${a}จึงจะเท่าเดิม` },
  { unit: 'คน', grid: [200, 40], least: 1000, rates: [15, 20, 25, 30, 40, 50, 60], tell: (p) => `จำนวนนักท่องเที่ยวของเกาะแห่งหนึ่งลดลง${p}`, from: (b) => `เกาะแห่งหนึ่งเคยมีนักท่องเที่ยวเดือนละ ${b} คน เดือนนี้ลดลง`, ask: (a) => `ต้องมีนักท่องเที่ยวเพิ่มขึ้นจากตอนนี้${a}จึงจะเท่าเดิม` },
  { unit: 'ลิตร', grid: [1000, 60], least: 8000, tell: (p) => `น้ำในบ่อลดลง${p}ในหน้าแล้ง`, from: (b) => `บ่อแห่งหนึ่งเคยมีน้ำ ${b} ลิตร ในหน้าแล้งน้ำลดลง`, ask: (a) => `น้ำต้องเพิ่มขึ้นจากที่เหลืออยู่${a}จึงจะเท่าเดิม` },
  { unit: 'ชิ้น', grid: [100, 40], least: 400, rates: [15, 20, 25, 30, 40], tell: (p) => `เครื่องจักรเก่าลง ทำให้โรงงานผลิตของได้น้อยลง${p}`, from: (b) => `โรงงานเคยผลิตของได้วันละ ${b} ชิ้น พอเครื่องจักรเก่าก็ผลิตได้น้อยลง`, ask: (a) => `ต้องผลิตเพิ่มขึ้นจากตอนนี้${a}จึงจะได้เท่าเดิม` },
];
const undo = (name: string, [goods, low, high]: Good): ReturnType<typeof recover> => [
  { unit: 'บาท', grid: [100, high], least: low * 100, rates: [15, 20, 25, 30, 40, 50], tell: (p) => `ร้านค้าขึ้นราคา${goods}${p}`, from: (b) => `ร้านค้าขาย${goods}ราคา ${b} บาท แล้วขึ้นราคา`, ask: (a) => `ต้องลดราคาใหม่ลง${a}จึงจะกลับเป็นราคาเดิม` },
  { unit: 'บาท', grid: [500, 30], least: 2000, rates: [15, 20, 25, 30], tell: (p) => `เจ้าของห้องเช่าขึ้นค่าเช่า${p}`, from: (b) => `${name}เคยเช่าห้องเดือนละ ${b} บาท แล้วเจ้าของขึ้นค่าเช่า`, ask: (a) => `ต้องลดค่าเช่าใหม่ลง${a}จึงจะกลับไปเท่าเดิม` },
  { unit: 'คน', grid: [20, 40], least: 40, tell: (p) => `ช่วงเทศกาล บริษัทขนส่งมีพนักงานเพิ่มขึ้น${p}`, from: (b) => `บริษัทขนส่งมีพนักงาน ${b} คน ช่วงเทศกาลมีพนักงานเพิ่มขึ้น`, ask: (a) => `หลังเทศกาลต้องลดพนักงานลง${a}จึงจะเหลือเท่าเดิม` },
  { unit: 'หน่วย', grid: [20, 30], least: 100, rates: [15, 20, 25, 30, 40, 50, 60], tell: (p) => `หน้าร้อนบ้านหลังหนึ่งใช้ไฟฟ้าเพิ่มขึ้น${p}`, from: (b) => `บ้านหลังหนึ่งเคยใช้ไฟฟ้าเดือนละ ${b} หน่วย หน้าร้อนใช้เพิ่มขึ้น`, ask: (a) => `ต้องใช้ไฟฟ้าลดลงจากหน้าร้อน${a}จึงจะกลับไปเท่าเดิม` },
];
/** Two quantities with a fixed product: when one falls the other must rise. `direction` settings ask for more or less too. */
const swaps = (name: string): { tell: (p: string, up: boolean) => string; ask: string; keep: string; other: string; /** The greatest believable fall and rise, in percent. */ most: Pair }[] => [
  { tell: (p, up) => `ข้าวสาร${up ? 'ราคาขึ้น' : 'ราคาลดลง'}${p}`, ask: `ถ้า${name}ใช้เงินซื้อเท่าเดิม จะได้ข้าวสารเพิ่มขึ้นหรือลดลง`, keep: 'ราคา × จำนวนที่ซื้อ = เงินเท่าเดิม', other: 'จำนวนที่ซื้อ', most: [30, 50] },
  { tell: (p, up) => `ราคาน้ำมันรถ${up ? 'เพิ่มขึ้น' : 'ลดลง'}${p}`, ask: `ถ้า${name}เติมน้ำมันด้วยเงินเท่าเดิม จะได้น้ำมันเพิ่มขึ้นหรือลดลง`, keep: 'ราคาต่อลิตร × จำนวนลิตร = เงินเท่าเดิม', other: 'จำนวนลิตร', most: [25, 40] },
  { tell: (p, up) => `ความเร็วของรถบรรทุก${up ? 'เพิ่มขึ้น' : 'ลดลง'}${p}`, ask: 'ถ้าวิ่งเส้นทางเดิม เวลาที่ใช้จะเพิ่มขึ้นหรือลดลง', keep: 'ความเร็ว × เวลา = ระยะทางเท่าเดิม', other: 'เวลา', most: [40, 40] },
  { tell: (p, up) => `ที่ดินรูปสี่เหลี่ยมผืนผ้ามีพื้นที่เท่าเดิม แต่ความกว้าง${up ? 'เพิ่มขึ้น' : 'ลดลง'}${p}`, ask: 'ความยาวต้องเพิ่มขึ้นหรือลดลง', keep: 'ความกว้าง × ความยาว = พื้นที่เท่าเดิม', other: 'ความยาว', most: [60, 60] },
  { tell: (p, up) => `งานชิ้นหนึ่งมีคนงาน${up ? 'เพิ่มขึ้น' : 'ลดลง'}${p} ทุกคนทำงานเร็วเท่ากัน`, ask: 'จำนวนวันที่ใช้เพิ่มขึ้นหรือลดลง', keep: 'จำนวนคน × จำนวนวัน = งานเท่าเดิม', other: 'จำนวนวัน', most: [60, 60] },
  { tell: (p, up) => `ความเร็วของเครื่องบรรจุของ${up ? 'เพิ่มขึ้น' : 'ลดลง'}${p}`, ask: 'ถ้าบรรจุของจำนวนเท่าเดิม เวลาที่ใช้จะเพิ่มขึ้นหรือลดลง', keep: 'ความเร็ว × เวลา = จำนวนของเท่าเดิม', other: 'เวลา', most: [40, 60] },
  { tell: (p, up) => `ครูมีขนมเท่าเดิม แต่จำนวนเด็ก${up ? 'เพิ่มขึ้น' : 'ลดลง'}${p}`, ask: 'ถ้าแบ่งให้ทุกคนเท่ากัน แต่ละคนจะได้ขนมเพิ่มขึ้นหรือลดลง', keep: 'จำนวนเด็ก × ขนมต่อคน = ขนมเท่าเดิม', other: 'ขนมต่อคน', most: [60, 60] },
  { tell: (p, up) => `จำนวนหน้าที่${name}อ่านต่อวัน${up ? 'เพิ่มขึ้น' : 'ลดลง'}${p}`, ask: 'ถ้าเป็นหนังสือเล่มเดิม จำนวนวันที่ใช้อ่านจะเพิ่มขึ้นหรือลดลง', keep: 'จำนวนหน้าต่อวัน × จำนวนวัน = จำนวนหน้าเท่าเดิม', other: 'จำนวนวัน', most: [60, 60] },
  { tell: (p, up) => `หน่วยงานมีงบอบรมเท่าเดิม แต่ค่าใช้จ่ายต่อคน${up ? 'เพิ่มขึ้น' : 'ลดลง'}${p}`, ask: 'จำนวนคนที่อบรมได้จะเพิ่มขึ้นหรือลดลง', keep: 'ค่าใช้จ่ายต่อคน × จำนวนคน = งบเท่าเดิม', other: 'จำนวนคน', most: [40, 50] },
  { tell: (p, up) => `ความเร็วของเครื่องสูบน้ำ${up ? 'เพิ่มขึ้น' : 'ลดลง'}${p}`, ask: 'ถ้าสูบน้ำเท่าเดิม เวลาที่ใช้จะเพิ่มขึ้นหรือลดลง', keep: 'ความเร็ว × เวลา = ปริมาณน้ำเท่าเดิม', other: 'เวลา', most: [50, 60] },
];
/** The same idea with real amounts. */
const amounts = (name: string): { unit: string; from: number; to: number; tell: (p: string, up: boolean, b: string) => string; ask: string; keep: string; /** The greatest believable fall and rise, in percent. */ most: Pair }[] => [
  { unit: 'กิโลกรัม', most: [30, 50], from: 12, to: 80, tell: (p, up, b) => `เงินก้อนหนึ่งเคยซื้อข้าวสารได้ ${b} กิโลกรัม ต่อมาข้าวสาร${up ? 'ราคาขึ้น' : 'ราคาลดลง'}${p}`, ask: 'เงินเท่าเดิมจะซื้อข้าวสารได้กี่กิโลกรัม', keep: 'ราคา × จำนวนกิโลกรัม = เงินเท่าเดิม' },
  { unit: 'นาที', most: [25, 25], from: 18, to: 90, tell: (p, up, b) => `${name}เคยขับรถไปที่ทำงานใช้เวลา ${b} นาที วันนี้ไปเส้นทางเดิม แต่ความเร็วเฉลี่ย${up ? 'เพิ่มขึ้น' : 'ลดลง'}${p}`, ask: 'วันนี้ใช้เวลากี่นาที', keep: 'ความเร็ว × เวลา = ระยะทางเท่าเดิม' },
  { unit: 'วัน', most: [60, 60], from: 8, to: 60, tell: (p, up, b) => `งานหนึ่งเคยทำเสร็จใน ${b} วัน ครั้งนี้มีคนงาน${up ? 'เพิ่มขึ้น' : 'ลดลง'}${p} ทุกคนทำงานเร็วเท่ากัน`, ask: 'ครั้งนี้จะเสร็จในกี่วัน', keep: 'จำนวนคน × จำนวนวัน = งานเท่าเดิม' },
  { unit: 'เมตร', most: [60, 60], from: 20, to: 120, tell: (p, up, b) => `แปลงผักรูปสี่เหลี่ยมผืนผ้ายาว ${b} เมตร ถ้า${up ? 'เพิ่ม' : 'ลด'}ความกว้าง${p}`, ask: 'ต้องให้ยาวกี่เมตรจึงจะมีพื้นที่เท่าเดิม', keep: 'ความกว้าง × ความยาว = พื้นที่เท่าเดิม' },
  { unit: 'เล่ม', most: [30, 50], from: 12, to: 180, tell: (p, up, b) => `งบก้อนหนึ่งเคยซื้อสมุดได้ ${b} เล่ม ปีนี้สมุด${up ? 'ราคาขึ้น' : 'ราคาลดลง'}${p}`, ask: 'งบเท่าเดิมจะซื้อสมุดได้กี่เล่ม', keep: 'ราคา × จำนวนเล่ม = งบเท่าเดิม' },
  { unit: 'วัน', most: [60, 60], from: 8, to: 60, tell: (p, up, b) => `อาหารปลาถุงหนึ่งเคยใช้ได้ ${b} วัน ตอนนี้ปริมาณอาหารที่ให้ต่อวัน${up ? 'เพิ่มขึ้น' : 'ลดลง'}${p}`, ask: 'อาหารถุงหนึ่งจะใช้ได้กี่วัน', keep: 'อาหารต่อวัน × จำนวนวัน = อาหารหนึ่งถุงเท่าเดิม' },
];

const FALLS = [15, 20, 25, 30, 40, 50, 60] as const, RISES = [15, 20, 25, 30, 40, 50, 60] as const;
const back = balancedTemplate('math.return', 'math-percent', [3, 4], (level) => (level === 3 ? (['up', 'up', 'amount'] as const) : (['up', 'down', 'buys', 'buys'] as const)), (r, _level, kind): Problem => {
  const name = r.pick(NAMES), goods = r.pick(GOODS);
  const up = kind === 'up' ? false : kind === 'down' ? true : r.chance(0.5), p = r.pick(up ? RISES : FALLS), way = up ? 100 + p : 100 - p, dir = up ? 1 : -1;
  /** Percent of the second step, counted from the amount after the first one. */
  const exact = (p * 100) / way, value = Math.round(exact), whole = close(exact, value), text = rateText(r, p);
  const size = whole ? `${n(value)}%` : `ประมาณ ${n(value)}%`;
  if (kind === 'amount') {
    const t = r.pick(amounts(name)), old = r.int(t.from, t.to), now = (old * 100) / way;
    need(p <= t.most[up ? 1 : 0]);
    need(Number.isInteger(now) && now !== old);
    const move = (old * p) / 100;
    return {
      pattern: 'math.return-amount', value: now, show: inUnit(t.unit), stem: `${t.tell(text, up, n(old))} ${t.ask}`,
      slips: [
        { value: old - dir * move, why: `เอา ${n(p)}% ของ ${n(old)} ไป${up ? 'ลบ' : 'บวก'} แต่ต้องหารด้วย ${n(way)} ส่วน ไม่ใช่คูณ ${n(100 - dir * p)} ส่วน` },
        { value: (old * way) / 100, why: `คิดว่าสองอย่าง${up ? 'เพิ่ม' : 'ลด'}ตามกัน ที่จริงอย่างหนึ่ง${up ? 'เพิ่ม' : 'ลด'} อีกอย่างต้อง${up ? 'ลด' : 'เพิ่ม'} เพราะ ${t.keep}` },
        { value: old - dir * p, why: `เอา ${n(p)} ไป${up ? 'ลบ' : 'บวก'}ตรง ๆ แต่ ${n(p)}% ไม่ใช่ ${n(p)} ${t.unit}` },
        { value: Math.abs(now - old), why: `นี่คือส่วนที่เปลี่ยนไปจาก ${n(old)} ${t.unit} โจทย์ถามยอดใหม่` },
        { value: old + dir * p, why: `เอา ${n(p)} ไป${up ? 'บวก' : 'ลบ'}ตรง ๆ และไปผิดทาง` },
        { value: move, why: `นี่คือ ${n(p)}% ของ ${n(old)} ไม่ใช่ยอดใหม่` },
        { value: now - dir * move, why: `ได้ ${n(now)} แล้วยัง${up ? 'ลบ' : 'บวก'} ${n(p)}% ของ ${n(old)} อีก` },
        { value: 2 * now - old, why: `${up ? 'ลบ' : 'บวก'}ส่วนที่เปลี่ยนไป ${n(Math.abs(now - old))} ${t.unit} สองครั้ง` },
        ...(up ? [] : [{ value: (old * 100) / p, why: `หารด้วย ${n(p)} ส่วนที่ลดไป ต้องหารด้วย ${n(way)} ส่วนที่เหลือ` }]),
      ],
      steps: [`${t.keep} อย่างหนึ่ง${up ? 'เพิ่ม' : 'ลด'} อีกอย่างต้อง${up ? 'ลด' : 'เพิ่ม'}`, `ของเดิมเป็น 100 ${up ? 'เพิ่มขึ้น' : 'ลดลง'} ${n(p)} เป็น ${n(way)}`, `จำนวนใหม่ = ${n(old)} × 100/${n(way)} = ${n(now)} ${t.unit}`],
      trap: `${up ? 'เพิ่ม' : 'ลด'} ${n(p)}% แล้วอีกอย่างไม่ได้${up ? 'ลด' : 'เพิ่ม'} ${n(p)}% เท่ากัน เพราะต้องหารด้วย ${n(way)}/100`,
      check: close(now * way, old * 100),
    };
  }
  need(Math.abs(value - p) >= 2);
  if (kind === 'buys') {
    const t = r.pick(swaps(name)), key = -dir * value; need(p <= t.most[up ? 1 : 0]);
    return {
      pattern: 'math.return-buys', value: key, show: moreLess, signed: true, apart: 2, stem: `${t.tell(text, up)} ${t.ask}${whole ? 'กี่เปอร์เซ็นต์' : 'ประมาณกี่เปอร์เซ็นต์'}`,
      slips: [
        { value: -dir * p, why: `ทิศทางถูก แต่ใช้ ${n(p)}% ตามเดิมไม่ได้ เพราะต้องเทียบกับ ${n(way)} ไม่ใช่ 100` },
        { value: dir * value, why: `ขนาดถูก แต่ทิศทางผิด เพราะ ${t.keep}` },
        { value: dir * p, why: `คิดว่าสองอย่างเปลี่ยนไปทางเดียวกันเท่ากัน แต่ ${t.keep}` },
        ...(p === 50 ? [] : [{ value: -dir * (100 - p), why: `นี่คือ 100 − ${n(p)} ไม่ใช่ส่วนที่${t.other}เปลี่ยนไป` }]),
        { value: (-dir * p * 100) / (100 - dir * p), why: `เอา ${n(p)} ไปหารด้วย ${n(100 - dir * p)} แต่หลัง${up ? 'เพิ่ม' : 'ลด'}แล้วเป็น ${n(way)}` },
        { value: (-dir * p) / 2, why: `แบ่ง ${n(p)}% ให้สองอย่างเท่ากัน แต่สองอย่างนี้คูณกัน ไม่ได้บวกกัน` },
      ].filter((x) => x.value > -100),
      steps: [t.keep, `ให้ของเดิมเป็น 100 ตอนนี้เป็น ${n(way)} ดังนั้น${t.other}เป็น 100/${n(way)} เท่าของเดิม`, `เปลี่ยนไป ${n(p)}/${n(way)} × 100 ${whole ? '= ' : 'ได้ประมาณ '}${n(value)} คิดเป็น ${n(value)}% และไปทาง${up ? 'ลดลง' : 'เพิ่มขึ้น'}`],
      trap: `ต้องเทียบกับ ${n(way)} ไม่ใช่ 100 คำตอบจึงไม่ใช่ ${n(p)}%`,
      check: Math.abs((way * (100 + -dir * exact)) / 100 - 100) < 1e-6,
    };
  }
  const t = r.pick((up ? undo : recover)(name, goods)), told = r.chance(0.5), old = told ? t.grid[0] * r.int(2, t.grid[1]) : 100, now = (old * way) / 100, gap = Math.abs(old - now);
  need((t.rates ?? [p]).includes(p) && Number.isInteger(now) && (!told || old >= (t.least ?? 0)));
  const unit = told ? ` ${t.unit}` : '', asked = whole ? 'กี่เปอร์เซ็นต์' : 'ประมาณกี่เปอร์เซ็นต์';
  return {
    pattern: up ? 'math.return-down' : 'math.return-up', value, show: wholePercent, apart: 2, stem: `${told ? `${t.from(n(old))}${text}` : t.tell(text)} ${t.ask(asked)}`,
    slips: [
      { value: p, why: `${up ? 'เพิ่ม' : 'ลด'} ${n(p)}% แล้ว${up ? 'ลด' : 'เพิ่ม'} ${n(p)}% ไม่กลับมาที่เดิม เพราะครั้งหลังคิดจาก ${n(now)} ไม่ใช่ ${n(old)}` },
      { value: 100 - p, why: `นี่คือ 100 − ${n(p)} ไม่ใช่ส่วนที่ต้อง${up ? 'ลด' : 'เพิ่ม'}` },
      { value: Math.round((p * 100) / (100 - dir * p)), why: `หารด้วย ${n(100 - dir * p)} ส่วน แต่หลัง${up ? 'เพิ่มแล้วเป็น' : 'ลดแล้วเหลือ'} ${n(way)} ส่วน` },
      { value: Math.round(p - dir * (p * p) / 100), why: `เอา ${n(p)}% ของ ${n(p)} มา${up ? 'ลบ' : 'บวก'}เพิ่ม ยังไม่ได้เทียบกับ ${n(now)}` },
      { value: 2 * p, why: `คิดว่าต้องชดเชยเป็นสองเท่า ลองคิดจาก ${n(now)} ดูจะไม่ได้ ${n(old)}` },
      ...(up ? [{ value: Math.round((p * 100) / (way + p)), why: `คิดว่าหลังเพิ่มเป็น ${n(way + p)} ส่วน แต่เพิ่ม ${n(p)}% ครั้งเดียวเป็น ${n(way)} ส่วน` }, { value: Math.round(value / 2), why: `หาได้${whole ? ' ' : ''}${size} แล้วหาร 2 อีก ลดแค่นั้นยังไม่กลับไป ${n(old)}` }] : []),
      { value: Math.round(p / 2), why: `คิดแค่ครึ่งหนึ่ง ลองคิดจาก ${n(now)} ดูจะไม่ได้ ${n(old)}` },
      ...(up ? [] : [{ value: Math.round(10000 / way), why: `นี่คือ ${n(old)} เทียบกับ ${n(now)} ทั้งก้อน ต้องหักส่วนที่มีอยู่แล้ว 100% ออก` }, { value: value + p, why: `หาได้${whole ? ' ' : ''}${size} แล้วเอา ${n(p)}% ที่ลดไปมาบวกอีก` }, { value: way, why: `${n(way)} คือยอดที่เหลือหลังลด เมื่อเดิมเป็น 100` }]),
    ],
    steps: [told ? `หลัง${up ? 'เพิ่มขึ้น' : 'ลดลง'} ${n(p)}% ${up ? 'เป็น' : 'เหลือ'} ${n(old)} × ${n(way)}/100 = ${n(now)}${unit}` : `ให้ของเดิมเป็น 100 ${up ? 'เพิ่มขึ้น' : 'ลดลง'} ${n(p)}% เป็น ${n(now)}`,
      `จาก ${n(now)} กลับไป ${n(old)} ต้อง${up ? 'ลดลง' : 'เพิ่มขึ้น'} ${n(gap)}${unit}`, `เทียบกับ ${n(now)}: ${n(gap)}/${n(now)} × 100 ${whole ? '= ' : 'ได้ประมาณ '}${n(value)} คิดเป็น ${n(value)}%`],
    trap: `ครั้งหลังคิดจาก ${n(now)} ไม่ใช่จาก ${n(old)} คำตอบจึงไม่ใช่ ${n(p)}%`,
    check: Math.abs(now * (1 - (dir * exact) / 100) - old) < 1e-6 && Math.abs(exact - value) <= 0.5,
  };
}, ['return-up', 'return-down', 'return-buys', 'return-amount']);

// ---------------------------------------------------------------- a part of what is left

interface Taking {
  unit: string; from: number; to: number; step: number; has: (v: string) => string; /** The same opening when the amount is the unknown. */ some: string; take: string; left: string;
  /** What a part is taken from: at the start, and later on. */
  first: string; later: string; turns: readonly string[]; span: (k: string) => string; askTaken: string; askStart: string;
  /** The largest believable part for each use. */ most?: readonly number[];
}
const DAYS = ['วันแรก', 'วันที่สอง', 'วันที่สาม', 'วันที่สี่'] as const;
const days = (k: string): string => `ครบ ${k} วัน `;
const goods = (thing: string): Pick<Taking, 'first' | 'later'> => ({ first: `${thing}ที่มีตอนแรก`, later: `${thing}ที่เหลือ` });
const takings = (name: string): Taking[] => [
  { unit: 'ลูก', from: 80, to: 1000, step: 4, has: (v) => `แม่ค้ามีทุเรียน ${v} ลูก`, some: 'แม่ค้ามีทุเรียนจำนวนหนึ่ง', take: 'ขาย', left: 'เหลือทุเรียน', ...goods('ทุเรียน'), turns: DAYS, span: days, askTaken: 'ขายไปทั้งหมด', askStart: 'เดิมมีทุเรียนกี่ลูก' },
  { unit: 'บาท', from: 1200, to: 24000, step: 100, has: (v) => `${name}มีเงิน ${v} บาท`, some: `${name}มีเงินจำนวนหนึ่ง`, take: 'ใช้', left: 'เหลือเงิน', ...goods('เงิน'), turns: DAYS, span: days, askTaken: 'ใช้ไปทั้งหมด', askStart: `เดิม${name}มีเงินกี่บาท` },
  { unit: 'ตัว', from: 200, to: 5000, step: 10, has: (v) => `ศูนย์ประมงมีลูกปลา ${v} ตัว`, some: 'ศูนย์ประมงมีลูกปลาจำนวนหนึ่ง', take: 'ปล่อย', left: 'เหลือลูกปลา', ...goods('ลูกปลา'), turns: DAYS, span: days, askTaken: 'ปล่อยไปทั้งหมด', askStart: 'เดิมมีลูกปลากี่ตัว' },
  { unit: 'หน้า', from: 120, to: 800, step: 4, has: (v) => `นวนิยายเรื่องหนึ่งมี ${v} หน้า`, some: `${name}อ่านนวนิยายเรื่องหนึ่ง`, take: 'อ่าน', left: 'ยังเหลืออีก', first: 'จำนวนหน้าทั้งเรื่อง', later: 'จำนวนหน้าที่เหลือ', turns: ['คืนแรก', 'คืนที่สอง', 'คืนที่สาม', 'คืนที่สี่'], span: (k) => `ครบ ${k} คืน `, askTaken: 'อ่านไปทั้งหมด', askStart: 'นวนิยายเรื่องนี้มีกี่หน้า' },
  { unit: 'ลิตร', from: 100, to: 4000, step: 10, has: (v) => `ถังเก็บน้ำมีน้ำ ${v} ลิตร`, some: 'ถังเก็บน้ำมีน้ำจำนวนหนึ่ง', take: 'ใช้น้ำ', left: 'เหลือน้ำ', ...goods('น้ำ'), turns: DAYS, span: days, askTaken: 'ใช้น้ำไปทั้งหมด', askStart: 'เดิมมีน้ำในถังกี่ลิตร' },
  { unit: 'แฟ้ม', from: 80, to: 900, step: 4, has: (v) => `เจ้าหน้าที่มีเอกสารต้องตรวจ ${v} แฟ้ม`, some: 'เจ้าหน้าที่มีเอกสารต้องตรวจจำนวนหนึ่ง', take: 'ตรวจ', left: 'เหลือเอกสาร', ...goods('เอกสาร'), turns: DAYS, span: days, askTaken: 'ตรวจไปทั้งหมด', askStart: 'เดิมมีเอกสารต้องตรวจกี่แฟ้ม' },
  { unit: 'กระสอบ', from: 120, to: 1200, step: 10, has: (v) => `โกดังมีข้าวสาร ${v} กระสอบ`, some: 'โกดังมีข้าวสารจำนวนหนึ่ง', take: 'ส่งออก', left: 'เหลือข้าวสาร', ...goods('ข้าวสาร'), turns: ['สัปดาห์แรก', 'สัปดาห์ที่สอง', 'สัปดาห์ที่สาม', 'สัปดาห์ที่สี่'], span: (k) => `ครบ ${k} สัปดาห์ `, askTaken: 'ส่งออกไปทั้งหมด', askStart: 'เดิมโกดังมีข้าวสารกี่กระสอบ' },
];
/** Settings where one whole is shared out at once, so every part is counted from that whole. */
const sharings = (name: string): Taking[] => [
  { unit: 'บาท', from: 9000, to: 40000, step: 1000, has: (v) => `${name}ได้เงินเดือน ${v} บาท`, some: `${name}แบ่งเงินเดือนไว้ใช้ดังนี้`, take: '', left: 'เหลือเงินเดือน', first: 'เงินเดือน', later: 'เงินเดือนที่เหลือ', turns: ['จ่ายค่าเช่าบ้าน', 'จ่ายค่าอาหาร', 'ฝากออมทรัพย์'], span: () => '', askTaken: 'สามอย่างนี้รวมกันเป็นเงิน', askStart: `${name}ได้เงินเดือนกี่บาท`, most: [0.35, 0.4, 0.3] },
  { unit: 'ตารางวา', from: 100, to: 1200, step: 20, has: (v) => `ที่ดินแปลงหนึ่งมี ${v} ตารางวา`, some: 'ที่ดินแปลงหนึ่งแบ่งใช้ดังนี้', take: '', left: 'เหลือที่ดินว่าง', first: 'ที่ดินทั้งแปลง', later: 'ที่ดินที่เหลือ', turns: ['ใช้ปลูกบ้าน', 'ใช้ขุดบ่อ', 'ใช้ทำสวน'], span: () => '', askTaken: 'ใช้ที่ดินไปทั้งหมด', askStart: 'ที่ดินแปลงนี้มีกี่ตารางวา', most: [0.6, 0.35, 0.75] },
  { unit: 'บาท', from: 10000, to: 90000, step: 1000, has: (v) => `โครงการอบรมได้งบ ${v} บาท`, some: 'โครงการอบรมได้งบก้อนหนึ่ง', take: '', left: 'เหลืองบ', first: 'งบทั้งหมด', later: 'งบที่เหลือ', turns: ['จ่ายค่าวิทยากร', 'จ่ายค่าอาหาร', 'จ่ายค่าเอกสาร'], span: () => '', askTaken: 'จ่ายไปทั้งหมด', askStart: 'โครงการนี้ได้งบกี่บาท', most: [0.6, 0.5, 0.25] },
];
const PARTS: readonly Pair[] = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [1, 6], [3, 10], [1, 10], [1, 8]];
const asText = ([a, b]: Pair, percent: boolean): string => (percent ? `${n((a * 100) / b)}%` : `${n(a)}/${n(b)}`);

const remainder = balancedTemplate('math.remainder', 'math-percent', [3, 4], (level) => (level === 3 ? (['rest-taken', 'rest-left', 'all-taken', 'all-left'] as const) : (['rest-taken', 'rest-left', 'rest-start', 'rest-start', 'rest-round', 'all-left', 'all-start'] as const)), (r, level, kind): Problem => {
  const [base, ask] = kind.split('-') as ['rest' | 'all', 'taken' | 'left' | 'start' | 'round'];
  const name = r.pick(NAMES), rest = base === 'rest', t = r.pick(rest || r.chance(0.4) ? takings(name) : sharings(name)), same = rest && r.chance(level === 3 ? 0.6 : 0.4);
  const rounds = same ? r.int(2, level === 3 ? 3 : 4) : level === 3 ? 2 : 3;
  const one = r.pick(PARTS), parts = same ? Array.from({ length: rounds }, () => one) : Array.from({ length: rounds }, () => r.pick(PARTS));
  const percents = parts.every(([, b]) => 100 % b === 0) && r.chance(0.5), shown = parts.map((p) => asText(p, percents));
  const start = t.step * r.int(Math.ceil(t.from / t.step), Math.floor(t.to / t.step));
  // Nobody's rent is three quarters of the pay, and handouts do not eat half of a budget.
  need(parts.every(([a, b], i) => a / b <= (t.most?.[i] ?? 1)));
  need((same || new Set(shown).size === rounds) && (weight(start) <= 2 || start < 1000));
  const taken: number[] = [], lefts: number[] = [];
  let left = start;
  for (const [a, b] of parts) { const take = ((rest ? left : start) * a) / b; need(Number.isInteger(take) && take > 0 && left - take > 0); taken.push(take); left -= take; lefts.push(left); }
  const total = sum(taken), shares = parts.map(([a, b]) => a / b);
  const keepRest = product(shares.map((x) => 1 - x)), keepAll = 1 - sum(shares), span = t.span(n(rounds)), last = taken.at(-1) ?? 0;
  const lastTurn = t.turns[rounds - 1] ?? '', last2 = lefts.at(-2) ?? start;
  /** The story read the other way: every part from the original, or every part from the rest. */
  const otherLeft = start * (rest ? keepAll : keepRest);
  const each = (t.turns[0] ?? '').replace('แรก', ''), took = (i: number): string => `${t.turns[i] ?? ''}${t.take}`;
  const told = same
    ? `แต่ละ${each}${t.take} ${shown[0] ?? ''} ของ${t.later}อยู่`
    : parts.map((_, i) => `${took(i)} ${shown[i] ?? ''} ของ${rest && i > 0 ? t.later : t.first}`).join(' ');
  const has = ask === 'start' ? t.some : t.has(n(start));
  const question = { taken: `${span}${t.askTaken}กี่${t.unit}`, left: `${span}${t.left}กี่${t.unit}`, start: `${span}${t.left} ${n(left)} ${t.unit} ${t.askStart}`, round: `${lastTurn}${t.take}ไปกี่${t.unit}` }[ask];
  const lastPart = `${t.take === '' ? 'ส่วนที่' : 'ส่วนของ'}${lastTurn}`;
  const swapped = rest ? `คิดทุกครั้งจาก${t.first} แต่โจทย์ให้คิดจาก${t.later}` : `คิดครั้งหลังจาก${t.later} แต่โจทย์ให้คิดจาก${t.first}ทุกครั้ง`;
  // When next to nothing is left, every mistake gives more than the key.
  need(rest || ask !== 'left' || keepAll >= 0.15);
  const value = { taken: total, left, start, round: last }[ask];
  const slips: Record<typeof ask, Slip[]> = {
    taken: [
      { value: start - otherLeft, why: swapped },
      { value: left, why: `นี่คือจำนวนที่เหลือ โจทย์ถามจำนวนที่หมดไป` },
      { value: total - last, why: `คิดขาดไป${t.take === '' ? 'หนึ่งส่วน' : 'รอบหนึ่ง'} ยังไม่ได้รวม${lastPart}อีก ${n(last)} ${t.unit}` },
      { value: last, why: `นี่คือเฉพาะ${lastPart} ต้องรวมทุกครั้ง` },
      { value: total + (rest ? left * (shares.at(-1) ?? 0) : last), why: rest ? `คิดเกินไปหนึ่งรอบ เอา ${shown.at(-1) ?? ''} ของ ${n(left)} ที่เหลือมารวมอีก` : `รวม${lastPart}ซ้ำสองครั้ง` },
      { value: taken[0] ?? 0, why: `นี่คือเฉพาะ${lastPart.replace(lastTurn, t.turns[0] ?? '')} ต้องรวมทุกครั้ง` },
    ],
    left: [
      { value: otherLeft, why: swapped },
      { value: total, why: `นี่คือจำนวนที่หมดไป โจทย์ถามจำนวนที่เหลือ` },
      { value: last2, why: `คิดขาดไป${t.take === '' ? 'หนึ่งส่วน' : 'รอบหนึ่ง'} ยังไม่ได้หัก${lastPart}อีก ${n(last)} ${t.unit}` },
      { value: rest ? left * (1 - (shares.at(-1) ?? 0)) : left - last, why: rest ? `คิดเกินไปหนึ่งรอบ หัก ${shown.at(-1) ?? ''} ของ ${n(left)} ที่เหลือออกอีก` : `หัก${lastPart}ซ้ำสองครั้ง` },
      { value: last, why: `นี่คือ${lastPart}อย่างเดียว ไม่ใช่จำนวนที่เหลือ` },
      { value: start - last, why: `หักเฉพาะ${lastPart} ต้องหักทุกครั้ง` },
      ...taken.slice(0, -1).map((v, i) => ({ value: v, why: `นี่คือ${t.take === '' ? 'ส่วนที่' : 'ส่วนของ'}${t.turns[i] ?? ''}อย่างเดียว ไม่ใช่จำนวนที่เหลือ` })),
      ...subSlips(start, total),
    ],
    start: [
      { value: left / (rest ? keepAll : keepRest), why: swapped },
      { value: left / (1 - (shares.at(-1) ?? 0)), why: rest ? `ย้อนกลับแค่รอบเดียว ต้องย้อนให้ครบ ${n(rounds)} รอบ` : `หักแค่${lastPart} ต้องรวมส่วนที่หมดไปทั้ง ${n(rounds)} ส่วนก่อน` },
      { value: left * product(shares.map((x) => 1 + x)), why: `เอาส่วนที่หมดไปมาบวกกลับโดยคิดจากยอดที่เหลือ แต่ส่วนนั้นคิดจาก${rest ? 'ยอดก่อนหน้า' : 'ยอดทั้งหมด'}` },
      { value: total, why: `นี่คือจำนวนที่หมดไป ต้องรวมกับที่เหลือ ${n(left)} ${t.unit}ด้วย` },
      { value: left / product(shares) <= 4 * start ? left / product(shares) : NaN, why: `เอาส่วนที่หมดไปมาคูณกันแล้วหาร ต้องหารด้วยส่วนที่เหลือ` },
      { value: left / (shares.at(-1) ?? 1), why: `คิดว่า ${n(left)} คือ ${shown.at(-1) ?? ''} ที่หมดไป แต่ ${n(left)} คือส่วนที่เหลือ` },
      { value: start + left, why: `บวก ${n(left)} ซ้ำอีกครั้ง` },
      ...addSlips(total, left),
    ],
    round: [
      { value: start * (shares.at(-1) ?? 0), why: swapped },
      { value: left, why: `นี่คือจำนวนที่เหลือหลัง${lastTurn} โจทย์ถามจำนวนที่${t.take}ไป` },
      { value: taken.at(-2) ?? 0, why: `นี่คือจำนวนของ${t.turns[rounds - 2] ?? ''} คิดขาดไปหนึ่งรอบ` },
      { value: total, why: `นี่คือจำนวนที่${t.take}รวมทุกครั้ง โจทย์ถามเฉพาะ${lastTurn}` },
      { value: last2, why: `นี่คือจำนวนที่มีก่อน${lastTurn} ยังไม่ได้คูณ ${shown.at(-1) ?? ''}` },
      { value: left * (shares.at(-1) ?? 0), why: `คิดเกินไปหนึ่งรอบ เอา ${shown.at(-1) ?? ''} ไปคิดจาก ${n(left)} ที่เหลือหลัง${lastTurn}` },
    ],
  };
  const keep = parts.map(([a, b]): Pair => [b - a, b]).map((p) => asText(p, percents));
  const walk = parts.map((_, i) => `${took(i)} ${shown[i] ?? ''} ของ ${n(i === 0 || !rest ? start : lefts[i - 1] ?? 0)} = ${n(taken[i] ?? 0)} เหลือ ${n(lefts[i] ?? 0)} ${t.unit}`);
  const steps = ask === 'start'
    ? rest
      ? [same ? `แต่ละครั้ง${t.take}ไป ${shown[0] ?? ''} ของที่มี แปลว่าเหลือ ${keep[0] ?? ''} ของที่มี` : `${t.take}ไป ${shown.join(', ')} ของที่มี แปลว่าเหลือ ${keep.join(', ')} ของที่มี`, ...parts.map((_, j) => rounds - 1 - j).map((i) => `${i === 0 ? 'ตอนแรก' : `ก่อน${t.turns[i] ?? ''}`}: ${n(lefts[i] ?? 0)} ÷ ${keep[i] ?? ''} = ${n(i === 0 ? start : lefts[i - 1] ?? 0)} ${t.unit}`)]
      : [`หมดไปรวม ${shown.join(' + ')} = ${percents ? `${n(sum(shares) * 100)}%` : fractionOf(sum(shares), parts)} ของทั้งหมด`, `เหลือ ${percents ? `${n(keepAll * 100)}%` : fractionOf(keepAll, parts)} ของทั้งหมด ซึ่งเท่ากับ ${n(left)} ${t.unit}`, `ทั้งหมด = ${n(left)} ÷ ${percents ? `${n(keepAll * 100)}%` : fractionOf(keepAll, parts)} = ${n(start)} ${t.unit}`]
    : [...walk, ...(ask === 'taken' ? [`รวม ${taken.map(n).join(' + ')} = ${n(total)} ${t.unit}`] : [])];
  need(t.take !== '' || rounds === 3 || ask !== 'taken' || !t.askTaken.startsWith('สาม'));
  return {
    pattern: ask === 'start' ? (rest ? 'math.remainder-start' : 'math.remainder-whole') : rest ? 'math.remainder-rest' : 'math.remainder-all', value, show: inUnit(t.unit),
    stem: `${has} ${told} ${question}`, slips: slips[ask], steps,
    trap: rest ? `แต่ละครั้งคิดจากที่เหลือ จะเอา${percents ? 'เปอร์เซ็นต์' : 'เศษส่วน'}มาบวกกันไม่ได้` : `โจทย์ให้คิดจาก${t.first}ทุกครั้ง ไม่ใช่จาก${t.later}`,
    check: close(start * (rest ? keepRest : keepAll), left) && close(total + left, start),
  };
}, ['remainder-rest', 'remainder-all', 'remainder-start', 'remainder-whole']);
/** A sum of the story's fractions, over their common bottom number. */
function fractionOf(v: number, parts: readonly Pair[]): string {
  const b = parts.reduce((m, [, q]) => (m * q) / gcd(m, q), 1), a = Math.round(v * b);
  need(close(a / b, v) && b <= 60);
  return reduced(a, b);
}

// ---------------------------------------------------------------- simple interest, any unknown

const MONEY = (name: string): { put: (p: string) => string; got: (i: string) => string; all: (t: string) => string; askGot: string; askAll: string; askPut: string; lend: string; /** Believable rates for one year, in percent. */ rates: readonly number[]; /** Also for a number of months. */ months?: true }[] => [
  { put: (p) => `${name}ฝากเงินไว้ ${p} บาท`, got: (i) => `ได้ดอกเบี้ย ${i} บาท`, all: (t) => `มีเงินในบัญชีรวมดอกเบี้ย ${t} บาท`, askGot: 'ได้ดอกเบี้ยกี่บาท', askAll: 'มีเงินในบัญชีรวมดอกเบี้ยกี่บาท', askPut: 'ฝากเงินไว้กี่บาท', lend: `${name}ฝากเงินก้อนหนึ่ง`, rates: [1, 1.5, 2, 2.5, 3], months: true },
  { put: (p) => `${name}กู้เงินสหกรณ์ ${p} บาท`, got: (i) => `เสียดอกเบี้ย ${i} บาท`, all: (t) => `ต้องคืนเงินต้นพร้อมดอกเบี้ย ${t} บาท`, askGot: 'เสียดอกเบี้ยกี่บาท', askAll: 'ต้องคืนเงินต้นพร้อมดอกเบี้ยกี่บาท', askPut: 'กู้เงินมากี่บาท', lend: `${name}กู้เงินสหกรณ์ก้อนหนึ่ง`, rates: [4, 5, 6, 7, 8, 9], months: true },
  { put: (p) => `${name}ซื้อพันธบัตร ${p} บาท`, got: (i) => `ได้ดอกเบี้ย ${i} บาท`, all: (t) => `ได้เงินต้นคืนพร้อมดอกเบี้ย ${t} บาท`, askGot: 'ได้ดอกเบี้ยกี่บาท', askAll: 'ได้เงินต้นคืนพร้อมดอกเบี้ยกี่บาท', askPut: 'ซื้อพันธบัตรไว้กี่บาท', lend: `${name}ซื้อพันธบัตรไว้จำนวนหนึ่ง`, rates: [2, 2.5, 3, 3.5, 4] },
  { put: (p) => `${name}ให้เพื่อนกู้เงิน ${p} บาท`, got: (i) => `ได้ดอกเบี้ย ${i} บาท`, all: (t) => `ได้เงินคืนพร้อมดอกเบี้ย ${t} บาท`, askGot: 'ได้ดอกเบี้ยกี่บาท', askAll: 'ได้เงินคืนพร้อมดอกเบี้ยกี่บาท', askPut: 'ให้เพื่อนกู้เงินไปกี่บาท', lend: `${name}ให้เพื่อนกู้เงินจำนวนหนึ่ง`, rates: [3, 4, 5, 6, 8, 10], months: true },
  { put: (p) => `ร้านค้าแห่งหนึ่งกู้เงินกองทุนหมู่บ้าน ${p} บาท`, got: (i) => `จ่ายดอกเบี้ย ${i} บาท`, all: (t) => `จ่ายคืนเงินต้นกับดอกเบี้ย ${t} บาท`, askGot: 'จ่ายดอกเบี้ยกี่บาท', askAll: 'จ่ายคืนเงินต้นกับดอกเบี้ยกี่บาท', askPut: 'กู้เงินมากี่บาท', lend: 'ร้านค้าแห่งหนึ่งกู้เงินกองทุนหมู่บ้านก้อนหนึ่ง', rates: [3, 4, 5, 6, 8], months: true },
  { put: (p) => `ชมรมแห่งหนึ่งนำเงิน ${p} บาทไปฝากประจำ`, got: (i) => `ได้ดอกเบี้ย ${i} บาท`, all: (t) => `ถอนเงินต้นพร้อมดอกเบี้ยได้ ${t} บาท`, askGot: 'ได้ดอกเบี้ยกี่บาท', askAll: 'ถอนเงินต้นพร้อมดอกเบี้ยได้กี่บาท', askPut: 'นำเงินไปฝากกี่บาท', lend: 'ชมรมแห่งหนึ่งนำเงินก้อนหนึ่งไปฝากประจำ', rates: [1.5, 2, 2.5, 3], months: true },
];

const interestFind = balancedTemplate('math.interest-find', 'math-percent', [3], () => ['rate', 'years', 'principal', 'months'] as const, (r, _level, kind): Problem => {
  const t = r.pick(MONEY(r.pick(NAMES)).filter((m) => kind !== 'months' || m.months === true)), withAll = r.chance(0.5);
  const P = r.int(2, 60) * 1000, rate = r.pick(t.rates);
  if (kind === 'months') {
    const m = r.pick([2, 3, 4, 6, 8, 9, 10, 15, 18]), year = (P * rate) / 100, I = (year * m) / 12, all = P + I, value = withAll ? all : I;
    need(Number.isInteger(I) && I >= 20);
    const plus = withAll ? P : 0;
    return {
      pattern: 'math.interest-months', value, show: inUnit('บาท'), stem: `${t.put(n(P))} ดอกเบี้ยคงต้นร้อยละ ${n(rate)} ต่อปี ครบ ${n(m)} เดือน ${withAll ? t.askAll : t.askGot}`,
      slips: [
        { value: plus + year, why: `นี่คือดอกเบี้ยเต็ม 1 ปี แต่ครั้งนี้${m > 12 ? 'นานถึง' : 'แค่'} ${n(m)} เดือน` },
        { value: plus + (year * m) / 10, why: 'คิดว่า 1 ปีมี 10 เดือน ต้องหารด้วย 12' },
        withAll ? { value: I, why: `นี่คือดอกเบี้ยอย่างเดียว ต้องบวกเงินต้น ${n(P)} ด้วย` } : { value: all, why: 'นี่คือเงินต้นรวมดอกเบี้ย โจทย์ถามดอกเบี้ย' },
        { value: plus + year * m, why: `อัตราร้อยละ ${n(rate)} เป็นของทั้งปี ไม่ใช่ของแต่ละเดือน` },
        ...(m < 12 ? [{ value: plus + (year * (12 - m)) / 12, why: `คิดจาก ${n(12 - m)} เดือนที่เหลือของปี ไม่ใช่ ${n(m)} เดือน` }] : []),
        { value: plus + (year * (m + 1)) / 12, why: `นับเกินไปหนึ่งเดือน โจทย์บอกแค่ ${n(m)} เดือน` },
        { value: plus + (year * (m - 1)) / 12, why: `นับขาดไปหนึ่งเดือน ต้องคิดครบ ${n(m)} เดือน` },
        ...(withAll ? [{ value: P - I, why: `เอาดอกเบี้ย ${n(I)} บาทไปลบเงินต้น ต้องบวก` }] : []),
        { value: plus + year / 12, why: `นี่เป็นดอกเบี้ยแค่ 1 เดือน ต้องคูณ ${n(m)} เดือน` },
        { value: plus + I / 2, why: `คิดดอกเบี้ยแค่ ${n(I / 2)} บาท ซึ่งเป็นครึ่งเดียวของ ${n(m)} เดือน` },
        { value: plus + 2 * I, why: `คิดดอกเบี้ย ${n(I)} บาทของ ${n(m)} เดือนซ้ำสองครั้ง` },
      ],
      steps: [`ดอกเบี้ย 1 ปี = ${n(P)} × ${n(rate)}/100 = ${n(year)} บาท`, `${n(m)} เดือนคือ ${n(m)}/12 ปี คิดเป็นดอกเบี้ย ${n(year)} × ${n(m)}/12 = ${n(I)} บาท`, ...(withAll ? [`รวมเงินต้น ${n(P)} + ${n(I)} = ${n(all)} บาท`] : [])],
      trap: `อัตราดอกเบี้ยเป็นของ 1 ปี ต้องคิดเฉพาะ ${n(m)}/12 ปี`, check: close(I / P / (rate / 100) * 12, m),
    };
  }
  const y = r.int(2, 8), year = (P * rate) / 100, I = year * y, all = P + I, given = withAll ? t.all(n(all)) : t.got(n(I)), first = withAll ? [`ดอกเบี้ยอย่างเดียว ${n(all)} − ${n(P)} = ${n(I)} บาท`] : [];
  need(Number.isInteger(year));
  if (kind === 'rate') return {
    pattern: 'math.interest-rate', value: rate, show: inPercent, apart: 0.5, stem: `${t.put(n(P))} คิดดอกเบี้ยคงต้น ครบ ${n(y)} ปี ${given} อัตราดอกเบี้ยร้อยละเท่าไรต่อปี`,
    slips: [
      { value: rate * y, why: `นี่คือดอกเบี้ยรวม ${n(y)} ปี ยังไม่ได้หารจำนวนปี` },
      ...(withAll ? [{ value: (I / all / y) * 100, why: `เอาดอกเบี้ยไปหาร ${n(all)} ที่รวมดอกเบี้ยแล้ว ต้องหารเงินต้น ${n(P)}` }] : []),
      { value: (rate * y) / (y - 1), why: `หารด้วย ${n(y - 1)} ปี แต่ครบ ${n(y)} ปี` },
      { value: (rate * y) / (y + 1), why: `หารด้วย ${n(y + 1)} ปี แต่ครบ ${n(y)} ปี` },
      { value: y, why: `${n(y)} คือจำนวนปี ไม่ใช่อัตราดอกเบี้ย` },
      { value: 2 * rate, why: `ลองคิดกลับ: ร้อยละ ${n(2 * rate)} จะเป็นดอกเบี้ย ${n(2 * I)} บาท มากเกินไป` },
      ...[rate / 2, rate - 1, rate - 0.5, rate + 1].filter((v) => v > 0).map((v) => ({ value: v, why: `ลองคิดกลับ: ร้อยละ ${n(v)} ครบ ${n(y)} ปีจะเป็นดอกเบี้ย ${n((P * v * y) / 100)} บาท ${v < rate ? 'น้อย' : 'มาก'}เกินไป` })),
    ],
    steps: [...first, `ดอกเบี้ยปีละ ${n(I)} ÷ ${n(y)} = ${n(year)} บาท`, `เทียบกับเงินต้น: ${n(year)}/${n(P)} × 100 = ${n(rate)} คิดเป็น ${n(rate)}% ต่อปี`],
    trap: withAll ? `${n(all)} บาทรวมเงินต้นอยู่ด้วย ต้องหักออกก่อนจึงเหลือดอกเบี้ย` : `อัตราดอกเบี้ยเป็นของ 1 ปี ต้องหาร ${n(y)} ปีก่อน`, check: close((P * rate * y) / 100, I),
  };
  if (kind === 'years') return {
    pattern: 'math.interest-years', value: y, show: inUnit('ปี'), stem: `${t.put(n(P))} ดอกเบี้ยคงต้นร้อยละ ${n(rate)} ต่อปี ครบกี่ปีจึง${given}`,
    slips: [
      { value: rate * y, why: `นี่คือดอกเบี้ยรวมเป็นร้อยละของเงินต้น ยังไม่ได้หารด้วยอัตรา ${n(rate)} ต่อปี` },
      ...(withAll ? [{ value: I / ((all * rate) / 100), why: `คิดดอกเบี้ยจาก ${n(all)} ต้องคิดจากเงินต้น ${n(P)}` }] : []),
      { value: y + 1, why: `ครบ ${n(y + 1)} ปีจะเป็นดอกเบี้ย ${n(year * (y + 1))} บาท เกินไปหนึ่งปี` },
      { value: y - 1, why: `ครบ ${n(y - 1)} ปีเป็นดอกเบี้ยแค่ ${n(year * (y - 1))} บาท ขาดไปหนึ่งปี` },
      { value: rate, why: `${n(rate)} คืออัตราดอกเบี้ย ไม่ใช่จำนวนปี` },
      { value: 2 * y, why: `ครบ ${n(2 * y)} ปีจะเป็นดอกเบี้ยถึง ${n(2 * I)} บาท มากเป็นสองเท่าของ ${n(I)} บาท` },
      { value: y - 2, why: `ครบ ${n(y - 2)} ปีเป็นดอกเบี้ยแค่ ${n(year * (y - 2))} บาท ขาดไปสองปี` },
      { value: y / 2, why: `ครบ ${n(y / 2)} ปีเป็นดอกเบี้ยแค่ ${n(I / 2)} บาท แค่ครึ่งเดียว` },
    ],
    steps: [...first, `ดอกเบี้ยปีละ ${n(P)} × ${n(rate)}/100 = ${n(year)} บาท`, `ใช้เวลา ${n(I)} ÷ ${n(year)} = ${n(y)} ปี`],
    trap: withAll ? `${n(all)} บาทรวมเงินต้นอยู่ด้วย ต้องหักออกก่อนจึงเหลือดอกเบี้ย` : 'หาดอกเบี้ยของ 1 ปีก่อน แล้วดูว่าต้องใช้กี่ปี', check: close((I * 100) / (P * rate), y),
  };
  return {
    pattern: 'math.interest-principal', value: P, show: inUnit('บาท'), stem: `${t.lend} ดอกเบี้ยคงต้นร้อยละ ${n(rate)} ต่อปี ครบ ${n(y)} ปี ${given} ${t.askPut}`,
    slips: [
      ...(withAll ? [{ value: all - (all * rate * y) / 100, why: `เอา ${n(rate * y)}% ของ ${n(all)} ไปหักออก แต่ดอกเบี้ยคิดจากเงินต้น ไม่ใช่จากยอดรวม` }, { value: (all * 100) / (100 + rate), why: `คิดดอกเบี้ยแค่ 1 ปี ต้องคิด ${n(y)} ปี` }, { value: I, why: 'นี่คือดอกเบี้ย ไม่ใช่เงินต้น' }]
        : [{ value: (I * 100) / rate, why: `ลืมหารด้วยจำนวนปี ดอกเบี้ย ${n(I)} บาทเป็นของ ${n(y)} ปี` }, { value: (I * 100) / y, why: `เอา ${n(I)} หาร ${n(y)} แล้วคูณ 100 โดยลืมหารด้วยอัตราดอกเบี้ย ${n(rate)}` }, { value: all, why: 'นี่คือเงินต้นรวมดอกเบี้ย' }]),
      { value: P - I, why: 'หักดอกเบี้ยออกจากเงินต้นอีก ทั้งที่หาเงินต้นได้แล้ว' },
      { value: (P * y) / (y - 1), why: `คิดดอกเบี้ยแค่ ${n(y - 1)} ปี แต่โจทย์บอกว่าครบ ${n(y)} ปี` },
      { value: (P * y) / (y + 1), why: `คิดดอกเบี้ยเป็น ${n(y + 1)} ปี แต่โจทย์บอกว่าครบ ${n(y)} ปี` },
    ],
    steps: withAll
      ? [`${n(y)} ปีคิดดอกเบี้ย ${n(rate)} × ${n(y)} = ${n(rate * y)} ส่วน จากเงินต้น 100 ส่วน`, `ให้เงินต้นเป็น 100 ส่วน ยอดรวมเป็น ${n(100 + rate * y)} ส่วน คือ ${n(all)} บาท`, `เงินต้น = ${n(all)} × 100/${n(100 + rate * y)} = ${n(P)} บาท`]
      : [`ดอกเบี้ยปีละ ${n(I)} ÷ ${n(y)} = ${n(year)} บาท`, `ร้อยละ ${n(rate)} ของเงินต้นคือ ${n(year)} บาท`, `เงินต้น = ${n(year)} × 100/${n(rate)} = ${n(P)} บาท`],
    trap: withAll ? `${n(all)} บาทรวมดอกเบี้ยแล้ว จึงเป็น ${n(100 + rate * y)} ส่วน ไม่ใช่ 100 ส่วน` : `ดอกเบี้ยที่ให้มาเป็นของ ${n(y)} ปี ต้องทำให้เหลือปีเดียวก่อน`, check: close(P + (P * rate * y) / 100, all),
  };
}, ['interest-rate', 'interest-years', 'interest-principal', 'interest-months']);

export const mathPercentMoreTemplates: Template[] = [partOf, raise, profitRate, before, back, remainder, interestFind].map(oneStyle);
