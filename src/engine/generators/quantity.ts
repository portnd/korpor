import { formatNumber as f, type Draft, type Level, type Template } from '../item.ts';
import type { Rng } from '../rng.ts';

export const COMPARE = ['ปริมาณ ก มากกว่า', 'ปริมาณ ข มากกว่า', 'ปริมาณทั้งสองเท่ากัน', 'สรุปไม่ได้จากข้อมูลที่ให้'] as const;

interface Comparison {
  id: string; given?: string; a: string; b: string;
  /** Every admissible value of the unknown; one entry when there is none. */
  cases: { label: string; a: number; b: number }[];
  steps: string[]; trap: string;
}

const COMPARISONS: Record<1 | 2 | 3 | 4, ((r: Rng) => Comparison)[]> = {
  1: [
    (r) => {
      const p = r.pick([10, 15, 20, 25, 30, 40]), n = r.int(4, 30) * 20, q = r.pick([10, 15, 20, 25, 30, 40]), m = r.chance(0.4) ? (p * n) / q : r.int(4, 30) * 20;
      return { id: 'percent', a: `${String(p)}% ของ ${f(n)}`, b: `${String(q)}% ของ ${f(m)}`, cases: [{ label: '', a: (p * n) / 100, b: (q * m) / 100 }],
        steps: [`ก = ${f((p * n) / 100)}`, `ข = ${f((q * m) / 100)}`], trap: 'a% ของ b เท่ากับ b% ของ a ใช้ลัดได้' };
    },
  ],
  2: [
    (r) => {
      const [a, b, c, d] = [r.int(2, 9), r.int(10, 19), r.int(2, 9), r.int(10, 19)];
      return { id: 'fraction', a: `${String(a)}/${String(b)}`, b: `${String(c)}/${String(d)}`, cases: [{ label: '', a: a * d, b: c * b }],
        steps: ['คูณไขว้เพื่อเทียบเศษส่วน', `${String(a)} × ${String(d)} = ${String(a * d)} กับ ${String(c)} × ${String(b)} = ${String(c * b)}`], trap: 'คูณไขว้เร็วกว่าหารเป็นทศนิยม' };
    },
    (r) => {
      const v = r.int(4, 9) * 10, t = r.pick([15, 20, 30, 45, 90]), km = r.chance(0.3) ? (v * t) / 60 : r.int(8, 60);
      return { id: 'distance', a: `ระยะทางที่รถวิ่งด้วย ${String(v)} กม./ชม. นาน ${String(t)} นาที (กม.)`, b: f(km), cases: [{ label: '', a: (v * t) / 60, b: km }],
        steps: [`${String(t)} นาที เท่ากับ ${f(t / 60)} ชั่วโมง`, `ก = ${String(v)} × ${String(t)}/60 = ${f((v * t) / 60)} กม.`], trap: 'แปลงนาทีเป็นชั่วโมงก่อน' };
    },
  ],
  3: [
    (r) => {
      const k = r.int(2, 5), c = r.int(1, 9), lo = r.pick([-5, 1, 1, 10]);
      const xs = [lo, lo + 1, lo + 2, lo + 5, lo + 20, lo + 100];
      return { id: 'variable', given: lo === 1 ? 'x เป็นจำนวนเต็มบวก' : `x เป็นจำนวนเต็มที่ไม่น้อยกว่า ${String(lo)}`, a: `${String(k)}x`, b: `x + ${String(c)}`,
        cases: Array.from({ length: 400 }, (_, i) => lo + i).map((x) => ({ label: `x = ${String(x)}`, a: k * x, b: x + c })),
        steps: [`ลองแทนค่าน้อยที่สุด x = ${String(xs[0])}: ก = ${String(k * lo)} ข = ${String(lo + c)}`, `ลองค่าที่มากขึ้น x = ${String(lo + 20)}: ก = ${String(k * (lo + 20))} ข = ${String(lo + 20 + c)}`], trap: 'มีตัวแปรต้องลองอย่างน้อยสองค่า คือค่าที่เล็กสุดและค่าที่ใหญ่' };
    },
  ],
  4: [
    (r) => {
      const c = r.int(1, 4), zero = r.chance(0.5);
      const start = zero ? 0 : 1;
      return { id: 'square', given: zero ? 'x เป็นจำนวนเต็มที่ไม่น้อยกว่า 0' : 'x เป็นจำนวนเต็มบวก', a: `(x + ${String(c)})²`, b: `x² + ${String(c * c)}`,
        cases: Array.from({ length: 200 }, (_, i) => start + i).map((x) => ({ label: `x = ${String(x)}`, a: (x + c) ** 2, b: x * x + c * c })),
        steps: [`กระจาย ก = x² + ${String(2 * c)}x + ${String(c * c)}`, `ต่างจาก ข อยู่ ${String(2 * c)}x`, zero ? 'ถ้า x = 0 เท่ากัน ถ้า x มากกว่า 0 ก มากกว่า' : `x เป็นบวก ${String(2 * c)}x จึงมากกว่า 0 เสมอ`], trap: 'เช็กว่าโจทย์ให้ x เป็น 0 ได้หรือไม่' };
    },
    (r) => {
      const n = r.int(3, 6), avg = r.int(20, 60), k = r.int(1, 5);
      return { id: 'average-unknown', given: `จำนวนเต็มบวก ${String(n)} จำนวนที่ไม่ซ้ำกันมีค่าเฉลี่ย ${String(avg)}`, a: 'จำนวนที่มากที่สุด', b: f(avg + k * 6),
        cases: [{ label: 'ชุดที่เกาะกลุ่มกัน', a: avg + Math.floor(n / 2), b: avg + k * 6 }, { label: 'ชุดที่กระจายมาก', a: n * avg - ((n - 1) * n) / 2, b: avg + k * 6 }],
        steps: [`ชุดที่เกาะกลุ่มกัน จำนวนมากสุดคือ ${String(avg + Math.floor(n / 2))}`, `ชุดที่กระจาย เช่น 1, 2, … จำนวนมากสุดไปได้ถึง ${String(n * avg - ((n - 1) * n) / 2)}`], trap: 'ค่าเฉลี่ยบอกผลรวม แต่ไม่บอกการกระจาย' };
    },
  ],
};

function compare(rng: Rng, level: Level): Draft | null {
  const c = rng.pick(COMPARISONS[Math.min(level, 4) as 1 | 2 | 3 | 4])(rng);
  const signs = new Set(c.cases.map((x) => Math.sign(Math.round((x.a - x.b) * 1e6))));
  const [only] = signs;
  const key = signs.size > 1 ? 3 : only === 1 ? 0 : only === -1 ? 1 : 2;
  // Real papers do not print a "cannot tell" answer beside two plain numbers too rarely or too often.
  if (key === 1 && rng.chance(0.3)) return null;
  const verdict = key === 3 ? 'ผลเปลี่ยนไปตามกรณี จึงสรุปไม่ได้' : `ทุกกรณีให้ผลเดียวกัน: ${COMPARE[key]}`;
  return { pattern: `quantity.${c.id}`, stem: `${c.given === undefined ? '' : `${c.given}\n`}ปริมาณ ก   ${c.a}\nปริมาณ ข   ${c.b}\nข้อใดถูกต้อง`,
    correct: COMPARE[key], wrong: COMPARE.filter((_, i) => i !== key), steps: [...c.steps, c.cases.length === 1 ? COMPARE[key] : verdict], trap: c.trap };
}

export const SUFFICIENT = [
  'ใช้ข้อมูล (1) อย่างเดียวก็พอ แต่ข้อมูล (2) อย่างเดียวไม่พอ',
  'ใช้ข้อมูล (2) อย่างเดียวก็พอ แต่ข้อมูล (1) อย่างเดียวไม่พอ',
  'ต้องใช้ข้อมูล (1) และ (2) ร่วมกันจึงจะพอ',
  'ใช้ข้อมูล (1) และ (2) ร่วมกันแล้วก็ยังไม่พอ',
] as const;

/** Rank of a small matrix over the rationals, by fraction-free elimination. */
export function rank(matrix: readonly (readonly number[])[]): number {
  const m = matrix.map((r) => [...r]);
  let found = 0;
  for (let col = 0; col < (m[0]?.length ?? 0); col++) {
    const at = m.findIndex((r, i) => i >= found && r[col] !== 0);
    if (at < 0) continue;
    const pivot = m[at] as number[];
    [m[at], m[found]] = [m[found] as number[], pivot];
    for (let i = found + 1; i < m.length; i++) {
      const row = m[i] as number[], k = row[col] ?? 0, p = pivot[col] ?? 1;
      m[i] = row.map((v, j) => v * p - (pivot[j] ?? 0) * k);
    }
    found++;
  }
  return found;
}
/** A linear fact settles the asked quantity exactly when the question lies in the span of the facts. */
export const settles = (facts: number[][], asked: number[]): boolean => rank([...facts, asked]) === rank(facts);

interface LinearFact { text: string; row: number[] }

function sufficiency(rng: Rng, level: Level): Draft | null {
  const [a, b, c] = rng.shuffle(['แดง', 'ดำ', 'เขียว', 'ขาว', 'ฟ้า']) as [string, string, string];
  const [x, y, z] = [rng.int(8, 40), rng.int(8, 40), rng.int(8, 40)];
  if (x === y || y === z || x === z) return null;
  const total = x + y + z;
  const more = (p: string, q: string, d: number): string => `ลูกบอลสี${p}${d > 0 ? 'มากกว่า' : 'น้อยกว่า'}ลูกบอลสี${q} ${String(Math.abs(d))} ลูก`;
  const facts: LinearFact[] = [
    { text: `ลูกบอลสี${a}กับสี${b}รวมกัน ${String(x + y)} ลูก`, row: [1, 1, 0] },
    { text: more(a, b, x - y), row: [1, -1, 0] },
    { text: `มีลูกบอลสี${b} ${String(y)} ลูก`, row: [0, 1, 0] },
    { text: `มีลูกบอลสี${c} ${String(z)} ลูก`, row: [0, 0, 1] },
    { text: more(b, c, y - z), row: [0, 1, -1] },
    { text: `ลูกบอลสี${b}กับสี${c}รวมกัน ${String(y + z)} ลูก`, row: [0, 1, 1] },
    ...(x % y === 0 ? [{ text: `ลูกบอลสี${a}เป็น ${String(x / y)} เท่าของลูกบอลสี${b}`, row: [1, -x / y, 0] }] : []),
  ];
  const known = level >= 2;
  const base = known ? [[1, 1, 1]] : [];
  const asked = level >= 3 && rng.chance(0.4) ? { text: `ลูกบอลสี${a}มากกว่าสี${c}กี่ลูก`, row: [1, 0, -1] } : { text: `มีลูกบอลสี${a}กี่ลูก`, row: [1, 0, 0] };
  if (asked.row[2] === -1 && x <= z) return null;
  const [one, two] = rng.shuffle(facts) as [LinearFact, LinearFact];
  const s1 = settles([...base, one.row], asked.row), s2 = settles([...base, two.row], asked.row), both = settles([...base, one.row, two.row], asked.row);
  if (s1 && s2) return null;
  const key = s1 ? 0 : s2 ? 1 : both ? 2 : 3;
  // Aim for an even spread of the four answers.
  if (rng.next() > (key < 2 ? 0.9 : 0.35)) return null;
  const say = (ok: boolean): string => (ok ? 'หาคำตอบได้' : 'ยังมีคำตอบได้หลายค่า');
  return {
    pattern: `sufficiency.${['first', 'second', 'together', 'neither'][key] ?? ''}`,
    stem: `กล่องใบหนึ่งมีลูกบอลสี${a} สี${b} และสี${c}${known ? ` รวม ${String(total)} ลูก` : ''}\nคำถาม   ${asked.text}\nข้อมูล (1)   ${one.text}\nข้อมูล (2)   ${two.text}`,
    correct: SUFFICIENT[key], wrong: SUFFICIENT.filter((_, i) => i !== key),
    steps: [`ใช้ (1) อย่างเดียว: ${say(s1)}`, `ใช้ (2) อย่างเดียว: ${say(s2)}`, ...(key >= 2 ? [`ใช้ทั้งสองร่วมกัน: ${say(both)}`] : []), 'นับจำนวนตัวที่ยังไม่รู้กับจำนวนสมการที่ใช้ได้จริง ไม่ต้องคิดเลขจนจบ'],
    trap: 'ปิดข้อมูล (1) ให้มิดก่อนพิจารณาข้อมูล (2) ไม่อย่างนั้นจะเผลอใช้ร่วมกัน',
  };
}

export const quantityTemplates: Template[] = [
  { id: 'quantity', skill: 'quantity', levels: [1, 2, 3, 4], draw: compare, fixedOrder: COMPARE, retired: true },
  { id: 'sufficiency', skill: 'sufficiency', levels: [1, 2, 3], draw: sufficiency, fixedOrder: SUFFICIENT, retired: true },
];
