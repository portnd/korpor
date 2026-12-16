import type { Draft, Level, Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { askPairs, at, chooseClues, cite, listed, NAMES, numbered, openRange, permutations, planSet, tell, upTo, wordsFor, type Claim, type Clue } from './puzzle-kit.ts';
import { VERDICT_CHOICES } from './verdicts.ts';

/** world[attribute][person] = the value that person has */
type World = readonly (readonly number[])[];
export interface Attribute {
  /** After the names: that each has one, and that nobody shares. */
  rule: string;
  /** "สัตว์มี 3 ชนิด คือ" */
  have: (n: number) => string;
  values: readonly string[];
  is: string;
  not: string;
  /** Before a value that stands alone: สี, จังหวัด, วัน. */
  tag: string;
  /** Attributes of one family never stand in the same puzzle. */
  family: string;
}
const attribute = (family: string, is: string, rule: string, thing: string, unit: string, values: string, tag = '', not = `ไม่ได้${is}`): Attribute =>
  ({ family, is, not, rule, have: (n) => `${thing}มี ${String(n)} ${unit} คือ`, values: values.split(' '), tag });

export const ATTRIBUTES: readonly Attribute[] = [
  attribute('pet', 'เลี้ยง', 'เลี้ยงสัตว์คนละ 1 ชนิด และไม่มีใครเลี้ยงซ้ำกัน', 'สัตว์', 'ชนิด', 'แมว สุนัข กระต่าย ปลาทอง นกแก้ว เต่า'),
  attribute('work', 'เป็น', 'มีอาชีพคนละ 1 อาชีพ และไม่มีใครมีอาชีพซ้ำกัน', 'อาชีพ', 'อาชีพ', 'ครู พยาบาล วิศวกร เกษตรกร ตำรวจ ทนายความ'),
  attribute('place', 'อยู่จังหวัด', 'อยู่คนละ 1 จังหวัด และไม่มีใครอยู่จังหวัดเดียวกัน', 'จังหวัด', 'แห่ง', 'เชียงใหม่ ขอนแก่น ระยอง สงขลา ตราด น่าน', 'จังหวัด'),
  attribute('car', 'ขับรถสี', 'ขับรถคนละ 1 คัน และไม่มีใครขับรถสีเดียวกัน', 'รถ', 'สี', 'แดง ขาว ดำ น้ำเงิน เขียว เทา', 'รถสี'),
  attribute('shirt', 'ใส่เสื้อสี', 'ใส่เสื้อคนละ 1 ตัว และไม่มีใครใส่เสื้อสีเดียวกัน', 'เสื้อ', 'สี', 'ชมพู เหลือง ม่วง ฟ้า ครีม น้ำตาล', 'เสื้อสี'),
  attribute('sport', 'ซ้อม', 'ซ้อมกีฬาคนละ 1 ชนิด และไม่มีใครซ้อมชนิดเดียวกัน', 'กีฬา', 'ชนิด', 'แบดมินตัน ฟุตบอล เทนนิส ปิงปอง ว่ายน้ำ มวยไทย'),
  attribute('fruit', 'ซื้อ', 'ซื้อผลไม้คนละ 1 ชนิด และไม่มีใครซื้อซ้ำกัน', 'ผลไม้', 'ชนิด', 'มะม่วง ลำไย ทุเรียน มังคุด ส้มโอ ชมพู่'),
  attribute('dish', 'สั่ง', 'สั่งอาหารคนละ 1 อย่าง และไม่มีใครสั่งซ้ำกัน', 'อาหาร', 'อย่าง', 'ข้าวผัด ผัดไทย ราดหน้า ต้มยำ ส้มตำ แกงเขียวหวาน'),
  attribute('drink', 'ดื่ม', 'ดื่มเครื่องดื่มคนละ 1 อย่าง และไม่มีใครดื่มซ้ำกัน', 'เครื่องดื่ม', 'อย่าง', 'ชาเย็น กาแฟ นมสด น้ำส้ม โกโก้ น้ำมะนาว'),
  attribute('travel', 'มาทำงานด้วย', 'มาทำงานด้วยพาหนะคนละ 1 อย่าง และไม่มีใครใช้ซ้ำกัน', 'พาหนะ', 'อย่าง', 'รถเมล์ รถไฟ เรือ จักรยาน แท็กซี่ รถตู้'),
  attribute('music', 'เล่น', 'เล่นเครื่องดนตรีคนละ 1 ชิ้น และไม่มีใครเล่นซ้ำกัน', 'เครื่องดนตรี', 'ชิ้น', 'กีตาร์ เปียโน ไวโอลิน ระนาด ขิม กลอง'),
  attribute('day', 'หยุดงานวัน', 'หยุดงานคนละ 1 วัน และไม่มีใครหยุดวันเดียวกัน', 'วันหยุด', 'วัน', 'จันทร์ อังคาร พุธ พฤหัสบดี ศุกร์ เสาร์', 'วัน'),
  attribute('subject', 'สอนวิชา', 'สอนคนละ 1 วิชา และไม่มีใครสอนวิชาเดียวกัน', 'วิชา', 'วิชา', 'คณิตศาสตร์ ภาษาไทย ภาษาอังกฤษ สังคมศึกษา ศิลปะ ชีววิทยา', 'วิชา'),
  attribute('duty', 'มีหน้าที่', 'มีหน้าที่คนละ 1 อย่าง และไม่มีใครมีหน้าที่ซ้ำกัน', 'หน้าที่', 'อย่าง', 'ถ่ายภาพ ต้อนรับแขก รับลงทะเบียน จัดอาหาร คุมเสียง เก็บสถานที่', 'หน้าที่'),
  attribute('flower', 'ปลูก', 'ปลูกดอกไม้คนละ 1 ชนิด และไม่มีใครปลูกซ้ำกัน', 'ดอกไม้', 'ชนิด', 'กุหลาบ มะลิ กล้วยไม้ ดาวเรือง ชบา บานชื่น'),
  attribute('language', 'เรียนภาษา', 'เรียนภาษาคนละ 1 ภาษา และไม่มีใครเรียนภาษาเดียวกัน', 'ภาษา', 'ภาษา', 'จีน ญี่ปุ่น เกาหลี ฝรั่งเศส เยอรมัน สเปน', 'ภาษา'),
  attribute('read', 'ยืมหนังสือ', 'ยืมหนังสือคนละ 1 ประเภท และไม่มีใครยืมซ้ำกัน', 'หนังสือ', 'ประเภท', 'นิยาย สารคดี การ์ตูน ทำอาหาร นิทาน ชีวประวัติ', 'หนังสือ'),
  attribute('prize', 'ได้รับ', 'จับฉลากได้ของคนละ 1 ชิ้น และไม่มีใครได้ของซ้ำกัน', 'ของ', 'ชิ้น', 'ร่ม กระเป๋า นาฬิกา หมวก สมุด พัดลม', '', 'ไม่ได้รับ'),
  attribute('trip', 'ไปเที่ยว', 'ไปเที่ยวคนละ 1 แห่ง และไม่มีใครไปที่เดียวกัน', 'ที่เที่ยว', 'แห่ง', 'ทะเล น้ำตก ถ้ำ สวนสัตว์ พิพิธภัณฑ์ ตลาดน้ำ'),
  attribute('team', 'ทำงานฝ่าย', 'ทำงานอยู่คนละฝ่าย ฝ่ายละ 1 คน', 'ฝ่าย', 'ฝ่าย', 'บัญชี บุคคล พัสดุ กฎหมาย ขนส่ง อาคาร', 'ฝ่าย'),
  attribute('send', 'ส่งพัสดุไป', 'ส่งพัสดุคนละ 1 กล่อง และไม่มีใครส่งไปอำเภอเดียวกัน', 'อำเภอ', 'แห่ง', 'หัวหิน ปากช่อง แม่สอด หาดใหญ่ ศรีราชา เชียงคาน', 'อำเภอ'),
];

type Shape =
  | { k: 'is'; a: number; p: number; v: number }
  | { k: 'not'; a: number; p: number; v: readonly number[] }
  | { k: 'either'; a: number; p: number; v: readonly [number, number] }
  | { k: 'who'; a: number; v: number; p: readonly [number, number] }
  | { k: 'link' | 'unlink'; a: number; v: number; b: number; u: number };
type Fact = Clue<World> & { shape: Shape };

/** People and things of one puzzle, with the words to speak of them. */
class Cast {
  readonly people: readonly string[];
  readonly attrs: readonly Attribute[];
  readonly values: readonly (readonly string[])[];
  constructor(people: readonly string[], attrs: readonly Attribute[], values: readonly (readonly string[])[]) { this.people = people; this.attrs = attrs; this.values = values; }
  get size(): number { return this.people.length; }
  who(p: number): string { return at(this.people, p); }
  value(a: number, v: number): string { return at(at(this.values, a), v); }
  tag(a: number, v: number): string { return at(this.attrs, a).tag + this.value(a, v); }
  is(a: number, v: number): string { return at(this.attrs, a).is + this.value(a, v); }
  not(a: number, v: number): string { return at(this.attrs, a).not + this.value(a, v); }
  /** One verb for both: "ทำงานฝ่ายบัญชีหรือฝ่ายบุคคล". */
  or(a: number, v: number, u: number): string { return `${this.is(a, v)}หรือ${/(จังหวัด|สี|วัน|วิชา|ฝ่าย|ภาษา)$/.exec(at(this.attrs, a).is)?.[0] ?? ''}${this.value(a, u)}`; }
  owner(w: World, a: number, v: number): number { return at(w, a).indexOf(v); }
}

function textOf(c: Cast, s: Shape, turned: boolean): string {
  switch (s.k) {
    case 'is': return turned ? `คนที่${c.is(s.a, s.v)}คือ${c.who(s.p)}` : c.who(s.p) + c.is(s.a, s.v);
    case 'not': return c.who(s.p) + s.v.map((v) => c.not(s.a, v)).join(' และ');
    case 'either': return c.who(s.p) + c.or(s.a, s.v[0], s.v[1]);
    case 'who': return `คนที่${c.is(s.a, s.v)}คือ${c.who(s.p[0])}หรือ${c.who(s.p[1])}`;
    case 'link': return `คนที่${c.is(s.a, s.v)} ${c.is(s.b, s.u)}`;
    case 'unlink': return `คนที่${c.is(s.a, s.v)} ${c.not(s.b, s.u)}`;
  }
}
function testOf(s: Shape): (w: World) => boolean {
  switch (s.k) {
    case 'is': return (w) => w[s.a]?.[s.p] === s.v;
    case 'not': case 'either': return (w) => s.v.includes(w[s.a]?.[s.p] ?? -1) === (s.k === 'either');
    case 'who': return (w) => w[s.a]?.[s.p[0]] === s.v || w[s.a]?.[s.p[1]] === s.v;
    case 'link': return (w) => w[s.b]?.[w[s.a]?.indexOf(s.v) ?? -1] === s.u;
    case 'unlink': return (w) => w[s.b]?.[w[s.a]?.indexOf(s.v) ?? -1] !== s.u;
  }
}

interface Judged { key: string; test: (w: World) => boolean; halves?: ((w: World) => boolean)[] }
const JUDGED = new Map<string, Judged>();
/** The tests of a fact depend on its shape alone, and there are only a few hundred shapes. */
function judged(s: Shape): Judged {
  const key = 'p' in s ? `${s.k} ${String(s.a)} ${String(s.p)} ${String(s.v)}` : `${s.k} ${String(s.a)} ${String(s.v)} ${String(s.b)} ${String(s.u)}`, known = JUDGED.get(key);
  if (known !== undefined) return known;
  const made: Judged = { key, test: testOf(s), ...(s.k === 'not' && s.v.length > 1 ? { halves: s.v.map((x) => testOf({ k: 'not', a: s.a, p: s.p, v: [x] })) } : {}) };
  JUDGED.set(key, made);
  return made;
}

type FactKind = 'is' | 'not' | 'not-two' | 'either' | 'who' | 'link' | 'unlink';
/** A true fact of the wanted kind about `truth`, at random. */
function trueFact(rng: Rng, c: Cast, truth: World, kind: FactKind): Fact {
  const n = c.size, a = rng.int(0, c.attrs.length - 1), p = rng.int(0, n - 1), v = truth[a]?.[p] ?? 0;
  const others = rng.shuffle(upTo(n).filter((x) => x !== v)), people = rng.shuffle(upTo(n).filter((x) => x !== p));
  const b = rng.shuffle(upTo(c.attrs.length).filter((x) => x !== a))[0] ?? 0, u = truth[b]?.[p] ?? 0;
  const shape = ((): Shape => {
    switch (kind) {
      case 'is': return { k: 'is', a, p, v };
      case 'not': return { k: 'not', a, p, v: [at(others, 0)] };
      case 'not-two': return { k: 'not', a, p, v: others.slice(0, 2).sort((x, y) => x - y) };
      case 'either': { const u = at(others, 0); return { k: 'either', a, p, v: [Math.min(v, u), Math.max(v, u)] }; }
      case 'who': { const [x, y] = rng.shuffle([p, at(people, 0)]); return { k: 'who', a, v, p: [x ?? 0, y ?? 0] }; }
      case 'link': return { k: 'link', a, v, b, u };
      case 'unlink': return { k: 'unlink', a, v, b, u: at(rng.shuffle(upTo(n).filter((x) => x !== u)), 0) };
    }
  })();
  const other = rng.chance(0.4), made = judged(shape);
  // Most facts are thrown away unread, so the words are put together only when somebody asks for them.
  return { shape, key: made.key, test: made.test, plain: shape.k === 'is' || shape.k === 'link', ...(made.halves === undefined ? {} : { halves: made.halves }), get text() { return textOf(c, shape, other); } };
}

/** What is still possible: open[attribute][person] = the values not yet struck out. */
type Open = (readonly number[])[][];

/** Fills the table the way one does on paper. Each step names the condition it uses and says what follows from it. */
class Table {
  readonly cast: Cast;
  readonly facts: readonly Fact[];
  readonly open: Open;
  readonly steps: string[] = [];
  readonly used = new Set<number>();
  /** The most things any one condition led to. */
  most = 0;
  private said: string[] = [];
  private touched = new Set<number>();
  constructor(cast: Cast, facts: readonly Fact[]) {
    this.cast = cast; this.facts = facts;
    this.open = cast.attrs.map(() => upTo(cast.size).map(() => upTo(cast.size)));
  }
  private left(a: number, p: number): readonly number[] { return at(at(this.open, a), p); }
  private keep(a: number, p: number, values: readonly number[]): boolean {
    const row = this.left(a, p), next = row.filter((v) => values.includes(v));
    if (next.length === row.length) return false;
    at(this.open, a)[p] = next;
    this.touched.add(p);
    return true;
  }
  private strike(a: number, p: number, values: readonly number[]): boolean { return this.keep(a, p, this.left(a, p).filter((v) => !values.includes(v))); }
  private sure(a: number, p: number): number | null { const row = this.left(a, p); return row.length === 1 ? at(row, 0) : null; }

  /** Applies one condition. False when it says nothing new yet. */
  private apply(s: Shape): boolean {
    const c = this.cast, people = upTo(c.size);
    switch (s.k) {
      case 'is': if (!this.keep(s.a, s.p, [s.v])) return false; this.said.push(`เติม${c.tag(s.a, s.v)}ให้${c.who(s.p)}`); return true;
      case 'not': if (!this.strike(s.a, s.p, s.v)) return false; this.said.push(`ตัด${s.v.map((v) => c.tag(s.a, v)).join('กับ')}ออกจาก${c.who(s.p)}`); return true;
      case 'either': {
        if (!this.keep(s.a, s.p, s.v)) return false;
        const v = this.sure(s.a, s.p), other = s.v.find((x) => x !== v) ?? s.v[0];
        this.said.push(v === null ? `${c.who(s.p)}เหลือแค่${c.tag(s.a, s.v[0])}กับ${c.tag(s.a, s.v[1])}` : `${c.tag(s.a, other)}ตัดออกไปก่อนแล้ว ${c.who(s.p)}จึง${c.is(s.a, v)}`);
        return true;
      }
      case 'who': {
        const cut = people.filter((p) => !s.p.includes(p) && this.strike(s.a, p, [s.v]));
        if (cut.length === 0) return false;
        this.said.push(`ตัด${c.tag(s.a, s.v)}ออกจาก${cut.map((p) => c.who(p)).join('กับ')}`);
        return true;
      }
      case 'unlink': return [[s.a, s.v, s.b, s.u], [s.b, s.u, s.a, s.v]].some(([a = 0, v = 0, b = 0, u = 0]) => people.some((p) => {
        if (this.sure(a, p) !== v || !this.strike(b, p, [u])) return false;
        this.said.push(`${c.who(p)}${c.is(a, v)} จึง${c.not(b, u)}`);
        return true;
      }));
      case 'link': {
        let any = false;
        for (const [a = 0, v = 0, b = 0, u = 0] of [[s.a, s.v, s.b, s.u], [s.b, s.u, s.a, s.v]]) {
          const owner = people.find((p) => this.sure(a, p) === v);
          if (owner !== undefined) {
            if (this.keep(b, owner, [u])) { this.said.push(`${c.who(owner)}${c.is(a, v)} จึง${c.is(b, u)}`); any = true; }
            continue;
          }
          for (const p of people) if (!this.left(a, p).includes(v) && this.strike(b, p, [u])) { this.said.push(`${c.who(p)}${c.not(a, v)} จึง${c.not(b, u)}`); any = true; }
        }
        return any;
      }
    }
  }

  /** What follows because nobody shares: a thing taken by one person leaves the others. */
  private close(): void {
    const c = this.cast, people = upTo(c.size);
    for (let moved = true; moved;) {
      moved = false;
      for (const a of c.attrs.keys()) {
        for (const p of people) {
          const v = this.sure(a, p);
          if (v === null) continue;
          const cut = people.filter((q) => q !== p && this.strike(a, q, [v]));
          if (cut.length > 0) { 
            // Said outright a moment ago, or only now the last thing left for this person.
            const told = this.said.some((t) => t === `เติม${c.tag(a, v)}ให้${c.who(p)}` || t.endsWith(`จึง${c.is(a, v)}`));
            this.said.push(`${told ? '' : `${c.who(p)}เหลือแค่${c.tag(a, v)} `}คนอื่นจึงตัด${c.tag(a, v)}ออก`);
            moved = true;
          }
        }
        for (const v of people) {
          const can = people.filter((p) => this.left(a, p).includes(v)), only = can[0];
          if (can.length === 1 && only !== undefined && this.keep(a, only, [v])) { this.said.push(`คนอื่นไม่มีใครเหลือ${c.tag(a, v)} ${c.who(only)}จึง${c.is(a, v)}`); moved = true; }
        }
        if (moved) continue;
        for (const p of people) for (const q of people.filter((x) => x > p)) {
          const two = this.left(a, p);
          if (two.length !== 2 || this.left(a, q).join() !== two.join()) continue;
          if (people.filter((x) => x !== p && x !== q && this.strike(a, x, two)).length > 0) {
            this.said.push(`${c.who(p)}กับ${c.who(q)}เหลือแค่${two.map((v) => c.tag(a, v)).join('กับ')}ทั้งคู่ สองอย่างนี้จึงเป็นของสองคนนี้ คนอื่นตัดออก`);
            moved = true;
          }
        }
      }
    }
  }
  /** One line of the table. "?" is a cell with nothing struck out yet. */
  private row(p: number): string {
    const c = this.cast;
    return `${c.who(p)}: ${c.attrs.map((_, a) => { const row = this.left(a, p); return row.length === c.size ? '?' : row.map((v) => c.value(a, v)).join(' หรือ '); }).join(' / ')}`;
  }

  /** Uses conditions until none says anything new. Plain ones come first, as on paper. */
  solve(): void {
    const rank: Record<Shape['k'], number> = { is: 0, either: 1, not: 2, who: 3, link: 4, unlink: 5 };
    const order = [...this.facts.keys()].sort((x, y) => rank[at(this.facts, x).shape.k] - rank[at(this.facts, y).shape.k]);
    for (;;) {
      this.said = []; this.touched = new Set();
      const i = order.find((x) => this.apply(at(this.facts, x).shape));
      if (i === undefined) return;
      this.used.add(i);
      this.close();
      const all = this.cast.attrs.length === 1 || this.touched.size === this.cast.size;
      const rows = upTo(this.cast.size).filter((p) => all || this.touched.has(p)).map((p) => this.row(p)).join(this.cast.attrs.length === 1 ? ' | ' : '\n');
      // One or two things follow in a breath. More than that are read one line at a time.
      this.most = Math.max(this.most, this.said.length);
      this.steps.push(`${cite(this.facts, i)}:${this.said.length > 2 ? this.said.map((t) => `\n• ${t}`).join('') : ` ${this.said.join(' ')}`}\n${this.said.length > 2 ? 'ตารางตอนนี้\n' : ''}${rows}`);
    }
  }
  /** Every value still open is used by some arrangement, so nothing was left for the reader to find alone. */
  complete(worlds: readonly World[]): boolean {
    return this.open.every((rows, a) => rows.every((row, p) => row.every((v) => worlds.some((w) => w[a]?.[p] === v))));
  }
}

function fillings(c: Cast, worlds: readonly World[], table: Table): string {
  const show = (w: World): string => c.people.map((name, p) => `${name} ${c.attrs.map((_, a) => c.value(a, w[a]?.[p] ?? 0)).join('/')}`).join(' | ');
  const [only] = worlds;
  if (worlds.length === 1 && only !== undefined) return `ตารางเต็มแล้ว มีแบบเดียว\n${show(only)}`;
  const idle = [...table.facts.keys()].filter((i) => !table.used.has(i));
  const check = idle.length === 0 ? '' : ` และต้องตรงกับ${idle.map((i) => cite(table.facts, i)).join(' กับ')}ด้วย`;
  // The cell that is different in every arrangement is the one to try values in.
  const key = c.attrs.flatMap((_, a) => c.people.map((__, p) => [a, p] as const)).find(([a, p]) => new Set(worlds.map((w) => w[a]?.[p])).size === worlds.length);
  const start = (w: World): string => (key === undefined ? '' : ` ถ้า${c.who(key[1])}${c.is(key[0], w[key[0]]?.[key[1]] ?? 0)}`);
  return `ยังมีช่องที่เติมได้มากกว่า 1 อย่าง ลองเติมทีละแบบโดยไม่ให้ซ้ำกัน${check} ได้ ${String(worlds.length)} แบบ\n${worlds.map((w, i) => `แบบที่ ${String(i + 1)}${start(w)}: ${show(w)}`).join('\n')}`;
}

/** Its test depends on these two alone, so it is worked out once for all puzzles of one size. */
const keyed = (c: Claim<World>): Claim<World> => ({ ...c, key: `${c.kind} ${c.about}` });
function claimsOf(c: Cast, facts: readonly Fact[]): Claim<World>[] {
  const out: Claim<World>[] = [], people = upTo(c.size);
  const stated = new Set(facts.flatMap(({ shape: s }) => (s.k === 'is' ? [`${String(s.a)}${String(s.p)}${String(s.v)}`] : s.k === 'not' ? s.v.map((v) => `${String(s.a)}${String(s.p)}${String(v)}`) : [])));
  const halves = new Set(facts.flatMap(({ shape: s }) => (s.k === 'either' ? [[s.a, s.p, ...[...s.v].sort()].join()] : [])));
  const tied = new Set(facts.flatMap(({ shape: s }) => (s.k === 'link' || s.k === 'unlink' ? [[s.a, s.v, s.b, s.u].join(), [s.b, s.u, s.a, s.v].join()] : [])));
  for (const a of c.attrs.keys()) for (const p of people) {
    const has = (w: World): string => c.who(p) + c.is(a, w[a]?.[p] ?? 0);
    for (const v of people) {
      if (stated.has(`${String(a)}${String(p)}${String(v)}`)) continue;
      const about = `${String(a)}:${String(p)}:${String(v)}`, yes = (w: World): boolean => w[a]?.[p] === v, owner = (w: World): string => `คนที่${c.is(a, v)}คือ${c.who(c.owner(w, a, v))}`;
      out.push(
        { kind: 'has', about, text: c.who(p) + c.is(a, v), test: yes, say: has },
        { kind: 'has-not', about, text: c.who(p) + c.not(a, v), test: (w) => !yes(w), say: has },
        { kind: 'owner', about, text: `คนที่${c.is(a, v)}คือ${c.who(p)}`, test: yes, say: owner },
        { kind: 'not-owner', about, text: `คนที่${c.is(a, v)}ไม่ใช่${c.who(p)}`, test: (w) => !yes(w), say: owner },
      );
      for (const u of people) if (u > v && !stated.has(`${String(a)}${String(p)}${String(u)}`) && !halves.has([a, p, v, u].join()))
        out.push({ kind: 'either', about: `${about}${String(u)}`, text: c.who(p) + c.or(a, v, u), test: (w) => [v, u].includes(w[a]?.[p] ?? -1), say: has });
    }
  }
  for (const a of c.attrs.keys()) for (const b of c.attrs.keys()) if (a !== b) for (const v of people) for (const u of people) {
    if (tied.has([a, v, b, u].join())) continue;
    const about = a < b ? [a, v, b, u].join() : [b, u, a, v].join(), yes = testOf({ k: 'link', a, v, b, u });
    const say = (w: World): string => `คนที่${c.is(a, v)} ${c.is(b, w[b]?.[c.owner(w, a, v)] ?? 0)}`;
    out.push({ kind: 'link', about, text: `คนที่${c.is(a, v)} ${c.is(b, u)}`, test: yes, say }, { kind: 'unlink', about, text: `คนที่${c.is(a, v)} ${c.not(b, u)}`, test: (w) => !yes(w), say });
  }
  return out.map(keyed);
}

interface Rules { people: number; attrs: 1 | 2; sizes: readonly number[]; open: readonly [number, number]; solvedShare: number; facts: readonly FactKind[]; direct: number; claims: readonly string[]; easy: number; questions: number; steps: number; pattern: string;
  /** How much more often a true "the one who has A has B" is asked for. */
  links: number }
const ONE = ['has', 'has-not', 'owner', 'not-owner', 'either'], TWO = ['has', 'has-not', 'link', 'unlink'];
/** Four people even on the first level: with three, whatever is certain in an unfinished table only reads a condition back. */
const GRID: Partial<Record<Level, Rules>> = {
  1: { people: 4, attrs: 1, sizes: [3], open: [2, 3], solvedShare: 0.4, facts: ['is', 'is', 'not', 'who', 'either'], direct: 1, claims: ONE.slice(0, 4), easy: 1, questions: 2, steps: 4, pattern: 'puzzle.grid', links: 1 },
  2: { people: 4, attrs: 1, sizes: [3, 4], open: [2, 3], solvedShare: 0.3, facts: ['is', 'not', 'not', 'not-two', 'who', 'either'], direct: 1, claims: ONE, easy: 0, questions: 2, steps: 5, pattern: 'puzzle.grid', links: 1 },
};
const PAIR: Record<Level, Rules> = {
  1: { people: 3, attrs: 2, sizes: [3, 4], open: [2, 3], solvedShare: 0.2, facts: ['is', 'not', 'unlink', 'unlink', 'link', 'either'], direct: 1, claims: TWO, easy: 1, questions: 2, steps: 6, pattern: 'puzzle.3-people', links: 1 },
  2: { people: 3, attrs: 2, sizes: [3, 4], open: [2, 3], solvedShare: 0.2, facts: ['is', 'not', 'link', 'unlink', 'unlink', 'who'], direct: 1, claims: TWO, easy: 0, questions: 2, steps: 7, pattern: 'puzzle.3-people', links: 2 },
  3: { people: 4, attrs: 2, sizes: [4, 5], open: [2, 3], solvedShare: 0.25, facts: ['is', 'not', 'link', 'link', 'unlink', 'not-two', 'either'], direct: 2, claims: TWO, easy: 0, questions: 3, steps: 8, pattern: 'puzzle.4-people', links: 3 },
  4: { people: 4, attrs: 2, sizes: [5], open: [2, 3], solvedShare: 0.2, facts: ['is', 'not', 'link', 'link', 'unlink', 'not-two', 'either', 'who'], direct: 1, claims: TWO, easy: 0, questions: 3, steps: 8, pattern: 'puzzle.4-people', links: 2 },
  5: { people: 5, attrs: 2, sizes: [6, 7], open: [2, 4], solvedShare: 0.2, facts: ['is', 'not', 'link', 'link', 'not-two', 'either', 'who'], direct: 2, claims: TWO, easy: 0, questions: 3, steps: 10, pattern: 'puzzle.5-people', links: 2 },
};
const WORLDS = new Map<string, World[]>();
function worldsOf(people: number, attrs: number): World[] {
  const id = `${String(people)}x${String(attrs)}`, known = WORLDS.get(id);
  if (known !== undefined) return known;
  const perms = permutations(people), made: World[] = attrs === 1 ? perms.map((x) => [x]) : perms.flatMap((x) => perms.map((y) => [x, y]));
  WORLDS.set(id, made);
  return made;
}
/** Two attributes whose values and verbs can be told apart in print. */
const speaks = (x: Attribute): boolean => [x.is, ...x.values].some((w) => w.includes('ภาษา'));
const clash = (x: Attribute, y: Attribute): boolean => x.family === y.family || (speaks(x) && speaks(y)) || x.is === y.is || x.values.some((v) => y.values.some((u) => u.includes(v) || v.includes(u)) || y.is.includes(v)) || y.values.some((u) => x.is.includes(u));

/** Days are printed in the order of the week. */
function pickValues(rng: Rng, x: Attribute, n: number): string[] {
  const some = rng.shuffle(x.values).slice(0, n);
  return x.family === 'day' ? x.values.filter((v) => some.includes(v)) : some;
}

/** Two conditions on one person and one kind of thing, or on one thing, that only add up to "he has the umbrella". */
function addUp({ shape: x }: Fact, { shape: y }: Fact, n: number): boolean {
  const values = (s: Shape): readonly number[] | null => (s.k === 'is' ? [s.v] : s.k === 'either' ? s.v : s.k === 'not' ? upTo(n).filter((v) => !s.v.includes(v)) : null);
  const owners = (s: Shape): readonly number[] | null => (s.k === 'who' ? s.p : s.k === 'is' ? [s.p] : s.k === 'not' && s.v.length === 1 ? upTo(n).filter((p) => p !== s.p) : null);
  const one = (a: readonly number[] | null, b: readonly number[] | null): boolean => a !== null && b !== null && a.filter((v) => b.includes(v)).length === 1;
  if (x.a !== y.a) return false;
  if ('p' in x && 'p' in y && x.p === y.p && one(values(x), values(y))) return true;
  const first = (s: Shape): number => (s.k === 'is' || s.k === 'who' ? s.v : s.k === 'not' ? at(s.v, 0) : -1);
  return (x.k === 'who' || y.k === 'who') && first(x) === first(y) && one(owners(x), owners(y));
}
const TRIES = 2400, KEEP = 200;
function draw(rng: Rng, r: Rules): Draft[] | null {
  const plan = planSet(rng, r.questions, r.solvedShare, r.open[1]), all = worldsOf(r.people, r.attrs);
  const first = rng.pick(ATTRIBUTES), attrs = [first, ...rng.shuffle(ATTRIBUTES.filter((x) => !clash(first, x)))].slice(0, r.attrs);
  const cast = new Cast(rng.shuffle(NAMES).slice(0, r.people), attrs, attrs.map((x) => pickValues(rng, x, r.people)));
  // In two-thing tables "the one who has A has B" is seldom true, and its denial seldom false.
  const rare = { 'link=true': r.links, 'unlink=false': r.links };
  let words = wordsFor(rng, plan, r.claims, rare);
  for (let t = 0; t < TRIES; t++) {
    if (t % KEEP === KEEP - 1) words = wordsFor(rng, plan, r.claims, rare);
    const truth = rng.pick(all), size = rng.pick(r.sizes);
    const direct = (facts: readonly Fact[]): number => facts.filter((f) => f.shape.k === 'is').length;
    const made = chooseClues<World, Fact>(rng, all, size, openRange(plan, r.open), () => trueFact(rng, cast, truth, rng.pick(r.facts)), (chosen, f) => (f.shape.k !== 'is' || direct(chosen) < r.direct) && !chosen.some((x) => addUp(x, f, r.people)));
    if (made === null || (r.attrs === 2 && !made.clues.some((f) => f.shape.k === 'link' || f.shape.k === 'unlink'))) continue;
    const { clues, worlds } = made, table = new Table(cast, clues);
    table.solve();
    if (!table.complete(worlds) || table.steps.length > r.steps || table.most > 6 || (plan.solved && table.used.size < size)) continue;
    const pairs = askPairs(rng, { plan, worlds, all, clues, claims: claimsOf(cast, clues), easy: r.easy, again: r.easy, words });
    if (pairs === null) continue;
    const stimulus = [...attrs.map((x, a) => `${listed(cast.people)} ${x.rule}\n${x.have(r.people)} ${listed(at(cast.values, a))}`), 'ลำดับที่พิมพ์ไว้ไม่ได้บอกว่าใครคู่กับอะไร', ...numbered(clues)].join('\n');
    return pairs.map((claims) => tell({ pattern: r.pattern, claims, worlds, solved: [...table.steps, fillings(cast, worlds, table)], board: 'ตาราง', stimulus, trap: trapOf(cast, claims) }));
  }
  return null;
}
function trapOf(c: Cast, claims: readonly [Claim<World>, Claim<World>]): string {
  const negative = claims.findIndex((x) => x.kind.includes('not') || x.kind === 'unlink');
  if (negative >= 0) return `ข้อสรุปที่ ${String(negative + 1)} มีคำว่า “${at(claims, negative).kind === 'not-owner' ? 'ไม่ใช่' : 'ไม่ได้'}” ถ้าอ่านข้ามคำนี้จะตัดสินกลับด้าน`;
  return c.attrs.length === 1 ? 'ดูแต่คนที่เงื่อนไขพูดถึง แล้วลืมว่าของที่มีคนได้แล้ว คนอื่นใช้ซ้ำไม่ได้' : 'เติมของอย่างแรกแล้วหยุด ทั้งที่เงื่อนไขที่ขึ้นต้นว่า “คนที่” ยังพาไปเติมของอีกอย่างได้';
}

/** Map unit 761: one thing for each person. */
export const puzzleGridTemplates: Template[] = [
  { id: 'puzzle-grid', skill: 'puzzle', levels: [1, 2], patterns: ['puzzle.grid'], fixedOrder: VERDICT_CHOICES, draw: (rng, level) => { const r = GRID[level]; return r === undefined ? null : draw(rng, r); } },
];
/** Map units 763 and 764: two things for each person. Takes the place of the retired `puzzle`. */
export const puzzlePairTemplates: Template[] = [
  { id: 'puzzle-pair', skill: 'puzzle', levels: [1, 2, 3, 4, 5], patterns: ['puzzle.3-people', 'puzzle.4-people', 'puzzle.5-people'], shownOn: { 'puzzle.3-people': [1, 2], 'puzzle.4-people': [3, 4], 'puzzle.5-people': [5] }, fixedOrder: VERDICT_CHOICES, draw: (rng, level) => draw(rng, PAIR[level]) },
];
