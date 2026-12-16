import { describe, expect, it } from 'vitest';
import { generateSet } from '../src/engine/generate.ts';
import { amount, f, settle } from '../src/engine/generators/table-kit.ts';
import { nearest, ordered } from '../src/engine/generators/table-more.ts';
import { INSIDE, Nest, nestSheet, nestShare } from '../src/engine/generators/table-nest.ts';
import { chunk, inPairs } from '../src/engine/generators/table-next.ts';
import { NESTED } from '../src/engine/generators/table-scenes.ts';
import type { Item, Level, Table } from '../src/engine/item.ts';
import { createRng } from '../src/engine/rng.ts';
import { add, named, numeral } from './table-reader.ts';

/** The explanations walk the way the lessons teach it, and the questions ask what the lessons taught. */
const IDS: [string, Level][] = [['table-2', 1], ['table-2', 2], ['table-2', 3], ['table-2', 4], ['table-monthly', 3], ['table-big', 3], ['table-ratio', 3], ['table-missing', 3], ['table-missing', 4], ['table-statement', 4]];
const all = IDS.flatMap(([id, level]) => Array.from({ length: 500 }, (_, s) => generateSet(id, level, s * 17 + 2)).flat());
const of = (pattern: string): Item[] => all.filter((q) => q.pattern === pattern);
const tableOf = (q: Item): Table => { const t = q.stimulus?.table; if (t === undefined) throw new Error('no table'); return t; };
const keyOf = (q: Item): string => q.choices[q.answer] ?? '', values = (q: Item): number[] => q.choices.map(numeral);
const told = (q: Item): string[] => [...q.steps, q.trap, ...(q.why ?? [])].map((t) => t ?? '');

describe('every explanation', () => {
  it('counts people, cars and baht in whole units', () => {
    const units = [...new Set(all.map((q) => tableOf(q).unit))], half = new RegExp(`\\d\\.\\d+ (?:${units.join('|')})`);
    for (const q of all) for (const t of told(q)) {
      expect(t, q.ref).not.toMatch(/\d,\d{3}\.\d/);
      // Percents, parts of 100 and "times" may have decimals; "24.3 คน" stands only where a reason says that 24.3 is not a number of people.
      if (!/เป็นร้อยละ/.test(t)) expect(t, q.ref).not.toMatch(half);
    }
    expect(amount(1132783.5)).toBe('ประมาณ 1,132,784'); expect(amount(845.3)).toBe('ประมาณ 845'); expect(amount(845)).toBe('845');
  });
  it('never puts a comma after a number', () => { for (const q of all) for (const t of told(q)) expect(t, q.ref).not.toMatch(/\d,(?!\d)/); });
});

describe('a balance question', () => {
  it('works out a cell only where the table has a "?", and only a cell the question needs', () => {
    let read = 0, filled = 0;
    for (const q of of('table.balance').filter((x) => x.level === 4)) {
      const t = tableOf(q), asked = [...q.stem.matchAll(/ปี (\d{4})/g)].map((m) => m[1]), used = q.steps.slice(0, 2);
      const columns = used.map((s) => /อ่านแถวปี \d{4} ช่อง(\S+) ได้/.exec(s)?.[1] ?? /ช่อง(\S+?)จึงเป็น/.exec(s)?.[1] ?? '');
      expect(new Set(columns).size, q.steps.join(' / ')).toBe(1);
      for (const [i, s] of used.entries()) {
        const year = /แถวปี (\d{4})/.exec(s)?.[1], cell = t.rows.find((r) => r[0] === year)?.[t.head.indexOf(columns[i] ?? '')];
        expect(asked, q.ref).toContain(year);
        expect(s.includes('จึงเป็น'), `${q.ref} ${s}`).toBe(cell === '?');
        if (cell === '?') filled++; else read++;
      }
    }
    expect(read).toBeGreaterThan(50); expect(filled).toBeGreaterThan(50);
  });
  it('asks first which side is larger, then adds or takes away', () => {
    for (const q of of('table.balance').filter((x) => x.level === 3 && x.steps.length === 4)) {
      const add = q.steps[2]?.includes('มากกว่า ต้องบวก') === true;
      expect(q.steps[2], q.ref).toMatch(/มากกว่า ต้องบวก|น้อยกว่า ต้องลบ/);
      expect(q.steps[3], q.ref).toMatch(add ? /^[\d,]+ \+ / : /^[\d,]+ − /);
    }
  });
});

describe('a percentage forwards and backwards', () => {
  it('goes forward with a part added or taken away, and back with a division', () => {
    for (const q of of('table.forward')) { const p = /ได้ (−?)[\d.]+% แปลว่า/.exec(q.steps[0] ?? '')?.[1]; if (q.steps[2]?.includes('ต้อง') === true) expect(q.steps[2], q.ref).toContain(p === '−' ? 'ลดลง ต้องลบ' : 'เพิ่มขึ้น ต้องบวก'); }
    for (const q of of('table.back')) expect(q.steps.join('\n'), q.ref).toMatch(/หารหา 1 ส่วน แล้วคูณ .*: [\d,]+ ÷ [\d.]+ × [\d.]+ ได้/);
  });
  it('says of a fallen row that it is out, and gives it no rate', () => {
    let fell = 0;
    for (const q of of('table.fastest-growth')) for (const l of q.steps.flatMap((s) => s.split('\n'))) {
      const [, a = '', b = ''] = /จาก ([\d,]+) (?:เป็น|เหลือ) ([\d,]+)/.exec(l) ?? [];
      if (a === '') continue;
      if (numeral(b) < numeral(a)) { fell++; expect(l, q.ref).toMatch(/แถวนี้ลดลง จึงไม่ใช่คำตอบ$/); expect(l).not.toContain('%'); } else expect(l, q.ref).toContain('%');
    }
    expect(fell).toBeGreaterThan(50);
  });
});

describe('a difference of large numbers', () => {
  it('is rounded to thousands, and taken away in full only when two choices lie within 3 thousand', () => {
    const met = { sure: 0, full: 0, exact: 0 };
    for (let seed = 1; seed <= 3600; seed++) for (const q of generateSet('table-big', 3, seed).filter((x) => x.pattern === 'table.big-difference')) {
      const [, cut = '', got = '', full] = q.steps, v = values(q), key = numeral(keyOf(q));
      if (!q.stem.includes('ประมาณ')) {
        met.exact++;
        expect(cut, q.ref).toBe('โจทย์ไม่มีคำว่าประมาณ จึงไม่ปัด ต้องลบเต็มทุกหลัก'); expect(got, q.ref).toContain(`= ${f(key)} `); expect(q.trap, q.ref).not.toMatch(/ปัด(เป็น|ทุก)/);
        continue;
      }
      // The learner's own walk: the thousands that are printed, added and taken away, then the choices.
      const parts = [...cut.matchAll(/([\d,]+) เหลือ ([\d,]+)/g)].map((m) => [numeral(m[1] ?? ''), numeral(m[2] ?? '')] as const);
      for (const [n, t] of parts) expect(t, q.ref).toBe(Math.round(n / 1000));
      const walk = (k: 0 | 1): number => parts.reduce((all, p, at) => (at === parts.length - 1 ? all - p[k] : all + p[k]), 0);
      const t = walk(1) * 1000, close = v.filter((x) => Math.abs(x - t) <= 3000).length, near = (x: number): number | undefined => v.toSorted((a, b) => Math.abs(a - x) - Math.abs(b - x))[0];
      expect(got, q.ref).toContain(`= ${f(walk(1))} พัน คือ ${f(t)}`);
      if (close > 1) {
        met.full++;
        expect(got, q.ref).toContain('อยู่ในระยะ 3 พันทั้งคู่ จึงต้องลบเต็มทุกหลัก');
        expect(full, q.ref).toContain(`= ${f(walk(0))} `); expect(near(walk(0)), q.ref).toBe(key);
      } else {
        met.sure++;
        expect(got, q.ref).toMatch(/ตัวเลือกที่ใกล้ที่สุดคือ .* ห่างเกิน 3 พัน ตอบได้เลย/); expect(full, q.ref).toBeUndefined(); expect(near(t), q.ref).toBe(key);
      }
    }
    expect(met.sure).toBeGreaterThan(1000); expect(met.full).toBeGreaterThan(50); expect(met.exact).toBeGreaterThan(5);
  });
  it('knows when the nearest choice is sure', () => {
    expect(nearest(12000, [7850, 11900, 12900, 129200])).toEqual({ first: 11900, second: 12900, sure: false });
    expect(nearest(12000, [1290, 12900, 38000, 129200])).toEqual({ first: 12900, second: 1290, sure: true });
    expect(nearest(10000, [10600, 13000]).sure).toBe(false); expect(nearest(10000, [10600, 13001]).sure).toBe(true);
  });
});

describe('a statement with "ประมาณ"', () => {
  /** The true value of what a statement says, from the table alone. */
  const truth = (t: Table, text: string): number => {
    const names = t.rows.map((r) => r[0] ?? ''), rows = t.rows.map((r) => r.slice(1).map(numeral)), [r = -1, o = -1] = named(text, names), years = [...text.matchAll(/ปี (\d{4})/g)].map((m) => t.head.indexOf(m[1] ?? '') - 1), [c = -1, d = -1] = years;
    const v = (x: number, y: number): number => rows[x]?.[y] ?? NaN, row = rows[r] ?? [];
    if (text.includes('เดือนละ')) return v(r, c) / 12;
    if (text.includes('ปีละ')) return add(row) / row.length;
    if (text.includes('เท่าของ')) return v(r, c) / v(o, c);
    if (text.includes('คิดเป็น')) return (100 * v(r, c)) / add(rows.map((x) => x[c] ?? NaN));
    return text.includes('ร้อยละ') ? (100 * Math.abs(v(r, c) - v(r, d))) / v(r, d) : v(r, c) - v(o, c);
  };
  it('is clearly right or clearly wrong: within a point, or off by six points and a quarter', () => {
    const met = { right: 0, wrong: 0, points: 0 };
    for (let seed = 1; seed <= 3000; seed++) for (const q of generateSet('table-statement', 4, seed)) for (const [i, c] of q.choices.entries()) {
      if (!c.includes('ประมาณ')) continue;
      const right = (i === q.answer) === (q.pattern === 'table.statement-right'), said = numeral(/ประมาณ ?(?:ร้อยละ )?([\d,.]+)/.exec(c)?.[1] ?? ''), is = truth(tableOf(q), c), off = Math.abs(said - is), where = `${q.ref} ${c} (${is.toFixed(2)})`;
      if (right) { met.right++; if (c.includes('ร้อยละ')) expect(off, where).toBeLessThanOrEqual(1); else expect(off / is, where).toBeLessThan(0.025); continue; }
      met.wrong++;
      expect(off / is, where).toBeGreaterThanOrEqual(0.25);
      if (c.includes('ร้อยละ')) { met.points++; expect(off, where).toBeGreaterThanOrEqual(6); }
    }
    expect(met.right).toBeGreaterThan(3000); expect(met.wrong).toBeGreaterThan(3000); expect(met.points).toBeGreaterThan(500);
  });
});

describe('how many times', () => {
  it('is below 1 in a fair part of the questions, just when the row asked about is the smaller', () => {
    const list = of('table.times'), low = list.filter((q) => numeral(keyOf(q)) < 1);
    expect(low.length / list.length).toBeGreaterThan(0.2); expect(low.length / list.length).toBeLessThan(0.5);
    for (const q of list) { const [, a = '', b = ''] = /^([\d,]+) ÷ ([\d,]+)/.exec(q.steps.at(-1) ?? '') ?? []; expect(numeral(a) < numeral(b), q.ref).toBe(numeral(keyOf(q)) < 1); }
    const offered = (below: boolean): number => list.filter((q) => numeral(keyOf(q)) < 1 === below && values(q).some((v, i) => i !== q.answer && v < 1 === !below)).length;
    expect(offered(true)).toBeGreaterThan(50); expect(offered(false)).toBeGreaterThan(50);
  });
});

describe('a ratio', () => {
  const parts = (c: string): number[] => c.split(' : ').map(Number);
  it('has two wrong choices or more in the right order of size', () => {
    for (const q of of('table.ratio')) expect(q.choices.filter((c, i) => i !== q.answer && ordered(parts(c), parts(keyOf(q)))).length, q.choices.join(' | ')).toBeGreaterThanOrEqual(2);
  });
  it('tells the order of size', () => { expect(ordered([1, 2, 3], [2, 5, 7])).toBe(true); expect(ordered([1, 3, 2], [2, 5, 7])).toBe(false); expect(ordered([2, 2], [2, 3])).toBe(false); });
});

describe('a share of the years', () => {
  it('runs from a fifth to three quarters, for one year or for a few together', () => {
    const keys = all.filter((q) => q.stem.includes('รวมทุกปีในตาราง')).map((q) => ({ v: numeral(keyOf(q)), many: q.stem.includes('รวมกัน คิดเป็น') }));
    const part = (test: (v: number) => boolean): number => keys.filter(({ v }) => test(v)).length / keys.length;
    expect(part((v) => v < 41)).toBeGreaterThan(0.25); expect(part((v) => v >= 41)).toBeGreaterThan(0.25); expect(part((v) => v >= 65)).toBeGreaterThan(0.1);
    for (const { v, many } of keys) if (v > 41) expect(many).toBe(true);
  });
});

describe('a difference of totals', () => {
  it('is worked out row by row or year by year, and never by adding two long columns', () => {
    const met = { hundreds: 0, thousands: 0, exact: 0 };
    for (const q of of('table.total-difference')) {
      const text = q.steps.join('\n'), foot = tableOf(q).total !== undefined && text.startsWith('แถวรวมทั้งหมด');
      expect(text, q.ref).toMatch(foot ? /^แถวรวมทั้งหมด บอกว่าปี/ : /^(ลบเต็ม|ปัดเป็นหลักพัน แล้วลบ)ทีละ(แถว|ปี)/);
      const long = [...text.matchAll(/([\d,]+) ไป ([\d,]+) (?:ปัดเหลือ|เพิ่ม|ลด|มากกว่า|น้อยกว่า|เท่ากัน)/g)].some((m) => [m[1], m[2]].some((x) => numeral(x ?? '') >= 100_000));
      // Five digits are added in hundreds, six in thousands, and a question without "ประมาณ" is never rounded.
      if (text.includes('ร้อย คือ')) { met.hundreds++; expect(long, q.ref).toBe(false); }
      if (text.includes('พัน คือ')) { met.thousands++; expect(long, q.ref).toBe(true); }
      if (!q.stem.includes('ประมาณ')) { met.exact++; expect(text, q.ref).not.toContain('ปัด'); }
      for (const m of text.matchAll(/([\d,]+) ไป ([\d,]+) ปัดเหลือ ([\d,]+) ไป ([\d,]+) (เพิ่ม|ลด|มากกว่า|น้อยกว่า) ([\d,]+) พัน/g)) {
        const [a, b, c, d] = m.slice(1, 5).map(numeral), move = numeral(m[6] ?? '') * (m[5] === 'ลด' || m[5] === 'น้อยกว่า' ? -1 : 1);
        expect([c, d, (d ?? NaN) - (c ?? NaN)], q.ref).toEqual([Math.round((a ?? NaN) / 1000), Math.round((b ?? NaN) / 1000), move]);
      }
      for (const m of text.matchAll(/([\d,]+) ไป ([\d,]+) (เพิ่ม|ลด|มากกว่า|น้อยกว่า) ([\d,]+)/g)) expect(numeral(m[2] ?? '') - numeral(m[1] ?? ''), q.ref).toBe(numeral(m[4] ?? '') * (m[3] === 'ลด' || m[3] === 'น้อยกว่า' ? -1 : 1));
      // The last line is a true sum, and leads to the key.
      const last = (q.steps.at(-1) ?? '').replaceAll(',', ''), sums = [...last.matchAll(/(\d+(?: [+−] \d+)+) = (\d+)/g)];
      for (const [, sum = '', is = ''] of sums) expect(sum.replaceAll('− ', '-').replaceAll('+ ', '').split(' ').map(Number).reduce((a, b) => a + b, 0), `${q.ref} ${last}`).toBe(Number(is));
      const end = Number(/ คือ (\d+) /.exec(last)?.[1] ?? sums.at(-1)?.[2] ?? /: (\d+) /.exec(last)?.[1]), near = values(q).toSorted((a, b) => Math.abs(a - end) - Math.abs(b - end))[0];
      expect(near, `${q.ref} ${last}`).toBe(numeral(keyOf(q)));
    }
    for (const n of Object.values(met)) expect(n).toBeGreaterThan(50);
  });
  it('goes back to full numbers when rounding leaves two choices close', () => {
    const pairs = [{ name: 'แถวก', from: 271_540, to: 284_460 }, { name: 'แถวข', from: 310_000, to: 309_000 }], ask = { head: 'ทีละแถว', pairs, up: 1 as const, unit: 'คน', words: ['เพิ่ม', 'ลด'] as const };
    expect(inPairs(ask, [10_900, 11_900, 40_000, 90_000], true)).toEqual(['ลบเต็มทีละแถว เพราะปัดเป็นหลักพันแล้วมี 10,900 กับ 11,900 อยู่ในระยะ 3 พันทั้งคู่', 'แถวก 271,540 ไป 284,460 เพิ่ม 12,920\nแถวข 310,000 ไป 309,000 ลด 1,000', 'รวมส่วนที่เพิ่ม: 12,920 หักส่วนที่ลด: 12,920 − 1,000 = 11,920 คน']);
    expect(inPairs(ask, [2000, 11_900, 40_000, 90_000], true)[2]).toBe('รวมส่วนที่เพิ่ม: 12 หักส่วนที่ลด: 12 − 1 = 11 พัน คือ 11,000 คน');
    expect(inPairs(ask, [2000, 11_920, 40_000, 90_000], false)[0]).toBe('ลบเต็มทีละแถว');
  });
});

describe('a table of main rows and the rows inside them', () => {
  it('stands in a fair part of the sets on every level, with and without a row of totals', () => {
    for (const level of [1, 2, 3, 4] as Level[]) {
      const sets = all.filter((q) => q.ref.includes('table-2:') && q.level === level), nested = sets.filter((q) => tableOf(q).sub !== undefined), feet = nested.filter((q) => tableOf(q).total !== undefined);
      expect(nested.length / sets.length).toBeGreaterThan(0.2); expect(nested.length / sets.length).toBeLessThan(0.5);
      expect(feet.length / nested.length).toBeGreaterThan(0.2); expect(feet.length / nested.length).toBeLessThan(0.65);
      for (const q of nested) expect(q.stimulus?.text).toBe(INSIDE);
    }
  });
  it('adds up: a main row is the sum of its rows, the total the sum of the main rows', () => {
    for (const q of all.filter((x) => x.ref.includes('table-2:') && tableOf(x).sub !== undefined)) {
      const t = tableOf(q), rows = t.rows.map((r) => r.slice(1).map(numeral)), subs = new Set(t.sub), mains = rows.flatMap((_, i) => (subs.has(i) || i === t.total ? [] : [i]));
      const sum = (list: number[], c: number): number => list.reduce((a, i) => a + (rows[i]?.[c] ?? NaN), 0);
      for (const c of [0, 1, 2]) {
        for (const m of mains) { const own: number[] = []; for (let i = m + 1; subs.has(i); i++) own.push(i); expect(own.length).toBeGreaterThanOrEqual(2); expect(rows[m]?.[c], q.ref).toBe(sum(own, c)); }
        if (t.total !== undefined) expect(rows[t.total]?.[c], q.ref).toBe(sum(mains, c));
      }
    }
  });
  it('offers the answer of a reader who adds the inner rows twice', () => {
    for (const [pattern, least] of [['table.share', 100], ['table.total-difference', 60], ['table.average', 30]] as [string, number][]) {
      let met = 0;
      for (const q of of(pattern)) for (const [i, w] of (q.why ?? []).entries()) if (w.includes('บวกแถวย่อยซ้ำกับแถวหลัก')) {
        met++;
        const got = numeral(q.choices[i] ?? ''), key = numeral(keyOf(q));
        // Half the share, both printed as whole percents; or twice the number.
        if (pattern === 'table.share') expect(Math.abs(got - key / 2), `${q.ref} ${w}`).toBeLessThanOrEqual(0.75); else expect(Math.abs(got / key - 2), `${q.ref} ${w}`).toBeLessThan(0.1);
      }
      expect(met, pattern).toBeGreaterThan(least);
    }
  });
  it('compares no row with the main row that holds it, and adds no such two', () => {
    for (const q of of('table.total-difference').filter((x) => tableOf(x).sub !== undefined)) {
      const t = tableOf(q), subs = new Set(t.sub), names = t.rows.map((r) => r[0] ?? ''), lines = [...new Set([...q.steps.slice(0, 2).join('\n').matchAll(/แถว(\S+)/g)].map((m) => names.indexOf((m[1] ?? '').replace(/^กับแถว/, ''))))].filter((i) => i >= 0);
      const main = (r: number): number => { let at = r; while (subs.has(at)) at--; return at; };
      if (lines.length === 2 && (subs.has(lines[0] ?? -1) !== subs.has(lines[1] ?? -1))) expect(main(lines[0] ?? -1), q.ref).not.toBe(main(lines[1] ?? -1));
    }
  });
  it('keeps the yearly limit and the order of size of its setting', () => {
    const met = new Set<string>();
    for (let seed = 1; seed <= 400; seed++) for (const level of [1, 2, 3, 4] as Level[]) {
      const s = nestSheet(createRng(seed * 4 + level), level), n = NESTED.find((x) => x.title === s.scene.title);
      if (n === undefined) throw new Error(s.scene.title);
      met.add(`${n.title}${s.place.where}`);
      const weight = new Map(n.groups.flatMap(([, own]) => own));
      for (const r of s.subs) { for (const c of [1, 2]) expect(Math.abs(s.v(r, c) / s.v(r, c - 1) - 1)).toBeLessThanOrEqual(n.move + 0.004); for (const o of s.subs) if ((weight.get(s.name(r)) ?? 0) >= 2 * (weight.get(s.name(o)) ?? 0)) expect(s.v(r, 0)).toBeGreaterThan(s.v(o, 0)); }
      for (const g of s.groups) expect(g.subs.length).toBe(level <= 2 ? 2 : n.groups.find(([m]) => m === s.name(g.main))?.[1].length);
    }
    expect(met.size).toBe(3 * NESTED.length);
  });
});

describe('helpers', () => {
  const s = nestSheet(createRng(5), 3);
  it('know which rows make the whole and which row holds another', () => {
    expect(s).toBeInstanceOf(Nest);
    expect(s.mains).toHaveLength(2); expect(s.subs).toHaveLength(5); expect(s.every).toContain('แถวหลัก'); expect(s.twice).toContain('แถวย่อย');
    expect(s.total(0)).toBe(s.leaves().total(0)); expect(s.parts(0).reduce((a, b) => a + b, 0)).toBe(s.total(0)); expect(s.sumUp(0)).toContain(f(s.total(0)));
    const [a, b] = s.groups, first = a?.subs[0] ?? -1;
    expect(s.within(a?.main ?? -1, first)).toBe(true); expect(s.within(first, a?.subs[1] ?? -1)).toBe(false); expect(s.within(b?.main ?? -1, first)).toBe(false); expect(s.group(first)).toBe(a);
    expect(s.table().sub).toEqual(s.subs); expect(s.leaves().rows).toHaveLength(5);
  });
  it('ask for a share of the whole and of a main row', () => {
    for (const inside of [true, false]) {
      const asks = nestShare(s, (v) => `${String(v)}%`, 1, inside).flatMap((make) => make() ?? []), drafts = asks.flatMap((a) => settle(createRng(1), a) ?? []);
      expect(drafts.length).toBeGreaterThan(4);
      for (const a of asks) expect(a.calc((v) => v)).toBeCloseTo(a.again, 8);
    }
  });
  it('cut a list in pieces', () => { expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]); expect(chunk([], 2)).toEqual([]); });
});
