import type { Draft, Level, Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { heavy, routine, startLine, type Goal } from './operator-routine.ts';
import { add, from, idle, insist, less, over, pickAt, root, undoSlips, type Op } from './operator-undo.ts';
import { pickSlips, say, type Slip } from './series-more.ts';

export type Binary = (a: number, b: number) => number;
export const SIGNS = ['∗', '⊕', '◇', '△', '☆'];
export const count = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const plus = (v: number): string => (v < 0 ? `− ${say(-v)}` : `+ ${say(v)}`);

// ---------------------------------------------------------------- the rule is printed

/** A printed rule. `k` is its own number, when it has one. */
interface Given {
  apply: Binary;
  /** As a formula with the two letters of the question. */
  formula: (x: string, y: string) => string;
  words: string;
  /** The same work with numbers in place of letters, then the half-way line. */
  work: (a: number, b: number) => string[];
  /** Other readings of the rule that beginners really use. */
  misread: { apply: Binary; why: string }[];
  sameBothWays?: boolean;
  /** How to get back to the number in front, or behind, from the result. */
  undoFirst?: (b: number, result: number) => string[];
  undoSecond?: (a: number, result: number) => string[];
  /** The same way back as steps that can go wrong. */
  backFirst?: (b: number) => Op[];
  backSecond?: (a: number) => Op[];
}

const GIVEN: ((k: number) => Given)[] = [
  (k) => ({
    apply: (a, b) => k * a + b, formula: (x, y) => `${say(k)}${x} + ${y}`, words: `เอาตัวหน้าคูณ ${say(k)} แล้วบวกตัวหลัง`,
    work: (a, b) => [`${say(k)} × ${say(a)} + ${say(b)}`, `${say(k * a)} + ${say(b)}`],
    misread: [{ apply: (a, b) => k * (a + b), why: `บวกก่อนคูณ ${say(k)} กฎให้คูณแค่ตัวหน้า` }, { apply: (a, b) => k + a + b, why: `เอา ${say(k)} มาบวกแทนที่จะคูณ` }],
    undoFirst: (b, r) => [`${say(k)} เท่าของตัวหน้า บวก ${say(b)} ได้ ${say(r)}`, `${say(r)} − ${say(b)} = ${say(r - b)} แล้ว ${say(r - b)} ÷ ${say(k)} = ${say((r - b) / k)}`],
    undoSecond: (a, r) => [`${say(k)} × ${say(a)} = ${say(k * a)} แล้วบวกตัวหลังได้ ${say(r)}`, `${say(r)} − ${say(k * a)} = ${say(r - k * a)}`],
    backFirst: (b) => [less(b), over(k)], backSecond: (a) => [less(k * a, [a, `ลืมคูณ ${say(k)} ที่ตัวหน้า`], [a + k, `เอา ${say(k)} บวก ${say(a)} แทนที่จะคูณ`])],
  }),
  (k) => ({
    apply: (a, b) => a + k * b, formula: (x, y) => `${x} + ${say(k)}${y}`, words: `เอาตัวหลังคูณ ${say(k)} แล้วบวกตัวหน้า`,
    work: (a, b) => [`${say(a)} + ${say(k)} × ${say(b)}`, `${say(a)} + ${say(k * b)}`],
    misread: [{ apply: (a, b) => (a + k) * b, why: `บวกก่อนคูณ ต้องคูณ ${say(k)} กับตัวหลังก่อน` }, { apply: (a, b) => k * (a + b), why: `คูณ ${say(k)} ทั้งสองตัว กฎให้คูณแค่ตัวหลัง` }],
    undoFirst: (b, r) => [`${say(k)} × ${say(b)} = ${say(k * b)} แล้วบวกตัวหน้าได้ ${say(r)}`, `${say(r)} − ${say(k * b)} = ${say(r - k * b)}`],
    undoSecond: (a, r) => [`${say(a)} บวก ${say(k)} เท่าของตัวหลัง ได้ ${say(r)}`, `${say(r)} − ${say(a)} = ${say(r - a)} แล้ว ${say(r - a)} ÷ ${say(k)} = ${say((r - a) / k)}`],
    backFirst: (b) => [less(k * b, [b, `ลืมคูณ ${say(k)} ที่ตัวหลัง`], [b + k, `เอา ${say(k)} บวก ${say(b)} แทนที่จะคูณ`])], backSecond: (a) => [less(a), over(k)],
  }),
  (k) => ({
    apply: (a, b) => k * a - b, formula: (x, y) => `${say(k)}${x} − ${y}`, words: `เอาตัวหน้าคูณ ${say(k)} แล้วลบด้วยตัวหลัง`,
    work: (a, b) => [`${say(k)} × ${say(a)} − ${say(b)}`, `${say(k * a)} − ${say(b)}`],
    misread: [{ apply: (a, b) => k * (a - b), why: `ลบก่อนคูณ ${say(k)} กฎให้คูณแค่ตัวหน้า` }, { apply: (a, b) => k * a + b, why: 'บวกตัวหลังแทนที่จะลบ' }],
    undoFirst: (b, r) => [`${say(k)} เท่าของตัวหน้า ลบ ${say(b)} ได้ ${say(r)}`, `${say(r)} + ${say(b)} = ${say(r + b)} แล้ว ${say(r + b)} ÷ ${say(k)} = ${say((r + b) / k)}`],
    undoSecond: (a, r) => [`${say(k)} × ${say(a)} = ${say(k * a)} แล้วลบตัวหลังเหลือ ${say(r)}`, `${say(k * a)} − ${say(r)} = ${say(k * a - r)}`],
    backFirst: (b) => [add(b), over(k)], backSecond: (a) => [from(k * a, [a + k, `เอา ${say(k)} บวก ${say(a)} แทนที่จะคูณ`])],
  }),
  () => ({
    apply: (a, b) => a * b + a, formula: (x, y) => `${x} × ${y} + ${x}`, words: 'เอาตัวหน้าคูณตัวหลัง แล้วบวกตัวหน้า',
    work: (a, b) => [`${say(a)} × ${say(b)} + ${say(a)}`, `${say(a * b)} + ${say(a)}`],
    misread: [{ apply: (a, b) => a * (b + a), why: 'บวกก่อนคูณ ต้องคูณก่อนเสมอเมื่อไม่มีวงเล็บ' }, { apply: (a, b) => a * b, why: 'คูณแล้วหยุด ลืมบวกตัวหน้า' }, { apply: (a, b) => a * b + b, why: 'บวกตัวหลังแทนตัวหน้า' }],
    undoFirst: (b, r) => [`ตัวหน้า ${say(b)} ครั้ง กับอีก 1 ครั้ง รวมเป็น ${say(b + 1)} ครั้ง ได้ ${say(r)}`, `${say(r)} ÷ ${say(b + 1)} = ${say(r / (b + 1))}`],
    undoSecond: (a, r) => [`${say(a)} คูณตัวหลัง แล้วบวก ${say(a)} ได้ ${say(r)}`, `${say(r)} − ${say(a)} = ${say(r - a)} แล้ว ${say(r - a)} ÷ ${say(a)} = ${say((r - a) / a)}`],
    backFirst: (b) => [over(b + 1, [b, `หาร ${say(b)} ลืมนับตัวหน้าที่บวกเพิ่มอีก 1 ครั้ง`], [b - 1, `หาร ${say(b - 1)} คิดว่าลบตัวหน้าออก 1 ครั้ง`])], backSecond: (a) => [less(a), over(a)],
  }),
  () => ({
    apply: (a, b) => a * b - b, formula: (x, y) => `${x} × ${y} − ${y}`, words: 'เอาตัวหน้าคูณตัวหลัง แล้วลบด้วยตัวหลัง',
    work: (a, b) => [`${say(a)} × ${say(b)} − ${say(b)}`, `${say(a * b)} − ${say(b)}`],
    misread: [{ apply: (a, b) => a * b, why: 'คูณแล้วหยุด ลืมลบตัวหลัง' }, { apply: (a, b) => a * b - a, why: 'ลบตัวหน้าแทนตัวหลัง' }, { apply: (a, b) => a * b + b, why: 'บวกตัวหลังแทนที่จะลบ' }],
    undoFirst: (b, r) => [`ตัวหน้าคูณ ${say(b)} แล้วลบ ${say(b)} ได้ ${say(r)}`, `${say(r)} + ${say(b)} = ${say(r + b)} แล้ว ${say(r + b)} ÷ ${say(b)} = ${say((r + b) / b)}`],
    undoSecond: (a, r) => [`ตัวหลัง ${say(a)} ครั้ง ลบออก 1 ครั้ง เหลือ ${say(a - 1)} ครั้ง ได้ ${say(r)}`, `${say(r)} ÷ ${say(a - 1)} = ${say(r / (a - 1))}`],
    backFirst: (b) => [add(b), over(b)], backSecond: (a) => [over(a - 1, [a, `หาร ${say(a)} ลืมว่าลบตัวหลังออก 1 ครั้ง`], [a + 1, `หาร ${say(a + 1)} คิดว่าบวกตัวหลังเพิ่ม 1 ครั้ง`])],
  }),
  (k) => ({
    apply: (a, b) => a * b + k, formula: (x, y) => `${x} × ${y} + ${say(k)}`, words: `เอาสองตัวคูณกัน แล้วบวก ${say(k)}`, sameBothWays: true,
    work: (a, b) => [`${say(a)} × ${say(b)} + ${say(k)}`, `${say(a * b)} + ${say(k)}`],
    misread: [{ apply: (a, b) => a * (b + k), why: `บวก ${say(k)} ก่อนคูณ ต้องคูณก่อน` }, { apply: (a, b) => a * b, why: `คูณแล้วหยุด ลืมบวก ${say(k)}` }, { apply: (a, b) => a + b + k, why: 'บวกสองตัวแทนที่จะคูณ' }],
    undoFirst: (b, r) => [`ตัวหน้าคูณ ${say(b)} แล้วบวก ${say(k)} ได้ ${say(r)}`, `${say(r)} − ${say(k)} = ${say(r - k)} แล้ว ${say(r - k)} ÷ ${say(b)} = ${say((r - k) / b)}`],
    undoSecond: (a, r) => [`${say(a)} คูณตัวหลัง แล้วบวก ${say(k)} ได้ ${say(r)}`, `${say(r)} − ${say(k)} = ${say(r - k)} แล้ว ${say(r - k)} ÷ ${say(a)} = ${say((r - k) / a)}`],
    backFirst: (b) => [less(k), over(b)], backSecond: (a) => [less(k), over(a)],
  }),
  () => ({
    apply: (a, b) => a * a + b, formula: (x, y) => `${x}² + ${y}`, words: 'เอาตัวหน้ายกกำลังสอง แล้วบวกตัวหลัง',
    work: (a, b) => [`${say(a)} × ${say(a)} + ${say(b)}`, `${say(a * a)} + ${say(b)}`],
    misread: [{ apply: (a, b) => 2 * a + b, why: 'เอาไปคูณ 2 แต่ยกกำลังสองคือคูณตัวเอง' }, { apply: (a, b) => (a + b) ** 2, why: 'บวกก่อนแล้วค่อยยกกำลังสอง กฎให้ยกแค่ตัวหน้า' }, { apply: (a, b) => a * a + b * b, why: 'ยกกำลังสองทั้งสองตัว กฎให้ยกแค่ตัวหน้า' }],
    undoFirst: (b, r) => [`ตัวหน้าคูณตัวเอง แล้วบวก ${say(b)} ได้ ${say(r)}`, `${say(r)} − ${say(b)} = ${say(r - b)} และ ${say(Math.sqrt(r - b))} × ${say(Math.sqrt(r - b))} = ${say(r - b)}`],
    undoSecond: (a, r) => [`${say(a)} × ${say(a)} = ${say(a * a)} แล้วบวกตัวหลังได้ ${say(r)}`, `${say(r)} − ${say(a * a)} = ${say(r - a * a)}`],
    backFirst: (b) => [less(b), root], backSecond: (a) => [less(a * a, [a, `ลืมยกกำลังสอง ${say(a)}`], [2 * a, `เอา ${say(a)} คูณ 2 แทนการคูณตัวเอง`])],
  }),
  () => ({
    apply: (a, b) => a * a - b, formula: (x, y) => `${x}² − ${y}`, words: 'เอาตัวหน้ายกกำลังสอง แล้วลบด้วยตัวหลัง',
    work: (a, b) => [`${say(a)} × ${say(a)} − ${say(b)}`, `${say(a * a)} − ${say(b)}`],
    misread: [{ apply: (a, b) => 2 * a - b, why: 'เอาไปคูณ 2 แต่ยกกำลังสองคือคูณตัวเอง' }, { apply: (a, b) => a * a + b, why: 'บวกตัวหลังแทนที่จะลบ' }, { apply: (a, b) => a * a - b * b, why: 'ยกกำลังสองทั้งสองตัว กฎให้ยกแค่ตัวหน้า' }],
    undoFirst: (b, r) => [`ตัวหน้าคูณตัวเอง แล้วลบ ${say(b)} ได้ ${say(r)}`, `${say(r)} + ${say(b)} = ${say(r + b)} และ ${say(Math.sqrt(r + b))} × ${say(Math.sqrt(r + b))} = ${say(r + b)}`],
    undoSecond: (a, r) => [`${say(a)} × ${say(a)} = ${say(a * a)} แล้วลบตัวหลังเหลือ ${say(r)}`, `${say(a * a)} − ${say(r)} = ${say(a * a - r)}`],
    backFirst: (b) => [add(b), root], backSecond: (a) => [from(a * a, [2 * a, `เอา ${say(a)} คูณ 2 แทนการคูณตัวเอง`])],
  }),
  (k) => ({
    apply: (a, b) => k * (a + b), formula: (x, y) => `${say(k)} × (${x} + ${y})`, words: `เอาสองตัวบวกกัน แล้วคูณ ${say(k)}`, sameBothWays: true,
    work: (a, b) => [`${say(k)} × (${say(a)} + ${say(b)})`, `${say(k)} × ${say(a + b)}`],
    misread: [{ apply: (a, b) => k * a + b, why: `คูณ ${say(k)} แค่ตัวหน้า ต้องบวกกันก่อนแล้วคูณทั้งก้อน` }, { apply: (a, b) => a + b, why: `บวกแล้วหยุด ลืมคูณ ${say(k)}` }, { apply: (a, b) => k + a + b, why: `เอา ${say(k)} มาบวกแทนที่จะคูณ` }],
    undoFirst: (b, r) => [`ผลบวกของสองตัว คูณ ${say(k)} ได้ ${say(r)} ผลบวกจึงเป็น ${say(r)} ÷ ${say(k)} = ${say(r / k)}`, `${say(r / k)} − ${say(b)} = ${say(r / k - b)}`],
    undoSecond: (a, r) => [`ผลบวกของสองตัว คูณ ${say(k)} ได้ ${say(r)} ผลบวกจึงเป็น ${say(r)} ÷ ${say(k)} = ${say(r / k)}`, `${say(r / k)} − ${say(a)} = ${say(r / k - a)}`],
    backFirst: (b) => [over(k), less(b)], backSecond: (a) => [over(k), less(a)],
  }),
  (k) => ({
    apply: (a, b) => k * (a - b), formula: (x, y) => `${say(k)} × (${x} − ${y})`, words: `เอาตัวหน้าลบด้วยตัวหลัง แล้วคูณ ${say(k)}`,
    work: (a, b) => [`${say(k)} × (${say(a)} − ${say(b)})`, `${say(k)} × ${say(a - b)}`],
    misread: [{ apply: (a, b) => k * a - b, why: `คูณ ${say(k)} แค่ตัวหน้า ต้องลบกันก่อนแล้วคูณทั้งก้อน` }, { apply: (a, b) => a - b, why: `ลบแล้วหยุด ลืมคูณ ${say(k)}` }, { apply: (a, b) => k * (a + b), why: 'เอาสองตัวบวกกันแทนที่จะลบ' }],
    undoFirst: (b, r) => [`ผลต่างคูณ ${say(k)} ได้ ${say(r)} ผลต่างจึงเป็น ${say(r)} ÷ ${say(k)} = ${say(r / k)}`, `ตัวหน้ามากกว่า ${say(b)} อยู่ ${say(r / k)} จึงเป็น ${say(b)} + ${say(r / k)} = ${say(b + r / k)}`],
    undoSecond: (a, r) => [`ผลต่างคูณ ${say(k)} ได้ ${say(r)} ผลต่างจึงเป็น ${say(r)} ÷ ${say(k)} = ${say(r / k)}`, `ตัวหลังน้อยกว่า ${say(a)} อยู่ ${say(r / k)} จึงเป็น ${say(a)} − ${say(r / k)} = ${say(a - r / k)}`],
    backFirst: (b) => [over(k), add(b)], backSecond: (a) => [over(k), from(a)],
  }),
  () => ({
    apply: (a, b) => a * b - (a + b), formula: (x, y) => `${x} × ${y} − (${x} + ${y})`, words: 'เอาผลคูณของสองตัว ลบด้วยผลบวกของสองตัว', sameBothWays: true,
    work: (a, b) => [`${say(a)} × ${say(b)} − (${say(a)} + ${say(b)})`, `${say(a * b)} − ${say(a + b)}`],
    misread: [{ apply: (a, b) => a * b - a + b, why: 'ลบแค่ตัวหน้าแล้วบวกตัวหลัง ต้องลบผลบวกทั้งก้อน' }, { apply: (a, b) => a * b + a + b, why: 'บวกผลบวกแทนที่จะลบ' }, { apply: (a, b) => a * b, why: 'คูณแล้วหยุด ลืมลบผลบวก' }],
  }),
  () => ({
    apply: (a, b) => a * a + b * b, formula: (x, y) => `${x}² + ${y}²`, words: 'เอาแต่ละตัวยกกำลังสอง แล้วบวกกัน', sameBothWays: true,
    work: (a, b) => [`${say(a)} × ${say(a)} + ${say(b)} × ${say(b)}`, `${say(a * a)} + ${say(b * b)}`],
    misread: [{ apply: (a, b) => (a + b) ** 2, why: 'บวกก่อนแล้วค่อยยกกำลังสอง ต้องยกทีละตัวแล้วจึงบวก' }, { apply: (a, b) => 2 * a + 2 * b, why: 'เอาไปคูณ 2 แต่ยกกำลังสองคือคูณตัวเอง' }, { apply: (a, b) => a * a + b, why: 'ยกกำลังสองแค่ตัวหน้า ลืมตัวหลัง' }],
  }),
];

const LETTERS: [string, string][] = [['a', 'b'], ['x', 'y'], ['m', 'n'], ['p', 'q']];
const NESTED = 400;

type Way = 'once' | 'right' | 'left' | 'order' | 'unknown' | 'both';
const WAYS: Partial<Record<Level, Way[]>> = { 1: ['once'], 2: ['right', 'left', 'order', 'order', 'order'], 3: ['unknown', 'unknown', 'both'] };
/** Settles what is asked, and by which rule, then draws numbers until they suit. */
function given(rng: Rng, level: Level): Draft | null {
  const kind = rng.pick(WAYS[level] ?? ['once' as const]), front = rng.chance(0.5), rank = rng.int(0, 3);
  const make = rng.pick(GIVEN.filter((g) => { const it = g(2); return kind === 'order' ? it.sameBothWays !== true : kind !== 'unknown' || it.undoFirst !== undefined; }));
  return insist(300, (i) => once(rng, level, kind, make(rng.int(2, 5)), front, i < 200 ? rank : rng.int(0, 3), i >= 60));
}
function once(rng: Rng, level: Level, kind: Way, rule: Given, front: boolean, rank: number, nearMiss: boolean): Draft | null {
  const sign = rng.pick(SIGNS), [x, y] = rng.pick(LETTERS), f = rule.apply;
  const put = (a: number | string, b: number | string): string => `${String(a)} ${sign} ${String(b)}`;
  const line = (a: number, b: number): string => [put(a, b), ...rule.work(a, b), say(f(a, b))].join(' = ');
  const top = kind === 'order' ? 15 : level === 1 || kind === 'unknown' ? 12 : 9, a = rng.int(2, top), b = rng.int(2, top), c = rng.int(2, 9), d = rng.int(2, 9);
  const rulesText = rng.chance(0.6)
    ? rng.pick([`กำหนดให้ ${put(x, y)} = ${rule.formula(x, y)}`, `${kind === 'unknown' ? 'กำหนดให้' : 'ถ้า'} ${put(x, y)} มีความหมายว่า ${rule.formula(x, y)}`, `ให้ ${put(x, y)} = ${rule.formula(x, y)} เมื่อ ${x} และ ${y} เป็นจำนวนใด ๆ`])
    : rng.pick([`เครื่องหมาย ${sign} หมายถึง ${rule.words}`, `เมื่อเห็นเครื่องหมาย ${sign} ให้${rule.words}`]);
  const finish = (pattern: string, asked: string, key: number, values: number[], steps: string[], trap: string, slips: Slip[], pick = (list: Slip[]): Slip[] | null => pickSlips(rng, key, list.filter((s) => s.value <= 4 * key + 40), (v) => v > 0)): Draft | null => {
    if ([key, ...values].some((v) => !Number.isInteger(v) || v <= 0 || v > NESTED) || steps.some(heavy)) return null;
    const wrong = pick(slips);
    return wrong && { pattern, stem: `${rulesText}\n${asked}`, correct: say(key), wrong: wrong.map((s) => say(s.value)), why: wrong.map((s) => s.why), steps, trap };
  };
  const then = rulesText.startsWith('ถ้า') ? 'แล้ว ' : '';
  const value = (text: string): string => rng.pick(then === '' ? [`${text} มีค่าเท่าใด`, `จงหาค่าของ ${text}`, `${text} เท่ากับข้อใด`] : [`แล้ว ${text} มีค่าเท่าใด`, `แล้ว ${text} เท่ากับข้อใด`]);
  const first = `อ่านกฎก่อน: ${rule.words}`;

  if (kind === 'once') {
    if (a === b) return null;
    const key = f(a, b);
    return finish('operator.given-once', value(put(a, b)), key, [], [first, `${say(a)} เป็นตัวหน้า ${say(b)} เป็นตัวหลัง`, line(a, b)], 'เครื่องหมายแปลก ๆ เป็นแค่คำสั่ง ให้แทนตัวเลขตามกฎ แล้วคูณก่อนบวกลบ', [
      ...rule.misread.map((m) => ({ value: m.apply(a, b), why: m.why })),
      { value: f(b, a), why: `สลับที่กัน เอา ${say(b)} เป็นตัวหน้า แต่ในโจทย์ ${say(a)} อยู่หน้า` },
      { value: a * b, why: `เอา ${say(a)} × ${say(b)} เฉย ๆ ไม่ได้ทำตามกฎ` },
      { value: a + b, why: `เอา ${say(a)} + ${say(b)} เฉย ๆ ไม่ได้ทำตามกฎ` },
    ]);
  }
  if (kind === 'order') {
    const [big, small] = [f(a, b), f(b, a)];
    if (rule.sameBothWays === true || a === b || big <= small) return null;
    return finish('operator.given-order', `${then}${rng.pick([`${put(a, b)} กับ ${put(b, a)} ต่างกันเท่าใด`, `(${put(a, b)}) − (${put(b, a)}) มีค่าเท่าใด`, `${put(a, b)} มากกว่า ${put(b, a)} อยู่เท่าใด`])}`, big - small, [big, small],
      [first, line(a, b), line(b, a), `${say(big)} − ${say(small)} = ${say(big - small)}`], `${put(a, b)} กับ ${put(b, a)} ไม่เท่ากัน เพราะกฎใช้ตัวหน้ากับตัวหลังไม่เหมือนกัน`, [
        { value: big, why: `เป็นค่าของ ${put(a, b)} ตัวเดียว ยังไม่ได้ลบ ${say(small)}` },
        { value: small, why: `เป็นค่าของ ${put(b, a)} ตัวเดียว ต้องเอาไปลบออกจาก ${say(big)}` },
        { value: big + small, why: `เอา ${say(big)} กับ ${say(small)} มาบวกกัน โจทย์ถามว่าต่างกันเท่าไร` },
        { value: Math.abs(a - b), why: `เอาแค่ ${say(Math.max(a, b))} − ${say(Math.min(a, b))} ไม่ได้ทำตามกฎ` },
        ...rule.misread.map((m) => ({ value: m.apply(a, b) - m.apply(b, a), why: m.why })),
      ]);
  }
  if (kind === 'right' || kind === 'left') {
    const right = kind === 'right', inner = right ? f(b, c) : f(a, b), outer = right ? f(a, inner) : f(inner, c);
    const innerText = right ? put(b, c) : put(a, b), other = right ? f(f(a, b), c) : f(a, f(b, c));
    const asked = right ? `${say(a)} ${sign} (${put(b, c)})` : `(${put(a, b)}) ${sign} ${say(c)}`;
    return finish(right ? 'operator.given-nested-right' : 'operator.given-nested-left', value(asked), outer, [inner],
      [first, `ทำในวงเล็บก่อน ${right ? line(b, c) : line(a, b)}`, `เอา ${say(inner)} แทนวงเล็บ ${right ? line(a, inner) : line(inner, c)}`], 'ทำในวงเล็บให้เสร็จก่อน แล้วเอาผลลัพธ์ไปวางตรงที่วงเล็บเคยอยู่', [
        { value: inner, why: `เป็นค่าของ ${innerText} ในวงเล็บ ยังต้องทำอีกครั้งกับ ${say(right ? a : c)}` },
        { value: other, why: `ย้ายวงเล็บผิดที่ ทำ ${right ? put(a, b) : put(b, c)} ก่อน แต่วงเล็บอยู่ที่ ${innerText}` },
        { value: right ? f(inner, a) : f(c, inner), why: `สลับที่ในรอบที่สอง ${say(inner)} ต้องอยู่${right ? 'หลัง' : 'หน้า'}` },
        ...rule.misread.map((m) => ({ value: right ? m.apply(a, m.apply(b, c)) : m.apply(m.apply(a, b), c), why: `พลาดเหมือนกันทั้งสองรอบ ${m.why}` })),
        { value: inner + (right ? a : c), why: `ในวงเล็บถูกแล้ว แต่รอบที่สองเอา ${say(right ? a : c)} มาบวกเฉย ๆ` },
      ]);
  }
  if (kind === 'both') {
    // The same brackets twice would be one sum done once.
    if (a === c && b === d) return null;
    const [p, q] = [f(a, b), f(c, d)];
    return finish('operator.given-nested-both', value(`(${put(a, b)}) ${sign} (${put(c, d)})`), f(p, q), [p, q],
      [first, `วงเล็บหน้า ${line(a, b)}`, `วงเล็บหลัง ${line(c, d)}`, `เหลือ ${line(p, q)}`], 'มีสองวงเล็บ ต้องได้ตัวเลขครบทั้งสองก่อน แล้วใช้กฎอีกรอบ', [
        { value: p + q, why: `ในวงเล็บถูกทั้งคู่ แต่เอา ${say(p)} กับ ${say(q)} มาบวกเฉย ๆ ต้องใช้กฎอีกรอบ` },
        { value: f(q, p), why: `สลับที่ในรอบสุดท้าย ${say(p)} ต้องอยู่หน้า` },
        { value: f(f(f(a, b), c), d), why: 'ทำเรียงจากซ้ายไปขวา ไม่ได้ทำวงเล็บหลังก่อน' },
        ...rule.misread.flatMap((m) => [{ value: m.apply(p, q), why: `ในวงเล็บถูกทั้งคู่ แต่รอบสุดท้ายพลาด ${m.why}` }, { value: f(m.apply(a, b), q), why: `พลาดตั้งแต่วงเล็บหน้า ${m.why}` }]),
      ]);
  }
  // unknown: the result is known, one of the two numbers is not
  const undo = front ? rule.undoFirst : rule.undoSecond, ways = (front ? rule.backFirst : rule.backSecond)?.(front ? b : a), known = front ? b : a, key = front ? a : b, result = f(a, b);
  if (undo === undefined || ways === undefined || a === b || idle(ways)) return null;
  const tryIt = (v: number): number => (front ? f(v, known) : f(known, v));
  if (count(0, 400).filter((v) => tryIt(v) === result).length !== 1) return null;
  const box = rng.pick(['☐', LETTERS.some(([l]) => l === 'x') && x === 'x' ? 'k' : 'x']), side = front ? put(box, known) : put(known, box);
  // With a square, a number below zero may give the same result; the question then says that it wants the one above zero.
  const below = count(-400, 0).some((v) => tryIt(v) === result), given0 = below ? `${box} เป็นจำนวนบวก และ ` : '';
  const back = (v: number): string => (heavy((front ? rule.work(v, known) : rule.work(known, v)).join(' = ')) ? `แทนกลับแล้วผลลัพธ์ใหญ่กว่า ${say(result)} ไปมาก` : `แทนกลับได้ ${side.replace(box, say(v))} = ${say(tryIt(v))} ไม่ใช่ ${say(result)}`);
  const solves = (g: (v: number) => number): number[] => count(1, 400).filter((v) => g(v) === result).slice(0, 1);
  // Up to the square of the key, which is where forgetting the root leads; putting the choice back must give a number above zero.
  const tidy = (v: number): boolean => Number.isInteger(v) && v > 0 && v !== key && v <= Math.max(12 * key, 24) && tryIt(v) > 0 && tryIt(v) !== result;
  const named: Slip[] = [
    ...undoSlips(ways, result).map((x) => ({ value: x.value, why: `${x.why} ${back(x.value)}` })),
    ...rule.misread.flatMap((m) => solves((v) => (front ? m.apply(v, known) : m.apply(known, v))).map((v) => ({ value: v, why: `อ่านกฎผิด ${m.why} ${back(v)}` }))),
    ...solves((v) => (front ? f(known, v) : f(v, known))).map((v) => ({ value: v, why: `หาตัว${front ? 'หลัง' : 'หน้า'}แทนตัว${front ? 'หน้า' : 'หลัง'} ${back(v)}` })),
    { value: result - known, why: `เอา ${say(result)} − ${say(known)} แล้วหยุด ${back(result - known)}` },
    { value: result / known, why: `เอา ${say(result)} ÷ ${say(known)} แล้วหยุด ${back(result / known)}` },
    { value: known, why: `ตอบ ${say(known)} ซึ่งโจทย์บอกไว้แล้ว ไม่ใช่ตัวที่หายไป ${back(known)}` },
  ].filter((s) => tidy(s.value));
  // Being out by one or two is a slip of the arithmetic, never more than one choice, and only after a good many draws gave too few real mistakes.
  const close = [key + rng.pick([1, -1, 2, -2])].filter(tidy).map((v) => ({ value: v, why: `คิดเลขพลาดไป ${say(Math.abs(v - key))} ${back(v)}` }));
  return finish('operator.given-unknown', rng.pick([`ถ้า ${given0}${side} = ${say(result)} แล้ว ${box} คือจำนวนใด`, `ถ้า ${given0}${side} = ${say(result)} จงหา${box === '☐' ? 'จำนวนใน' : 'ค่าของ'} ${box}`, `${box} ต้องเป็นจำนวน${below ? 'บวก' : ''}ใด จึงจะได้ ${side} = ${say(result)}`]), key, [result],
    [`${first} ข้อนี้ไม่รู้ตัว${front ? 'หน้า' : 'หลัง'}`, ...undo(known, result), `แทนกลับเพื่อเช็ก ${line(a, b)} ตรง จึงได้ ${box} = ${say(key)}`], 'รู้ผลลัพธ์แล้วให้ทำย้อนกลับทีละขั้น และแทนกลับเพื่อเช็ก', [...named, ...close], () => pickAt(rng, key, named, rank) ?? (nearMiss ? pickAt(rng, key, [...named, ...close], rank) : null));
}

// ---------------------------------------------------------------- the rule is hidden behind two examples

interface Hidden {
  pattern: string; level: 2 | 3; text: string; apply: Binary;
  /** Where the lessons' order of looking meets this rule; numbers written side by side are tried before all else. */
  goal: Goal | null;
  /** The rule worked out on one pair. */
  show: (a: number, b: number) => string;
  slips: (a: number, b: number, e: readonly [number, number]) => Slip[];
}
const near = (pattern: string, text: string, tail: Binary, named: string, found: string): Hidden => ({
  pattern, level: 2, text, goal: { lesson: 'near', way: 1, found }, apply: (a, b) => a * b + tail(a, b),
  show: (a, b) => `${say(a)} × ${say(b)} = ${say(a * b)} ผลลัพธ์คือ ${say(a * b + tail(a, b))} ${tail(a, b) > 0 ? 'เกินมา' : 'ขาดไป'} ${say(Math.abs(tail(a, b)))} เท่ากับ${named}`,
  slips: (a, b, [c, d]) => [
    { value: a * b, why: `เอา ${say(a)} × ${say(b)} อย่างเดียว แต่ผลลัพธ์ในตัวอย่างไม่เท่าผลคูณพอดี` },
    { value: a * b + tail(c, d), why: `${tail(c, d) > 0 ? 'บวก' : 'ลบ'} ${say(Math.abs(tail(c, d)))} ตามตัวอย่างแรก แต่ตัวอย่างที่สองไม่ได้ต่าง ${say(Math.abs(tail(c, d)))}` },
    { value: a * b - tail(a, b), why: `${tail(a, b) > 0 ? 'ลบ' : 'บวก'} ${say(Math.abs(tail(a, b)))} แทนที่จะ${tail(a, b) > 0 ? 'บวก' : 'ลบ'} ในตัวอย่างผลลัพธ์${tail(a, b) > 0 ? 'มากกว่า' : 'น้อยกว่า'}ผลคูณ` },
    { value: a * b + tail(b, a), why: 'สลับตัวหน้ากับตัวหลังตอนบวกหรือลบ' },
    { value: a * b + Math.sign(tail(a, b)) * (a + b), why: `${tail(a, b) > 0 ? 'บวก' : 'ลบ'}ทั้งสองตัว แต่ตัวอย่างต่างกันแค่${named}` },
  ],
});
const HIDDEN: Hidden[] = [
  near('operator.two-product-one', 'ตัวหน้า × ตัวหลัง − ตัวหน้า', (a) => -a, 'ตัวหน้า', '-a'),
  near('operator.two-product-one', 'ตัวหน้า × ตัวหลัง + ตัวหลัง', (_, b) => b, 'ตัวหลัง', '+b'),
  near('operator.two-product-one', 'ตัวหน้า × ตัวหลัง + ตัวหน้า', (a) => a, 'ตัวหน้า', '+a'),
  near('operator.two-product-one', 'ตัวหน้า × ตัวหลัง − ตัวหลัง', (_, b) => -b, 'ตัวหลัง', '-b'),
  near('operator.two-product-sum', 'ตัวหน้า × ตัวหลัง + (ตัวหน้า + ตัวหลัง)', (a, b) => a + b, 'ผลบวกของสองตัว', '+sum'),
  near('operator.two-product-sum', 'ตัวหน้า × ตัวหลัง − (ตัวหน้า + ตัวหลัง)', (a, b) => -a - b, 'ผลบวกของสองตัว', '-sum'),
];
const far = (pattern: string, goal: Goal | null, text: string, apply: Binary, show: Hidden['show'], slips: Hidden['slips']): Hidden => ({ pattern, level: 3, goal, text, apply, show, slips });
const sq = (v: number): string => `${say(v)} × ${say(v)} = ${say(v * v)}`;
HIDDEN.push(
  far('operator.two-squares', { lesson: 'far', way: 2, found: '+b²' }, 'ตัวหน้ายกกำลังสอง + ตัวหลังยกกำลังสอง', (a, b) => a * a + b * b, (a, b) => `${sq(a)} กับ ${sq(b)} รวมกันได้ ${say(a * a + b * b)}`, (a, b) => [
    { value: (a + b) ** 2, why: `บวกก่อนแล้วยกกำลังสอง ได้ ${say(a + b)} × ${say(a + b)} แต่ตัวอย่างยกทีละตัวแล้วบวก` },
    { value: a * a + b, why: 'ยกกำลังสองแค่ตัวหน้า ลืมตัวหลัง' }, { value: a + b * b, why: 'ยกกำลังสองแค่ตัวหลัง ลืมตัวหน้า' },
    { value: 2 * a * b, why: `เอา ${say(a)} × ${say(b)} × 2 ซึ่งไม่ตรงกับตัวอย่าง` }, { value: Math.abs(a * a - b * b), why: 'เอากำลังสองมาลบกันแทนที่จะบวก' },
    { value: 2 * a * a, why: `ยกกำลังสองตัวหน้าได้ ${say(a * a)} แล้วคูณ 2 ไม่ได้ใช้ตัวหลัง ${say(b)}` }, { value: 2 * b * b, why: `ยกกำลังสองตัวหลังได้ ${say(b * b)} แล้วคูณ 2 ไม่ได้ใช้ตัวหน้า ${say(a)}` }, { value: a * a + b * b + a * b, why: `บวกผลคูณ ${say(a)} × ${say(b)} = ${say(a * b)} เข้าไปอีก` }]),
  far('operator.two-squares', { lesson: 'far', way: 2, found: '+b' }, 'ตัวหน้ายกกำลังสอง + ตัวหลัง', (a, b) => a * a + b, (a, b) => `${sq(a)} แล้ว ${say(a * a)} + ${say(b)} = ${say(a * a + b)}`, (a, b) => [
    { value: b * b + a, why: 'ยกกำลังสองตัวหลังแทนตัวหน้า' }, { value: a * a + b * b, why: 'ยกกำลังสองทั้งสองตัว แต่ตัวอย่างยกแค่ตัวหน้า' },
    { value: a * a - b, why: 'ลบตัวหลังแทนที่จะบวก' }, { value: 2 * a + b, why: 'คูณ 2 แทนการคูณตัวเอง' }, { value: a * a, why: 'ยกกำลังสองแล้วหยุด ลืมบวกตัวหลัง' },
    { value: a * a + a, why: `บวกตัวหน้า ${say(a)} แทนตัวหลัง ${say(b)}` }, { value: a * a + 2 * b, why: `บวกตัวหลังสองครั้ง ${say(a * a)} + ${say(b)} + ${say(b)}` }, { value: (a + b) * a, why: `บวกก่อนแล้วคูณตัวหน้า (${say(a)} + ${say(b)}) × ${say(a)}` }, { value: a * b + b, why: `เอา ${say(a)} × ${say(b)} แทน ${say(a)} × ${say(a)}` }]),
  far('operator.two-squares', { lesson: 'far', way: 2, found: '-b' }, 'ตัวหน้ายกกำลังสอง − ตัวหลัง', (a, b) => a * a - b, (a, b) => `${sq(a)} แล้ว ${say(a * a)} − ${say(b)} = ${say(a * a - b)}`, (a, b) => [
    { value: b * b - a, why: 'ยกกำลังสองตัวหลังแทนตัวหน้า' }, { value: a * a + b, why: 'บวกตัวหลังแทนที่จะลบ' },
    { value: 2 * a - b, why: 'คูณ 2 แทนการคูณตัวเอง' }, { value: a * a, why: 'ยกกำลังสองแล้วหยุด ลืมลบตัวหลัง' }, { value: a * b - b, why: `เอา ${say(a)} × ${say(b)} แทน ${say(a)} × ${say(a)}` },
    { value: a * a - 2 * b, why: `ลบตัวหลังสองครั้ง ${say(a * a)} − ${say(b)} − ${say(b)}` }, { value: a * a - a, why: `ลบตัวหน้า ${say(a)} แทนตัวหลัง ${say(b)}` }, { value: a * a + a, why: `บวกตัวหน้า ${say(a)} แทนที่จะลบตัวหลัง ${say(b)}` }, { value: a * a + b * b, why: `ยกกำลังสองทั้งสองตัวแล้วบวก ${say(a * a)} + ${say(b * b)}` }]),
  ...[2, 3].map((k) => far('operator.two-sum', { lesson: 'sum', way: 3, found: String(k) }, `(ตัวหน้า + ตัวหลัง) × ${say(k)}`, (a, b) => k * (a + b), (a, b) => `${say(a)} + ${say(b)} = ${say(a + b)} แล้ว ${say(a + b)} × ${say(k)} = ${say(k * (a + b))}`, (a, b, [c, d]) => [
    { value: a + b, why: `บวกแล้วหยุด ลืมคูณ ${say(k)}` }, { value: k * a + b, why: `คูณ ${say(k)} แค่ตัวหน้า` }, { value: a + k * b, why: `คูณ ${say(k)} แค่ตัวหลัง` },
    { value: (k + 1) * (a + b), why: `คูณ ${say(k + 1)} แทน ${say(k)}` }, { value: a + b + (k - 1) * (c + d), why: `บวก ${say((k - 1) * (c + d))} ตามตัวอย่างแรก แต่ใช้กับตัวอย่างที่สองไม่ได้` },
    { value: (k + 1) * a + k * b, why: `คูณตัวหน้าด้วย ${say(k + 1)} แต่ในตัวอย่างทั้งสองตัวถูกคูณ ${say(k)}` }, { value: k * a + (k + 1) * b, why: `คูณตัวหลังด้วย ${say(k + 1)} แต่ในตัวอย่างทั้งสองตัวถูกคูณ ${say(k)}` }, { value: a * b, why: `เอา ${say(a)} × ${say(b)} แต่ตัวอย่างแรก ${say(c)} × ${say(d)} = ${say(c * d)} ไม่ตรงกับผลลัพธ์` }])),
  ...([[2, 3], [3, 2], [3, 1], [1, 3], [1, 2], [2, 1]] as const).map(([p, q]) => far('operator.two-sum', { lesson: 'sum', way: 5, found: `${String(p)},${String(q)}` }, `${p === 1 ? 'ตัวหน้า' : `ตัวหน้า × ${say(p)}`} + ${q === 1 ? 'ตัวหลัง' : `ตัวหลัง × ${say(q)}`}`, (a, b) => p * a + q * b,
    (a, b) => `${p === 1 ? say(a) : `${say(a)} × ${say(p)} = ${say(p * a)}`} กับ ${q === 1 ? say(b) : `${say(b)} × ${say(q)} = ${say(q * b)}`} รวมกันได้ ${say(p * a + q * b)}`, (a, b, [c, d]) => [
      { value: q * a + p * b, why: 'สลับตัวคูณของตัวหน้ากับตัวหลัง' }, { value: p * (a + b), why: p === 1 ? 'บวกกันเฉย ๆ ไม่ได้คูณตัวไหนเลย' : `คูณ ${say(p)} ทั้งสองตัว` }, { value: q * (a + b), why: q === 1 ? 'บวกกันเฉย ๆ ไม่ได้คูณตัวไหนเลย' : `คูณ ${say(q)} ทั้งสองตัว` },
      { value: p * a + (q + 1) * b, why: `คูณตัวหลังด้วย ${say(q + 1)} แทน ${say(q)}` }, { value: (p + 1) * a + q * b, why: `คูณตัวหน้าด้วย ${say(p + 1)} แทน ${say(p)}` },
      { value: a + b, why: `บวกกันเฉย ๆ ${say(a)} + ${say(b)} แต่ตัวอย่างแรก ${say(c)} + ${say(d)} = ${say(c + d)} ไม่ตรงกับผลลัพธ์` }, { value: p * a + q * d, why: `บวก ${say(q * d)} ตามตัวอย่างแรก แต่ตัวหลังเปลี่ยนจาก ${say(d)} เป็น ${say(b)} แล้ว` }, { value: p * c + q * b, why: `ใช้ ${say(p * c)} ของตัวอย่างแรก แต่ตัวหน้าเปลี่ยนจาก ${say(c)} เป็น ${say(a)} แล้ว` }, { value: a * b, why: `เอา ${say(a)} × ${say(b)} แต่ตัวอย่างแรก ${say(c)} × ${say(d)} = ${say(c * d)} ไม่ตรงกับผลลัพธ์` }])),
  ...[-5, -4, -3, -2, -1, 1, 2, 3, 4, 5].map((c) => far('operator.two-joined', null, `เขียนตัวหน้ากับตัวหลังติดกัน แล้ว${c > 0 ? 'บวก' : 'ลบ'} ${say(Math.abs(c))}`, (a, b) => 10 * a + b + c, (a, b) => `${say(a)} กับ ${say(b)} เขียนติดกันเป็น ${say(10 * a + b)} แล้ว ${say(10 * a + b)} ${plus(c)} = ${say(10 * a + b + c)}`, (a, b) => [
    { value: 10 * a + b, why: `เขียนติดกันแล้วหยุด ลืม${c > 0 ? 'บวก' : 'ลบ'} ${say(Math.abs(c))}` }, { value: 10 * b + a + c, why: `เขียนสลับที่เป็น ${say(10 * b + a)} ตัวหน้าต้องอยู่หน้า` },
    { value: 10 * a + b - c, why: `${c > 0 ? 'ลบ' : 'บวก'} ${say(Math.abs(c))} แทนที่จะ${c > 0 ? 'บวก' : 'ลบ'}` }, { value: 10 * b + a - c, why: 'เขียนสลับที่ และทำเครื่องหมายกลับทาง' }])),
);

/** Simple things a solver may build from two numbers; each may be multiplied, then have a small piece added or taken away. */
const BASES: Binary[] = [
  (a, b) => a * b, (a) => a * a, (_, b) => b * b, (a, b) => a * a + b * b, (a, b) => a * a - b * b, (a, b) => b * b - a * a, (a, b) => (a + b) ** 2, (a, b) => (a - b) ** 2,
  (a, b) => (a + b) * a, (a, b) => (a + b) * b, (a, b) => Math.abs(a - b) * a, (a, b) => Math.abs(a - b) * b, (a) => a ** 3, (_, b) => b ** 3,
  (a, b) => 10 * a + b, (a, b) => 10 * b + a, (a, b) => Number(`${String(a + b)}${String(Math.abs(a - b))}`), (a, b) => Number(`${String(Math.abs(a - b))}${String(a + b)}`),
  (a, b) => Number(`${String(a + b)}${String(a * b)}`), (a, b) => Number(`${String(a * b)}${String(a + b)}`), () => 0,
];
const TAILS: [number, number][] = count(-3, 3).flatMap((p) => count(-3, 3).map((q): [number, number] => [p, q]));

export type Example = readonly [number, number, number];
const LINES: [number, number][] = count(-9, 12).flatMap((p) => count(-9, 12).map((q): [number, number] => [p, q]));
const WIDE: [number, number][] = count(-12, 12).flatMap((p) => count(-12, 12).map((q): [number, number] => [p, q]));
/** Examples that all share one sum, difference, product or ratio: the second number then says nothing new, and a rule about the first number alone fits as well. */
export const lopsided = (examples: readonly Example[]): boolean => ([(a, b) => a + b, (a, b) => Math.abs(a - b), (a, b) => a * b, (a, b) => a / b] as Binary[]).some((g) => new Set(examples.map(([a, b]) => g(a, b))).size === 1);
/** Every simple rule that fits all the examples. With `wide`, also the less likely ones: larger multipliers with a constant, such as a × 9 + 12. */
export function fittingRules(examples: readonly Example[], wide = false): Binary[] {
  const out: Binary[] = [];
  // k × base + p × first + q × second + c, where c is whatever the first example leaves over, if that is small enough.
  const tryAll = (base: Binary, k: number, tails: [number, number][], room: (p: number, q: number) => number): void => {
    const left = examples.map(([x, y, r]) => r - k * base(x, y)), [x0, y0] = examples[0] as Example, left0 = left[0] as number;
    for (const [p, q] of tails) {
      const c = left0 - p * x0 - q * y0;
      if (Math.abs(c) > room(p, q)) continue;
      let fits = true;
      for (let i = 1; fits && i < examples.length; i += 1) { const e = examples[i] as Example; fits = (left[i] as number) - p * e[0] - q * e[1] === c; }
      if (fits) out.push((a, b) => k * base(a, b) + p * a + q * b + c);
    }
  };
  // The same amount left over in every example counts, unless the rule already has three parts.
  for (const base of BASES) for (const k of [0.5, 1, 2, 3, 4]) tryAll(base, k, TAILS, (p, q) => (p === 0 || q === 0 ? 20 : Math.abs(p) === 1 && Math.abs(q) === 1 ? 5 : 0));
  tryAll(() => 0, 1, LINES, (p, q) => (p > 0 && q > 0 && p <= 3 && q <= 3 ? 10 : 0));
  if (wide) {
    tryAll(() => 0, 1, WIDE, () => 20);
    for (const base of BASES) for (const k of count(5, 12)) tryAll(base, k, [[0, 0]], () => 20);
  }
  return out;
}
/** Every value that some simple rule fitting all the examples gives for a and b. */
export const possibleResults = (examples: readonly Example[], a: number, b: number): Set<number> => new Set(fittingRules(examples).map((g) => g(a, b)));

function two(rng: Rng, level: Level): Draft | null {
  const own = HIDDEN.filter((h) => h.level === level), pattern = rng.pick(level === 2 ? ['operator.two-product-one', 'operator.two-product-one', 'operator.two-product-sum'] : ['operator.two-squares', 'operator.two-sum', 'operator.two-sum', 'operator.two-joined']), rule = rng.pick(own.filter((h) => h.pattern === pattern));
  return insist(400, () => twoWith(rng, level, rule));
}
function twoWith(rng: Rng, level: Level, rule: Hidden): Draft | null {
  const { pattern } = rule;
  const single = pattern === 'operator.two-joined', max = single ? 9 : pattern === 'operator.two-squares' ? 12 : 15, smallFirst = rng.chance(0.6);
  const pairs = count(1, 3).map((): [number, number] => { const s = rng.int(2, max - 2), l = rng.int(s + 1, max); return smallFirst ? [s, l] : [l, s]; });
  const [e1, e2, q] = pairs as [[number, number], [number, number], [number, number]], f = rule.apply, key = f(...q);
  if (new Set(pairs.map(([a]) => a)).size < 3 || new Set(pairs.map(([, b]) => b)).size < 3) return null;
  // Long multiplication has no place here: at most one number of a pair goes past 12.
  if ([...pairs.map(([a, b]) => f(a, b))].some((v) => v <= 0 || v > 260) || pairs.some(([a, b]) => Math.min(a, b) > 9)) return null;
  const examples: Example[] = [[...e1, f(...e1)], [...e2, f(...e2)]];
  if (lopsided(examples)) return null;
  const results = possibleResults(examples, ...q);
  if (results.size !== 1 || !results.has(key)) return null;
  const sign = rng.pick(SIGNS), put = ([a, b]: [number, number]): string => `${say(a)} ${sign} ${say(b)}`;
  const wrong = pickSlips(rng, key, rule.slips(q[0], q[1], e1).filter((s) => !heavy(s.why)));
  if (wrong === null) return null;
  // No printed choice may have a rule of its own that fits both examples.
  const lures = fittingRules(examples, true).map((g) => g(...q));
  if (wrong.some((s) => lures.includes(s.value))) return null;
  const start = startLine(examples), [a0, b0] = start, [a1, b1] = examples.find((e) => e !== start) ?? start;
  const looked = rule.goal === null ? [`เริ่มที่ ${put([a0, b0])} = ${say(start[2])} เลขหลักเดียวทั้งหมด ลองเขียนติดกันก่อน`, rule.show(a0, b0)] : routine(rule.goal, examples, (a, b) => put([a, b]));
  if (looked === null) return null;
  const last = looked.pop() ?? '', steps = [...looked, `${last} กฎที่คิดได้คือ ${rule.text}`, `ลองกับ ${put([a1, b1])} คือ ${answerLine(rule, [a1, b1])} ตรง`, `ใช้กับ ${put(q)} คือ ${answerLine(rule, q)}`];
  if (steps.some(heavy)) return null;
  const [x, y] = [`${put(e1)} = ${say(f(...e1))}`, `${put(e2)} = ${say(f(...e2))}`];
  const asked = rng.pick([`ถ้า ${x} และ ${y}\nแล้ว ${put(q)} มีค่าเท่าใด`, `กำหนดให้ ${x} และ ${y}\nจงหาค่าของ ${put(q)}`, `${rng.pick(['กำหนดให้', 'เครื่องหมายต่อไปนี้ใช้กฎเดียวกันทุกบรรทัด'])}\n${x}\n${y}\n${put(q)} เท่ากับข้อใด`]);
  return {
    pattern, stem: asked, correct: say(key), wrong: wrong.map((s) => say(s.value)), why: wrong.map((s) => s.why),
    steps,
    trap: level === 2 ? 'มีแค่สองตัวอย่าง ต้องเช็กกฎกับตัวอย่างที่สองก่อนตอบเสมอ' : 'กฎที่ตรงบรรทัดเดียวอาจตรงโดยบังเอิญ ต้องลองกับอีกบรรทัดก่อนใช้',
  };
}
/** The rule used on the pair that is asked. */
function answerLine(rule: Hidden, [a, b]: [number, number]): string {
  if (rule.level === 3) return rule.show(a, b);
  const left = rule.apply(a, b) - a * b;
  return `${say(a)} × ${say(b)} = ${say(a * b)} แล้ว ${say(a * b)} ${plus(left)} = ${say(rule.apply(a, b))}`;
}

export const operatorMoreTemplates: Template[] = [
  { id: 'operator-given', skill: 'operator', levels: [1, 2, 3], patterns: ['once', 'order', 'nested-right', 'nested-left', 'nested-both', 'unknown'].map((p) => `operator.given-${p}`), draw: given },
  { id: 'operator-two', skill: 'operator', levels: [2, 3], patterns: [...new Set(HIDDEN.map((h) => h.pattern))], draw: two },
];
