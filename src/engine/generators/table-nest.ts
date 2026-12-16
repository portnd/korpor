import type { Level, Table } from '../item.ts';
import type { Rng } from '../rng.ts';
import { get, type Slip } from './problem.ts';
import { f, near, plus, Sheet, span, sum, trend, type Ask, type Kind } from './table-kit.ts';
import { NESTED, type Place, type Scene } from './table-scenes.ts';

/** Printed above a table of groups. */
export const INSIDE = 'แถวที่ย่อเข้าไปเป็นส่วนหนึ่งของแถวตัวหนาที่อยู่เหนือขึ้นไป';
interface Group { main: number; subs: readonly number[] }

/** A sheet with main rows and the rows inside them. Only the main rows add up to the whole. */
export class Nest extends Sheet {
  readonly groups: readonly Group[];
  /** Whether the whole is printed in a last row. */
  readonly footed: boolean;
  readonly foot = 'รวมทั้งหมด';
  constructor(scene: Scene, place: Place, rows: readonly string[], years: readonly number[], data: readonly (readonly number[])[], groups: readonly Group[], footed: boolean) {
    super(scene, place, rows, years, data);
    this.groups = groups; this.footed = footed;
  }
  override get mains(): number[] { return this.groups.map((g) => g.main); }
  override get every(): string { return 'แถวหลักทุกแถว'; }
  get subs(): number[] { return this.groups.flatMap((g) => g.subs); }
  group(r: number): Group { return get(this.groups.filter((g) => g.main === r || g.subs.includes(r)), 0); }
  /** One of the two rows is the main row of the other. */
  within(a: number, b: number): boolean { const g = this.group(a); return g === this.group(b) && (a === g.main || b === g.main); }
  /** What goes wrong when every printed row is added. */
  get twice(): string { return 'บวกแถวย่อยซ้ำกับแถวหลัก ทั้งที่แถวหลักรวมแถวย่อยไว้แล้ว'; }
  override sumUp(c: number): string { return this.footed ? `อ่านแถว${this.foot} ช่อง${this.y(c)} ได้ ${f(this.total(c))}` : `บวกเฉพาะแถวหลักของช่อง${this.y(c)}: ${plus(this.parts(c))} = ${f(this.total(c))}`; }
  /** The rows that hold no others, as a plain sheet. */
  leaves(): Sheet { return new Sheet(this.scene, this.place, this.subs.map((r) => this.name(r)), this.years, this.subs.map((r) => this.row(r))); }
  override table(): Table {
    const { scene, rows } = this, foot = this.footed ? [[this.foot, ...this.cs.map((c) => f(this.total(c)))]] : [];
    return {
      caption: `${scene.title}${this.place.where} (ตัวเลขสมมติ)`, unit: scene.unit, head: [scene.head, ...this.years.map(String)],
      rows: [...rows.map((r, i) => [r, ...this.row(i).map(f)]), ...foot], sub: this.subs, ...(this.footed ? { total: rows.length } : {}),
    };
  }
}

/** Two groups over three years. On the first two levels each group holds two rows and the place is small. */
export function nestSheet(rng: Rng, level: Level): Nest {
  const n = rng.pick(NESTED), [where, base] = level <= 2 ? n.small : get(n.places, level === 3 ? 0 : 1), cols = 3, first = rng.int(2569 - cols - 4, 2569 - cols);
  const size = base * (0.8 + rng.next() * 0.5), wind = -0.1 + rng.next() * 0.4, names: string[] = [], data: number[][] = [], groups: Group[] = [];
  for (const [main, subs] of rng.shuffle(n.groups)) {
    const at = names.length, own = rng.shuffle(subs).slice(0, level <= 2 ? 2 : subs.length).map(([name, weight]) => ({ name, row: trend(rng, size * weight * (0.91 + rng.next() * 0.18), cols, n.move, wind - 0.75 + rng.next() * 1.4) }));
    names.push(main, ...own.map((o) => o.name));
    data.push(span(cols).map((c) => sum(own.map((o) => get(o.row, c)))), ...own.map((o) => o.row));
    groups.push({ main: at, subs: own.map((_, i) => at + 1 + i) });
  }
  const scene: Scene = { title: n.title, what: n.what, tag: n.tag, head: n.head, unit: n.unit, all: n.all, mean: '', rest: '', rows: n.groups.flatMap(([, subs]) => subs), places: [null, null, { where, base, move: n.move }] };
  return new Nest(scene, scene.places[2], names, span(cols).map((i) => first + i), data, groups, rng.chance(0.4));
}

/** A row against the whole table, or (`inside`) against the main row it belongs to. */
export function nestShare(s: Nest, show: (v: number) => string, step: number, inside: boolean): Kind {
  const rows = inside ? s.subs : s.rs;
  return rows.flatMap((r) => s.cs.map((c) => (): Ask => {
    const g = s.group(r), main = g.main, v = s.v(r, c), all = s.total(c), whole = inside ? s.v(main, c) : all, peers = inside ? g.subs : r === main ? s.mains : s.subs, rest = peers.filter((x) => x !== r), list = inside ? g.subs : s.mains;
    const who = inside ? s.line(main) : s.scene.all, wants = `โจทย์ถามเทียบกับ${who} คือ ${f(whole)}`, against = (base: number, why: string): Slip => ({ value: (100 * v) / base, why });
    return {
      pattern: 'table.share', show, step, low: 2, max: 97,
      stem: (ab) => `${s.y(c)} ${s.of(r)} คิดเป็น${ab}ร้อยละเท่าใดของ${inside ? s.of(main) : s.scene.all}`,
      calc: (q) => (100 * q(v)) / (inside || s.footed ? q(whole) : sum(s.parts(c).map(q))), again: 100 - (100 * sum(rest.map((x) => s.v(x, c)))) / whole,
      slips: [
        against(2 * whole, `${s.twice} ตัวหารจึงเป็น ${f(2 * whole)} แทนที่จะเป็น ${f(whole)}`),
        inside ? against(all, `หารด้วย ${f(all)} ซึ่งเป็นยอดของทั้งตาราง แต่${wants}`) : r === main ? against(Math.max(...g.subs.map((x) => s.v(x, c))), `หารด้วย ${f(Math.max(...g.subs.map((x) => s.v(x, c))))} ซึ่งเป็นแถวย่อยข้างใน แต่${wants}`) : against(s.v(main, c), `หารด้วย ${s.read(main, c)} แต่${wants}`),
        against(whole - v, `หารด้วย ${f(whole - v)} ซึ่งไม่นับ${s.line(r)} แต่ยอด ${f(whole)} ต้องนับ${s.line(r)}ด้วย`),
        ...rest.map((x) => ({ value: (100 * s.v(x, c)) / whole, why: `หยิบ ${s.read(x, c)} มาคิด แต่โจทย์ถาม${s.line(r)} คือ ${f(v)}` })),
        { value: 100 - (100 * v) / whole, why: `เป็นส่วนของแถวอื่นรวมกัน คือ ${f(whole - v)} จาก ${f(whole)} ไม่ใช่ส่วนของ${s.line(r)}` },
        ...s.mains.filter((m) => m !== main).map((m) => against(s.v(m, c), `หารด้วย ${s.read(m, c)} แต่${wants}`)),
        against(sum(s.row(r)), `หารด้วย ${f(sum(s.row(r)))} ซึ่งเป็นผลรวมทุกปีของ${s.line(r)} แต่${wants}`),
      ],
      steps: [inside ? `ตัวหารคือ${s.line(main)} อ่าน${s.cell(main, c)} ได้ ${f(whole)}` : s.sumUp(c), `อ่าน${s.cell(r, c)} ได้ ${f(v)}`, `${f(v)} ÷ ${f(whole)} × 100 ได้ ${near((100 * v) / whole)} จาก 100 ส่วน`],
      trap: inside ? `${s.line(main)}รวม${list.map((x) => s.line(x)).join('กับ')}ไว้แล้ว ใช้เป็นตัวหารได้เลย ไม่ต้องบวกแถวย่อยเพิ่ม` : 'แถวหลักรวมแถวย่อยไว้แล้ว ถ้าบวกทุกแถวที่เห็นเป็นตัวหารจะนับซ้ำ',
    };
  }));
}
