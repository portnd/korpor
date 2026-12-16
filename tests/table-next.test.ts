import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { generateSet, questionKey, rebuild, TEMPLATES, templatesFor } from '../src/engine/generate.ts';
import { drop3, keep3, makeSheet, near, readings, settle, threeDigits, trend, type Ask } from '../src/engine/generators/table-kit.ts';
import { SCENES } from '../src/engine/generators/table-scenes.ts';
import type { Item, Level } from '../src/engine/item.ts';
import { createRng } from '../src/engine/rng.ts';
import { growth, holds, misfits, numeral, solve, three, type Reading } from './table-reader.ts';

const IDS = ['table-2', 'table-monthly', 'table-big', 'table-ratio', 'table-missing', 'table-statement'] as const;
const seeds = Array.from({ length: 150 }, (_, i) => i * 7919 + 5);
const levelsOf = (id: string): readonly Level[] => TEMPLATES.find((t) => t.id === id)?.levels ?? [];
const each = (id: string, check: (item: Item, level: Level) => void): void => { for (const l of levelsOf(id)) for (const s of seeds) for (const i of generateSet(id, l, s)) check(i, l); };
const keyOf = (i: Item): string => i.choices[i.answer] ?? '', wrongOf = (i: Item): string[] => i.choices.filter((_, n) => n !== i.answer);
/** Choices that hold no number of their own. */
const WORDS = new Set(['table.fastest-growth', 'table.ratio', 'table.statement-wrong', 'table.statement-right']);
const LOOKS: (Reading | undefined)[] = [undefined, three('round'), three('drop')];

const LEVELS: Record<string, Record<string, Level[]>> = {
  'table-2': { 'table.average': [1, 2], 'table.total-difference': [1, 2, 3, 4], 'table.share': [1, 2, 3, 4], 'table.percent-change': [1, 2, 3, 4], 'table.projection': [1, 2, 3, 4], 'table.fastest-growth': [3, 4] },
  'table-monthly': { 'table.per-month': [3] }, 'table-big': { 'table.big-difference': [3], 'table.big-share': [3] }, 'table-ratio': { 'table.ratio': [3], 'table.times': [3] },
  'table-missing': { 'table.forward': [3, 4], 'table.back': [3, 4], 'table.sub-total': [3, 4], 'table.balance': [3, 4] }, 'table-statement': { 'table.statement-wrong': [4], 'table.statement-right': [4] },
};

describe.each(IDS)('%s, solved again from the printed table and question', (id) => {
  it('has the printed key, also when every number is cut to three digits', () => {
    each(id, (item) => {
      const where = `${item.ref} ${item.stem}`;
      for (const look of LOOKS) {
        if (item.pattern === 'table.fastest-growth') {
          const g = growth(item, look), low = item.stem.includes('ต่ำที่สุด'), rank = [...g].sort((a, b) => (low ? a[1] - b[1] : b[1] - a[1]));
          expect(rank[0]?.[0], where).toBe(keyOf(item));
          if (low) expect(rank[0]?.[1], where).toBeGreaterThan(0);
        } else if (item.pattern === 'table.ratio') {
          const own = misfits(item, keyOf(item), look);
          expect(own, where).toBeLessThan(0.04);
          for (const w of wrongOf(item)) expect(misfits(item, w, look), `${where} ${w}`).toBeGreaterThan(Math.max(0.06, 2 * own));
        } else if (item.pattern.startsWith('table.statement')) {
          const t = item.stimulus?.table;
          if (t === undefined) throw new Error('no table');
          const want = item.pattern === 'table.statement-right';
          expect(item.stem).toBe(want ? 'จากตาราง ข้อใดกล่าวถูกต้อง' : 'จากตาราง ข้อใดกล่าวไม่ถูกต้อง');
          for (const [n, c] of item.choices.entries()) expect(holds(t, c, look), `${item.ref} ${c}`).toBe(n === item.answer ? want : !want);
        } else {
          const value = solve(item, look), key = numeral(keyOf(item)), gap = Math.min(...wrongOf(item).map((w) => Math.abs(numeral(w) - key)));
          // At most 0.36 of the way to the nearest wrong choice, so the key is the only choice anyone can reach.
          expect(Math.abs(value - key) / gap, `${where} ${String(value)}`).toBeLessThan(0.4);
          if (look === undefined) {
            const rounded = Math.abs(value - key) > 1e-6, said = item.stem.includes('ประมาณ');
            // A change in % is itself printed rounded, so a number worked out from it is "about" even when it comes out even.
            if (item.stimulus?.table?.head.some((h) => h.includes('(%)')) !== true) expect(said, `${where} ${String(value)}`).toBe(rounded); else if (rounded) expect(said, where).toBe(true);
          }
        }
      }
    });
  });

  it('prints four choices of one form and different value, a reason for each, and short steps', () => {
    each(id, (item) => {
      expect(new Set(item.choices).size, item.ref).toBe(4);
      if (!WORDS.has(item.pattern)) {
        const values = item.choices.map(numeral);
        expect(new Set(values).size, item.ref).toBe(4);
        expect(new Set(item.choices.map((c) => c.replace(/−?[\d,.]+/g, '#'))).size, item.choices.join(' | ')).toBe(1);
        if (!item.pattern.endsWith('balance')) for (const v of values) expect(v, item.ref).toBeGreaterThan(0);
        if (keyOf(item).endsWith('%') && !/เปลี่ยน|เพิ่มขึ้นจาก|ลดลงจาก/.test(item.stem)) for (const v of values) expect(v, item.ref).toBeLessThanOrEqual(100);
        if (/ลดลงจาก.*ร้อยละเท่าใด/.test(item.stem)) expect(numeral(keyOf(item)), item.ref).toBeLessThan(100);
      }
      expect(item.why, item.ref).toHaveLength(4);
      expect(new Set(item.why).size, item.ref).toBe(4);
      for (const w of item.why ?? []) expect(w, item.ref).toMatch(/\d/);
      expect(item.steps.length, item.ref).toBeGreaterThanOrEqual(2);
      expect(item.steps.length, item.ref).toBeLessThanOrEqual(5);
      const all = [item.stem, ...item.choices, ...item.steps, item.trap, ...(item.why ?? [])].join('\n');
      expect(all, item.ref).not.toMatch(/undefined|NaN|Infinity|null|ทำการ|[–—]| {2}|\d-\d|\d{5,}|แต่ แต่|ประมาณประมาณ|\( | \)/);
      expect(all, item.ref).not.toMatch(/ๆๆ|แถวแถว|ช่องช่อง|ปี ปี/);
    });
  });

  it('prints a table with its unit, invented numbers said to be so, and no question that is all round numbers', () => {
    let round = 0, all = 0;
    each(id, (item) => {
      const t = item.stimulus?.table;
      if (t === undefined) throw new Error('no table');
      expect(t.caption).toContain('(ตัวเลขสมมติ)');
      expect((t.unit ?? '').length).toBeGreaterThan(0);
      for (const r of t.rows) expect(r).toHaveLength(t.head.length);
      const cells = t.rows.flatMap((r) => r.slice(1)).filter((c) => c !== '?' && !/^−?\d{1,2}\.\d$/.test(c)).map(numeral);
      const own = cells.filter((c) => c % 10 === 0).length;
      expect(own / cells.length, t.caption).toBeLessThan(0.75);
      round += own; all += cells.length;
      for (const c of cells) expect(Math.abs(c)).toBeLessThan(10_000_000);
    });
    expect(round / all).toBeLessThan(0.2);
  });

  it('makes each method on the levels promised, the same from the same seed, and mostly new questions', () => {
    const met: Record<string, Set<Level>> = {};
    for (const l of levelsOf(id)) {
      const first = new Map<string, Set<string>>();
      for (const s of seeds) {
        const set = generateSet(id, l, s);
        expect(generateSet(id, l, s)).toEqual(set);
        for (const i of set) { (met[i.pattern] ??= new Set()).add(l); (first.get(i.pattern) ?? first.set(i.pattern, new Set()).get(i.pattern))?.add(questionKey(i)); }
      }
      for (const keys of first.values()) expect(keys.size).toBeGreaterThan(id === 'table-missing' ? 60 : 148);
    }
    expect(Object.fromEntries(Object.entries(met).map(([p, l]) => [p, [...l].sort()]))).toEqual(LEVELS[id]);
    const one = generateSet(id, levelsOf(id)[0] ?? 1, 42)[1];
    expect(rebuild(one?.ref ?? '')).toEqual(one);
  });
});

describe('guessing without reading', () => {
  it.each(IDS)('%s: no place among the sorted choices holds more than 55% of the keys, and 600 draws are 300 questions or more', (id) => {
    for (const l of levelsOf(id)) {
      const seen = new Map<string, { hits: number[]; keys: Set<string>; n: number }>();
      for (let s = 1; s <= (id === 'table-missing' ? 1300 : 600); s++) for (const i of generateSet(id, l, s)) {
        const got = seen.get(i.pattern) ?? { hits: [0, 0, 0, 0], keys: new Set<string>(), n: 0 };
        seen.set(i.pattern, got);
        if (got.n >= 600) continue;
        // Names stand in table order, statements by length, ratios by their first share; everything else by value.
        const value = (c: string): number => (i.pattern === 'table.fastest-growth' ? i.stimulus?.table?.rows.findIndex((r) => r[0] === c) ?? -1 : i.pattern.startsWith('table.statement') ? c.length
          : i.pattern === 'table.ratio' ? ((p) => (p[0] ?? 0) / p.reduce((a, b) => a + b, 0))(c.split(' : ').map(Number)) : numeral(c));
        const key = value(keyOf(i)), rank = i.choices.filter((c) => value(c) < key).length;
        got.hits[rank] = (got.hits[rank] ?? 0) + 1; got.n++; got.keys.add(questionKey(i));
      }
      for (const [p, { hits, keys, n }] of seen) {
        expect(n, `${p} level ${String(l)}`).toBe(600);
        expect(Math.max(...hits) / n, `${p} level ${String(l)} ${hits.join(' ')}`).toBeLessThanOrEqual(0.55);
        expect(keys.size, `${p} level ${String(l)}`).toBeGreaterThanOrEqual(300);
      }
    }
  }, 60_000);

  it('never gives away the fastest row by its size or by its plain rise', () => {
    let n = 0, big = 0, rise = 0;
    for (const l of [3, 4] as Level[]) for (let s = 1; s <= 300; s++) for (const i of generateSet('table-2', l, s)) {
      if (i.pattern !== 'table.fastest-growth') continue;
      const low = i.stem.includes('ต่ำที่สุด'), g = growth(i), rows = (i.stimulus?.table?.rows ?? []).map((r) => ({ name: r[0] ?? '', last: numeral(r.at(-1) ?? '') })).map((r) => ({ ...r, up: r.last - r.last / (1 + (g.get(r.name) ?? 0)) }));
      const best = (f: (r: (typeof rows)[number]) => number): string => rows.toSorted((a, b) => (low ? f(a) - f(b) : f(b) - f(a)))[0]?.name ?? '';
      n++; if (best((r) => r.last) === keyOf(i)) big++; if (best((r) => r.up) === keyOf(i)) rise++;
    }
    expect(big / n).toBeLessThan(0.55);
    expect(rise / n).toBeLessThan(0.55);
  });

  it('spreads the odd statement over many kinds of claim', () => {
    const kinds = [/เพิ่มขึ้นทุกปี/, /อัตราสูงที่สุด/, /ครึ่งหนึ่ง/, /อันดับ/, /เดือนละ/, /ปีละ/, /เท่าของ/, /คิดเป็น/, /ร้อยละ/, /กว่า.*ประมาณ/, /กว่าปี/], kindOf = (c: string): number => kinds.findIndex((k) => k.test(c));
    for (const p of ['table.statement-wrong', 'table.statement-right']) {
      const hits = kinds.map(() => 0);
      for (let s = 1; s <= 600; s++) for (const i of generateSet('table-statement', 4, s)) if (i.pattern === p) {
        expect(new Set(i.choices.map(kindOf)).size, i.ref).toBe(4);
        const k = kindOf(keyOf(i)); hits[k] = (hits[k] ?? 0) + 1;
      }
      expect(Math.min(...hits), p).toBeGreaterThan(10);
      expect(Math.max(...hits) / 600, p).toBeLessThan(0.25);
    }
  });
});

describe('the old table questions', () => {
  it('are retired, with a live template for each method on the same levels', () => {
    const old = TEMPLATES.find((t) => t.id === 'table');
    expect(old?.retired).toBe(true);
    // Every new template has its lesson, so all of them are drawn.
    expect(templatesFor('table').map((t) => t.id).sort()).toEqual([...IDS].sort());
    for (const l of old?.levels ?? []) {
      const made = (id: string): string[] => [...new Set(seeds.flatMap((s) => generateSet(id, l, s).map((i) => i.pattern)))].sort();
      expect(made('table-2')).toEqual(expect.arrayContaining(made('table')));
    }
  });
  // Fingerprints of 300 seeds per level, taken before this template was retired.
  it.each([[1, 'c9e7c2cb01551b9dbdb664c15c8e85b1689369886ecfc01ee538ba7fac2ed4a8'], [2, 'fa09aa635c26bdbd9ded0540977a9e20ddb2ab06cb93072abf20e03cc790753c'], [3, 'f7696bd956a5bd9b3f6a57cb5327c3a16b9d6ee9afd8a3d7847430994374d5df'], [4, '1538ec05a682998c6787a32faac051c39a4504aedec610a5dec3345f7e93e725']] as [Level, string][])('are drawn on level %i as they always were', (level, print) => {
    const hash = createHash('sha256');
    for (let s = 1; s <= 300; s++) hash.update(JSON.stringify(generateSet('table', level, s)));
    expect(hash.digest('hex')).toBe(print);
  });
});

describe('helpers', () => {
  it('cut a number to three digits', () => {
    expect([123456, 999, 1999, 12.7].map(keep3)).toEqual([123000, 999, 2000, 12.7]);
    expect([123987, 999, 1999, -45678].map(drop3)).toEqual([123000, 999, 1990, -45600]);
    expect([7, 999, 1000, 198414].map(threeDigits)).toEqual([1, 1, 10, 1000]);
  });
  it('say when a number is rounded', () => { expect(near(24.26)).toBe('ประมาณ 24.3'); expect(near(24.5)).toBe('24.5'); expect(near(2.678, 2)).toBe('ประมาณ 2.68'); expect(near(-1234)).toBe('−1,234'); });
  it('read a sum in full and shortened', () => { expect(readings((q) => q(123456) + q(9876))).toEqual([133332, 132880, 132870, 133000]); });
  it('keep a trend within the yearly limit of its setting', () => {
    for (let s = 1; s <= 200; s++) { const row = trend(createRng(s), 50000, 5, 0.12, s % 2 === 0 ? 1.3 : -1.3); for (const [i, v] of row.entries()) if (i > 0) { const k = v / (row[i - 1] ?? 1); expect(k).toBeGreaterThan(0.879); expect(k).toBeLessThan(1.121); } }
  });
  it('have 12 settings or more, each with five rows and three sizes of place', () => {
    expect(SCENES.length).toBeGreaterThanOrEqual(12);
    for (const s of SCENES) { expect(s.rows.length).toBeGreaterThanOrEqual(5); expect(s.places).toHaveLength(3); expect(new Set(s.rows.map(([n]) => n)).size).toBe(s.rows.length); }
    const sheet = makeSheet(createRng(3), { place: 1, rows: 4, cols: 3 });
    expect(sheet.table().rows).toHaveLength(4);
    expect(sheet.total(0)).toBe(sheet.col(0).reduce((a, b) => a + b, 0));
    expect(sheet.read(1, 2)).toContain(`${sheet.line(1)} ช่อง${sheet.y(2)}`);
  });

  const ask = (over: Partial<Ask>): Ask => ({ pattern: 'table.x', stem: (ab) => `ได้${ab}เท่าใด`, calc: (q) => q(1000) / 4, again: 250, show: String, step: 1, slips: [100, 180, 300, 400, 500].map((value) => ({ value, why: String(value) })), steps: ['ก', 'ข'], trap: 'ค', ...over });
  const many = (a: Ask): (ReturnType<typeof settle>)[] => Array.from({ length: 40 }, (_, s) => settle(createRng(s + 1), a));
  it('settle a question at every place among its choices', () => {
    const ranks = new Set(many(ask({})).map((d) => d?.wrong.filter((w) => Number(w) < 250).length));
    expect(ranks).toEqual(new Set([0, 1, 2]));
    expect(settle(createRng(1), ask({}))?.stem).toBe('ได้เท่าใด');
    expect(settle(createRng(1), ask({ calc: (q) => q(1001) / 4, again: 250.25 }))?.stem).toContain('ประมาณ');
  });
  it('refuse a question whose second route disagrees, whose rounding is in doubt, or with too few mistakes left', () => {
    expect(many(ask({ again: 251 })).every((d) => d === null)).toBe(true);
    expect(many(ask({ calc: (q) => q(1002) / 4, again: 250.5 })).every((d) => d === null)).toBe(true);
    expect(many(ask({ slips: [251, 252, 400, 500].map((value) => ({ value, why: '' })) })).every((d) => d === null)).toBe(true);
    // Shortened numbers land 5 away, so a wrong choice 10 away is dropped and only two are left.
    expect(many(ask({ calc: (q) => q(100499) - q(100249), slips: [260, 2, 900].map((value) => ({ value, why: '' })) })).every((d) => d === null)).toBe(true);
  });
});
