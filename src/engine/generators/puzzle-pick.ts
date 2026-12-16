import type { Draft, Level, Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { askPairs, at, chooseClues, cite, listed, NAMES, numbered, openRange, planSet, tell, upTo, wordsFor, type Claim, type Clue } from './puzzle-kit.ts';
import { VERDICT_CHOICES } from './verdicts.ts';

/** world[person] = the two things that person picked, as bits */
type World = readonly number[];
const has = (w: World, p: number, t: number): boolean => (((w[p] ?? 0) >> t) & 1) === 1;
const count = (w: World, t: number): number => w.filter((_, p) => has(w, p, t)).length;
const shared = (w: World, p: number, q: number, things: number): number[] => upTo(things).filter((t) => has(w, p, t) && has(w, q, t));

/** What people pick two of. `does` + "คนละ 2" + `unit` is the rule; `is` + value is one pick. */
export interface Choice { does: string; verb: string; noun: string; unit: string; is: string; tag: string; values: readonly string[]; inOrder: boolean }
const choice = (does: string, verb: string, noun: string, unit: string, is: string, tag: string, values: string, inOrder = false): Choice => ({ does, verb, noun, unit, is, tag, values: values.split(' '), inOrder });
export const CHOICES: readonly Choice[] = [
  choice('ซื้อขนม', 'ซื้อ', 'ขนม', 'ชนิด', 'ซื้อ', '', 'ลูกชุบ วุ้นกะทิ บัวลอย กล้วยทอด ขนมครก เผือกกวน'),
  choice('ลงเรียน', 'ลงเรียน', 'วิชา', 'วิชา', 'ลงเรียนวิชา', 'วิชา', 'ว่ายน้ำ ถ่ายภาพ ทำอาหาร เย็บผ้า ภาษาจีน นาฏศิลป์'),
  choice('ซื้อผลไม้', 'ซื้อ', 'ผลไม้', 'ชนิด', 'ซื้อ', '', 'มะม่วง ลำไย ทุเรียน มังคุด ฝรั่ง ชมพู่'),
  choice('เข้าเวร', 'เข้าเวร', 'วัน', 'วัน', 'เข้าเวรวัน', 'วัน', 'จันทร์ อังคาร พุธ พฤหัสบดี ศุกร์ เสาร์', true),
  choice('สมัครชมรม', 'สมัคร', 'ชมรม', 'ชมรม', 'สมัครชมรม', 'ชมรม', 'หมากรุก ดนตรี เดินป่า ถ่ายรูป ละคร ปั่นจักรยาน'),
  choice('ปลูกผัก', 'ปลูก', 'ผัก', 'ชนิด', 'ปลูก', '', 'คะน้า ผักบุ้ง กวางตุ้ง แตงกวา ฟักทอง มะเขือเทศ'),
  choice('สั่งอาหาร', 'สั่ง', 'อาหาร', 'อย่าง', 'สั่ง', '', 'ไข่เจียว ผัดไทย ลาบหมู ส้มตำ ต้มจืด ปลาทอด'),
  choice('เรียนภาษาต่างประเทศ', 'เรียน', 'ภาษา', 'ภาษา', 'เรียนภาษา', 'ภาษา', 'อังกฤษ จีน ญี่ปุ่น เกาหลี ฝรั่งเศส มลายู'),
  choice('ยืมอุปกรณ์', 'ยืม', 'อุปกรณ์', 'อย่าง', 'ยืม', '', 'กล้อง ไมโครโฟน ลำโพง ปลั๊กพ่วง ขาตั้ง เครื่องฉาย'),
  choice('บริจาคของ', 'บริจาค', 'ของ', 'อย่าง', 'บริจาค', '', 'ข้าวสาร ผ้าห่ม น้ำดื่ม เสื้อผ้า ยาสามัญ หนังสือ'),
  choice('เข้าอบรม', 'เข้าอบรม', 'หัวข้อ', 'หัวข้อ', 'เข้าอบรมหัวข้อ', 'หัวข้อ', 'งานพัสดุ งานสารบรรณ การพูด การเงิน ความปลอดภัย บริการประชาชน'),
  choice('ไปตรวจงาน', 'ไป', 'อำเภอ', 'อำเภอ', 'ไปตรวจงานอำเภอ', 'อำเภอ', 'ปากช่อง หัวหิน แม่สอด ศรีราชา เชียงคาน เบตง'),
  choice('เล่นกีฬา', 'เล่น', 'กีฬา', 'ชนิด', 'เล่น', '', 'แบดมินตัน ฟุตบอล เทนนิส ปิงปอง ตะกร้อ วอลเลย์บอล'),
  choice('เลี้ยงสัตว์', 'เลี้ยง', 'สัตว์', 'ชนิด', 'เลี้ยง', '', 'แมว สุนัข ไก่ เป็ด กระต่าย ปลาทอง'),
  choice('รับงาน', 'รับ', 'งาน', 'งาน', 'รับงาน', 'งาน', 'จัดห้อง ต้อนรับ ลงทะเบียน ถ่ายภาพ คุมเสียง แจกเอกสาร'),
  choice('อ่านหนังสือ', 'อ่าน', 'หนังสือ', 'ประเภท', 'อ่านหนังสือ', 'หนังสือ', 'นิยาย สารคดี การ์ตูน นิทาน ชีวประวัติ ทำอาหาร'),
];

type Shape =
  | { k: 'has'; p: number; t: number }
  | { k: 'not'; p: number; t: readonly number[] }
  | { k: 'apart' | 'one-same'; p: number; q: number }
  | { k: 'count'; t: number; n: number }
  | { k: 'alone'; p: number; t: number };
type Fact = Clue<World> & { shape: Shape };
type FactKind = 'has' | 'not' | 'not-two' | 'apart' | 'one-same' | 'one-buyer' | 'count' | 'alone';

/** The people, the things and the words of one puzzle. */
class Cast {
  readonly people: readonly string[];
  readonly things: readonly string[];
  readonly c: Choice;
  constructor(people: readonly string[], things: readonly string[], c: Choice) { this.people = people; this.things = things; this.c = c; }
  who(p: number): string { return at(this.people, p); }
  tag(t: number): string { return this.c.tag + at(this.things, t); }
  is(t: number): string { return this.c.is + at(this.things, t); }
  not(t: number): string { return `ไม่ได้${this.is(t)}`; }
  does(p: number, t: number, yes: boolean): string { return this.who(p) + (yes ? this.is(t) : this.not(t)); }
  pair(w: World, p: number): string { return upTo(this.things.length).filter((t) => has(w, p, t)).map((t, i) => (i === 0 ? this.is(t) : this.tag(t))).join('กับ'); }
  same(p: number, q: number, n: number): string {
    const two = `${this.who(p)}กับ${this.who(q)}`;
    return n === 0 ? `${two}ไม่มี${this.c.noun}ที่${this.c.verb}เหมือนกันเลย` : n === 1 ? `${two}มี${this.c.noun}ที่${this.c.verb}เหมือนกัน 1 ${this.c.unit}เท่านั้น` : `${two}${this.c.does}เหมือนกันทั้ง 2 ${this.c.unit}`;
  }
  counted(t: number, n: number): string { return n === 0 ? `ไม่มีใครในสามคนนี้${this.is(t)}` : n === 1 ? `ในสามคนนี้ มีคน${this.is(t)}เพียงคนเดียว` : n === 2 ? `ในสามคนนี้ มีคน${this.is(t)} 2 คนเท่านั้น` : `ทั้งสามคน${this.is(t)}`; }
}

function textOf(c: Cast, s: Shape, turned: boolean): string {
  switch (s.k) {
    case 'has': return turned ? `${c.c.noun}${c.c.unit === c.c.noun ? '' : c.c.unit}หนึ่งที่${c.who(s.p)}${c.c.verb}คือ${c.tag(s.t)}` : c.does(s.p, s.t, true);
    case 'not': return c.who(s.p) + s.t.map((t) => c.not(t)).join(' และ');
    case 'apart': return c.same(s.p, s.q, 0);
    case 'one-same': return c.same(s.p, s.q, 1);
    case 'count': return c.counted(s.t, s.n);
    case 'alone': return `ในสามคนนี้ ${c.who(s.p)}เป็นคนเดียวที่${c.is(s.t)}`;
  }
}
function testOf(s: Shape, things: number): (w: World) => boolean {
  switch (s.k) {
    case 'has': return (w) => has(w, s.p, s.t);
    case 'not': return (w) => s.t.every((t) => !has(w, s.p, t));
    case 'apart': case 'one-same': return (w) => shared(w, s.p, s.q, things).length === (s.k === 'apart' ? 0 : 1);
    case 'count': return (w) => count(w, s.t) === s.n;
    case 'alone': return (w) => has(w, s.p, s.t) && count(w, s.t) === 1;
  }
}
function trueFact(rng: Rng, c: Cast, truth: World, kind: FactKind): Fact | null {
  const things = c.things.length, [p = 0, q = 0] = rng.shuffle(upTo(3)), own = rng.shuffle(upTo(things).filter((t) => has(truth, p, t))), other = rng.shuffle(upTo(things).filter((t) => !has(truth, p, t))), t = rng.int(0, things - 1);
  const shape = ((): Shape | null => {
    switch (kind) {
      case 'has': return { k: 'has', p, t: at(own, 0) };
      case 'not': return { k: 'not', p, t: [at(other, 0)] };
      case 'not-two': return { k: 'not', p, t: other.slice(0, 2).sort((x, y) => x - y) };
      case 'apart': return shared(truth, p, q, things).length === 0 ? { k: 'apart', p, q } : null;
      case 'one-same': return shared(truth, p, q, things).length === 1 ? { k: 'one-same', p, q } : null;
      case 'one-buyer': return count(truth, t) === 1 ? { k: 'count', t, n: 1 } : null;
      case 'count': return { k: 'count', t, n: count(truth, t) };
      case 'alone': { const single = own.find((x) => count(truth, x) === 1); return single === undefined ? null : { k: 'alone', p, t: single }; }
    }
  })();
  return shape === null ? null : { shape, key: JSON.stringify(shape), text: textOf(c, shape, rng.chance(0.4)), test: testOf(shape, things), plain: shape.k === 'has' || shape.k === 'alone', ...(shape.k === 'not' && shape.t.length > 1 ? { halves: shape.t.map((x) => testOf({ k: 'not', p: shape.p, t: [x] }, things)) } : {}) };
}

/** The paper table: a row per person, a column per thing, ✓ ✗ or still open. */
class Grid {
  readonly cast: Cast;
  readonly facts: readonly Fact[];
  readonly cell: (boolean | null)[][];
  readonly steps: string[] = [];
  readonly used = new Set<number>();
  private said: string[] = [];
  private touched = new Set<number>();
  constructor(cast: Cast, facts: readonly Fact[]) { this.cast = cast; this.facts = facts; this.cell = cast.people.map(() => cast.things.map(() => null)); }
  private get(p: number, t: number): boolean | null { return this.cell[p]?.[t] ?? null; }
  private where(p: number, mark: boolean | null): number[] { return upTo(this.cast.things.length).filter((t) => this.get(p, t) === mark); }
  private put(p: number, t: number, mark: boolean): boolean {
    if (this.get(p, t) !== null) return false;
    at(this.cell, p)[t] = mark;
    this.touched.add(p);
    return true;
  }
  private mark(list: readonly (readonly [number, number, boolean])[], why: (done: (readonly [number, number, boolean])[]) => string): boolean {
    const done = list.filter(([p, t, m]) => this.put(p, t, m));
    if (done.length > 0) this.said.push(why(done));
    return done.length > 0;
  }
  private all(list: readonly (readonly [number, number, boolean])[]): string { return list.map(([p, t, m]) => this.cast.does(p, t, m)).join(' '); }

  private apply(s: Shape): boolean {
    const c = this.cast, things = upTo(c.things.length);
    switch (s.k) {
      case 'has': return this.mark([[s.p, s.t, true]], () => `ใส่ ✓ ที่${c.tag(s.t)}ในแถว${c.who(s.p)}`);
      case 'not': return this.mark(s.t.map((t) => [s.p, t, false]), () => `ใส่ ✗ ที่${s.t.map((t) => c.tag(t)).join('กับ')}ในแถว${c.who(s.p)}`);
      case 'alone': return this.mark([0, 1, 2].map((p) => [p, s.t, p === s.p]), () => `ใส่ ✓ ที่${c.tag(s.t)}ในแถว${c.who(s.p)} อีกสองคนใส่ ✗`);
      case 'count': {
        const yes = [0, 1, 2].filter((p) => this.get(p, s.t) === true), no = [0, 1, 2].filter((p) => this.get(p, s.t) === false), rest = [0, 1, 2].filter((p) => this.get(p, s.t) === null);
        if (yes.length === s.n) return this.mark(rest.map((p) => [p, s.t, false]), (d) => `${s.n === 0 ? '' : `${yes.map((p) => c.who(p)).join('กับ')}${c.is(s.t)}แล้ว ครบ ${String(s.n)} คน `}${this.all(d)}`);
        if (3 - no.length === s.n) return this.mark(rest.map((p) => [p, s.t, true]), (d) => `${no.length === 0 ? '' : `${no.map((p) => c.who(p)).join('กับ')}${c.not(s.t)} เหลือแค่ ${String(s.n)} คน `}${this.all(d)}`);
        return false;
      }
      case 'apart': return [[s.p, s.q], [s.q, s.p]].map(([a = 0, b = 0]) => {
        const first = this.mark(things.filter((t) => this.get(a, t) === true).map((t) => [b, t, false]), (d) => d.map(([, t]) => `${c.does(a, t, true)}แล้ว ${c.does(b, t, false)}`).join(' '));
        const split = things.length === 4 && this.mark(things.filter((t) => this.get(a, t) === false).map((t) => [b, t, true]), (d) => `มี 4 ${c.c.unit} สองคนนี้ไม่ซ้ำกันเลย จึงแบ่งกันคนละ 2 พอดี ${d.map(([, t]) => `${c.does(a, t, false)} ${c.who(b)}จึง${c.is(t)}`).join(' ')}`);
        return first || split;
      }).some(Boolean);
      case 'one-same': return [[s.p, s.q], [s.q, s.p]].some(([a = 0, b = 0]) => {
        const two = this.where(a, true), [x = 0, y = 0] = two;
        if (two.length !== 2) return false;
        const both = (u: number, v: number): boolean => {
          const known = this.get(b, u);
          return known !== null && this.mark([[b, v, !known]], () => `${c.who(a)}${c.is(x)}กับ${c.tag(y)} ${c.who(b)}ต้องเหมือนแค่ 1 ${c.c.unit} ${c.does(b, u, known)}แล้ว จึง${known ? c.not(v) : c.is(v)}`);
        };
        return both(x, y) || both(y, x);
      });
    }
  }
  /** Everyone picks exactly two, so two ✓ close a row and two open cells fill it. */
  private close(): void {
    const c = this.cast;
    for (const p of upTo(3)) {
      const yes = this.where(p, true), open = this.where(p, null);
      if (yes.length === 2) this.mark(open.map((t) => [p, t, false]), () => `${c.who(p)}มี ✓ ครบ 2 แล้ว ช่องอื่นในแถวใส่ ✗`);
      else if (yes.length + open.length === 2) this.mark(open.map((t) => [p, t, true]), (d) => `แถว${c.who(p)}เหลือให้ใส่ ✓ แค่${d.map(([, t]) => c.tag(t)).join('กับ')} จึงใส่ ✓`);
    }
  }
  private row(p: number): string { return `${this.cast.who(p)}: ${this.cast.things.map((name, t) => `${name} ${{ true: '✓', false: '✗', null: '?' }[String(this.get(p, t)) as 'true' | 'false' | 'null']}`).join(' | ')}`; }

  solve(): void {
    const rank: Record<Shape['k'], number> = { has: 0, alone: 1, not: 2, count: 3, apart: 4, 'one-same': 5 };
    const order = [...this.facts.keys()].sort((x, y) => rank[at(this.facts, x).shape.k] - rank[at(this.facts, y).shape.k]);
    for (;;) {
      this.said = []; this.touched = new Set();
      const i = order.find((x) => this.apply(at(this.facts, x).shape));
      if (i === undefined) return;
      this.used.add(i);
      this.close();
      this.steps.push(`${cite(this.facts, i)}: ${this.said.join(' ')}\n${[...this.touched].sort().map((p) => this.row(p)).join('\n')}`);
    }
  }
  /** Every cell left open is ✓ in one arrangement and ✗ in another, so no deduction was skipped. */
  complete(worlds: readonly World[]): boolean {
    return this.cell.every((row, p) => row.every((m, t) => m !== null || (worlds.some((w) => has(w, p, t)) && worlds.some((w) => !has(w, p, t)))));
  }
}

function fillings(c: Cast, worlds: readonly World[], grid: Grid): string {
  const show = (w: World): string => c.people.map((name, p) => `${name} ${upTo(c.things.length).filter((t) => has(w, p, t)).map((t) => at(c.things, t)).join('+')}`).join(' | ');
  const [only] = worlds;
  if (worlds.length === 1 && only !== undefined) return `ตารางเต็มแล้ว มีแบบเดียว\n${show(only)}`;
  const idle = [...grid.facts.keys()].filter((i) => !grid.used.has(i));
  return `ยังมีช่อง ? ลองเติมให้ครบคนละ 2 ✓${idle.length === 0 ? '' : ` และต้องตรงกับ${idle.map((i) => cite(grid.facts, i)).join(' กับ')}ด้วย`} ได้ ${String(worlds.length)} แบบ\n${worlds.map((w, i) => `แบบที่ ${String(i + 1)}: ${show(w)}`).join('\n')}`;
}

function claimsOf(c: Cast, facts: readonly Fact[], worlds: readonly World[]): Claim<World>[] {
  const out: Claim<World>[] = [], things = upTo(c.things.length), n = things.length, printed = new Set(facts.map((f) => f.text));
  const stated = new Set(facts.flatMap(({ shape: s }) => (s.k === 'has' || s.k === 'alone' ? [`${String(s.p)}${String(s.t)}`] : s.k === 'not' ? s.t.map((t) => `${String(s.p)}${String(t)}`) : [])));
  const add = (kind: string, about: string, text: string, test: (w: World) => boolean, say: (w: World) => string, when?: Claim<World>['when']): void => { if (!printed.has(text)) out.push({ kind, about, text, test, say, when }); };
  /** "และ", "แต่" and "ทั้งสองคน" are never false over one half alone while the other half is plainly true. */
  const joined = (kind: string, about: string, text: string, one: (w: World) => boolean, two: (w: World) => boolean, say: (w: World) => string): void => {
    const both = (w: World): boolean => one(w) && two(w);
    if (worlds.some(both) || (!worlds.every(one) && !worlds.every(two))) add(kind, about, text, both, say);
  };
  for (const p of upTo(3)) {
    const picked = (w: World): string => c.who(p) + c.pair(w, p);
    for (const t of things) {
      const yes = (w: World): boolean => has(w, p, t);
      if (!stated.has(`${String(p)}${String(t)}`)) {
        const about = `${String(p)}:${String(t)}`;
        add('has', about, c.does(p, t, true), yes, picked);
        add('has-not', about, c.does(p, t, false), (w) => !yes(w), picked);
        add('thing-of', about, `${c.tag(t)}เป็น${c.c.noun}ที่${c.who(p)}${c.c.verb}`, yes, picked);
      }
      for (const u of things) if (u > t) {
        joined('two-of', `two:${String(p)}${String(t)}${String(u)}`, `${c.c.noun}ที่${c.who(p)}${c.c.verb} คือ ${c.tag(t)} และ${c.tag(u)}`, yes, (w) => has(w, p, u), picked);
        add('or-own', `or:${String(p)}${String(t)}${String(u)}`, `${c.who(p)}${c.is(t)}หรือ${c.tag(u)} อย่างน้อย 1 ${c.c.unit}`, (w) => yes(w) || has(w, p, u), picked);
      }
      for (const q of upTo(3)) if (q !== p) {
        const parts = (u: number) => (w: World): string => `${c.does(p, t, yes(w))} ${c.does(q, u, has(w, q, u))}`, about = `${[p, q].sort().join('')}:${String(t)}`;
        if (p < q) joined('both', `both${about}`, `${c.who(p)}และ${c.who(q)}${c.is(t)}ทั้งสองคน`, yes, (w) => has(w, q, t), parts(t));
        joined('but', `both${about}`, `${c.does(p, t, true)} แต่${c.does(q, t, false)}`, yes, (w) => !has(w, q, t), parts(t));
        for (const u of things) if (u !== t) {
          const second = (w: World): boolean => has(w, q, u), id = `${String(p)}${String(t)}${String(q)}${String(u)}`;
          joined('and', `x${id}`, `${c.does(p, t, true)} และ${c.does(q, u, true)}`, yes, second, parts(u));
          add('or', `x${id}`, `${c.does(p, t, true)} หรือ${c.does(q, u, true)} จริงอย่างน้อยหนึ่งอย่าง`, (w) => yes(w) || second(w), parts(u));
          // "If" is kept only where every way of reading it gives one answer: the first part must be possible, and when the second part never follows, the first part must be certain.
          const first = worlds.filter(yes), follows = first.filter(second).length;
          if (first.length > 0 && (follows > 0 || first.length === worlds.length)) add('if', `x${id}`, `ถ้า${c.does(p, t, true)} แล้ว${c.does(q, u, true)}`, (w) => !yes(w) || second(w), parts(u), { text: c.does(p, t, true), test: yes });
        }
      }
    }
    for (const q of upTo(3)) if (q > p) for (const k of [0, 1, 2]) {
      const say = (w: World): string => { const s = shared(w, p, q, n); return s.length === 0 ? c.same(p, q, 0) : `${c.who(p)}กับ${c.who(q)}เหมือนกัน ${String(s.length)} ${c.c.unit} คือ${s.map((t) => c.tag(t)).join('กับ')}`; };
      add(`same-${String(k)}`, `same${String(p)}${String(q)}`, c.same(p, q, k), (w) => shared(w, p, q, n).length === k, say);
    }
  }
  for (const t of things) for (const k of [1, 2]) {
    const say = (w: World): string => { const who = upTo(3).filter((p) => has(w, p, t)).map((p) => c.who(p)); return who.length === 0 ? c.counted(t, 0) : `คนที่${c.is(t)}มี ${String(who.length)} คน คือ${who.length === 2 ? who.join('กับ') : listed(who)}`; };
    add(`count-${String(k)}`, `count${String(t)}`, c.counted(t, k), (w) => count(w, t) === k, say);
  }
  return out;
}

interface Rules { things: readonly number[]; sizes: readonly number[]; open: readonly [number, number]; solvedShare: number; facts: readonly FactKind[]; crossing: number; claims: readonly string[]; easy: number; pattern: string }
const RULES: Partial<Record<Level, Rules>> = {
  2: { things: [4], sizes: [3, 4], open: [2, 3], solvedShare: 0.3, facts: ['has', 'not', 'not-two', 'apart', 'one-buyer', 'alone'], crossing: 1, claims: ['has', 'has-not', 'thing-of', 'count-1'], easy: 0, pattern: 'puzzle.pick' },
  3: { things: [4, 5], sizes: [4, 5], open: [2, 3], solvedShare: 0.25, facts: ['has', 'not', 'not-two', 'apart', 'one-same', 'one-buyer', 'count', 'alone'], crossing: 2, claims: ['has', 'has-not', 'thing-of', 'count-1', 'count-2', 'same-0', 'same-1'], easy: 0, pattern: 'puzzle.pick' },
  4: { things: [4, 5], sizes: [4, 5], open: [2, 4], solvedShare: 0.2, facts: ['has', 'not', 'not-two', 'apart', 'one-same', 'one-buyer', 'count', 'alone'], crossing: 2, claims: ['two-of', 'both', 'but', 'and', 'or', 'or-own', 'if', 'same-1'], easy: 0, pattern: 'puzzle.pick-joined' },
};
const ALL = new Map([4, 5].map((n): [number, World[]] => {
  const pairs = upTo(n).flatMap((a) => upTo(n).filter((b) => b > a).map((b) => (1 << a) | (1 << b)));
  return [n, pairs.flatMap((a) => pairs.flatMap((b) => pairs.map((c) => [a, b, c])))];
}));
const CROSSING = new Set<Shape['k']>(['apart', 'one-same', 'count', 'alone']);

const JOINED: Record<string, string> = {
  'two-of': 'คำว่า “คือ ... และ ...” ต้องตรงทั้งสองอย่าง ตรงอย่างเดียวถือว่าเป็นเท็จ',
  both: 'คำว่า “ทั้งสองคน” ต้องจริงครบสองคน ขาดคนเดียวก็เป็นเท็จ', and: 'คำว่า “และ” ต้องจริงทั้งสองส่วน ส่วนหนึ่งเป็นเท็จก็เป็นเท็จทั้งข้อ',
  but: 'คำว่า “แต่” มีสองส่วนที่ต้องจริงทั้งคู่ ตรวจส่วนแรกส่วนเดียวไม่พอ', or: 'คำว่า “จริงอย่างน้อยหนึ่งอย่าง” แปลว่าจริงแค่ส่วนเดียวก็พอ ไม่ต้องรอให้จริงทั้งสองส่วน',
  'or-own': 'คำว่า “หรือ ... อย่างน้อย” จริงแค่อย่างเดียวก็พอ ไม่ต้องรอให้จริงทั้งสองอย่าง', if: 'ข้อที่ขึ้นต้นว่า “ถ้า” ให้ดูเฉพาะแบบที่ส่วนแรกเป็นจริง แล้วดูว่าส่วนหลังตามมาทุกครั้งหรือไม่',
};
const TRIES = 2400;
function draw(rng: Rng, r: Rules): Draft[] | null {
  const plan = planSet(rng, 3, r.solvedShare, r.open[1]), n = rng.pick(r.things), all = ALL.get(n) ?? [], c = rng.pick(CHOICES), some = rng.shuffle(c.values).slice(0, n);
  const cast = new Cast(rng.shuffle(NAMES).slice(0, 3), c.inOrder ? c.values.filter((v) => some.includes(v)) : some, c);
  for (let t = 0; t < TRIES; t++) {
    const truth = rng.pick(all), size = rng.pick(r.sizes);
    const made = chooseClues<World, Fact>(rng, all, size, openRange(plan, r.open), () => trueFact(rng, cast, truth, rng.pick(r.facts)), (chosen, f) => f.shape.k !== 'has' || !chosen.some((x) => x.shape.k === 'has'));
    if (made === null || made.clues.filter((f) => CROSSING.has(f.shape.k)).length < r.crossing) continue;
    const { clues, worlds } = made, grid = new Grid(cast, clues);
    grid.solve();
    if (!grid.complete(worlds) || (plan.solved && grid.used.size < size) || grid.steps.length > 7) continue;
    const pairs = askPairs(rng, { plan, all, clues, worlds, claims: claimsOf(cast, clues, worlds), easy: r.easy, again: 0, words: wordsFor(rng, plan, r.claims) });
    if (pairs === null) continue;
    const stimulus = [`${listed(cast.people)} ${c.does}คนละ 2 ${c.unit}`, `สอง${c.unit}ของคนเดียวกันต้องต่างกัน แต่หลายคน${c.verb}${c.unit}เดียวกันได้`,
      `มี${c.noun === c.unit ? '' : `${c.noun}ให้เลือก`} ${String(n)} ${c.unit}${c.noun === c.unit ? 'ให้เลือก' : ''} คือ ${listed(cast.things)} บาง${c.unit}อาจไม่มีใครในสามคนนี้${c.verb}`, ...numbered(clues)].join('\n');
    return pairs.map((claims) => {
      const negative = claims.findIndex((x) => x.kind === 'has-not'), joined = claims.map((x) => JOINED[x.kind]).find((x) => x !== undefined);
      const trap = joined ?? (negative >= 0 ? `ข้อสรุปที่ ${String(negative + 1)} มีคำว่า “ไม่ได้” ถ้าอ่านข้ามคำนี้จะตัดสินกลับด้าน` : `คิดว่าหลายคน${c.verb}${c.unit}เดียวกันไม่ได้ ทั้งที่สอง${c.unit}ต้องต่างกันเฉพาะของคนเดียวกัน`);
      return tell({ pattern: r.pattern, claims, worlds, solved: [...grid.steps, fillings(cast, worlds, grid)], board: 'ตาราง', stimulus, trap });
    });
  }
  return null;
}

/** Map units 762 and 766: each person picks two things. */
export const puzzlePickTemplates: Template[] = [
  { id: 'puzzle-pick', skill: 'puzzle', levels: [2, 3, 4], patterns: ['puzzle.pick', 'puzzle.pick-joined'], shownOn: { 'puzzle.pick': [2, 3], 'puzzle.pick-joined': [4] }, fixedOrder: VERDICT_CHOICES, draw: (rng, level) => { const r = RULES[level]; return r === undefined ? null : draw(rng, r); } },
];
