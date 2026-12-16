import type { Level } from '../item.ts';
import type { Rng } from '../rng.ts';
import { get } from './problem.ts';
import { fill, MARK, type Link, type Sheetful } from './table-fill.ts';
import { f, near, percent, span, threeDigits, type Ask, type Kind } from './table-kit.ts';

/** What comes in, what goes out, and what is left: the last is below zero when more goes out. */
interface Flow {
  title: string; places: readonly (readonly [string, number])[]; unit: string; ins: string; outs: string; left: string;
  /** Column names. */
  cols: readonly [string, string, string];
  /** What a year with something left over, or with less than nothing, is called; explained above the table. */
  over: string; under: string;
  /** How far what goes out may stand from what comes in, as a share. */
  swing: number;
}
const FLOWS: readonly Flow[] = [
  { title: 'มูลค่าการค้ากับต่างประเทศ', places: [['ของจังหวัดชายแดนแห่งหนึ่ง', 8400], ['ของประเทศหนึ่ง', 460000]], unit: 'ล้านบาท', ins: 'มูลค่าส่งออก', outs: 'มูลค่านำเข้า', left: 'ดุลการค้า', cols: ['ส่งออก', 'นำเข้า', 'ดุลการค้า'], over: 'เกินดุล', under: 'ขาดดุล', swing: 0.22 },
  { title: 'รายรับและรายจ่าย', places: [['ของเทศบาลตำบลแห่งหนึ่ง', 34000], ['ของเทศบาลนครแห่งหนึ่ง', 870000]], unit: 'พันบาท', ins: 'รายรับ', outs: 'รายจ่าย', left: 'เงินคงเหลือ', cols: ['รายรับ', 'รายจ่าย', 'เงินคงเหลือ'], over: 'เงินเหลือ', under: 'เงินขาด', swing: 0.18 },
  { title: 'จำนวนคนย้ายเข้าและย้ายออก', places: [['ของอำเภอหนึ่ง', 5200], ['ของจังหวัดหนึ่ง', 64000]], unit: 'คน', ins: 'จำนวนคนย้ายเข้า', outs: 'จำนวนคนย้ายออก', left: 'จำนวนคนเพิ่มสุทธิ', cols: ['ย้ายเข้า', 'ย้ายออก', 'เพิ่มสุทธิ'], over: 'คนเพิ่มขึ้น', under: 'คนลดลง', swing: 0.28 },
  { title: 'ปริมาณน้ำในอ่างเก็บน้ำ', places: [['แห่งหนึ่ง', 47000], ['ทุกแห่งในภาคหนึ่ง', 1900000]], unit: 'พันลูกบาศก์เมตร', ins: 'ปริมาณน้ำไหลเข้า', outs: 'ปริมาณน้ำที่ปล่อยออก', left: 'ปริมาณน้ำเพิ่มสุทธิ', cols: ['น้ำไหลเข้า', 'น้ำปล่อยออก', 'เพิ่มสุทธิ'], over: 'น้ำเพิ่มขึ้น', under: 'น้ำลดลง', swing: 0.28 },
  { title: 'เงินฝากและเงินถอน', places: [['ของสหกรณ์ออมทรัพย์แห่งหนึ่ง', 86000], ['ของสหกรณ์ออมทรัพย์ทุกแห่งในจังหวัดหนึ่ง', 1400000]], unit: 'พันบาท', ins: 'เงินฝาก', outs: 'เงินถอน', left: 'เงินเพิ่มสุทธิ', cols: ['เงินฝาก', 'เงินถอน', 'เพิ่มสุทธิ'], over: 'เงินเพิ่มขึ้น', under: 'เงินลดลง', swing: 0.24 },
  { title: 'ปริมาณข้าวที่รับเข้าและจ่ายออก', places: [['ของโกดังแห่งหนึ่ง', 6300], ['ของโกดังทุกแห่งในจังหวัดหนึ่ง', 82000]], unit: 'ตัน', ins: 'ปริมาณข้าวรับเข้า', outs: 'ปริมาณข้าวจ่ายออก', left: 'ปริมาณข้าวเพิ่มสุทธิ', cols: ['รับเข้า', 'จ่ายออก', 'เพิ่มสุทธิ'], over: 'ข้าวเพิ่มขึ้น', under: 'ข้าวลดลง', swing: 0.24 },
  { title: 'รายได้และค่าใช้จ่าย', places: [['ของโรงพยาบาลชุมชนแห่งหนึ่ง', 91000], ['ของโรงพยาบาลจังหวัดแห่งหนึ่ง', 1200000]], unit: 'พันบาท', ins: 'รายได้', outs: 'ค่าใช้จ่าย', left: 'เงินคงเหลือ', cols: ['รายได้', 'ค่าใช้จ่าย', 'เงินคงเหลือ'], over: 'เงินเหลือ', under: 'เงินขาด', swing: 0.16 },
  { title: 'จำนวนหนังสือรับเข้าและจำหน่ายออก', places: [['ของห้องสมุดจังหวัดแห่งหนึ่ง', 3700], ['ของห้องสมุดทุกแห่งในภาคหนึ่ง', 58000]], unit: 'เล่ม', ins: 'จำนวนหนังสือรับเข้า', outs: 'จำนวนหนังสือจำหน่ายออก', left: 'จำนวนหนังสือเพิ่มสุทธิ', cols: ['รับเข้า', 'จำหน่ายออก', 'เพิ่มสุทธิ'], over: 'หนังสือเพิ่มขึ้น', under: 'หนังสือลดลง', swing: 0.28 },
];
const IN = 0, OUT = 1, LEFT = 2;
const but = (did: string, wanted: string): string => `${did} แต่${wanted}`;

/** Years down the side; in, out and left across. One gap in a row can always be filled from the other two. */
export function balance(rng: Rng, level: Level): Sheetful | null {
  const s = rng.pick(FLOWS), [where, base] = get(s.places, level === 3 ? 0 : rng.int(0, 1)), n = level === 3 ? 4 : 5, first = rng.int(2569 - n - 3, 2569 - n), { unit } = s;
  let level0 = base * (0.8 + rng.next() * 0.5), tilt = 1 + s.swing * (rng.next() * 2 - 1);
  const data = span(n).map(() => {
    level0 *= 0.94 + rng.next() * 0.2; tilt = Math.max(1 - s.swing, Math.min(1 + s.swing, tilt + (rng.next() - 0.5) * 2 * s.swing));
    const a = Math.round(level0), b = Math.round(level0 * tilt);
    return [a, b, a - b];
  });
  if (data.some((row) => Math.abs(get(row, LEFT)) < 0.06 * get(row, IN)) || data.every((row) => get(row, LEFT) > 0)) return null;
  const v = (r: number, c: number): number => get(get(data, r), c), y = (r: number): string => `ปี ${String(first + r)}`, col = (c: number): string => `ช่อง${get(s.cols, c)}`, names = [s.ins, s.outs, s.left] as const;
  const gaps = span(n).map((): number | null => rng.int(0, 2)), order = rng.shuffle(span(n));
  // Level 3 asks for one gap among the two flows and one balance; level 4 leaves one row whole.
  const flow = get(order, 0), rest = get(order, 1);
  if (level === 3) { gaps[flow] = rng.pick([IN, OUT]); gaps[rest] = LEFT; } else gaps[get(order, n - 1)] = null;
  const printed = data.map((row, r) => row.map((x, c) => (gaps[r] === c ? null : x)));
  const links: Link[] = span(n).map((r) => ({ whole: [r, IN], parts: [[r, OUT], [r, LEFT]] })), filled = fill(printed, links);
  if (filled === null || filled.some((row, r) => row.some((x, c) => x !== v(r, c)))) return null;
  const won = (r: number, c: number): number => get(get(filled, r), c), shown = (r: number, c: number): boolean => gaps[r] !== c, rs = span(n);
  const read = (r: number, c: number): string => `${f(v(r, c))} (แถว${y(r)} ${col(c)})`;
  const rule = `${get(s.cols, LEFT)} = ${get(s.cols, IN)} − ${get(s.cols, OUT)}`, size = (r: number): number => Math.abs(v(r, LEFT)), state = (r: number): string => (v(r, LEFT) > 0 ? s.over : s.under);
  /** How the gap of a row is worked out, as one sum. */
  const how = (r: number): string => {
    const [a, b, d] = [f(v(r, IN)), f(v(r, OUT)), v(r, LEFT)], plusLeft = d < 0 ? `− ${f(-d)}` : `+ ${f(d)}`, minusLeft = d < 0 ? `+ ${f(-d)}` : `− ${f(d)}`;
    return gaps[r] === IN ? `${b} ${plusLeft} = ${a}` : gaps[r] === OUT ? `${a} ${minusLeft} = ${b}` : `${a} − ${b} = ${f(d)}`;
  };
  const given = (r: number): string => [IN, OUT, LEFT].filter((c) => shown(r, c)).map((c) => `${col(c)} ${f(v(r, c))}`).join(' และ');
  /** The one cell a question needs: read where it is printed, worked out only where it is not. */
  const step = (r: number, c: number): string => (shown(r, c) ? `อ่านแถว${y(r)} ${col(c)} ได้ ${f(v(r, c))}` : `แถว${y(r)} บอก${given(r)} ${col(c)}จึงเป็น ${how(r)}`);
  const ask = (a: Omit<Ask, 'pattern' | 'show' | 'step'>): Ask => ({ pattern: 'table.balance', show: (x) => `${f(x)} ${unit}`, step: threeDigits(a.again), ...a });
  /** A cell worked out from the other two of its row, each read through `q`. */
  const solve = (r: number, c: number, q: (x: number) => number): number => {
    if (shown(r, c)) return q(v(r, c));
    const [a, b, d] = [q(v(r, IN)), q(v(r, OUT)), q(v(r, LEFT))];
    return c === IN ? b + d : c === OUT ? a - d : a - b;
  };

  const oneFlow = (r: number): Ask => {
    const c = gaps[r] ?? IN, other = c === IN ? OUT : IN, x = v(r, c), o = v(r, other), d = v(r, LEFT), minus = d < 0, flip = 2 * o - x;
    return ask({
      stem: (ab) => `${get(names, c)} ${y(r)} ที่ตารางไม่ได้บอก คือ${ab}กี่${unit}`,
      calc: (q) => solve(r, c, q), again: won(r, c),
      slips: [
        { value: flip, why: `${c === IN ? (minus ? `เอา ${f(-d)} ไปบวก` : `เอา ${f(d)} ไปลบ`) : minus ? `เอา ${f(-d)} ไปลบ` : `เอา ${f(d)} ไปบวก`} แต่ ${minus ? `${f(d)} ติดลบ แปลว่า${get(s.cols, OUT)}มากกว่า${get(s.cols, IN)}` : `${f(d)} ไม่ติดลบ แปลว่า${get(s.cols, IN)}มากกว่า${get(s.cols, OUT)}`}` },
        { value: Math.abs(d), why: `${f(Math.abs(d))} เป็นตัวเลขใน${col(LEFT)} ของ${y(r)} ไม่ใช่${get(names, c)}` },
        { value: o, why: but(`ตอบ ${read(r, other)}`, `โจทย์ถาม${get(names, c)}`) },
        ...rs.filter((z) => z !== r && shown(z, c)).map((z) => ({ value: v(z, c), why: but(`ตอบ ${read(z, c)}`, `โจทย์ถาม${y(r)}`) })),
        ...rs.filter((z) => z !== r && shown(z, LEFT)).map((z) => ({ value: c === IN ? o + v(z, LEFT) : o - v(z, LEFT), why: `ใช้${get(s.cols, LEFT)}ผิดแถว คือ ${read(z, LEFT)} ของ${y(r)} ต้องเป็น ${f(d)}` })),
        ...rs.filter((z) => z !== r && shown(z, other)).map((z) => ({ value: c === IN ? v(z, other) + d : v(z, other) - d, why: `ใช้${get(s.cols, other)}ผิดแถว คือ ${read(z, other)} ของ${y(r)} ต้องเป็น ${f(o)}` })),
        { value: c === IN ? o + 2 * d : o - 2 * d, why: `คิด ${f(Math.abs(d))} ซ้ำสองครั้ง จาก ${f(o)} คิดครั้งเดียวก็พอ` },
      ],
      steps: [`อ่านแถว${y(r)}: ${given(r)}`, `${get(s.cols, LEFT)}${minus ? 'ติดลบ' : 'ไม่ติดลบ'} แปลว่า${get(s.cols, minus ? OUT : IN)}มากกว่า${get(s.cols, minus ? IN : OUT)}อยู่ ${f(Math.abs(d))}`, `${col(c)}เป็นฝั่งที่${(c === OUT) === minus ? 'มากกว่า ต้องบวก' : 'น้อยกว่า ต้องลบ'}`, `${how(r)} ${unit}`],
      trap: minus ? `เครื่องหมายลบหน้า ${f(-d)} มีความหมาย ${get(s.cols, OUT)}ต้องมากกว่า${get(s.cols, IN)}` : `${get(s.cols, LEFT)}ไม่ติดลบ ${get(s.cols, IN)}ต้องมากกว่า${get(s.cols, OUT)}`,
    });
  };
  const oneLeft = (r: number): Ask => {
    const a = v(r, IN), b = v(r, OUT), d = a - b;
    return ask({
      signed: true, stem: (ab) => `${s.left} ${y(r)} ที่ตารางไม่ได้บอก คือ${ab}กี่${unit}`, calc: (q) => solve(r, LEFT, q), again: won(r, LEFT),
      slips: [
        { value: -d, why: `เอา ${f(b)} − ${f(a)} กลับด้านกัน ต้องเป็น${get(s.cols, IN)} − ${get(s.cols, OUT)} คือ ${f(a)} − ${f(b)}` },
        ...rs.filter((z) => z !== r && shown(z, LEFT)).map((z) => ({ value: v(z, LEFT), why: but(`ตอบ ${read(z, LEFT)}`, `โจทย์ถาม${y(r)}`) })),
        ...rs.filter((z) => z !== r && shown(z, OUT)).map((z) => ({ value: a - v(z, OUT), why: `ลบด้วย ${read(z, OUT)} ผิดแถว ของ${y(r)} คือ ${f(b)}` })),
        ...rs.filter((z) => z !== r && shown(z, IN)).map((z) => ({ value: v(z, IN) - b, why: `ตั้งต้นด้วย ${read(z, IN)} ผิดแถว ของ${y(r)} คือ ${f(a)}` })),
        { value: a + b, why: `เอา ${f(a)} บวก ${f(b)} แต่${rule} ต้องลบ` },
      ],
      steps: [`อ่านแถว${y(r)}: ${given(r)}`, rule, `${how(r)} ${unit}${d < 0 ? ` ติดลบเพราะ${get(s.cols, OUT)}มากกว่า` : ''}`],
      trap: `ตั้ง${get(s.cols, IN)}ก่อน แล้วลบด้วย${get(s.cols, OUT)} ถ้า${get(s.cols, OUT)}มากกว่า คำตอบต้องติดลบ`,
    });
  };
  /** How much deeper, or higher, the balance is in one year than in another. */
  const deeper = (a: number, b: number): Ask => {
    const x = size(a), y2 = size(b), up = y2 > x;
    return ask({
      stem: (ab) => `${y(b)} ${state(b)}${up ? 'มาก' : 'น้อย'}กว่า${y(a)} ${ab}กี่${unit}`,
      calc: (q) => Math.abs(Math.abs(solve(b, LEFT, q)) - Math.abs(solve(a, LEFT, q))), again: Math.abs(won(b, LEFT) - won(a, LEFT)),
      slips: [
        { value: x + y2, why: `เอา ${f(y2)} บวก ${f(x)} แต่คำว่า${up ? 'มาก' : 'น้อย'}กว่ากี่${unit} ต้องลบกัน` },
        { value: y2, why: `${f(v(b, LEFT))} เป็น${get(s.cols, LEFT)}ของ${y(b)} ปีเดียว ยังไม่ได้เทียบกับ${y(a)}` },
        { value: x, why: `${f(v(a, LEFT))} เป็น${get(s.cols, LEFT)}ของ${y(a)} ปีเดียว ยังไม่ได้เทียบกับ${y(b)}` },
        { value: Math.abs(v(b, IN) - v(a, IN)), why: `เป็นส่วนต่างของ${col(IN)} คือ ${f(v(a, IN))} กับ ${f(v(b, IN))} แต่โจทย์ถามเรื่อง${get(s.cols, LEFT)}` },
        { value: Math.abs(v(b, OUT) - v(a, OUT)), why: `เป็นส่วนต่างของ${col(OUT)} คือ ${f(v(a, OUT))} กับ ${f(v(b, OUT))} แต่โจทย์ถามเรื่อง${get(s.cols, LEFT)}` },
        ...rs.filter((z) => z !== a && z !== b).map((z) => ({ value: Math.abs(y2 - size(z)), why: but(`เทียบกับ${y(z)} ที่${get(s.cols, LEFT)}เป็น ${f(v(z, LEFT))}`, `โจทย์ให้เทียบกับ${y(a)} คือ ${f(v(a, LEFT))}`) })),
      ],
      steps: [step(a, LEFT), step(b, LEFT), `${state(b)}ทั้งสองปี จึงเทียบ ${f(x)} กับ ${f(y2)}: ${f(Math.max(x, y2))} − ${f(Math.min(x, y2))} = ${f(Math.abs(x - y2))} ${unit}`],
      trap: 'เติมช่อง ? ให้ครบก่อน แล้วเทียบขนาดของตัวเลข ไม่ต้องคิดเครื่องหมายลบซ้ำ',
    });
  };
  /** Two years together: a year below zero takes away from a year above it. */
  const joined = (a: number, b: number): Ask => {
    const x = v(a, LEFT), z = v(b, LEFT);
    return ask({
      signed: true, stem: (ab) => `${s.left}ของ${y(a)} กับ${y(b)} รวมกัน เป็น${ab}กี่${unit}`, calc: (q) => solve(a, LEFT, q) + solve(b, LEFT, q), again: won(a, IN) + won(b, IN) - won(a, OUT) - won(b, OUT),
      slips: [
        { value: x - z, why: `เอา ${f(x)} ลบ ${f(z)} แต่โจทย์ถามรวมกัน ต้องบวก` },
        { value: z - x, why: `เอา ${f(z)} ลบ ${f(x)} แต่โจทย์ถามรวมกัน ต้องบวก` },
        { value: -(x + z), why: `รวมได้ขนาดถูกแล้ว แต่กลับเครื่องหมาย ${f(x)} รวมกับ ${f(z)} ได้ ${f(x + z)}` },
        { value: x, why: `${f(x)} เป็นของ${y(a)} ปีเดียว ยังไม่ได้รวม ${f(z)} ของ${y(b)}` }, { value: z, why: `${f(z)} เป็นของ${y(b)} ปีเดียว ยังไม่ได้รวม ${f(x)} ของ${y(a)}` },
        ...rs.filter((o) => o !== a && o !== b).flatMap((o) => [{ value: x + v(o, LEFT), why: but(`รวมกับ${y(o)} ที่เป็น ${f(v(o, LEFT))}`, `โจทย์ถาม${y(b)} คือ ${f(z)}`) }, { value: x + z + v(o, LEFT), why: `รวม${y(o)} ที่เป็น ${f(v(o, LEFT))} เข้าไปด้วย แต่โจทย์ถามแค่${y(a)} กับ${y(b)}` }]),
      ],
      steps: [step(a, LEFT), step(b, LEFT), `รวมกัน: ${f(x)} ${z < 0 ? '−' : '+'} ${f(Math.abs(z))} = ${f(x + z)} ${unit}`],
      trap: 'ปีที่ติดลบต้องหักออกจากอีกปี ไม่ใช่บวกขนาดของตัวเลขเข้าด้วยกัน',
    });
  };
  /** The change in % of a flow whose number has to be filled in first. */
  const moved = (c: number, a: number, b: number): Ask | null => {
    const x = v(a, c), z = v(b, c), d = Math.abs(z - x), word = z > x ? 'เพิ่มขึ้น' : 'ลดลง', other = c === IN ? OUT : IN;
    if (d / x < 0.08) return null;
    return {
      pattern: 'table.balance', show: percent, step: 1, low: 2, max: 200, stem: (ab) => `${get(names, c)} ${y(b)} ${word}จาก${y(a)} ${ab}ร้อยละเท่าใด`,
      calc: (q) => 100 * Math.abs(solve(b, c, q) / solve(a, c, q) - 1), again: (100 * Math.abs(won(b, c) - won(a, c))) / won(a, c),
      slips: [
        { value: (100 * d) / z, why: `หารส่วนต่าง ${f(d)} ด้วย ${f(z)} ของ${y(b)} แต่ต้องหารด้วยปีที่เริ่มเทียบ คือ ${f(x)} ของ${y(a)}` },
        { value: (100 * Math.abs(v(b, other) - v(a, other))) / v(a, other), why: but(`คิดจาก${col(other)} คือ ${f(v(a, other))} กับ ${f(v(b, other))}`, `โจทย์ถาม${get(names, c)}`) },
        ...rs.filter((o) => o !== a && o !== b).map((o) => ({ value: 100 * Math.abs(z / v(o, c) - 1), why: but(`เทียบกับ${y(o)} คือ ${f(v(o, c))}`, `โจทย์ให้เทียบกับ${y(a)} คือ ${f(x)}`) })),
        { value: (100 * d) / (x + z), why: `หารส่วนต่าง ${f(d)} ด้วยผลรวมสองปี ${f(x + z)} แต่ต้องหารด้วย ${f(x)} ปีเดียว` },
        { value: (200 * d) / x, why: `คิดส่วนต่าง ${f(d)} ซ้ำสองครั้ง` },
        { value: (100 * Math.min(x, z)) / Math.max(x, z), why: `${f(Math.min(x, z))} ÷ ${f(Math.max(x, z))} บอกว่าปีหนึ่งเป็นกี่ส่วนของอีกปี ไม่ใช่ส่วนที่${word}` },
      ],
      steps: [step(a, c), step(b, c), `ส่วนที่${word}: ${f(Math.max(x, z))} − ${f(Math.min(x, z))} = ${f(d)}`, `หารด้วย${y(a)}: ${f(d)} ÷ ${f(x)} × 100 ได้ ${near((100 * d) / x)} จาก 100 ส่วน`],
      trap: `เติมช่อง ? ให้ได้ก่อน แล้วหารด้วย${y(a)} ซึ่งเป็นปีที่เริ่มเทียบ`,
    };
  };
  const two = rs.flatMap((a) => rs.filter((b) => b > a && (gaps[a] !== null || gaps[b] !== null)).map((b): [number, number] => [a, b]));
  const lefts: Kind[] = [two.filter(([a, b]) => v(a, LEFT) * v(b, LEFT) > 0 && (!shown(a, LEFT) || !shown(b, LEFT))).map(([a, b]) => () => deeper(a, b)), two.filter(([a, b]) => v(a, LEFT) * v(b, LEFT) < 0 && (!shown(a, LEFT) || !shown(b, LEFT))).map(([a, b]) => () => joined(a, b))];
  const flows: Kind = [IN, OUT].flatMap((c) => two.filter(([a, b]) => !shown(a, c) || !shown(b, c)).map(([a, b]) => () => moved(c, a, b)));
  const named = s.under === 'ขาดดุล' ? 'เรียกว่า' : 'คือ';
  return {
    text: `${rule}\nถ้า${get(s.cols, LEFT)}ติดลบ แปลว่า${get(s.cols, OUT)}มากกว่า${get(s.cols, IN)} ${named}${s.under}\nถ้าไม่ติดลบ ${named}${s.over}\n${MARK}`,
    table: { caption: `${s.title}${where} (ตัวเลขสมมติ)`, unit, head: ['ปี', ...s.cols], rows: printed.map((row, r) => [String(first + r), ...row.map((x) => (x === null ? '?' : f(x)))]) },
    asks: level === 3 ? [[[() => oneFlow(flow)]], [[() => oneLeft(rest)]]] : [lefts, [flows]],
  };
}
