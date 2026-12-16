import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { generateSet } from '../src/engine/generate.ts';
import { makeSheet } from '../src/engine/generators/table-kit.ts';
import { NESTED, SCENES, type Place, type Scene } from '../src/engine/generators/table-scenes.ts';
import type { Item, Level, Table } from '../src/engine/item.ts';
import { createRng } from '../src/engine/rng.ts';
import { Stem } from '../src/ui/Question';
import { numeral } from './table-reader.ts';

const FROM: [string, Level][] = [['table-2', 1], ['table-2', 2], ['table-2', 3], ['table-2', 4], ['table-monthly', 3], ['table-big', 3], ['table-ratio', 3], ['table-statement', 4]];
const tableOf = (i: Item | undefined): Table => { const t = i?.stimulus?.table; if (t === undefined) throw new Error('no table'); return t; };
const numbers = (t: Table): number[][] => t.rows.map((r) => r.slice(1).map(numeral));
/** The setting a printed caption belongs to. */
const CAPTIONS = new Map(SCENES.flatMap((s) => s.places.flatMap((p): [string, { s: Scene; p: Place }][] => (p === null ? [] : [[`${s.title}${p.where} แยกตาม${s.head} (ตัวเลขสมมติ)`, { s, p }]]))));

describe('a believable table', () => {
  it.each(FROM)('%s level %i: every year moves within the limit of its setting, and rows keep their usual order of size', (id, level) => {
    const met = new Set<string>();
    for (let seed = 1; seed <= 700; seed++) {
      const t = tableOf(generateSet(id, level, seed * 41)[0]), at = CAPTIONS.get(t.caption);
      if (t.sub !== undefined) continue;
      if (at === undefined) throw new Error(`unknown caption ${t.caption}`);
      met.add(t.caption);
      const { s, p } = at, rows = numbers(t), weight = new Map(p.rows ?? s.rows), names = t.rows.map((r) => r[0] ?? '');
      for (const row of rows) for (const [c, v] of row.entries()) if (c > 0) expect(Math.abs(v / (row[c - 1] ?? NaN) - 1), `${t.caption} ${row.join(' ')}`).toBeLessThanOrEqual(p.move + 0.004);
      for (const n of names) expect(weight.has(n), `${t.caption} ${n}`).toBe(true);
      if (p.must !== undefined) {
        const top = names.indexOf(p.must);
        expect(top, t.caption).toBeGreaterThanOrEqual(0);
        for (const c of rows[0]?.keys() ?? []) expect(rows[top]?.[c], t.caption).toBe(Math.max(...rows.map((r) => r[c] ?? 0)));
      }
      // A row twice the size of another in ordinary life is never the smaller one here.
      for (const [i, a] of names.entries()) for (const [j, b] of names.entries()) if ((weight.get(a) ?? 0) >= 2 * (weight.get(b) ?? 0)) expect(rows[i]?.[0] ?? 0, `${t.caption} ${a} ${b}`).toBeGreaterThan(rows[j]?.[0] ?? Infinity);
    }
    expect(met.size).toBeGreaterThanOrEqual(id === 'table-ratio' || id === 'table-big' ? 13 : 14);
  });

  it('gives the whole country smaller steps than one office, and white rice and general medicine where a reader looks for them', () => {
    for (const s of SCENES) {
      const moves = s.places.flatMap((p) => (p === null ? [] : [p.move])), sizes = s.places.flatMap((p) => (p === null ? [] : [p.base]));
      expect(moves, s.title).toEqual([...moves].sort((a, b) => b - a)); expect(sizes, s.title).toEqual([...sizes].sort((a, b) => a - b));
      expect(Math.max(...moves)).toBeLessThanOrEqual(0.22);
      expect(s.rest).toContain('เท่าเดิม');
    }
    for (let seed = 1; seed <= 400; seed++) {
      const s = makeSheet(createRng(seed), { place: 2, rows: 4, cols: 3 });
      if (s.scene.title === 'ปริมาณข้าวส่งออก') { expect(s.rows).toContain('ข้าวขาว'); expect(s.rows).not.toContain('ข้าวกล้อง'); }
      if (s.scene.title === 'จำนวนผู้ป่วยนอก') expect(s.rows).toContain('อายุรกรรม');
    }
  });

  it('in a table of groups lets one row alone jump, and keeps inpatients far below outpatients', () => {
    const move = (title: string): number => NESTED.find((n) => title.startsWith(n.title))?.move ?? NaN;
    for (const level of [3, 4] as Level[]) for (let seed = 1; seed <= 500; seed++) {
      const t = tableOf(generateSet('table-missing', level, seed)[0]);
      if (t.total === undefined) continue;
      const rows = numbers(t), names = t.rows.map((r) => r[0] ?? ''), years = t.head.filter((h) => /^\d{4}$/.test(h)).length;
      let jumps = 0;
      for (const r of t.sub ?? []) for (let c = 1; c < years; c++) {
        const [a = NaN, b = NaN] = [rows[r]?.[c - 1], rows[r]?.[c]], step = Math.abs(b / a - 1);
        if (Number.isNaN(step) || step <= move(t.caption) + 0.004) continue;
        jumps++;
        expect(c, t.caption).toBe(years - 1); expect(step, t.caption).toBeLessThan(0.31);
      }
      expect(jumps, t.caption).toBeLessThanOrEqual(1);
      const [out, into] = [names.indexOf('ตึกผู้ป่วยนอก'), names.indexOf('ตึกผู้ป่วยใน')];
      if (out >= 0) for (let c = 0; c < years; c++) { const k = (rows[into]?.[c] ?? NaN) / (rows[out]?.[c] ?? NaN); if (!Number.isNaN(k)) expect(k).toBeLessThan(0.2); }
    }
  });
});

describe('the words of a table question', () => {
  const ids: [string, Level][] = [...FROM, ['table-missing', 3], ['table-missing', 4]];
  const all = ids.flatMap(([id, level]) => Array.from({ length: 300 }, (_, s) => generateSet(id, level, s * 13 + 3)).flat());
  it('speak of the work, not of the table, and read one way only', () => {
    for (const q of all) expect(`${q.stem} ${q.choices.join(' ')}`, q.ref).not.toMatch(/แถว|คิดเฉลี่ยเป็นเดือนละ|กับที่(?!เพิ่ม|ลด|ดิน)|กับจาก|อัตราส่วนใด| : .*ใกล้เคียง|ทั้งประเทศหนึ่ง|ค่าเฉลี่ยต่อปีของ/);
    const said = (w: RegExp): number => all.filter((q) => w.test(q.stem)).length;
    expect(said(/ส่วน.+เท่าเดิม .+จะเป็น/)).toBeGreaterThan(20);
    expect(said(/เฉลี่ยต่อเดือน(มาก|น้อย)กว่าปี \d{4} /)).toBeGreaterThan(20);
    expect(said(/^ปี \d{4} อัตราส่วนของ.+ต่อ.+ ใกล้เคียงข้อใดมากที่สุด$/)).toBe(300);
    expect(said(/ที่หอผู้ป่วยสามัญกับที่/)).toBe(0);
  });
  it('explain above the table what a year in deficit is called before a question uses the word', () => {
    let met = 0;
    for (const q of all) {
      const called = /(ขาดดุล|เกินดุล|เงินขาด|เงินเหลือ|(?:คน|น้ำ|เงิน|ข้าว|หนังสือ)(?:ลดลง|เพิ่มขึ้น))(?:มาก|น้อย)กว่า/.exec(q.stem)?.[1];
      if (called === undefined || q.pattern !== 'table.balance') continue;
      met++;
      expect(q.stimulus?.text, q.ref).toMatch(new RegExp(`(เรียกว่า|คือ)${called}`));
    }
    expect(met).toBeGreaterThan(20);
  });
  it('never ask two rows together when their sum stands in the table', () => {
    for (const q of all.filter((x) => x.ref.includes('table-missing') && x.stem.includes('รวมกัน') && x.pattern !== 'table.balance')) {
      const key = numeral(q.choices[q.answer] ?? '');
      const c = tableOf(q).head.indexOf(/ปี (\d{4})/.exec(q.stem)?.[1] ?? '');
      for (const r of tableOf(q).rows) expect(Math.abs(numeral(r[c] ?? '') / key - 1) < 0.005, `${q.ref} ${q.stem} ${r[c] ?? ''}`).toBe(false);
    }
  });
  it('compare rates only when at least two rows rise, and say of a fallen row that it fell', () => {
    let fell = 0;
    for (const q of all.filter((x) => x.pattern === 'table.fastest-growth')) {
      expect(q.steps.join('\n').match(/เพิ่ม [\d,]+ คิดเป็น/g)?.length ?? 0, q.stem).toBeGreaterThan(1);
      for (const w of q.why ?? []) if (w.includes('ลดลง')) { fell += 1; expect(w).toMatch(/เหลือ [\d,]+ แถวนี้ลดลง จึงไม่ใช่คำตอบ/); expect(w).not.toContain('ซึ่งสูงกว่า'); }
    }
    expect(fell).toBeGreaterThan(20);
  });
  it('keep a space between a Thai word and a number', () => { for (const q of all) for (const t of [q.stem, ...q.steps, q.trap, ...(q.why ?? [])]) expect(t, q.ref).not.toMatch(/แต่[−\d]/); });
  it('keep the choices of next year so far apart that two leading digits are enough', () => {
    for (const q of all.filter((x) => x.pattern === 'table.projection' && x.level >= 3)) {
      const key = numeral(q.choices[q.answer] ?? '');
      for (const [n, c] of q.choices.entries()) if (n !== q.answer) expect(Math.abs(numeral(c) / key - 1), `${q.ref} ${c}`).toBeGreaterThan(0.045);
      if (!/ส่วน.+เท่าเดิม/.test(q.stem)) continue;
      const two = (v: number): number => { const p = 10 ** (Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
      const t = tableOf(q), end = t.rows.map((r) => ({ name: r[0] ?? '', v: two(numeral(r.at(-1) ?? '')) })), p = Number(/ร้อยละ (\d+)/.exec(q.stem)?.[1]), grown = end.filter(({ name }) => q.stem.split('เพิ่มขึ้น')[0]?.includes(name)).toSorted((a, b) => b.name.length - a.name.length)[0]?.v ?? NaN;
      const about = end.reduce((a, b) => a + b.v, 0) + (grown * p) / 100, nearest = q.choices.toSorted((a, b) => Math.abs(numeral(a) - about) - Math.abs(numeral(b) - about))[0];
      expect(nearest, `${q.ref} ${String(about)}`).toBe(q.choices[q.answer]);
    }
  });
});

describe('"ไม่" in a question', () => {
  const html = (text: string): string => renderToStaticMarkup(createElement(Stem, { text }));
  it('is underlined when the question asks for the one that is not so, and the words stay the same', () => {
    expect(html('จากตาราง ข้อใดกล่าวไม่ถูกต้อง')).toBe('จากตาราง ข้อใดกล่าว<u class="font-bold underline-offset-4">ไม่</u>ถูกต้อง');
    expect(html('ข้อใดไม่ใช่สำนวนต่างประเทศ')).toMatch(/^ข้อใด<u [^>]+>ไม่<\/u>ใช่/);
    for (const same of ['จากตาราง ข้อใดกล่าวถูกต้อง', 'จำนวนที่ตารางไม่ได้บอก คือข้อใด']) expect(html(same)).toBe(same);
    expect(html('[(A) คำ] ข้อใดไม่ถูก')).toContain('(A)');
    const stem = generateSet('table-statement', 4, 1).find((q) => q.pattern === 'table.statement-wrong')?.stem ?? '';
    expect(html(stem).replace(/<[^>]+>/g, '')).toBe(stem);
    expect(html(stem)).toContain('<u ');
  });
});
