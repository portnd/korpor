import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { generateSet, questionKey, rebuild, TEMPLATES } from '../src/engine/generate.ts';
import { percentWork, polynomial, rangeOf, setsOf } from '../src/engine/generators/quantity-next.ts';
import type { Item, Level } from '../src/engine/item.ts';
import { at, evaluate, numbersIn } from './word-problems.ts';

const SEEDS = Array.from({ length: 150 }, (_, i) => i * 6007 + 13);
const ANSWERS = ['ปริมาณ ก มากกว่า', 'ปริมาณ ข มากกว่า', 'ปริมาณทั้งสองเท่ากัน', 'สรุปไม่ได้จากข้อมูลที่ให้'] as const;
const PLAN: readonly { id: string; level: Level; patterns: string[] }[] = [
  { id: 'quantity-2', level: 1, patterns: ['percent', 'product', 'units'] }, { id: 'quantity-2', level: 2, patterns: ['fraction', 'distance', 'unit-price', 'discount'] },
  { id: 'quantity-x', level: 3, patterns: ['variable', 'part', 'order'] }, { id: 'quantity-x', level: 4, patterns: ['square', 'square-product', 'multiples', 'average-unknown'] },
];
const items = (id: string, level: Level): Item[] => SEEDS.flatMap((s) => generateSet(id, level, s));

// ---------- a second solver: works from the printed lines only ----------

const UNIT: Readonly<Record<string, number>> = { เซนติเมตร: 1, เมตร: 100, กิโลเมตร: 100_000, กรัม: 1, ขีด: 100, กิโลกรัม: 1000, มิลลิลิตร: 1, ลิตร: 1000, วินาที: 1, นาที: 60, ชั่วโมง: 3600 };
/** The worth of one printed side that holds only numbers. */
function worth(side: string): number {
  const n = numbersIn(side), money = /^ราคา.+หลังลด/.test(side);
  if (money) return at(n, 1) * (1 - at(n, 0) / 100) * (1 - (n[2] ?? 0) / 100);
  if (/^\d+% ของ/.test(side)) return (at(n, 0) * at(n, 1)) / 100;
  if (side.startsWith('ราคารวมของ')) return at(n, 0) * at(n, 1);
  if (side.startsWith('ราคาต่อ')) return at(n, 1) / at(n, 0);
  if (side.startsWith('ระยะทางที่')) return ((at(n, 0) * at(n, 1)) / 60) * (UNIT['กิโลเมตร'] ?? NaN);
  const parts = [...side.matchAll(/([\d,.]+) (เซนติเมตร|เมตร|กิโลเมตร|กรัม|ขีด|กิโลกรัม|มิลลิลิตร|ลิตร|วินาที|นาที|ชั่วโมง)/g)];
  return parts.length > 0 ? parts.reduce((s, p) => s + Number((p[1] ?? '').replaceAll(',', '')) * (UNIT[p[2] ?? ''] ?? NaN), 0) : evaluate(side);
}
const range = (lo: number, hi: number): number[] => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
/** All whole numbers the opening line allows, as far out as 300. */
function domain(given: string): number[] {
  const n = (given.match(/−?\d+/g) ?? []).map((x) => Number(x.replace('−', '-')));
  if (given.includes('ตั้งแต่')) return range(at(n, 0), at(n, 1));
  if (given.includes('ติดลบก็ได้')) return range(-300, 300);
  if (given.includes('เต็มลบ')) return range(-300, -1);
  if (given.includes('ไม่น้อยกว่า')) return range(at(n, 0), 300);
  if (given.includes('มากกว่า')) return range(at(n, 0) + 1, 300);
  if (given.endsWith('เต็มบวก')) return range(1, 300);
  throw new Error(`cannot read "${given}"`);
}
/** Every list of `n` different whole numbers above zero that adds up to `total` and holds `fixed`; `tell` gets the rest of each. */
function lists(n: number, total: number, fixed: readonly number[], tell: (free: readonly number[]) => boolean): void {
  let done = false;
  const go = (free: number[], from: number, left: number): void => {
    const need = n - fixed.length - free.length;
    if (done) return;
    if (need === 0) { if (left === 0) done = tell(free); return; }
    for (let v = from; need === 1 ? v <= left : v * need + (need * (need - 1)) / 2 <= left; v++) { if (need === 1 && v < left) v = left; if (!fixed.includes(v)) go([...free, v], v + 1, left - v); }
  };
  go([], 1, total - fixed.reduce((s, x) => s + x, 0));
}
function solve(item: Item): number {
  const lines = item.stem.split('\n'), a = (lines.find((l) => l.startsWith('ปริมาณ ก')) ?? '').slice(11), b = (lines.find((l) => l.startsWith('ปริมาณ ข')) ?? '').slice(11), given = lines[0]?.startsWith('ปริมาณ') === true ? '' : lines[0] ?? '';
  const seen = new Set<number>(), note = (d: number): boolean => { seen.add(Math.abs(d) < 1e-9 ? 2 : d > 0 ? 0 : 1); return seen.size > 1; };
  if (given === '') note(worth(a) - worth(b));
  else if (given.startsWith('x ')) for (const x of domain(given)) note(evaluate(a, { x }) - evaluate(b, { x }));
  else if (given.startsWith('a และ b')) {
    const n = numbersIn(given), low = given.includes('ไม่น้อยกว่า') ? at(n, 0) : 1, by = given.includes(' อยู่ ') ? at(n, n.length - 1) : null;
    for (const y of range(low, low + 60)) for (const x of by === null ? range(y + 1, y + 200) : [y + by]) note(evaluate(a, { a: x, b: y }) - evaluate(b, { a: x, b: y }));
  } else if (given.includes('เฉลี่ย')) {
    const n = numbersIn(given), fixed = (/ โดย.*?(?:คือ|มี) (.+)$/.exec(given)?.[1] ?? '').match(/\d+/g)?.map(Number) ?? [], count = at(n, 0), other = at(numbersIn(b), 0);
    lists(count, count * at(n, 1), fixed, (free) => note((a.includes('น้อยที่สุด') ? Math.min(...free, ...fixed) : a.includes('มากที่สุด') ? Math.max(...free, ...fixed) : free.reduce((s, x) => s + x, 0)) - other));
  } else {
    const who = /^(นิด|แดง|เมย์|ก้อย|เอก|มาลี|เจน|ฝน).*?มากกว่า(นิด|แดง|เมย์|ก้อย|เอก|มาลี|เจน|ฝน)/.exec(given), [by = 0] = numbersIn(given), leads = given.includes('อย่างน้อย') ? range(by, by + 300) : given.includes('ไม่เกิน') ? range(1, by) : given.includes('ไม่รู้ว่ามากกว่ากี่') ? range(1, 300) : [by];
    if (who === null) throw new Error(`cannot read "${given}"`);
    const gets = (side: string, low: number, lead: number): number => { const first = side.includes(`ของ${who[1] ?? ''}`) || side.includes(`ที่${who[1] ?? ''}`), second = side.includes(`ของ${who[2] ?? ''}`) || side.includes(`ที่${who[2] ?? ''}`); if (first === second) throw new Error(side); return low + (first ? lead : 0) + at(numbersIn(side), 0); };
    for (const low of [1, 7, 50]) for (const lead of leads) note(gets(a, low, lead) - gets(b, low, lead));
  }
  return seen.size === 1 ? [...seen][0] ?? -1 : 3;
}

describe.each(PLAN)('$id level $level', ({ id, level, patterns }) => {
  it('has the key that a search from the printed words finds', () => {
    for (const item of items(id, level)) { expect(item.choices).toEqual([...ANSWERS]); expect(item.answer, `${item.ref}\n${item.stem}`).toBe(solve(item)); }
  }, 120_000);

  it('makes every pattern in many different questions, with the answers shared out', () => {
    const seen = new Map<string, { n: number; keys: Set<string>; hits: number[] }>();
    for (let s = 1; s <= patterns.length * 420; s++) for (const i of generateSet(id, level, s * 23 + 1)) {
      const r = seen.get(i.pattern) ?? { n: 0, keys: new Set<string>(), hits: [0, 0, 0, 0] }; seen.set(i.pattern, r);
      if (r.n === 300) continue;
      r.n += 1; r.keys.add(questionKey(i)); r.hits[i.answer] = (r.hits[i.answer] ?? 0) + 1;
    }
    expect([...seen.keys()].sort()).toEqual(patterns.map((p) => `quantity.${p}`).sort());
    const open = id === 'quantity-x', all = [0, 0, 0, 0];
    for (const [p, r] of seen) {
      expect(r.n, p).toBe(300); expect(r.keys.size, p).toBeGreaterThan(200);
      for (const [k, h] of r.hits.entries()) { all[k] = (all[k] ?? 0) + h; if (open || k < 3) { expect(h / r.n, `${p} ${r.hits.join('/')}`).toBeGreaterThan(open ? 0.15 : 0.24); expect(h / r.n, `${p} ${r.hits.join('/')}`).toBeLessThan(open ? 0.35 : 0.43); } else expect(h, p).toBe(0); }
    }
    for (const h of all) expect(h / all.reduce((x, y) => x + y, 0)).toBeLessThan(0.4);
  }, 120_000);

  it('gives every wrong choice its own reason with numbers, and steps to redo', () => {
    let sums = 0;
    for (const i of items(id, level)) {
      const why = (i.why ?? []).filter((_, n) => n !== i.answer), text = [i.stem, ...why, ...i.steps, i.trap ?? ''].join('\n');
      expect(why).toHaveLength(3); expect(new Set(why).size, i.ref).toBe(3);
      for (const w of why) expect(w, i.ref).toMatch(/\d/);
      expect(i.steps.length, i.ref).toBeGreaterThanOrEqual(2); expect(i.steps.length, i.ref).toBeLessThanOrEqual(5); expect(new Set(i.steps).size).toBe(i.steps.length);
      expect(text, i.ref).not.toMatch(/undefined|NaN|[–—]|ทำการ|\d\.\d{3}/);
      // Sums printed as "a × b = c" in the steps are true.
      for (const m of i.steps.join('\n').matchAll(/(?<![\d/.)%xab²] |[×÷+−/(] ?)(\d[\d,.]*(?: [×÷+−] [\d,.]+)+) = (\d[\d,.]*(?: [×÷+−] [\d,.]+)*)/g)) { sums += 1; expect(evaluate(m[1] ?? ''), `${i.ref} ${m[0]}`).toBeCloseTo(evaluate(m[2] ?? ''), 1); }
    }
    expect(sums).toBeGreaterThan(40);
  });

  it('is the same question for the same seed', () => { for (const i of items(id, level).slice(0, 20)) expect(rebuild(i.ref)).toEqual(i); });
});

describe('wording of the comparisons', () => {
  const drawn = (id: string, level: Level, pattern: string): Item[] => Array.from({ length: 1500 }, (_, s) => generateSet(id, level, s * 41 + 3)).flat().filter((i) => i.pattern === `quantity.${pattern}`);
  it('asks for the whole amount, never only for the part that was added', () => {
    const all = drawn('quantity-x', 3, 'order'); expect(all.length).toBeGreaterThan(400);
    for (const i of all) for (const side of i.stem.split('\n').filter((l) => l.startsWith('ปริมาณ'))) { expect(side, i.ref).toMatch(/ทั้งหมด.* เมื่อ\S+อีก \d+|^ปริมาณ [กข] {3}คะแนนสอบของ\S+ รวมกับคะแนนเก็บ \d+/); expect(side).not.toContain('หลัง'); }
  });
  it('sells packs of the sizes that shops have', () => {
    const all = drawn('quantity-2', 2, 'unit-price'); expect(all.length).toBeGreaterThan(300);
    for (const i of all) for (const m of i.stem.matchAll(/ของ(\S+) เมื่อซื้อแพ็ก (\d+)/g)) expect(m[1] === 'ไข่' ? [4, 6, 10, 12, 15, 30] : [2, 3, 4, 5, 6, 8, 10, 12, 20, 24, 30, 36], `${i.ref} ${m[0]}`).toContain(Number(m[2]));
  });
  it('says plainly that the members of a group differ', () => {
    for (const i of drawn('quantity-x', 4, 'average-unknown')) { expect(i.stem).not.toMatch(/ไม่มี\S+ไหนเท่ากัน|ไม่มีใครมี/); expect(i.stem).toMatch(/ไม่ซ้ำกัน|แต่ละ\S+ไม่เท่ากัน/); }
  });
});

describe('helpers', () => {
  it('works out a percent the way a person does', () => {
    expect(percentWork(25, 80)).toBe('25% คือหนึ่งในสี่ 80 ÷ 4 = 20'); expect(percentWork(30, 80)).toBe('10% ของ 80 คือ 8 ดังนั้น 30% คือ 8 × 3 = 24'); expect(percentWork(15, 60)).toBe('10% ของ 60 คือ 6 ดังนั้น 15% คือ 6 + 3 = 9');
  });
  it('writes a polynomial', () => { expect(polynomial([-4, 0, 1])).toBe('x² − 4'); expect(polynomial([1, -2, 1])).toBe('x² − 2x + 1'); expect(polynomial([0, 0, 0])).toBe('0'); expect(polynomial([3, -1, 0])).toBe('−x + 3'); });
  it('finds the least and largest value over a stretch of whole numbers', () => {
    expect(rangeOf([0, 1, 0], { lo: 2, hi: Infinity })).toEqual([2, Infinity]); expect(rangeOf([5, -1, 0], { lo: 1, hi: 4 })).toEqual([1, 4]);
    // x² − 3x is least between 1 and 2, where it is −2 at both.
    expect(rangeOf([0, -3, 1], { lo: -Infinity, hi: Infinity })).toEqual([-2, Infinity]); expect(rangeOf([7, 0, 0], { lo: -Infinity, hi: 3 })).toEqual([7, 7]);
  });
  it('lists every set of different whole numbers with a given total', () => {
    expect(setsOf(2, 7, [])).toEqual([[1, 6], [2, 5], [3, 4]]); expect(setsOf(2, 7, [2])).toEqual([[1, 6], [3, 4]]); expect(setsOf(3, 6, [])).toEqual([[1, 2, 3]]); expect(setsOf(3, 5, [])).toEqual([]);
  });
});

/** What the retired templates drew before this file existed, over 300 seeds each. */
const OLD: readonly (readonly [string, Level, string])[] = [
  ['quantity', 1, 'f44ad72f22b84f83d20a24bf5fce2e27e890c812cb6273f7773d72aec09c26d2'], ['quantity', 2, 'c7855d5af69722ff32bac40a88e25df7fd12d3afba9f2db544c8547d9d579626'], ['quantity', 3, '30fda579e6e6e18d388585e9d51d507522ae2790c8919f67891343cda32505fb'], ['quantity', 4, '76000479eda40eeda9fc780c71b1c9e6624df3fad4caab3a9630fd1345fcef0e'],
  ['sufficiency', 1, '653179d1f20f35528d631aa8617636b2fda997aa884fe6e37c6a0cc9d4c18205'], ['sufficiency', 2, 'd6c40fccf1e04912b466ce98d83ecfca7e24315d252372fd810e292ef4eb24ba'], ['sufficiency', 3, '936e8dee352c1a5f08d4a83dc66cc534f50846d8b24b1ce6d73be8b8f9949f47'],
  ['figure', 1, '1536847e2c453cb6e14e742e33d3020f98ca5dae47af6bf2120cd4baed92656c'], ['figure', 2, '655b2ff7eb1424f069a1b7ca7246bb4eea989479c633b2f05f4e7a502ea8cde7'], ['figure', 3, 'b6e5a87d9a9912e8c96f5c119b0479fb208910b4ea52adad0098df06c7fa093f'], ['figure', 4, '592e234e482b56a7e125149fb42572ab952a8d14aa55a19453cd756f12f06aaa'],
];
describe('questions already answered', () => {
  it.each(OLD)('%s level %i still opens exactly as it was', (id, level, print) => {
    const hash = createHash('sha256');
    for (let s = 1; s <= 300; s++) hash.update(JSON.stringify(generateSet(id, level, s)));
    expect(hash.digest('hex')).toBe(print); expect(TEMPLATES.find((t) => t.id === id)?.retired).toBe(true);
  });
});
