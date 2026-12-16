import { readdirSync, readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { stimulusSchema, unitSchema } from '@/content/schema';
import { generateSet } from '@/engine/generate';
import { fill, type Link } from '@/engine/generators/table-fill';
import { misfit } from '@/engine/generators/table-more';
import type { Level, Stimulus, Table } from '@/engine/item';
import { needsDataTable } from '@/ui/DataTable';
import { StimulusView } from '@/ui/Question';

const html = (s: Stimulus): string => renderToStaticMarkup(createElement(StimulusView, { s }));
/** The markup every plain table had before wide tables and "?" cells came in. */
const before = (s: Stimulus, t: Table): string => {
  const cell = 'border-b border-rule px-1.5 py-1.5 sm:px-2';
  return `<section class="rounded-lg border border-rule bg-paper p-3.5 sm:p-5" aria-label="${s.title}"><p class="mb-2 font-semibold text-print">${s.title}</p>${s.text === undefined ? '' : `<p class="read">${s.text}</p>`}<div class="overflow-x-auto"><table class="w-full border-collapse tabular-nums"><caption class="pb-2 text-left text-sm text-soft">${t.caption} หน่วย: ${t.unit}</caption><thead><tr>${t.head.map((h, i) => `<th scope="col" class="border-b-2 border-rule px-1.5 py-1.5 sm:px-2 font-semibold ${i === 0 ? 'text-left' : 'text-right'}">${h}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row" class="${cell} text-left font-normal">${c}</th>` : `<td class="${cell} text-right">${c}</td>`)).join('')}</tr>`).join('')}</tbody></table></div></section>`;
};
const stimulus = (id: string, level: Level, seed: number): Stimulus & { table: Table } => {
  const s = generateSet(id, level, seed)[0]?.stimulus;
  if (s?.table === undefined) throw new Error('no table');
  return { ...s, table: s.table };
};
const lesson = { caption: 'จำนวนผู้โดยสาร (ตัวเลขสมมติ)', unit: 'คน', head: ['การเดินทาง', '2566', '2567', 'เปลี่ยนจากปี 2566 (%)'], rows: [['รถไฟ', '4,200', '4,620', '10.0'], ['รถด่วน', '1,500', '?', '−12.0'], ['รถธรรมดา', '2,700', '3,300', '?'], ['เรือ', '800', '880', '10.0'], ['รวมทั้งหมด', '5,000', '?', '10.0']], sub: [1, 2], total: 4 };

describe('a table on the screen', () => {
  it('is drawn exactly as before when it is an old one', () => {
    for (const level of [1, 2, 3, 4] as Level[]) for (let seed = 1; seed <= 150; seed++) { const s = stimulus('table', level, seed); expect(html(s)).toBe(before(s, s.table)); }
  });

  it('names its rows and columns for a screen reader and scrolls inside its own box with the first column in place', () => {
    const out = html({ id: 'a', title: 'ก', table: lesson });
    expect(out.match(/scope="col"/g)).toHaveLength(4);
    expect(out.match(/scope="row"/g)).toHaveLength(5);
    expect(out).toContain('role="region"'); expect(out).toContain('tabindex="0"'); expect(out).toContain('overflow-x-auto');
    expect(out.match(/sticky left-0/g)).toHaveLength(6);
    expect(out).toContain('<caption class="sr-only">จำนวนผู้โดยสาร (ตัวเลขสมมติ) หน่วย: คน</caption>');
  });

  it('says in words what a missing number is and which row a part belongs to', () => {
    const out = html({ id: 'a', title: 'ก', table: lesson });
    expect(out.match(/ไม่ได้บอกค่า/g)).toHaveLength(3);
    expect(out.match(/ส่วนหนึ่งของรถไฟ/g)).toHaveLength(2);
    expect(out).not.toContain('ส่วนหนึ่งของเรือ');
    expect(/<tr><th scope="row" class="[^"]*border-y-2[^"]*font-semibold[^"]*">รวมทั้งหมด/.test(out)).toBe(true);
  });

  it('takes the new form only when the old one cannot show it', () => {
    const plain = { caption: 'ก', unit: 'คน', head: ['ก', '2566'], rows: [['ข', '1,000']] };
    expect(needsDataTable(plain)).toBe(false);
    expect(needsDataTable({ ...plain, rows: [['ข', '?']] })).toBe(true);
    expect(needsDataTable({ ...plain, total: 0 })).toBe(true);
    expect(needsDataTable({ ...plain, head: ['ก', 'x'.repeat(40)] })).toBe(true);
    for (let seed = 1; seed <= 40; seed++) expect(needsDataTable(stimulus('table-missing', 4, seed).table)).toBe(true);
  });
});

describe('a table in a lesson', () => {
  const ok = (table: object): boolean => stimulusSchema.safeParse({ id: 'a', title: 'ก', table }).success;
  it('may have left-out cells, parts of a row, a total and minus numbers', () => { expect(ok(lesson)).toBe(true); });
  it('is refused when a part has no main row, or the total is not a row', () => {
    expect(ok({ ...lesson, sub: [0] })).toBe(false); expect(ok({ ...lesson, sub: [5] })).toBe(false); expect(ok({ ...lesson, sub: [4] })).toBe(false);
    expect(ok({ ...lesson, total: 5 })).toBe(false); expect(ok({ ...lesson, total: 0 })).toBe(false);
  });
  it('is what the generators print', () => {
    for (const [id, level] of [['table-2', 4], ['table-missing', 3], ['table-missing', 4], ['table-big', 3]] as [string, Level][]) for (let seed = 1; seed <= 30; seed++) {
      expect(stimulusSchema.safeParse({ ...stimulus(id, level, seed), id: 'a' }).error).toBeUndefined();
    }
  });
  it('can stand beside a rule', () => {
    const folder = new URL('../src/content/units/', import.meta.url), name = readdirSync(folder).find((n) => n.endsWith('.json')) ?? '';
    const unit = unitSchema.parse(JSON.parse(readFileSync(new URL(name, folder), 'utf8')));
    const shown = { ...unit, stimuli: [{ id: 'sales', title: 'ก', table: lesson }], steps: unit.steps.map((s) => (s.kind === 'rule' ? { ...s, passage: 'sales' } : s)) };
    expect(unitSchema.safeParse(shown).error).toBeUndefined();
  });
});

describe('helpers', () => {
  // A whole of two parts over two years, with the change in %.
  const links: Link[] = [{ whole: [0, 0], parts: [[1, 0], [2, 0]] }, { whole: [0, 1], parts: [[1, 1], [2, 1]] }, ...[0, 1, 2].map((r): Link => ({ old: [r, 0], now: [r, 1], rate: [r, 2] }))];
  const full = [[300, 360, 20], [100, 110, 10], [200, 250, 25]];
  const without = (...gone: [number, number][]): (number | null)[][] => full.map((row, r) => row.map((v, c) => (gone.some(([a, b]) => a === r && b === c) ? null : v)));
  it('fill what the printed cells force, one after the other', () => {
    expect(fill(without([0, 1], [1, 1], [2, 0]), links)?.map((r) => r.map((v) => Math.round(v * 1e6) / 1e6))).toEqual(full);
    expect(fill(without([2, 1], [2, 2]), links)).toEqual(full);
  });
  it('fill nothing that stays open', () => { expect(fill(without([1, 0], [1, 1], [2, 0], [2, 1]), links)).toBeNull(); });
  it('measure how far numbers stand from a ratio', () => {
    expect(misfit([200, 300], [2, 3])).toBe(0);
    expect(misfit([210, 300], [2, 3])).toBeCloseTo(5 / 205);
    expect(misfit([200, 300], [3, 2])).toBeGreaterThan(0.3);
  });
});
