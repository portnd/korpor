import type { Draft, Level, Template } from '../item.ts';
import type { Rng } from '../rng.ts';

interface Rule { id: string; level: Level; text: string; apply: (a: number, b: number) => number }

const RULES: Rule[] = [
  { id: 'product-plus-first', level: 1, text: 'ตัวหน้า × ตัวหลัง + ตัวหน้า', apply: (a, b) => a * b + a },
  { id: 'product-minus-second', level: 1, text: 'ตัวหน้า × ตัวหลัง − ตัวหลัง', apply: (a, b) => a * b - b },
  { id: 'double-sum', level: 1, text: '(ตัวหน้า + ตัวหลัง) × 2', apply: (a, b) => 2 * (a + b) },
  { id: 'product-plus-sum', level: 2, text: 'ตัวหน้า × ตัวหลัง + (ตัวหน้า + ตัวหลัง)', apply: (a, b) => a * b + a + b },
  { id: 'square-plus-second', level: 2, text: 'ตัวหน้ายกกำลังสอง + ตัวหลัง', apply: (a, b) => a * a + b },
  { id: 'weighted-sum', level: 2, text: 'ตัวหน้า × 2 + ตัวหลัง × 3', apply: (a, b) => 2 * a + 3 * b },
  { id: 'triple-minus', level: 2, text: 'ตัวหน้า × 3 − ตัวหลัง', apply: (a, b) => 3 * a - b },
  { id: 'sum-of-squares', level: 3, text: 'ตัวหน้ายกกำลังสอง + ตัวหลังยกกำลังสอง', apply: (a, b) => a * a + b * b },
  { id: 'difference-of-squares', level: 3, text: 'ตัวหน้ายกกำลังสอง − ตัวหลังยกกำลังสอง', apply: (a, b) => a * a - b * b },
  { id: 'double-product-plus', level: 3, text: 'ตัวหน้า × ตัวหลัง × 2 + ตัวหลัง', apply: (a, b) => 2 * a * b + b },
  { id: 'product-minus-sum', level: 3, text: 'ตัวหน้า × ตัวหลัง − (ตัวหน้า + ตัวหลัง)', apply: (a, b) => a * b - a - b },
  { id: 'square-minus-product', level: 4, text: 'ตัวหน้ายกกำลังสอง − ตัวหลัง + 1', apply: (a, b) => a * a - b + 1 },
  { id: 'sum-times-first', level: 4, text: '(ตัวหน้า + ตัวหลัง) × ตัวหน้า', apply: (a, b) => (a + b) * a },
  { id: 'difference-times-sum', level: 4, text: '(ตัวหน้า − ตัวหลัง) × 2 + ตัวหน้า × ตัวหลัง', apply: (a, b) => 2 * (a - b) + a * b },
  { id: 'square-of-sum', level: 4, text: '(ตัวหน้า + ตัวหลัง) ยกกำลังสอง', apply: (a, b) => (a + b) ** 2 },
];
/** Further readings a solver might try. They never appear as the rule, only to reject ambiguity. */
const EXTRA: ((a: number, b: number) => number)[] = [
  (a, b) => a * b, (a, b) => a + b, (a, b) => a - b, (a, b) => a * b + 1, (a, b) => a * b - 1,
  (a, b) => a * b + b, (a, b) => a * b - a, (a, b) => b * b + a, (a, b) => b * b - a, (a, b) => a * a - b,
  (a, b) => (a + b) * b, (a, b) => (a - b) ** 2, (a, b) => 2 * a * b, (a, b) => 2 * a * b + a,
];
for (let p = -4; p <= 5; p++) for (let q = -4; q <= 5; q++) EXTRA.push((a, b) => p * a + q * b);

const SIGNS = ['∗', '⊕', '◇', '△', '☆'];

function draw(rng: Rng, level: Level): Draft | null {
  const rule = rng.pick(RULES.filter((r) => r.level === level));
  const pairs: [number, number][] = [];
  while (pairs.length < 4) {
    const b = rng.int(2, 8), a = rng.int(b + 1, 12);
    if (!pairs.some(([x, y]) => x === a && y === b)) pairs.push([a, b]);
  }
  const [q, ...examples] = pairs as [[number, number], ...[number, number][]];
  const answer = rule.apply(...q);
  const rivals = [...RULES.map((r) => r.apply), ...EXTRA].filter((g) =>
    examples.every(([a, b]) => g(a, b) === rule.apply(a, b)));
  if (answer <= 0 || examples.some(([a, b]) => rule.apply(a, b) <= 0)) return null;
  if (rivals.some((g) => g(...q) !== answer)) return null;
  const sign = rng.pick(SIGNS);
  const slips = [answer + q[1], answer - q[1], answer + q[0], answer - q[0], answer + 2, answer + 10];
  const wrong = rng.shuffle([...new Set(slips)].filter((v) => v > 0 && v !== answer)).slice(0, 3);
  if (wrong.length < 3) return null;
  const [e0] = examples as [[number, number]];
  return {
    pattern: `operator.${rule.id}`,
    stem: `กำหนดให้\n${examples.map(([a, b]) => `${String(a)} ${sign} ${String(b)} = ${String(rule.apply(a, b))}`).join('\n')}\nแล้ว ${String(q[0])} ${sign} ${String(q[1])} มีค่าเท่าใด`,
    correct: String(answer),
    wrong: wrong.map(String),
    steps: [`ลองตัวอย่างแรก ${String(e0[0])} กับ ${String(e0[1])} ให้ได้ ${String(rule.apply(...e0))}`, `กฎที่ใช้ได้กับทุกตัวอย่างคือ ${rule.text}`, `แทนค่า ${String(q[0])} และ ${String(q[1])} ได้ ${String(answer)}`],
    trap: 'กฎต้องใช้ได้กับทุกตัวอย่าง อย่าหยุดที่ตัวอย่างแรก',
  };
}

export const operatorTemplates: Template[] = [{ id: 'operator', skill: 'operator', levels: [1, 2, 3, 4], draw, retired: true }];
