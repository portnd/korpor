import { createElement, isValidElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { library } from '@/content/library';
import { pointersIn } from '@/content/references';
import { stimulusSchema, taskSchema, unitSchema, type Task } from '@/content/schema';
import { oneHalfName, tellFigure, tellFigures } from '@/engine/generators/figure-words';
import type { Figure, Stimulus } from '@/engine/item';
import { Examples } from '@/ui/Examples';
import { sizeFor } from '@/ui/Figure';
import { StimulusView } from '@/ui/Question';
import { blankAnswer, isReady, isRight, picturesOf, type TaskAnswer } from '@/ui/unit-task';
import { Steps, UnitTask } from '@/ui/UnitTask';

const fig = (shape: Figure['shape'], count = 1, fill: Figure['fill'] = 'solid', turn = 0): Figure => ({ shape, count, fill, turn });
const row = [fig('arrow', 1, 'half'), fig('arrow', 1, 'half', 90), fig('arrow', 1, 'half', 180)];
const choose: Task = { type: 'choose', prompt: 'รูปที่มาแทนเครื่องหมาย ? คือข้อใด', answer: 2, options: [
  { figure: fig('arrow', 1, 'half', 90), why: 'ลับหนึ่ง' }, { figure: fig('arrow', 1, 'half', 180), why: 'ลับสอง' }, { figure: fig('arrow', 1, 'half', 270), why: 'ลับสาม' }, { figure: fig('arrow', 1, 'empty', 270), why: 'ลับสี่' }] };
const draw = (task: Task, answer: TaskAnswer = blankAnswer(task), checked = false): string => renderToStaticMarkup(createElement(UnitTask, { task, skill: 'figure', answer, checked, onAnswer: () => undefined, name: 't', seed: 1 }));
const { unit } = library().units[0] ?? { unit: null };
if (unit === null) throw new Error('no units');
const withRule = (change: object): boolean => unitSchema.safeParse({ ...unit, steps: unit.steps.map((s) => (s.kind === 'rule' ? { ...s, examples: s.examples.map((e) => ({ ...e, ...change })) } : s)) }).success;

describe('the fields for pictures in lessons', () => {
  it('takes a picture as a choice in place of its text, for every choice or for none', () => {
    expect(taskSchema.safeParse(choose).success).toBe(true);
    const { options } = choose;
    for (const first of [{ text: 'ก', why: 'ข' }, { why: 'ข' }, { text: 'ก', figure: row[0], why: 'ข' }]) expect(taskSchema.safeParse({ ...choose, options: [first, ...options.slice(1)] }).success).toBe(false);
    expect(taskSchema.safeParse({ ...choose, options: options.map((_, i) => ({ text: String(i), why: 'ข' })) }).success).toBe(true);
  });
  it('lets an example, a sorted item and a worked step carry pictures, and refuses one that shows nothing', () => {
    expect(withRule({})).toBe(true); expect(withRule({ show: undefined, figures: row, answerFigure: row[0] })).toBe(true); expect(withRule({ figures: row })).toBe(true); expect(withRule({ show: undefined })).toBe(false);
    const item = { group: 0, why: 'ก' }, sort = (x: object): boolean => taskSchema.safeParse({ type: 'sort', prompt: 'ก', groups: ['a', 'b'], items: [{ ...item, ...x }, { ...item, text: 'ข' }, { ...item, text: 'ค', group: 1 }] }).success;
    expect(sort({ figures: row })).toBe(true); expect(sort({ text: 'ก', figures: row })).toBe(true); expect(sort({})).toBe(false);
    const again = (steps: unknown[]): boolean => unitSchema.safeParse({ ...unit, again: { ...unit.again, steps } }).success;
    expect(again(['ก', { text: 'ข', figures: row }])).toBe(true); expect(again(['ก', { figures: row }])).toBe(false);
  });
  it('refuses a pair with a half missing', () => {
    const ok = (s: object): boolean => stimulusSchema.safeParse({ id: 'a', title: 'ก', pair: true, ...s }).success, [a, b, c] = row;
    expect(ok({ figures: row })).toBe(true); expect(ok({ figures: [a, b] })).toBe(false); expect(ok({ figures: [a, b], whole: true })).toBe(true); expect(ok({ figures: row, whole: true })).toBe(false); expect(ok({ figures: [a, b, c, a], whole: true })).toBe(true);
    expect(withRule({ figures: [a, b], pair: true })).toBe(false);
  });
  it('still reads a table with a unit, and one without', () => {
    const table = { caption: 'ตารางจด', head: ['รูปที่', '1'], rows: [['จำนวน', '2']] };
    for (const t of [table, { ...table, unit: 'รูป' }]) expect(stimulusSchema.safeParse({ id: 'a', title: 'ก', table: t }).success).toBe(true);
  });
  it('finds an explanation that only points, also inside a step with pictures', () => {
    expect(pointersIn({ steps: ['ก', { text: 'เหมือนข้อก่อน', figures: row }] })).toEqual(['เหมือนข้อก่อน']); expect(pointersIn({ text: 'เหมือนข้อก่อน' })).toEqual([]);
  });
});

describe('choosing a picture', () => {
  it('draws each choice in a tall enough target and speaks its description', () => {
    const out = draw(choose);
    expect(out.match(/<input type="radio"/g)).toHaveLength(4); expect(out.match(/<svg/g)).toHaveLength(4); expect(out.match(/min-h-13/g)).toHaveLength(4);
    for (const f of picturesOf(choose) ?? []) expect(out).toContain(`<span class="sr-only">${tellFigure(f)}</span>`);
    expect(out.match(/aria-hidden="true" class="text-ink"/g)).toHaveLength(4);
  });
  it('says nothing about the answer before it is checked', () => {
    for (const answer of [blankAnswer(choose), { picks: [2], typed: '' }, { picks: [0], typed: '' }]) { const out = draw(choose, answer); for (const part of ['ลับ', 'คำตอบ', 'ถูกต้อง', 'border-good', 'border-wrong', 'ที่คุณเลือก']) expect(out).not.toContain(part); }
    // The one picked looks the same whether it is right or wrong.
    const bare = (k: number): string => /<label[^>]* border-pop bg-tint [^>]*>/.exec(draw(choose, { picks: [k], typed: '' }))?.[0] ?? `no picked choice ${String(k)}`;
    expect(bare(2)).toBe(bare(0));
  });
  it('marks the right and the wrong picture and gives both reasons once checked', () => {
    const wrong = draw(choose, { picks: [0], typed: '' }, true), right = draw(choose, { picks: [2], typed: '' }, true);
    for (const part of ['ลับหนึ่ง', 'ลับสาม', 'ที่คุณเลือก', 'คำตอบ', 'ยังไม่ถูก']) expect(wrong).toContain(part);
    expect(wrong).not.toContain('ลับสอง'); expect(right).toContain('ถูกต้อง'); expect(right).toContain('ลับสาม'); expect(right).not.toContain('ที่คุณเลือก');
    expect(wrong).toContain('<fieldset disabled="">');
  });
  it('answers like a choice of texts', () => {
    expect(blankAnswer(choose)).toEqual({ picks: [], typed: '' }); expect(isReady(choose, blankAnswer(choose))).toBe(false);
    const onAnswer = vi.fn(), find = (n: ReactNode): ((i: number) => void) | undefined => { if (Array.isArray(n)) return n.map(find).find((x) => x !== undefined); if (!isValidElement<{ onChoose?: (i: number) => void; children?: ReactNode }>(n)) return undefined; return n.props.onChoose ?? find(n.props.children); };
    find(UnitTask({ task: choose, skill: 'figure', answer: blankAnswer(choose), checked: false, onAnswer, name: 't', seed: 1 }))?.(2);
    expect(onAnswer).toHaveBeenCalledWith({ picks: [2], typed: '' }); expect(isReady(choose, { picks: [2], typed: '' })).toBe(true); expect(isRight(choose, { picks: [2], typed: '' })).toBe(true); expect(isRight(choose, { picks: [1], typed: '' })).toBe(false);
    expect(find(UnitTask({ task: choose, skill: 'figure', answer: blankAnswer(choose), checked: true, onAnswer, name: 't', seed: 1 }))).toBeUndefined();
  });
  it('leaves choices of text as they were', () => { const out = draw({ type: 'choose', prompt: 'ก', answer: 0, options: [{ text: 'ขวา', why: 'x' }, { text: 'ซ้าย', why: 'y' }] }); expect(out).not.toContain('<svg'); expect(out).toContain('<span class="read grow !leading-relaxed">ขวา</span>'); });
});

describe('rows of pictures', () => {
  const view = (s: Partial<Stimulus>, beside?: Figure[]): string => renderToStaticMarkup(createElement(StimulusView, { s: { id: '', title: 'ดูรูป', figures: row, ...s }, beside }));
  it('ends with a question box unless the row is whole', () => { expect(view({})).toContain('>?</li>'); expect(view({ numbered: true })).toContain('>?</span>'); for (const numbered of [false, true]) expect(view({ whole: true, numbered })).not.toContain('>?<'); });
  it('prints and speaks the places only when asked', () => {
    expect(view({})).not.toContain('รูปที่ 1'); const out = view({ numbered: true });
    for (const n of [1, 2, 3]) { expect(out).toContain(`รูปที่ ${String(n)} ลูกศรทึบครึ่ง`); expect(out).toContain(`text-soft">${String(n)}</span>`); }
    expect(view({ numbered: true, pair: true })).toBe(view({ pair: true }));
  });
  it('gives the question box its own place, so that "picture 4" can be found', () => {
    const out = view({ numbered: true }); expect(out).toMatch(/<span class="sr-only">รูปที่ 4<\/span><span class="[^"]*">\?<\/span><span aria-hidden="true" class="[^"]*">4<\/span>/);
    expect(view({ pair: true })).toMatch(/text-soft">4<\/span>\?<\/li>/); expect(view({ numbered: true, whole: true })).not.toContain('รูปที่ 4'); expect(view({})).not.toContain('>4<');
  });
  it('draws one or two pictures larger, at one size for the whole question', () => {
    const sizes = (out: string): string[] => [...new Set([...out.matchAll(/<svg[^>]* height="(\d+)"/g)].map((m) => m[1] ?? ''))];
    expect([1, 2, 3, 6].map((n) => sizeFor([fig('circle'), fig('circle', n)]))).toEqual([52, 39, 26, 26]);
    expect(sizes(view({}))).toHaveLength(1); expect(Number(sizes(view({}))[0])).toBeGreaterThan(Number(sizes(view({ figures: [fig('arrow', 3), fig('arrow')] }))[0])); expect(sizes(view({}, [fig('arrow', 5)]))).toEqual(sizes(view({ figures: [fig('arrow', 3), fig('arrow')] })));
  });
  it('keeps a space between the table and the boxes, and leaves out a unit that is not there', () => {
    const table = { caption: 'ตารางจด', head: ['รูปที่', '1'], rows: [['จำนวน', '2']] };
    expect(view({ table })).toContain('<div class="mt-4"><ol'); expect(view({ table })).not.toContain('หน่วย'); expect(view({ table: { ...table, unit: 'รูป' } })).toContain('ตารางจด หน่วย: รูป');
    const wide = { ...table, rows: [['จำนวน', '?']] }; expect(view({ table: wide })).not.toContain('หน่วย');
  });
  it('gives one filling one spoken name in a whole question', () => {
    const half = [fig('circle', 1, 'half'), fig('square', 1, 'half')], arrow = [fig('arrow', 1, 'half')];
    expect(tellFigures(half)).toEqual(['วงกลมทึบครึ่งซ้าย 1 รูป', 'สี่เหลี่ยมทึบครึ่งซ้าย 1 รูป']); expect(tellFigures(half, arrow)).toEqual(['วงกลมทึบครึ่ง 1 รูป', 'สี่เหลี่ยมทึบครึ่ง 1 รูป']); expect(oneHalfName(arrow)('ทึบครึ่งซ้าย')).toBe('ทึบครึ่งซ้าย');
    expect(view({ figures: half }, arrow)).toContain('วงกลมทึบครึ่ง 1 รูป');
  });
  it('shows pictures in examples, sorted items and worked steps, with their words', () => {
    const list = [{ figures: row, notes: ['หมุน'], answer: 'ชี้ซ้าย', answerFigure: fig('arrow', 1, 'half', 270) }], out = renderToStaticMarkup(createElement(Examples, { list }));
    expect(out.match(/<svg/g)).toHaveLength(4); expect(out).toContain('รูปที่ 3 ลูกศรทึบครึ่ง ชี้ลง'); expect(out.match(/>\?<\/span>/g)).toHaveLength(1); expect(renderToStaticMarkup(createElement(Examples, { list: [{ ...list[0], notes: ['ก'], answer: 'ข', whole: true }] }))).not.toContain('>?<');
    const steps = renderToStaticMarkup(createElement(Steps, { list: ['ก', { text: 'เหลือสองข้อ', figures: row.slice(0, 2) }], shown: 2 })); expect(steps).toContain('เหลือสองข้อ'); expect(steps.match(/<svg/g)).toHaveLength(2); expect(steps).not.toContain('>?<');
    const sort: Task = { type: 'sort', prompt: 'ก', groups: ['วน', 'ไม่วน'], items: [{ figures: row, group: 0, why: 'ลับหนึ่ง' }, { text: 'คำ', group: 1, why: 'ลับสอง' }, { text: 'ดู', figures: row, group: 1, why: 'ลับสาม' }] };
    const open = draw(sort); expect(open).toContain(`<legend class="sr-only">${tellFigures(row).join(', ')}</legend>`); expect(open).not.toContain('ลับ'); expect(open.match(/<svg/g)).toHaveLength(6); expect(open.match(/min-h-11/g)).toHaveLength(6); expect(draw(sort, { picks: [1, 1, 1], typed: '' }, true)).toContain('ลับหนึ่ง');
  });
});

describe('what reaches the page', () => {
  it('has no field on a stimulus that could carry a key', () => {
    for (const extra of ['answer', 'answerFigure', 'key', 'why']) expect(stimulusSchema.safeParse({ id: 'a', title: 'ก', figures: row, [extra]: row[0] }).success, extra).toBe(false);
  });
});
