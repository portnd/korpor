import { formatNumber, type Draft, type Level, type Template } from '../item.ts';
import type { Rng } from '../rng.ts';

type Predictor = (terms: readonly number[]) => number | null;

const at = (list: readonly number[], i: number): number => {
  const v = list[i < 0 ? list.length + i : i];
  if (v === undefined) throw new RangeError(`index ${String(i)} outside series`);
  return v;
};
const diffs = (t: readonly number[]): number[] => t.slice(1).map((v, i) => v - at(t, i));
const same = (t: readonly number[]): boolean => t.every((v) => v === t[0]);

const arithmetic: Predictor = (t) => {
  const d = diffs(t);
  return d.length >= 2 && same(d) ? at(t, -1) + at(d, 0) : null;
};
const secondOrder: Predictor = (t) => {
  const next = diffs(t).length >= 3 ? arithmetic(diffs(t)) : null;
  return next === null ? null : at(t, -1) + next;
};
const thirdOrder: Predictor = (t) => {
  const next = diffs(t).length >= 4 ? secondOrder(diffs(t)) : null;
  return next === null ? null : at(t, -1) + next;
};
/** a(n+1) = k·a(n) + c with whole k; covers geometric series when c = 0. */
const linearStep: Predictor = (t) => {
  if (t.length < 4) return null;
  const [a, b, c] = [at(t, 0), at(t, 1), at(t, 2)];
  if (b === a) return null;
  const k = (c - b) / (b - a);
  if (!Number.isInteger(k) || k === 0) return null;
  const add = b - k * a;
  return t.slice(1).every((v, i) => v === k * at(t, i) + add) ? k * at(t, -1) + add : null;
};
const differenceGeometric: Predictor = (t) => {
  const d = diffs(t);
  if (d.length < 3 || at(d, 0) === 0) return null;
  const r = at(d, 1) / at(d, 0);
  if (!Number.isInteger(r) || r === 0) return null;
  return d.slice(1).every((v, i) => v === r * at(d, i)) ? at(t, -1) + r * at(d, -1) : null;
};
/** a(n+2) = a(n) + a(n+1) + c */
const additive: Predictor = (t) => {
  if (t.length < 5) return null;
  const c = at(t, 2) - at(t, 1) - at(t, 0);
  return t.slice(2).every((v, i) => v === at(t, i) + at(t, i + 1) + c)
    ? at(t, -1) + at(t, -2) + c
    : null;
};
/** Multipliers rise by one each step, with a constant added: ×k+c, ×(k+1)+c … */
const risingMultiplier: Predictor = (t) => {
  if (t.length < 5) return null;
  const hits = new Set<number>();
  for (let k = 1; k <= 5; k++) {
    const c = at(t, 1) - k * at(t, 0);
    if (Math.abs(c) > 12) continue;
    if (t.slice(1).every((v, i) => v === (k + i) * at(t, i) + c))
      hits.add((k + t.length - 1) * at(t, -1) + c);
  }
  return hits.size === 1 ? ([...hits][0] ?? null) : null;
};
/** Two operations taking turns: +a then ×b, or +a then −b. */
const alternating: Predictor = (t) => {
  if (t.length < 5) return null;
  type Op = { name: string; apply: (x: number) => number };
  const ops = (x: number, y: number): Op[] => {
    const out: Op[] = [{ name: `+${String(y - x)}`, apply: (n) => n + (y - x) }];
    if (x !== 0 && Number.isInteger(y / x) && y / x > 1)
      out.push({ name: `x${String(y / x)}`, apply: (n) => n * (y / x) });
    return out;
  };
  for (const f of ops(at(t, 0), at(t, 1)))
    for (const g of ops(at(t, 1), at(t, 2))) {
      const fits = t.slice(1).every((v, i) => v === (i % 2 === 0 ? f : g).apply(at(t, i)));
      if (fits) return ((t.length - 1) % 2 === 0 ? f : g).apply(at(t, -1));
    }
  return null;
};
const interleaved: Predictor = (t) => {
  if (t.length < 6) return null;
  // The next term belongs to the strand that starts at (length mod 2).
  const strand = t.filter((_, i) => i % 2 === t.length % 2);
  const other = t.filter((_, i) => i % 2 !== t.length % 2);
  const simple: Predictor = (s) => arithmetic(s) ?? (s.length >= 3 ? ratio(s) : null);
  return simple(other) === null ? null : simple(strand);
};
const ratio: Predictor = (t) => {
  if (t.length < 3 || t.includes(0)) return null;
  const r = at(t, 1) / at(t, 0);
  return Number.isInteger(r) && t.slice(1).every((v, i) => v === r * at(t, i)) ? at(t, -1) * r : null;
};

export const PREDICTORS: Record<string, Predictor> = {
  arithmetic, secondOrder, thirdOrder, linearStep, differenceGeometric,
  additive, risingMultiplier, alternating, interleaved,
};

/** Every value that some simple rule would justify as the next term. */
export function plausibleNext(terms: readonly number[]): Set<number> {
  const out = new Set<number>();
  for (const predict of Object.values(PREDICTORS)) {
    const v = predict(terms);
    if (v !== null) out.add(v);
  }
  return out;
}

interface Series { pattern: string; terms: number[]; steps: string[]; trap: string }
type Maker = (rng: Rng) => Series;

const build = (first: number[], length: number, next: (t: number[], i: number) => number): number[] => {
  const t = [...first];
  while (t.length < length) t.push(next(t, t.length));
  return t;
};
const signed = (n: number): string => (n >= 0 ? `+${formatNumber(n)}` : `−${formatNumber(-n)}`);
/** The same inside a sum: 50 + 6, 50 − 6. */
const plus = (n: number): string => `${n >= 0 ? '+' : '−'} ${formatNumber(Math.abs(n))}`;
const diffLine = (t: number[]): string => diffs(t).map(signed).join(', ');

const makers: Record<Level, Maker[]> = {
  1: [
    (r) => {
      const d = r.int(3, 14) * (r.chance(0.25) ? -1 : 1);
      const terms = build([d < 0 ? r.int(90, 140) : r.int(2, 30)], 6, (t) => at(t, -1) + d);
      return { pattern: 'series.arithmetic', terms, trap: 'ดูผลต่างแค่คู่แรกแล้วรีบตอบ ให้เช็กอย่างน้อย 3 ช่วง',
        steps: [`หาผลต่างของตัวที่ติดกัน: ${diffLine(terms.slice(0, -1))}`, `ผลต่างคงที่ ${signed(d)} จึงได้ ${formatNumber(at(terms, -2))} ${plus(d)} = ${formatNumber(at(terms, -1))}`] };
    },
    (r) => {
      const k = r.int(2, 3);
      const terms = build([r.int(2, 6)], 6, (t) => at(t, -1) * k);
      return { pattern: 'series.geometric', terms, trap: 'เมื่อตัวเลขโตเร็ว ให้ลองหารตัวที่ติดกันก่อนหาผลต่าง',
        steps: [`ตัวเลขโตเร็ว ลองหารตัวที่ติดกัน ได้ ${String(k)} เท่าทุกช่วง`, `${formatNumber(at(terms, -2))} × ${String(k)} = ${formatNumber(at(terms, -1))}`] };
    },
  ],
  2: [
    (r) => {
      const a = r.int(1, 6), b = r.int(2, 6);
      const terms = build([r.int(1, 20)], 6, (t, i) => at(t, -1) + a + b * (i - 1));
      return { pattern: 'series.second-order', terms, trap: 'ผลต่างชั้นแรกไม่เท่ากัน ไม่ได้แปลว่าไม่มีรูปแบบ ให้หาผลต่างอีกชั้น',
        steps: [`ผลต่างชั้นที่ 1: ${diffLine(terms.slice(0, -1))}`, `ผลต่างชั้นที่ 2 เพิ่มทีละ ${String(b)}`, `ผลต่างถัดไปคือ ${signed(at(diffs(terms), -1))} จึงได้ ${formatNumber(at(terms, -1))}`] };
    },
    (r) => {
      const k = r.int(2, 3), c = r.pick([-3, -2, -1, 1, 2, 3, 4, 5]);
      const terms = build([r.int(3, 7)], 6, (t) => at(t, -1) * k + c);
      return { pattern: 'series.multiply-add', terms, trap: 'หารแล้วเกือบลงตัว แปลว่าคูณแล้วบวกหรือลบอีกนิด',
        steps: [`ตัวถัดไป${c > 0 ? 'มากกว่า' : 'น้อยกว่า'} ${String(k)} เท่าของตัวเดิมอยู่ ${String(Math.abs(c))} ทุกครั้ง`, `กฎคือ × ${String(k)} แล้ว ${signed(c)}`, `${formatNumber(at(terms, -2))} × ${String(k)} ${plus(c)} = ${formatNumber(at(terms, -1))}`] };
    },
    (r) => {
      const d1 = r.int(2, 9), d2 = r.int(2, 9) * (r.chance(0.4) ? -1 : 1);
      const a = r.int(1, 15), b = r.int(40, 70);
      const terms = Array.from({ length: 8 }, (_, i) => (i % 2 === 0 ? a + d1 * (i / 2) : b + d2 * ((i - 1) / 2)));
      return { pattern: 'series.interleaved', terms, trap: 'ตัวเลขขึ้นลงสลับกัน มักเป็นอนุกรมซ้อน 2 ชุด',
        steps: ['ตัวเลขสลับมากน้อย ให้แยกเป็น 2 ชุด ตำแหน่งคี่กับตำแหน่งคู่', `ชุดคี่: ${terms.filter((_, i) => i % 2 === 0).join(', ')} (${signed(d1)})`, `ชุดคู่: ${terms.filter((_, i) => i % 2 === 1).slice(0, -1).join(', ')} (${signed(d2)})`, `ตัวที่ถามอยู่ชุดคู่ จึงได้ ${formatNumber(at(terms, -1))}`] };
    },
  ],
  3: [
    (r) => {
      const c = r.int(-2, 3);
      const terms = build([r.int(1, 6), r.int(3, 9)], 7, (t) => at(t, -1) + at(t, -2) + c);
      return { pattern: 'series.additive', terms, trap: 'ถ้าผลต่างหน้าตาคล้ายอนุกรมเดิม ให้ลองบวกสองตัวก่อนหน้า',
        steps: ['ลองบวกสองตัวที่อยู่ก่อนหน้า', c === 0 ? 'ผลบวกเท่ากับตัวถัดไปพอดี' : `ผลบวกต่างจากตัวถัดไป ${signed(c)} ทุกครั้ง`, `${formatNumber(at(terms, -3))} + ${formatNumber(at(terms, -2))}${c === 0 ? '' : ` ${plus(c)}`} = ${formatNumber(at(terms, -1))}`] };
    },
    (r) => {
      const a = r.int(2, 9), k = r.int(2, 3);
      const terms = build([r.int(2, 8)], 7, (t, i) => (i % 2 === 1 ? at(t, -1) + a : at(t, -1) * k));
      return { pattern: 'series.alternating', terms, trap: 'กฎอาจมีสองขั้นสลับกัน เช็กช่วงที่ 1, 3, 5 แยกจากช่วงที่ 2, 4',
        steps: [`ช่วงที่ 1, 3, 5 เพิ่มขึ้น ${String(a)} เท่ากัน`, `ช่วงที่ 2, 4 คูณ ${String(k)} เท่ากัน`, `ช่วงถัดไปต้องคูณ ${String(k)}: ${formatNumber(at(terms, -2))} × ${String(k)} = ${formatNumber(at(terms, -1))}`] };
    },
    (r) => {
      const k = r.int(2, 3), d = r.int(1, 5);
      const terms = build([r.int(1, 15)], 6, (t, i) => at(t, -1) + d * k ** (i - 1));
      return { pattern: 'series.difference-geometric', terms, trap: 'ผลต่างอาจโตแบบคูณ ไม่ใช่แบบบวก',
        steps: [`ผลต่าง: ${diffLine(terms.slice(0, -1))}`, `ผลต่างแต่ละช่วงเป็น ${String(k)} เท่าของช่วงก่อนหน้า ช่วงถัดไปคือ ${signed(at(diffs(terms), -1))}`, `${formatNumber(at(terms, -2))} ${plus(at(diffs(terms), -1))} = ${formatNumber(at(terms, -1))}`] };
    },
  ],
  4: [
    (r) => {
      const c = r.int(-3, 6), s = r.int(1, 3);
      const terms = Array.from({ length: 6 }, (_, i) => (i + s) ** 3 + c);
      return { pattern: 'series.cubes', terms, trap: 'จำกำลังสามของ 1 ถึง 10 ไว้ จะเห็นรูปแบบเร็วกว่าหาผลต่างหลายชั้น',
        steps: [`เทียบกับกำลังสาม: ${terms.slice(0, -1).map((_, i) => `${String(i + s)}³=${formatNumber((i + s) ** 3)}`).join(', ')}`, c === 0 ? 'ทุกตัวเป็นกำลังสามพอดี' : `ทุกตัวต่างจากกำลังสาม ${signed(c)}`, `ตัวถัดไปคือ ${String(s + 5)}³${c === 0 ? '' : ` ${plus(c)}`} = ${formatNumber(at(terms, -1))}`] };
    },
    (r) => {
      const c = r.pick([-1, 1, 2, 3]), k = r.int(1, 2);
      const terms = build([r.int(2, 5)], 6, (t, i) => at(t, -1) * (k + i - 1) + c);
      return { pattern: 'series.rising-multiplier', terms, trap: 'ตัวคูณเองก็เปลี่ยนได้ ลองคูณ 2, 3, 4 ไล่ไป',
        steps: ['หารตัวที่ติดกันดู ได้มากขึ้นทีละประมาณ 1', `กฎคือ × ${String(k)}, × ${String(k + 1)}, × ${String(k + 2)} … แล้ว ${signed(c)} ทุกครั้ง`, `${formatNumber(at(terms, -2))} × ${String(k + 4)} ${plus(c)} = ${formatNumber(at(terms, -1))}`] };
    },
  ],
  5: [
    (r) => {
      const a = r.int(1, 4), b = r.int(1, 4), c = r.int(1, 3);
      const d = build([a], 6, (t, i) => at(t, -1) + b + c * (i - 1));
      const terms = build([r.int(1, 12)], 7, (t, i) => at(t, -1) + at(d, i - 1));
      const shown = terms.slice(0, -1);
      return { pattern: 'series.third-order', terms, trap: 'หาผลต่างสองชั้นแล้วยังไม่คงที่ ให้ไปต่อชั้นที่สาม อย่าเพิ่งทิ้งข้อ',
        steps: [`ผลต่างชั้นที่ 1: ${diffLine(shown)}`, `ผลต่างชั้นที่ 2: ${diffLine(diffs(shown))}`, `ผลต่างชั้นที่ 3 คงที่ ${signed(c)}`, `ไล่กลับขึ้นมา ผลต่างถัดไปคือ ${signed(at(diffs(terms), -1))} จึงได้ ${formatNumber(at(terms, -1))}`] };
    },
    (r) => {
      const k = r.int(2, 3), d = r.int(3, 11);
      const a = r.int(2, 5), b = r.int(20, 60);
      const terms = Array.from({ length: 9 }, (_, i) => (i % 2 === 0 ? a * k ** (i / 2) : b - d * ((i - 1) / 2)));
      return { pattern: 'series.interleaved-mixed', terms, trap: 'อนุกรมซ้อนสองชุดไม่จำเป็นต้องใช้กฎชนิดเดียวกัน',
        steps: ['แยกเป็น 2 ชุด ตำแหน่งคี่กับตำแหน่งคู่', `ชุดคี่คูณ ${String(k)}: ${terms.filter((_, i) => i % 2 === 0).slice(0, -1).join(', ')}`, `ชุดคู่ลดทีละ ${String(d)}: ${terms.filter((_, i) => i % 2 === 1).join(', ')}`, `ตัวที่ถามอยู่ชุดคี่ จึงได้ ${formatNumber(at(terms, -3))} × ${String(k)} = ${formatNumber(at(terms, -1))}`] };
    },
  ],
};

function draw(rng: Rng, level: Level): Draft | null {
  const s = rng.pick(makers[level])(rng);
  const shown = s.terms.slice(0, -1);
  const answer = at(s.terms, -1);
  if (Math.abs(answer) > 9999 || new Set(s.terms).size < s.terms.length - 1) return null;
  // Refuse a series that another simple rule would continue differently.
  const rivals = plausibleNext(shown);
  if (!rivals.has(answer) || rivals.size > 1) return null;

  const last = at(shown, -1);
  const d = diffs(shown);
  const step = Math.max(1, Math.abs(at(diffs(s.terms), -1) - at(d, -1)));
  const candidates = [last + at(d, -1), answer + step, answer - step, answer + 2, answer - 2, answer + 10, answer - 10, answer + 1];
  const wrong = [...new Set(candidates)].filter((v) => v !== answer && (v > 0 || answer < 0)).slice(0, 3);
  if (wrong.length < 3) return null;
  return {
    pattern: s.pattern,
    stem: `จำนวนถัดไปคือข้อใด\n${shown.map(formatNumber).join('   ')}   …`,
    correct: formatNumber(answer),
    wrong: wrong.map(formatNumber),
    steps: s.steps,
    trap: s.trap,
  };
}

export const seriesTemplates: Template[] = [{ id: 'series', skill: 'series', levels: [1, 2, 3, 4, 5], draw, retired: true }];
