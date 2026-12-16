import { describe, expect, it } from 'vitest';
import { mathPercentMoreTemplates } from '../src/engine/generators/math-percent-more.ts';
import { about, gcd, lcm, n, pickSlips, ratioText, reduced, weight } from '../src/engine/generators/problem.ts';
import { createRng } from '../src/engine/rng.ts';
import { at, checkTemplates, numbersIn, sharesIn, type Solver } from './word-problems.ts';

/** The question is what follows the last number that is not part of it. */
const asks = (stem: string, words: RegExp): boolean => words.test(stem.slice(Math.max(...[...stem.matchAll(/[\d%]/g)].map((m) => m.index), 0)));
const OTHER_PART = /ยังไม่ได้อ่าน|เหลือ|เป็นผู้ชาย|ยังต้องซ่อม|ต้องเติม|ไม่ได้ปลูกผัก|ยังรับได้|ทำผิด/;
const share = (s: string): number => at(sharesIn(s), 0);
/** Numbers left once the shares are taken out. */
const amounts = (s: string): number[] => numbersIn(s.replace(/ร้อยละ \d+(?:\.\d+)?|\d+(?:\.\d+)?%|\d+\/\d+/g, ' '));

const solvers: Record<string, Solver> = {
  'math.part-of': (s) => {
    const a = amounts(s);
    if (sharesIn(s).length === 0) {
      const [whole, part] = [at(a, 0), at(a, 1)], wanted = (asks(s, OTHER_PART) ? whole - part : part) / whole;
      return s.includes('เศษส่วน') ? wanted : wanted * 100;
    }
    if (/คิดเป็น \d/.test(s)) return at(a, 0) / share(s);
    return at(a, 0) * (asks(s, OTHER_PART) ? 1 - share(s) : share(s));
  },
  'math.raise': (s) => {
    const base = at(amounts(s), 0), change = base * share(s), up = /ให้ได้กำไร|เพิ่มขึ้น|เพิ่มอีก|ยังไม่รวมภาษี|ขึ้นค่าเช่า|มากขึ้น/.test(s);
    if (asks(s, /กำไรกี่|ได้เพิ่ม|ค่าบริการเป็น|ภาษีเป็น|เพิ่มขึ้นกี่|จ่ายเพิ่ม|มากกว่าปีก่อน|ขาดทุนกี่|น้อยลงกี่|ได้ลดกี่|ประหยัด|ลดลงกี่|ตัดงบไป/)) return change;
    return up ? base + change : base - change;
  },
  'math.profit-rate': (s) => {
    const a = numbersIn(s), lost = /(?:แตก|เน่า|ตาย|แจกฟรี|ขายไม่ได้) (\d+)/.exec(s);
    let cost: number, back: number;
    if (/มาขาย \d+ ตัว|(?:มา|มาขาย) \d+ (?:ฟอง|ใบ|กิโลกรัม|ต้น|เล่ม|ตัว)/.test(s)) {
      cost = s.includes('เป็นเงินรวม') ? at(a, 1) : at(a, 0) * at(a, 1);
      back = s.includes('แรก') ? at(a, 2) * at(a, 3) + (at(a, 0) - at(a, 2)) * at(a, 4) : (at(a, 0) - Number(lost?.[1] ?? 0)) * at(a, a.length - 1);
    } else { cost = a.slice(0, -1).reduce((x, y) => x + y, 0); back = at(a, a.length - 1); }
    if (s.includes('กำไรทั้งหมดกี่บาท')) return back - cost;
    const rate = (100 * (back - cost)) / cost;
    return s.includes('กำไรหรือขาดทุน') ? rate : s.includes('ขาดทุนร้อยละ') ? -rate : rate;
  },
  'math.before': (s) => {
    const a = amounts(s), up = /รวมภาษี|ขึ้นเงินเดือน|มากกว่า|ขึ้นค่าเช่า|ค่าบริการเพิ่ม|เพิ่มขึ้น/.test(s), counted = s.includes('ราคาก่อนภาษี') && a.length === 2;
    const now = at(a, a.length - 1), before = now / (1 + (up ? 1 : -1) * share(s));
    if (counted) return before / at(a, 0);
    return asks(s, /เป็นภาษี|ได้เพิ่ม|มากกว่า|จ่ายเพิ่ม|ค่าบริการเป็น|เพิ่มขึ้นจาก|ลดราคาไป|หายไป|ถูกหักไป|น้อยกว่า|ใช้น้ำไป|อ่านไปแล้ว/) ? Math.abs(now - before) : before;
  },
  'math.return': (s) => {
    const p = share(s), told = s.slice(0, s.search(/ร้อยละ \d|\d+%/)), up = /ขึ้น *$|ขึ้นราคา|ขึ้นค่าเช่า|เพิ่มความกว้าง/.test(told), after = up ? 1 + p : 1 - p;
    if (!/เปอร์เซ็นต์|ร้อยละเท่าไร/.test(s)) return at(amounts(s), 0) / after;
    if (s.includes('หรือลดลง')) return 100 * (1 / after - 1);
    return 100 * Math.abs(1 - after) / after;
  },
  'math.remainder': (s) => {
    const shares = sharesIn(s), a = amounts(s), every = /แต่ละ/.test(s), words = ['สอง', 'สาม', 'สี่'];
    const rounds = every ? Number(/ครบ (\d)/.exec(s)?.[1] ?? words.findIndex((w) => s.includes(`ที่${w}`)) + 2) : shares.length;
    const list = every ? Array.from({ length: rounds }, () => at(shares, 0)) : shares;
    // Each share is followed by the word that says what it is taken from.
    const from = s.split(/(?:ร้อยละ )?[\d.]+%|\d+\/\d+/).slice(1).map((x) => /^ ของ\S*ที่เหลือ/.test(x));
    let left = 1, last = 0;
    for (const [i, x] of list.entries()) { last = x * ((every ? true : from[i]) ? left : 1); left -= last; }
    if (asks(s, /เดิม|มีกี่หน้า|ได้เงินเดือนกี่|แปลงนี้มีกี่|นี้ได้งบกี่/)) return at(a, a.length - 1) / left;
    const start = at(a, 0);
    if (asks(s, /(?:ที่สอง|ที่สาม|ที่สี่)\S*ไปกี่/)) return start * last;
    return start * (asks(s, /เหลือ/) ? left : 1 - left);
  },
  'math.interest-find': (s) => {
    const a = amounts(s), P = at(a, 0), all = /รวมดอกเบี้ย|พร้อมดอกเบี้ย|กับดอกเบี้ย/.test(s);
    if (s.includes('เดือน')) { const i = (P * share(s) * at(a, 1)) / 12; return all ? P + i : i; }
    if (s.includes('อัตราดอกเบี้ยร้อยละเท่าไร')) return (100 * (all ? at(a, 2) - P : at(a, 2))) / P / at(a, 1);
    if (s.includes('กี่ปี')) return (all ? at(a, 1) - P : at(a, 1)) / (P * share(s));
    const years = at(a, 0), money = at(a, 1);
    return all ? money / (1 + share(s) * years) : money / (share(s) * years);
  },
};

describe('percent, profit, interest: the added templates', () => {
  checkTemplates(mathPercentMoreTemplates, solvers, {
    'math.part-of': { 1: ['math.part-of-amount', 'math.part-of-percent'], 2: ['math.part-of-amount', 'math.part-of-percent', 'math.part-of-fraction', 'math.part-of-whole'] },
    'math.raise': { 1: ['math.raise-up', 'math.raise-down', 'math.raise-amount'], 2: ['math.raise-up', 'math.raise-down', 'math.raise-amount'] },
    'math.profit-rate': { 2: ['math.profit-one', 'math.profit-baht'], 3: ['math.profit-one', 'math.profit-lot'] },
    'math.before': { 2: ['math.before-rise', 'math.before-fall'], 3: ['math.before-rise', 'math.before-fall', 'math.before-amount', 'math.before-unit'] },
    'math.return': { 3: ['math.return-up', 'math.return-amount'], 4: ['math.return-up', 'math.return-down', 'math.return-buys'] },
    'math.remainder': { 3: ['math.remainder-rest', 'math.remainder-all'], 4: ['math.remainder-rest', 'math.remainder-all', 'math.remainder-start', 'math.remainder-whole'] },
    'math.interest-find': { 3: ['math.interest-rate', 'math.interest-years', 'math.interest-principal', 'math.interest-months'] },
  });
});

describe('the word-problem kit', () => {
  it('prints numbers exactly or refuses', () => {
    expect(n(1234.5)).toBe('1,234.5');
    expect(n(0.1 + 0.2)).toBe('0.3');
    expect(() => n(1 / 3)).toThrow();
    expect(about(50 / 3)).toBe('ประมาณ 16.67');
    expect(about(16)).toBe('16');
  });
  it('reduces fractions and ratios', () => {
    expect(gcd(12, 18)).toBe(6);
    expect(lcm(4, 6)).toBe(12);
    expect(reduced(15, 60)).toBe('1/4');
    expect(ratioText(18, 12)).toBe('3 : 2');
  });
  it('counts the digits that matter by hand', () => {
    expect([4800, 480, 48, 4.8, 1001].map(weight)).toEqual([2, 2, 2, 2, 4]);
  });
  it('keeps the first believable mistake, and moves the key through the order', () => {
    const slips = [1, 5, 8, 12, 15, 20, 500].map((value) => ({ value, why: String(value) })), rng = createRng(5), ranks = new Set<number>();
    for (let i = 0; i < 200; i++) {
      const got = pickSlips(rng, { value: 10, slips: [{ value: 8, why: 'first' }, { value: 10, why: 'key' }, ...slips] }) ?? [];
      expect(got).toHaveLength(3);
      expect(got[0]).toEqual({ value: 8, why: 'first' });
      expect(new Set(got.map((s) => s.value)).size).toBe(3);
      expect(got.some((s) => s.value === 10 || s.value === 500)).toBe(false);
      ranks.add(got.filter((s) => s.value < 10).length);
    }
    expect(ranks).toEqual(new Set([1, 2, 3]));
  });
  it('refuses a question without three mistakes', () => {
    expect(pickSlips(createRng(1), { value: 10, slips: [{ value: 8, why: '' }, { value: 8.2, why: '' }, { value: 12, why: '' }] })).toBeNull();
    expect(pickSlips(createRng(1), { value: 10, apart: 2, slips: [{ value: 8, why: '' }, { value: 9, why: '' }, { value: 12, why: '' }] })).toBeNull();
  });
});
