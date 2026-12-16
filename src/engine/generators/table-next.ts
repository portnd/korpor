import type { Draft, Level, Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { get, spaced, type Slip } from './problem.ts';
import { nearest } from './table-more.ts';
import { INSIDE, Nest, nestShare, nestSheet } from './table-nest.ts';
import { amount, drop3, f, firstOf, keep3, makeSheet, near, pairs, percentAt, plus, sum, threeDigits, tidy, TITLE, type Ask, type Kind, type Sheet, type SheetSize } from './table-kit.ts';

/** Easy levels print answers to the last digit; from level 3 on they are rounded to three digits, as on the exam. */
const fine = (level: Level, v: number): number => (level <= 2 ? 1 : threeDigits(v));
/** A list in pieces of at most `size`. */
export const chunk = <T,>(list: readonly T[], size: number): T[][] => (list.length === 0 ? [] : [list.slice(0, size), ...chunk(list.slice(size), size)]);
/** What a wrong choice did, and what the question wanted instead. */
const but = (did: string, wanted: string): string => `${did} แต่${wanted}`;

/** The mistake a table of groups invites: a main row added to the rows that make it up. */
const doubled = (s: Sheet, r: number, v: number): Slip[] => (s instanceof Nest && s.mains.includes(r) ? [{ value: 2 * v, why: `${s.twice} ยอดของ${s.line(r)}จึงเป็นสองเท่าของ ${f(Math.round(v))}` }] : []);
/** Whether neither of two rows lies inside the other. */
const apart = (s: Sheet, a: number, b: number): boolean => !(s instanceof Nest) || !s.within(a, b);

function average(s: Sheet, level: Level): Kind[] {
  const { last, rs, cs } = s, years = last + 1, unit = s.scene.unit, first = s.y(0), end = s.y(last);
  const base = (r: number): number => sum(s.row(r)) / years;
  const ask = (a: Omit<Ask, 'pattern' | 'show' | 'step'>): Ask => ({ pattern: 'table.average', show: (v) => s.units(v), step: fine(level, a.again), ...a });
  const byRow: Kind = rs.map((r) => () => {
    const all = sum(s.row(r)), wants = `โจทย์ถามค่าเฉลี่ยของ${s.line(r)}ครบ ${f(years)} ปี`;
    return ask({
      stem: (ab) => `${s.of(r)} ตั้งแต่${first} ถึง${end} เฉลี่ยปีละ${ab}กี่${unit}`,
      calc: (q) => sum(s.row(r).map(q)) / years, again: s.v(r, 0) + sum(s.row(r).map((v) => v - s.v(r, 0))) / years,
      slips: [
        { value: all / (years + 1), why: `รวม${s.line(r)}ได้ ${f(all)} แล้วหารด้วย ${f(years + 1)} แต่ตารางมี ${f(years)} ปี คือ${first} ถึง${end}` },
        { value: all / (years - 1), why: `รวม${s.line(r)}ได้ ${f(all)} แล้วหารด้วย ${f(years - 1)} แต่ตารางมี ${f(years)} ปี ต้องนับทั้งปีแรกและปีสุดท้าย` },
        { value: (s.v(r, 0) + s.v(r, last)) / 2, why: but(`เฉลี่ยแค่ปีแรกกับปีสุดท้าย คือ ${f(s.v(r, 0))} กับ ${f(s.v(r, last))}`, `ต้องรวม ${f(years)} ปีใน${s.line(r)}`) },
        ...cs.map((c) => ({ value: (all - s.v(r, c)) / years, why: `บวกตก ${s.read(r, c)} แล้วยังหารด้วย ${f(years)}` })),
        { value: s.v(r, last), why: but(`ตอบ ${s.read(r, last)} ซึ่งเป็นค่าของปีเดียว`, wants) },
        ...rs.filter((x) => x !== r).map((x) => ({ value: base(x), why: but(`เฉลี่ยตัวเลขใน${s.line(x)} คือ ${plus(s.row(x))} แล้วหาร ${f(years)}`, `โจทย์ถาม${s.line(r)}`) })),
        ...doubled(s, r, all / years),
        ...(s instanceof Nest ? [] : [{ value: s.total(last) / s.rows.length, why: but(`เฉลี่ยตามแนวตั้งของช่อง${end} ได้ค่าเฉลี่ยของทุกแถวในปีเดียว`, wants) }]),
        { value: all, why: `${f(all)} เป็นผลรวมของ${s.line(r)} ยังไม่ได้หารด้วย ${f(years)} ปี` },
      ],
      steps: [`มองตาม${s.line(r)} จากช่อง${first} ถึงช่อง${end} ได้ ${f(years)} จำนวน`, `รวมกัน: ${plus(s.row(r))} = ${f(all)}`, `หารด้วยจำนวนปี: ${f(all)} ÷ ${f(years)} ได้ ${amount(base(r))} ${unit}`],
      trap: `นับจำนวนปีจากหัวตารางให้ครบ ตั้งแต่${first} ถึง${end} มี ${f(years)} ปี`,
    });
  });
  const byColumn: Kind = cs.map((c) => () => {
    const all = s.total(c), size = s.rows.length, v = all / size;
    return ask({
      stem: (ab) => `${s.y(c)} ${s.scene.mean}${ab}กี่${unit}`,
      calc: (q) => sum(s.col(c).map(q)) / size, again: sum(s.col(c).map((x) => x / size)),
      slips: [
        { value: all / (size + 1), why: `รวมช่อง${s.y(c)} ได้ ${f(all)} แล้วหารด้วย ${f(size + 1)} แต่ตารางมี ${f(size)} แถว` },
        { value: all / (size - 1), why: `รวมช่อง${s.y(c)} ได้ ${f(all)} แล้วหารด้วย ${f(size - 1)} แต่ตารางมี ${f(size)} แถว` },
        ...cs.filter((x) => x !== c).map((x) => ({ value: s.total(x) / size, why: but(`เฉลี่ยช่อง${s.y(x)} คือ ${f(s.total(x))} ÷ ${f(size)}`, `โจทย์ถาม${s.y(c)}`) })),
        ...rs.map((r) => ({ value: (all - s.v(r, c)) / size, why: `บวกตก ${s.read(r, c)} แล้วยังหารด้วย ${f(size)}` })),
        ...rs.map((r) => ({ value: base(r), why: but(`เฉลี่ยตามแนวนอนของ${s.line(r)} ทุกปี`, `โจทย์ถามทุกแถวในช่อง${s.y(c)}`) })),
        { value: (Math.max(...s.col(c)) + Math.min(...s.col(c))) / 2, why: but(`เฉลี่ยแค่ตัวมากสุด ${f(Math.max(...s.col(c)))} กับตัวน้อยสุด ${f(Math.min(...s.col(c)))} ของช่อง${s.y(c)}`, `ต้องรวมทั้ง ${f(size)} แถว`) },
        { value: all, why: `${f(all)} เป็นผลรวมของช่อง${s.y(c)} ยังไม่ได้หารด้วย ${f(size)} แถว` },
      ],
      steps: [`มองลงมาตามช่อง${s.y(c)} ได้ ${f(size)} แถว`, `รวมกัน: ${plus(s.col(c))} = ${f(all)}`, `หารด้วยจำนวนแถว: ${f(all)} ÷ ${f(size)} ได้ ${amount(v)} ${unit}`],
      trap: `โจทย์ถามปีเดียว ให้รวมลงมาตามช่อง${s.y(c)} ไม่ใช่รวมไปตามแถว`,
    });
  });
  const gap: Kind = rs.flatMap((a) => rs.filter((b) => base(a) > base(b) && apart(s, a, b)).map((b) => () => {
    const x = sum(s.row(a)), y = sum(s.row(b));
    return ask({
      stem: (ab) => `ตั้งแต่${first} ถึง${end} ${s.of(a)} เฉลี่ยต่อปีมากกว่า${s.short(b)}${ab}กี่${unit}`,
      calc: (q) => (sum(s.row(a).map(q)) - sum(s.row(b).map(q))) / years, again: sum(cs.map((c) => (s.v(a, c) - s.v(b, c)) / years)),
      slips: [
        { value: s.v(a, last) - s.v(b, last), why: but(`ลบกันแค่ช่อง${end}: ${f(s.v(a, last))} − ${f(s.v(b, last))}`, `โจทย์ถามค่าเฉลี่ยของทั้ง ${f(years)} ปี`) },
        { value: s.v(a, 0) - s.v(b, 0), why: but(`ลบกันแค่ช่อง${first}: ${f(s.v(a, 0))} − ${f(s.v(b, 0))}`, `โจทย์ถามค่าเฉลี่ยของทั้ง ${f(years)} ปี`) },
        { value: x - y, why: `${f(x)} − ${f(y)} เป็นผลต่างของยอดรวม ${f(years)} ปี ยังไม่ได้หารด้วย ${f(years)}` },
        { value: (x - y) / (years - 1), why: `หารผลต่าง ${f(x - y)} ด้วย ${f(years - 1)} แต่ตารางมี ${f(years)} ปี` },
        { value: (x - y) / (years + 1), why: `หารผลต่าง ${f(x - y)} ด้วย ${f(years + 1)} แต่ตารางมี ${f(years)} ปี` },
        { value: x / years, why: `${f(x)} ÷ ${f(years)} เป็นค่าเฉลี่ยของ${s.line(a)} ยังไม่ได้ลบค่าเฉลี่ยของ${s.line(b)}` },
        { value: y / years, why: `${f(y)} ÷ ${f(years)} เป็นค่าเฉลี่ยของ${s.line(b)} ไม่ใช่ส่วนที่ต่างกัน` },
        ...rs.filter((z) => z !== a && z !== b && base(z) < base(a)).map((z) => ({ value: base(a) - base(z), why: but(`เทียบกับ${s.line(z)} ที่รวมได้ ${f(sum(s.row(z)))}`, `โจทย์ให้เทียบกับ${s.line(b)} ที่รวมได้ ${f(y)}`) })),
      ],
      steps: [`รวม${s.line(a)}: ${plus(s.row(a))} = ${f(x)}`, `รวม${s.line(b)}: ${plus(s.row(b))} = ${f(y)}`, `ต่างกัน ${f(x)} − ${f(y)} = ${f(x - y)}`, `หารด้วย ${f(years)} ปี ได้ ${amount((x - y) / years)} ${unit}`],
      trap: 'ลบยอดรวมก่อนแล้วหารครั้งเดียว เร็วกว่าหาค่าเฉลี่ยทีละแถว แต่อย่าลืมหาร',
    });
  }));
  const whole: Kind = !(s instanceof Nest) ? [] : [() => {
    const each = cs.map((c) => s.total(c)), all = sum(each), wants = `โจทย์ถามค่าเฉลี่ยของยอดรวม ${f(years)} ปี`;
    return ask({
      stem: (ab) => `${s.scene.all} ตั้งแต่${first} ถึง${end} เฉลี่ยปีละ${ab}กี่${unit}`,
      calc: (q) => sum(cs.flatMap((c) => s.parts(c).map(q))) / years, again: sum(rs.filter((r) => !s.mains.includes(r)).map(base)),
      slips: [
        { value: (2 * all) / years, why: `${s.twice} ยอดรวม ${f(all)} กลายเป็น ${f(2 * all)}` },
        ...s.mains.map((r) => ({ value: base(r), why: but(`เฉลี่ยแค่${s.line(r)} ที่รวมได้ ${f(sum(s.row(r)))}`, wants) })),
        { value: all / (years + 1), why: `รวมได้ ${f(all)} แล้วหารด้วย ${f(years + 1)} แต่ตารางมี ${f(years)} ปี` },
        { value: all / (years - 1), why: `รวมได้ ${f(all)} แล้วหารด้วย ${f(years - 1)} แต่ตารางมี ${f(years)} ปี ต้องนับทั้งปีแรกและปีสุดท้าย` },
        ...cs.map((c) => ({ value: (all - s.total(c)) / years, why: `บวกตก${s.y(c)} ที่รวมได้ ${f(s.total(c))} แล้วยังหารด้วย ${f(years)}` })),
        { value: all, why: `${f(all)} เป็นผลรวมของทั้ง ${f(years)} ปี ยังไม่ได้หารด้วย ${f(years)}` },
      ],
      steps: [...(s.footed ? [`แถว${s.foot} บอกยอดของแต่ละปีแล้ว: ${each.map(f).join(' กับ ')}`] : [`บวกเฉพาะแถวหลักของแต่ละปี แถวย่อยนับอยู่ข้างในแล้ว`, cs.map((c) => `${s.y(c)}: ${plus(s.parts(c))} = ${f(s.total(c))}`).join('\n')]), `รวม ${f(years)} ปี: ${plus(each)} = ${f(all)}`, `หารด้วยจำนวนปี: ${f(all)} ÷ ${f(years)} ได้ ${amount(all / years)} ${unit}`],
      trap: 'แถวหลักรวมแถวย่อยไว้แล้ว ถ้าบวกทุกแถวที่เห็นจะนับซ้ำ',
    });
  }];
  return s instanceof Nest ? [byRow, whole, ...(level === 1 ? [] : [gap])] : level === 1 ? [byRow, byColumn] : [byRow, byColumn, gap];
}

interface Pairs { head: string; pairs: readonly { name: string; from: number; to: number }[]; up: 1 | -1; unit: string; words: readonly [string, string] }
/**
 * A difference of totals the way the lessons do it: pair by pair, then the differences together. When the question says
 * "ประมาณ", six digits are cut to thousands first, and shorter numbers are taken away in full and only the differences cut to hundreds.
 */
export function inPairs({ head, pairs, up, unit, words }: Pairs, choices: readonly number[], about: boolean): string[] {
  const exact = up * sum(pairs.map((p) => p.to - p.from)), long = pairs.some((p) => Math.max(p.from, p.to) >= 100_000), place = long ? 1000 : 100, cut = (v: number): number => Math.round(v / place);
  const rough = pairs.map((p) => (long ? cut(p.to) - cut(p.from) : cut(Math.abs(p.to - p.from)) * Math.sign(p.to - p.from))), got = up * sum(rough) * place, near = nearest(got, choices, 3 * place);
  // Where rounding could lead to another choice, everything is worked out in full.
  const ok = about && near.sure && near.first === nearest(exact, choices).first, name = long ? 'พัน' : 'ร้อย', steps = ok ? rough : pairs.map((p) => p.to - p.from);
  const said = (d: number): string => (d === 0 ? 'เท่ากัน' : `${d > 0 ? words[0] : words[1]} ${f(Math.abs(d))}`);
  const lines = pairs.map((p, i) => `${p.name} ${f(p.from)} ไป ${f(p.to)} ${ok && long ? `ปัดเหลือ ${f(cut(p.from))} ไป ${f(cut(p.to))} ${said(get(rough, i))}${get(rough, i) === 0 ? '' : ' พัน'}` : said(p.to - p.from)}`);
  const more = steps.filter((d) => d * up > 0).map(Math.abs), less = steps.filter((d) => d * up < 0).map(Math.abs), [add, take] = up > 0 ? words : [words[1], words[0]];
  const total = `รวมส่วนที่${add}: ${more.length > 1 ? `${plus(more)} = ` : ''}${f(sum(more))}${less.length > 0 ? ` หักส่วนที่${take}: ${f(sum(more))} − ${less.map(f).join(' − ')} = ${f(sum(more) - sum(less))}` : ''}`;
  const why = about && !near.sure ? ` เพราะปัดเป็นหลัก${name}แล้วมี ${f(Math.min(near.first, near.second))} กับ ${f(Math.max(near.first, near.second))} อยู่ในระยะ 3 ${name}ทั้งคู่` : '';
  return [`${ok && long ? 'ปัดเป็นหลักพัน แล้วลบ' : 'ลบเต็ม'}${head}${why}`, ...chunk(lines, lines.length > 3 ? Math.ceil(lines.length / 2) : 3).map((some) => some.join('\n')),
    ok ? `${long ? '' : 'ปัดส่วนต่างเป็นหลักร้อย แล้ว'}${total} ${name} คือ ${f(got)} ${unit}` : `${total} ${unit}`];
}

function difference(s: Sheet, level: Level): Kind[] {
  const { last, rs, cs } = s, unit = s.scene.unit;
  const ask = (a: Omit<Ask, 'pattern' | 'show' | 'step'>): Ask => ({ pattern: 'table.total-difference', show: (v) => s.units(v), step: fine(level, a.again), ...a });
  /** The change of a group of rows between two columns. */
  const change = (rows: readonly number[], a: number, b: number): Ask => {
    const of = (c: number): number => sum(rows.map((r) => s.v(r, c))), x = of(a), y = of(b), up = y > x ? 1 : -1, whole = rows.length === s.mains.length && rows.every((r) => s.mains.includes(r)), nest = s instanceof Nest ? s : null;
    const who = whole ? s.scene.all : s.both(get(rows, 0), get(rows, 1)), said = whole ? s.every : `${s.line(get(rows, 0))}กับ${s.line(get(rows, 1))}`;
    const step = (r: number): number => s.v(r, b) - s.v(r, a), rose = rows.filter((r) => step(r) * up > 0), fell = rows.filter((r) => step(r) * up < 0);
    const others = rs.filter((r) => !rows.includes(r) && rows.every((x) => apart(s, x, r)));
    return ask({
      stem: (ab) => `${who} ${s.y(b)} ${up > 0 ? 'มาก' : 'น้อย'}กว่า${s.y(a)} ${ab}กี่${unit}`,
      calc: (q) => up * (sum(rows.map((r) => q(s.v(r, b)))) - sum(rows.map((r) => q(s.v(r, a))))), again: sum(rows.map((r) => up * step(r))),
      slips: [
        ...(nest !== null && whole ? [{ value: 2 * Math.abs(y - x), why: `${nest.twice} ส่วนต่าง ${f(Math.abs(y - x))} จึงกลายเป็นสองเท่า` }] : []),
        ...rose.map((r) => ({ value: up * step(r), why: but(`ดูแค่${s.line(r)}: ${f(Math.max(s.v(r, a), s.v(r, b)))} − ${f(Math.min(s.v(r, a), s.v(r, b)))}`, `โจทย์ถาม${said}รวมกัน`) })),
        ...(fell.length > 0 ? [{ value: sum(rows.map((r) => Math.abs(step(r)))), why: `${fell.map((r) => `${s.line(r)} ${up > 0 ? 'ลดลง' : 'เพิ่มขึ้น'} ${f(Math.abs(step(r)))}`).join(' และ ')} ต้องหักออก แต่คำตอบนี้เอาไปบวกเพิ่ม` }] : []),
        ...(rows.length > 2 ? rows.map((r) => ({ value: up * (y - x - step(r)), why: `รวมไม่ครบ ขาด${s.line(r)} ที่มี ${f(s.v(r, a))} ใน${s.y(a)} และ ${f(s.v(r, b))} ใน${s.y(b)}` })) : []),
        ...(whole ? [] : others.map((r) => ({ value: up * (y - x + step(r)), why: `รวม${s.line(r)} (${f(s.v(r, a))} กับ ${f(s.v(r, b))}) เข้าไปด้วย แต่โจทย์ถามแค่${said}` }))),
        ...cs.filter((c) => c !== a && c !== b).flatMap((c) => [{ value: up * (y - of(c)), why: but(`เทียบกับช่อง${s.y(c)} ที่รวมได้ ${f(of(c))}`, `โจทย์ให้เทียบกับ${s.y(a)} ที่รวมได้ ${f(x)}`) }, { value: up * (of(c) - x), why: but(`ใช้ช่อง${s.y(c)} ที่รวมได้ ${f(of(c))}`, `โจทย์ถาม${s.y(b)} ที่รวมได้ ${f(y)}`) }]),
        ...rows.flatMap((r) => [{ value: up * (y - s.v(r, b) - x), why: `รวมช่อง${s.y(b)} ตก ${s.read(r, b)} แต่ช่อง${s.y(a)} รวมครบ` }, { value: up * (y - x + s.v(r, a)), why: `รวมช่อง${s.y(a)} ตก ${s.read(r, a)} แต่ช่อง${s.y(b)} รวมครบ` }]),
      ],
      steps: (choices, about) => (whole && nest?.footed === true ? [`แถว${nest.foot} บอกว่า${s.y(a)} มี ${f(x)} และ${s.y(b)} มี ${f(y)}`, `${up > 0 ? 'มาก' : 'น้อย'}กว่ากัน ${f(Math.max(x, y))} − ${f(Math.min(x, y))} = ${f(Math.abs(x - y))} ${unit}`]
        : inPairs({ head: `ทีละแถว จาก${s.y(a)} ไป${s.y(b)}${whole && nest !== null ? ' ใช้เฉพาะแถวหลัก' : ''}`, pairs: rows.map((r) => ({ name: s.line(r), from: s.v(r, a), to: s.v(r, b) })), up, unit, words: ['เพิ่ม', 'ลด'] }, choices, about)),
      trap: whole ? (nest === null ? 'โจทย์ถามยอดรวม ต้องลบให้ครบทุกแถว แถวที่เปลี่ยนสวนทางให้หักออก' : 'แถวหลักรวมแถวย่อยไว้แล้ว ถ้ารวมทุกแถวที่เห็นจะนับซ้ำ') : `โจทย์ถามแค่${said} ไม่ใช่ทั้งตาราง`,
    });
  };
  const years: Kind = pairs(s.years.length).filter(([a, b]) => s.total(a) !== s.total(b)).map(([a, b]) => () => change(s.mains, a, b));
  const two: Kind = pairs(s.rows.length).filter(([a, b]) => apart(s, a, b) && !(s.mains.length === 2 && s.mains.includes(a) && s.mains.includes(b))).flatMap((rows) => [[0, last], [last - 1, last]].map(([a = 0, b = 0]) => () => change(rows, a, b)));
  const rows: Kind = rs.flatMap((a) => rs.filter((b) => sum(s.row(a)) > sum(s.row(b)) && apart(s, a, b)).map((b) => () => {
    const x = sum(s.row(a)), y = sum(s.row(b)), d = (c: number): number => s.v(a, c) - s.v(b, c);
    return ask({
      stem: (ab) => `รวมทุกปีตั้งแต่${s.y(0)} ถึง${s.y(last)} ${s.of(a)} มากกว่า${s.short(b)}${ab}กี่${unit}`,
      calc: (q) => sum(s.row(a).map(q)) - sum(s.row(b).map(q)), again: sum(cs.map(d)),
      slips: [
        { value: d(last), why: but(`ลบกันแค่ช่อง${s.y(last)}: ${f(s.v(a, last))} − ${f(s.v(b, last))}`, `โจทย์ถามทุกปีรวมกัน`) },
        ...cs.map((c) => ({ value: x - y - d(c), why: `รวมไม่ครบทุกปี ขาดช่อง${s.y(c)} ที่มี ${f(s.v(a, c))} ใน${s.line(a)} และ ${f(s.v(b, c))} ใน${s.line(b)}` })),
        ...cs.flatMap((c) => [{ value: x - y + s.v(b, c), why: `รวม${s.line(b)}ตก ${f(s.v(b, c))} ของช่อง${s.y(c)} แต่${s.line(a)}รวมครบ` }, { value: x - s.v(a, c) - y, why: `รวม${s.line(a)}ตก ${f(s.v(a, c))} ของช่อง${s.y(c)} แต่${s.line(b)}รวมครบ` }]),
        ...rs.filter((r) => r !== a && r !== b && sum(s.row(r)) < x).map((r) => ({ value: x - sum(s.row(r)), why: but(`เทียบ${s.line(a)} กับ${s.line(r)} ที่รวมได้ ${f(sum(s.row(r)))}`, `โจทย์ให้เทียบกับ${s.line(b)} ที่รวมได้ ${f(y)}`) })),
      ],
      steps: (choices, about) => inPairs({ head: `ทีละปี จาก${s.line(b)} ไป${s.line(a)}`, pairs: cs.map((c) => ({ name: s.y(c), from: s.v(b, c), to: s.v(a, c) })), up: 1, unit, words: ['มากกว่า', 'น้อยกว่า'] }, choices, about),
      trap: 'โจทย์ถามทุกปีรวมกัน ต้องลบให้ครบทุกช่องปี ไม่ใช่ปีเดียว',
    });
  }));
  return level <= 2 ? [years, rows] : [years, rows, two];
}

function share(s: Sheet, level: Level, step: number): Kind[] {
  const { last, rs, cs } = s, all = s.scene.all;
  const ask = (a: Omit<Ask, 'pattern' | 'show' | 'step' | 'low' | 'max'>): Ask => ({ pattern: 'table.share', show: percentAt(step), step, low: 2, max: 97, ...a });
  /** Some rows of one column against the whole column. */
  const part = (rows: readonly number[], c: number, who: string, said: string): Ask => {
    const total = s.total(c), v = sum(rows.map((r) => s.v(r, c))), rest = rs.filter((r) => !rows.includes(r)), one = rows.length === 1, r0 = get(rows, 0), list = rows.map((r) => s.v(r, c));
    const row = sum(rows.map((r) => sum(s.row(r)))), near1 = c > 0 ? c - 1 : c + 1;
    return ask({
      stem: (ab) => `${s.y(c)} ${who} คิดเป็น${ab}ร้อยละเท่าใดของ${all}`,
      calc: (q) => (100 * sum(list.map(q))) / sum(s.col(c).map(q)), again: 100 - (100 * sum(rest.map((r) => s.v(r, c)))) / total,
      slips: [
        { value: (100 * v) / row, why: but(`หารด้วย ${f(row)} ซึ่งเป็นผลรวมทุกปีของ${said}`, `โจทย์ถามเทียบกับผลรวมทุกแถวของช่อง${s.y(c)} คือ ${f(total)}`) },
        { value: (100 * v) / (total - v), why: `หารด้วย ${f(total - v)} ซึ่งเป็นผลรวมของแถวอื่น แต่ยอดรวม ${f(total)} ต้องนับ${said}ด้วย` },
        ...(one ? rest.map((r) => ({ value: (100 * s.v(r, c)) / total, why: but(`หยิบ ${s.read(r, c)} มาคิด`, `โจทย์ถาม${s.line(r0)} คือ ${f(v)}`) })) : rows.map((r) => ({ value: (100 * s.v(r, c)) / total, why: but(`คิดแค่ ${s.read(r, c)}`, `โจทย์ถาม${said}รวมกันได้ ${f(v)}`) }))),
        { value: 100 - (100 * v) / total, why: `เป็นส่วนของแถวอื่นรวมกัน คือ ${f(total - v)} จาก ${f(total)} ไม่ใช่ส่วนของ${said}` },
        { value: (100 * v) / Math.max(...s.col(c)), why: but(`หารด้วย ${f(Math.max(...s.col(c)))} ซึ่งเป็นแถวที่มากที่สุดของช่อง${s.y(c)}`, `ต้องหารด้วยผลรวมทุกแถว ${f(total)}`) },
        ...rest.map((r) => ({ value: (100 * v) / (total - s.v(r, c)), why: `บวกยอดรวมของช่อง${s.y(c)} ตก ${s.read(r, c)} ตัวหารจึงเล็กไป` })),
        { value: (100 * v) / (total + s.total(near1)), why: `หารด้วยผลรวมของสองปี คือ${s.y(c)} กับ${s.y(near1)} แต่โจทย์ถาม${s.y(c)} ปีเดียว` },
        { value: (100 * v) / sum(cs.map((x) => s.total(x))), why: but(`หารด้วยผลรวมของทั้งตาราง ${f(sum(cs.map((x) => s.total(x))))}`, `โจทย์ถาม${s.y(c)} ปีเดียว ผลรวมคือ ${f(total)}`) },
      ],
      steps: [`รวมทุกแถวของช่อง${s.y(c)}: ${plus(s.col(c))} = ${f(total)}`, ...(one ? [`อ่าน${s.cell(r0, c)} ได้ ${f(v)}`] : [`รวม${said} ช่อง${s.y(c)}: ${plus(list)} = ${f(v)}`]), `${f(v)} ÷ ${f(total)} × 100 ได้ ${near((100 * v) / total)} จาก 100 ส่วน`],
      trap: `ตัวหารคือผลรวมของช่อง${s.y(c)} ทั้งช่อง ไม่ใช่ผลรวมตามแถว`,
    });
  };
  const one: Kind = rs.flatMap((r) => cs.map((c) => () => part([r], c, s.of(r), s.line(r))));
  const two: Kind = pairs(s.rows.length).flatMap((rows) => cs.map((c) => () => part(rows, c, s.both(rows[0], rows[1]), `${s.line(rows[0])}กับ${s.line(rows[1])}`)));
  const within = cs.flatMap((from) => cs.filter((to) => to >= from && to - from < last).map((to) => cs.slice(from, to + 1)));
  const year: Kind = rs.flatMap((r) => within.map((own) => () => {
    const c = get(own, 0), to = get(own, own.length - 1), one = own.length === 1, total = sum(s.row(r)), list = own.map((x) => s.v(r, x)), v = sum(list), rest = cs.filter((x) => !own.includes(x)), when = one ? s.y(c) : `${s.y(c)} ถึง${s.y(to)}`, column = sum(own.map((x) => s.total(x)));
    return ask({
      stem: (ab) => `${s.of(r)} ${one ? s.y(c) : `ตั้งแต่${when} รวมกัน`} คิดเป็น${ab}ร้อยละเท่าใดของ${s.of(r)}รวมทุกปีในตาราง`,
      calc: (q) => (100 * sum(list.map(q))) / sum(s.row(r).map(q)), again: 100 - (100 * sum(rest.map((x) => s.v(r, x)))) / total,
      slips: [
        ...(one ? [] : own.map((x) => ({ value: (100 * s.v(r, x)) / total, why: but(`คิดแค่ ${s.read(r, x)}`, `โจทย์ถาม${when} รวมกันได้ ${f(v)}`) }))),
        { value: (100 * v) / column, why: but(`หารด้วย ${f(column)} ซึ่งเป็นผลรวม${s.every}ของช่อง${when}`, `โจทย์ถามเทียบกับทุกปีของ${s.line(r)} คือ ${f(total)}`) },
        { value: (100 * v) / (total - v), why: `หารด้วย ${f(total - v)} ซึ่งเป็นผลรวมของปีอื่น แต่ยอดรวมทุกปี ${f(total)} ต้องนับ${when} ด้วย` },
        ...rest.map((x) => ({ value: (100 * s.v(r, x)) / total, why: but(`หยิบ ${s.read(r, x)} มาคิด`, `โจทย์ถาม${when} คือ ${f(v)}`) })),
        ...rest.map((x) => ({ value: (100 * v) / (total - s.v(r, x)), why: `รวม${s.line(r)}ตก ${f(s.v(r, x))} ของช่อง${s.y(x)} ตัวหารจึงเล็กไป` })),
        { value: 100 - (100 * v) / total, why: `เป็นส่วนของปีอื่นรวมกัน คือ ${f(total - v)} จาก ${f(total)} ไม่ใช่ส่วนของ${when}` },
        ...rs.filter((x) => x !== r).map((x) => ({ value: (100 * v) / sum(s.row(x)), why: but(`หารด้วยผลรวมของ${s.line(x)} ${f(sum(s.row(x)))}`, `โจทย์ถาม${s.line(r)} ที่รวมได้ ${f(total)}`) })),
        { value: (100 * v) / sum(cs.map((x) => s.total(x))), why: but(`หารด้วยผลรวมของทั้งตาราง ${f(sum(cs.map((x) => s.total(x))))}`, `โจทย์ถามเฉพาะ${s.line(r)} ที่รวมได้ ${f(total)}`) },
      ],
      steps: [`รวม${s.line(r)}ทุกช่องปี: ${plus(s.row(r))} = ${f(total)}`, one ? `อ่าน${s.cell(r, c)} ได้ ${f(v)}` : `รวมเฉพาะ${when}: ${plus(list)} = ${f(v)}`, `${f(v)} ÷ ${f(total)} × 100 ได้ ${near((100 * v) / total)} จาก 100 ส่วน`],
      trap: `โจทย์เทียบกับทุกปีของ${s.line(r)} ตัวหารจึงรวมตามแถว ไม่ใช่รวมลงมาตามช่อง${s.y(c)}`,
    });
  }));
  return s instanceof Nest ? [nestShare(s, percentAt(step), step, false), nestShare(s, percentAt(step), step, true), year] : level <= 2 ? [one, one, year] : [one, two, year];
}

function percentChange(s: Sheet, level: Level, step: number): Kind[] {
  const { rs, cs } = s;
  const between = (line: (c: number) => number, parts: (c: number) => readonly number[], who: string, said: string, a: number, b: number, others: Slip[]): Ask | null => {
    const x = line(a), y = line(b), d = Math.abs(y - x), up = y > x, word = up ? 'เพิ่มขึ้น' : 'ลดลง', total = who === s.scene.all;
    if (d / x < 0.07) return null;
    const read = (c: number): string => (total ? s.sumUp(c) : `อ่าน${said} ช่อง${s.y(c)} ได้ ${f(line(c))}`);
    return {
      pattern: 'table.percent-change', show: percentAt(step), step, low: 2, max: 150,
      stem: (ab) => `${who} ${s.y(b)} ${word}จาก${s.y(a)} ${ab}ร้อยละเท่าใด`,
      calc: (q) => (100 * Math.abs(sum(parts(b).map(q)) - sum(parts(a).map(q)))) / sum(parts(a).map(q)), again: 100 * Math.abs(y / x - 1),
      slips: [
        { value: (100 * d) / y, why: `หารส่วนต่าง ${f(d)} ด้วย ${f(y)} ของ${s.y(b)} แต่ต้องหารด้วยปีที่เริ่มเทียบ คือ ${f(x)} ของ${s.y(a)}` },
        ...others,
        ...cs.filter((c) => c !== a && c !== b && (y > line(c)) === up).map((c) => ({ value: (100 * Math.abs(y - line(c))) / line(c), why: but(`เทียบกับช่อง${s.y(c)} คือ ${f(line(c))}`, `โจทย์ให้เทียบกับ${s.y(a)} คือ ${f(x)}`) })),
        ...cs.filter((c) => c !== a && c !== b && (line(c) > x) === up).map((c) => ({ value: (100 * Math.abs(line(c) - x)) / x, why: but(`ใช้ช่อง${s.y(c)} คือ ${f(line(c))}`, `โจทย์ถาม${s.y(b)} คือ ${f(y)}`) })),
        { value: (100 * Math.min(x, y)) / Math.max(x, y), why: `${f(Math.min(x, y))} ÷ ${f(Math.max(x, y))} บอกว่าปีหนึ่งเป็นกี่ส่วนของอีกปี ไม่ใช่ส่วนที่${word}` },
        { value: (100 * d) / (x + y), why: `หารส่วนต่าง ${f(d)} ด้วยผลรวมสองปี ${f(x + y)} แต่ต้องหารด้วย ${f(x)} ของ${s.y(a)} ปีเดียว` },
        ...(b - a > 1 ? [{ value: (100 * d) / x / (b - a), why: `หารต่อด้วย ${f(b - a)} ปี ได้ส่วนที่${word}ต่อปี แต่โจทย์ถามจาก${s.y(a)} ถึง${s.y(b)} ทั้งช่วง` }] : []),
        ...(total ? [] : [{ value: (100 * d) / s.total(a), why: `หารด้วยผลรวม${s.every}ของช่อง${s.y(a)} คือ ${f(s.total(a))} แต่ต้องหารด้วย${said}ช่องเดียว คือ ${f(x)}` }]),
        { value: (200 * d) / x, why: `คิดส่วนต่าง ${f(d)} ซ้ำสองครั้ง ส่วนต่างหนึ่งครั้งหารด้วย ${f(x)} ก็ได้คำตอบแล้ว` },
      ],
      steps: [read(a), read(b), `ส่วนที่${word}: ${f(Math.max(x, y))} − ${f(Math.min(x, y))} = ${f(d)}`, `หารด้วยปีที่เริ่มเทียบ: ${f(d)} ÷ ${f(x)} × 100 ได้ ${near((100 * d) / x)} จาก 100 ส่วน`],
      trap: `ตัวหารคือ${s.y(a)} ซึ่งเป็นปีที่เริ่มเทียบ ไม่ใช่${s.y(b)}`,
    };
  };
  const rowAsk = (r: number, a: number, b: number) => (): Ask | null => {
    const up = s.v(r, b) > s.v(r, a);
    const others = rs.filter((x) => x !== r && s.v(x, b) > s.v(x, a) === up).map((x) => ({ value: (100 * Math.abs(s.v(x, b) - s.v(x, a))) / s.v(x, a), why: but(`อ่าน${s.line(x)} คือ ${f(s.v(x, a))} กับ ${f(s.v(x, b))}`, `โจทย์ถาม${s.line(r)} คือ ${f(s.v(r, a))} กับ ${f(s.v(r, b))}`) }));
    return between((c) => s.v(r, c), (c) => [s.v(r, c)], s.of(r), s.line(r), a, b, others);
  };
  const next: Kind = rs.flatMap((r) => cs.slice(1).map((b) => rowAsk(r, b - 1, b))), far: Kind = rs.flatMap((r) => pairs(s.years.length).filter(([a, b]) => b - a > 1).map(([a, b]) => rowAsk(r, a, b)));
  const total: Kind = pairs(s.years.length).map(([a, b]) => () => {
    const up = s.total(b) > s.total(a);
    return between((c) => s.total(c), (c) => s.parts(c), s.scene.all, 'ผลรวม', a, b, rs.filter((r) => s.v(r, b) > s.v(r, a) === up).map((r) => ({ value: (100 * Math.abs(s.v(r, b) - s.v(r, a))) / s.v(r, a), why: but(`คิดแค่${s.line(r)} จาก ${f(s.v(r, a))} เป็น ${f(s.v(r, b))}`, `โจทย์ถามผลรวมของ${s.every}`) })));
  });
  return level === 1 ? [next] : level === 2 ? [next, far] : [next, far, total];
}

function projection(rng: Rng, s: Sheet, level: Level): Kind[] {
  const { last, rs } = s, unit = s.scene.unit, after = `ปี ${String(get(s.years, last) + 1)}`, end = s.y(last), before = s.y(last - 1);
  const ask = (a: Omit<Ask, 'pattern' | 'show' | 'step'>): Ask => ({ pattern: 'table.projection', show: (v) => s.units(v), step: fine(level, a.again), coarse: level >= 3, ...a });
  /** Next year's number at a given rate, or only the part that is added or taken off. */
  const rate = (r: number, p: number, up: boolean, part: boolean): Ask => {
    const a = s.v(r, last), sign = up ? 1 : -1, word = up ? 'เพิ่มขึ้น' : 'ลดลง', d = (a * p) / 100, v = a + sign * d, k = part ? d : v, of = (x: number): number => (part ? (x * p) / 100 : x * (1 + (sign * p) / 100));
    return ask({
      stem: (ab) => `ถ้า${after} ${s.of(r)}${word}จาก${end} ร้อยละ ${f(p)} ${part ? `จะ${word}` : 'จะเป็น'}${ab}กี่${unit}`,
      calc: (q) => (part ? (q(a) * p) / 100 : (q(a) * (100 + sign * p)) / 100), again: k,
      slips: [
        ...(part ? [{ value: v, why: `เป็นจำนวนของ${after} หลัง${word}แล้ว แต่โจทย์ถามเฉพาะส่วนที่${word}` }] : [{ value: a - sign * d, why: `${p === 0 ? '' : `คิด ${f(p)}% ได้ ${amount(d)} ถูกแล้ว `}แต่เอาไป${up ? 'ลบออก' : 'บวกเพิ่ม'} โจทย์บอกว่า${word}` }, { value: d, why: `เป็นเฉพาะส่วนที่${word} ${f(p)}% ของ ${f(a)} ยังไม่ได้${up ? 'บวกกับ' : 'หักออกจาก'}ของเดิม` }, { value: a + sign * p, why: `เอา ${f(p)} ไป${up ? 'บวก' : 'ลบ'}ตรง ๆ แต่ ${f(p)}% ของ ${f(a)} คือ ${amount(d)} ไม่ใช่ ${f(p)}` }]),
        { value: of(s.v(r, last - 1)), why: but(`คิดจาก ${s.read(r, last - 1)}`, `โจทย์ให้คิดจาก${end} คือ ${f(a)}`) },
        ...rs.filter((x) => x !== r).map((x) => ({ value: of(s.v(x, last)), why: but(`คิดจาก ${s.read(x, last)}`, `โจทย์ถาม${s.line(r)} คือ ${f(a)}`) })),
        { value: part ? 2 * d : a * (1 + (sign * p) / 100) ** 2, why: `คิดร้อยละ ${f(p)} สองรอบ แต่จาก${end} ถึง${after} ผ่านไปปีเดียว` },
        ...(part ? [{ value: d / 2, why: `คิดแค่ครึ่งเดียวของร้อยละ ${f(p)} ร้อยละ ${f(p)} ของ ${f(a)} คือ ${amount(d)}` }, { value: a / p, why: `เอา ${f(a)} ÷ ${f(p)} แต่ร้อยละ ${f(p)} ต้องคูณ ${f(p)} แล้วหาร 100` }, { value: (a * 10) / 100, why: `คิดแค่ 10% ของ ${f(a)} แต่โจทย์ให้ ${f(p)}%` }] : [{ value: a * (1 + (2 * sign * p) / 100), why: `${word}ไป ${f(2 * p)}% แต่โจทย์ให้${word} ${f(p)}% ของ ${f(a)}` }]),
      ],
      steps: [`อ่าน${s.cell(r, last)} ได้ ${f(a)}`, `${f(p)}% ของ ${f(a)} คือ ${f(a)} × ${f(p)}/100 ได้ ${amount(d)}`, ...(part ? [`โจทย์ถามส่วนที่${word} คำตอบคือ ${amount(d)} ${unit}`] : [`${up ? 'บวกกับ' : 'หักออกจาก'}ของเดิม: ${f(a)} ${up ? '+' : '−'} ${f(Math.round(d))} ได้ ${Number.isInteger(d) ? '' : 'ประมาณ '}${f(a + sign * Math.round(d))} ${unit}`])],
      trap: part ? `โจทย์ถามว่า${word}กี่${unit} ไม่ใช่จะเป็นกี่${unit}` : `คิดส่วนที่${word}แล้ว ต้อง${up ? 'บวกกลับเข้ากับ' : 'หักออกจาก'}ของเดิม ${f(a)} ด้วย`,
    });
  };
  const given = level === 1 ? [10, 20, 25, 50] : level === 2 ? [5, 15, 20, 30, 40] : [8, 12, 15, 18, 22, 25, 35];
  const at = (up: boolean, part: boolean): Kind => rs.map((r) => () => rate(r, rng.pick(given), up, part));
  /** The same amount, or the same rate, as the last change in the table. */
  const repeat = (same: 'amount' | 'rate'): Kind => rs.map((r) => () => {
    const a = s.v(r, last - 1), b = s.v(r, last), d = b - a, up = d > 0, word = up ? 'เพิ่มขึ้น' : 'ลดลง', even = b + d, rated = (b * b) / a;
    if (Math.abs(d) / a < 0.07) return null;
    const changes = `${before} มี ${f(a)} และ${end} มี ${f(b)}`;
    return ask({
      rel: 0.05,
      stem: (ab) => `ถ้า${after} ${s.of(r)}${word}${same === 'amount' ? 'เป็นจำนวนเท่ากับที่' : 'ในอัตราร้อยละเดียวกับที่'}${word}จาก${before} ถึง${end} จะเป็น${ab}กี่${unit}`,
      calc: (q) => (same === 'amount' ? q(b) + q(b) - q(a) : (q(b) * q(b)) / q(a)), again: same === 'amount' ? 2 * b - a : b * (1 + d / a),
      slips: [
        same === 'amount' ? { value: rated, why: but(`คิดเป็นอัตราร้อยละเท่าเดิม จาก ${f(a)} เป็น ${f(b)}`, `โจทย์บอกว่า${word}เป็นจำนวนเท่าเดิม คือ ${f(Math.abs(d))}`) } : { value: even, why: but(`${up ? 'บวก' : 'ลบ'}จำนวนเดิม ${f(Math.abs(d))}`, `โจทย์บอกว่าอัตราร้อยละเท่าเดิม ต้องคิดจาก ${f(b)}`) },
        { value: a, why: `${f(a)} คือค่าของ${before} เอาส่วนต่าง ${f(Math.abs(d))} ไป${up ? 'ลบ' : 'บวก'} แต่โจทย์บอกว่า${word}` },
        { value: b, why: `${f(b)} คือค่าของ${end} ยังไม่ได้คิดส่วนที่${word}ต่อ` },
        { value: same === 'amount' ? b + 2 * d : b * (b / a) ** 2, why: `คิดส่วนที่${word}สองรอบ แต่จาก${end} ถึง${after} ผ่านไปปีเดียว` },
        ...rs.filter((x) => x !== r).map((x) => ({ value: same === 'amount' ? 2 * s.v(x, last) - s.v(x, last - 1) : s.v(x, last) ** 2 / s.v(x, last - 1), why: but(`อ่าน${s.line(x)}`, `โจทย์ถาม${s.line(r)} ${changes}`) })),
        ...(last > 1 && (b - s.v(r, 0)) * d > 0 ? [{ value: 2 * b - s.v(r, 0), why: but(`ใช้ส่วนต่างจากช่อง${s.y(0)} ถึงช่อง${end} ซึ่งห่างกัน ${f(last)} ปี`, `โจทย์ให้ใช้ช่วง${before} ถึง${end}`) }] : []),
      ],
      steps: same === 'amount'
        ? [`อ่าน${s.line(r)}: ${changes}`, `ปีล่าสุด${word} ${f(Math.max(a, b))} − ${f(Math.min(a, b))} = ${f(Math.abs(d))}`, `ปีถัดไป${word}อีก ${f(Math.abs(d))}: ${f(b)} ${up ? '+' : '−'} ${f(Math.abs(d))} = ${f(even)} ${unit}`]
        : [`อ่าน${s.line(r)}: ${changes}`, `ปีล่าสุด${word} ${f(Math.abs(d))} คิดเป็น ${f(Math.abs(d))} ÷ ${f(a)} × 100 ได้ ${near((100 * Math.abs(d)) / a)}%`, `${after} ${word}ในอัตราเดิม แต่คิดจาก ${f(b)}: ${f(b)} × ${f(Math.abs(d))} ÷ ${f(a)} ได้ ${amount(Math.abs(rated - b))}`, `${f(b)} ${up ? '+' : '−'} ${f(Math.round(Math.abs(rated - b)))} ได้ประมาณ ${f(b + Math.sign(d) * Math.round(Math.abs(rated - b)))} ${unit}`],
      trap: same === 'amount' ? 'เพิ่มหรือลดเป็นจำนวนเท่าเดิม ใช้บวกลบ ไม่ใช่คิดร้อยละ' : `อัตราเท่าเดิมต้องคิดจากปีล่าสุด ${f(b)} ส่วนที่${word}จึงไม่เท่ากับ ${f(Math.abs(d))}`,
    });
  });
  /** The whole column next year when one row changes and the rest stay. */
  const one: Kind = rs.map((r) => () => {
    const p = rng.pick([20, 30, 40, 50]), t = s.total(last), a = s.v(r, last), d = (a * p) / 100, others = rs.filter((x) => x !== r);
    return ask({
      rel: 0.07,
      stem: (ab) => `ถ้า${after} ${s.of(r)}เพิ่มขึ้นจาก${end} ร้อยละ ${f(p)} ส่วน${s.scene.rest} ${s.scene.all}จะเป็น${ab}กี่${unit}`,
      calc: (q) => sum(others.map((x) => q(s.v(x, last)))) + (q(a) * (100 + p)) / 100, again: t + d,
      slips: [
        { value: (t * (100 + p)) / 100, why: `เพิ่มร้อยละ ${f(p)} ให้ยอดรวม ${f(t)} ทั้งหมด แต่เพิ่มจริงแค่${s.line(r)}` },
        { value: t, why: `${f(t)} เป็นยอดรวมของ${end} ยังไม่ได้บวกส่วนที่${s.line(r)}เพิ่ม` },
        { value: a + d, why: `${amount(a + d)} เป็นค่าใหม่ของ${s.line(r)}แถวเดียว แต่โจทย์ถามยอดรวมทุกแถว` },
        { value: t - d, why: `คิดส่วนที่เพิ่มได้ ${amount(d)} ถูกแล้ว แต่เอาไปลบออกจาก ${f(t)}` },
        { value: t - a + d, why: `เอาเฉพาะส่วนที่เพิ่มไปแทน ${f(a)} ทั้งช่อง แต่ของเดิม ${f(a)} ยังอยู่` },
        { value: t + a, why: `บวก ${f(a)} เพิ่มทั้งก้อน แต่เพิ่มแค่ ${f(p)}% ของ ${f(a)}` },
        ...others.map((x) => ({ value: t + (s.v(x, last) * p) / 100, why: but(`คิดส่วนที่เพิ่มจาก ${s.read(x, last)}`, `โจทย์ให้เพิ่ม${s.line(r)} คือ ${f(a)}`) })),
        { value: t - s.v(get(others, 0), last) + d, why: `รวมช่อง${end} ตก ${s.read(get(others, 0), last)}` },
      ],
      steps: [`รวมช่อง${end}: ${plus(s.col(last))} = ${f(t)}`, `${s.line(r)}เพิ่ม ${f(p)}% ของ ${f(a)} ได้ ${amount(d)}`, `แถวอื่นไม่เปลี่ยน ยอดรวมใหม่ ${f(t)} + ${f(Math.round(d))} ได้ ${Number.isInteger(d) ? '' : 'ประมาณ '}${f(t + Math.round(d))} ${unit}`],
      trap: `เพิ่มแค่${s.line(r)}แถวเดียว อย่าคูณร้อยละกับยอดรวม`,
    });
  });
  const basic = [at(true, false), at(false, false), at(true, true)];
  return level === 1 ? basic : level === 2 ? [...basic, at(false, true), repeat('amount')] : [...basic, at(false, true), repeat('rate'), ...(s instanceof Nest ? [] : [one])];
}

/** Which row grows at the highest, or the lowest, rate. The row with the biggest rise in plain numbers is always among the choices, and is the key in well under half the questions. */
function fastest(rng: Rng, s: Sheet, group = false): Draft | null {
  const found = rng.shuffle([0, s.last - 1].flatMap((from) => [true, false].map((low) => growing(rng, s, from, low, group)))).filter((x) => x !== null);
  return (found.find((x) => x.tricks) ?? (rng.chance(0.12) ? found[0] : undefined))?.draft ?? null;
}
function growing(rng: Rng, s: Sheet, from: number, low: boolean, group: boolean): { draft: Draft; tricks: boolean } | null {
  const a = s.y(from), b = s.y(s.last), x = (r: number): number => s.v(r, from), y = (r: number): number => s.v(r, s.last), d = (r: number): number => y(r) - x(r);
  const rate = (r: number): number => d(r) / x(r), sign = low ? -1 : 1;
  // Rates are there to be compared: with one rising row alone, a look at the table would do.
  if (low ? !s.rs.every((r) => rate(r) > 0.01) : s.rs.filter((r) => rate(r) > 0.01).length < 2) return null;
  const order = s.rs.toSorted((p, q) => sign * (rate(q) - rate(p))), key = get(order, 0), next = get(order, 1);
  if (rate(key) <= 0.02 || sign * (rate(key) - rate(next)) < 0.05) return null;
  // Shortened numbers must put the same row first, clear of the rest.
  for (const q of [keep3, drop3]) for (const r of s.rs) if (r !== key && sign * ((q(y(key)) - q(x(key))) / q(x(key)) - (q(y(r)) - q(x(r))) / q(x(r))) < 0.03) return null;
  if (!s.rs.every((r) => r === key || sign * (y(key) * x(r) - y(r) * x(key)) > 0)) return null;
  const others = s.rs.filter((r) => r !== key).toSorted((p, q) => sign * (d(q) - d(p))), lure = get(others, 0);
  const wrong = [lure, ...rng.shuffle(others.slice(1))].slice(0, 3), tricks = sign * (d(lure) - d(key)) > 0;
  const pct = (r: number): string => `${near(100 * Math.abs(rate(r)))}%`, moved = (r: number): string => `${d(r) >= 0 ? 'เพิ่ม' : 'ลด'} ${f(Math.abs(d(r)))}`;
  const shown = (r: number): string => d(r) < 0 ? `${s.line(r)} จาก ${f(x(r))} เหลือ ${f(y(r))} แถวนี้ลดลง จึงไม่ใช่คำตอบ` : `${s.line(r)} จาก ${f(x(r))} เป็น ${f(y(r))} ${moved(r)} คิดเป็น ${f(Math.abs(d(r)))} ÷ ${f(x(r))} ได้ ${pct(r)}`;
  const lines = s.rs.map(shown), want = low ? 'ต่ำที่สุด' : 'สูงที่สุด';
  return { tricks, draft: {
    pattern: 'table.fastest-growth', stem: spaced(`จาก${a} ถึง${b} ${s.scene.head}ใดมี${s.scene.what.replace(/จาก$/, '')}เพิ่มขึ้นในอัตรา${want}`), correct: s.name(key), wrong: wrong.map((r) => s.name(r)),
    steps: [...(group ? ['แถวหลักรวมแถวย่อยไว้ อัตราจึงไม่สูงที่สุดหรือต่ำที่สุด คิดแค่แถวย่อย'] : []), ...(lines.length > 4 ? [`${get(lines, 0)}\n${get(lines, 1)}`, `${get(lines, 2)}\n${get(lines, 3)}`, get(lines, 4)] : lines), `${s.line(key)}มีอัตราเพิ่ม${want} คือ ${pct(key)}`].map(tidy),
    trap: tidy(tricks ? `${s.line(lure)}${low ? 'เพิ่มน้อยที่สุด' : 'เพิ่มมากที่สุด'}เมื่อดูเป็นจำนวน คือ ${f(d(lure))} แต่โจทย์ถามอัตรา ต้องหารด้วย${a} ของแถวนั้นก่อน` : `อัตราการเพิ่มต้องหารด้วย${a} ของแถวนั้น ดูแค่จำนวนที่เพิ่มไม่พอ`),
    why: wrong.map((r) => tidy(d(r) < 0 ? `${s.line(r)} จาก ${f(x(r))} เหลือ ${f(y(r))} แถวนี้ลดลง จึงไม่ใช่คำตอบ ส่วน${s.line(key)} เพิ่มขึ้น ${pct(key)}` : `${s.line(r)} ${moved(r)} จาก ${f(x(r))} คิดเป็น ${pct(r)} ส่วน${s.line(key)} ${moved(key)} จาก ${f(x(key))} คิดเป็น ${pct(key)} ซึ่ง${low ? 'ต่ำ' : 'สูง'}กว่า`)),
  } };
}

const PATTERNS = ['table.average', 'table.total-difference', 'table.share', 'table.percent-change', 'table.projection', 'table.fastest-growth'];
const SIZES: Record<1 | 2 | 3 | 4, SheetSize[]> = {
  1: [{ place: 0, rows: 3, cols: 3 }], 2: [{ place: 0, rows: 4, cols: 3 }, { place: 0, rows: 3, cols: 4 }],
  3: [{ place: 1, rows: 4, cols: 4 }, { place: 1, rows: 4, cols: 3 }], 4: [{ place: 1, rows: 5, cols: 4 }, { place: 2, rows: 4, cols: 4 }, { place: 2, rows: 5, cols: 3 }],
};

/** How many tables have main rows and the rows inside them. */
const NESTS = 0.35;
/** Five questions about one table, as the exam prints them. Each kind of question is in every set of its level. */
function draw(rng: Rng, level: Level): Draft[] | null {
  const nest = rng.chance(NESTS) ? nestSheet(rng, level) : null, s = nest ?? makeSheet(rng, rng.pick(SIZES[level as 1 | 2 | 3 | 4])), step = level === 4 && rng.chance(0.4) ? 0.1 : 1;
  const makers: (() => Draft | null)[] = [
    level <= 2 ? () => firstOf(rng, average(s, level)) : () => (nest === null ? fastest(rng, s) : fastest(rng, nest.leaves(), true)),
    () => firstOf(rng, percentChange(s, level, step)), () => firstOf(rng, share(s, level, step)),
    () => firstOf(rng, difference(s, level)), () => firstOf(rng, projection(rng, s, level)),
  ];
  const out: Draft[] = [], stimulus = { id: '', title: TITLE, ...(nest === null ? {} : { text: INSIDE }), table: s.table() };
  for (const make of makers) { const d = make(); if (d === null) return null; out.push({ ...d, stimulus }); }
  return rng.shuffle(out);
}

/** Replaces `table`: the key sits at every place among the choices, and every wrong choice has its reason. */
export const tableNextTemplates: Template[] = [{ id: 'table-2', skill: 'table', levels: [1, 2, 3, 4], patterns: PATTERNS, draw }];
