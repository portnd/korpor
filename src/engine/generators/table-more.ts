import type { Draft, Level, Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { gcd, get, type Slip } from './problem.ts';
import { amount, drop3, f, firstOf, keep3, makeSheet, near, pairs, percent, plus, Sheet, sum, threeDigits, tidy, TITLE, type Ask, type Kind } from './table-kit.ts';

const but = (did: string, wanted: string): string => `${did} แต่${wanted}`;
const onTable = (s: Sheet, drafts: (Draft | null)[], rng: Rng): Draft[] | null => {
  const stimulus = { id: '', title: TITLE, table: s.table() }, out = drafts.flatMap((d) => (d === null ? [] : [{ ...d, stimulus }]));
  return out.length === drafts.length ? rng.shuffle(out) : null;
};

/** Yearly numbers asked by the month. */
function perMonth(s: Sheet): Kind[] {
  const { last, rs, cs } = s, unit = s.scene.unit, years = last + 1;
  const ask = (a: Omit<Ask, 'pattern' | 'show' | 'step' | 'wide'>): Ask => ({ pattern: 'table.per-month', show: (v) => s.units(v), step: threeDigits(a.again), wide: 12.5, ...a });
  /** Slips in turning an amount for `months` months into one for a month. */
  const turns = (v: number, what: string, months: number): Slip[] => [
    { value: v / (months / 12) / 10, why: `${what} แต่หารด้วย 10 หนึ่งปีมี 12 เดือน ต้องหารด้วย 12` },
    { value: v / months * 3, why: `หาร ${f(v)} ด้วย ${f(months / 3)} ได้เป็นค่าต่อไตรมาส แต่โจทย์ถามต่อเดือน` },
    { value: v / (months / 12) / 30, why: `หาร${months > 12 ? 'ยอดต่อปี' : ` ${f(v)} `}ด้วย 30 ซึ่งเป็นจำนวนวัน แต่หนึ่งปีมี 12 เดือน` },
  ];
  const oneYear: Kind = rs.flatMap((r) => cs.map((c) => () => {
    const v = s.v(r, c);
    return ask({
      stem: (ab) => `${s.y(c)} ${s.of(r)} เฉลี่ยเดือนละ${ab}กี่${unit}`, calc: (q) => q(v) / 12, again: v / 3 / 4,
      slips: [
        ...turns(v, `อ่าน ${s.read(r, c)} ถูกแล้ว`, 12),
        ...cs.filter((x) => x !== c).map((x) => ({ value: s.v(r, x) / 12, why: but(`คิดจาก ${s.read(r, x)} ÷ 12`, `โจทย์ถาม${s.y(c)} คือ ${f(v)}`) })),
        ...rs.filter((x) => x !== r).map((x) => ({ value: s.v(x, c) / 12, why: but(`คิดจาก ${s.read(x, c)} ÷ 12`, `โจทย์ถาม${s.line(r)} คือ ${f(v)}`) })),
        // Last: the printed number itself is easy to rule out, so it is used only when nothing better is left.
        { value: v, why: `${s.read(r, c)} เป็นยอดของทั้งปี ยังไม่ได้หารด้วย 12 เดือน` },
      ],
      steps: [`อ่าน${s.cell(r, c)} ได้ ${f(v)} ${unit} เป็นยอดของทั้งปี`, 'หนึ่งปีมี 12 เดือน', `${f(v)} ÷ 12 ได้ ${amount(v / 12)} ${unit}`],
      trap: 'ตัวเลขในตารางเป็นรายปี ต้องหาร 12 ก่อนตอบเป็นรายเดือน',
    });
  }));
  /** How much more, or less, one year or one row has in an average month than another. */
  const gap = (a: number, b: number, readA: string, readB: string, stem: (ab: string) => string, others: Slip[], trap: Ask['trap']): Ask => {
    const d = a - b;
    return ask({
      stem, calc: (q) => (q(a) - q(b)) / 12, again: a / 12 - b / 12,
      slips: [
        { value: d, why: `${f(a)} − ${f(b)} = ${f(d)} เป็นส่วนต่างของทั้งปี ยังไม่ได้หารด้วย 12 เดือน` }, ...turns(d, `ลบได้ ${f(d)} ถูกแล้ว`, 12), ...others,
        { value: d / 24, why: `หาร ${f(d)} ด้วย 24 เพราะเห็นตัวเลขสองจำนวน แต่แต่ละจำนวนเป็นยอดของ 12 เดือนเหมือนกัน` },
        { value: a / 12, why: `เป็นค่าเฉลี่ยต่อเดือนของ ${readA} ยังไม่ได้เทียบกับ ${readB}` },
      ],
      steps: [`อ่าน ${readA}`, `อ่าน ${readB}`, `ต่างกันทั้งปี ${f(a)} − ${f(b)} = ${f(d)} ${unit}`, `หารด้วย 12 เดือน: ${f(d)} ÷ 12 ได้ ${amount(d / 12)} ${unit}`], trap,
    });
  };
  const years2: Kind = rs.flatMap((r) => pairs(years).map(([x, y]) => () => {
    const up = s.v(r, y) > s.v(r, x), [hi, lo] = up ? [y, x] : [x, y], a = s.v(r, hi), b = s.v(r, lo);
    return gap(a, b, s.read(r, hi), s.read(r, lo), (ab) => `${s.y(y)} ${s.of(r)} เฉลี่ยต่อเดือน${up ? 'มาก' : 'น้อย'}กว่า${s.y(x)} ${ab}กี่${unit}`, [
      ...rs.filter((z) => z !== r && s.v(z, hi) > s.v(z, lo)).map((z) => ({ value: (s.v(z, hi) - s.v(z, lo)) / 12, why: but(`คิดจาก${s.line(z)} คือ ${f(s.v(z, hi))} กับ ${f(s.v(z, lo))}`, `โจทย์ถาม${s.line(r)} คือ ${f(a)} กับ ${f(b)}`) })),
      ...cs.filter((z) => z !== hi && z !== lo).map((z) => ({ value: Math.abs(a - s.v(r, z)) / 12, why: but(`เทียบกับ ${s.read(r, z)}`, `โจทย์ให้เทียบ${s.y(hi)} กับ${s.y(lo)}`) })),
    ], 'หาส่วนต่างของทั้งปีก่อน แล้วหารด้วย 12 เพื่อให้เป็นต่อเดือน');
  }));
  const rows2: Kind = cs.flatMap((c) => rs.flatMap((x) => rs.filter((y) => s.v(x, c) > s.v(y, c)).map((y) => () => gap(s.v(x, c), s.v(y, c), s.read(x, c), s.read(y, c), (ab) => `${s.y(c)} ${s.of(x)} เฉลี่ยต่อเดือนมากกว่า${s.short(y)}${ab}กี่${unit}`, [
    ...rs.filter((z) => z !== x && z !== y).map((z) => ({ value: Math.abs(s.v(x, c) - s.v(z, c)) / 12, why: but(`เทียบกับ ${s.read(z, c)}`, `โจทย์ให้เทียบกับ${s.line(y)} คือ ${f(s.v(y, c))}`) })),
    ...cs.filter((z) => z !== c && s.v(x, z) > s.v(y, z)).map((z) => ({ value: (s.v(x, z) - s.v(y, z)) / 12, why: but(`อ่านช่อง${s.y(z)} คือ ${f(s.v(x, z))} กับ ${f(s.v(y, z))}`, `โจทย์ถาม${s.y(c)} คือ ${f(s.v(x, c))} กับ ${f(s.v(y, c))}`) })),
  ], 'ลบกันก่อนแล้วหาร 12 ครั้งเดียว เร็วกว่าหารทีละแถว'))));
  const span: Kind = rs.map((r) => () => {
    const all = sum(s.row(r)), months = 12 * years;
    return ask({
      stem: (ab) => `ตั้งแต่ต้น${s.y(0)} ถึงสิ้น${s.y(last)} ${s.of(r)} เฉลี่ยเดือนละ${ab}กี่${unit}`, calc: (q) => sum(s.row(r).map(q)) / months, again: sum(s.row(r).map((v) => v / 12)) / years,
      slips: [
        { value: all / 12, why: `หาร ${f(all)} ด้วย 12 แต่ ${f(all)} เป็นยอดของ ${f(years)} ปี ซึ่งมี ${f(months)} เดือน` },
        { value: all / years, why: `${f(all)} ÷ ${f(years)} เป็นค่าเฉลี่ยต่อปี ยังไม่ได้หารด้วย 12 เดือน` },
        { value: all / (12 * (years - 1)), why: `นับเป็น ${f(years - 1)} ปี ได้ ${f(12 * (years - 1))} เดือน แต่${s.y(0)} ถึง${s.y(last)} มี ${f(years)} ปี` },
        { value: all / (12 * (years + 1)), why: `นับเป็น ${f(years + 1)} ปี ได้ ${f(12 * (years + 1))} เดือน แต่${s.y(0)} ถึง${s.y(last)} มี ${f(years)} ปี` },
        ...turns(all, `รวม${s.line(r)}ได้ ${f(all)} ถูกแล้ว หาร ${f(years)} ปี`, months),
        ...cs.map((c) => ({ value: s.v(r, c) / 12, why: `คิดจาก ${s.read(r, c)} ปีเดียว แต่โจทย์ถามทั้ง ${f(years)} ปี` })),
        ...rs.filter((x) => x !== r).map((x) => ({ value: sum(s.row(x)) / months, why: but(`รวม${s.line(x)} ได้ ${f(sum(s.row(x)))}`, `โจทย์ถาม${s.line(r)} คือ ${f(all)}`) })),
      ],
      steps: [`รวม${s.line(r)}ทุกช่องปี: ${plus(s.row(r))} = ${f(all)}`, `${f(years)} ปี มี ${f(years)} × 12 = ${f(months)} เดือน`, `${f(all)} ÷ ${f(months)} ได้ ${amount(all / months)} ${unit}`],
      trap: `นับเดือนของทุกปี ไม่ใช่ 12 เดือนของปีเดียว`,
    });
  });
  return [oneYear, years2, rows2, span];
}

/** Six and seven digits: round every number to thousands, then work with what is left. */
const th = (v: number): number => Math.round(v / 1000);
const thousand = (v: number): number => th(v) * 1000;
/** The rule of the rounding lesson: round to thousands, take away, look at the choices. With two of them within 3 thousand, take away in full. */
export function nearest(got: number, choices: readonly number[], margin = 3000): { first: number; second: number; sure: boolean } {
  const [first = 0, second = 0] = choices.toSorted((x, y) => Math.abs(x - got) - Math.abs(y - got));
  return { first, second, sure: Math.abs(second - got) > margin };
}
/** Adds and takes away the numbers of `list`, the last of them below zero, the way the lesson does. */
function worked(list: readonly number[], unit: string, choices: readonly number[], about: boolean): string[] {
  const sizes = list.map(Math.abs), line = (of: (v: number) => number): string => sizes.map((v, i) => `${i === 0 ? '' : get(list, i) < 0 ? ' − ' : ' + '}${f(of(v))}`).join('');
  const t = sum(list.map((v) => Math.sign(v) * th(Math.abs(v)))), { first, second, sure } = nearest(t * 1000, choices), got = `${line(th)} = ${f(t)} พัน คือ ${f(t * 1000)}`;
  const cut = `ปัดเป็นหลักพัน: ${sizes.map((v) => `${f(v)} เหลือ ${f(th(v))}`).join(' กับ ')} พัน`;
  if (about && sure) return [cut, `${got} ตัวเลือกที่ใกล้ที่สุดคือ ${f(first)} ตัวที่ใกล้รองลงมาคือ ${f(second)} ห่างเกิน 3 พัน ตอบได้เลย ${f(first)} ${unit}`];
  const less = get(sizes, sizes.length - 1), from = sum(list) + less, head = Math.floor(less / 1000) * 1000, tail = less - head;
  const full = `${sizes.length > 2 ? `${sizes.slice(0, -1).map(f).join(' + ')} = ${f(from)} แล้ว` : ''}ลบจำนวนพันก่อน ${f(from)} − ${f(head)} = ${f(from - head)} แล้วลบสามหลักท้าย ${f(from - head)} − ${f(tail)} = ${f(sum(list))} ${unit}`;
  return about ? [cut, `${got} มี ${f(first)} กับ ${f(second)} อยู่ในระยะ 3 พันทั้งคู่ จึงต้องลบเต็มทุกหลัก`, full] : ['โจทย์ไม่มีคำว่าประมาณ จึงไม่ปัด ต้องลบเต็มทุกหลัก', full];
}
const EXACT = 'โจทย์ไม่มีคำว่าประมาณ ต้องลบเต็ม อย่าตอบเลขที่ปัดแล้ว';

function bigDifference(s: Sheet): Kind[] {
  const { rs, cs } = s, unit = s.scene.unit;
  const ask = (hi: number, lo: number, stem: (ab: string) => string, readHi: string, readLo: string, others: Slip[], trap: Ask['trap']): Ask => {
    const d = hi - lo;
    return {
      pattern: 'table.big-difference', show: (v) => s.units(v), step: threeDigits(d), wide: 10.5, stem, calc: (q) => q(hi) - q(lo), again: -(lo - hi), also: [thousand(hi) - thousand(lo)],
      slips: [
        ...others,
        { value: d * 10, why: `${f(hi)} − ${f(lo)} ได้เลขตัวหน้าถูกแล้ว แต่เติมศูนย์เกินไปหนึ่งตัว คำตอบใหญ่ไปสิบเท่า` }, { value: d / 10, why: `${f(hi)} − ${f(lo)} ได้เลขตัวหน้าถูกแล้ว แต่เติมศูนย์ขาดไปหนึ่งตัว คำตอบเล็กไปสิบเท่า` },
        { value: hi + lo, why: `เอา ${f(hi)} บวก ${f(lo)} แต่คำว่ากว่ากัน ต้องลบ` }, { value: lo, why: `ตอบ ${f(lo)} ตรง ๆ ยังไม่ได้ลบออกจาก ${f(hi)}` },
      ],
      steps: (choices, about) => [`อ่าน ${readHi} กับ ${readLo}`, ...worked([hi, -lo], unit, choices, about)], trap,
    };
  };
  const years: Kind = rs.flatMap((r) => pairs(s.years.length).map(([a, b]) => () => {
    const up = s.v(r, b) > s.v(r, a), hi = Math.max(s.v(r, a), s.v(r, b)), lo = Math.min(s.v(r, a), s.v(r, b));
    return ask(hi, lo, (ab) => `${s.of(r)} ${s.y(b)} ${up ? 'มาก' : 'น้อย'}กว่า${s.y(a)} ${ab}กี่${unit}`, s.read(r, up ? b : a), s.read(r, up ? a : b), [
      ...rs.filter((x) => x !== r).map((x) => ({ value: Math.abs(s.v(x, b) - s.v(x, a)), why: but(`ลบกันใน${s.line(x)} คือ ${f(s.v(x, b))} กับ ${f(s.v(x, a))}`, `โจทย์ถาม${s.line(r)} คือ ${f(s.v(r, b))} กับ ${f(s.v(r, a))}`) })),
      ...cs.filter((c) => c !== a && c !== b).flatMap((c) => [a, b].map((z) => ({ value: Math.abs(s.v(r, z) - s.v(r, c)), why: but(`ใช้ ${s.read(r, c)} เทียบกับ${s.y(z)}`, `โจทย์ให้เทียบ${s.y(b)} กับ${s.y(a)}`) }))),
    ], (about) => (about ? 'ปัดทุกตัวเป็นหลักเดียวกัน ถ้ามีสองตัวเลือกห่างจากผลลบไม่เกิน 3 พันทั้งคู่ ให้กลับไปลบเต็ม' : EXACT));
  }));
  const rows: Kind = cs.flatMap((c) => rs.flatMap((x) => rs.filter((y) => s.v(x, c) > s.v(y, c)).map((y) => () => ask(s.v(x, c), s.v(y, c), (ab) => `${s.y(c)} ${s.of(x)} มากกว่า${s.short(y)}${ab}กี่${unit}`, s.read(x, c), s.read(y, c), [
    ...rs.filter((z) => z !== x && z !== y).map((z) => ({ value: Math.abs(s.v(x, c) - s.v(z, c)), why: but(`ลบกับ ${s.read(z, c)}`, `โจทย์ให้เทียบกับ${s.line(y)} คือ ${f(s.v(y, c))}`) })),
    ...cs.filter((z) => z !== c).map((z) => ({ value: Math.abs(s.v(x, z) - s.v(y, z)), why: but(`ใช้ช่อง${s.y(z)} คือ ${f(s.v(x, z))} กับ ${f(s.v(y, z))}`, `โจทย์ถาม${s.y(c)} คือ ${f(s.v(x, c))} กับ ${f(s.v(y, c))}`) })),
  ], (about) => (about ? `อยู่ช่อง${s.y(c)} เดียวกันทั้งสองจำนวน ปัดเป็นหลักพันเหมือนกัน แล้วเติมศูนย์กลับสามตัว` : EXACT)))));
  /** Two rows together against a third, or the whole column in two years. */
  const groups: Kind = cs.flatMap((c) => pairs(s.rows.length).flatMap(([x, y]) => rs.filter((z) => z !== x && z !== y && s.v(x, c) + s.v(y, c) > s.v(z, c)).map((z) => (): Ask => {
    const list = [s.v(x, c), s.v(y, c), s.v(z, c)], [a, b, e] = list as [number, number, number], d = a + b - e;
    return {
      pattern: 'table.big-difference', show: (v) => s.units(v), step: threeDigits(d), wide: 10.5, stem: (ab) => `${s.y(c)} ${s.both(x, y)} มากกว่า${s.short(z)}${ab}กี่${unit}`, calc: (q) => q(a) + q(b) - q(e), again: a - (e - b), also: [thousand(a) + thousand(b) - thousand(e)],
      slips: [
        { value: a + b, why: `${f(a)} + ${f(b)} เป็นของสองแถวรวมกัน ยังไม่ได้ลบ ${s.read(z, c)}` },
        { value: Math.abs(a - e), why: `เทียบแค่ ${s.read(x, c)} กับ ${f(e)} ยังไม่ได้รวม ${s.read(y, c)}` }, { value: Math.abs(b - e), why: `เทียบแค่ ${s.read(y, c)} กับ ${f(e)} ยังไม่ได้รวม ${s.read(x, c)}` },
        { value: a + b + e, why: `บวกทั้งสามแถว แต่ ${s.read(z, c)} ต้องลบออก` },
        ...cs.filter((o) => o !== c).map((o) => ({ value: s.v(x, o) + s.v(y, o) - s.v(z, o), why: but(`ใช้ช่อง${s.y(o)} ทั้งสามแถว คือ ${[x, y, z].map((r) => f(s.v(r, o))).join(' กับ ')}`, `โจทย์ถาม${s.y(c)}`) })),
        ...rs.filter((o) => ![x, y, z].includes(o)).map((o) => ({ value: a + b - s.v(o, c), why: but(`ลบด้วย ${s.read(o, c)}`, `โจทย์ให้เทียบกับ${s.line(z)} คือ ${f(e)}`) })),
        { value: d / 10, why: `${f(a)} + ${f(b)} − ${f(e)} ได้เลขตัวหน้าถูกแล้ว แต่เติมศูนย์ขาดไปหนึ่งตัว คำตอบเล็กไปสิบเท่า` },
      ],
      steps: (choices, about) => [`อ่านช่อง${s.y(c)}: ${[x, y, z].map((r) => `${s.line(r)} ${f(s.v(r, c))}`).join(' ')}`, ...worked([a, b, -e], unit, choices, about)],
      trap: `รวมสองแถวแรกก่อน แล้วลบ${s.line(z)}ทีหลัง`,
    };
  })));
  return [years, rows, groups];
}

function bigShare(rng: Rng, s: Sheet): Kind[] {
  const { rs, cs } = s, all = s.scene.all;
  const parts = (r: number, c: number): { v: number; total: number; rest: number[]; steps: string[] } => {
    const total = s.total(c), v = s.v(r, c);
    return { v, total, rest: rs.filter((x) => x !== r), steps: [`รวมช่อง${s.y(c)} โดยปัดเป็นหลักพัน: ${plus(s.col(c).map(th))} = ${f(sum(s.col(c).map(th)))} พัน`, `อ่าน${s.cell(r, c)} ได้ ${f(v)} เหลือ ${f(th(v))} พัน`] };
  };
  const cents: Kind = rs.flatMap((r) => cs.map((c) => (): Ask => {
    const { v, total, rest, steps } = parts(r, c), ex = (x: number): number => (100 * x) / total, shortTotal = sum(s.col(c).map(th));
    return {
      pattern: 'table.big-share', show: percent, step: 1, low: 2, max: 97, stem: (ab) => `${s.y(c)} ${s.of(r)} คิดเป็น${ab}ร้อยละเท่าใดของ${all}`,
      calc: (q) => (100 * q(v)) / sum(s.col(c).map(q)), again: 100 - ex(sum(rest.map((x) => s.v(x, c)))), also: [(100 * th(v)) / shortTotal],
      slips: [
        { value: (100 * v) / (total - v), why: `หารด้วยแถวอื่นรวมกัน ${f(total - v)} แต่ยอดรวม ${f(total)} ต้องนับ${s.line(r)}ด้วย` },
        { value: (100 * v) / sum(s.row(r)), why: but(`หารด้วย ${f(sum(s.row(r)))} ซึ่งเป็นผลรวมทุกปีของ${s.line(r)}`, `โจทย์ถามเทียบกับทุกแถวของช่อง${s.y(c)} คือ ${f(total)}`) },
        ...rest.map((x) => ({ value: ex(s.v(x, c)), why: but(`หยิบ ${s.read(x, c)} มาคิด`, `โจทย์ถาม${s.line(r)} คือ ${f(v)}`) })),
        ...rest.map((x) => ({ value: (100 * v) / (total - s.v(x, c)), why: `บวกยอดรวมของช่อง${s.y(c)} ตก ${s.read(x, c)} ตัวหารจึงเล็กไป` })),
        { value: 100 - ex(v), why: `เป็นส่วนของแถวอื่นรวมกัน ${f(total - v)} จาก ${f(total)} ไม่ใช่ส่วนของ${s.line(r)}` },
        { value: (100 * v) / sum(cs.map((x) => s.total(x))), why: but(`หารด้วยผลรวมของทั้งตาราง ${f(sum(cs.map((x) => s.total(x))))}`, `โจทย์ถาม${s.y(c)} ปีเดียว ผลรวมคือ ${f(total)}`) },
      ],
      steps: [...steps, `${f(th(v))} ÷ ${f(shortTotal)} × 100 ได้ ${near((100 * th(v)) / shortTotal)} จาก 100 ส่วน`], trap: `ตัวหารคือผลรวมทุกแถวของช่อง${s.y(c)} และต้องปัดเป็นหลักเดียวกันทั้งตัวตั้งและตัวหาร`,
    };
  }));
  /** "1 ใน 4": how many times the row goes into the whole. */
  const oneIn: Kind = rs.flatMap((r) => cs.map((c) => (): Ask | null => {
    const { v, total, rest, steps } = parts(r, c), shortTotal = sum(s.col(c).map(th)), n = Math.round(total / v);
    if (n < 3 || Math.abs(total / v - n) > 0.2) return null;
    return {
      pattern: 'table.big-share', show: (x) => `1 ใน ${f(x)}`, step: 1, low: 0.9, rel: 0.1, stem: () => `${s.y(c)} ${s.of(r)} คิดเป็นประมาณเท่าใดของ${all}`,
      calc: (q) => sum(s.col(c).map(q)) / q(v), again: 1 + sum(rest.map((x) => s.v(x, c))) / v, also: [shortTotal / th(v)],
      slips: [...rng.shuffle([
        { value: total / v - 1, why: `เทียบกับแถวอื่นรวมกัน ${f(total - v)} ได้ราว ${f(n - 1)} เท่า แต่ยอดรวม ${f(total)} ต้องนับ${s.line(r)}ด้วย` },
        ...rest.map((x) => ({ value: total / s.v(x, c), why: but(`คิดจาก ${s.read(x, c)}`, `โจทย์ถาม${s.line(r)} คือ ${f(v)}`) })),
        ...rest.map((x) => ({ value: (total - s.v(x, c)) / v, why: `บวกยอดรวมของช่อง${s.y(c)} ตก ${s.read(x, c)}` })),
        { value: sum(s.row(r)) / v, why: but(`เทียบกับผลรวมทุกปีของ${s.line(r)} คือ ${f(sum(s.row(r)))}`, `โจทย์ถามเทียบกับทุกแถวของช่อง${s.y(c)} คือ ${f(total)}`) },
        { value: sum(cs.map((x) => s.total(x))) / v, why: but(`เทียบกับผลรวมของทั้งตาราง ${f(sum(cs.map((x) => s.total(x))))}`, `โจทย์ถาม${s.y(c)} ปีเดียว คือ ${f(total)}`) },
        { value: s.rows.length, why: `ตารางมี ${f(s.rows.length)} แถว แต่แต่ละแถวไม่เท่ากัน ต้องเทียบ ${f(v)} กับ ${f(total)}` },
      ]),
        { value: total / v + 1, why: `นับ ${f(v)} ซ้ำในยอดรวมอีกครั้ง ยอดรวม ${f(total)} มี${s.line(r)}อยู่แล้ว` },
        { value: total / v + 2, why: `ถ้าเป็น 1 ใน ${f(n + 2)} ${s.line(r)}ต้องมีราว ${f(thousand(total / (n + 2)))} แต่ตารางมี ${f(v)}` },
      ],
      steps: [...steps, `${f(shortTotal)} ÷ ${f(th(v))} ได้ ${near(shortTotal / th(v))} แปลว่ายอดรวมเป็นราว ${f(n)} เท่าของแถวนี้`], trap: `อยากรู้ว่าเป็น 1 ในเท่าใด ให้เอายอดรวมตั้ง แล้วหารด้วย${s.line(r)}`,
    };
  }));
  return [cents, oneIn, oneIn];
}

/** The largest relative error when a ratio is laid over the numbers as well as it can be. */
export function misfit(values: readonly number[], ratio: readonly number[]): number {
  const each = values.map((v, i) => v / get(ratio, i)), low = Math.min(...each), high = Math.max(...each);
  return (high - low) / (high + low);
}
const words = (ratio: readonly number[]): string => ratio.map(f).join(' : ');
/** Whether two ratios have their parts in the same order of size. */
export const ordered = (a: readonly number[], b: readonly number[]): boolean => pairs(a.length).every(([i, j]) => Math.sign(get(a, i) - get(a, j)) === Math.sign(get(b, i) - get(b, j)));
const lowest = (ratio: readonly number[]): number[] => { const d = ratio.reduce(gcd); return ratio.map((x) => x / d); };
const SMALL = [1, 2, 3, 4, 5, 6, 7].flatMap((a) => [1, 2, 3, 4, 5, 6, 7].flatMap((b) => [[a, b], ...[1, 2, 3, 4, 5, 6, 7].map((c) => [a, b, c])])).filter((r) => r.reduce(gcd) === 1 && new Set(r).size > 1);

/** Scales whole rows so that one column stands near a small ratio. Trends stay as they were. */
function ratioSheet(rng: Rng): { s: Sheet; rows: number[]; c: number; key: number[] } | null {
  const base = makeSheet(rng, { place: rng.pick([1, 2]), rows: 4, cols: 3 }), c = rng.int(0, 2), terms = rng.chance(0.7) ? 3 : 2, rows = rng.shuffle(base.rs).slice(0, terms);
  // The ratio keeps the order of size that the setting has: the eye clinic never outgrows general medicine.
  const usual = rows.map((r) => get(base.scene.rows.filter(([name]) => name === base.name(r)), 0)[1]), fair = SMALL.filter((r) => r.length === terms && Math.max(...r) / Math.min(...r) <= 5 && pairs(terms).every(([a, b]) => { const k = (get(r, a) * get(usual, b)) / (get(r, b) * get(usual, a)), w = get(usual, a) / get(usual, b); return k > 0.6 && k < 1.67 && (w > 1.2 ? get(r, a) > get(r, b) : w < 1 / 1.2 ? get(r, a) < get(r, b) : true); }));
  if (fair.length === 0) return null;
  const key = rng.pick(fair);
  const unit = sum(rows.map((r) => base.v(r, c))) / sum(key);
  const data = base.data.map((row, r) => { const i = rows.indexOf(r); if (i < 0) return row; const k = (unit * get(key, i) * (0.985 + rng.next() * 0.03)) / base.v(r, c); return row.map((v) => Math.round(v * k)); });
  const s = new Sheet(base.scene, base.place, base.rows, base.years, data), top = base.rows.indexOf(base.place.must ?? '');
  return top >= 0 && s.cs.some((y) => s.v(top, y) < Math.max(...s.col(y))) ? null : { s, rows, c, key };
}

function ratio(rng: Rng, { s, rows, c, key }: NonNullable<ReturnType<typeof ratioSheet>>): Draft | null {
  const values = rows.map((r) => s.v(r, c)), off = Math.max(...[(v: number): number => v, keep3, drop3].map((q) => misfit(values.map(q), key)));
  const fits = (r: readonly number[]): boolean => misfit(values, r) < Math.max(0.09, 3.2 * off);
  // The key is the only small ratio that comes near the numbers.
  if (off > 0.03 || SMALL.some((r) => r.length === key.length && words(r) !== words(key) && misfit(values, r) <= misfit(values, key))) return null;
  const names = rows.map((r) => s.line(r)), asked = `${s.of(get(rows, 0))}${rows.slice(1).map((r) => `ต่อ${s.short(r)}`).join('')}`;
  /** What a ratio would need of the row it misses most. */
  const misses = (r: readonly number[]): string => {
    const k = get(values, 0) / get(r, 0), gaps = values.map((v, i) => Math.abs(v / (k * get(r, i)) - 1)), i = gaps.indexOf(Math.max(...gaps));
    return `ถ้า${get(names, 0)} ${f(get(values, 0))} เป็น ${f(get(r, 0))} ส่วน ${get(names, i)}ต้องมีราว ${f(Math.round((k * get(r, i)) / threeDigits(k)) * threeDigits(k))} แต่ตารางมี ${f(get(values, i))}`;
  };
  const tries: { r: number[]; why: string }[] = [
    { r: key.toReversed(), why: `เรียงกลับกัน โจทย์ให้เริ่มที่${get(names, 0)} คือ ${f(get(values, 0))}` },
    ...pairs(key.length).map(([a, b]) => ({ r: key.map((x, i) => (i === a ? get(key, b) : i === b ? get(key, a) : x)), why: `สลับที่${get(names, a)} (${f(get(values, a))}) กับ${get(names, b)} (${f(get(values, b))})` })),
    ...rng.shuffle(key.flatMap((x, i) => [x + 1, x - 1].filter((z) => z > 0).map((z) => { const r = key.map((o, j) => (j === i ? z : o)); return { r: lowest(r), why: `ปัดส่วนของ${get(names, i)}${z > x ? 'มาก' : 'น้อย'}ไป ${misses(lowest(r))}` }; }))),
    ...s.cs.filter((x) => x !== c).flatMap((x) => { const own = rows.map((r) => s.v(r, x)), best = SMALL.filter((r) => r.length === key.length).toSorted((p, q) => misfit(own, p) - misfit(own, q))[0]; return best === undefined ? [] : [{ r: best, why: `คิดจากช่อง${s.y(x)} คือ ${own.map(f).join(' กับ ')} แต่โจทย์ถาม${s.y(c)}` }]; }),
  ];
  // Ratios in the right order of size that still miss the numbers, for a reader who only looks at which row is larger.
  tries.push(...rng.shuffle(SMALL.filter((r) => r.length === key.length && ordered(r, key) && r.every((x, i) => Math.abs(x - get(key, i)) <= 2))).map((r) => ({ r, why: `${words(r)} เรียงมากน้อยถูก แต่ขนาดของส่วนไม่พอดี ${misses(r)}` })));
  const seen = new Set([words(key)]), pool = tries.filter(({ r }) => { const w = words(r); if (seen.has(w) || new Set(r).size === 1 || fits(r)) return false; seen.add(w); return true; });
  const place = (r: readonly number[]): number => get(r, 0) / sum(r), mine = place(key), below = pool.filter((x) => place(x.r) < mine), above = pool.filter((x) => place(x.r) > mine), level = pool.filter((x) => place(x.r) === mine);
  const fair = (list: readonly { r: number[] }[]): boolean => list.filter((x) => ordered(x.r, key)).length >= 2;
  /** Every way to take `n` of a list, the most tempting first. */
  const take = <T,>(list: readonly T[], n: number): T[][] => (n === 0 ? [[]] : list.flatMap((x, i) => take(list.slice(i + 1), n - 1).map((rest) => [x, ...rest])));
  const options = [0, 1, 2, 3].flatMap((n) => { const found = take(below.slice(0, 8), n).flatMap((a) => take(above.slice(0, 8), 3 - n).map((b) => [...a, ...b])).find(fair); return found === undefined ? [] : [found]; });
  if (options.length === 0) return null;
  const chosen = rng.pick(options), spare = level.find((x) => ordered(x.r, key)), wrong = spare !== undefined && rng.chance(0.5) ? [spare, ...chosen.filter((x) => ordered(x.r, key)).slice(0, 1), ...chosen.filter((x) => !ordered(x.r, key)).slice(0, 1), ...chosen.filter((x) => ordered(x.r, key)).slice(1)].slice(0, 3) : chosen;
  const least = Math.min(...values), k = get(key, values.indexOf(least)), line = (m: number): string => values.map((v) => f(Math.round((m * v * 100) / least) / 100)).join(' : ');
  return {
    pattern: 'table.ratio', stem: tidy(`${s.y(c)} อัตราส่วนของ${asked} ใกล้เคียงข้อใดมากที่สุด`), correct: words(key), wrong: wrong.map((w) => words(w.r)), why: wrong.map((w) => tidy(w.why)),
    steps: [`อ่านช่อง${s.y(c)}: ${rows.map((r, i) => `${get(names, i)} ${f(get(values, i))}`).join(' ')}`, `หารทุกตัวด้วยตัวที่น้อยที่สุด ${f(least)} ได้ราว ${line(1)}`, ...(k > 1 ? [`คูณ ${f(k)} ทุกตัวให้ใกล้จำนวนเต็ม ได้ราว ${line(k)}`] : []), `ใกล้ ${words(key)} มากที่สุด`].map(tidy),
    trap: tidy(`เรียงตามลำดับที่โจทย์ถาม ${get(names, 0)}ต้องมาก่อน ไม่ใช่เรียงตามแถวในตาราง`),
  };
}

function times(rng: Rng, s: Sheet): Kind[] {
  const { rs, cs, last } = s, all = s.scene.all;
  const ask = (a: Omit<Ask, 'pattern' | 'show' | 'step' | 'rel' | 'low'>): Ask | null => ((a.again > 0.74 && a.again < 1.35) || a.again > 8 || a.again < 0.2 ? null : { pattern: 'table.times', show: (v) => `${v.toFixed(1)} เท่า`, step: 0.1, rel: 0.1, low: a.again < 1 ? 0.18 : 0.25, wide: 9, ...a });
  // In a new order every time, so that the key is not always the one with a neighbour on each side.
  const common = (a: number, b: number, rest: Slip[]): Slip[] => [
    ...rng.shuffle([a > b ? { value: a / b - 1, why: `${f(a)} − ${f(b)} = ${f(a - b)} แล้วหารด้วย ${f(b)} บอกว่ามากกว่ากันกี่เท่า แต่โจทย์ถามว่าเป็นกี่เท่า` } : { value: 1 - a / b, why: `${f(b)} − ${f(a)} = ${f(b - a)} แล้วหารด้วย ${f(b)} บอกว่าขาดไปเท่าไร แต่โจทย์ถามว่าเป็นกี่เท่า` }, { value: b / a, why: `หารกลับด้าน ${f(b)} ÷ ${f(a)} ต้องเอา ${f(a)} ตั้ง` }, ...rest]),
    { value: a / b + 1, why: `บวกเพิ่มอีกหนึ่งเท่า แต่ ${f(a)} ÷ ${f(b)} ก็ได้คำตอบแล้ว` },
  ];
  const rows: Kind = cs.flatMap((c) => rs.flatMap((x) => rs.filter((y) => y !== x).map((y) => () => {
    const a = s.v(x, c), b = s.v(y, c);
    return ask({
      stem: (ab) => `${s.y(c)} ${s.of(x)} เป็น${ab}กี่เท่าของ${s.short(y)}`, calc: (q) => q(a) / q(b), again: 1 + (a - b) / b,
      slips: common(a, b, [
        ...rs.filter((z) => z !== x && z !== y).flatMap((z) => [{ value: a / s.v(z, c), why: but(`หารด้วย ${s.read(z, c)}`, `โจทย์ให้เทียบกับ${s.line(y)} คือ ${f(b)}`) }, { value: s.v(z, c) / b, why: but(`เอา ${s.read(z, c)} ตั้ง`, `โจทย์ถาม${s.line(x)} คือ ${f(a)}`) }]),
        { value: s.total(c) / b, why: `เอายอดรวมทุกแถว ${f(s.total(c))} ตั้ง แต่โจทย์ถาม${s.line(x)} คือ ${f(a)}` }, ...cs.filter((z) => z !== c).map((z) => ({ value: s.v(x, z) / s.v(y, z), why: but(`ใช้ช่อง${s.y(z)} คือ ${f(s.v(x, z))} กับ ${f(s.v(y, z))}`, `โจทย์ถาม${s.y(c)}`) })),
      ]),
      steps: [`อ่าน ${s.read(x, c)}`, `อ่าน ${s.read(y, c)}`, `${f(a)} ÷ ${f(b)} ได้ ${near(a / b, 2)} เท่า`], trap: `คำที่อยู่หลังคำว่า "ของ" คือตัวหาร ข้อนี้คือ${s.line(y)}`,
    });
  })));
  const whole: Kind = cs.flatMap((c) => rs.map((r) => () => {
    const a = s.total(c), b = s.v(r, c), others = rs.filter((x) => x !== r);
    return ask({
      stem: (ab) => `${s.y(c)} ${all} เป็น${ab}กี่เท่าของ${s.of(r)}`, calc: (q) => sum(s.col(c).map(q)) / q(b), again: 1 + sum(others.map((x) => s.v(x, c))) / b,
      slips: common(a, b, [...others.map((x) => ({ value: a / s.v(x, c), why: but(`หารด้วย ${s.read(x, c)}`, `โจทย์ให้เทียบกับ${s.line(r)} คือ ${f(b)}`) })), ...others.map((x) => ({ value: (a - s.v(x, c)) / b, why: `บวกยอดรวมตก ${s.read(x, c)}` })), { value: sum(s.row(r)) / b, why: `เอาผลรวมทุกปีของ${s.line(r)} ${f(sum(s.row(r)))} ตั้ง แต่โจทย์ถาม${s.y(c)} ปีเดียว` }]),
      steps: [`รวมช่อง${s.y(c)}: ${plus(s.col(c))} = ${f(a)}`, `อ่าน ${s.read(r, c)}`, `${f(a)} ÷ ${f(b)} ได้ ${near(a / b, 2)} เท่า`], trap: `รวมให้ครบทุกแถวของช่อง${s.y(c)} รวม${s.line(r)}เองด้วย`,
    });
  }));
  const spans: Kind = rs.flatMap((x) => rs.filter((y) => y !== x).map((y) => () => {
    const a = sum(s.row(x)), b = sum(s.row(y));
    return ask({
      stem: (ab) => `รวมทุกปีตั้งแต่${s.y(0)} ถึง${s.y(last)} ${s.of(x)} เป็น${ab}กี่เท่าของ${s.short(y)}`, calc: (q) => sum(s.row(x).map(q)) / sum(s.row(y).map(q)), again: 1 + (a - b) / b,
      slips: common(a, b, [...rs.filter((z) => z !== x && z !== y).flatMap((z) => [{ value: a / sum(s.row(z)), why: but(`หารด้วยผลรวมของ${s.line(z)} คือ ${f(sum(s.row(z)))}`, `โจทย์ให้เทียบกับ${s.line(y)} คือ ${f(b)}`) }, { value: sum(s.row(z)) / b, why: but(`เอาผลรวมของ${s.line(z)} คือ ${f(sum(s.row(z)))} ตั้ง`, `โจทย์ถาม${s.line(x)} คือ ${f(a)}`) }]), ...cs.map((c) => ({ value: (a - s.v(x, c)) / b, why: `รวม${s.line(x)}ตก ${f(s.v(x, c))} ของช่อง${s.y(c)}` })), ...cs.map((c) => ({ value: a / (b - s.v(y, c)), why: `รวม${s.line(y)}ตก ${f(s.v(y, c))} ของช่อง${s.y(c)}` }))]),
      steps: [`รวม${s.line(x)}: ${plus(s.row(x))} = ${f(a)}`, `รวม${s.line(y)}: ${plus(s.row(y))} = ${f(b)}`, `${f(a)} ÷ ${f(b)} ได้ ${near(a / b, 2)} เท่า`], trap: 'รวมแต่ละแถวให้ครบทุกปีก่อน แล้วค่อยหาร',
    });
  }));
  return [rows, whole, spans];
}

const big = (rng: Rng): Sheet => makeSheet(rng, { place: 2, rows: rng.int(4, 5), cols: 3 });
const make = (id: string, patterns: string[], levels: Level[], draw: (rng: Rng) => Draft[] | null): Template => ({ id, skill: 'table', levels, patterns, draw });
export const tableMoreTemplates: Template[] = [
  make('table-monthly', ['table.per-month'], [3], (rng) => {
    const s = makeSheet(rng, { place: rng.pick([1, 1, 2]), rows: 4, cols: rng.int(3, 4) }), kinds = rng.shuffle(perMonth(s));
    return onTable(s, [firstOf(rng, kinds.slice(0, 2)), firstOf(rng, kinds.slice(2))], rng);
  }),
  make('table-big', ['table.big-difference', 'table.big-share'], [3], (rng) => { const s = big(rng); return onTable(s, [firstOf(rng, bigDifference(s)), firstOf(rng, bigShare(rng, s))], rng); }),
  make('table-ratio', ['table.ratio', 'table.times'], [3], (rng) => { const set = ratioSheet(rng); return set === null ? null : onTable(set.s, [ratio(rng, set), firstOf(rng, times(rng, set.s))], rng); }),
];
