import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { everything, library } from '@/content/library';
import { taskSchema, unitSchema, type Task } from '@/content/schema';
import { knownText, shapeSchema, tellShape, turnOf, type Shape as ShapeData } from '@/content/shape';
import { Examples } from '@/ui/Examples';
import { Shape, strokesOf } from '@/ui/Shape';
import { LETTER, shapeGeometry, WIDEST, type Label, type Point } from '@/ui/shape-geometry';
import { blankAnswer } from '@/ui/unit-task';
import { UnitRunner } from '@/ui/UnitRunner';
import { Steps, UnitTask } from '@/ui/UnitTask';

const ok = (s: unknown): boolean => shapeSchema.safeParse(s).success;
const html = (shape: ShapeData): string => renderToStaticMarkup(createElement(Shape, { shape }));
const numbers = (text: string): number[] => (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => Number(n.replaceAll(',', '')));
const inner = (svg: string): string => [...svg.matchAll(/<text[^>]*>([^<]*)<|aria-label="([^"]*)"|<span[^>]*>([^<]*)</g)].map((m) => m[1] ?? m[2] ?? m[3] ?? '').join(' ');

/** One of each kind that holds together, and what breaks it. */
const KINDS: [ShapeData, ...object[]][] = [
  [{ kind: 'rect', unit: 'เมตร', wide: 3, long: 4, grid: true, walk: true }, { wide: 2.5 }, { long: 13 }, { hide: ['long'] }, { wide: 0 }, { colour: 'red' }],
  [{ kind: 'rect', unit: 'เมตร', wide: 11, long: 21, knows: 'area', hide: ['long'] }, { hide: undefined }, { hide: ['wide', 'long'] }, { hide: ['high'] }, { fill: 'one' }],
  [{ kind: 'two', unit: 'เมตร', call: 'ห้อง', first: { wide: 16, long: 28 }, second: { wide: 17, long: 25 } }, { call: 'room' }, { second: { wide: 17 } }],
  [{ kind: 'right', unit: 'เมตร', base: 36, high: 27, slant: 45, hide: ['slant'] }, { slant: 46 }, { high: 28 }, { squares: true }],
  [{ kind: 'right', base: 4, high: 3, slant: 5, squares: true }, { slant: 6 }, { hide: ['slant'] }],
  [{ kind: 'route', unit: 'เมตร', legs: [{ to: 'north', far: 10 }, { to: 'east', far: 6 }, { to: 'south', far: 2 }], straight: 10, hide: ['straight'] }, { straight: 11 }, { legs: [{ to: 'north', far: 6 }, { to: 'south', far: 8 }] }, { legs: [{ to: 'north', far: 10 }] }],
  [{ kind: 'triangle', unit: 'เมตร', base: 16, high: 15, foot: 8, slant: 17 }, { foot: 7 }, { slant: 18 }, { foot: 20 }, { knows: 'area' }, { split: true, hide: ['base'] }],
  [{ kind: 'parallelogram', unit: 'เมตร', base: 9, high: 5, slant: 6 }, { slant: 5 }],
  [{ kind: 'trapezium', unit: 'เมตร', top: 5, bottom: 7, high: 4 }, { top: 7 }],
  [{ kind: 'circle', unit: 'เมตร', radius: 21, show: 'radius', knows: 'edge', pi: '22/7', hide: ['radius'] }, { pi: undefined }, { hide: undefined }, { hide: ['diameter'] }, { half: true }, { pi: '3' }],
  [{ kind: 'wheel', unit: 'เซนติเมตร', radius: 35, show: 'diameter', pi: '22/7', hide: ['turn'] }, { pi: undefined }, { radius: -1 }],
  [{ kind: 'ring', unit: 'เมตร', wide: 20, long: 30, band: 2, path: 'inside', corners: true }, { band: 10 }, { band: 1.5, grid: true }, { path: 'around' }],
  [{ kind: 'rings', unit: 'เมตร', inner: 21, outer: 28, band: true, hide: ['outer'] }, { outer: 21 }],
  [{ kind: 'cut', unit: 'เมตร', wide: 4, long: 5, cut: { wide: 2, long: 2 }, place: 'corner', grid: true }, { cut: { wide: 4, long: 2 } }, { count: 2 }, { place: 'inside' }, { grid: undefined, place: 'inside', count: 2, cut: { wide: 1, long: 3 } }],
  [{ kind: 'box', unit: 'เมตร', wide: 2, long: 3, high: 4, cell: 1, layer: true }, { cell: 2 }, { high: undefined }, { water: 5 }, { cell: undefined }, { hide: ['water'] }],
];
/** Every screen of the lessons that has a drawing, with the words read beside it and, for a task still open, its answer. */
interface Placed { at: string; shape: ShapeData; text: string; task?: Task }
const placed: Placed[] = everything().units.flatMap(({ unit }) => [...unit.steps, { kind: 'example' as const, ...unit.again }].flatMap((s, i): Placed[] => {
  const at = `${unit.id}#${String(i + 1)}`, out: Placed[] = [];
  if (s.kind === 'rule') {
    const { examples, shape, ...rest } = s;
    if (shape !== undefined) out.push({ at, shape, text: JSON.stringify(rest) });
    for (const { shape: own, ...x } of examples) if (own !== undefined) out.push({ at, shape: own, text: JSON.stringify(x) });
  }
  if ((s.kind === 'example' || s.kind === 'finish') && s.shape !== undefined) out.push({ at, shape: s.shape, text: s.question, ...(s.kind === 'finish' && { task: s.task }) });
  if ('task' in s && s.task.shape !== undefined) out.push({ at, shape: s.task.shape, text: s.task.prompt, task: s.task });
  return out;
}));
const all: [string, ShapeData][] = [...KINDS.map(([s], i): [string, ShapeData] => [`${s.kind} ${String(i)}`, s]), ...placed.map((p): [string, ShapeData] => [p.at, p.shape])];

/** Whether a line passes through the box of a label, grown by `by` on every side. */
function crosses([x1, y1]: Point, [x2, y2]: Point, l: Label, by: number): boolean {
  const [w, h] = [l.wide / 2 + by, l.high / 2 + by], steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1)) + 1;
  return Array.from({ length: steps + 1 }, (_, i) => i / steps).some((t) => Math.abs(x1 + (x2 - x1) * t - l.at[0]) < w && Math.abs(y1 + (y2 - y1) * t - l.at[1]) < h);
}

describe('a drawing is made of lengths that fit together', () => {
  it.each(KINDS.map(([s, ...broken]) => [s.kind, s, broken] as const))('%s: takes good data and refuses bad', (_, good, broken) => {
    expect(ok(good)).toBe(true);
    for (const b of broken) expect(ok({ ...good, ...b }), JSON.stringify(b)).toBe(false);
  });
  it('works out what the question gives instead of a side, and one turn of a wheel', () => {
    expect(knownText({ kind: 'rect', unit: 'เมตร', wide: 11, long: 21, knows: 'area', hide: ['long'] })).toBe('พื้นที่ 231 ตารางเมตร');
    expect(knownText({ kind: 'rect', unit: 'เมตร', wide: 10, long: 25, knows: 'edge', hide: ['long'] })).toBe('ความยาวรอบ 70 เมตร');
    expect(knownText({ kind: 'circle', unit: 'เมตร', radius: 42, show: 'radius', knows: 'area', pi: '22/7', hide: ['radius'] })).toBe('พื้นที่ 5,544 ตารางเมตร');
    expect(knownText({ kind: 'circle', unit: 'เมตร', radius: 40, show: 'radius', knows: 'edge', pi: '3.14', hide: ['radius'] })).toBe('ความยาวรอบ 251.2 เมตร');
    expect([turnOf({ kind: 'wheel', radius: 35, show: 'radius', pi: '22/7' }), turnOf({ kind: 'wheel', radius: 25, show: 'radius', pi: '3.14' })]).toEqual([220, 157]);
  });
});

describe('where everything in a drawing goes', () => {
  it('keeps one scale: 27, 36 and 45 are drawn 27 : 36 : 45, and so is every other length', () => {
    const { lines, scale } = shapeGeometry({ kind: 'right', base: 36, high: 27, slant: 45 }), drawn = [27, 36, 45].map((n) => lines.filter((l) => l.far === n).map((l) => Math.hypot(l.to[0] - l.from[0], l.to[1] - l.from[1])));
    expect(drawn.map((d) => d.length)).toEqual([1, 1, 1]); expect((drawn[2]?.[0] ?? 0) / (drawn[0]?.[0] ?? 1)).toBeCloseTo(45 / 27); expect(drawn[0]?.[0]).toBeCloseTo(27 * scale);
    for (const [at, s] of all) { const g = shapeGeometry(s); for (const l of g.lines) if (l.far !== undefined) expect(Math.hypot(l.to[0] - l.from[0], l.to[1] - l.from[1]), at).toBeCloseTo(l.far * g.scale, 4); }
  });
  it('fits a 360 pixel phone at full size, with letters of 14 pixels or more', () => {
    expect(LETTER).toBeGreaterThanOrEqual(14);
    for (const [at, s] of all) { const g = shapeGeometry(s); expect(g.width, `${at} ${s.kind}`).toBeLessThanOrEqual(WIDEST); expect(g.height, at).toBeLessThanOrEqual(310); for (const l of g.labels) { expect(l.at[0] - l.wide / 2, at).toBeGreaterThanOrEqual(0); expect(l.at[0] + l.wide / 2, at).toBeLessThanOrEqual(g.width); } }
  });
  it.each(all)('%s: no label touches another one, a line or a dot', (_, s) => {
    const { labels, lines, dots, rounds } = shapeGeometry(s);
    for (const [i, a] of labels.entries()) {
      for (const b of labels.slice(i + 1)) expect(Math.abs(a.at[0] - b.at[0]) >= (a.wide + b.wide) / 2 + 2 || Math.abs(a.at[1] - b.at[1]) >= (a.high + b.high) / 2 - 1, `${a.text} / ${b.text}`).toBe(true);
      for (const l of lines) for (const [from, to] of strokesOf(l)) expect(crosses(from, to, a, 1), `${a.text} on a ${l.look} line`).toBe(false);
      for (const [x, y] of dots) expect(Math.abs(x - a.at[0]) >= a.wide / 2 + 4.5 || Math.abs(y - a.at[1]) >= a.high / 2 + 4.5, `${a.text} on a dot`).toBe(true);
      for (const { at: [x, y], r, half } of rounds) {
        const edge = Array.from({ length: 180 }, (_, k): Point => [x + r * Math.cos((k * Math.PI) / 90), y + r * Math.sin((k * Math.PI) / 90)]).filter(([, b]) => half !== true || b <= y);
        for (const p of edge) expect(crosses(p, p, a, 1), `${a.text} on a circle`).toBe(false);
      }
    }
  });
});

describe('what a drawing says', () => {
  it('is one picture with a spoken description of its lengths', () => {
    const s: ShapeData = { kind: 'rect', unit: 'เมตร', wide: 8, long: 15 }, page = html(s);
    expect(tellShape(s)).toBe('สี่เหลี่ยมผืนผ้า กว้าง 8 เมตร ยาว 15 เมตร'); expect(page).toContain(`role="img" aria-label="${tellShape(s)}"`); expect(page).toContain('กว้าง 8'); expect(page).toContain('ความยาวในรูปเป็นเมตร');
  });
  it('says a hidden length is unknown, and never gives its number', () => {
    const hidden: [ShapeData, number][] = [
      [{ kind: 'rect', unit: 'เมตร', wide: 11, long: 21, knows: 'area', hide: ['long'] }, 21], [{ kind: 'right', unit: 'เมตร', base: 7, high: 24, slant: 25, scene: 'pole', hide: ['high'] }, 24], [{ kind: 'route', unit: 'เมตร', legs: [{ to: 'north', far: 27 }, { to: 'east', far: 36 }], straight: 45, hide: ['straight'] }, 45],
      [{ kind: 'triangle', unit: 'เมตร', base: 14, high: 18, foot: 5, knows: 'area', hide: ['high'] }, 18], [{ kind: 'circle', unit: 'เมตร', radius: 49, show: 'radius', knows: 'edge', pi: '22/7', hide: ['radius'] }, 49], [{ kind: 'wheel', unit: 'เมตร', radius: 35, show: 'radius', pi: '22/7', hide: ['turn'] }, 220],
      [{ kind: 'rings', unit: 'เมตร', inner: 21, outer: 28, band: true, hide: ['outer'] }, 28], [{ kind: 'box', unit: 'เมตร', wide: 8, long: 9, water: 4, hide: ['water'] }, 4],
    ];
    for (const [s, n] of hidden) { expect(ok(s), s.kind).toBe(true); const said = inner(html(s)); expect(numbers(said), s.kind).not.toContain(n); expect(said, s.kind).toContain('ยังไม่รู้'); expect(said, s.kind).toContain('?'); }
  });
  it('tells the kinds apart', () => {
    const said = KINDS.map(([s]) => tellShape(s)); expect(new Set(said).size).toBe(said.length);
    for (const t of said) expect(t).not.toMatch(/undefined|NaN|false|true|\[/);
  });
});

describe('the drawings in the lessons', () => {
  it('shows only numbers that the words beside it name', () => {
    expect(placed.length).toBeGreaterThan(150);
    for (const p of placed) { const named = numbers(p.text); for (const n of shapeGeometry(p.shape).labels.flatMap((l) => (/^(เส้นที่ 1|2|3)$/.test(l.text) && p.shape.kind === 'wheel' ? [] : numbers(l.text)))) expect(named, `${p.at} ${p.shape.kind}`).toContain(n); }
  });
  it('never gives away the answer of an open task', () => {
    const open = placed.filter((p) => p.task !== undefined); expect(open.length).toBeGreaterThan(40);
    for (const p of open) {
      const t = p.task as Task, answer = t.type === 'number' ? [t.answer] : t.type === 'choose' ? numbers(t.options[t.answer]?.text ?? '') : [], given = numbers(p.text), said = numbers(inner(html(p.shape)));
      for (const n of answer) if (!given.includes(n)) expect(said, p.at).not.toContain(n);
      // A figure cut into cells could simply be counted.
      expect('grid' in p.shape || 'cell' in p.shape, p.at).toBe(false);
    }
  });
});

describe('where a lesson takes a drawing', () => {
  const shape: ShapeData = { kind: 'rect', unit: 'เมตร', wide: 8, long: 15 }, said = `aria-label="${tellShape(shape)}"`;
  // The authored unit, with every kind of screen: the one served is shown short and has no `finish`.
  const unit = everything().units.find((u) => u.unit.id === library().units[0]?.unit.id)?.unit ?? null;
  if (unit === null) throw new Error('no units');
  const why = 'ก', tasks: Task[] = [
    { type: 'choose', prompt: 'ถาม', answer: 0, shape, options: ['ก', 'ข', 'ค', 'ง'].map((text) => ({ text, why })) }, { type: 'number', prompt: 'ถาม', answer: 1, unit: 'เมตร', why, mistakes: [], shape },
    { type: 'sort', prompt: 'ถาม', groups: ['a', 'b'], shape, items: [{ text: 'ก', group: 0, why }, { text: 'ข', group: 1, why }, { text: 'ค', group: 1, why }] }, { type: 'order', prompt: 'ถาม', items: ['ก', 'ข', 'ค'], why, shape },
  ];
  it.each(tasks.map((t) => [t.type, t] as const))('a %s task, after its question', (_, t) => {
    expect(taskSchema.safeParse(t).success).toBe(true); expect(taskSchema.safeParse({ ...t, shape: { ...shape, wide: -1 } }).success).toBe(false);
    const page = renderToStaticMarkup(createElement(UnitTask, { task: t, skill: 'math-number', answer: blankAnswer(t), checked: false, onAnswer: () => undefined, name: 't', seed: 1 }));
    expect(page.split(said)).toHaveLength(2); expect(page.indexOf('ถาม')).toBeLessThan(page.indexOf(said));
  });
  it('names the number box by the question alone', () => {
    const page = renderToStaticMarkup(createElement(UnitTask, { task: tasks[1] as Task, skill: 'math-number', answer: blankAnswer(tasks[1] as Task), checked: false, onAnswer: () => undefined, name: 't', seed: 1 }));
    expect(page).toContain('id="t-ask"'); expect(page).toContain('aria-labelledby="t-ask"'); expect(/<label.*?<\/label>/s.exec(page)?.[0]).not.toContain('<svg');
  });
  it('an example and a worked step', () => {
    expect(renderToStaticMarkup(createElement(Examples, { list: [{ show: 'ก', shape, notes: ['ข'], answer: 'ค' }] }))).toContain(said);
    expect(renderToStaticMarkup(createElement(Steps, { list: ['ก', { text: 'ข', shape }], shown: 2 }))).toContain(said);
  });
  it('the screens of a rule, a worked example and a question to finish', () => {
    const rule = unit.steps.find((s) => s.kind === 'rule'), finish = unit.steps.find((s) => s.kind === 'finish'); if (rule === undefined || finish === undefined) throw new Error('the unit has no such screens');
    for (const step of [{ ...rule, shape }, { kind: 'example' as const, ...unit.again, shape }, { ...finish, shape }]) {
      const page = renderToStaticMarkup(createElement(UnitRunner, { unit: { ...unit, steps: [step] }, topic: 'หัวข้อ', at: 0, stage: 0, waiting: null, left: 30, exit: { href: '/learn', label: 'กลับ' }, next: null, testWaiting: false }));
      expect(page.split(said), step.kind).toHaveLength(2);
    }
  });
  it('every kind of screen in a unit file', () => {
    const steps = unit.steps.map((s) => (s.kind === 'rule' ? { ...s, shape, examples: s.examples.map((e) => ({ ...e, shape })) } : s.kind === 'example' || s.kind === 'finish' ? { ...s, shape } : { ...s, task: { ...s.task, shape } }));
    expect(unitSchema.safeParse({ ...unit, steps, again: { ...unit.again, shape, steps: ['ก', { text: 'ข', shape }] } }).success).toBe(true);
    expect(unitSchema.safeParse({ ...unit, again: { ...unit.again, steps: ['ก', { text: 'ข' }] } }).success).toBe(false);
  });
});
