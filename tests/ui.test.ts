import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SIGNS, signsFont } from '../scripts/signs-font.ts';
import { lessonSchema, unitSchema } from '@/content/schema';
import { library } from '@/content/library';
import { asWorked } from '@/ui/unit-task';
import { currentForecast } from '@/server/study';
import { Examples } from '@/ui/Examples';
import { countText, place, rangeText, TICKS } from '@/ui/forecast-chart';
import { ForecastKey, ForecastRows, MissBars } from '@/ui/ForecastChart';
import { AfterTable, LessonTable, SeriesRow } from '@/ui/LessonTable';
import { nextMatch } from '@/ui/next-match';
import { isAnswered, PracticeBar } from '@/ui/PracticeBar';
import { stepName, UnitRunner } from '@/ui/UnitRunner';
import { finishHeading, mistakeText, WorkedTask } from '@/ui/UnitTask';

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
    sent: null, guessed: false, onGuess: none, onBack: none, backTo: '/home', backLabel: '‹ กลับไปหน้าวันนี้', onStop: null, busy: false,
    send: { label: 'ตรวจคำตอบ', ready: true, go: none }, next: { label: 'ข้อต่อไป', go: none }, ...over,
  }));
  it('offers the way back on every question, and out of the set from the first', () => {
    expect(bar({})).toMatch(/<button[^>]*>‹ ข้อก่อน/);
    expect(bar({ onBack: null })).toMatch(/<a [^>]*href="\/home"[^>]*>‹ กลับไปหน้าวันนี้/);
  });
  it('keeps the way back after the answer is checked', () => {
    const sent = bar({ sent: { text: 'ยังไม่ถูก', right: false } });
    expect(sent).toContain('‹ ข้อก่อน');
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
  it('explains instead of quizzing: every question is shown with its answer, and nothing waits to be checked', () => {
    const unit = units[0];
    for (let at = 0; at < (unit?.steps.length ?? 0); at++) {
      const html = page(at);
      expect(html, String(at)).not.toContain('ตรวจคำตอบ');
      expect(html, String(at)).not.toContain('ข้อนี้เดา');
      if (unit?.steps[at]?.kind === 'try' || unit?.steps[at]?.kind === 'do') expect(html, String(at)).toMatch(/text-good|bubble-good|border-good/);
    }
  });
  it('shows each question of a unit as a worked example: the question, then เฉลย, and nothing to type, tap or check', () => {
    for (const unit of units) for (const [at, st] of unit.steps.entries()) {
      if (!('task' in st)) continue;
      const html = renderToStaticMarkup(createElement(WorkedTask, { task: st.task, skill: unit.skill, name: 't', seed: at }));
      expect(html, `${unit.id} ${String(at)}`).toContain('เฉลย');
      expect(html, `${unit.id} ${String(at)}`).not.toMatch(/<input(?![^>]*type="radio")|<button|role="status"|ที่คุณเลือก|ที่คุณตอบ|แตะทีละข้อ/);
      // A number is shown, not typed in.
      if (st.task.type === 'number') { expect(html).toContain(st.task.answer.toLocaleString('en-US')); expect(st.task.prompt, unit.id).not.toMatch(/พิมพ์/); }
    }
  });
  it('drops the do-it-yourself heading of a finish page, keeping what names the question', () => {
    expect(finishHeading('เหลือขั้นสุดท้าย คุณทำต่อ')).toBeNull();
    expect(finishHeading('ตารางที่สอง ข้อ 3: เหลือขั้นสุดท้าย คุณทำต่อ')).toBe('ตารางที่สอง ข้อ 3');
    expect(finishHeading('ทำต่ออีกขั้นเดียว: คิดเงินเพิ่ม')).toBe('คิดเงินเพิ่ม');
    expect(units.flatMap((u) => u.steps).filter((s) => s.kind === 'finish').map(stepName).filter((n) => /คุณ|ทำเอง|ทำต่อ|ให้แค่|เหลือ/.test(n))).toEqual([]);
  });
  it('says a common wrong answer once, with its reason', () => {
    expect(mistakeText({ value: 73, why: '73 คือ 53 + 20' })).toBe('73 คือ 53 + 20');
    expect(mistakeText({ value: 1250, why: '1,250 ใช้ผลต่างเดิม' })).toBe('1,250 ใช้ผลต่างเดิม');
    expect(mistakeText({ value: 1250, why: 'ลืมบวก' })).toBe('1,250 ลืมบวก');
  });
  it('names where every button leads, and leaves the test page out of the unit, not into its last screen', () => {
    const unit = units[0], last = unit?.steps.length ?? 0;
    expect(unit).toBeDefined();
    expect(page(0).match(/<a [^>]*href="\/learn"[^>]*>‹ /g)).toHaveLength(1);
    for (let at = 1; at < last; at++) expect(page(at), String(at)).toMatch(/<button[^>]*>‹ หน้าก่อน/);
    for (let at = 0; at < last - 1; at++) expect(page(at), String(at)).toMatch(/หน้าถัดไป ›|ดูขั้นต่อไป/);
    expect(page(last - 1)).toContain('ไปทดสอบท้ายบท ›');
    expect(page(last)).not.toContain('หน้าก่อน');
    expect(page(last).match(/<a [^>]*href="\/learn"[^>]*>‹ /g)).toHaveLength(1);
    for (let at = 0; at <= last; at++) expect(page(at), String(at)).not.toMatch(/>(?:ออก|ย้อนกลับ|ต่อไป)</);
  });
  it('offers the unit before and after on the test page, and a contents button that says what it is', () => {
    const unit = units[0], last = unit?.steps.length ?? 0;
    const at = (around: Parameters<typeof UnitRunner>[0]['around']): string => renderToStaticMarkup(createElement(UnitRunner, { unit: unit as never, topic: '', at: last, stage: 0, waiting: null, left: 30, exit: { href: '/learn', label: 'กลับไปบทเรียนทั้งหมด' }, next: null, testWaiting: false, around }));
    const both = at({ before: { href: '/unit/a', title: 'บทหนึ่ง' }, after: { href: '/unit/c', title: 'บทสาม' } });
    expect(both).toMatch(/href="\/unit\/a"[^>]*>.*‹ บทก่อนหน้า.*บทหนึ่ง/);
    expect(both).toMatch(/href="\/unit\/c"[^>]*>.*ข้ามไปบทถัดไป ›.*บทสาม/);
    const first = at({ before: null, after: { href: '/unit/c', title: 'บทสาม' } });
    expect(first).not.toContain('บทก่อนหน้า');
    expect(at({ before: null, after: null })).not.toContain('บทอื่นในเรื่องนี้');
    expect(page(1)).toMatch(/<button[^>]*class="btn btn-plain[^"]*"[^>]*>.*สารบัญ/);
  });
  it('opens on a front page that says what the unit is, with one main way in and the rest a tap away', () => {
    const unit = units[0], last = unit?.steps.length ?? 0;
    const front = (resume: number | 'again', more: Partial<Parameters<typeof UnitRunner>[0]> = {}): string => renderToStaticMarkup(createElement(UnitRunner, { unit: unit as never, topic: 'อนุกรม บทที่ 3 จาก 8', at: 'cover', resume, stage: 0, waiting: null, left: 30, exit: { href: '/learn', label: 'กลับไปบทเรียนทั้งหมด' }, next: null, testWaiting: false, ...more }));
    const fresh = front(0);
    for (const words of ['อนุกรม บทที่ 3 จาก 8', unit?.title ?? '', 'ยังไม่ได้เริ่ม', 'เริ่มเรียน ›', 'เริ่มทดสอบท้ายบท', 'ฝึกบทนี้ 10 ข้อ', `ในบทนี้มี ${String(last)} หน้า`]) expect(fresh).toContain(renderToStaticMarkup(createElement('i', null, words)).slice(3, -4));
    expect(fresh).not.toContain('ทดสอบท้ายบท</h2>');
    expect(fresh).not.toContain('role="progressbar"');
    expect(fresh).not.toContain('class="dock"');
    expect(fresh.match(/class="btn btn-main/g)).toHaveLength(1);
    expect(front(4)).toContain('เรียนต่อหน้า 5 จาก');
    expect(front(4)).toContain('อ่านไปแล้ว 4 จาก');
    expect(front(last)).toMatch(/btn-main[^>]*>เริ่มทดสอบท้ายบท ›/);
    expect(front('again')).toContain('ดูวิธีทำอีกแบบ ›');
    expect(front(last, { stage: 1, waiting: 'รอวันที่ 5', next: { href: '/unit/b', title: 'บทถัดไป' } })).toMatch(/href="\/unit\/b"[^>]*>เรียนบทถัดไป ›/);
    expect(front(0, { testWaiting: true })).toMatch(/btn-main[^>]*>ทำทดสอบที่ค้างไว้ต่อ ›/);
    expect(page(0)).toContain('‹ หน้าแรกของบท');
    expect(page(0)).toContain('หน้าแรกของบท');
  });
  it('lists every screen by name in the contents', () => {
    const steps = units[0]?.steps ?? [];
    for (const s of steps) expect(page(0)).toContain(renderToStaticMarkup(createElement('i', null, stepName(s))).slice(3, -4));
    expect(units.flatMap((u) => u.steps).filter((s) => stepName(s).trim() === '')).toEqual([]);
  });
  it('opens every unit on an exam question worked out, then the rule', () => {
    expect(units.length).toBeGreaterThan(0);
    expect(units.filter((u) => u.steps[0]?.kind !== 'try' || u.steps[1]?.kind !== 'rule').map((u) => u.id)).toEqual([]);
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

describe('a task shown worked out', () => {
  it('drops the invitation to try first, and keeps what explains the question', () => {
    expect([
      'ลองทำก่อนหนึ่งข้อ เดาได้ บทนี้จะอธิบายทุกขั้น\n\nกำหนดให้ a ◇ b = 3a + b',
      'ลองทำก่อนหนึ่งข้อ ≯ อ่านว่า ไม่มากกว่า\n\nข้อสรุปที่ 1',
      'คราวนี้ผลบวกอยู่ในเงื่อนไข ลองทำดูก่อน\n\nข้อสรุปที่ 1',
      'ข้อนี้ถามทั้งกลุ่ม อ่านคำท้ายโจทย์ให้จบ แล้วลองดูก่อน\n\nวันนี้',
      'ต้องเพิ่มกี่เปอร์เซ็นต์ ลองข้อนี้ดูก่อน เดาได้\n\n100',
      'ให้แค่ที่เหลือตอนจบ ลองเดาดูก่อนว่าจะเดินกลับอย่างไร\n\nเงิน',
      'ลองใส่เลขง่าย ๆ แล้วดูว่าเท่ากันไหม',
      'บทก่อนสอนให้เขียนผลต่าง ลองใช้กับแถวนี้ก่อน\n\nจำนวนถัดไปคือข้อใด',
    ].map(asWorked)).toEqual([
      'กำหนดให้ a ◇ b = 3a + b',
      '≯ อ่านว่า ไม่มากกว่า\n\nข้อสรุปที่ 1',
      'คราวนี้ผลบวกอยู่ในเงื่อนไข\n\nข้อสรุปที่ 1',
      'ข้อนี้ถามทั้งกลุ่ม อ่านคำท้ายโจทย์ให้จบ\n\nวันนี้',
      'ต้องเพิ่มกี่เปอร์เซ็นต์\n\n100',
      'ให้แค่ที่เหลือตอนจบ\n\nเงิน',
      'ลองใส่เลขง่าย ๆ แล้วดูว่าเท่ากันไหม',
      'บทก่อนสอนให้เขียนผลต่าง\n\nจำนวนถัดไปคือข้อใด',
    ]);
  });
  it('leaves every lesson task with words to read', () => {
    for (const { unit } of library().units) for (const st of unit.steps) if ('task' in st) expect(asWorked(st.task.prompt).trim(), unit.id).not.toBe('');
  });
});

describe('the row above a lesson table', () => {
  it('shows every number of the row and the place still to find', () => {
    const html = renderToStaticMarkup(createElement(SeriesRow, { terms: ['5', '9', '17', '33', '65'] }));
    expect(html).toContain('โจทย์');
    expect(html).not.toContain('ตาราง');
    for (const t of ['5', '9', '17', '33', '65', '…']) expect(html).toContain(`>${t}<`);
  });
  it('says what the table shows under it', () => {
    expect(renderToStaticMarkup(createElement(AfterTable, { text: 'ตัวถัดไปคือ 129' }))).toContain('สรุป');
  });
});
