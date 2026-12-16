// One step only: x + b = c, x − b = c, ax = c and x/a = c, in signs, in words and in tiny stories.
import type { Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { numbered, roomy } from './numbered.ts';
import { addSlips, balancedTemplate, inUnit, n, need, subSlips, tableSlips, twoNames, whole, type Problem, type Slip } from './problem.ts';

const KINDS = ['add', 'take', 'times', 'share'] as const;
type Kind = (typeof KINDS)[number];
/** A tiny story about `by` (added, taken, times or shares) and the `c` it comes to. `x` and `by` bound the numbers to what such a thing can be. */
interface Tale { say: (by: string, c: string) => string; let: string; unit: string; x: readonly [number, number]; by: readonly [number, number] }

/** Numbers that the lesson works out itself, as "by,c". */
const SHOWN: Readonly<Record<Kind, readonly string[]>> = {
  add: ['14,52', '9,25', '3,11', '5,40', '27,64'], take: ['8,15', '9,25', '13,29', '35,48'],
  times: ['6,270', '6,78', '2,14', '5,40', '7,161', '8,136', '9,405', '7,112', '8,280'], share: ['4,70', '4,7', '5,40', '8,6'],
};
export const shownInLesson = (kind: Kind, by: number, c: number): boolean => SHOWN[kind].includes(`${String(by)},${String(c)}`);

const buy = (what: string, each: string, low: number, high: number): Tale => ({ say: (a, c) => `ซื้อ${what} ${a} ${each} ราคาเท่ากัน จ่ายไป ${c} บาท ${what}${each}ละกี่บาท`, let: `ราคา 1 ${each}`, unit: 'บาท', x: [low, high], by: [2, 9] });
const tales = (A: string): Readonly<Record<Kind, readonly Tale[]>> => ({
  add: [
    { say: (b, c) => `ในตู้เย็นมีไข่อยู่แล้ว ซื้อมาเพิ่ม ${b} ฟอง รวมเป็น ${c} ฟอง เดิมมีไข่กี่ฟอง`, let: 'จำนวนไข่เดิม', unit: 'ฟอง', x: [11, 24], by: [6, 30] },
    { say: (b, c) => `กระปุกออมสินมีเงินอยู่แล้ว ${A}หยอดเพิ่ม ${b} บาท นับได้ ${c} บาท เดิมในกระปุกมีกี่บาท`, let: 'เงินเดิมในกระปุก', unit: 'บาท', x: [11, 79], by: [6, 49] },
    { say: (b, c) => `บนรถเมล์มีคนอยู่แล้ว ถึงป้ายมีคนขึ้นเพิ่ม ${b} คน รวมเป็น ${c} คน ก่อนถึงป้ายมีกี่คน`, let: 'จำนวนคนก่อนถึงป้าย', unit: 'คน', x: [11, 35], by: [6, 18] },
    { say: (b, c) => `${A}อ่านหนังสือค้างไว้ วันนี้อ่านต่ออีก ${b} หน้า รวมอ่านไปแล้ว ${c} หน้า ก่อนวันนี้อ่านไปกี่หน้า`, let: 'จำนวนหน้าที่อ่านก่อนวันนี้', unit: 'หน้า', x: [11, 79], by: [6, 45] },
    { say: (b, c) => `ชั้นวางมีหนังสืออยู่แล้ว วางเพิ่มอีก ${b} เล่ม รวมเป็น ${c} เล่ม เดิมมีหนังสือกี่เล่ม`, let: 'จำนวนหนังสือเดิม', unit: 'เล่ม', x: [11, 79], by: [6, 40] },
  ],
  take: [
    { say: (b, c) => `${A}ซื้อข้าวไป ${b} บาท เหลือเงิน ${c} บาท ก่อนซื้อมีเงินกี่บาท`, let: 'เงินก่อนซื้อ', unit: 'บาท', x: [40, 128], by: [30, 49] },
    { say: (b, c) => `ในลังมีแก้ว แตกไป ${b} ใบ เหลือแก้วดี ${c} ใบ เดิมมีแก้วกี่ใบ`, let: 'จำนวนแก้วเดิม', unit: 'ใบ', x: [40, 96], by: [6, 12] },
    { say: (b, c) => `ร้านทำขนมไว้ถาดหนึ่ง ขายไป ${b} ชิ้น เหลือ ${c} ชิ้น ทำไว้กี่ชิ้น`, let: 'จำนวนขนมที่ทำไว้', unit: 'ชิ้น', x: [17, 80], by: [6, 49] },
    { say: (b, c) => `ในห้องประชุมมีคนกลับไปก่อน ${b} คน เหลือ ${c} คน เดิมมีกี่คน`, let: 'จำนวนคนเดิม', unit: 'คน', x: [17, 110], by: [6, 45] },
    { say: (b, c) => `ใช้กระดาษในแฟ้มไป ${b} แผ่น เหลือ ${c} แผ่น เดิมมีกระดาษกี่แผ่น`, let: 'จำนวนกระดาษเดิม', unit: 'แผ่น', x: [17, 110], by: [6, 49] },
  ],
  times: [buy('ปากกา', 'ด้าม', 6, 25), buy('สมุด', 'เล่ม', 12, 45), buy('ไข่ต้ม', 'ฟอง', 6, 12), buy('ไอศกรีม', 'แท่ง', 8, 40), buy('ขนมปัง', 'ชิ้น', 10, 45), buy('นม', 'กล่อง', 9, 25), buy('ดอกกุหลาบ', 'ดอก', 10, 35)],
  share: [
    { say: (a, c) => `แบ่งเงินก้อนหนึ่งให้หลาน ${a} คนเท่ากัน ได้คนละ ${c} บาท เงินก้อนนั้นมีกี่บาท`, let: 'เงินทั้งก้อน', unit: 'บาท', x: [40, 500], by: [2, 6] },
    { say: (a, c) => `แบ่งลูกอมทั้งถุงให้เด็ก ${a} คนเท่ากัน ได้คนละ ${c} เม็ด ทั้งถุงมีลูกอมกี่เม็ด`, let: 'จำนวนลูกอมทั้งถุง', unit: 'เม็ด', x: [12, 120], by: [2, 9] },
    { say: (a, c) => `ตัดเชือกเส้นหนึ่งเป็น ${a} ท่อนเท่ากัน ได้ท่อนละ ${c} เซนติเมตร เชือกทั้งเส้นยาวกี่เซนติเมตร`, let: 'ความยาวเชือกทั้งเส้น', unit: 'เซนติเมตร', x: [30, 500], by: [2, 9] },
    { say: (a, c) => `จัดเก้าอี้ทั้งหมดเป็น ${a} แถวเท่ากัน ได้แถวละ ${c} ตัว มีเก้าอี้ทั้งหมดกี่ตัว`, let: 'จำนวนเก้าอี้ทั้งหมด', unit: 'ตัว', x: [18, 220], by: [3, 9] },
    { say: (a, c) => `หารค่าอาหารมื้อหนึ่ง ${a} คนเท่ากัน จ่ายคนละ ${c} บาท ค่าอาหารทั้งหมดกี่บาท`, let: 'ค่าอาหารทั้งหมด', unit: 'บาท', x: [90, 500], by: [2, 8] },
  ],
});

const entries = (slips: readonly Slip[]): (readonly [number, () => string])[] => slips.map((s) => [s.value, () => s.why]);
/** What goes wrong in each of the four, the most tempting first. Nothing here needs more than the one step the lesson teaches. */
const slipsOf = (kind: Kind, b: number, c: number, x: number, told: boolean): Slip[] => {
  const [B, C] = [n(b), n(c)];
  if (kind === 'add') {
    const units = Math.abs((c % 10) - (b % 10)), swapped = (Math.floor(c / 10) - Math.floor(b / 10)) * 10 + units;
    return whole([c + b, () => `เอา ${C} + ${B} แต่ ${B} บวกอยู่แล้ว จะแก้ต้องลบ`], [c, () => `${C} คือผลหลังบวก ${B} แล้ว ยังไม่ได้ลบ ${B} ออก`],
      [c % 10 < b % 10 ? swapped : NaN, () => `หลักหน่วยคิด ${n(b % 10)} − ${n(c % 10)} แทนที่จะยืมสิบมาเป็น ${n((c % 10) + 10)} − ${n(b % 10)}`],
      [b, () => (told ? `${B} คือจำนวนที่เพิ่มเข้าไป โจทย์ถามของเดิม` : `${B} คือตัวที่บวกเข้าไป ไม่ใช่จำนวนที่ถาม`)], [x - b, () => `ลบ ${B} ได้ ${n(x)} แล้วยังลบ ${B} ซ้ำอีก`], ...entries(subSlips(c, b).filter((s) => Math.abs(s.value - x) === 10)));
  }
  if (kind === 'take') return whole([c - b, () => `เอา ${C} − ${B} แต่ ${B} ลบอยู่แล้ว จะแก้ต้องบวกคืน`], [c, () => `${C} คือผลหลังลบ ${B} แล้ว ยังไม่ได้บวก ${B} คืน`], ...entries(addSlips(c, b).filter((s) => Math.abs(s.value - x) === 10)), [b, () => (told ? `${B} คือจำนวนที่หายไป โจทย์ถามของเดิม` : `${B} คือตัวที่ลบออก ไม่ใช่จำนวนที่ถาม`)], [x + b, () => `บวก ${B} ได้ ${n(x)} แล้วยังบวก ${B} ซ้ำอีก`]);
  if (kind === 'times') return whole([c - b, () => `เอา ${C} − ${B} แต่ ${B} คูณอยู่ ต้องแก้ด้วยการหาร`], [c * b, () => `เอา ${C} × ${B} คูณซ้ำอีกรอบ ต้องทำตรงข้ามคือหาร`], [c, () => `${C} คือผลหลังคูณ ${B} แล้ว ยังไม่ได้หาร ${B}`],
    [x - 1, () => `หยุดที่ ${B} × ${n(x - 1)} = ${n(b * (x - 1))} ยังขาดอีก ${B}`], [x + 1, () => `หยุดที่ ${B} × ${n(x + 1)} = ${n(b * (x + 1))} เกินไป ${B}`], [c / b / 2, () => `${C} ÷ ${B} = ${n(x)} แล้วหารสองอีก ไม่ต้องหาร`],
    [x >= 20 ? x - 10 : NaN, () => `หารหลักสิบขาดไป ${B} × ${n(x - 10)} = ${n(b * (x - 10))} ยังไม่ถึง ${C}`], [x >= 14 ? x + 10 : NaN, () => `หารหลักสิบเกินไป ${B} × ${n(x + 10)} = ${n(b * (x + 10))} เกิน ${C}`], [x > b ? b : NaN, () => `${B} คือตัวที่คูณอยู่ ไม่ใช่ค่าที่ถาม`], [c + b, () => `เอา ${C} + ${B} แต่ ${B} คูณอยู่ ต้องแก้ด้วยการหาร`]);
  const carried = Math.floor((b * (c % 10)) / 10) * 10;
  return whole([c / b, () => `เอา ${C} ÷ ${B} หารซ้ำอีกรอบ ต้องทำตรงข้ามคือคูณ`], [c + b, () => `เอา ${C} + ${B} แต่ ${B} หารอยู่ ต้องแก้ด้วยการคูณ`], [c, () => `${C} คือผลหลังหาร ${B} แล้ว ยังไม่ได้คูณ ${B}`],
    [c >= 10 && carried > 0 ? x - carried : NaN, () => `คูณ ${C} × ${B} แล้วลืมทด ${n(carried / 10)} ได้ ${n(x - carried)} ที่ถูกคือ ${n(x)}`], [c - b, () => `เอา ${C} − ${B} แต่ ${B} หารอยู่ ต้องแก้ด้วยการคูณ`], ...entries(tableSlips(c, b)), [2 * x, () => `${C} × ${B} = ${n(x)} แล้วคูณสองอีก ไม่ต้องคูณ`]);
};

const UNDO = { add: ['บวก', 'ลบ', '−'], take: ['ลบ', 'บวก', '+'], times: ['คูณ', 'หาร', '÷'], share: ['หาร', 'คูณ', '×'] } as const;
const oneStepProblem = (r: Rng, kind: Kind): Problem => {
  const form = r.pick(['signs', 'words', 'tale', 'tale'] as const), [A] = twoNames(r), tale = r.pick(tales(A)[kind]);
  const told = form === 'tale', big = kind === 'add' || kind === 'take', b = told ? r.int(...tale.by) : big ? r.int(6, 49) : r.int(2, 9);
  const x = kind === 'times' ? (told ? r.int(...tale.x) : r.int(6, 45)) : kind === 'add' ? r.int(11, 79) : kind === 'take' ? r.int(11, 79) + b : r.int(6, 70) * b;
  const c = { add: x + b, take: x - b, times: x * b, share: x / b }[kind];
  need(b !== c && x !== b && (kind !== 'add' || c <= 99) && !shownInLesson(kind, b, c) && (!told || (x >= tale.x[0] && x <= tale.x[1])));
  const [B, C] = [n(b), n(c)], [done, undo, sign] = UNDO[kind], left = { add: `x + ${B}`, take: `x − ${B}`, times: `${B}x`, share: r.chance(0.5) ? `x/${B}` : `x ÷ ${B}` }[kind], line = `${left} = ${C}`;
  const tail = told ? ` ${tale.unit}` : '', back = { add: `${n(x)} + ${B}`, take: `${n(x)} − ${B}`, times: `${B} × ${n(x)}`, share: `${n(x)} ÷ ${B}` }[kind];
  return {
    pattern: 'math.one-step', value: x, show: told ? inUnit(tale.unit) : n,
    stem: form === 'signs' ? r.pick([`ถ้า ${line} แล้ว x มีค่าเท่าใด`, `${line} ค่าของ x คือเท่าใด`]) : form === 'words' ? `จำนวนหนึ่ง${done}${kind === 'times' || kind === 'share' ? 'ด้วย' : ''} ${B} ได้ ${C} จำนวนนั้นคือเท่าใด` : tale.say(B, C),
    slips: slipsOf(kind, b, c, x, told),
    steps: [...(form === 'signs' ? [] : [`ให้ x แทน${form === 'words' ? 'จำนวนนั้น' : tale.let} จะได้ ${line}`]), `${done} ${B} อยู่ จึง${undo} ${B} ทั้งสองข้าง: x = ${C} ${sign} ${B} = ${n(x)}${tail}`, `ตรวจ: ${back} = ${C} ตรงกับโจทย์`],
    trap: `${done}อยู่ แก้ด้วย${undo} ไม่ใช่${done}ซ้ำ`, check: { add: c - b, take: c + b, times: c / b, share: c * b }[kind] === x,
  };
};

/** The first lesson on x: one thing has been done to it, and the opposite gets it back. */
export const oneStep: Template = balancedTemplate('equation-one-step', 'math-equation', [1], () => KINDS, (r, _level, kind) => roomy(r, numbered(oneStepProblem(r, kind))), ['one-step']);
