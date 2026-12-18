import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { concise, examplesNamed, LAST_WORKED, RULE_EXAMPLES } from '../src/content/concise.ts';
import { library } from '../src/content/library.ts';
import { unitSchema, type Unit } from '../src/content/schema.ts';

const authored: Unit[] = readdirSync('src/content/units').map((f) => unitSchema.parse(JSON.parse(readFileSync(`src/content/units/${f}`, 'utf8'))));

describe('a unit shown short (founder, 19 December 2026)', () => {
  it('keeps the opening question, every rule in order, one worked solution and one question at the end', () => {
    for (const u of authored) {
      const c = concise(u), kinds = c.steps.map((s) => s.kind);
      expect(kinds[0], u.id).toBe('try');
      expect(c.steps.filter((s) => s.kind === 'rule').map((s) => 'heading' in s && s.heading), u.id).toEqual(u.steps.filter((s) => s.kind === 'rule').map((s) => 'heading' in s && s.heading));
      expect(kinds.filter((k) => k === 'example'), u.id).toHaveLength(1);
      expect(kinds.filter((k) => k === 'finish'), u.id).toHaveLength(0);
      expect(kinds.filter((k) => k === 'do').length, u.id).toBeLessThanOrEqual(LAST_WORKED);
      const lastRule = kinds.lastIndexOf('rule');
      expect(kinds.slice(0, lastRule).includes('do'), u.id).toBe(false);
      expect(c.steps.length, u.id).toBeGreaterThanOrEqual(4);
      expect(c.again, u.id).toEqual(u.again);
      expect(c.minutes, u.id).toBeLessThanOrEqual(u.minutes);
    }
  });
  it('is about half as long as the authored unit', () => {
    const pages = (list: Unit[]): number => list.reduce((n, u) => n + u.steps.length, 0);
    expect(pages(authored.map(concise)) / pages(authored)).toBeLessThan(0.7);
    expect(Math.max(...authored.map((u) => concise(u).steps.length))).toBeLessThanOrEqual(12);
  });
  it('shows two examples on a rule page, or as many as its words point at', () => {
    const rule = (paragraphs: string[], n = 4): Parameters<typeof examplesNamed>[0] => ({ kind: 'rule', heading: 'h', paragraphs, examples: Array.from({ length: n }, (_, i) => ({ show: `s${String(i)}`, answer: 'a' })) }) as never;
    expect(examplesNamed(rule(['อ่านกฎ']))).toBe(RULE_EXAMPLES);
    expect(examplesNamed(rule(['ข้อแรกดูได้ในตัวอย่างที่ 3']))).toBe(3);
    expect(examplesNamed(rule(['ตัวอย่างทั้งสี่ใช้ข้อความเดียวกัน']))).toBe(4);
    expect(examplesNamed(rule(['ตัวอย่างทั้งสาม'], 2))).toBe(2);
    for (const u of authored.map(concise)) for (const s of u.steps) if (s.kind === 'rule') {
      const words = [...(s.paragraphs ?? []), ...(s.list ?? [])].join(' ');
      for (const m of words.matchAll(/ตัวอย่างที่ ([1-4])/g)) expect(s.examples.length, `${u.id} ${s.heading}`).toBeGreaterThanOrEqual(Number(m[1]));
    }
  });
  it('is what learners are served', () => {
    for (const { unit } of library().units) {
      expect(unit.steps.some((s) => s.kind === 'finish'), unit.id).toBe(false);
      expect(unit.steps.filter((s) => s.kind === 'example'), unit.id).toHaveLength(1);
    }
  });
});
