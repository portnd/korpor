import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SIGNS, signsFont } from '../scripts/signs-font.ts';
import { lessonSchema, unitSchema } from '@/content/schema';
import { library } from '@/content/library';
import { currentForecast } from '@/server/study';
import { Examples } from '@/ui/Examples';
import { countText, place, rangeText, TICKS } from '@/ui/forecast-chart';
import { ForecastKey, ForecastRows, MissBars } from '@/ui/ForecastChart';
import { LessonTable } from '@/ui/LessonTable';
import { nextMatch } from '@/ui/next-match';
import { isAnswered, PracticeBar } from '@/ui/PracticeBar';
import { AfterTry, LESSON_STARTS, stepName, UnitRunner } from '@/ui/UnitRunner';

describe('nextMatch', () => {
  const blank = (x: number | null): boolean => x === null;
  it('finds the next one after the current place', () => { expect(nextMatch([null, 1, null, null], 0, blank)).toBe(2); });
  it('goes round to the start', () => { expect(nextMatch([null, 1, 2, 3], 2, blank)).toBe(0); });
  it('returns the current place when it is the only one', () => { expect(nextMatch([1, null, 3], 1, blank)).toBe(1); });
  it('returns nothing when none match', () => { expect(nextMatch([1, 2], 0, blank)).toBeUndefined(); expect(nextMatch([], 0, blank)).toBeUndefined(); });
});

describe('LessonTable', () => {
  const html = (head: string[], rows: string[][]): string => renderToStaticMarkup(createElement(LessonTable, { head, rows }));
  it('keeps a short table as a table on a phone', () => { expect(html(['ก', 'ข'], [['1', '2']])).not.toContain('cards'); });
  it('does not count Thai marks that take no width', () => { expect(html(['ข้อที่ 1', 'ข้อที่ 2', 'ตอบ'], [['ไม่แน่ชัด', 'ไม่แน่ชัด', 'ไม่แน่ชัดทั้งคู่']])).not.toContain('cards'); });
  it('turns a table of sentences into cards that carry the column names', () => {
    const out = html(['ส่วน', 'มีหน่วยใดบ้าง'], [['ส่วนกลาง', 'สำนักนายกรัฐมนตรี กระทรวง ทบวง กรม']]);
    expect(out).toContain('cards');
    expect(out).toContain('data-head="มีหน่วยใดบ้าง"');
  });
});

describe('examples in units', () => {
  const { unit } = library().units[0] ?? { unit: null };
  it('refuses a rule that only tells', () => {
    if (unit === null) throw new Error('no units');
    expect(unitSchema.safeParse(unit).success).toBe(true);
    const bare = { ...unit, steps: unit.steps.map((s) => (s.kind === 'rule' ? { ...s, examples: [] } : s)) };
    expect(unitSchema.safeParse(bare).success).toBe(false);
  });
  it('refuses a lesson section that only tells', () => {
    const lesson = library().lessons.get('symbolic');
    if (lesson === undefined) throw new Error('no lesson');
    expect(lessonSchema.safeParse(lesson).success).toBe(true);
    expect(lessonSchema.safeParse({ ...lesson, sections: lesson.sections.map((s) => ({ ...s, examples: [] })) }).success).toBe(false);
  });
  it('folds the examples past the first ones and keeps their numbers', () => {
    const list = ['a', 'b', 'c'].map((show) => ({ show, notes: ['n'], answer: 'x' }));
    const out = renderToStaticMarkup(createElement(Examples, { list, first: 2 }));
    expect(out.indexOf('ตัวอย่างที่ 2')).toBeLessThan(out.indexOf('<details>'));
    expect(out.indexOf('ตัวอย่างที่ 3')).toBeGreaterThan(out.indexOf('<details>'));
    expect(renderToStaticMarkup(createElement(Examples, { list }))).not.toContain('<details>');
  });
  it('shows the case, the thinking and the result', () => {
    const out = renderToStaticMarkup(createElement(Examples, { list: [{ show: 'A > B', notes: ['ดู B'], answer: 'จริง' }] }));
    for (const part of ['ตัวอย่างที่ 1', 'A &gt; B', 'ดู B', 'จริง']) expect(out).toContain(part);
  });
});

describe('the bar under a question', () => {
  const none = (): void => undefined;
  const bar = (over: Partial<Parameters<typeof PracticeBar>[0]>): string => renderToStaticMarkup(createElement(PracticeBar, {
    sent: null, guessed: false, onGuess: none, onBack: none, backTo: '/home', onStop: null, busy: false,
    send: { label: 'ตรวจคำตอบ', ready: true, go: none }, next: { label: 'ข้อต่อไป', go: none }, ...over,
  }));
  it('offers the way back on every question, and out of the set from the first', () => {
    expect(bar({})).toMatch(/<button[^>]*>ย้อนกลับ/);
    expect(bar({ onBack: null })).toMatch(/<a [^>]*href="\/home"[^>]*>ย้อนกลับ/);
  });
  it('keeps the way back after the answer is checked', () => {
    const sent = bar({ sent: { text: 'ยังไม่ถูก', right: false } });
    expect(sent).toContain('ย้อนกลับ');
    expect(sent).toContain('ข้อต่อไป');
  });
  it('offers no second try on a question already answered', () => {
    const sent = bar({ sent: { text: 'ตอบไปแล้ว', right: null }, onStop: none });
    for (const gone of ['ตรวจคำตอบ', 'ข้อนี้เดา', 'พอแค่นี้']) expect(sent).not.toContain(gone);
  });
  it('knows an answered question with or without feedback', () => {
    expect(isAnswered({ choice: null, feedback: null })).toBe(false);
    expect(isAnswered({ choice: 0, feedback: null })).toBe(true);
    expect(isAnswered({ choice: 2, feedback: { correct: true, answer: 2, steps: [], trap: null, source: null, why: null, learn: null } })).toBe(true);
  });
});

describe('opening a unit', () => {
  const units = library().units.map((u) => u.unit);
  const page = (at: number): string => {
    const unit = units[0];
    if (unit === undefined) throw new Error('no units');
    return renderToStaticMarkup(createElement(UnitRunner, { unit, topic: 'หัวข้อ บทที่ 1 จาก 2', at, stage: 0, waiting: null, left: 30, exit: { href: '/learn', label: 'กลับไปบทเรียนทั้งหมด' }, next: null, testWaiting: false }));
  };
  it('says that the lesson comes after the question, and offers to skip to it', () => {
    expect(page(0)).toContain('ลองทำก่อน 1 ข้อ แล้วเริ่มบทเรียน');
    expect(page(0)).toContain('ข้ามไปบทเรียนเลย');
  });
  it('has a way back on every screen, the opening question and the test page included', () => {
    const unit = units[0];
    expect(unit).toBeDefined();
    expect(page(0)).toMatch(/<a [^>]*href="\/learn"[^>]*>ย้อนกลับ/);
    for (let at = 1; at <= (unit?.steps.length ?? 0); at++) expect(page(at), String(at)).toMatch(/<button[^>]*>ย้อนกลับ/);
  });
  it('lists every screen by name in the contents', () => {
    const steps = units[0]?.steps ?? [];
    for (const s of steps) expect(page(0)).toContain(renderToStaticMarkup(createElement('i', null, stepName(s))).slice(3, -4));
    expect(units.flatMap((u) => u.steps).filter((s) => stepName(s).trim() === '')).toEqual([]);
  });
  it('says so only on the first screen', () => { expect(page(LESSON_STARTS)).not.toContain('ข้ามไปบทเรียนเลย'); });
  it('keeps the lesson as the main way on, and offers the test only to those who knew the answer', () => {
    const after = (knows: boolean): string => renderToStaticMarkup(createElement(AfterTry, { knows, onLesson: () => undefined, onTest: () => undefined }));
    expect(after(true)).toMatch(/btn-plain[^>]*>ข้ามไปทดสอบ<.*btn-main[^>]*>เริ่มบทเรียน</);
    expect(after(false)).toContain('เริ่มบทเรียน');
    expect(after(false)).not.toContain('ทดสอบ');
  });
  it('lands on teaching, never on another question, in every unit', () => {
    expect(units.length).toBeGreaterThan(0);
    expect(units.filter((u) => u.steps[0]?.kind !== 'try' || u.steps[LESSON_STARTS]?.kind !== 'rule').map((u) => u.id)).toEqual([]);
  });
});

describe('forecast chart', () => {
  it('places counts on one scale and never outside it', () => { expect([0, 3, 12, 20, -1].map((n) => place(n))).toEqual(['0%', '25%', '100%', '100%', '0%']); });
  it('says counts the way people do', () => {
    expect([0.3, 0.6, 4.9].map(countText)).toEqual(['ไม่ถึง 1 ข้อ', 'ราว 1 ข้อ', 'ราว 5 ข้อ']);
    expect([rangeText(4, 6), rangeText(2, 2)]).toEqual(['4 ถึง 6 ข้อ', '2 ข้อ']);
  });
  it('has room for every range in the real forecast', () => {
    for (const topics of Object.values(currentForecast())) for (const t of topics) expect(Math.max(t.high, t.mean)).toBeLessThanOrEqual(TICKS[TICKS.length - 1] ?? 0);
  });
  it('writes every topic and range as text, largest first', () => {
    const topics = currentForecast().english, html = renderToStaticMarkup(createElement(ForecastRows, { topics, name: (t: string) => `<${t}>` }));
    const order = [...topics].sort((a, b) => b.mean - a.mean).map((t) => html.indexOf(`&lt;${t.topic}&gt;`));
    expect(order.every((at, i) => at > (order[i - 1] ?? -1))).toBe(true);
    for (const t of topics) expect(html).toContain(rangeText(t.low, t.high));
  });
  it('explains both marks with a real topic', () => {
    const topic = currentForecast().english[0];
    if (topic === undefined) throw new Error('no topic');
    const html = renderToStaticMarkup(createElement(ForecastKey, { topic, name: 'บทสนทนา' }));
    for (const part of ['แถบสีทึบ', 'เส้นสีทอง', countText(topic.mean), rangeText(topic.low, topic.high)]) expect(html).toContain(part);
  });
  it('colours only the product’s own bar', () => {
    const html = renderToStaticMarkup(createElement(MissBars, { rows: [{ name: 'a', note: 'n', miss: 0.5, own: true }, { name: 'b', note: 'n', miss: 2.5 }] }));
    expect(html.match(/bg-pop/g)).toHaveLength(1);
    expect(html).toContain('พลาด 2.5 ข้อ');
  });
});

describe('signs font', () => {
  it('matches the script that draws it and holds every struck sign the questions print', () => {
    for (const w of [400, 700] as const) expect(readFileSync(new URL(`../src/app/fonts/signs-${String(w)}.ttf`, import.meta.url)).equals(signsFont(w))).toBe(true);
    const printed = new Set((JSON.stringify(library().units) + readFileSync(new URL('../src/engine/generators/symbolic.ts', import.meta.url), 'utf8')).match(/[\u226e-\u2275]/g));
    expect(printed.size).toBeGreaterThanOrEqual(2);
    for (const sign of printed) expect(Object.keys(SIGNS).map(Number)).toContain(sign.codePointAt(0));
  });
});
