import type { Draft, Level, Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { count, fittingRules, lopsided, SIGNS, type Binary, type Example } from './operator-more.ts';
import { get } from './problem.ts';
import { heavy, routine, startLine, type Goal } from './operator-routine.ts';
import { add, from, idle, insist, less, over, pickAt, root, undoSlips, type Op } from './operator-undo.ts';
import { pickSlips, say, type Slip } from './series-more.ts';

/** Everything a solver may try, written as it is printed. */
export const FORMULAS = {
  'a + b': (a, b) => a + b, '(a + b) × 2': (a, b) => 2 * (a + b), '(a + b) × 3': (a, b) => 3 * (a + b),
  'a × 2 + b': (a, b) => 2 * a + b, 'a + b × 2': (a, b) => a + 2 * b, 'a + b × 3': (a, b) => a + 3 * b, 'a × 2 + b × 3': (a, b) => 2 * a + 3 * b, 'a × 3 + b × 2': (a, b) => 3 * a + 2 * b, 'a × 2 + b × 4': (a, b) => 2 * a + 4 * b,
  'a × 2': (a) => 2 * a, 'a × 3': (a) => 3 * a, 'a × 3 + b': (a, b) => 3 * a + b, 'a × 3 − b': (a, b) => 3 * a - b, 'b × 3 − a': (a, b) => 3 * b - a, 'a × 2 − b': (a, b) => 2 * a - b, 'a × 4 − b': (a, b) => 4 * a - b, 'a × 3 − b × 2': (a, b) => 3 * a - 2 * b,
  '(a − b) × 2': (a, b) => 2 * (a - b), '(a − b) × 3': (a, b) => 3 * (a - b), '(a − b) × a': (a, b) => (a - b) * a, '(a − b) × b': (a, b) => (a - b) * b, '(a − b)²': (a, b) => (a - b) ** 2,
  'a × b': (a, b) => a * b, 'a × b + a': (a, b) => a * b + a, 'a × b + b': (a, b) => a * b + b, 'a × b − a': (a, b) => a * b - a, 'a × b − b': (a, b) => a * b - b,
  'a × b + a × 2': (a, b) => a * b + 2 * a, 'a × b + b × 2': (a, b) => a * b + 2 * b, 'a × b − a × 2': (a, b) => a * b - 2 * a, 'a × b − b × 2': (a, b) => a * b - 2 * b,
  'a × b + (a + b)': (a, b) => a * b + a + b, 'a × b − (a + b)': (a, b) => a * b - a - b, 'a × b − a + b': (a, b) => a * b - a + b, 'a × b + (a + b) × 2': (a, b) => a * b + 2 * (a + b), 'a × b − (a + b) × 2': (a, b) => a * b - 2 * (a + b),
  'a × b × 2': (a, b) => 2 * a * b, 'a × b × 3': (a, b) => 3 * a * b, 'a × b × 2 + a': (a, b) => 2 * a * b + a, 'a × b × 2 + b': (a, b) => 2 * a * b + b, 'a × b × 2 − b': (a, b) => 2 * a * b - b, 'a × b × 2 + b × 2': (a, b) => 2 * a * b + 2 * b, 'a × b × 2 + (a + b)': (a, b) => 2 * a * b + a + b,
  '(a − b) × 2 + a × b': (a, b) => 2 * (a - b) + a * b, '(a − b) + a × b': (a, b) => a - b + a * b, '(a − b) × 3 + a × b': (a, b) => 3 * (a - b) + a * b, '(a + b) × 2 + a × b': (a, b) => 2 * (a + b) + a * b, 'a × 2 − b + a × b': (a, b) => 2 * a - b + a * b, 'a × b − (a − b) × 2': (a, b) => a * b - 2 * (a - b),
  'a²': (a) => a * a, 'a² × 2': (a) => 2 * a * a, 'a² + a': (a) => a * a + a, 'a² + b': (a, b) => a * a + b, 'a² − b': (a, b) => a * a - b, 'b² + a': (a, b) => b * b + a, 'a² + b × 2': (a, b) => a * a + 2 * b, 'a² − b × 2': (a, b) => a * a - 2 * b,
  'a² + b²': (a, b) => a * a + b * b, 'a² − b²': (a, b) => a * a - b * b, 'a² + b² + a × b': (a, b) => a * a + b * b + a * b, 'a² + b² + a': (a, b) => a * a + b * b + a,
  'a² + 1': (a) => a * a + 1, 'a² − b + 1': (a, b) => a * a - b + 1, 'a² − b − 1': (a, b) => a * a - b - 1, 'a² + b + 1': (a, b) => a * a + b + 1, 'a² − a + 1': (a) => a * a - a + 1, 'a² − b × 2 + 1': (a, b) => a * a - 2 * b + 1,
  '(a + b) × a': (a, b) => (a + b) * a, '(a + b) × b': (a, b) => (a + b) * b, '(a + b) × (a + 1)': (a, b) => (a + b) * (a + 1), '(a + b)²': (a, b) => (a + b) ** 2, '(a + b) × (a + b + 1)': (a, b) => (a + b) * (a + b + 1), '(a + b) × (a + b − 1)': (a, b) => (a + b) * (a + b - 1), '(a + b)² + a': (a, b) => (a + b) ** 2 + a, '(a + b)² + b': (a, b) => (a + b) ** 2 + b,
} satisfies Record<string, Binary>;
export type Formula = keyof typeof FORMULAS;
const ALL = Object.keys(FORMULAS) as Formula[];
const run = (f: Formula, a: number, b: number): number => FORMULAS[f](a, b);
/** The formula with other names or numbers in the place of its two letters. */
const fill = (f: string, a: string | number, b: string | number): string => f.replace(/[ab]/g, (m) => { const v = m === 'a' ? a : b; return typeof v === 'number' ? say(v) : v; });
const inWords = (f: Formula): string => fill(f.replaceAll('²', ' ยกกำลังสอง'), 'ตัวหน้า', 'ตัวหลัง').replace(/(ตัวหน้า|ตัวหลัง) ยก/g, '$1ยก');

type Undo = (known: number, result: number, key: number) => string[];
interface Rule {
  id: string; level: Level; is: Formula;
  /** The first number is always the larger one. */
  larger?: boolean;
  /** What to set beside the result, and what is then left over. */
  base?: Formula;
  /** Where the lessons' order of looking meets this rule. */
  goal: Goal;
  /** Other rules that learners take it for, with the mistake that leads there. */
  slips: readonly (readonly [Formula, string])[];
  undoFirst: Undo; undoSecond: Undo;
  /** The same way back as steps that can go wrong, from the number that is known. */
  backFirst: (b: number) => Op[]; backSecond: (a: number) => Op[];
}

const timesIs = (k: number, r: number, key: number): string => `☐ × ${say(k)} = ${say(r)} จึงได้ ☐ = ${say(r)} ÷ ${say(k)} = ${say(key)}`;
const squareIs = (r: number, key: number): string => `☐ × ☐ = ${say(r)} เพราะ ${say(key)} × ${say(key)} = ${say(r)} จึงได้ ☐ = ${say(key)}`;

export const RULES: readonly Rule[] = [
  { id: 'product-plus-first', level: 1, is: 'a × b + a', base: 'a × b', goal: { lesson: 'near', way: 1, found: '+a' },
    slips: [['a × b', 'คูณแล้วหยุด ลืมบวกตัวหน้า'], ['a × b + b', 'บวกตัวหลังแทนตัวหน้า'], ['a × b + (a + b)', 'บวกทั้งสองตัว'], ['a × b − a', 'ลบตัวหน้าแทนที่จะบวก'], ['a × b + a × 2', 'บวกตัวหน้าสองครั้ง'], ['a² + b', 'เอาตัวหน้าคูณตัวเอง แล้วบวกตัวหลัง'], ['a × b − b', 'ลบตัวหลัง'], ['a × b + b × 2', 'บวกตัวหลังสองครั้ง']],
    undoFirst: (b, r, key) => [`☐ × ${say(b)} + ☐ คือมี ☐ อยู่ ${say(b + 1)} ตัว`, timesIs(b + 1, r, key)], undoSecond: (a, r, key) => [`ลบตัวหน้าออกก่อน ${say(r)} − ${say(a)} = ${say(r - a)}`, timesIs(a, r - a, key)],
    backFirst: (b) => [over(b + 1, [b, `หาร ${say(b)} ลืมนับตัวหน้าที่บวกเพิ่มอีก 1 ตัว`], [b - 1, `หาร ${say(b - 1)} คิดว่าลบตัวหน้าออก 1 ตัว`])], backSecond: (a) => [less(a), over(a)] },
  { id: 'product-minus-second', level: 1, is: 'a × b − b', base: 'a × b', goal: { lesson: 'near', way: 1, found: '-b' },
    slips: [['a × b', 'คูณแล้วหยุด ลืมลบตัวหลัง'], ['a × b − a', 'ลบตัวหน้าแทนตัวหลัง'], ['a × b + b', 'บวกตัวหลังแทนที่จะลบ'], ['a × b − (a + b)', 'ลบทั้งสองตัว'], ['a × b − b × 2', 'ลบตัวหลังสองครั้ง'], ['a × 3 − b', 'คูณตัวหน้าด้วย 3 ทุกครั้ง'], ['a × b + a', 'บวกตัวหน้า'], ['a × b − a × 2', 'ลบตัวหน้าสองครั้ง']],
    undoFirst: (b, r, key) => [`บวกตัวหลังกลับก่อน ${say(r)} + ${say(b)} = ${say(r + b)}`, timesIs(b, r + b, key)], undoSecond: (a, r, key) => [`${say(a)} × ☐ ลบ ☐ เหลือ ☐ อยู่ ${say(a - 1)} ตัว`, timesIs(a - 1, r, key)],
    backFirst: (b) => [add(b), over(b)], backSecond: (a) => [over(a - 1, [a, `หาร ${say(a)} ลืมว่าลบตัวหลังออก 1 ตัว`], [a + 1, `หาร ${say(a + 1)} คิดว่าบวกตัวหลังเพิ่ม 1 ตัว`])] },
  { id: 'double-sum', level: 1, is: '(a + b) × 2', base: 'a + b', goal: { lesson: 'sum', way: 3, found: '2' },
    slips: [['a × 2 + b', 'คูณ 2 แค่ตัวหน้า'], ['a × 2 + b × 3', 'คูณตัวหลังด้วย 3'], ['a + b × 2', 'คูณ 2 แค่ตัวหลัง'], ['a × b', 'เอาสองตัวมาคูณกัน'], ['(a + b) × 3', 'คูณ 3 แทนคูณ 2'], ['a × 3 + b × 2', 'คูณตัวหน้าด้วย 3'], ['a + b', 'บวกแล้วหยุด ลืมคูณ 2'], ['a × 3 − b', 'คูณตัวหน้าด้วย 3 แล้วลบตัวหลัง']],
    undoFirst: (b, r, key) => [`ผลบวกคือ ${say(r)} ÷ 2 = ${say(r / 2)}`, `☐ = ${say(r / 2)} − ${say(b)} = ${say(key)}`], undoSecond: (a, r, key) => [`ผลบวกคือ ${say(r)} ÷ 2 = ${say(r / 2)}`, `☐ = ${say(r / 2)} − ${say(a)} = ${say(key)}`],
    backFirst: (b) => [over(2), less(b)], backSecond: (a) => [over(2), less(a)] },
  { id: 'product-plus-sum', level: 2, is: 'a × b + (a + b)', base: 'a × b', goal: { lesson: 'near', way: 1, found: '+sum' },
    slips: [['a × b + a', 'บวกแค่ตัวหน้า'], ['(a + b) × a', 'เอาผลบวกไปคูณตัวหน้า'], ['a × b + b', 'บวกแค่ตัวหลัง'], ['a × b + (a + b) × 2', 'บวกผลบวกสองครั้ง'], ['a × b', 'คูณแล้วหยุด ลืมบวกผลบวก'], ['a × b × 2', 'คูณ 2 แทนการบวกผลบวก'], ['a × b − (a + b)', 'ลบผลบวกแทนที่จะบวก'], ['a² + b', 'เอาตัวหน้าคูณตัวเอง แล้วบวกตัวหลัง']],
    undoFirst: (b, r, key) => [`ลบตัวหลังออกก่อน ${say(r)} − ${say(b)} = ${say(r - b)}`, `☐ × ${say(b)} + ☐ คือมี ☐ อยู่ ${say(b + 1)} ตัว`, timesIs(b + 1, r - b, key)], undoSecond: (a, r, key) => [`ลบตัวหน้าออกก่อน ${say(r)} − ${say(a)} = ${say(r - a)}`, `${say(a)} × ☐ + ☐ คือมี ☐ อยู่ ${say(a + 1)} ตัว`, timesIs(a + 1, r - a, key)],
    backFirst: (b) => [less(b), over(b + 1, [b, `หาร ${say(b)} ลืมนับตัวหน้าที่บวกเพิ่มอีก 1 ตัว`])], backSecond: (a) => [less(a), over(a + 1, [a, `หาร ${say(a)} ลืมนับตัวหลังที่บวกเพิ่มอีก 1 ตัว`])] },
  { id: 'square-plus-second', level: 2, is: 'a² + b', base: 'a²', goal: { lesson: 'far', way: 2, found: '+b' },
    slips: [['a² − b', 'ลบตัวหลังแทนที่จะบวก'], ['a² + b²', 'ยกกำลังสองทั้งสองตัว'], ['a²', 'ยกกำลังสองแล้วหยุด ลืมบวกตัวหลัง'], ['a² + b × 2', 'บวกตัวหลังสองครั้ง'], ['a × b + a', 'เอาตัวหน้าคูณตัวหลัง แทนการคูณตัวเอง'], ['a² + a', 'บวกตัวหน้าแทนตัวหลัง'], ['b² + a', 'ยกกำลังสองตัวหลังแทนตัวหน้า'], ['(a + b) × a', 'เอาผลบวกไปคูณตัวหน้า'], ['a × 2 + b', 'คูณ 2 แทนการคูณตัวเอง']],
    undoFirst: (b, r, key) => [`ลบตัวหลังออกก่อน ${say(r)} − ${say(b)} = ${say(r - b)}`, squareIs(r - b, key)], undoSecond: (a, r, key) => [`ตัวหน้ายกกำลังสอง ${say(a)} × ${say(a)} = ${say(a * a)}`, `☐ = ${say(r)} − ${say(a * a)} = ${say(key)}`],
    backFirst: (b) => [less(b), root], backSecond: (a) => [less(a * a, [a, `ลืมยกกำลังสอง ${say(a)}`], [2 * a, `เอา ${say(a)} คูณ 2 แทนการคูณตัวเอง`])] },
  { id: 'weighted-sum', level: 2, is: 'a × 2 + b × 3', base: 'a × 2', goal: { lesson: 'sum', way: 5, found: '2,3' },
    slips: [['a × 3 + b × 2', 'สลับตัวคูณ 2 กับ 3'], ['(a + b) × 2', 'คูณ 2 ทั้งสองตัว'], ['(a + b) × 3', 'คูณ 3 ทั้งสองตัว'], ['a + b × 3', 'ลืมคูณ 2 ที่ตัวหน้า'], ['a × 2 + b × 4', 'คูณตัวหลังด้วย 4 แทน 3'], ['a × 2 + b', 'ลืมคูณ 3 ที่ตัวหลัง'], ['a × b + a', 'เอาสองตัวมาคูณกัน แล้วบวกตัวหน้า'], ['a × b + (a + b)', 'เอาสองตัวมาคูณกัน แล้วบวกผลบวก']],
    undoFirst: (b, r, key) => [`ตัวหลังให้ ${say(b)} × 3 = ${say(3 * b)} เหลือ ${say(r)} − ${say(3 * b)} = ${say(r - 3 * b)}`, timesIs(2, r - 3 * b, key)], undoSecond: (a, r, key) => [`ตัวหน้าให้ ${say(a)} × 2 = ${say(2 * a)} เหลือ ${say(r)} − ${say(2 * a)} = ${say(r - 2 * a)}`, timesIs(3, r - 2 * a, key)],
    backFirst: (b) => [less(3 * b, [b, `ลืมคูณ 3 ที่ตัวหลัง`], [2 * b, `คูณตัวหลังด้วย 2 แทน 3`]), over(2, [3, `หาร 3 แทน 2`])], backSecond: (a) => [less(2 * a, [a, `ลืมคูณ 2 ที่ตัวหน้า`], [3 * a, `คูณตัวหน้าด้วย 3 แทน 2`]), over(3, [2, `หาร 2 แทน 3`])] },
  { id: 'triple-minus', level: 2, is: 'a × 3 − b', base: 'a × 3', goal: { lesson: 'sum', way: 5, found: '3,-1' },
    slips: [['a × 3 + b', 'บวกตัวหลังแทนที่จะลบ'], ['(a − b) × 3', 'ลบก่อนแล้วค่อยคูณ 3'], ['a × 2 − b', 'คูณ 2 แทนคูณ 3'], ['a × 3', 'คูณ 3 แล้วหยุด ลืมลบตัวหลัง'], ['a × 3 − b × 2', 'ลบตัวหลังสองครั้ง'], ['a × 4 − b', 'คูณ 4 แทนคูณ 3'], ['b × 3 − a', 'สลับตัวหน้ากับตัวหลัง'], ['a × b − b', 'เอาสองตัวมาคูณกัน แล้วลบตัวหลัง']],
    undoFirst: (b, r, key) => [`บวกตัวหลังกลับก่อน ${say(r)} + ${say(b)} = ${say(r + b)}`, timesIs(3, r + b, key)], undoSecond: (a, r, key) => [`ตัวหน้าคูณ 3 ได้ ${say(a)} × 3 = ${say(3 * a)}`, `☐ = ${say(3 * a)} − ${say(r)} = ${say(key)}`],
    backFirst: (b) => [add(b), over(3)], backSecond: (a) => [from(3 * a, [2 * a, `คูณตัวหน้าด้วย 2 แทน 3`], [a + 3, `เอา ${say(a)} บวก 3 แทนที่จะคูณ`], [4 * a, `คูณตัวหน้าด้วย 4 แทน 3`])] },
  { id: 'sum-of-squares', level: 3, is: 'a² + b²', base: 'a²', goal: { lesson: 'far', way: 2, found: '+b²' },
    slips: [['(a + b)²', 'บวกก่อนแล้วค่อยยกกำลังสอง'], ['a² + b', 'ยกกำลังสองแค่ตัวหน้า'], ['a × b × 2', 'เอาสองตัวมาคูณกัน แล้วคูณ 2'], ['a² × 2', 'ยกกำลังสองตัวหน้า แล้วคูณ 2'], ['a² + b² + a', 'บวกตัวหน้าเข้าไปอีก'], ['a² − b²', 'ลบกำลังสองของตัวหลังแทนที่จะบวก'], ['(a + b) × a', 'เอาผลบวกไปคูณตัวหน้า'], ['a² + b² + a × b', 'บวกผลคูณเข้าไปอีก'], ['b² + a', 'ยกกำลังสองแค่ตัวหลัง']],
    undoFirst: (b, r, key) => [`ตัวหลังให้ ${say(b)} × ${say(b)} = ${say(b * b)} เหลือ ${say(r)} − ${say(b * b)} = ${say(r - b * b)}`, squareIs(r - b * b, key)], undoSecond: (a, r, key) => [`ตัวหน้าให้ ${say(a)} × ${say(a)} = ${say(a * a)} เหลือ ${say(r)} − ${say(a * a)} = ${say(r - a * a)}`, squareIs(r - a * a, key)],
    backFirst: (b) => [less(b * b, [b, `ลืมยกกำลังสอง ${say(b)}`], [2 * b, `เอา ${say(b)} คูณ 2 แทนการคูณตัวเอง`]), root], backSecond: (a) => [less(a * a, [a, `ลืมยกกำลังสอง ${say(a)}`], [2 * a, `เอา ${say(a)} คูณ 2 แทนการคูณตัวเอง`]), root] },
  { id: 'difference-of-squares', level: 3, larger: true, is: 'a² − b²', base: 'a²', goal: { lesson: 'far', way: 2, found: '-b²' },
    slips: [['(a − b)²', 'ลบก่อนแล้วค่อยยกกำลังสอง'], ['a² − b', 'ยกกำลังสองแค่ตัวหน้า'], ['(a − b) × a', 'เอาผลต่างไปคูณตัวหน้า'], ['a² + b²', 'บวกกำลังสองของตัวหลังแทนที่จะลบ'], ['a² − b × 2', 'คูณ 2 ที่ตัวหลังแทนการคูณตัวเอง'], ['(a − b) × b', 'เอาผลต่างไปคูณตัวหลัง'], ['a × b', 'เอาสองตัวมาคูณกัน'], ['a²', 'ยกกำลังสองตัวหน้าแล้วหยุด']],
    undoFirst: (b, r, key) => [`บวกกำลังสองของตัวหลังกลับ ${say(r)} + ${say(b * b)} = ${say(r + b * b)}`, squareIs(r + b * b, key)], undoSecond: (a, r, key) => [`ตัวหน้าให้ ${say(a)} × ${say(a)} = ${say(a * a)} ต้องลบไป ${say(a * a)} − ${say(r)} = ${say(a * a - r)}`, squareIs(a * a - r, key)],
    backFirst: (b) => [add(b * b, [b, `ลืมยกกำลังสอง ${say(b)}`], [2 * b, `เอา ${say(b)} คูณ 2 แทนการคูณตัวเอง`]), root], backSecond: (a) => [from(a * a, [2 * a, `เอา ${say(a)} คูณ 2 แทนการคูณตัวเอง`]), root] },
  { id: 'double-product-plus', level: 3, is: 'a × b × 2 + b', base: 'a × b × 2', goal: { lesson: 'far', way: 4, found: '+b' },
    slips: [['a × b × 2 + a', 'บวกตัวหน้าแทนตัวหลัง'], ['a × b × 2', 'ลืมบวกตัวหลัง'], ['a × b × 2 + (a + b)', 'บวกทั้งสองตัว'], ['a × b + b', 'ลืมคูณ 2'], ['a × b × 2 − b', 'ลบตัวหลังแทนที่จะบวก'], ['a × b × 3', 'คูณ 3 แทนคูณ 2 แล้วบวก'], ['a × b × 2 + b × 2', 'บวกตัวหลังสองครั้ง']],
    undoFirst: (b, r, key) => [`ลบตัวหลังออกก่อน ${say(r)} − ${say(b)} = ${say(r - b)}`, `☐ × ${say(b)} × 2 คือ ☐ × ${say(2 * b)}`, timesIs(2 * b, r - b, key)], undoSecond: (a, r, key) => [`${say(a)} × ☐ × 2 + ☐ คือมี ☐ อยู่ ${say(2 * a)} + 1 = ${say(2 * a + 1)} ตัว`, timesIs(2 * a + 1, r, key)],
    backFirst: (b) => [less(b), over(2 * b, [b, `หาร ${say(b)} ลืมว่าคูณ 2 ไว้ด้วย`], [2 * b + 1, `หาร ${say(2 * b + 1)} นับตัวหลังเกินมาอีก 1`])], backSecond: (a) => [over(2 * a + 1, [2 * a, `หาร ${say(2 * a)} ลืมนับตัวหลังที่บวกเพิ่มอีก 1 ตัว`], [a + 1, `หาร ${say(a + 1)} ลืมว่าคูณ 2 ไว้ด้วย`], [a, `หาร ${say(a)} ลืมทั้งที่คูณ 2 และที่บวกเพิ่ม`])] },
  { id: 'product-minus-sum', level: 3, is: 'a × b − (a + b)', base: 'a × b', goal: { lesson: 'near', way: 1, found: '-sum' },
    slips: [['a × b − a', 'ลบแค่ตัวหน้า'], ['a × b − (a + b) × 2', 'ลบผลบวกสองครั้ง'], ['a × b − b', 'ลบแค่ตัวหลัง'], ['a × b − a × 2', 'ลบตัวหน้าสองครั้ง'], ['a × b − b × 2', 'ลบตัวหลังสองครั้ง'], ['a + b', 'บวกกันเฉย ๆ'], ['a × b − a + b', 'ถอดวงเล็บแล้วลืมเปลี่ยนเครื่องหมายของตัวหลัง'], ['a × b + (a + b)', 'บวกผลบวกแทนที่จะลบ'], ['a × b', 'คูณแล้วหยุด ลืมลบผลบวก']],
    undoFirst: (b, r, key) => [`บวกตัวหลังกลับก่อน ${say(r)} + ${say(b)} = ${say(r + b)}`, `☐ × ${say(b)} ลบ ☐ เหลือ ☐ อยู่ ${say(b - 1)} ตัว`, timesIs(b - 1, r + b, key)], undoSecond: (a, r, key) => [`บวกตัวหน้ากลับก่อน ${say(r)} + ${say(a)} = ${say(r + a)}`, `${say(a)} × ☐ ลบ ☐ เหลือ ☐ อยู่ ${say(a - 1)} ตัว`, timesIs(a - 1, r + a, key)],
    backFirst: (b) => [add(b), over(b - 1, [b, `หาร ${say(b)} ลืมว่าลบตัวหน้าออก 1 ตัว`])], backSecond: (a) => [add(a), over(a - 1, [a, `หาร ${say(a)} ลืมว่าลบตัวหลังออก 1 ตัว`])] },
  { id: 'square-minus-product', level: 4, is: 'a² − b + 1', base: 'a²', goal: { lesson: 'far', way: 2, found: '-b+1' },
    slips: [['a² − b', 'ลบตัวหลังแล้วหยุด ลืมบวก 1'], ['a² + b + 1', 'บวกตัวหลังแทนที่จะลบ'], ['a² − b − 1', 'ลบ 1 แทนที่จะบวก 1'], ['a² − b × 2 + 1', 'ลบตัวหลังสองครั้ง'], ['a² + 1', 'ลืมลบตัวหลัง'], ['a² − a + 1', 'ลบตัวหน้าแทนตัวหลัง'], ['a² + b', 'บวกตัวหลังแล้วหยุด']],
    undoFirst: (b, r, key) => [`ลบ 1 ออก แล้วบวกตัวหลังกลับ ${say(r)} − 1 + ${say(b)} = ${say(r - 1 + b)}`, squareIs(r - 1 + b, key)], undoSecond: (a, r, key) => [`ตัวหน้าให้ ${say(a)} × ${say(a)} + 1 = ${say(a * a + 1)}`, `☐ = ${say(a * a + 1)} − ${say(r)} = ${say(key)}`],
    backFirst: (b) => [less(1), add(b), root], backSecond: (a) => [from(a * a + 1, [a * a, `ลืมบวก 1`], [a * a - 1, `ลบ 1 แทนที่จะบวก 1`], [2 * a + 1, `เอา ${say(a)} คูณ 2 แทนการคูณตัวเอง`])] },
  { id: 'sum-times-first', level: 4, is: '(a + b) × a', goal: { lesson: 'far', way: 3, found: 'a' },
    slips: [['a² + b', 'คูณแค่ตัวหน้า ไม่ได้คูณตัวหลัง'], ['(a + b) × b', 'คูณด้วยตัวหลังแทนตัวหน้า'], ['(a + b)²', 'เอาผลบวกคูณตัวเอง'], ['a² + b²', 'ยกกำลังสองทีละตัว'], ['a × b + a', 'เอาสองตัวมาคูณกัน แล้วบวกตัวหน้า'], ['(a + b) × (a + 1)', 'คูณเกินไปหนึ่งรอบ'], ['a² × 2', 'ยกกำลังสองตัวหน้า แล้วคูณ 2'], ['a × b + (a + b)', 'เอาผลคูณไปบวกผลบวก']],
    undoFirst: (b, r, key) => [`☐ คูณกับ ☐ + ${say(b)} ได้ ${say(r)}`, `หาเลขสองตัวที่คูณกันได้ ${say(r)} และต่างกัน ${say(b)} คือ ${say(key)} กับ ${say(key + b)}`, `ตัวที่น้อยกว่าคือ ☐ จึงได้ ☐ = ${say(key)}`],
    undoSecond: (a, r, key) => [`ผลบวกคือ ${say(r)} ÷ ${say(a)} = ${say(r / a)}`, `☐ = ${say(r / a)} − ${say(a)} = ${say(key)}`],
    backFirst: () => [], backSecond: (a) => [over(a), less(a)] },
  { id: 'difference-times-sum', level: 4, larger: true, is: '(a − b) × 2 + a × b', base: 'a × b', goal: { lesson: 'far', way: 1, found: '+gap' },
    slips: [['(a − b) + a × b', 'ลืมคูณ 2 ที่ผลต่าง'], ['(a + b) × 2 + a × b', 'ใช้ผลบวกแทนผลต่าง'], ['a × b − (a − b) × 2', 'ลบสองเท่าของผลต่างแทนที่จะบวก'], ['(a − b) × 3 + a × b', 'คูณผลต่างด้วย 3 แทน 2'], ['a × b', 'คูณแล้วหยุด ลืมบวกส่วนที่เกิน'], ['a × 2 − b + a × b', 'คูณ 2 แค่ตัวหน้า ไม่ได้คูณทั้งวงเล็บ'], ['a × b + a', 'บวกตัวหน้าแทนสองเท่าของผลต่าง'], ['a × b + b', 'บวกตัวหลังแทนสองเท่าของผลต่าง']],
    undoFirst: (b, r, key) => [`กระจายวงเล็บได้ ☐ × 2 − ${say(2 * b)} + ☐ × ${say(b)} มี ☐ อยู่ ${say(b + 2)} ตัว`, `บวก ${say(2 * b)} กลับ ${say(r)} + ${say(2 * b)} = ${say(r + 2 * b)}`, timesIs(b + 2, r + 2 * b, key)], undoSecond: (a, r, key) => [`กระจายวงเล็บได้ ${say(2 * a)} − ☐ × 2 + ${say(a)} × ☐ มี ☐ อยู่ ${say(a - 2)} ตัว`, `ลบ ${say(2 * a)} ออก ${say(r)} − ${say(2 * a)} = ${say(r - 2 * a)}`, timesIs(a - 2, r - 2 * a, key)],
    backFirst: (b) => [add(2 * b, [b, `กระจายวงเล็บแล้วลืมคูณ 2 ที่ตัวหลัง`]), over(b + 2, [b, `หาร ${say(b)} ลืมนับตัวหน้าอีก 2 ตัวจากวงเล็บ`], [b + 1, `หาร ${say(b + 1)} นับตัวหน้าจากวงเล็บแค่ 1 ตัว`])], backSecond: (a) => [less(2 * a, [a, `กระจายวงเล็บแล้วลืมคูณ 2 ที่ตัวหน้า`]), over(a - 2, [a, `หาร ${say(a)} ลืมว่าลบตัวหลังออก 2 ตัว`], [a + 2, `หาร ${say(a + 2)} บวกตัวหลัง 2 ตัวแทนที่จะลบ`], [a - 1, `หาร ${say(a - 1)} ลบตัวหลังออกแค่ 1 ตัว`])] },
  { id: 'square-of-sum', level: 4, is: '(a + b)²', goal: { lesson: 'far', way: 3, found: 'sum' },
    slips: [['a² + b²', 'ยกกำลังสองทีละตัวแล้วค่อยบวก'], ['(a + b) × (a + b + 1)', 'คูณเกินไปหนึ่งรอบ'], ['(a + b) × a', 'คูณผลบวกด้วยตัวหน้าแทนตัวมันเอง'], ['a² + b² + a × b', 'กระจายกำลังสองแล้วลืมคูณ 2 ที่ผลคูณ'], ['(a + b)² + a', 'ได้กำลังสองแล้วยังบวกตัวหน้าอีก'], ['(a + b) × (a + b − 1)', 'คูณขาดไปหนึ่งรอบ'], ['(a + b)² + b', 'ได้กำลังสองแล้วยังบวกตัวหลังอีก'], ['(a + b) × 2', 'คูณ 2 แทนการคูณตัวเอง']],
    undoFirst: (b, r, key) => [`หาเลขที่คูณตัวเองได้ ${say(r)} คือ ${say(key + b)}`, `☐ = ${say(key + b)} − ${say(b)} = ${say(key)}`], undoSecond: (a, r, key) => [`หาเลขที่คูณตัวเองได้ ${say(r)} คือ ${say(key + a)}`, `☐ = ${say(key + a)} − ${say(a)} = ${say(key)}`],
    backFirst: (b) => [root, less(b)], backSecond: (a) => [root, less(a)] },
];

type Pair = readonly [number, number];
/** The rules that fit, read as "first and second" and also as "larger and smaller". With `wide`, the less likely ones too: they may not lead to a printed wrong choice. */
function rivals(examples: readonly Example[], wide = false): Binary[] {
  const tidy = (a: number, b: number): Pair => [Math.max(a, b), Math.min(a, b)];
  return [...fittingRules(examples, wide), ...fittingRules(examples.map(([a, b, r]) => [...tidy(a, b), r] as const), wide).map((g): Binary => (a, b) => g(...tidy(a, b)))];
}

const MAX = 250;
type Way = 'value' | 'missing' | 'rule';
/** Settles the rule, what is asked and where the key stands, then draws numbers until they suit: a rule with few good numbers is asked as often as the others. */
function draw(rng: Rng, level: Level): Draft | null {
  const rule = rng.pick(RULES.filter((r) => r.level === level)), kind = rng.pick<Way>(['value', 'value', 'value', 'missing', 'missing', 'rule']), front = rng.chance(0.5), rank = rng.int(0, 3);
  return insist(700, (i) => once(rng, rule, kind, front, i < 250 ? rank : rng.int(0, 3), i >= 80));
}
function once(rng: Rng, rule: Rule, kind: Way, front: boolean, rank: number, nearMiss: boolean): Draft | null {
  const f = FORMULAS[rule.is];
  const pairs = count(1, 4).map((): Pair => { const small = rng.int(2, 8), large = rng.int(small + 1, 12); return rule.larger !== true && rng.chance(0.4) ? [small, large] : [large, small]; });
  const results = pairs.map(([a, b]) => f(a, b));
  if (new Set(pairs.map(String)).size < 4 || results.some((v) => v <= 0 || v > MAX)) return null;
  const asked = get(pairs, 3), key = get(results, 3), examples = pairs.slice(0, 3).map(([a, b], i): Example => [a, b, get(results, i)]);
  if (new Set(examples.map(([a]) => a)).size < 2 || new Set(examples.map(([, b]) => b)).size < 2 || lopsided(examples)) return null;
  const sign = rng.pick(SIGNS), put = (a: string | number, b: string | number): string => fill(`a ${sign} b`, a, b);
  const line = ([a, b, r]: Example): string => `${put(a, b)} = ${say(r)}`, work = (g: Formula, a: number, b: number): string => `${fill(g, a, b)} = ${say(run(g, a, b))}`;
  /** Where another rule breaks, in the words of the question. */
  const breaks = (g: Formula): string | null => {
    const off = examples.filter(([a, b, r]) => run(g, a, b) !== r), at = off.find(([a, b]) => run(g, a, b) > 0) ?? off[0];
    return at === undefined ? null : `ลองกับ ${put(at[0], at[1])} จะได้${run(g, at[0], at[1]) < 0 ? 'เลขติดลบ' : ` ${say(run(g, at[0], at[1]))}`} ไม่ใช่ ${say(at[2])}`;
  };
  const looked = routine(rule.goal, examples, put), start = startLine(examples);
  if (looked === null) return null;
  const last = looked.pop() ?? '', found = [...looked, `${last} กฎที่คิดได้คือ ${inWords(rule.is)}`, `ลองกับอีกสองบรรทัด ${examples.filter((e) => e !== start).map(([a, b]) => work(rule.is, a, b)).join(' และ ')} ตรงทั้งคู่`];
  /** Nothing in a worked answer may need a long multiplication. */
  const light = (steps: string[]): string[] | null => (steps.some(heavy) ? null : steps);
  const pattern = `operator.${rule.id}`, shown = examples.map(line).join('\n');
  const open = rng.pick(['กำหนดให้', 'เครื่องหมายต่อไปนี้ใช้กฎเดียวกันทุกบรรทัด', 'จากตัวอย่าง']);

  if (kind === 'rule') {
    // A wrong rule that holds in one or two examples is the best test of checking them all.
    const partly = ALL.filter((g) => !rule.slips.some(([s]) => s === g) && examples.some(([a, b, r]) => run(g, a, b) === r) && breaks(g) !== null).map((g): readonly [Formula, string] => [g, '']);
    const pool = [...rng.shuffle(partly).slice(0, 1), ...rng.shuffle(rule.slips)].filter(([g]) => breaks(g) !== null), wrong = pool.slice(0, 3);
    if (wrong.length < 3) return null;
    // The lesson puts a line into every choice, strikes out what does not fit, and takes the next line for what is left.
    const tries: string[] = [];
    let open4: Formula[] = rng.shuffle([rule.is, ...wrong.map(([g]) => g)]);
    for (const [i, [a, b, r]] of examples.entries()) {
      if (open4.length === 1) { tries.push(`เหลือข้อเดียว ลองกับบรรทัดที่เหลือ ${examples.slice(i).map(([x, y]) => work(rule.is, x, y)).join(' และ ')} ตรง`); break; }
      tries.push(`ใส่ ${say(a)} กับ ${say(b)} ต้องได้ ${say(r)}: ${open4.map((g) => { const v = run(g, a, b); return `${g} ได้${v < 0 ? 'เลขติดลบ' : ` ${say(v)}`} ${v === r ? 'ตรง' : 'ทิ้ง'}`; }).join(', ')}`);
      open4 = open4.filter((g) => run(g, a, b) === r);
    }
    return {
      pattern, stem: `${open}\n${shown}\n${rng.pick([`${put('a', 'b')} ตรงกับกฎข้อใด`, `${put('a', 'b')} คิดจาก a และ b อย่างไร`, `กฎของ ${put('a', 'b')} คือข้อใด`])}`,
      correct: rule.is, wrong: wrong.map(([g]) => g),
      why: wrong.map(([g, how]) => { const hit = examples.find(([a, b, r]) => run(g, a, b) === r); return hit === undefined ? `${how} ${breaks(g) ?? ''}` : `ตรงกับ ${line(hit)} แต่${breaks(g) ?? ''}`; }),
      steps: [...tries, `กฎที่ตรงทั้งสามบรรทัดคือ ${rule.is}`], trap: 'กฎที่ตรงกับบรรทัดเดียวยังใช้ไม่ได้ ต้องลองให้ครบทั้งสามบรรทัด',
    };
  }
  const positive = (v: number): boolean => v > 0 && v >= key / 5 && v <= key * 5;
  if (kind === 'value') {
    const first = get(examples, 0), slips: Slip[] = rule.slips.flatMap(([g, how]) => { const no = breaks(g); return no === null || heavy(work(g, ...asked)) ? [] : [{ value: run(g, ...asked), why: `${how} ได้ ${work(g, ...asked)} แต่${no}` }]; });
    if (rule.base !== undefined && rule.id !== 'double-sum') {
      const left = first[2] - run(rule.base, first[0], first[1]), from = run(rule.base, ...asked), other = get(examples, 1), there = other[2] - run(rule.base, other[0], other[1]);
      if (left !== there) slips.push({ value: from + left, why: `เอา ${say(from)} มา${left > 0 ? 'บวก' : 'ลบ'} ${say(Math.abs(left))} ตามบรรทัดแรก แต่บรรทัดที่สอง${there > 0 ? 'บวก' : 'ลบ'} ${say(Math.abs(there))} ส่วนนี้เปลี่ยนไปตามตัวเลข` });
    }
    const wrong = pickSlips(rng, key, slips, positive);
    if (wrong === null) return null;
    const steps = light([...found, `ใช้กับ ${put(...asked)} ได้ ${work(rule.is, ...asked)}`]), others = rivals(examples);
    if (steps === null || others.length === 0 || others.some((g) => g(...asked) !== key)) return null;
    const lures = rivals(examples, true).map((g) => g(...asked));
    if (wrong.some((s) => lures.includes(s.value))) return null;
    return {
      pattern, stem: `${open}\n${shown}\n${rng.pick([`${open === 'กำหนดให้' ? 'แล้ว ' : ''}${put(...asked)} มีค่าเท่าใด`, `จงหาค่าของ ${put(...asked)}`, `${put(...asked)} เท่ากับข้อใด`])}`,
      correct: say(key), wrong: wrong.map((s) => say(s.value)), why: wrong.map((s) => s.why),
      steps, trap: 'กฎต้องใช้ได้กับทุกตัวอย่าง อย่าหยุดที่ตัวอย่างแรก',
    };
  }
  const undo = front ? rule.undoFirst : rule.undoSecond;
  const known = asked[front ? 1 : 0], hidden = asked[front ? 0 : 1], at = (g: Binary, v: number): number => (front ? g(v, known) : g(known, v));
  const ways = (front ? rule.backFirst : rule.backSecond)(known);
  const steps = light([...found, ...undo(known, key, hidden)]);
  if (idle(ways) || steps === null) return null;
  const side = front ? put('☐', known) : put(known, '☐'), back = (v: number): string => { const sum = front ? work(rule.is, v, known) : work(rule.is, known, v); return `แทน ☐ ด้วย ${say(v)} ${heavy(sum) ? `ผลลัพธ์ใหญ่กว่า ${say(key)} ไปมาก` : `ได้ ${sum} ไม่ใช่ ${say(key)}`}`; };
  const solve = (g: Binary): number[] => { const hits = count(1, 150).filter((v) => g(v, known) === key); return hits.length === 1 ? hits : []; };
  // Up to the square of the key, which is where forgetting the root leads; putting the choice back must give a number above zero.
  const fair = (v: number): boolean => Number.isInteger(v) && v > 0 && v <= Math.max(12 * hidden, 24) && v !== hidden && at(f, v) > 0 && (rule.larger !== true || (front ? v >= known : v <= known));
  const named: Slip[] = [
    ...undoSlips(ways, key).map((x) => ({ value: x.value, why: `${x.why} ${back(x.value)}` })),
    ...rule.slips.flatMap(([g, how]) => solve((v) => at(FORMULAS[g], v)).map((v) => ({ value: v, why: `ใช้กฎผิด ${how} ${back(v)}` }))),
    ...solve((v) => at((a, b) => f(b, a), v)).map((v) => ({ value: v, why: `หาเป็นตัว${front ? 'หลัง' : 'หน้า'} แต่ ☐ เป็นตัว${front ? 'หน้า' : 'หลัง'} ${back(v)}` })),
    ...(rule.id === 'sum-times-first' && front ? [{ value: hidden + known, why: `เลขคู่ที่คูณกันได้ ${say(key)} คือ ${say(hidden)} กับ ${say(hidden + known)} แต่เลือกตัวที่มากกว่า ${back(hidden + known)}` }] : []),
    ...(rule.id === 'difference-of-squares' && front ? [{ value: key + known, why: `เอา ${say(key)} + ${say(known)} ลืมว่าทั้งสองตัวยกกำลังสองไว้ ${back(key + known)}` }] : []),
    { value: key / known, why: `เอา ${say(key)} ÷ ${say(known)} แล้วหยุด ${back(key / known)}` },
    { value: key - known, why: `เอา ${say(key)} − ${say(known)} แล้วหยุด ${back(key - known)}` },
    { value: known, why: `ตอบ ${say(known)} ซึ่งโจทย์บอกไว้แล้ว ไม่ใช่ตัวที่หายไป ${back(known)}` },
  ].filter((x) => fair(x.value));
  // Being out by one or two is a slip of the arithmetic, never more than one choice, and only after a good many draws gave too few real mistakes.
  const near = [hidden + rng.pick([1, -1, 2, -2])].filter(fair).map((v) => ({ value: v, why: `คิดเลขพลาดไป ${say(Math.abs(v - hidden))} ${back(v)}` }));
  const wrong = pickAt(rng, hidden, named, rank) ?? (nearMiss ? pickAt(rng, hidden, [...named, ...near], rank) : null);
  if (wrong === null) return null;
  const others = rivals(examples);
  if (others.length === 0 || others.some((g) => count(1, 60).some((v) => (at(g, v) === key) !== (v === hidden)))) return null;
  if (rivals(examples, true).some((g) => wrong.some((s) => at(g, s.value) === key))) return null;
  // With a square, a number below zero may give the same result; the question then says that it wants the one above zero.
  const below = count(-2 * MAX, 0).some((v) => at(f, v) === key);
  return {
    pattern, stem: `${open}\n${shown}\n${rng.pick([`ถ้า ${below ? '☐ เป็นจำนวนบวก และ ' : ''}${side} = ${say(key)} แล้ว ☐ คือจำนวนใด`, `จงหาจำนวน${below ? 'บวก' : ''}ใน ☐ ที่ทำให้ ${side} = ${say(key)}`, `☐ ต้องเป็นจำนวน${below ? 'บวก' : ''}ใด จึงจะได้ ${side} = ${say(key)}`])}`,
    correct: say(hidden), wrong: wrong.map((s) => say(s.value)), why: wrong.map((s) => s.why),
    steps, trap: 'หากฎจากสามบรรทัดให้ได้ก่อน แล้วทำย้อนจากผลลัพธ์ อย่าเพิ่งเอาเลขที่เห็นมาลบหรือหารกัน',
  };
}

export const operatorFindTemplates: Template[] = [{ id: 'operator-find', skill: 'operator', levels: [1, 2, 3, 4], patterns: RULES.map((r) => `operator.${r.id}`), draw }];
