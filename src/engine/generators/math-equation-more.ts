import type { Draft, Level, Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { numbered, roomy } from './numbered.ts';
import { oneStep } from './one-step.ts';
import { addSlips, balancedTemplate, close, get, inUnit, lcm, n, need, oneStyle, subSlips, twoNames, whole, type Problem, type Slip } from './problem.ts';

const range = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
const add = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);
/** A number with a true minus sign. */
export const signed = (v: number): string => (v < 0 ? `−${n(-v)}` : n(v));
/** "3x", "x": a one in front of a letter is not written. */
export const times = (k: number, letter: string): string => (k === 1 ? letter : `${n(k)}${letter}`);
/** A multiple of `step` from `from` to `to`. */
const by = (r: Rng, from: number, to: number, step: number): number => r.int(Math.ceil(from / step), Math.floor(to / step)) * step;

const equationTemplate = <K extends string>(id: string, levels: Level[], kinds: (level: Level) => readonly K[], make: (r: Rng, level: Level, kind: K) => Problem, patterns: readonly string[]): Template =>
  balancedTemplate(id, 'math-equation', levels, kinds, (r, level, kind) => roomy(r, numbered(make(r, level, kind))), patterns);

// ---------------------------------------------------------------- one unknown

/** `a` things at x each, and `b` on top (or taken off). */
interface Deal { say: (a: string, b: string, c: string) => string; minus?: true; few?: true; let: string; unit: string; x: readonly [number, number, number]; a: readonly [number, number]; b: readonly [number, number, number] }
const deals = (A: string): readonly Deal[] => [
  { say: (a, b, c) => `ซื้อปากกา ${a} ด้าม ราคาเท่ากัน กับแฟ้ม 1 แฟ้มราคา ${b} บาท จ่ายไปทั้งหมด ${c} บาท ปากการาคาด้ามละกี่บาท`, let: 'ราคาปากกา 1 ด้าม', unit: 'บาท', x: [6, 30, 1], a: [3, 9], b: [15, 60, 5] },
  { say: (a, b, c) => `${A}มีเงินเก็บอยู่แล้ว ${b} บาท เก็บเพิ่มเดือนละเท่า ๆ กันอีก ${a} เดือน รวมเป็น ${c} บาท เก็บเพิ่มเดือนละกี่บาท`, let: 'เงินที่เก็บเพิ่มต่อเดือน', unit: 'บาท', x: [200, 1500, 100], a: [3, 8], b: [500, 3000, 100] },
  { say: (a, b, c) => `แบ่งขนม ${c} ชิ้นใส่ถุง ${a} ถุง ถุงละเท่ากัน แล้วยังเหลืออีก ${b} ชิ้น ใส่ถุงละกี่ชิ้น`, let: 'จำนวนขนมใน 1 ถุง', unit: 'ชิ้น', x: [6, 20, 1], a: [4, 12], b: [2, 11, 1], few: true },
  { say: (a, b, c) => `เช่าห้อง ${a} เดือน ค่าเช่าเดือนละเท่ากัน รวมกับเงินประกัน ${b} บาท จ่ายไป ${c} บาท ค่าเช่าเดือนละกี่บาท`, let: 'ค่าเช่า 1 เดือน', unit: 'บาท', x: [2000, 6000, 500], a: [2, 6], b: [1000, 5000, 1000] },
  { say: (a, b, c) => `ค่าจ้างรถขนของคิดค่าเริ่มต้น ${b} บาท แล้วบวกอีกกิโลเมตรละ ${a} บาท ถ้าจ่ายไป ${c} บาท ขนของไปไกลกี่กิโลเมตร`, let: 'ระยะทางเป็นกิโลเมตร', unit: 'กิโลเมตร', x: [8, 40, 1], a: [10, 20], b: [100, 400, 50] },
  { say: (a, b, c) => `ซื้อสมุด ${a} เล่ม ราคาเท่ากัน ได้ส่วนลดรวม ${b} บาท จ่ายจริง ${c} บาท สมุดราคาเต็มเล่มละกี่บาท`, minus: true, let: 'ราคาเต็มของสมุด 1 เล่ม', unit: 'บาท', x: [15, 45, 1], a: [4, 9], b: [10, 40, 5] },
  { say: (a, b, c) => `จัดเก้าอี้ ${a} แถว แถวละเท่ากัน แล้วยกออก ${b} ตัว เหลือ ${c} ตัว ตอนแรกจัดแถวละกี่ตัว`, minus: true, let: 'จำนวนเก้าอี้ใน 1 แถว', unit: 'ตัว', x: [8, 25, 1], a: [4, 12], b: [3, 15, 1] },
  { say: (a, b, c) => `ขายข้าวกล่อง ${a} กล่อง ราคาเท่ากัน หักค่าที่ ${b} บาท เหลือเงิน ${c} บาท ขายกล่องละกี่บาท`, minus: true, let: 'ราคาข้าว 1 กล่อง', unit: 'บาท', x: [35, 65, 5], a: [10, 40], b: [100, 300, 50] },
];
const PLAIN = { let: 'จำนวนนั้น', unit: '', x: [3, 25, 1], a: [2, 9], b: [3, 30, 1] } as const;
const pure = (minus: boolean): Deal => ({ ...PLAIN, say: (a, b, c) => `จำนวนหนึ่งคูณด้วย ${a} แล้ว${minus ? 'ลบ' : 'บวก'} ${b} ได้ ${c} จำนวนนั้นคือเท่าใด`, ...(minus ? { minus: true as const } : {}) });

/** `a` sets, each of x and `b` together (or x less `b`). */
const sets = (A: string): readonly Deal[] => [
  { say: (a, b, c) => `จัดของขวัญ ${a} ชุดเหมือนกัน แต่ละชุดมีแก้วราคา ${b} บาทกับหมวก 1 ใบ รวมทุกชุดเป็นเงิน ${c} บาท หมวกราคาใบละกี่บาท`, let: 'ราคาหมวก 1 ใบ', unit: 'บาท', x: [60, 200, 10], a: [3, 12], b: [30, 90, 5] },
  { say: (a, b, c) => `ไปเที่ยวกัน ${a} คน แต่ละคนจ่ายค่ารถ ${b} บาทกับค่าอาหารอีกคนละเท่ากัน รวมทุกคนจ่าย ${c} บาท ค่าอาหารคนละกี่บาท`, let: 'ค่าอาหารต่อคน', unit: 'บาท', x: [80, 350, 10], a: [4, 12], b: [50, 250, 10] },
  { say: (a, b, c) => `หัวหน้าเพิ่มค่าแรงให้คนงาน ${a} คน คนละ ${b} บาทต่อวัน ค่าแรงใหม่ของทุกคนรวมกันเป็นวันละ ${c} บาท เดิมได้คนละกี่บาทต่อวัน`, let: 'ค่าแรงเดิมต่อคน', unit: 'บาท', x: [350, 600, 10], a: [4, 12], b: [20, 80, 10] },
  { say: (a, b, c) => `เสื้อลดราคาให้ตัวละ ${b} บาท ${A}ซื้อ ${a} ตัว จ่าย ${c} บาท ราคาก่อนลดตัวละกี่บาท`, minus: true, let: 'ราคาก่อนลดของเสื้อ 1 ตัว', unit: 'บาท', x: [120, 400, 10], a: [2, 8], b: [20, 80, 10] },
  { say: (a, b, c) => `มีไข่ ${a} แผง แผงละเท่ากัน ไข่แตกแผงละ ${b} ฟอง เหลือไข่ดีรวม ${c} ฟอง เดิมมีแผงละกี่ฟอง`, minus: true, let: 'จำนวนไข่เดิมใน 1 แผง', unit: 'ฟอง', x: [10, 30, 1], a: [4, 12], b: [2, 4, 1] },
];
const boxed = (minus: boolean): Deal => ({ ...PLAIN, say: (a, b, c) => `เอาจำนวนหนึ่ง${minus ? 'ลบ' : 'บวก'} ${b} ก่อน แล้วคูณด้วย ${a} ได้ ${c} จำนวนนั้นคือเท่าใด`, ...(minus ? { minus: true as const } : {}) });
const symbols = (say: (a: string, b: string, c: string) => string, minus: boolean): Deal => ({ ...PLAIN, let: '', say, ...(minus ? { minus: true as const } : {}) });

const BOTTOMS: readonly (readonly [number, number])[] = [[2, 3], [2, 4], [3, 6], [2, 6], [2, 5], [3, 4], [4, 6], [3, 5], [2, 7], [4, 5], [3, 7], [6, 9], [4, 10]];

/** A wrong division of minutes, months or kilometres: what does not come out whole is rounded up, as people do, and the reason says so. */
const upward = (v: number, did: string, should: string): readonly [number, () => string] => [Math.ceil(v), () => `${did}${Number.isInteger(v) ? '' : ' แล้วปัดเศษขึ้น'} ${should}`];

/** The same for a slip whose small leftover is dropped. */
const downward = (v: number, did: string, should: string): readonly [number, () => string] => [Math.floor(v), () => `${did}${Number.isInteger(v) ? '' : ' แล้วปัดเศษทิ้ง'} ${should}`];

const unknown = equationTemplate('math.unknown', [1, 2, 3], (level) => (level === 1 ? (['undo', 'undo', 'divide', 'write'] as const) : level === 2 ? (['undo', 'bracket', 'bracket', 'shared', 'write', 'fraction'] as const) : (['bracket', 'shared', 'fraction', 'left', 'left', 'sides', 'sides'] as const)), (r, level, kind): Problem => {
  const [A] = twoNames(r);
  if (kind === 'undo' || kind === 'bracket' || kind === 'write') {
    const flip = r.chance(0.5), box = kind === 'bracket' || (kind === 'write' && r.chance(0.5)), sign = flip ? '−' : '+', ask = r.pick([' x มีค่าเท่าใด', 'ค่าของ x คือเท่าใด']);
    const line = box ? (a: string, b: string, c: string): string => `${a}(x ${sign} ${b}) = ${c}` : (a: string, b: string, c: string): string => `${a}x ${sign} ${b} = ${c}`;
    const plain = kind !== 'write' && r.chance(0.22), d = plain ? symbols((a, b, c) => `ถ้า ${line(a, b, c)} แล้ว${ask}`, flip) : r.pick(box ? [...sets(A), boxed(flip), boxed(flip)] : [...deals(A), pure(flip), pure(flip)]);
    const a = r.int(...d.a), b = by(r, ...d.b), x = by(r, ...d.x), low = d.minus === true, s = low ? '−' : '+', c = box ? a * (low ? x - b : x + b) : low ? a * x - b : a * x + b, show = d.unit === '' ? n : inUnit(d.unit);
    need(c > 0 && a !== b && (d.few !== true || b < a) && x !== b && x > (box && low ? b : 0) && (level > 1 || c < 10000) && (level > 1 || a <= 10 || a % 10 === 0));
    const eq = box ? `${n(a)}(x ${s} ${n(b)}) = ${n(c)}` : `${n(a)}x ${s} ${n(b)} = ${n(c)}`, other = low ? 'บวก' : 'ลบ', first = d.let === '' ? [] : [`ให้ x แทน${d.let} จะได้ ${eq}`], tail = d.unit === '' ? '' : ` ${d.unit}`;
    if (kind === 'write') {
      const as = (text: string, value: number, why: string): Slip => ({ value, text, why }), [P, Q, C] = [n(a), n(b), n(c)], o = low ? '+' : '−';
      const asked = d.let === 'จำนวนนั้น' ? d.say(P, Q, C).replace(' จำนวนนั้นคือเท่าใด', '') : d.say(P, Q, C).replace(/ \S*กี่\S*$/, '');
      return {
        pattern: 'math.unknown-write', value: x, text: eq, show: n, stem: `${asked} ให้ x แทน${d.let} ข้อใดเขียนเป็นสมการได้ถูกต้อง`,
        slips: [
          box ? as(`${P}x ${s} ${Q} = ${C}`, low ? (c + b) / a : (c - b) / a, `ลืมวงเล็บ ${d.unit === '' ? `แบบนี้ ${P} คูณแค่ x แต่โจทย์คูณทั้งก้อน x ${s} ${Q}` : `แบบนี้ ${Q} ถูกคิดแค่ครั้งเดียว แต่โจทย์คิด ${P} ครั้ง`}`) : as(`${P}(x ${s} ${Q}) = ${C}`, low ? c / a + b : c / a - b, `ใส่วงเล็บแล้ว ${Q} ถูกคูณ ${P} ไปด้วย แต่โจทย์คิด ${Q} แค่ครั้งเดียว`),
          box ? as(`${P}(x ${o} ${Q}) = ${C}`, low ? c / a - b : c / a + b, `เครื่องหมายกลับกัน ตรงนี้ต้อง${low ? 'ลบ' : 'บวก'} ${Q}`) : as(`${P}x ${o} ${Q} = ${C}`, low ? (c - b) / a : (c + b) / a, `เครื่องหมายกลับกัน ตรงนี้ต้อง${low ? 'ลบ' : 'บวก'} ${Q}`),
          box ? as(`${Q}(x ${s} ${P}) = ${C}`, low ? c / b + a : c / b - a, `สลับที่ ${P} กับ ${Q}`) : as(`${Q}x ${s} ${P} = ${C}`, low ? (c + a) / b : (c - a) / b, `สลับที่ ${P} กับ ${Q} ตัวที่คูณ x ต้องเป็น ${P}`),
          as(`x + ${P} ${s} ${Q} = ${C}`, low ? c + b - a : c - b - a, `เอา ${P} มาบวก แต่มี ${P} เท่า ๆ กันต้องคูณ`),
        ].filter((z) => z.value > 0),
        steps: box ? [`เริ่มจาก x ${low ? 'ลบ' : 'บวก'} ${Q} ก่อน เขียนว่า x ${s} ${Q}`, `ทั้งก้อนนั้นมี ${P} เท่า จึงใส่วงเล็บแล้วคูณ ${P}: ${P}(x ${s} ${Q})`, `รวมได้ ${C} จึงเป็น ${eq}`] : [`${P} เท่าของ x เขียนว่า ${P}x`, `แล้ว${low ? 'ลบ' : 'บวก'} ${Q} แค่ครั้งเดียว ได้ ${P}x ${s} ${Q}`, `รวมได้ ${C} จึงเป็น ${eq}`],
        trap: box ? (d.unit === '' ? `คูณ ${P} ทั้งก้อน x ${s} ${Q} จึงต้องมีวงเล็บ` : `มี ${P} ครั้ง แต่ละครั้ง${low ? 'หัก' : 'มี'} ${Q} ด้วย จึงต้องมีวงเล็บ`) : `${Q} คิดแค่ครั้งเดียว จึงไม่อยู่ในวงเล็บ`, check: box ? c / a === (low ? x - b : x + b) : (low ? c + b : c - b) / a === x,
      };
    }
    if (box) return {
      pattern: 'math.unknown-bracket', value: x, show, stem: d.say(n(a), n(b), n(c)),
      slips: whole([low ? (c + b) / a : (c - b) / a, () => `คิดเป็น ${n(a)}x ${s} ${n(b)} = ${n(c)} แต่ ${n(b)} อยู่ในวงเล็บ ต้องถูกคูณ ${n(a)} ด้วย`], [c / a, () => `${n(c)} ÷ ${n(a)} = ${n(c / a)} ยังไม่ได้${other} ${n(b)}`], [low ? c / a - b : c / a + b, () => `หารได้ ${n(c / a)} แล้ว${low ? 'ลบ' : 'บวก'} ${n(b)} ต้อง${other} เพราะกำลังย้อนกลับ`], [low ? c - a * b : c - a * b, () => (low ? `เอา ${n(a)} × ${n(b)} ไปลบจาก ${n(c)} แล้วยังไม่ได้หาร` : `เอา ${n(a)} × ${n(b)} ออกแล้ว ยังไม่ได้หารด้วย ${n(a)}`)], [low ? (c - a * b) / a : (c + a * b) / a, () => `ย้าย ${n(a)} × ${n(b)} ผิดข้าง`], [low ? c + b : c - b, () => `${other} ${n(b)} แล้วลืมหารด้วย ${n(a)}`], [low ? x + b : x - b, () => `ได้ ${n(x)} แล้วยัง${other} ${n(b)} ซ้ำอีก ทั้งที่${other}ไปแล้ว`]).filter((z) => z.value > 0),
      steps: [...first, `หารด้วย ${n(a)} ก่อน: x ${s} ${n(b)} = ${n(c)} ÷ ${n(a)} = ${n(c / a)}`, `${other} ${n(b)}: x = ${n(c / a)} ${low ? '+' : '−'} ${n(b)} = ${n(x)}${tail}`], trap: `คูณ ${n(a)} เป็นอย่างสุดท้าย จึงต้องหารด้วย ${n(a)} ก่อน`, check: add(range(1, a).map(() => (low ? x - b : x + b))) === c,
    };
    return {
      pattern: 'math.unknown-undo', value: x, show, stem: d.say(n(a), n(b), n(c)),
      slips: whole([low ? (c - b) / a : (c + b) / a, () => `${low ? 'ลบ' : 'บวก'} ${n(b)} แต่ต้อง${other} เพราะกำลังย้อนกลับ`], low ? [c / a + b, () => `หารด้วย ${n(a)} ก่อนแล้วค่อยบวก ${n(b)} สลับลำดับ ต้องบวก ${n(b)} ก่อน`] : downward(c / a - b, `หาร ${n(a)} ก่อนแล้วค่อยลบ ${n(b)}`, `สลับลำดับ ต้องลบ ${n(b)} ก่อน`), [c / a, () => `เอา ${n(c)} หาร ${n(a)} เลย ลืม ${n(b)}`], [low ? c + b : c - b, () => `${other} ${n(b)} แล้ว ยังไม่ได้หารด้วย ${n(a)}`], [low ? c + b - a : c - b - a, () => `เอา ${n(a)} ไปลบ ต้องหาร เพราะ ${n(a)} คูณอยู่`], [low ? x + b : x - b, () => `ได้ ${n(x)} แล้วยัง${other} ${n(b)} ซ้ำอีก ทั้งที่${other}ไปแล้ว`], [low ? c - b : c + b, () => `${low ? 'ลบ' : 'บวก'} ${n(b)} แต่ต้อง${other} และยังไม่ได้หารด้วย ${n(a)}`], [Number.isInteger(c / a) ? NaN : Math.floor(c / a), () => `เอา ${n(c)} หาร ${n(a)} เลยแล้วปัดเศษทิ้ง ลืม ${n(b)}`],
        ...(low ? [downward((c - b) / a, `ลบ ${n(b)} แล้วหาร ${n(a)}`, `แต่ต้องบวก ${n(b)} เพราะกำลังย้อนกลับ`)] : [downward(c / (a + b), `คิดว่า ${n(a)}x + ${n(b)} คือ ${n(a + b)}x แล้วเอา ${n(c)} หาร ${n(a + b)}`, `แต่ ${n(b)} ไม่ได้คูณ x`)]),
        ...(b > a ? [downward((a * x) / b, `${other} ${n(b)} ได้ ${n(a * x)} แล้วหารด้วย ${n(b)}`, `ต้องหารด้วย ${n(a)} เพราะ ${n(a)} คูณ x อยู่`)] : []), ...(low ? addSlips(c, b, (w) => w / a) : subSlips(c, b, (w) => w / a)).map((z): [number, () => string] => [z.value, () => z.why]), [low ? x - b : NaN, () => `ได้ ${n(x)} แล้วยังลบ ${n(b)} อีก ทั้งที่จบแล้ว`]),
      steps: [...first, `${other} ${n(b)} ก่อน: ${n(a)}x = ${n(c)} ${low ? '+' : '−'} ${n(b)} = ${n(a * x)}`, `หารด้วย ${n(a)}: x = ${n(a * x)} ÷ ${n(a)} = ${n(x)}${tail}`], trap: `ย้อนจากท้ายมาหน้า ${other} ${n(b)} ก่อน แล้วจึงหารด้วย ${n(a)}`, check: add(range(1, a).map(() => x)) === (low ? c + b : c - b),
    };
  }
  if (kind === 'divide' || kind === 'shared') {
    // x/a and then b, or (x and b)/a.
    const a = r.int(2, 9), low = r.chance(0.5), s = low ? '−' : '+', back = low ? 'บวก' : 'ลบ';
    if (kind === 'divide') {
      const c = r.int(3, 20), b = r.int(2, 15), x = a * (low ? c + b : c - b), sweets = r.chance(0.35); need(x > 0 && c !== b && a !== b);
      return {
        pattern: 'math.unknown-undo', value: x, show: sweets ? inUnit('เม็ด') : n, stem: sweets ? `แบ่งลูกอมถุงหนึ่งให้เด็ก ${n(a)} คนเท่ากัน ${low ? `${A}กินส่วนของตัวเองไป ${n(b)} เม็ด เหลือ` : `${A}เอาส่วนของตัวเองไปรวมกับที่มีอยู่ ${n(b)} เม็ด ได้`} ${n(c)} เม็ด ในถุงมีลูกอมกี่เม็ด` : r.pick([`จำนวนหนึ่งหารด้วย ${n(a)} แล้ว${low ? 'ลบ' : 'บวก'} ${n(b)} ได้ ${n(c)} จำนวนนั้นคือเท่าใด`, `ถ้า x/${n(a)} ${s} ${n(b)} = ${n(c)} แล้ว x มีค่าเท่าใด`]),
        slips: whole([low ? a * c + b : a * c - b, () => `คูณ ${n(a)} ก่อนแล้วค่อย${back} ${n(b)} สลับลำดับ ต้อง${back} ${n(b)} ก่อน`], [low ? a * (c - b) : a * (c + b), () => `${low ? 'ลบ' : 'บวก'} ${n(b)} แต่ต้อง${back} เพราะกำลังย้อนกลับ`], [a * c, () => `เอา ${n(c)} คูณ ${n(a)} เลย ลืม ${n(b)}`], [low ? c + b : c - b, () => `${back} ${n(b)} แล้ว ยังไม่ได้คูณ ${n(a)}`], [(low ? c + b : c - b) + a, () => `เอา ${n(a)} มาบวก ต้องคูณ เพราะหารด้วย ${n(a)} อยู่`], [low ? x + b : x - b, () => `ได้ ${n(x)} แล้วยัง${back} ${n(b)} ซ้ำอีก ทั้งที่${back}ไปแล้ว`]),
        steps: [`${back} ${n(b)} ก่อน: ${n(c)} ${low ? '+' : '−'} ${n(b)} = ${n(x / a)}`, `คูณ ${n(a)}: ${n(x / a)} × ${n(a)} = ${n(x)}`], trap: `หารด้วย ${n(a)} ต้องย้อนด้วยการคูณ ${n(a)}`, check: x / a + (low ? -b : b) === c,
      };
    }
    const money = r.chance(0.65), bare = !money && r.chance(0.5), c = money ? by(r, 50, 400, 10) : r.int(5, 20), b = money ? by(r, 60, 500, 20) : r.int(3, 20), x = low ? a * c + b : a * c - b; need(x > 0 && x !== b && b !== c && b % a !== 0);
    return {
      pattern: 'math.unknown-bracket', value: x, show: money ? inUnit('บาท') : n,
      stem: money ? (low ? r.pick([`${A}จ่ายค่าของไป ${n(b)} บาท แล้วแบ่งเงินที่เหลือให้หลาน ${n(a)} คนเท่ากัน ได้คนละ ${n(c)} บาท ตอนแรก${A}มีเงินกี่บาท`, `ขายของได้เงินมาก้อนหนึ่ง หักค่ารถ ${n(b)} บาท ที่เหลือหุ้นส่วน ${n(a)} คนแบ่งเท่ากันได้คนละ ${n(c)} บาท ขายได้เงินกี่บาท`]) : r.pick([`${A}มีเงินก้อนหนึ่ง แม่ให้เพิ่มอีก ${n(b)} บาท แล้วแบ่งใช้ ${n(a)} วัน วันละเท่ากันได้วันละ ${n(c)} บาท ตอนแรกมีเงินกี่บาท`, `ค่าอาหารมื้อหนึ่งบวกค่าน้ำ ${n(b)} บาท แล้วหาร ${n(a)} คน จ่ายคนละ ${n(c)} บาท ค่าอาหารยังไม่รวมค่าน้ำเป็นกี่บาท`]))
        : bare ? `ถ้า (x ${s} ${n(b)})/${n(a)} = ${n(c)} แล้ว x มีค่าเท่าใด` : `เอาจำนวนหนึ่ง${low ? 'ลบ' : 'บวก'} ${n(b)} ก่อน แล้วหารด้วย ${n(a)} ได้ ${n(c)} จำนวนนั้นคือเท่าใด`,
      slips: whole([low ? a * (c + b) : a * (c - b), () => `${back} ${n(b)} ก่อนแล้วค่อยคูณ ${n(a)} สลับลำดับ ต้องคูณก่อน`], [low ? a * c - b : a * c + b, () => `คูณได้ ${n(a * c)} แล้ว${low ? 'ลบ' : 'บวก'} ${n(b)} ต้อง${back} เพราะกำลังย้อนกลับ`], [a * c, () => `${n(c)} × ${n(a)} = ${n(a * c)} ยังไม่ได้${back} ${n(b)}`], [low ? c + b : c - b, () => `ลืมคูณ ${n(a)} มี ${n(a)} ส่วนเท่ากัน`], [x + c, () => `นับเป็น ${n(a + 1)} ส่วน แต่แบ่งแค่ ${n(a)} ส่วน`], [x - c, () => `นับแค่ ${n(a - 1)} ส่วน แต่แบ่งเป็น ${n(a)} ส่วน`]),
      steps: [...(bare ? [] : [`ให้ x แทน${money ? 'เงินที่ถาม' : 'จำนวนนั้น'} จะได้ (x ${s} ${n(b)})/${n(a)} = ${n(c)}`]), `คูณ ${n(a)} ก่อน: x ${s} ${n(b)} = ${n(c)} × ${n(a)} = ${n(a * c)}`, `${back} ${n(b)}: x = ${n(a * c)} ${low ? '+' : '−'} ${n(b)} = ${n(x)}${money ? ' บาท' : ''}`], trap: `หารด้วย ${n(a)} เป็นอย่างสุดท้าย จึงต้องคูณ ${n(a)} กลับก่อน`, check: (low ? x - b : x + b) / a === c,
    };
  }
  if (kind === 'fraction' || kind === 'left') {
    const [p, q] = r.pick(level === 2 ? BOTTOMS.slice(0, 8) : BOTTOMS.slice(3)), L = lcm(p, q), u = L / p, v = L / q, pair = `1/${n(p)} กับ 1/${n(q)}`;
    if (kind === 'fraction') {
      const minus = r.chance(0.4), story = r.chance(0.35), k = minus ? u - v : u + v, one = r.int(1, level === 2 ? 15 : 12), x = L * one, c = k * one, o = minus ? '−' : '+'; need(c >= 3 && x <= (story && minus ? 120 : 360));
      return {
        pattern: 'math.unknown-fraction', value: x, show: story ? inUnit(minus ? 'ไร่' : 'กิโลเมตร') : n,
        stem: story ? (minus ? `${A}ได้มรดกที่ดิน 1/${n(p)} ของทั้งหมด น้องได้ 1/${n(q)} ของทั้งหมด ${A}ได้มากกว่าน้อง ${n(c)} ไร่ ที่ดินทั้งหมดมีกี่ไร่` : `เดินทางช่วงแรก 1/${n(p)} ของระยะทางทั้งหมด ช่วงที่สอง 1/${n(q)} ของระยะทางทั้งหมด สองช่วงรวมกันได้ ${n(c)} กิโลเมตร ระยะทางทั้งหมดกี่กิโลเมตร`)
          : r.pick([`ถ้า x/${n(p)} ${o} x/${n(q)} = ${n(c)} แล้ว x มีค่าเท่าใด`, minus ? `1/${n(p)} ของจำนวนหนึ่งมากกว่า 1/${n(q)} ของจำนวนนั้นอยู่ ${n(c)} จำนวนนั้นคือเท่าใด` : `1/${n(p)} ของจำนวนหนึ่งบวกกับ 1/${n(q)} ของจำนวนเดียวกันได้ ${n(c)} จำนวนนั้นคือเท่าใด`]),
        slips: whole([minus ? c * (q - p) : c * (p + q), () => (minus ? `เอาตัวล่างลบกัน ${n(q)} − ${n(p)} ตัวล่างลบกันตรง ๆ ไม่ได้` : `เอาตัวล่างบวกกัน ${n(p)} + ${n(q)} ตัวล่างบวกกันตรง ๆ ไม่ได้`)], [minus ? NaN : (c * (p + q)) / 2, () => `เอาตัวบนบวกตัวบน ตัวล่างบวกตัวล่าง เป็น 2x/${n(p + q)} แบบนั้นใช้ไม่ได้`], [c * L, () => (k === 1 ? '' : `คูณ ${n(L)} แล้วลืมหารด้วย ${n(k)}`)], [c * p, () => `คิดแค่ x/${n(p)} = ${n(c)} ลืมอีกตัวหนึ่ง`], [c * q, () => `คิดแค่ x/${n(q)} = ${n(c)} ลืมอีกตัวหนึ่ง`], [(c * L) / (minus ? u + v : u - v), () => `เอา x/${n(p)} กับ x/${n(q)} มา${minus ? 'บวก' : 'ลบ'}กัน แต่ต้อง${minus ? 'ลบ' : 'บวก'}กัน`], [x / p, () => `${n(x / p)} คือ 1/${n(p)} ของทั้งหมด โจทย์ถามทั้งหมด`], [x / q, () => `${n(x / q)} คือ 1/${n(q)} ของทั้งหมด โจทย์ถามทั้งหมด`]).filter((z) => z.why !== ''),
        steps: [`${n(p)} และ ${n(q)} หาร ${n(L)} ลงตัว จึงคูณทั้งสองข้างด้วย ${n(L)}`, `ได้ ${times(u, 'x')} ${o} ${times(v, 'x')} = ${n(c)} × ${n(L)} = ${n(c * L)}`, k === 1 ? `เหลือ x = ${n(x)}` : `รวมเป็น ${n(k)}x = ${n(c * L)} จึงได้ x = ${n(x)}`], trap: `ตัวล่างไม่เท่ากัน ต้องทำให้เป็นส่วน ${n(L)} ก่อน`, check: close(x / p + (minus ? -x : x) / q, c),
      };
    }
    // Two parts of the whole are used, and what is left is told.
    const used = u + v, rest = L - used; need(rest > 0);
    const t = r.pick([
      { say: (c: string) => `เสาสะพานต้นหนึ่งปักอยู่ในดิน 1/${n(p)} ของทั้งต้น อยู่ในน้ำ 1/${n(q)} ของทั้งต้น พ้นน้ำขึ้นมา ${c} เมตร เสายาวกี่เมตร`, unit: 'เมตร', one: r.int(1, 2), used: 'อยู่ในดินกับในน้ำ', left: 'พ้นน้ำ' },
      { say: (c: string) => `${A}ได้เงินเดือน จ่ายค่าเช่าบ้าน 1/${n(p)} ของเงินเดือน ค่าอาหาร 1/${n(q)} ของเงินเดือน เหลือเงิน ${c} บาท ${A}ได้เงินเดือนกี่บาท`, unit: 'บาท', one: by(r, 500, 3000, 100), used: 'จ่ายไป', left: 'เหลือ' },
      { say: (c: string) => `อ่านหนังสือเล่มหนึ่ง วันแรกอ่าน 1/${n(p)} ของเล่ม วันที่สองอ่าน 1/${n(q)} ของเล่ม ยังเหลืออีก ${c} หน้า หนังสือหนากี่หน้า`, unit: 'หน้า', one: r.int(5, 15), used: 'อ่านไป', left: 'เหลือ' },
      { say: (c: string) => `ในถังมีน้ำเต็ม ใช้ซักผ้า 1/${n(p)} ของถัง รดต้นไม้ 1/${n(q)} ของถัง เหลือน้ำ ${c} ลิตร ถังจุกี่ลิตร`, unit: 'ลิตร', one: r.int(3, 12), used: 'ใช้ไป', left: 'เหลือ' },
      { say: (c: string) => `ผู้สอบกลุ่มหนึ่งมาจากภาคเหนือ 1/${n(p)} ของทั้งหมด มาจากภาคใต้ 1/${n(q)} ของทั้งหมด ที่เหลือ ${c} คนมาจากภาคอื่น ผู้สอบมีทั้งหมดกี่คน`, unit: 'คน', one: r.int(4, 20), used: 'มาจากสองภาคแรก', left: 'มาจากภาคอื่น' },
    ]), x = L * t.one, c = rest * t.one, show = inUnit(t.unit); need(t.unit === 'เมตร' ? x <= 42 : t.unit !== 'บาท' || (p >= 3 && x >= 12000 && x <= 45000));
    return {
      pattern: 'math.unknown-fraction', value: x, show, stem: t.say(n(c)),
      slips: whole([used === rest ? NaN : (c * L) / used, () => `เอา ${n(c)} ไปเทียบกับส่วนที่${t.used} ${n(used)}/${n(L)} แต่ ${n(c)} คือส่วนที่${t.left}`], [rest === 1 ? NaN : c * L, () => `คูณ ${n(L)} แล้วลืมหารด้วย ${n(rest)}`], [(c * (p + q)) / (p + q - 2), () => `เอาตัวบนบวกตัวบน ตัวล่างบวกตัวล่าง ได้ 2/${n(p + q)} แบบนั้นใช้ไม่ได้`], [x - c, () => `นี่คือส่วนที่${t.used} โจทย์ถามทั้งหมด`], [c * (p + q), () => `เอา ${n(c)} คูณ ${n(p)} + ${n(q)} ตัวล่างเอามาบวกกันตรง ๆ ไม่ได้`], [(c * p) / (p - 1), () => `หักแค่ 1/${n(p)} ลืมหัก 1/${n(q)}`], [(c * q) / (q - 1), () => `หักแค่ 1/${n(q)} ลืมหัก 1/${n(p)}`], [x + c, () => `เอา ${n(x)} บวก ${n(c)} อีก ทั้งที่ ${n(x)} รวมส่วนที่${t.left}ไว้แล้ว`]),
      steps: [`${pair} รวมกันเป็น ${n(u)}/${n(L)} + ${n(v)}/${n(L)} = ${n(used)}/${n(L)}`, `ส่วนที่${t.left}คือ ${n(L)} − ${n(used)} = ${n(rest)} ส่วนจาก ${n(L)} ส่วน ตรงกับ ${n(c)} ${t.unit}`, rest === 1 ? `1 ส่วน = ${n(t.one)} ${t.unit} ทั้งหมด ${n(L)} ส่วน = ${n(x)} ${t.unit}` : `1 ส่วน = ${n(c)} ÷ ${n(rest)} = ${n(t.one)} ทั้งหมด ${n(L)} ส่วน = ${n(x)} ${t.unit}`], trap: `${n(c)} ${t.unit}คือส่วนที่${t.left} ไม่ใช่ส่วนที่${t.used}`, check: close(x - x / p - x / q, c),
    };
  }
  // The letter stands on both sides.
  const form = r.pick(['bare', 'fee', 'save', 'drain', 'than'] as const), money = form === 'fee' || form === 'save';
  if (form === 'drain') {
    const out = r.int(2, 8), into = r.int(2, 8), x = r.int(4, 20), low = r.int(10, 60), high = low + x * (out + into); need(out !== into);
    return {
      pattern: 'math.unknown-sides', value: x, show: inUnit('นาที'), stem: r.pick([`ถังแรกมีน้ำ ${n(high)} ลิตร ปล่อยออกนาทีละ ${n(out)} ลิตร ถังที่สองมีน้ำ ${n(low)} ลิตร เติมเข้านาทีละ ${n(into)} ลิตร เริ่มพร้อมกัน กี่นาทีน้ำสองถังจึงเท่ากัน`, `คิวแรกมี ${n(high)} คน ลดลงนาทีละ ${n(out)} คน คิวที่สองมี ${n(low)} คน เพิ่มขึ้นนาทีละ ${n(into)} คน กี่นาทีสองคิวจึงมีคนเท่ากัน`]),
      slips: whole([(high - low) / Math.abs(out - into), () => `เอา ${n(out)} กับ ${n(into)} มาลบกัน แต่ฝั่งหนึ่งลดอีกฝั่งเพิ่ม ต้องบวกกัน`], upward((high - low) / out, `เอา ${n(high - low)} หาร ${n(out)}`, `คิดแค่ฝั่งที่ลด ลืมว่าอีกฝั่งเพิ่มนาทีละ ${n(into)}`), upward((high - low) / into, `เอา ${n(high - low)} หาร ${n(into)}`, `คิดแค่ฝั่งที่เพิ่ม ลืมว่าอีกฝั่งลดนาทีละ ${n(out)}`), upward(high / (out + into), `เอา ${n(high)} หาร ${n(out + into)}`, `ต้องใช้ส่วนต่าง ${n(high - low)}`), upward((high + low) / (out + into), `เอา ${n(high)} บวก ${n(low)} แล้วหาร ${n(out + into)}`, `แต่ต้องหาส่วนต่าง ${n(high)} − ${n(low)}`), [high - low, () => `${n(high - low)} คือส่วนต่างตอนเริ่ม ยังไม่ได้หารด้วย ${n(out)} + ${n(into)}`], downward((high - low) / (out * into), `เอา ${n(out)} คูณ ${n(into)} ได้ ${n(out * into)} แล้วเอา ${n(high - low)} หาร`, `ต้องเอา ${n(out)} บวก ${n(into)}`), downward(low / (out + into), `เอา ${n(low)} หาร ${n(out + into)}`, `ต้องใช้ส่วนต่าง ${n(high - low)}`), downward(x / 2, `ได้ ${n(x)} แล้วแบ่งให้สองฝั่งอีก`, 'แต่เวลาเดินพร้อมกัน ไม่ต้องแบ่ง')),
      steps: [`ให้ x แทนจำนวนนาที จะได้ ${n(high)} − ${n(out)}x = ${n(low)} + ${n(into)}x`, `ย้าย x มาอยู่ข้างเดียวกัน: ${n(high)} − ${n(low)} = ${n(out)}x + ${n(into)}x`, `${n(high - low)} = ${n(out + into)}x ได้ x = ${n(x)} นาที`], trap: 'ฝั่งหนึ่งลด อีกฝั่งเพิ่ม ส่วนต่างจึงหายไปเร็วขึ้น ต้องบวกกัน', check: high - out * x === low + into * x,
    };
  }
  if (form === 'than') {
    const k = r.int(3, 8), m = r.int(1, k - 2), x = r.int(4, 30), g = (k - m) * x, few = m === 1 ? 'จำนวนนั้น' : `${n(m)} เท่าของจำนวนนั้น`, gap = m === 1 ? '' : ' ';
    return {
      pattern: 'math.unknown-sides', value: x, show: n, stem: r.pick([`${n(k)} เท่าของจำนวนหนึ่งมากกว่า${gap}${few}อยู่ ${n(g)} จำนวนนั้นคือเท่าใด`, `จำนวนหนึ่งคูณด้วย ${n(k)} แล้วได้มากกว่า${gap}${few}อยู่ ${n(g)} จำนวนนั้นคือเท่าใด`]),
      slips: whole(downward(g / k, `เอา ${n(g)} หาร ${n(k)}`, `แต่ ${n(g)} คือส่วนต่าง มีแค่ ${n(k - m)} เท่า`), downward(g / (k + m), `เอา ${n(k)} บวก ${n(m)} แล้วเอา ${n(g)} หาร ${n(k + m)}`, 'แต่โจทย์พูดถึงส่วนต่าง ต้องลบ'), downward(g / (k - m + 1), `นับจาก ${n(m)} ถึง ${n(k)} ได้ ${n(k - m + 1)} แล้วเอา ${n(g)} หาร`, `แต่ต่างกัน ${n(k)} − ${n(m)} = ${n(k - m)} เท่า`), [g, () => `${n(g)} คือ ${n(k - m)} เท่าของจำนวนนั้น ยังไม่ได้หาร`], [k * x, () => `นี่คือ ${n(k)} เท่าของจำนวนนั้นแล้ว`], [m === 1 ? NaN : m * x, () => `นี่คือ ${n(m)} เท่าของจำนวนนั้น`], [g - (k - m), () => `เอา ${n(g)} ลบ ${n(k - m)} ต้องหาร เพราะ ${n(g)} คือ ${n(k - m)} เท่า`], [m === 1 ? NaN : g / m, () => `เอา ${n(g)} หาร ${n(m)} แต่ ${n(g)} คือส่วนต่าง ซึ่งมี ${n(k)} − ${n(m)} = ${n(k - m)} เท่า`]),
      steps: [`ให้ x แทนจำนวนนั้น จะได้ ${n(k)}x = ${times(m, 'x')} + ${n(g)}`, `ลบ ${times(m, 'x')} ทั้งสองข้าง: ${n(k - m)}x = ${n(g)}`, `x = ${n(g)} ÷ ${n(k - m)} = ${n(x)}`], trap: `${n(g)} คือส่วนต่าง ไม่ใช่ ${n(k)} เท่า`, check: k * x - m * x === g,
    };
  }
  const x = form === 'bare' ? r.int(2, 15) : r.int(3, 20), [c, a] = form === 'bare' ? [r.int(1, 6), r.int(3, 12)] : form === 'fee' ? [r.int(4, 12), r.int(6, 20)] : [by(r, 50, 200, 10), by(r, 80, 400, 10)], k = a - c, b = money ? by(r, form === 'fee' ? 20 : 100, form === 'fee' ? 60 : 900, form === 'fee' ? 5 : 50) : r.int(1, 20), d = b + k * x;
  need(k >= 2 && d !== b && (!money || d % 5 === 0)); const g = d - b, [B] = twoNames(r); need(A !== B && d <= 6000);
  const U = form === 'bare' ? '' : form === 'fee' ? ' กิโลเมตร' : ' เดือน', P = [n(a), n(b), n(c), n(d)] as const;
  const near = (v: number, did: string, should: string): readonly [number, () => string] => (form === 'bare' ? [v, () => `${did} ${should}`] : upward(v, did, should));
  return {
    pattern: 'math.unknown-sides', value: x, show: form === 'bare' ? n : inUnit(U.trim()),
    stem: form === 'bare' ? r.pick([`ถ้า ${P[0]}x + ${P[1]} = ${times(c, 'x')} + ${P[3]} แล้ว x มีค่าเท่าใด`, `ถ้า ${times(c, 'x')} + ${P[3]} = ${P[0]}x + ${P[1]} ค่าของ x คือเท่าใด`]) : form === 'fee' ? `ร้านแรกคิดค่าส่งเริ่มต้น ${P[1]} บาท บวกกิโลเมตรละ ${P[0]} บาท ร้านที่สองคิดเริ่มต้น ${P[3]} บาท บวกกิโลเมตรละ ${P[2]} บาท ส่งไกลกี่กิโลเมตรค่าส่งจึงเท่ากัน` : `${A}มีเงิน ${P[1]} บาท เก็บเพิ่มเดือนละ ${P[0]} บาท ${B}มีเงิน ${P[3]} บาท เก็บเพิ่มเดือนละ ${P[2]} บาท อีกกี่เดือนสองคนจึงมีเงินเท่ากัน`,
    slips: whole(near(g / (a + c), `เอา ${n(g)} หารด้วย ${P[0]} + ${P[2]}`, `ย้าย x ข้ามข้างแล้วต้องเป็น ${P[0]} − ${P[2]}`), near((d + b) / k, `เอา ${P[3]} บวก ${P[1]} แล้วหาร ${n(k)}`, `ย้ายข้ามข้างแล้วต้องเป็น ${P[3]} − ${P[1]}`), near(g / a, `เอา ${n(g)} หาร ${P[0]}`, `ลืม ${times(c, 'x')} อีกข้าง ต้องหารด้วย ${P[0]} − ${P[2]} = ${n(k)}`), near(d / k, `เอา ${P[3]} หาร ${n(k)}`, `ลืมลบ ${P[1]} ออกก่อน`), near(g / c, `เอา ${n(g)} หาร ${P[2]}`, `ต้องหารด้วยส่วนต่าง ${P[0]} − ${P[2]} = ${n(k)}`), [g, () => `${n(g)} คือค่าของ ${n(k)}x ยังไม่ได้หารด้วย ${n(k)}`], near((d + b) / (a + c), `เอา ${P[3]} บวก ${P[1]} แล้วหารด้วย ${P[0]} + ${P[2]}`, 'ย้ายข้ามข้างแล้วต้องลบทั้งสองคู่'), downward(g / a, `เอา ${n(g)} หาร ${P[0]}`, `ลืม ${times(c, 'x')} อีกข้าง ต้องหารด้วย ${P[0]} − ${P[2]} = ${n(k)}`), downward(d / (a + c), `เอา ${P[3]} หาร ${P[0]} + ${P[2]}`, `ลืมลบ ${P[1]} และต้องลบฝั่ง x ไม่ใช่บวก`), downward(g / (a + c), `เอา ${n(g)} หารด้วย ${P[0]} + ${P[2]}`, `ย้าย x ข้ามข้างแล้วต้องเป็น ${P[0]} − ${P[2]}`)),
    steps: [...(form === 'bare' ? [] : [`ให้ x แทนจำนวน${U.trim()} จะได้ ${P[0]}x + ${P[1]} = ${P[2]}x + ${P[3]}`]), `ย้าย x มาไว้ข้างเดียวกัน: ${P[0]}x − ${times(c, 'x')} = ${P[3]} − ${P[1]}`, `${n(k)}x = ${n(g)} ได้ x = ${n(x)}${U}`], trap: 'ย้ายข้ามเครื่องหมายเท่ากับ บวกต้องกลายเป็นลบ', check: a * x + b === c * x + d,
  };
}, ['unknown-undo', 'unknown-bracket', 'unknown-write', 'unknown-fraction', 'unknown-sides']);

// ---------------------------------------------------------------- one letter in terms of another

const TRIOS = [['a', 'b', 'c'], ['x', 'y', 'z'], ['p', 'q', 'r'], ['m', 'n', 'p']] as const;

const substitute = equationTemplate('math.substitute', [2, 3], (level) => (level === 2 ? (['letters', 'letters', 'number', 'into', 'story'] as const) : (['letters', 'letters', 'back', 'story', 'squares', 'squares'] as const)), (r, level, kind): Problem => {
  if (kind === 'letters' || kind === 'number' || kind === 'back') {
    // The first letter is the one everything is measured in.
    const trio = r.shuffle(r.pick(TRIOS)), [base, second, third] = [get(trio, 0), get(trio, 1), get(trio, 2)], top = kind === 'letters' ? 6 : 5, k = r.int(2, top), m = r.int(2, top), chain = r.chance(0.7), half = level === 3 && chain && r.chance(0.35) && k % 2 === 0;
    const c2 = k, c3 = half ? k / 2 : chain ? k * m : m; need(chain || k !== m); need(c3 !== 1 && c3 !== c2);
    const link2 = `${second} = ${times(k, base)}`, link3 = half ? `${third} = ${second}/2` : chain ? `${third} = ${times(m, second)}` : `${third} = ${times(m, base)}`, links = r.shuffle([link2, link3]);
    const order = [...trio].sort(), coefficient = (l: string): number => (l === base ? 1 : l === second ? c2 : c3);
    /** How many of each letter are asked for. One or two of them carry a number in front, and at level 3 the first letter may be taken away. */
    const front = (l: string): number => (kind === 'letters' && loaded.includes(l) ? r.int(2, 4) : 1), loaded: readonly string[] = r.shuffle(trio).slice(0, r.pick(level === 2 ? [0, 1, 1, 2] : [1, 2, 2])), less = kind === 'letters' && level === 3 && r.chance(0.4), two = kind === 'letters' && level === 2 && r.chance(0.25);
    const terms: [number, string][] = less ? [[front(third), third], [front(second), second], [-front(base), base]] : order.filter((l) => !two || l !== base).map((l) => [front(l), l]);
    const printed = terms.map(([s, l], i) => `${i === 0 ? '' : s < 0 ? ' − ' : ' + '}${times(Math.abs(s), l)}`).join(''), total = add(terms.map(([s, l]) => s * coefficient(l)));
    const put = (value: (l: string) => number): number => add(terms.map(([s, l]) => s * value(l))), chained = half ? `${third} = ${times(k, base)}/2 = ${times(c3, base)}` : chain ? `${third} = ${n(m)} × ${times(k, base)} = ${times(c3, base)}` : link3;
    const steps = [`เปลี่ยนทุกตัวให้เป็น ${base}: ${link2} และ ${chained}`, `${printed} = ${terms.map(([s, l], i) => `${i === 0 ? '' : s < 0 ? ' − ' : ' + '}${times(Math.abs(s) * coefficient(l), base)}`).join('')} = ${times(total, base)}`];
    const wrong = { once: chain ? put((l) => (l === third ? (half ? 2 : m) : coefficient(l))) : NaN, added: chain && !half ? put((l) => (l === third ? k + m : coefficient(l))) : NaN, lost: put((l) => (l === base ? 0 : coefficient(l))) };
    need(total > 1 && total <= (kind === 'letters' ? 90 : 40));
    if (kind === 'letters') {
      const as = (v: number, why: () => string): Slip[] => (Number.isInteger(v) && v > 1 && v !== total ? [{ value: v, text: times(v, base), why: why() }] : []);
      return {
        pattern: 'math.substitute-letters', value: total, text: times(total, base), show: n, stem: `ถ้า ${links.join(' และ ')} แล้ว ${printed} ${r.pick(['เท่ากับข้อใด', `มีค่าเท่าใด ตอบในรูปของ ${base}`, `เขียนโดยใช้ ${base} ตัวเดียวได้ตามข้อใด`])}`,
        slips: [
          ...as(wrong.once, () => (half ? `คิดว่า ${third} เป็น 2${base} แต่ ${third} คือครึ่งหนึ่งของ ${second}` : `คิดว่า ${third} = ${times(m, base)} แต่ ${third} เป็น ${n(m)} เท่าของ ${second} ไม่ใช่ของ ${base}`)), ...as(wrong.lost, () => { const own = Math.abs(terms.find(([, l]) => l === base)?.[0] ?? 1); return `ลืม${less ? 'ลบ' : 'นับ'} ${times(own, base)}${own === 1 ? ` ตัวเดี่ยว ซึ่งก็คือ 1${base}` : ''}`; }), ...as(wrong.added, () => `คิด ${third} เป็น ${n(k)} + ${n(m)} = ${times(k + m, base)} แต่ ${n(m)} เท่าของ ${times(k, base)} ต้องคูณกัน`),
          ...as(add(terms.map(([w, l]) => Math.sign(w) * coefficient(l))), () => `ลืมตัวเลขที่อยู่หน้าตัวอักษรใน ${printed}`), ...as(add(terms.map(([w]) => w)), () => `นับตัวอักษรรวมกันเฉย ๆ ยังไม่ได้เปลี่ยนเป็น ${base}`),
          ...(less ? as(add(terms.map(([w, l]) => Math.abs(w) * coefficient(l))), () => `เอา ${times(-get(terms, 2)[0], base)} มาบวก โจทย์ให้ลบ`) : as(c2 * c3, () => `เอา ${n(c2)} กับ ${n(c3)} มาคูณกัน แต่โจทย์ให้บวก`)),
          ...terms.filter(([, l]) => l !== base).flatMap(([w, l]) => [...as(total - w * coefficient(l), () => `ลืมนับ ${times(w, l)} ซึ่งเท่ากับ ${times(w * coefficient(l), base)}`), ...as(total + w * coefficient(l), () => `นับ ${times(w, l)}${l === base ? '' : ` ซึ่งเท่ากับ ${times(w * coefficient(l), base)}`} ซ้ำ รวมจึงเป็น ${times(total + w * coefficient(l), base)}`)]),
        ],
        steps: [...steps.slice(0, 1), ...terms.filter(([w, l]) => w > 1 && l !== base).map(([w, l]) => `${times(w, l)} คือ ${n(w)} × ${times(coefficient(l), base)} = ${times(w * coefficient(l), base)}`), ...steps.slice(1)], trap: chain ? `${third} บอกเทียบกับ ${second} ต้องเปลี่ยน ${second} ให้เป็น ${base} ก่อน` : 'เปลี่ยนให้เป็นตัวเดียวกันหมดก่อน แล้วค่อยรวมกัน', check: [2, 7, 10].every((v) => { const w = { [base]: v, [second]: k * v, [third]: half ? (k * v) / 2 : chain ? m * k * v : m * v }; return add(terms.map(([s, l]) => s * (w[l] ?? NaN))) === total * v; }),
      };
    }
    const v = r.int(2, kind === 'number' ? 9 : 12);
    if (kind === 'number') {
      const giveBase = r.chance(0.6) || !chain || half, told = giveBase ? `${base} = ${n(v)}` : `${second} = ${n(c2 * v)}`;
      return {
        pattern: 'math.substitute-number', value: total * v, show: n, stem: `ถ้า ${links.join(', ')} และ ${told} แล้ว ${printed} มีค่าเท่าใด`,
        slips: whole([wrong.once * v, () => `คิด ${third} จาก ${base} แต่ ${third} เป็น ${n(m)} เท่าของ ${second}`], [wrong.added * v, () => `คิด ${third} เป็น ${n(k + m)} เท่าของ ${base} ต้องเอา ${n(k)} คูณ ${n(m)}`], [wrong.lost * v, () => `ลืมบวก ${base} = ${n(v)}`], [(1 + c2) * v, () => `ลืมบวก ${third} = ${n(c3 * v)}`], [(1 + c3) * v, () => `ลืมบวก ${second} = ${n(c2 * v)}`], [c3 * v, () => `นี่คือค่าของ ${third} ตัวเดียว`], [(total + 1) * v, () => `นับ ${base} ที่เป็น ${n(v)} ซ้ำสองครั้ง`], [giveBase ? NaN : total * c2 * v, () => `คิดว่า ${base} = ${n(c2 * v)} แต่ ${n(c2 * v)} เป็นค่าของ ${second}`], [(total + c2) * v, () => `นับ ${second} ที่เป็น ${n(c2 * v)} ซ้ำสองครั้ง`], [(total + c3) * v, () => `นับ ${third} ที่เป็น ${n(c3 * v)} ซ้ำสองครั้ง`], [chain ? (1 + c2 + c3 * c2) * v : NaN, () => `คูณ ${n(k)} ซ้ำอีกครั้งตอนหา ${third} ทั้งที่ ${second} คิดไว้แล้ว`]),
        steps: [...(giveBase ? [`${second} = ${n(k)} × ${n(v)} = ${n(c2 * v)}`] : [`${n(c2 * v)} = ${times(k, base)} จึงได้ ${base} = ${n(v)}`]), chain ? `${third} = ${n(m)} × ${n(c2 * v)} = ${n(c3 * v)}` : `${third} = ${n(m)} × ${n(v)} = ${n(c3 * v)}`, `${printed} = ${order.map((l) => n(coefficient(l) * v)).join(' + ')} = ${n(total * v)}`], trap: `หาค่าทีละตัว เริ่มจากตัวที่รู้ค่าแล้วคือ ${giveBase ? base : second}`, check: !half && steps.length === 2 && add(order.map((l) => coefficient(l) * v)) === total * v,
      };
    }
    const wanted = r.pick([base, second, third]), w = coefficient(wanted), S = total * v;
    return {
      pattern: 'math.substitute-back', value: w * v, show: n, stem: `ถ้า ${links.join(', ')} และ ${printed} = ${n(S)} แล้ว ${wanted} มีค่าเท่าใด`,
      slips: whole(...[base, second, third].filter((l) => l !== wanted).map((l) => [coefficient(l) * v, () => `นี่คือค่าของ ${l} โจทย์ถาม ${wanted}`] as const), [S / 3, () => `เอา ${n(S)} หาร 3 แต่สามตัวนี้ไม่เท่ากัน`], [(S / wrong.once) * w, () => `คิดรวมเป็น ${times(wrong.once, base)} แต่ ${third} บอกเทียบกับ ${second} ไม่ใช่ ${base}`], [(S / wrong.lost) * w, () => `คิดรวมเป็น ${times(wrong.lost, base)} ลืมนับ ${base} เอง`], [S - w * v, () => `${n(S)} − ${n(w * v)} = ${n(S - w * v)} คือค่าของอีกสองตัวรวมกัน โจทย์ถาม ${wanted}`], [w === 1 ? NaN : S / w, () => `เอา ${n(S)} หาร ${n(w)} แต่ทั้งหมดรวมกันเป็น ${times(total, base)}`]),
      steps: [...steps, `${times(total, base)} = ${n(S)} ได้ ${base} = ${n(v)}`, ...(wanted === base ? [] : [`${wanted} = ${n(w)} × ${n(v)} = ${n(w * v)}`])], trap: `ได้ค่า ${base} แล้วดูอีกครั้งว่าโจทย์ถามตัวไหน`, check: close(v + k * v + (half ? (k * v) / 2 : chain ? m * k * v : m * v), S),
    };
  }
  if (kind === 'into') {
    const x = r.int(2, 9), a = r.int(2, 5), b = r.int(2, 9), l = r.pick(['x', 'a', 'n', 'y']), form = r.pick(['square', 'line', 'bracket', 'under'] as const), minus = r.chance(0.5), o = minus ? '−' : '+', with_ = (u: number, v: number): number => (minus ? u - v : u + v);
    const c = r.int(2, 12), part = a * b * x;
    const f = form === 'square' ? { text: `${n(a)}${l}² ${o} ${n(b)}${l}`, value: with_(a * x * x, b * x), steps: [`${l}² = ${n(x)} × ${n(x)} = ${n(x * x)}`, `${n(a)} × ${n(x * x)} = ${n(a * x * x)} และ ${n(b)} × ${n(x)} = ${n(b * x)}`, `${n(a * x * x)} ${o} ${n(b * x)} = ${n(with_(a * x * x, b * x))}`], trap: `ยกกำลังสองเฉพาะ ${l} ก่อน แล้วจึงคูณ ${n(a)}`,
      slips: whole([with_((a * x) ** 2, b * x), () => `เอา ${n(a)} × ${n(x)} ก่อนแล้วยกกำลังสอง ต้องยกกำลังสองเฉพาะ ${l}`], [x === 2 ? NaN : with_(a * x * 2, b * x), () => `คิด ${l}² เป็น ${n(x)} × 2 ที่จริงคือ ${n(x)} × ${n(x)}`], [with_(a * x * x, b), () => `ลืมคูณ ${l} ในก้อนหลัง ${n(b)}${l} คือ ${n(b)} × ${n(x)}`], [with_(a * x * x, b * 10 + x), () => `คิด ${n(b)}${l} เป็น ${n(b * 10 + x)} แต่เขียนติดกันแปลว่าคูณ`], [minus ? a * x * x + b * x : a * x * x - b * x, () => `เอา ${n(a * x * x)} กับ ${n(b * x)} มา${minus ? 'บวก' : 'ลบ'}กัน แต่โจทย์ให้${minus ? 'ลบ' : 'บวก'}`], [with_(x * x, b * x), () => `ลืมคูณ ${n(a)} หน้า ${l}²`]) }
      : form === 'line' ? { text: `${n(a * 10)} − ${n(b)}${l} + ${n(c)}`, value: a * 10 - b * x + c, steps: [`${n(b)}${l} = ${n(b)} × ${n(x)} = ${n(b * x)}`, `${n(a * 10)} − ${n(b * x)} = ${n(a * 10 - b * x)}`, `${n(a * 10 - b * x)} + ${n(c)} = ${n(a * 10 - b * x + c)}`], trap: 'คูณก่อน แล้วลบกับบวกจากซ้ายไปขวา',
        slips: whole([a * 10 - b * x - c, () => `เอา ${n(b * x)} + ${n(c)} ก่อนแล้วค่อยลบ ต้องทำจากซ้ายไปขวา`], [(a * 10 - b) * x + c, () => `ลบก่อนคูณ ต้องคูณ ${n(b)} × ${n(x)} ก่อน`], [a * 10 - b - x + c, () => `คิด ${n(b)}${l} เป็น ${n(b)} + ${n(x)} ที่จริงคือคูณกัน`], [a * 10 + b * x + c, () => `เอา ${n(b * x)} มาบวก โจทย์ให้ลบ`], [a * 10 - b * x, () => `ลืมบวก ${n(c)}`], [a * 10 - (b * 10 + x) + c, () => `คิด ${n(b)}${l} เป็น ${n(b * 10 + x)} แต่เขียนติดกันแปลว่าคูณ`]) }
      : form === 'bracket' ? { text: `${n(a)}(${l} + ${n(b)}) − ${times(1, l)}`, value: a * (x + b) - x, steps: [`ในวงเล็บก่อน: ${n(x)} + ${n(b)} = ${n(x + b)}`, `${n(a)} × ${n(x + b)} = ${n(a * (x + b))}`, `${n(a * (x + b))} − ${n(x)} = ${n(a * (x + b) - x)}`], trap: 'ทำในวงเล็บให้เสร็จก่อน แล้วจึงคูณ',
        slips: whole([a * x + b - x, () => `คูณ ${n(a)} แค่ ${l} ลืมคูณ ${n(b)} ในวงเล็บ`], [a * (x + b), () => `ลืมลบ ${l} = ${n(x)} ตอนท้าย`], [a * (x + b) + x, () => `เอา ${n(x)} มาบวก โจทย์ให้ลบ`], [a * b * x - x, () => `คูณ ${n(x)} กับ ${n(b)} ในวงเล็บ แต่ในวงเล็บเป็นบวก`], [a * b, () => `คิดว่า ${l} หมดไปเอง เหลือแค่ ${n(a)} × ${n(b)}`], [a + x + b - x, () => `เอา ${n(a)} มาบวก แต่หน้าวงเล็บคือคูณ`]) }
      : { text: `(${n(a * b)}${l} + ${n(a * c)})/${n(a)}`, value: b * x + c, steps: [`${n(a * b)}${l} = ${n(a * b)} × ${n(x)} = ${n(part)}`, `${n(part)} + ${n(a * c)} = ${n(part + a * c)}`, `${n(part + a * c)} ÷ ${n(a)} = ${n(b * x + c)}`], trap: `ต้องหารทั้ง ${n(part)} และ ${n(a * c)} ด้วย ${n(a)}`,
        slips: whole([b * x + a * c, () => `หารแค่ ${n(part)} ลืมหาร ${n(a * c)} ด้วย`], [part + c, () => `หารแค่ ${n(a * c)} ลืมหาร ${n(part)} ด้วย`], [part + a * c, () => `ยังไม่ได้หารด้วย ${n(a)}`], [b * x - c, () => `ลบ ${n(a * c)} ก่อนหาร แต่โจทย์ให้บวก`], [b + x + c, () => `คิด ${n(a * b)}${l} เป็นการบวก ที่จริงคือคูณกัน`], [b * x, () => `ลืมบวก ${n(a * c)} ก่อนหาร`]) };
    // Worked from left to right, no step may fall below zero.
    need(f.value > 3 && (form !== 'line' || a * 10 >= b * x));
    return { pattern: 'math.substitute-into', value: f.value, show: n, stem: r.pick([`ถ้า ${l} = ${n(x)} แล้ว ${f.text} มีค่าเท่าใด`, `แทน ${l} ด้วย ${n(x)} ใน ${f.text} จะได้เท่าใด`]), slips: f.slips, steps: f.steps, trap: f.trap, check: form === 'square' ? x * with_(a * x, b) === f.value : form === 'line' ? a * 10 + c - b * x === f.value : form === 'bracket' ? (a - 1) * x + a * b === f.value : (part + a * c) / a === f.value };
  }
  if (kind === 'story') {
    const [A, B] = twoNames(r), C = r.pick(['พี่ชาย', 'น้องสาว', 'เพื่อน']), k = r.int(2, 4), m = r.int(2, 4), chain = r.chance(0.7), c3 = chain ? k * m : m, v = r.int(3, 20), half = !chain && k % 2 === 0 && r.chance(0.3); need(c3 !== k && !half);
    const t = r.pick([
      { who: [A, B, C], rel: (x: string, t2: string, y: string) => `${x}มีเงินเป็น ${t2} เท่าของ${y}`, sum: (s: string) => `สามคนมีเงินรวมกัน ${s} บาท`, ask: (x: string) => `${x}มีเงินกี่บาท`, unit: 'บาท', by: 20 },
      { who: ['ห้องแรก', 'ห้องที่สอง', 'ห้องที่สาม'], rel: (x: string, t2: string, y: string) => `${x}มีหนังสือเป็น ${t2} เท่าของ${y}`, sum: (s: string) => `สามห้องมีหนังสือรวมกัน ${s} เล่ม`, ask: (x: string) => `${x}มีหนังสือกี่เล่ม`, unit: 'เล่ม', by: 5 },
      { who: ['น้ำส้ม', 'น้ำเชื่อม', 'โซดา'], rel: (x: string, t2: string, y: string) => `ใช้${x}เป็น ${t2} เท่าของ${y}`, sum: (s: string) => `สามอย่างรวมกัน ${s} มิลลิลิตร`, ask: (x: string) => `ใช้${x}กี่มิลลิลิตร`, unit: 'มิลลิลิตร', by: 10 },
      { who: ['กล่องแดง', 'กล่องเขียว', 'กล่องขาว'], rel: (x: string, t2: string, y: string) => `${x}หนักเป็น ${t2} เท่าของ${y}`, sum: (s: string) => `สามกล่องหนักรวมกัน ${s} กิโลกรัม`, ask: (x: string) => `${x}หนักกี่กิโลกรัม`, unit: 'กิโลกรัม', by: 1 },
      { who: ['สาขาแรก', 'สาขาที่สอง', 'สาขาที่สาม'], rel: (x: string, t2: string, y: string) => `${x}มีพนักงานเป็น ${t2} เท่าของ${y}`, sum: (s: string) => `สามสาขามีพนักงานรวมกัน ${s} คน`, ask: (x: string) => `${x}มีพนักงานกี่คน`, unit: 'คน', by: 2 },
    ]), who = t.unit === 'มิลลิลิตร' ? ['น้ำเชื่อม', ...r.shuffle(['น้ำส้ม', 'โซดา'])] : r.shuffle(t.who), [P, Q, R] = [get(who, 0), get(who, 1), get(who, 2)], one = v * t.by, total = 1 + k + c3, S = total * one;
    // A box that people lift, a branch of a believable size. The syrup is always the least in the drink.
    need(t.unit === 'กิโลกรัม' ? c3 * one <= 60 && k * one <= 60 : t.unit !== 'คน' || Math.max(k, c3) * one <= 200);
    const i = r.int(0, 2), w = get([1, k, c3], i), W = get([P, Q, R], i), straight = r.chance(level === 2 ? 0.5 : 0.25), told = `${t.rel(Q, n(k), P)} ${t.rel(R, n(m), chain ? Q : P)}`;
    if (straight) return {
      pattern: 'math.substitute-story', value: S, show: inUnit(t.unit), stem: `${told} ถ้า${t.ask(P).replace(/กี่.*$/, ` ${n(one)} ${t.unit}`)} ทั้งสามรวมกันเป็นกี่${t.unit}`,
      slips: whole([chain ? (1 + k + m) * one : NaN, () => `คิด${R}เป็น ${n(m)} เท่าของ${P} แต่โจทย์เทียบกับ${Q}`], [(k + c3) * one, () => `ลืมบวก${P} ${n(one)} ${t.unit}`], [chain ? (1 + k + k + m) * one : NaN, () => `คิด${R}เป็น ${n(k + m)} เท่า ต้องเอา ${n(k)} คูณ ${n(m)}`], [(1 + c3) * one, () => `ลืมบวก${Q} ${n(k * one)} ${t.unit}`], [(1 + k) * one, () => `ลืมบวก${R} ${n(c3 * one)} ${t.unit}`], [c3 * one, () => `นี่คือ${R}อย่างเดียว`], [(k * m + (chain ? 0 : 1)) * one, () => (chain ? `${n(k)} × ${n(m)} = ${n(k * m)} เท่าคือ${R}อย่างเดียว ยังไม่ได้รวม${P}กับ${Q}` : `เอา ${n(k)} กับ ${n(m)} มาคูณกันเป็น ${n(k * m)} เท่า ทั้งที่แต่ละคนเทียบกับ${P} ต้องบวก`)], [S + one, () => `นับ${P} ${n(one)} ซ้ำสองครั้ง`], [S + k * one, () => `นับ${Q} ${n(k * one)} ซ้ำสองครั้ง`], [chain ? (1 + k + k * c3) * one : NaN, () => `คูณ ${n(k)} ซ้ำอีกครั้งตอนหา${R} ทั้งที่${Q}คิดไว้แล้ว`], [S + c3 * one, () => `นับ${R} ${n(c3 * one)} ซ้ำสองครั้ง`]),
      steps: [`${Q} ${n(k)} × ${n(one)} = ${n(k * one)} ${t.unit}`, chain ? `${R} ${n(m)} × ${n(k * one)} = ${n(c3 * one)} ${t.unit}` : `${R} ${n(m)} × ${n(one)} = ${n(c3 * one)} ${t.unit}`, `รวม ${n(one)} + ${n(k * one)} + ${n(c3 * one)} = ${n(S)} ${t.unit}`], trap: chain ? `${R}เทียบกับ${Q} ไม่ใช่${P}` : `ทั้ง${Q}และ${R}เทียบกับ${P}`, check: add([one, k * one, c3 * one]) === S,
    };
    return {
      pattern: 'math.substitute-story', value: w * one, show: inUnit(t.unit), stem: `${told} ${t.sum(n(S))} ${t.ask(W)}`,
      slips: whole(...[[1, P], [k, Q], [c3, R]].filter(([q]) => q !== w).map(([q, name]) => [Number(q) * one, () => `นี่คือ${String(name)} โจทย์ถาม${W}`] as const), [S / 3, () => `เอา ${n(S)} หาร 3 แต่สามส่วนไม่เท่ากัน`], [chain ? (S / (1 + k + m)) * w : NaN, () => `คิดทั้งหมดเป็น ${n(1 + k + m)} ส่วน แต่${R}เทียบกับ${Q} ไม่ใช่${P}`], [(S / (k + c3)) * w, () => `คิดทั้งหมดเป็น ${n(k + c3)} ส่วน ลืมนับ${P}`], [(w + 1) * one, () => `คิด${W}เป็น ${n(w + 1)} ส่วน แต่มี ${n(w)} ส่วน`], [(S / (total + 1)) * w, () => `คิดทั้งหมดเป็น ${n(total + 1)} ส่วน นับเกินไป 1 ส่วน`]),
      steps: [`ให้${P}เป็น 1 ส่วน ${Q}เป็น ${n(k)} ส่วน`, chain ? `${R}เป็น ${n(m)} เท่าของ${Q} คือ ${n(m)} × ${n(k)} = ${n(c3)} ส่วน` : `${R}เป็น ${n(c3)} ส่วน`, `รวม 1 + ${n(k)} + ${n(c3)} = ${n(total)} ส่วน ส่วนละ ${n(S)} ÷ ${n(total)} = ${n(one)} ${t.unit}`, `${W} ${n(w)} ส่วน = ${n(w * one)} ${t.unit}`], trap: chain ? `${R}เทียบกับ${Q} ต้องคูณต่อกันเป็น ${n(c3)} ส่วน` : 'นับส่วนให้ครบทั้งสาม แล้วค่อยหาร', check: one + k * one + c3 * one === S,
    };
  }
  // a² − b² = (a − b)(a + b)
  const form = r.pick(['given', 'figure', 'figure', 'plot', 'gap', 'gap'] as const), [a, b] = form === 'plot' ? ((): [number, number] => {
    // The hole is at most three quarters of the side, so the plot still looks like a plot. The sum ends in 0 or 5, which keeps the last multiplication short.
    const sum = r.int(4, 22) * 5, apart = r.int(Math.ceil(sum / 7), Math.floor(sum / 2)); need((sum + apart) % 2 === 0 && sum - apart >= 8); return [(sum + apart) / 2, (sum - apart) / 2];
  })() : form === 'figure' ? ((): [number, number] => { 
    // One of the two, the sum or the difference, is round, so the long way round is never shorter.
    const round = r.chance(0.7), sum = round ? r.int(6, 40) * 5 : r.int(25, 190), apart = round ? r.int(2, 24) : r.pick([10, 20, 30, 40, 50]); need((sum + apart) % 2 === 0 && sum - apart >= 22); return [(sum + apart) / 2, (sum - apart) / 2];
  })() : [r.int(6, 34), r.int(2, 30)];
  need(a > b); const s = a + b, d = a - b, v = s * d; need(d >= 2 && s !== d * d);
  const [x, y] = r.pick([['a', 'b'], ['x', 'y'], ['m', 'n'], ['p', 'q']] as const), square = `${x}² − ${y}² = (${x} − ${y})(${x} + ${y})`;
  if (form === 'gap') {
    const asks = r.pick(['d', 's', 'a'] as const); need(v <= 900);
    const value = asks === 'd' ? d : asks === 's' ? s : a, told = asks === 'd' ? `${x} + ${y} = ${n(s)}` : `${x} − ${y} = ${n(d)}`;
    const key = asks === 'd' ? `${x} − ${y}` : asks === 's' ? `${x} + ${y}` : x;
    return {
      pattern: 'math.substitute-squares', value, show: n, stem: `ถ้า ${x}² − ${y}² = ${n(v)} และ ${told} แล้ว ${key} มีค่าเท่าใด`,
      slips: asks === 'a' ? whole([b, () => `นี่คือ ${y} โจทย์ถาม ${x}`], [s, () => `นี่คือ ${x} + ${y} ยังไม่ได้หา ${x}`], [v / 2, () => `เอา ${n(v)} หาร 2 ต้องหารด้วย ${n(d)} ก่อน`], [s - d, () => `เอา ${n(s)} ลบ ${n(d)} นี่คือ 2 เท่าของ ${y}`], [s + d, () => `${n(s)} + ${n(d)} = ${n(s + d)} คือ 2 เท่าของ ${x} ยังไม่ได้หารสอง`], [d, () => `${n(d)} คือ ${x} − ${y} ที่โจทย์ให้มา`], [s / 2, () => `เอา ${n(s)} หาร 2 แต่ ${x} กับ ${y} ไม่เท่ากัน ต่างกัน ${n(d)}`])
        : whole([asks === 'd' ? Math.sqrt(v) : v - d, () => (asks === 'd' ? `คิดว่า ${x}² − ${y}² คือ (${x} − ${y})²` : `เอา ${n(v)} ลบ ${n(d)} ต้องหาร`)], [asks === 'd' ? v - s : v + d, () => (asks === 'd' ? `เอา ${n(v)} ลบ ${n(s)} ต้องหาร` : `เอา ${n(v)} บวก ${n(d)} ต้องหาร`)], [asks === 'd' ? a : 2 * s, () => (asks === 'd' ? `นี่คือ ${x} โจทย์ถาม ${key}` : `${n(2 * s)} × ${n(d)} = ${n(2 * v)} ไม่ใช่ ${n(v)}`)], [asks === 'd' ? b : a, () => `นี่คือ ${asks === 'd' ? y : x} โจทย์ถาม ${key}`], [asks === 'd' ? 2 * d : s / 2, () => (asks === 'd' ? `${n(s)} × ${n(2 * d)} = ${n(2 * v)} เป็นสองเท่าของ ${n(v)}` : `${n(v)} ÷ ${n(d)} = ${n(s)} แล้วหารสองอีก ไม่ต้องหาร`)], [asks === 'd' ? d / 2 : d * d, () => (asks === 'd' ? `${n(v)} ÷ ${n(s)} = ${n(d)} แล้วหารสองอีก ไม่ต้องหาร` : `เอา ${n(d)} ยกกำลังสอง แต่ต้องเอา ${n(v)} หาร ${n(d)}`)], [asks === 'd' ? s : b, () => `${n(asks === 'd' ? s : b)} คือ ${asks === 'd' ? `${x} + ${y}` : y} โจทย์ถาม ${key}`]),
      steps: [`จำไว้ว่า ${square}`, asks === 'd' ? `${n(v)} = (${x} − ${y}) × ${n(s)} ได้ ${x} − ${y} = ${n(d)}` : `${n(v)} = ${n(d)} × (${x} + ${y}) ได้ ${x} + ${y} = ${n(s)}`, ...(asks === 'a' ? [`บวกกัน (${x} + ${y}) + (${x} − ${y}) = 2${x} = ${n(s + d)} ได้ ${x} = ${n(a)}`] : [])], trap: 'ผลต่างของกำลังสองได้จากการคูณ ผลต่าง กับ ผลบวก', check: a * a - b * b === v,
    };
  }
  return {
    pattern: 'math.substitute-squares', value: v, show: form === 'plot' ? inUnit('ตารางเมตร') : n,
    stem: form === 'given' ? r.pick([`ถ้า ${x} + ${y} = ${n(s)} และ ${x} − ${y} = ${n(d)} แล้ว ${x}² − ${y}² มีค่าเท่าใด`, `สองจำนวนบวกกันได้ ${n(s)} ลบกันได้ ${n(d)} กำลังสองของตัวมากลบกำลังสองของตัวน้อยได้เท่าใด`]) : form === 'figure' ? r.pick([`${n(a)}² − ${n(b)}² มีค่าเท่าใด`, `${n(a)} × ${n(a)} − ${n(b)} × ${n(b)} มีค่าเท่าใด`]) : `ที่ดินรูปสี่เหลี่ยมจัตุรัสยาวด้านละ ${n(a)} เมตร ขุดบ่อรูปสี่เหลี่ยมจัตุรัสด้านละ ${n(b)} เมตรไว้ข้างใน เหลือที่ดินกี่ตารางเมตร`,
    slips: whole([d * d, () => `เอา ${n(d)} ยกกำลังสอง คือคิดว่าลบกันก่อนแล้วค่อยยกกำลังสอง`], ...(form === 'given' ? [] : [...subSlips(a, b, (w) => w * s), ...addSlips(a, b, (w) => w * d)]).map((z): [number, () => string] => [z.value, () => z.why]), [a * a + b * b, () => `เอา ${n(a * a)} กับ ${n(b * b)} มาบวกกัน แต่ต้องลบกัน`], [s * s, () => `เอาผลบวก ${n(s)} ยกกำลังสอง`], [s + d, () => `เอา ${n(s)} บวก ${n(d)} ต้องคูณกัน`], [v / 2, () => `${n(d)} × ${n(s)} = ${n(v)} แล้วหารสองอีก ไม่ต้องหาร`], [2 * v, () => `${n(d)} × ${n(s)} = ${n(v)} แล้วคูณสองอีก ไม่ต้องคูณ`], [s, () => `นี่คือผลบวก ${n(s)} ยังไม่ได้คูณผลต่าง ${n(d)}`]),
    steps: [form === 'given' ? `จำไว้ว่า ${square}` : 'กำลังสองลบกัน = ผลต่าง × ผลบวก', ...(form === 'given' ? [] : [`ผลต่าง ${n(a)} − ${n(b)} = ${n(d)} ผลบวก ${n(a)} + ${n(b)} = ${n(s)}`]), `${n(d)} × ${n(s)} = ${n(v)}${form === 'plot' ? ' ตารางเมตร' : ''}`], trap: 'ลบกันก่อนแล้วค่อยยกกำลังสอง ไม่เท่ากับยกกำลังสองก่อนแล้วลบกัน', check: a * a - b * b === v,
  };
}, ['substitute-letters', 'substitute-number', 'substitute-into', 'substitute-story', 'substitute-back', 'substitute-squares']);

// ---------------------------------------------------------------- total and gap

/** Two groups that make up a whole, and perhaps a second way to split the same whole. `verb` is empty when the groups are simply there. */
interface Pair { whole: (t: string) => string; place: string; two: readonly [string, string]; verb: '' | 'มีเงิน' | 'ยาว' | 'ขายได้' | 'ใช้'; unit: string; size: readonly [number, number, number]; gap: readonly [number, number, number]; /** The most times one side may be of the other. */ times: number; other?: readonly [string, string] }
const pairs = (A: string, B: string): readonly Pair[] => [
  { whole: (t) => `งานแต่งงานมีแขก ${t} คน`, place: 'ในงานแต่งงาน', two: ['ผู้ชาย', 'ผู้หญิง'], verb: '', unit: 'คน', size: [60, 240, 2], gap: [6, 40, 2], times: 2, other: ['แขกฝ่ายเจ้าบ่าว', 'แขกฝ่ายเจ้าสาว'] },
  { whole: (t) => `สำนักงานมีเจ้าหน้าที่ ${t} คน`, place: 'ในสำนักงาน', two: ['ผู้ชาย', 'ผู้หญิง'], verb: '', unit: 'คน', size: [50, 200, 2], gap: [4, 36, 2], times: 4, other: ['ข้าราชการ', 'ลูกจ้าง'] },
  { whole: (t) => `ฟาร์มเลี้ยงเป็ดกับไก่รวมกัน ${t} ตัว`, place: 'ในฟาร์ม', two: ['เป็ด', 'ไก่'], verb: '', unit: 'ตัว', size: [80, 400, 10], gap: [10, 80, 10], times: 7, other: ['ตัวเมีย', 'ตัวผู้'] },
  { whole: (t) => `ห้องสมุดซื้อหนังสือภาษาไทยกับหนังสือภาษาอังกฤษรวมกัน ${t} เล่ม`, place: 'ในห้องสมุด', two: ['หนังสือภาษาไทย', 'หนังสือภาษาอังกฤษ'], verb: '', unit: 'เล่ม', size: [60, 300, 10], gap: [10, 60, 10], times: 7, other: ['หนังสือปกแข็ง', 'หนังสือปกอ่อน'] },
  { whole: (t) => `ลานจอดรถมีรถเก๋งกับรถกระบะรวมกัน ${t} คัน`, place: 'ในลานจอดรถ', two: ['รถเก๋ง', 'รถกระบะ'], verb: '', unit: 'คัน', size: [40, 180, 2], gap: [4, 30, 2], times: 5, other: ['รถสีขาว', 'รถสีอื่น'] },
  { whole: (t) => `การแสดงรอบหนึ่งขายตั๋วได้ ${t} ใบ`, place: 'การแสดงรอบหนึ่ง', two: ['ตั๋วผู้ใหญ่', 'ตั๋วเด็ก'], verb: 'ขายได้', unit: 'ใบ', size: [80, 400, 10], gap: [10, 90, 10], times: 6, other: ['ตั๋วออนไลน์', 'ตั๋วหน้างาน'] },
  { whole: (t) => `${A}กับ${B}มีเงินรวมกัน ${t} บาท`, place: '', two: [A, B], verb: 'มีเงิน', unit: 'บาท', size: [200, 1500, 20], gap: [20, 300, 20], times: 7 },
  { whole: (t) => `ตัดเชือกยาว ${t} เมตรเป็นสองท่อน`, place: 'ตัดเชือกเป็นสองท่อน', two: ['ท่อนแรก', 'ท่อนที่สอง'], verb: 'ยาว', unit: 'เมตร', size: [20, 90, 1], gap: [3, 20, 1], times: 7 },
  { whole: (t) => `ฝ่ายบัญชีกับฝ่ายธุรการใช้กระดาษรวมกัน ${t} รีม`, place: 'เดือนที่แล้ว', two: ['ฝ่ายบัญชี', 'ฝ่ายธุรการ'], verb: 'ใช้', unit: 'รีม', size: [30, 120, 2], gap: [4, 24, 2], times: 4 },
];
const thing = (p: Pair): string => (p.verb === 'ใช้' ? 'ใช้กระดาษ' : p.verb);
/** "ผู้ชายน้อยกว่าผู้หญิงอยู่ 16 คน", told from either side. */
const ahead = (r: Rng, p: Pair, big: string, small: string, g: number): string => {
  const [more, less] = p.verb === 'ยาว' ? ['ยาวกว่า', 'สั้นกว่า'] : [`${thing(p)}มากกว่า`, `${thing(p)}น้อยกว่า`];
  return r.chance(0.5) ? `${big}${more}${small}อยู่ ${n(g)} ${p.unit}` : `${small}${less}${big}อยู่ ${n(g)} ${p.unit}`;
};
/** What the two sides are called together. */
const both = (p: Pair): string => (p.verb === 'ยาว' ? 'สองท่อน' : p.verb === 'มีเงิน' ? 'สองคน' : p.verb === 'ใช้' ? 'สองฝ่าย' : 'สองกลุ่ม');
const fold = (p: Pair, big: string, small: string, k: number): string => (p.verb === '' ? `มี${big}เป็น ${n(k)} เท่าของ${small}` : `${big}${thing(p)}เป็น ${n(k)} เท่าของ${small}`);
/** "เงินของอารีย์เท่ากับ 2 เท่าของเงินกิตติ": said so that a number added or taken away can follow and read one way only. */
const amounts = (p: Pair, big: string, small: string, k: number): string => {
  const [first, second] = { '': [`จำนวน${big}`, small], มีเงิน: [`เงินของ${big}`, `เงิน${small}`], ยาว: [`ความยาว${big}`, small], ขายได้: [`จำนวน${big}ที่ขายได้`, small], ใช้: [`กระดาษที่${big}ใช้`, small] }[p.verb] as [string, string];
  return `${first}เท่ากับ ${n(k)} เท่าของ${second}`;
};
const asked = (p: Pair, who: string): string => (p.verb === '' ? `มี${who}กี่${p.unit}` : `${who}${thing(p)}กี่${p.unit}`);

const sumGap = equationTemplate('math.sum-gap', [1, 2], (level) => (level === 1 ? (['less', 'more', 'times'] as const) : (['less', 'more', 'extra', 'extra', 'extra', 'times', 'timesExtra', 'timesExtra', 'ratio'] as const)), (r, level, kind): Problem => {
  const [A, B] = twoNames(r), p = r.pick(pairs(A, B).filter((x) => kind !== 'extra' || x.other !== undefined)), show = inUnit(p.unit), U = p.unit, step = p.size[2];
  const [big, small] = r.shuffle(p.two) as [string, string];
  if (kind === 'less' || kind === 'more' || kind === 'extra') {
    const g = by(r, ...p.gap), low = by(r, p.size[0] / 4, p.size[1] / 2, step), high = low + g, T = low + high; need(T >= p.size[0] && T <= p.size[1] && (level > 1 || T % 10 === 0) && low > g / 2);
    const wantLow = kind === 'less' || (kind === 'extra' && r.chance(0.5)), value = wantLow ? low : high, who = wantLow ? small : big, act = wantLow ? 'ลบ' : 'บวก', by2 = (v: number): number => (wantLow ? T - v : T + v) / 2;
    const fact = ahead(r, p, big, small, g), others = r.shuffle(p.other ?? ['', '']) as [string, string], h = kind === 'extra' ? by(r, ...p.gap) : NaN, useless = `${others[0]}กับ${others[1]}`;
    // The gap that is not needed must leave both of its own groups believable: the smaller has at least a quarter of the whole.
    need(kind !== 'extra' || (h !== g && (T - h) % 2 === 0 && (T - h) / 2 >= T / 4));
    const facts = kind === 'extra' ? r.shuffle([fact, ahead(r, p, others[0], others[1], h)]).join(' ') : fact;
    return {
      pattern: `math.sum-gap-${kind}`, value, show, stem: `${p.whole(n(T))} ${facts} ${asked(p, who)}`,
      slips: whole([by2(h), () => `ใช้ส่วนต่าง ${n(h)} ของ${useless} แต่โจทย์ถาม${who}`], [wantLow ? high : low, () => `นี่คือ${wantLow ? big : small} โจทย์ถาม${who}`], [T / 2, () => `แบ่ง ${n(T)} ครึ่งหนึ่งเลย แต่${both(p)}ไม่เท่ากัน`], [wantLow ? T / 2 - g : T / 2 + g, () => `แบ่งครึ่งได้ ${n(T / 2)} แล้ว${act} ${n(g)} ทั้งก้อน ต้อง${act}ก่อนหารสอง`], [2 * value, () => `${n(T)} ${wantLow ? '−' : '+'} ${n(g)} = ${n(2 * value)} ยังไม่ได้หารสอง`], [by2(g + h), () => `ใช้ส่วนต่างทั้งสองตัว แต่ ${n(h)} ไม่เกี่ยวกับ${who}`], [value / 2, () => `หารสองซ้ำสองครั้ง ${n(2 * value)} ÷ 2 = ${n(value)} ก็พอแล้ว`], [T - by2(h), () => `ใช้ส่วนต่าง ${n(h)} ซึ่งไม่เกี่ยวกับ${who} แล้วยัง${wantLow ? 'บวก' : 'ลบ'}ผิดทางด้วย`]),
      steps: [`${big}เป็นฝ่ายมาก โจทย์ถาม${who}${kind === 'extra' ? ` จึงใช้แค่ส่วนต่าง ${n(g)} ไม่ต้องใช้ ${n(h)}` : ''}`, wantLow ? `เอาส่วนที่เกินออกก่อน: ${n(T)} − ${n(g)} = ${n(2 * low)} ตอนนี้${both(p)}เท่ากัน` : `เติมส่วนที่ขาดให้ก่อน: ${n(T)} + ${n(g)} = ${n(2 * high)} ตอนนี้${both(p)}เท่ากัน`, `หารสอง: ${who} ${n(2 * value)} ÷ 2 = ${n(value)} ${U}`, `ตรวจ: ${n(high)} + ${n(low)} = ${n(T)} และ ${n(high)} − ${n(low)} = ${n(g)}`],
      trap: kind === 'extra' ? `ส่วนต่างของ${useless}เป็นเรื่องจริง แต่ไม่ต้องใช้` : `ต้องจัดให้${both(p)}เท่ากันก่อน แล้วจึงหารสอง`, check: range(1, T - 1).filter((v) => (wantLow ? T - 2 * v : 2 * v - T) === g).join() === String(value),
    };
  }
  if (kind === 'times' || kind === 'timesExtra') {
    const unit = step === 1 ? 1 : step / 2, k = r.int(2, level === 1 ? 5 : 7), c = kind === 'timesExtra' ? by(r, step, 10 * step, step) : 0, fewer = c > 0 && r.chance(0.4), low = by(r, unit * 2, p.size[1] / (k + 1), unit), high = fewer ? k * low - c : k * low + c, T = low + high;
    need(high > low && T <= p.size[1] && T >= p.size[0] / 2 && c < low && c !== k && k <= p.times);
    const wantLow = r.chance(0.5), value = wantLow ? low : high, who = wantLow ? small : big, clean = fewer ? T + c : T - c;
    const told = c === 0 ? fold(p, big, small, k) : `${amounts(p, big, small, k)} ${fewer ? 'ลบออก' : 'บวกอีก'} ${n(c)} ${U}`;
    return {
      pattern: c === 0 ? 'math.sum-gap-times' : 'math.sum-gap-times-extra', value, show, stem: `${p.whole(n(T))} ${told} ${asked(p, who)}`,
      slips: whole([wantLow ? T / k : T - T / k, () => `แบ่งเป็น ${n(k)} ส่วน แต่ต้องนับ${small}อีก 1 ส่วน รวมเป็น ${n(k + 1)} ส่วน`], [wantLow ? high : low, () => `นี่คือ${wantLow ? big : small} โจทย์ถาม${who}`], [c === 0 ? NaN : (T / (k + 1)) * (wantLow ? 1 : k), () => `ลืมคิด ${n(c)} ${U}ที่${fewer ? 'ขาด' : 'เกิน'}`], [c === 0 ? NaN : wantLow ? (fewer ? T - c : T + c) / (k + 1) : k * low, () => (wantLow ? `${fewer ? 'ลบ' : 'บวก'} ${n(c)} ผิดทาง ต้อง${fewer ? 'บวก' : 'ลบ'}ก่อนหาร` : `${n(k)} เท่าของ ${n(low)} ยังไม่ได้${fewer ? 'ลบ' : 'บวก'} ${n(c)}`)], [T / 2, () => `แบ่ง ${n(T)} ครึ่งหนึ่ง แต่${both(p)}ไม่เท่ากัน`], [k === 2 ? NaN : wantLow ? T / (k - 1) : T - T / (k - 1), () => `หารด้วย ${n(k - 1)} แบบนั้นใช้ตอนโจทย์บอกส่วนต่าง`], [T / (k + 1) === low ? NaN : clean / k, () => `${n(clean)} หาร ${n(k)} แต่ต้องนับ${small}อีก 1 ส่วน รวมเป็น ${n(k + 1)} ส่วน`], [wantLow ? NaN : (k + 1) * low, () => `${n(k + 1)} ส่วนคือ${both(p)}รวมกัน โจทย์ถาม${who}`], [wantLow ? k * low : NaN, () => `${n(k)} ส่วนคือฝั่ง${big} โจทย์ถาม${small}`], [c === 0 ? high - low : c, () => (c === 0 ? `${n(high)} − ${n(low)} = ${n(high - low)} คือส่วนต่าง โจทย์ถาม${who}` : `${n(c)} คือส่วนที่${fewer ? 'ลบออก' : 'บวกเพิ่ม'} ไม่ใช่${who}`)], [value / 2, () => `ได้ ${n(value)} แล้วหารสองอีก ไม่ต้องหาร`]),
      steps: [`${small} 1 ส่วน ${big} ${n(k)} ส่วน${c === 0 ? '' : fewer ? ` แต่ขาดไป ${n(c)}` : ` กับอีก ${n(c)}`}`,
        c === 0 ? `ทั้งหมด ${n(T)} คือ ${n(k)} + 1 = ${n(k + 1)} ส่วน` : `${fewer ? 'เติมส่วนที่ขาดก่อน' : 'ตัดส่วนเกินออกก่อน'} ${n(T)} ${fewer ? '+' : '−'} ${n(c)} = ${n(clean)} คือ ${n(k)} + 1 = ${n(k + 1)} ส่วน`,
        `1 ส่วน = ${n(clean)} ÷ ${n(k + 1)} = ${n(low)} ${U} คือ${small}`, ...(wantLow ? [] : [`โจทย์ถาม${big} ${n(T)} − ${n(low)} = ${n(high)} ${U}`]),
        `ตรวจ: ${n(k)} × ${n(low)}${c === 0 ? '' : fewer ? ` − ${n(c)}` : ` + ${n(c)}`} = ${n(high)} และ ${n(high)} + ${n(low)} = ${n(T)}`], trap: `รวมแล้วเป็น ${n(k + 1)} ส่วน ไม่ใช่ ${n(k)} ส่วน`, check: low + high === T && (fewer ? high + c : high - c) / low === k,
    };
  }
  // The gap and the number of times are told, the total is not.
  const k = r.int(2, 7), unit = U === 'บาท' ? 5 : 1, low = by(r, Math.ceil(p.size[0] / (k + 1) / unit) * unit, p.size[1] / (k + 1), unit), high = k * low, g = high - low, T = low + high, wants = r.pick(['low', 'high', 'total'] as const); need(T <= p.size[1] && k <= p.times && g !== k && (k > 2 || wants !== 'low'));
  const value = wants === 'low' ? low : wants === 'high' ? high : T, who = wants === 'low' ? small : big;
  return {
    pattern: 'math.sum-gap-ratio', value, show, stem: `${p.place}${p.place === '' ? '' : ' '}${fold(p, big, small, k)} และ${ahead(r, p, big, small, g)} ${wants === 'total' ? (p.verb === '' ? `รวมทั้ง${both(p)}มีกี่${U}` : `รวมกันเป็นกี่${U}`) : asked(p, who)}`,
    slips: whole(...(wants === 'low' ? [[g / k, () => `เอา ${n(g)} หาร ${n(k)} แต่ส่วนต่างมี ${n(k - 1)} ส่วน`], [g / (k + 1), () => `หารด้วย ${n(k + 1)} แบบนั้นใช้ตอนโจทย์บอกยอดรวม`], [high, () => `นี่คือ${big} โจทย์ถาม${small}`], [k === 2 ? NaN : g, () => `นี่คือส่วนต่าง ไม่ใช่${small}`], [T, () => `นี่คือทั้ง${both(p)}รวมกัน`], [k > 2 ? g / (k - 2) : NaN, () => `หารด้วย ${n(k - 2)} แต่ส่วนต่างมี ${n(k - 1)} ส่วน`]]
      : wants === 'high' ? [[g, () => `${n(g)} คือส่วนต่าง ไม่ใช่${big}`], [(g / (k + 1)) * k, () => `หารด้วย ${n(k + 1)} แบบนั้นใช้ตอนโจทย์บอกยอดรวม`], [low, () => `นี่คือ${small} โจทย์ถาม${big}`], [T, () => `นี่คือทั้ง${both(p)}รวมกัน`], [g * k, () => `เอา ${n(g)} คูณ ${n(k)} แต่ ${n(g)} ไม่ใช่${small}`], [g / k + g, () => `เอา ${n(g)} หาร ${n(k)} เป็น${small} แต่ส่วนต่างมี ${n(k - 1)} ส่วน`]]
        : [[(g / k) * (k + 1), () => `เอา ${n(g)} หาร ${n(k)} แต่ส่วนต่างมี ${n(k - 1)} ส่วน`], [g, () => 'นี่คือส่วนต่าง โจทย์ถามยอดรวม'], [high, () => `นี่คือ${big} ยังไม่ได้บวก${small}`], [T + low, () => `นับเป็น ${n(k + 2)} ส่วน แต่มี ${n(k)} + 1 = ${n(k + 1)} ส่วน`], [g * (k + 1), () => `เอา ${n(g)} คูณ ${n(k + 1)} แต่ ${n(g)} ไม่ใช่ 1 ส่วน`], [low, () => `นี่คือ${small}อย่างเดียว ยังไม่ได้บวก${big}`]]) as (readonly [number, () => string])[]),
    steps: [`${small} 1 ส่วน ${big} ${n(k)} ส่วน`, `ต่างกัน ${n(k)} − 1 = ${n(k - 1)} ส่วน คือ ${n(g)} ${U}`, k === 2 ? `1 ส่วนจึงเป็น ${n(low)} ${U} คือ${small}` : `1 ส่วน = ${n(g)} ÷ ${n(k - 1)} = ${n(low)} ${U} คือ${small}`,
      ...(wants === 'low' ? [] : [wants === 'high' ? `โจทย์ถาม${big} ${n(k)} × ${n(low)} = ${n(high)} ${U}` : `โจทย์ถามรวมกัน ${n(k)} + 1 = ${n(k + 1)} ส่วน ได้ ${n(k + 1)} × ${n(low)} = ${n(T)} ${U}`]), `ตรวจ: ${n(high)} − ${n(low)} = ${n(g)} และ ${n(high)} ÷ ${n(low)} = ${n(k)}`], trap: `ส่วนต่างคือ ${n(k)} − 1 = ${n(k - 1)} ส่วน ไม่ใช่ ${n(k)} ส่วน`, check: high / low === k && high - low === g,
  };
}, ['sum-gap-less', 'sum-gap-more', 'sum-gap-extra', 'sum-gap-times', 'sum-gap-times-extra', 'sum-gap-ratio']);

// ---------------------------------------------------------------- numbers in a row

const ROWS = [{ name: 'จำนวนเต็ม', step: 1 }, { name: 'จำนวนคู่', step: 2 }, { name: 'จำนวนคี่', step: 2 }] as const;
const COUNT = ['', '', 'สอง', 'สาม', 'สี่', 'ห้า'] as const;

const consecutiveAsk = equationTemplate('math.consecutive-ask', [2, 3], (level) => (level === 2 ? (['end', 'end', 'two', 'story', 'story', 'step'] as const) : (['end', 'product', 'product', 'two', 'story', 'step', 'step'] as const)), (r, level, kind): Problem => {
  const row = (first: number, step: number, count: number): number[] => range(0, count - 1).map((i) => first + i * step), shown = (list: readonly number[]): string => list.map(n).join(', ');
  const found = (sum: number, step: number, list: readonly number[]): boolean => range(1, sum).filter((v) => add(row(v, step, list.length)) === sum).join() === String(list[0]);
  if (kind === 'story' || kind === 'step') {
    const five = level === 3 && r.chance(0.4) ? 5 : 3, t = kind === 'story' ? r.pick([
      { step: 1, count: 2, first: 2 * r.int(6, 95), say: (s: string) => `เปิดหนังสือออกเห็นสองหน้าติดกัน เลขหน้าบวกกันได้ ${s}`, ask: ['หน้าที่เลขน้อยกว่าคือหน้าใด', 'หน้าที่เลขมากกว่าคือหน้าใด'], item: 'หน้า' },
      { step: 2, count: 3, first: r.int(5, 60), say: (s: string, l: readonly number[]) => `บ้านสามหลังติดกันอยู่ฝั่งเลข${get(l, 0) % 2 === 0 ? 'คู่' : 'คี่'}ของถนน เลขที่บ้านบวกกันได้ ${s}`, ask: ['หลังที่เลขน้อยที่สุดคือเลขที่ใด', 'หลังที่เลขมากที่สุดคือเลขที่ใด'], item: 'บ้าน' },
      { step: 1, count: five, first: r.int(8, 60), say: (s: string) => `เพื่อน ${n(five)} คนนั่งที่นั่งเลขติดกัน เลขที่นั่งบวกกันได้ ${s}`, ask: ['ที่นั่งเลขน้อยที่สุดคือเลขใด', 'ที่นั่งเลขมากที่สุดคือเลขใด'], item: 'ที่นั่ง' },
      { step: 1, count: 3, first: r.int(1, 28), say: (s: string) => `ลางานสามวันติดกันในเดือนเดียวกัน วันที่บวกกันได้ ${s}`, ask: ['วันลาวันแรกคือวันที่เท่าใด', 'วันลาวันสุดท้ายคือวันที่เท่าใด'], item: 'วัน' },
    ]) : r.pick([
      { step: 7, count: 3, first: r.int(1, 17), say: (s: string) => `วัน${r.pick(['จันทร์', 'พุธ', 'ศุกร์', 'เสาร์'])}สามครั้งติดกันในเดือนเดียวกัน วันที่บวกกันได้ ${s}`, ask: ['ครั้งแรกตรงกับวันที่เท่าใด', 'ครั้งสุดท้ายตรงกับวันที่เท่าใด'], item: 'วัน' },
      { step: 5, count: five, first: 5 * r.int(1, 20), say: (s: string) => `จำนวนที่หารด้วย 5 ลงตัว${get(COUNT, five)}จำนวนเรียงติดกัน รวมกันได้ ${s}`, ask: ['จำนวนที่น้อยที่สุดคือเท่าใด', 'จำนวนที่มากที่สุดคือเท่าใด'], item: 'จำนวน' },
      ...[r.int(2, 6)].map((d) => ({ step: d, count: five, first: r.int(8, 30), say: (s: string) => `จัดที่นั่ง ${n(five)} แถว แถวถัดไปมีมากกว่าแถวก่อนหน้า ${n(d)} ที่นั่งทุกแถว รวมทั้งหมด ${s} ที่นั่ง`, ask: ['แถวแรกมีกี่ที่นั่ง', 'แถวสุดท้ายมีกี่ที่นั่ง'], item: 'แถว' })),
      ...[r.pick([10, 20, 50])].map((d) => ({ step: d, count: five, first: d * r.int(3, 12), say: (s: string) => `เก็บเงิน ${n(five)} เดือน แต่ละเดือนเก็บมากกว่าเดือนก่อน ${n(d)} บาท รวมได้ ${s} บาท`, ask: ['เดือนแรกเก็บกี่บาท', 'เดือนสุดท้ายเก็บกี่บาท'], item: 'เดือน' })),
    ]);
    const list = row(t.first, t.step, t.count), S = add(list), top = r.chance(0.5), value = get(list, top ? -1 : 0), avg = S / t.count, reach = (t.step * (t.count - 1)) / 2, o = top ? '+' : '−', other = get(list, top ? 0 : -1);
    const near = t.count === 2 ? [[S / 2 - 0.5 + (top ? 0 : 1), () => `${n(other)} คืออีกหน้าหนึ่ง`], [value + (top ? 1 : -1), () => `ครึ่งของ ${n(S)} ปัด${top ? 'ขึ้น' : 'ลง'}เป็น ${n(value)} แล้ว${top ? 'บวก' : 'ลบ'} 1 อีก`], [value + (top ? -2 : 2), () => (top ? `เอา 1 ออกแล้วหารสองได้ ${n(other)} แต่ไปลบ 1 หน้าที่เลขมากกว่าต้องบวก 1` : `ครึ่งของ ${n(S)} ปัดขึ้นเป็น ${n(other)} แล้วบวก 1 อีก`)], [S - 1, () => `${n(S)} − 1 = ${n(S - 1)} ยังไม่ได้หารสอง`]] as const
      : [[avg, () => `${n(S)} ÷ ${n(t.count)} = ${n(avg)} คือตัวตรงกลาง`], [other, () => `นี่คือตัวที่${top ? 'น้อย' : 'มาก'}ที่สุด โจทย์ถามตัวที่${top ? 'มาก' : 'น้อย'}ที่สุด`], [t.step === 1 ? NaN : avg + (top ? 1 : -1) * ((t.count - 1) / 2), () => `คิดว่าห่างกันตัวละ 1 แต่ห่างกันตัวละ ${n(t.step)}`], [avg + (top ? 1 : -1) * t.step * (t.count - 1), () => `ขยับจากตรงกลางไป ${n(t.count - 1)} ขั้น แต่ห่างแค่ ${n((t.count - 1) / 2)} ขั้น`], [value + (top ? -t.step : t.step), () => (t.count === 5 ? `ขยับจากตรงกลาง ${n(avg)} แค่ขั้นเดียว ต้องขยับ 2 ขั้น` : '')], [value + (top ? t.step : -t.step), () => `ขยับจากตรงกลาง ${n(avg)} ไป ${n((t.count + 1) / 2)} ขั้น แต่ห่างแค่ ${n((t.count - 1) / 2)} ขั้น`], [S / (t.count - 1), () => `เอา ${n(S)} หาร ${n(t.count - 1)} แต่มี ${n(t.count)} จำนวน`], [S / (t.count + 1), () => `เอา ${n(S)} หาร ${n(t.count + 1)} แต่มี ${n(t.count)} จำนวน`], [value + other, () => `${n(Math.min(value, other))} + ${n(Math.max(value, other))} = ${n(value + other)} คือตัวน้อยที่สุดกับตัวมากที่สุดบวกกัน`]] as const;
    need(value > 0);
    return {
      pattern: `math.consecutive-ask-${kind}`, value, show: t.item === 'เดือน' ? inUnit('บาท') : t.item === 'แถว' ? inUnit('ที่นั่ง') : n, stem: `${t.say(n(S), list)} ${get(t.ask, top ? 1 : 0)}`, slips: whole(...near).filter((z) => z.why !== '' && (t.item !== 'วัน' || z.value <= 31)),
      steps: t.count === 2 ? [`สองหน้าติดกันต่างกัน 1 เอา 1 ออกก่อน: ${n(S)} − 1 = ${n(S - 1)}`, `หารสอง: ${n(S - 1)} ÷ 2 = ${n((S - 1) / 2)} คือหน้าที่เลขน้อยกว่า`, `สองหน้าคือ ${n(get(list, 0))} กับ ${n(get(list, 1))}`] : [`ตัวตรงกลางคือ ${n(S)} ÷ ${n(t.count)} = ${n(avg)}`, `ห่างกันตัวละ ${n(t.step)} จึงเป็น ${shown(list)}`, `ตัวที่ถาม ${n(avg)} ${o} ${n(reach)} = ${n(value)}`],
      trap: t.count === 2 ? `ครึ่งหนึ่งของ ${n(S)} ไม่ลงตัว เพราะสองหน้าเลขต่างกัน 1` : 'หารแล้วได้ตัวตรงกลาง ยังไม่ใช่คำตอบ', check: found(S, t.step, list),
    };
  }
  const type = r.pick(ROWS), count = level === 3 && kind === 'end' ? 5 : level === 3 && kind === 'two' && r.chance(0.5) ? 5 : 3, base = level === 2 ? r.int(3, 90) : kind === 'product' ? r.int(3, 31) : r.int(6, 120), first = type.step === 1 ? base : 2 * Math.ceil(base / 2) + (type.name === 'จำนวนคี่' ? 1 : 0);
  const list = row(first, type.step, count), S = add(list), mid = S / count, [a, b, c, d] = [get(list, 0), get(list, 1), get(list, -2), get(list, -1)], opened = `${type.name}${get(COUNT, count)}จำนวนเรียงติดกัน ${r.pick(['รวมกันได้', 'บวกกันได้'])} ${n(S)}`, start = [`ตัวตรงกลางคือ ${n(S)} ÷ ${n(count)} = ${n(mid)}`, `${type.name}เรียงติดกันห่างกันตัวละ ${n(type.step)} จึงเป็น ${shown(list)}`];
  const check = found(S, type.step, list);
  if (kind === 'end') {
    const top = r.chance(0.5), value = top ? d : a, far = (count - 1) / 2, dir = top ? 1 : -1;
    return {
      pattern: 'math.consecutive-ask-end', value, show: n, stem: `${opened} จำนวนที่${top ? 'มาก' : 'น้อย'}ที่สุดคือเท่าใด`,
      slips: whole([mid, () => `${n(S)} ÷ ${n(count)} = ${n(mid)} คือตัวตรงกลาง`], [top ? a : d, () => `นี่คือตัวที่${top ? 'น้อย' : 'มาก'}ที่สุด`], [type.step === 2 ? mid + dir * far : NaN, () => `ขยับจาก ${n(mid)} ไปแค่ ${n(far)} แต่${type.name}ห่างกันตัวละ 2 ต้องขยับ ${n(2 * far)}`], [mid + dir * type.step * (count - 1), () => `ขยับจากตรงกลางไป ${n(count - 1)} ขั้น แต่ห่างแค่ ${n(far)} ขั้น`], [count === 5 ? mid + dir * type.step : NaN, () => `ขยับจากตรงกลาง ${n(mid)} แค่ขั้นเดียว ต้องขยับ 2 ขั้น`], [mid + dir * count, () => `เอา ${n(mid)} ${top ? 'บวก' : 'ลบ'} ${n(count)} เพราะเห็นว่ามี ${n(count)} จำนวน แต่ตัวริมห่างจากตรงกลางแค่ ${n(type.step * far)}`]),
      steps: start, trap: 'หารแล้วได้ตัวตรงกลาง ต้องขยับไปหาตัวที่โจทย์ถาม', check,
    };
  }
  if (kind === 'two') {
    const which = r.pick(['last', 'first', 'ends'] as const), [u, v] = which === 'last' ? [c, d] : which === 'first' ? [a, b] : [a, d], value = u + v, name = which === 'last' ? 'สองจำนวนที่มากที่สุด' : which === 'first' ? 'สองจำนวนที่น้อยที่สุด' : 'จำนวนที่น้อยที่สุดกับจำนวนที่มากที่สุด';
    return {
      pattern: 'math.consecutive-ask-two', value, show: n, stem: `${opened} ${name}${which === 'ends' ? '' : 'ใน' + get(COUNT, count) + 'จำนวนนี้'}บวกกันได้เท่าใด`,
      slips: whole([which === 'last' ? a + b : which === 'first' ? c + d : c + d, () => `นี่คือ${which === 'first' || which === 'ends' ? 'สองจำนวนที่มากที่สุด' : 'สองจำนวนที่น้อยที่สุด'}บวกกัน`], [which === 'ends' ? a + b : 2 * mid, () => (which === 'ends' ? 'นี่คือสองจำนวนที่น้อยที่สุดบวกกัน' : `เอาตัวตรงกลาง ${n(mid)} มาบวกกันสองครั้ง`)], [type.step === 2 && which !== 'ends' ? value + (which === 'last' ? -1 : 1) * (count === 5 ? 3 : 1) : NaN, () => { const far = (count - 3) / 2, to = which === 'last' ? 1 : -1; return `คิดเป็น ${[mid + to * far, mid + to * (far + 1)].sort((i, j) => i - j).map(n).join(' + ')} แต่${type.name}ห่างกันตัวละ 2 ไม่ใช่ 1`; }], [which === 'ends' ? d : v, () => `นี่คือตัวเดียว ยังไม่ได้บวก ${n(u)}`], [S - mid, () => (count === 3 && which === 'ends' ? '' : `หักแค่ตัวตรงกลาง ${n(mid)} ออก`)], [value + 2 * type.step, () => `คิดเป็น ${n(u + type.step)} + ${n(v + type.step)} ขยับเกินไปตัวละ ${n(type.step)}`], [value - 2 * type.step, () => `คิดเป็น ${n(u - type.step)} + ${n(v - type.step)} ขยับขาดไปตัวละ ${n(type.step)}`]).filter((z) => z.why !== ''),
      steps: [...start, `${n(u)} + ${n(v)} = ${n(value)}`], trap: 'หาให้ครบทุกตัวก่อน แล้วหยิบเฉพาะตัวที่โจทย์ถาม', check,
    };
  }
  const which = r.pick(['last', 'last', 'first', 'ends'] as const), [u, v] = which === 'last' ? [c, d] : which === 'first' ? [a, b] : [a, d], value = u * v, name = which === 'last' ? 'ผลคูณของสองจำนวนที่มากที่สุด' : which === 'first' ? 'ผลคูณของสองจำนวนที่น้อยที่สุด' : 'ผลคูณของจำนวนที่น้อยที่สุดกับจำนวนที่มากที่สุด';
  return {
    pattern: 'math.consecutive-ask-product', value, show: n, stem: `${opened} ${name}เป็นเท่าใด`,
    slips: whole([which === 'last' ? a * b : c * d, () => which === 'last' ? `${n(a)} × ${n(b)} คือสองจำนวนที่น้อยที่สุด` : `${n(c)} × ${n(d)} คือสองจำนวนที่มากที่สุด`], [which === 'ends' ? a * b : a * d, () => (which === 'ends' ? `${n(a)} × ${n(b)} คือสองจำนวนที่น้อยที่สุด` : `${n(a)} × ${n(d)} คือตัวน้อยที่สุดคูณตัวมากที่สุด`)], [type.step === 2 ? (which === 'last' ? mid * (mid + 1) : which === 'first' ? (mid - 1) * mid : (mid - 1) * (mid + 1)) : NaN, () => `คิดเป็น ${which === 'last' ? `${n(mid)} × ${n(mid + 1)}` : which === 'first' ? `${n(mid - 1)} × ${n(mid)}` : `${n(mid - 1)} × ${n(mid + 1)}`} แต่${type.name}ห่างกันตัวละ 2 ไม่ใช่ 1`], [mid * mid, () => `เอาตัวตรงกลาง ${n(mid)} คูณตัวเอง`], [u + v, () => `เอา ${n(u)} บวก ${n(v)} โจทย์ถามผลคูณ`]),
    steps: [...start, `${n(u)} × ${n(v)} = ${n(value)}`], trap: 'หาให้ครบทุกตัวก่อน แล้วหยิบเฉพาะตัวที่โจทย์ถาม', check,
  };
}, ['consecutive-ask-end', 'consecutive-ask-two', 'consecutive-ask-product', 'consecutive-ask-story', 'consecutive-ask-step']);

// ---------------------------------------------------------------- ages

/** Two things that grow old together. `gap` and `young` bound the numbers so that the older one stays believable. */
const elders = (A: string, B: string): readonly { old: string; new: string; gap: readonly [number, number]; young: readonly [number, number]; age: string; made?: 'ตึก' | 'ต้น' }[] => [
  { old: 'พ่อ', new: 'ลูก', gap: [21, 40], young: [2, 35], age: 'อายุ' }, { old: 'แม่', new: 'ลูกสาว', gap: [20, 38], young: [2, 35], age: 'อายุ' }, { old: 'ปู่', new: 'หลาน', gap: [45, 64], young: [2, 22], age: 'อายุ' },
  { old: 'พี่', new: 'น้อง', gap: [3, 12], young: [2, 20], age: 'อายุ' }, { old: A, new: B, gap: [4, 24], young: [3, 30], age: 'อายุ' }, { old: 'ครู', new: 'ลูกศิษย์', gap: [14, 36], young: [6, 25], age: 'อายุ' },
  { old: 'ตึกเก่า', new: 'ตึกใหม่', gap: [8, 60], young: [1, 30], age: 'อายุ', made: 'ตึก' }, { old: 'ต้นมะม่วง', new: 'ต้นขนุน', gap: [4, 24], young: [1, 20], age: 'อายุ', made: 'ต้น' },
];

const agesGap = equationTemplate('math.ages-gap', [3], () => ['future', 'future', 'past', 'when', 'when', 'total'] as const, (r, _level, kind): Problem => {
  const [A, B] = twoNames(r), e = r.pick(elders(A, B)), g = r.int(...e.gap), [X, Y] = [e.old, e.new], show = inUnit('ปี'), older = r.pick([`ตอนนี้${X}อายุมากกว่า${Y} ${n(g)} ปี`, `ตอนนี้${Y}อายุน้อยกว่า${X} ${n(g)} ปี`]);
  if (kind === 'total') {
    const t = r.int(2, 12), y = r.int(...e.young), x = y + g, past = r.chance(0.4) && y > t, then = past ? x + y - 2 * t : x + y + 2 * t, young = r.chance(0.5), value = young ? y : x, who = young ? Y : X, o = past ? '+' : '−'; need(t !== g);
    return {
      pattern: 'math.ages-gap-total', value, show, stem: `${older} ${past ? `เมื่อ ${n(t)} ปีก่อน สอง${e.made ?? 'คน'}อายุรวมกันได้ ${n(then)} ปี` : `อีก ${n(t)} ปี ทั้งสอง${e.made ?? 'คน'}จะมีอายุรวมกัน ${n(then)} ปี`} ตอนนี้${who}อายุกี่ปี`,
      slips: whole([((past ? then + t : then - t) + (young ? -g : g)) / 2, () => `ปรับอายุแค่${e.made ?? 'คน'}เดียว ต้องปรับทั้งสอง รวม ${n(2 * t)} ปี`], [(then + (young ? -g : g)) / 2, () => `นี่คืออายุ${past ? `เมื่อ ${n(t)} ปีก่อน` : `ในอีก ${n(t)} ปี`} โจทย์ถามตอนนี้`], [young ? x : y, () => `นี่คืออายุของ${young ? X : Y}`], [(x + y) / 2, () => `แบ่งครึ่งเลย แต่อายุต่างกัน ${n(g)} ปี`], [value + (past ? -2 * t : 2 * t), () => `ขยับเวลาผิดทาง จาก${past ? 'อดีตมาถึงตอนนี้อายุต้องเพิ่ม' : 'อนาคตกลับมาตอนนี้อายุต้องลด'}คนละ ${n(t)} ปี`.replace('คนละ', e.made === undefined ? 'คนละ' : `${e.made}ละ`)], [(x + y) / 2 + (young ? -g : g), () => `${n(x + y)} หารสองก่อนแล้วค่อย${young ? 'ลบ' : 'บวก'} ${n(g)} ต้อง${young ? 'ลบ' : 'บวก'}ก่อนหาร`], [2 * value, () => `${n(x + y)} ${young ? '−' : '+'} ${n(g)} = ${n(2 * value)} ยังไม่ได้หารสอง`], [g, () => `${n(g)} คือส่วนต่างของอายุ`]),
      steps: [`กลับมาที่ตอนนี้ก่อน อายุ${past ? 'เพิ่ม' : 'ลด'}ทั้งสอง รวม 2 × ${n(t)} = ${n(2 * t)} ปี`, `ตอนนี้รวมกัน ${n(then)} ${o} ${n(2 * t)} = ${n(x + y)} ปี`, `${Y} (${n(x + y)} − ${n(g)}) ÷ 2 = ${n(y)} ปี`, ...(young ? [] : [`${X} ${n(y)} + ${n(g)} = ${n(x)} ปี`])], trap: `เวลาผ่านไป อายุเพิ่มเท่ากันทั้งสอง${e.made ?? 'คน'} ไม่ใช่เพิ่มแค่${e.made ?? 'คน'}เดียว`, check: (past ? y - t + x - t : y + t + x + t) === then,
    };
  }
  const k = r.int(2, 5), then = g / (k - 1); need(Number.isInteger(then) && k * then <= 100);
  if (kind === 'when') {
    const t = r.int(2, 20), past = r.chance(0.3), told = !past && r.chance(0.5), y = past ? then + t : then - t, x = y + g; need(y >= Math.max(1, e.young[0] - 1) && y <= e.young[1] + 10 && x <= 95 && x % y !== 0);
    return {
      pattern: 'math.ages-gap-when', value: t, show, stem: past ? `ตอนนี้${X}อายุ ${n(x)} ปี ${Y}อายุ ${n(y)} ปี เมื่อกี่ปีก่อน${X}มีอายุเป็น ${n(k)} เท่าของ${Y}` : `${told ? `${older} และ${Y}อายุ` : `ตอนนี้${X}อายุ ${n(x)} ปี ${Y}อายุ`} ${n(y)} ปี อีกกี่ปี${X}จึงจะมีอายุเป็น ${n(k)} เท่าของ${Y}`,
      slips: whole([Math.abs(k * y - x), () => `คิด ${n(k)} เท่าจากอายุตอนนี้ แต่${X}กับ${Y}อายุ${past ? 'ลด' : 'เพิ่ม'}ทั้งคู่`], [then, () => `นี่คืออายุของ${Y}ตอนนั้น โจทย์ถามว่าห่างจากตอนนี้กี่ปี`], [Math.abs(x / k - y), () => `เอา ${n(x)} หาร ${n(k)} ขยับอายุแค่${Y} แต่${X}ก็ต้องอายุ${past ? 'ลด' : 'เพิ่ม'}ด้วย`], [y, () => `นี่คืออายุของ${Y}ตอนนี้`], [Math.abs(g / k - y), () => `เอา ${n(g)} หาร ${n(k)} แต่ส่วนต่างมี ${n(k - 1)} ส่วน`], [g, () => `${n(g)} คือส่วนต่างของอายุ`], [k === 2 ? NaN : Math.abs(g - y), () => `เอาส่วนต่าง ${n(g)} มาเทียบกับอายุ${Y}เลย แต่ ${n(g)} คือ ${n(k - 1)} ส่วน ต้องหาร ${n(k - 1)} ก่อน`], [then + y, () => `เอา ${n(then)} บวก ${n(y)} ต้องลบกัน`], [y / k, () => `${n(y)} ÷ ${n(k)} = ${n(y / k)} แต่ ${n(k)} เท่าเป็นเรื่องของ${X}กับ${Y} ไม่ใช่อายุ${Y}คนเดียว`.replace('คนเดียว', e.made === undefined ? 'คนเดียว' : 'อย่างเดียว')], [Math.abs((x + y) / (k + 1) - y), () => `แบ่งผลรวมตอนนี้ ${n(x + y)} เป็น ${n(k + 1)} ส่วน แต่ผลรวมของอายุเปลี่ยนทุกปี`]).filter((z) => !past || z.value < y), // nobody is asked about a year before the younger one was born
      steps: [`อายุต่างกัน ${told ? '' : `${n(x)} − ${n(y)} = `}${n(g)} ปี ต่างเท่านี้ตลอด`, k === 2 ? `ตอนที่เป็น 2 เท่า ส่วนต่างเท่ากับอายุ${Y}พอดี ${Y}จึงอายุ ${n(then)} ปี` : `ตอนที่เป็น ${n(k)} เท่า ส่วนต่างคือ ${n(k - 1)} ส่วน ${Y}จึงอายุ ${n(g)} ÷ ${n(k - 1)} = ${n(then)} ปี`, past ? `ผ่านมาแล้ว ${n(y)} − ${n(then)} = ${n(t)} ปี` : `ต้องรออีก ${n(then)} − ${n(y)} = ${n(t)} ปี`], trap: 'จำนวนเท่าเปลี่ยนไปทุกปี แต่ส่วนต่างของอายุไม่เปลี่ยน', check: past ? x - t === k * (y - t) : x + t === k * (y + t),
    };
  }
  const past = kind === 'past', t = r.int(2, 15), y = past ? then + t : then - t, x = y + g, young = r.chance(0.55), value = young ? y : x, who = young ? Y : X; need(y >= e.young[0] && y <= e.young[1] + 8 && x <= 95 && t !== k);
  const added = young ? 0 : g;
  return {
    pattern: `math.ages-gap-${kind}`, value, show, stem: `${older} ${past ? `เมื่อ ${n(t)} ปีก่อน ${X}มีอายุเป็น ${n(k)} เท่าของ${Y}` : `อีก ${n(t)} ปี ${X}จะมีอายุเป็น ${n(k)} เท่าของ${Y}`} ตอนนี้${who}อายุกี่ปี`,
    slips: whole([then + added, () => `นี่คืออายุ${past ? `เมื่อ ${n(t)} ปีก่อน` : `ในอีก ${n(t)} ปี`} โจทย์ถามตอนนี้`], [young ? x : y, () => `นี่คืออายุของ${young ? X : Y}`], [then + (past ? -t : t) + added, () => `${past ? 'ลบ' : 'บวก'} ${n(t)} ผิดทาง จาก${past ? 'อดีตมาถึงตอนนี้ต้องบวก' : 'อนาคตกลับมาตอนนี้ต้องลบ'}`], [g / k + (past ? t : -t) + added, () => `เอา ${n(g)} หาร ${n(k)} แต่ส่วนต่างมี ${n(k - 1)} ส่วน`], [(past ? g + t : g - t) / (k - 1) + added, () => `ขยับเวลาให้แค่${X} ต้องขยับทั้งสอง ส่วนต่างจึงยังเป็น ${n(g)}`], [k * then, () => `นี่คืออายุของ${X}${past ? `เมื่อ ${n(t)} ปีก่อน` : `ในอีก ${n(t)} ปี`}`], [value + (past ? t : -t), () => `${past ? 'บวก' : 'ลบ'} ${n(t)} ไปสองครั้ง ต้อง${past ? 'บวก' : 'ลบ'}แค่ครั้งเดียว`], [g / (k + 1) + (past ? t : -t) + added, () => `เอา ${n(g)} หาร ${n(k + 1)} แบบนั้นใช้กับผลรวม ส่วนต่างมี ${n(k - 1)} ส่วน`], [young ? NaN : then, () => `${n(then)} คืออายุของ${Y}${past ? `เมื่อ ${n(t)} ปีก่อน` : `ในอีก ${n(t)} ปี`}`], [g, () => `${n(g)} คือส่วนต่างของอายุ`]),
    steps: [`ส่วนต่างของอายุเป็น ${n(g)} ปีเสมอ ${past ? 'เมื่อก่อน' : 'ในอนาคต'}ก็ยังต่างเท่านี้`, k === 2 ? `ตอนที่เป็น 2 เท่า ส่วนต่างเท่ากับอายุ${Y}พอดี ${Y}อายุ ${n(then)} ปี` : `ตอนที่เป็น ${n(k)} เท่า ส่วนต่างคือ ${n(k - 1)} ส่วน ${Y}อายุ ${n(g)} ÷ ${n(k - 1)} = ${n(then)} ปี`, `กลับมาตอนนี้: ${Y} ${n(then)} ${past ? '+' : '−'} ${n(t)} = ${n(y)} ปี`, ...(young ? [] : [`${X} ${n(y)} + ${n(g)} = ${n(x)} ปี`])], trap: `"${n(k)} เท่า" เกิดใน${past ? 'อดีต' : 'อนาคต'} ต้องขยับกลับมาที่ตอนนี้`, check: past ? x - t === k * (y - t) : x + t === k * (y + t),
  };
}, ['ages-gap-future', 'ages-gap-past', 'ages-gap-when', 'ages-gap-total']);

// ---------------------------------------------------------------- inequalities

/** Whether a statement holds for every number allowed, for some of them, or for none. */
export type Truth = 'always' | 'sometimes' | 'never';
type Point = readonly [number, number, number];
interface Statement { text: string; truth: Truth; group: string; left: (p: Point) => number; right: (p: Point) => number; more: boolean; because: string; /** The reason it never holds, where the two sides can also be equal. */ even?: string }
interface Given { text: string; letters: readonly string[]; allows: (p: Point) => boolean; statements: readonly Statement[]; trap: string; /** By the group of the key, where the general one would not fit. */ traps?: Readonly<Record<string, string>> }

const TRIAL = [2, 1, 3, -1, -2, 4, -3, 5, 0, -4, 0.5, -0.5] as const, GRID = [-6, -5, -4, -3, -2, -1, -0.5, -0.25, 0, 0.25, 0.5, 1, 2, 3, 4, 5, 6] as const;
const holds = (s: Statement, p: Point): boolean => (s.more ? s.left(p) > s.right(p) : s.left(p) < s.right(p));
const points = (values: readonly number[], g: Given): Point[] => values.flatMap((x) => values.flatMap((y) => (g.letters.length === 2 ? [[x, y, 1] as const] : values.map((m) => [x, y, m] as const)))).filter((p) => g.allows(p));
/** The grid of one question, worked out once and used for each of its statements. */
const grids = new WeakMap<Given, Point[]>();
const gridOf = (g: Given): Point[] => { const all = grids.get(g) ?? points(GRID, g); grids.set(g, all); return all; };
/** The truth of a statement found by trying every point of a grid, small fractions and negatives among them. */
export const truthOnGrid = (s: Statement, g: Given): Truth => { const all = gridOf(g), yes = all.filter((p) => holds(s, p)).length; return yes === all.length ? 'always' : yes === 0 ? 'never' : 'sometimes'; };
const LETTERS = [['x', 'y', 'm'], ['a', 'b', 'c'], ['p', 'q', 'k'], ['a', 'b', 'm'], ['x', 'y', 'k'], ['s', 't', 'n']] as const;
const SIGNS = { positive: 'จำนวนบวก', negative: 'จำนวนลบ', any: 'จำนวนจริงใด ๆ', least0: 'จำนวนที่ไม่ติดลบ' } as const;

/** x against y, with the same thing done to both sides. */
export function ordered(letters: readonly [string, string, string], up: boolean, sign: keyof typeof SIGNS, k: number): Given {
  const [x, y, m] = letters, keeps = { positive: 1, negative: -1, any: 0, least0: 0 }[sign], kept = 'เครื่องหมายเหมือนเดิม', turned = 'เครื่องหมายต้องกลับข้าง';
  const ops: { group: string; say: (v: string) => string; f: (v: number, c: number) => number; sense: number; because: string }[] = [
    { group: 'add', say: (v) => `${v} + ${m}`, f: (v, c) => v + c, sense: 1, because: `บวก ${m} เท่ากันทั้งสองข้าง ${kept}` },
    { group: 'sub', say: (v) => `${v} − ${m}`, f: (v, c) => v - c, sense: 1, because: `ลบ ${m} เท่ากันทั้งสองข้าง ${kept}` },
    { group: 'from', say: (v) => `${m} − ${v}`, f: (v, c) => c - v, sense: -1, because: `เอาตัวที่มากกว่าไปลบออกจาก ${m} จะเหลือน้อยกว่า ${turned}` },
    { group: 'mul', say: (v) => `${m}${v}`, f: (v, c) => v * c, sense: keeps, because: keeps === 0 ? `${m} เป็น${sign === 'any' ? 'ลบหรือ 0' : ' 0'} ได้ จึงสรุปไม่ได้` : `คูณด้วย${SIGNS[sign]} ${keeps > 0 ? kept : turned}` },
    ...(keeps === 0 ? [] : [{ group: 'div', say: (v: string) => `${v}/${m}`, f: (v: number, c: number) => v / c, sense: keeps, because: `หารด้วย${SIGNS[sign]} ${keeps > 0 ? kept : turned}` }]),
    { group: 'neg', say: (v) => `−${v}`, f: (v) => -v, sense: -1, because: `ใส่ลบทั้งสองข้างคือคูณด้วย −1 ${turned}` },
    { group: 'fold', say: (v) => `${n(k)}${v}`, f: (v) => k * v, sense: 1, because: `คูณด้วย ${n(k)} ซึ่งเป็นบวก ${kept}` },
    { group: 'minusfold', say: (v) => `−${n(k)}${v}`, f: (v) => -k * v, sense: -1, because: `คูณด้วย −${n(k)} ซึ่งเป็นลบ ${turned}` },
    { group: 'both', say: (v) => `${n(k)}${v} + ${m}`, f: (v, c) => k * v + c, sense: 1, because: `คูณ ${n(k)} แล้วบวก ${m} ทั้งสองข้าง ${kept}` },
    { group: 'square', say: (v) => `${v}²`, f: (v) => v * v, sense: 0, because: `${x} กับ ${y} อาจเป็นลบ ยกกำลังสองแล้วจึงสรุปไม่ได้` },
  ];
  return {
    text: `${up ? `${x} > ${y}` : `${x} < ${y}`} และ ${m} เป็น${SIGNS[sign]}`, letters, allows: ([a, b, c]) => (up ? a > b : a < b) && (sign === 'any' || (sign === 'positive' ? c > 0 : sign === 'negative' ? c < 0 : c >= 0)),
    statements: ops.flatMap((o) => [true, false].map((more): Statement => ({ text: `${o.say(x)} ${more ? '>' : '<'} ${o.say(y)}`, truth: o.sense === 0 ? 'sometimes' : (o.sense > 0) === (more === up) ? 'always' : 'never', group: o.group, left: ([a, , c]: Point) => o.f(a, c), right: ([, b, c]: Point) => o.f(b, c), more, because: o.because, ...(sign === 'least0' && o.group === 'mul' && more !== up ? { even: `${m} เป็นบวก ได้ ${o.say(x)} ${up ? '>' : '<'} ${o.say(y)} ส่วน ${m} เป็น 0 สองข้างเท่ากัน จึงไม่มีทางเป็น ${o.say(x)} ${more ? '>' : '<'} ${o.say(y)}` } : {}) })))
      // With m at least 0 the turned sign never holds, while the sign kept fails only at 0, so only the second is worth asking about.
      .filter((t) => sign !== 'least0' || t.group !== 'mul' || t.more === up),
    trap: keeps === 0 ? `ดูให้ครบว่า ${m} เป็นเลขแบบไหนได้บ้าง รวมทั้ง 0` : keeps > 0 ? 'บวก ลบ หรือคูณหารด้วยจำนวนบวก เครื่องหมายไม่กลับ' : `${m} เป็นลบ คูณหรือหารแล้วเครื่องหมายกลับข้าง แต่บวกลบไม่กลับ`,
    traps: {
      from: `${x} กับ ${y} อยู่หลังเครื่องหมายลบ จึงกลับข้าง ไม่เกี่ยวว่า ${m} เป็นบวกหรือลบ`, neg: `กลับข้างเพราะคูณด้วย −1 ไม่เกี่ยวกับ ${m}`, minusfold: `กลับข้างเพราะคูณด้วย −${n(k)} ไม่เกี่ยวกับ ${m}`,
      ...Object.fromEntries(['add', 'sub', 'both'].map((o) => [o, `${sign === 'negative' ? `${m} เป็นลบ แต่` : ''}บวกหรือลบ ${m} เท่ากันทั้งสองข้าง เครื่องหมายไม่กลับ`])), fold: `ดูแค่ ${n(k)} ที่เอามาคูณ เป็นบวก เครื่องหมายไม่กลับ`,
      ...(keeps === 0 ? {} : Object.fromEntries(['mul', 'div'].map((o) => [o, `${m} เป็น${keeps > 0 ? 'บวก คูณหรือหารแล้วเครื่องหมายไม่กลับ' : 'ลบ คูณหรือหารแล้วเครื่องหมายต้องกลับข้าง'}`]))),
    },
  };
}

type Row = readonly [group: string, left: string, more: boolean, right: string, truth: Truth, f: (x: number, y: number) => number, g: (x: number, y: number) => number, because: string];
/** What is known is only the sign of the two, or the sign and the order. */
export function placed(letters: readonly [string, string], kind: 'apart' | 'above' | 'below'): Given {
  const [x, y] = letters, zero = (): number => 0, one = (): number => 1;
  const rows: Row[] = kind === 'apart' ? [
    ['product', `${x}${y}`, false, '0', 'always', (a, b) => a * b, zero, 'ลบคูณบวกได้ลบเสมอ'], ['product', `${x}${y}`, true, '0', 'never', (a, b) => a * b, zero, 'ลบคูณบวกได้ลบเสมอ'],
    ['gap', `${x} − ${y}`, false, '0', 'always', (a, b) => a - b, zero, 'จำนวนลบ เอาจำนวนบวกออกไปอีก ยิ่งต่ำกว่า 0'], ['gap', `${x} − ${y}`, true, '0', 'never', (a, b) => a - b, zero, 'จำนวนลบ เอาจำนวนบวกออกไปอีก ยิ่งต่ำกว่า 0'],
    ['back', `${y} − ${x}`, true, '0', 'always', (a, b) => b - a, zero, 'ลบด้วยจำนวนลบคือบวกเพิ่ม จึงมากกว่า 0'], ['back', `${y} − ${x}`, false, '0', 'never', (a, b) => b - a, zero, 'ลบด้วยจำนวนลบคือบวกเพิ่ม จึงมากกว่า 0'],
    ['sum', `${x} + ${y}`, true, '0', 'sometimes', (a, b) => a + b, zero, 'ขึ้นกับว่าตัวไหนห่างจาก 0 มากกว่า'], ['sum', `${x} + ${y}`, false, '0', 'sometimes', (a, b) => a + b, zero, 'ขึ้นกับว่าตัวไหนห่างจาก 0 มากกว่า'],
    ['share', `${x}/${y}`, false, '0', 'always', (a, b) => a / b, zero, 'ลบหารบวกได้ลบเสมอ'], ['share', `${x}/${y}`, true, '0', 'never', (a, b) => a / b, zero, 'ลบหารบวกได้ลบเสมอ'],
    ['squares', `${x}²`, false, `${y}²`, 'sometimes', (a) => a * a, (_a, b) => b * b, 'ยกกำลังสองแล้วตัวลบก็เป็นบวก จึงเทียบไม่ได้'], ['square', `${x}²`, true, '0', 'always', (a) => a * a, zero, 'ลบคูณลบได้บวก'], ['square', `${x}²`, false, '0', 'never', (a) => a * a, zero, 'ลบคูณลบได้บวก'],
    ['turn', `−${x}`, true, y, 'sometimes', (a) => -a, (_a, b) => b, `−${x} เป็นบวก แต่ไม่รู้ว่ามากกว่า ${y} ไหม`],
  ] : kind === 'above' ? [
    ['squares', `${x}²`, true, `${y}²`, 'always', (a) => a * a, (_a, b) => b * b, 'เป็นบวกทั้งคู่ ตัวมากกว่ายกกำลังสองก็ยังมากกว่า'], ['squares', `${x}²`, false, `${y}²`, 'never', (a) => a * a, (_a, b) => b * b, 'เป็นบวกทั้งคู่ ตัวมากกว่ายกกำลังสองก็ยังมากกว่า'],
    ['share', `${x}/${y}`, true, '1', 'always', (a, b) => a / b, one, 'ตัวมากหารตัวน้อยได้เกิน 1'], ['share2', `${y}/${x}`, true, '1', 'never', (a, b) => b / a, one, 'ตัวน้อยหารตัวมากได้ไม่ถึง 1'], ['share2', `${y}/${x}`, false, '1', 'always', (a, b) => b / a, one, 'ตัวน้อยหารตัวมากได้ไม่ถึง 1'],
    ['under', `1/${x}`, true, `1/${y}`, 'never', (a) => 1 / a, (_a, b) => 1 / b, 'แบ่ง 1 ออกหลายส่วนกว่า แต่ละส่วนเล็กกว่า'], ['under', `1/${x}`, false, `1/${y}`, 'always', (a) => 1 / a, (_a, b) => 1 / b, 'แบ่ง 1 ออกหลายส่วนกว่า แต่ละส่วนเล็กกว่า'],
    ['gap', `${x} − ${y}`, true, '0', 'always', (a, b) => a - b, zero, 'ตัวมากลบตัวน้อย ได้มากกว่า 0'], ['gap', `${y} − ${x}`, true, '0', 'never', (a, b) => b - a, zero, 'ตัวน้อยลบตัวมาก ได้ต่ำกว่า 0'], ['gap1', `${x} − ${y}`, true, '1', 'sometimes', (a, b) => a - b, one, 'ต่างกันไม่ถึง 1 ก็ได้'],
    ['sum', `${x} + ${y}`, true, x, 'always', (a, b) => a + b, (a) => a, `${y} เป็นบวก บวกเพิ่มแล้วย่อมมากขึ้น`], ['grow', `${x}${y}`, true, x, 'sometimes', (a, b) => a * b, (a) => a, `ถ้า ${y} น้อยกว่า 1 คูณแล้วจะเล็กลง`], ['half', `${x} − ${y}`, true, y, 'sometimes', (a, b) => a - b, (_a, b) => b, `ไม่รู้ว่า ${x} เกิน 2 เท่าของ ${y} ไหม`],
  ] : [
    ['product', `${x}${y}`, true, '0', 'always', (a, b) => a * b, zero, 'ลบคูณลบได้บวก'], ['product', `${x}${y}`, false, '0', 'never', (a, b) => a * b, zero, 'ลบคูณลบได้บวก'],
    ['squares', `${x}²`, true, `${y}²`, 'always', (a) => a * a, (_a, b) => b * b, `${x} ห่างจาก 0 มากกว่า ยกกำลังสองจึงมากกว่า`], ['squares', `${x}²`, false, `${y}²`, 'never', (a) => a * a, (_a, b) => b * b, `${x} ห่างจาก 0 มากกว่า ยกกำลังสองจึงมากกว่า`],
    ['sum', `${x} + ${y}`, false, '0', 'always', (a, b) => a + b, zero, 'จำนวนลบสองตัวบวกกัน ยิ่งต่ำกว่า 0'], ['sum', `${x} + ${y}`, true, '0', 'never', (a, b) => a + b, zero, 'จำนวนลบสองตัวบวกกัน ยิ่งต่ำกว่า 0'],
    ['gap', `${x} − ${y}`, true, '0', 'never', (a, b) => a - b, zero, `${x} น้อยกว่า ${y} ลบกันจึงต่ำกว่า 0`], ['gap', `${x} − ${y}`, false, '0', 'always', (a, b) => a - b, zero, `${x} น้อยกว่า ${y} ลบกันจึงต่ำกว่า 0`],
    ['turn', `−${x}`, true, `−${y}`, 'always', (a) => -a, (_a, b) => -b, 'คูณด้วย −1 เครื่องหมายกลับข้าง'], ['turn', `−${x}`, false, `−${y}`, 'never', (a) => -a, (_a, b) => -b, 'คูณด้วย −1 เครื่องหมายกลับข้าง'],
    ['share', `${x}/${y}`, true, '1', 'always', (a, b) => a / b, one, `ลบหารลบได้บวก และ ${x} ห่างจาก 0 มากกว่า`], ['one', `${x} + 1`, false, '0', 'sometimes', (a) => a + 1, zero, `${x} อาจอยู่ระหว่าง −1 กับ 0`], ['half', `${x} − ${y}`, false, y, 'sometimes', (a, b) => a - b, (_a, b) => b, 'ไม่รู้ว่าห่างกันแค่ไหน'],
  ];
  return {
    text: kind === 'apart' ? `${x} เป็นจำนวนลบ และ ${y} เป็นจำนวนบวก` : kind === 'above' ? `${x} > ${y} > 0` : `${x} < ${y} < 0`, letters, allows: ([a, b]) => (kind === 'apart' ? a < 0 && b > 0 : kind === 'above' ? a > b && b > 0 : a < b && b < 0),
    statements: rows.map(([group, left, more, right, truth, f, g, because]) => ({ text: `${left} ${more ? '>' : '<'} ${right}`, truth, group, left: ([a, b]: Point) => f(a, b), right: ([a, b]: Point) => g(a, b), more, because })),
    trap: kind === 'above' ? 'ลองเลขที่น้อยกว่า 1 ด้วย เช่น 1/2' : 'จำนวนลบ ยิ่งห่างจาก 0 ยิ่งน้อย',
    traps: kind === 'above' ? {} : { squares: 'ยกกำลังสองแล้วเป็นบวก ตัวที่ห่างจาก 0 มากกว่าจึงมากกว่า', square: 'ยกกำลังสองแล้วเป็นบวก ไม่ว่าตัวเดิมเป็นบวกหรือลบ', product: 'เครื่องหมายต่างกันคูณกันได้ลบ เหมือนกันคูณกันได้บวก', share: 'เครื่องหมายต่างกันหารกันได้ลบ เหมือนกันหารกันได้บวก', back: 'ลบด้วยจำนวนลบคือบวกเพิ่ม', ...(kind === 'below' ? { turn: 'ใส่ลบทั้งสองข้าง เครื่องหมายต้องกลับข้าง' } : {}) },
  };
}

const tidy = (v: number): boolean => close(Math.round(v * 100) / 100, v);
/** One line that puts numbers in: "ลอง x = 1, y = −2 ได้ 1 > 4 ไม่จริง". */
const tried = (r: Rng, g: Given, s: Statement, want: boolean): string | null => {
  const found = points(TRIAL, g).filter((p) => holds(s, p) === want && tidy(s.left(p)) && tidy(s.right(p))), easy = found.filter((p) => p.every(Number.isInteger)), p = (easy.length > 0 ? easy : found).slice(0, 12);
  if (p.length === 0) return null;
  const v = r.pick(p);
  return `ลอง ${g.letters.map((l, i) => `${l} = ${signed(get(v, i))}`).join(', ')} ได้ ${signed(s.left(v))} ${s.more ? '>' : '<'} ${signed(s.right(v))} ${want ? 'จริง' : 'ไม่จริง'}`;
};

/** What to keep in mind about the statement that is the key. It must never say the opposite of what the key shows. */
const trapOf = (g: Given, key: Statement): string => g.traps?.[key.group] ?? g.trap;

type Judge = 'true' | 'false' | 'true-signs' | 'false-signs';
/** "The same thing done to both sides" and "only the signs are known" are two lessons, so each has patterns of its own. */
function statements(r: Rng, level: Level, pattern: Judge): Draft | null {
  const [x, y, m] = r.pick(LETTERS), [first, second] = r.shuffle([x, y]) as [string, string], yes = pattern === 'true' || pattern === 'true-signs', signs = pattern.endsWith('-signs');
  const g = signs ? placed([first, second], r.pick(['apart', 'above', 'below'] as const)) : ordered([first, second, m], r.chance(0.5), r.pick(level === 2 ? (['positive', 'negative', 'any'] as const) : (['negative', 'any', 'least0'] as const)), r.int(2, 9));
  const of = (...t: Truth[]): Statement[] => r.shuffle(g.statements.filter((s) => t.includes(s.truth))), key = of(yes ? 'always' : 'never')[0];
  if (key === undefined) return null;
  const wrong: Statement[] = [];
  for (const s of yes ? [...of('sometimes').slice(0, r.int(1, 2)), ...of('never')] : of('always')) if (wrong.length < 3 && s.group !== key.group && wrong.every((w) => w.group !== s.group)) wrong.push(s);
  const example = tried(r, g, key, yes), why = wrong.map((s) => (yes ? tried(r, g, s, false) : `ข้อนี้จริง ${s.because}`));
  if (wrong.length < 3 || example === null || why.some((w) => w === null) || new Set(why).size < 3 || [key, ...wrong].some((s) => truthOnGrid(s, g) !== s.truth)) return null;
  const turned = key.text.replace(/[<>]/, (c) => (c === '>' ? '<' : '>'));
  // The app shows the last step as the reason for the key, so the rule itself stands there.
  return {
    pattern: `math.inequality-${pattern}`, stem: `${r.pick(['กำหนดให้', 'ถ้า'])} ${g.text} ${yes ? r.pick(['ข้อใดถูกต้องเสมอ', 'ข้อใดเป็นจริงเสมอ']) : r.pick(['ข้อใดไม่ถูกต้อง', 'ข้อใดไม่มีทางเป็นจริง'])}`, correct: key.text, wrong: wrong.map((s) => s.text), why: why.map((w) => w ?? ''),
    steps: yes ? [example, `${key.because} จึงได้ ${key.text} เสมอ`] : [example, key.even === undefined ? `${key.because} ที่ถูกต้องคือ ${turned}` : key.even], trap: trapOf(g, key),
  };
}
const bounds = equationTemplate('math.inequality', [2, 3], (level) => (level === 2 ? (['least', 'most', 'story'] as const) : (['least', 'turn', 'turn', 'story'] as const)), (r, level, kind): Problem => {
  if (kind === 'story') {
    // Some come out even: a learner who always adds or drops one must meet a case where that is wrong.
    const exact = r.chance(0.3), [A] = twoNames(r), form = r.pick(level === 2 ? (['shop', 'lift', 'save', 'bus'] as const) : (['shop', 'save', 'mean', 'plan', 'plan'] as const));
    if (form === 'shop' || form === 'lift') {
      const a = form === 'shop' ? r.int(8, 35) : r.int(12, 35), b = form === 'shop' ? r.int(4, 16) * 10 : r.int(55, 90), c = exact ? a * r.int(4, 30) + b : form === 'shop' ? r.int(6, 20) * 50 : r.int(6, 16) * 50, v = Math.floor((c - b) / a), left = c - b - a * v; need(v >= 4 && v <= 40 && (exact ? c % 10 === 0 && c >= 200 && c <= 1000 : left > 0));
      const item = form === 'shop' ? r.pick([['แฟ้ม', 'แฟ้ม', 'ปากกา', 'ด้าม'], ['กล่องดินสอ', 'กล่อง', 'สมุด', 'เล่ม'], ['ค่าส่ง', '', 'ขนม', 'กล่อง']] as const) : (['', '', 'กล่อง', 'กล่อง'] as const), unit = item[3];
      return {
        pattern: 'math.inequality-story', value: v, show: inUnit(unit), stem: form === 'shop' ? `${A}มีเงิน ${n(c)} บาท ${item[1] === '' ? `จ่ายค่าส่ง ${n(b)} บาท` : `ซื้อ${item[0]} 1 ${item[1]}ราคา ${n(b)} บาท`} เงินที่เหลือซื้อ${item[2]}${unit}ละ ${n(a)} บาท ซื้อได้มากที่สุดกี่${unit}` : `ลิฟต์ขนของรับน้ำหนักได้ไม่เกิน ${n(c)} กิโลกรัม คนคุมหนัก ${n(b)} กิโลกรัม กล่องหนักกล่องละ ${n(a)} กิโลกรัม ขนได้มากที่สุดครั้งละกี่กล่อง`,
        slips: whole([v + 1, () => `${n(v + 1)} ${unit}ต้องใช้ ${n(a)} × ${n(v + 1)} + ${n(b)} = ${n(a * (v + 1) + b)} เกิน ${n(c)}`], [Math.floor(c / a), () => `เอา ${n(c)} หาร ${n(a)} เลย ลืมหัก ${n(b)}`], [v - 1, () => `${n(v - 1)} ${unit}ใช้แค่ ${n(a * (v - 1) + b)} ยังเพิ่มได้อีก 1 ${unit}`], [Math.floor((c + b) / a), () => `เอา ${n(b)} ไปบวก ต้องหักออก`], [Math.floor((c - 2 * b) / a), () => `หัก ${n(b)} ซ้ำสองครั้ง ${n(c)} หักครั้งเดียวเหลือ ${n(c - b)}`]),
        steps: [`ให้ x แทนจำนวน${item[2]} จะได้ ${n(a)}x + ${n(b)} ≤ ${n(c)}`, `${n(a)}x ≤ ${n(c - b)}`, `${n(c - b)} ÷ ${n(a)} ได้ ${n(v)} ${left === 0 ? 'พอดี' : `เศษ ${n(left)}`} จึงมากที่สุด ${n(v)} ${unit}`], trap: left === 0 ? 'หารลงตัวพอดี ไม่ต้องลดหรือเพิ่มอีก 1' : 'ห้ามเกิน จึงต้องปัดเศษทิ้ง ไม่ใช่ปัดขึ้น', check: range(0, 200).filter((q) => a * q + b <= c).length - 1 === v,
      };
    }
    if (form === 'save' || form === 'bus') {
      const bus = form === 'bus', a = bus ? r.pick([12, 14, 24, 40, 45, 50]) : r.int(3, 16) * 10, b = bus ? r.int(3, 15) : r.int(5, 30) * 10, v = r.int(4, 25), over = exact ? a : bus ? r.int(1, a - 1) : r.int(1, a / 10 - 1) * 10, c = a * (v - 1) + b + over; need(!bus || (c % 10 !== 0 && v <= 12));
      const unit = bus ? 'คัน' : 'วัน', t = bus ? { stem: `ผู้อบรม ${n(c)} คนต้องเดินทางไปพร้อมกัน ${n(b)} คนขับรถไปเอง ที่เหลือนั่งรถที่นั่งได้คันละ ${n(a)} คน ต้องใช้รถอย่างน้อยกี่คัน`, what: 'จำนวนรถ' } : r.pick([{ stem: `${A}อยากได้ของราคา ${n(c)} บาท มีเงินแล้ว ${n(b)} บาท เก็บเพิ่มวันละ ${n(a)} บาท ต้องเก็บอย่างน้อยกี่วันจึงจะพอซื้อ`, what: 'จำนวนวัน' }, { stem: `โรงงานต้องส่งของอย่างน้อย ${n(c)} ชิ้น ทำเสร็จแล้ว ${n(b)} ชิ้น ทำเพิ่มได้วันละ ${n(a)} ชิ้น ต้องทำอีกอย่างน้อยกี่วัน`, what: 'จำนวนวัน' }]);
      return {
        pattern: 'math.inequality-story', value: v, show: inUnit(unit), stem: t.stem,
        slips: whole([v - 1, () => `${n(v - 1)} ${unit}ได้ ${n(a)} × ${n(v - 1)} + ${n(b)} = ${n(a * (v - 1) + b)} ยังไม่ถึง ${n(c)}`], [Math.ceil(c / a), () => `เอา ${n(c)} หาร ${n(a)} เลย ลืมหัก ${n(b)} ${bus ? 'คนที่ขับรถไปเอง' : 'ที่มีแล้ว'}`], [v + 1, () => (exact ? `${n(c - b)} ÷ ${n(a)} = ${n(v)} ลงตัวพอดี ไม่มีเศษให้เพิ่มอีก 1` : `ปัดขึ้นเป็น ${n(v)} ${unit}แล้วยังเผื่ออีก 1 ทั้งที่ ${n(v)} ${unit}ก็พอแล้ว`)], [Math.ceil((c + b) / a), () => `เอา ${n(b)} ไปบวก ต้องหักออก`], [Math.ceil((c - 2 * b) / a), () => `หัก ${n(b)} ซ้ำสองครั้ง ${n(c)} หักครั้งเดียวเหลือ ${n(c - b)}`]),
        steps: [`ให้ x แทน${t.what} จะได้ ${n(a)}x + ${n(b)} ≥ ${n(c)}`, `${n(a)}x ≥ ${n(c - b)}`, exact ? `${n(c - b)} ÷ ${n(a)} = ${n(v)} พอดี จึงต้องใช้ ${n(v)} ${unit} ไม่ต้องเพิ่ม` : `${n(c - b)} ÷ ${n(a)} ได้ ${n(v - 1)} เศษ ${n(over)} ยังขาดอยู่ จึงต้องเป็น ${n(v)} ${unit}`], trap: exact ? 'หารลงตัวพอดี ไม่ต้องเพิ่มอีก 1' : 'ต้องให้พอ มีเศษจึงต้องเพิ่มอีก 1 ไม่ใช่ปัดทิ้ง', check: range(0, 200).find((q) => a * q + b >= c) === v,
      };
    }
    if (form === 'mean') {
      const k = r.int(3, 4), goal = r.int(60, 85), got = range(1, k).map(() => r.int(goal - 12, goal + 9)), v = goal * (k + 1) - add(got); need(v > goal - 15 && v <= 100 && v !== goal && new Set(got).size === k);
      const avg = add(got) / k;
      return {
        pattern: 'math.inequality-story', value: v, show: inUnit('คะแนน'), stem: `${A}สอบ ${n(k)} ครั้งได้ ${got.map(n).join(', ')} คะแนน ต้องการให้คะแนนเฉลี่ย ${n(k + 1)} ครั้งไม่ต่ำกว่า ${n(goal)} ครั้งสุดท้ายต้องได้อย่างน้อยกี่คะแนน`,
        slips: whole([goal, () => (add(got) + goal > goal * (k + 1) ? `คิดว่าต้องได้เท่าค่าเฉลี่ยที่ต้องการ แต่ ${n(goal * (k + 1) - add(got))} ก็พอแล้ว` : `ได้ ${n(goal)} พอดี ผลรวมจะเป็น ${n(add(got) + goal)} ยังไม่ถึง ${n(goal * (k + 1))}`)], [2 * goal - avg, () => `เฉลี่ยกับคะแนนเฉลี่ยเดิมเหมือนเป็นแค่ 2 ครั้ง`], [v + 1, () => `คิดว่าต้องรวมได้มากกว่า ${n(goal * (k + 1))} แต่ไม่ต่ำกว่า แปลว่าเท่ากันก็ได้`], ...subSlips(goal * (k + 1), add(got)).filter((z) => z.value <= 100).map((z): [number, () => string] => [z.value, () => z.why]), [Math.ceil(avg), () => `ใช้ค่าเฉลี่ยของ ${n(k)} ครั้งแรก ได้ประมาณ ${n(Math.ceil(avg))} แต่ต้องคิดจากผลรวมที่ยังขาด`], [Math.max(...got), () => `ใช้คะแนนครั้งที่ได้มากที่สุด ${n(Math.max(...got))} แต่ต้องคิดจากผลรวมที่ยังขาด`], [Math.min(...got), () => `ใช้คะแนนครั้งที่ได้น้อยที่สุด ${n(Math.min(...got))} แต่ต้องคิดจากผลรวมที่ยังขาด`]),
        steps: [`เฉลี่ย ${n(goal)} จาก ${n(k + 1)} ครั้ง ต้องรวมได้อย่างน้อย ${n(goal)} × ${n(k + 1)} = ${n(goal * (k + 1))}`, `ตอนนี้รวมได้ ${got.map(n).join(' + ')} = ${n(add(got))}`, `ครั้งสุดท้ายอย่างน้อย ${n(goal * (k + 1))} − ${n(add(got))} = ${n(v)} คะแนน`], trap: `คิดจากผลรวมของ ${n(k + 1)} ครั้ง ไม่ใช่จากคะแนนเฉลี่ยเดิม`, check: range(0, 100).find((q) => (add(got) + q) / (k + 1) >= goal) === v,
      };
    }
    const low = r.int(2, 12) * 5, high = low + r.int(1, 6) * 5, fee = r.int(5, 30) * 10, d = high - low, v = Math.floor(fee / d) + 1, even = fee % d === 0; need(v >= 4 && v <= 40);
    const t = r.pick([{ a: `ฟิตเนสแบบสมาชิกจ่ายค่าสมัคร ${n(fee)} บาท แล้วจ่ายครั้งละ ${n(low)} บาท แบบไม่สมัครจ่ายครั้งละ ${n(high)} บาท`, q: 'ต้องไปอย่างน้อยกี่ครั้ง แบบสมาชิกจึงถูกกว่า', unit: 'ครั้ง' }, { a: `ร้านแรกคิดค่าทำแบบ ${n(fee)} บาท แล้วคิดเสื้อตัวละ ${n(low + 100)} บาท ร้านที่สองไม่คิดค่าแบบ แต่คิดตัวละ ${n(high + 100)} บาท`, q: 'ต้องสั่งอย่างน้อยกี่ตัว ร้านแรกจึงถูกกว่า', unit: 'ตัว' }]), base = t.unit === 'ตัว' ? 100 : 0, [L, H] = [low + base, high + base]; need(base > 0 || (low >= 20 && fee >= 100));
    return {
      pattern: 'math.inequality-story', value: v, show: inUnit(t.unit), stem: `${t.a} ${t.q}`,
      slips: whole([v - 1, () => (even ? `${n(v - 1)} ${t.unit}จ่ายเท่ากันพอดี ยังไม่ถูกกว่า` : `${n(v - 1)} ${t.unit}: ${n(fee + L * (v - 1))} กับ ${n(H * (v - 1))} ยังแพงกว่า`)], [Math.floor(fee / H) + 1, () => `เอา ${n(fee)} หาร ${n(H)} ลืมว่าแบบแรกก็ยังจ่าย${t.unit}ละ ${n(L)}`], [v + 1, () => `${n(v + 1)} ${t.unit}ก็ถูกกว่า แต่เริ่มถูกกว่าตั้งแต่ ${n(v)} ${t.unit}แล้ว`], [Math.floor(fee / L) + 1, () => `เอา ${n(fee)} หาร ${n(L)} ต้องหารด้วยส่วนที่ประหยัดต่อ${t.unit} คือ ${n(d)}`], [Math.floor((fee + L) / d) + 1, () => `เอาค่า${t.unit}แรก ${n(L)} บาทไปรวมกับ ${n(fee)} ทั้งที่ ${n(L)}x นับไว้แล้ว`]),
      steps: [`ให้ x แทนจำนวน${t.unit} จะได้ ${n(fee)} + ${n(L)}x < ${n(H)}x`, `ลบ ${n(L)}x ทั้งสองข้าง: ${n(fee)} < ${n(d)}x`, even ? `${n(fee)} ÷ ${n(d)} = ${n(v - 1)} พอดี x ต้องมากกว่า ${n(v - 1)} จึงเป็น ${n(v)} ${t.unit}` : `${n(fee)} ÷ ${n(d)} ได้ ${n(v - 1)} เศษ ${n(fee % d)} x ต้องมากกว่านั้น จึงเป็น ${n(v)} ${t.unit}`], trap: 'ถูกกว่า แปลว่าต้องน้อยกว่าจริง ๆ เท่ากันยังไม่นับ', check: range(1, 300).find((q) => fee + L * q < H * q) === v,
    };
  }
  const a = r.int(2, 9), b = r.int(1, 30), low = r.chance(0.35), near = r.int(2, 18), exact = r.chance(0.55), rest = exact ? 0 : r.int(1, a - 1), or = r.chance(0.4), ask = kind === 'least' ? 'น้อยที่สุด' : 'มากที่สุด', put = (v: number): number => (kind === 'turn' ? top - a * v : low ? a * v - b : a * v + b);
  const top = a * near + b + r.int(5, 40), side = (v: string): string => (kind === 'turn' ? `${n(top)} − ${n(a)}${v}` : `${n(a)}${v} ${low ? '−' : '+'} ${n(b)}`), sign = kind === 'most' ? (or ? '≤' : '<') : or ? '≥' : '>';
  // The edge: a × near, plus what does not divide evenly.
  const c = kind === 'turn' ? top - a * near - rest : put(near) + rest, ok = (v: number): boolean => (sign === '<' ? put(v) < c : sign === '≤' ? put(v) <= c : sign === '>' ? put(v) > c : put(v) >= c), v = kind === 'least' ? range(0, 60).find(ok) ?? NaN : Math.max(...range(0, 60).filter(ok)); need(c > 0 && v > 1 && v < 60);
  const line = `${side('x')} ${sign} ${n(c)}`, out = kind === 'least' ? -1 : 1, said = (z: number): string => `แทน x = ${n(z)} ได้ ${signed(put(z))} ซึ่ง${ok(z) ? 'ใช้ได้' : put(z) === c ? `เท่ากับ ${n(c)} พอดี แต่โจทย์ต้อง${sign === '<' ? 'น้อยกว่า' : 'มากกว่า'}` : 'ใช้ไม่ได้'}`, edge = (kind === 'turn' ? top - c : low ? c + b : c - b), flip = kind === 'turn' ? (or ? '≤' : '<') : sign;
  return {
    pattern: `math.inequality-${kind}`, value: v, show: n, stem: r.pick([`จำนวนเต็มที่${ask}ซึ่งทำให้ ${line} คือเท่าใด`, `ถ้า ${line} จำนวนเต็ม x ที่${ask}คือเท่าใด`, `x เป็นจำนวนเต็ม และ ${line} ค่า x ที่${ask}คือเท่าใด`]),
    slips: whole([v + out, () => said(v + out)], [v - out, () => `แทน x = ${n(v - out)} ก็ใช้ได้ แต่ ${n(v)} ก็ใช้ได้ และ${kind === 'least' ? 'น้อย' : 'มาก'}กว่า`], [kind === 'turn' ? Math.floor(c / a) : low ? Math.floor((c - b) / a) : Math.floor((c + b) / a), () => (kind === 'turn' ? `เอา ${n(c)} หาร ${n(a)} เลย ลืม ${n(top)}` : `ย้าย ${n(b)} ผิดเครื่องหมาย ต้อง${low ? 'บวก' : 'ลบ'}`)], [kind === 'turn' ? Math.floor((top + c) / a) : Math.floor(c / a), () => (kind === 'turn' ? `เอา ${n(top)} บวก ${n(c)} ต้องลบกัน` : `เอา ${n(c)} หาร ${n(a)} เลย ลืม ${n(b)}`)], [kind === 'turn' ? Math.floor(top / a) : NaN, () => `เอา ${n(top)} หาร ${n(a)} เลย ลืม ${n(c)}`], [Math.floor((kind === 'turn' ? top - 2 * c : low ? c + 2 * b : c - 2 * b) / a), () => (kind === 'turn' ? `ลบ ${n(c)} ซ้ำสองครั้ง ${n(top)} − ${n(c)} = ${n(edge)} ลบครั้งเดียวก็พอ` : `${low ? 'บวก' : 'ลบ'} ${n(b)} ซ้ำสองครั้ง ${n(c)} ${low ? '+' : '−'} ${n(b)} = ${n(edge)} ทำครั้งเดียวก็พอ`)], [edge, () => `${n(a)}x ${flip} ${n(edge)} ยังไม่ได้หารด้วย ${n(a)}`]),
    steps: kind === 'turn' ? [`ลบ ${n(top)} ทั้งสองข้าง: −${n(a)}x ${sign} ${signed(c - top)}`, `หารด้วย −${n(a)} เครื่องหมายกลับข้าง: x ${flip} ${edge % a === 0 ? n(edge / a) : `${n(edge)}/${n(a)}`}`, `${n(v)} คือจำนวนเต็มที่มากที่สุดที่ใช้ได้ ตรวจ: ${n(top)} − ${n(a * v)} = ${n(put(v))}`] : [`${low ? 'บวก' : 'ลบ'} ${n(b)} ทั้งสองข้าง: ${n(a)}x ${sign} ${n(edge)}`, `หารด้วย ${n(a)}: x ${sign} ${edge % a === 0 ? n(edge / a) : `${n(edge)}/${n(a)}`}`, `จำนวนเต็มที่${ask}คือ ${n(v)} ตรวจ: ${side('').replace(`${n(a)} `, `${n(a)} × ${n(v)} `)} = ${n(put(v))}`],
    trap: kind === 'turn' ? `หารด้วยจำนวนลบ เครื่องหมายต้องกลับข้าง` : or ? `เครื่องหมาย ${sign} รวมตอนที่เท่ากันด้วย` : `เครื่องหมาย ${sign} ไม่รวมตอนที่เท่ากัน`, check: ok(v) && !ok(v + out) && (kind === 'least' ? v === (or ? Math.ceil(edge / a) : Math.floor(edge / a) + 1) : v === (or ? Math.floor(edge / a) : Math.ceil(edge / a) - 1)),
  };
}, ['inequality-least', 'inequality-most', 'inequality-turn', 'inequality-story']);

/** Statements to judge, and least or greatest whole numbers, in one template. */
const inequality: Template = {
  ...bounds, patterns: ['math.inequality-true', 'math.inequality-false', 'math.inequality-true-signs', 'math.inequality-false-signs', ...(bounds.patterns ?? [])],
  draw(r, level) {
    if (r.chance(0.45)) return bounds.draw(r, level);
    const pattern = r.pick(['true', 'false', 'true-signs', 'false-signs'] as const);
    for (let i = 0; i < 200; i++) { const d = statements(r, level, pattern); if (d !== null) return d; }
    return null;
  },
};

export const mathEquationMoreTemplates: Template[] = [oneStep, unknown, substitute, sumGap, consecutiveAsk, agesGap, inequality].map(oneStyle);
