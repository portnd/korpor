import type { Draft, Level, Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { gcd, spaced } from './problem.ts';
import { COMPARE } from './quantity.ts';
import { say } from './series-more.ts';

/** 0 ก is more, 1 ข is more, 2 the same, 3 cannot be told. */
export type Verdict = 0 | 1 | 2 | 3;
/** One comparison. `again` is the verdict reached by another route; a draw whose two routes differ is refused. */
interface Comparison { given?: string | undefined; a: string; b: string; key: Verdict; again: Verdict; why: (wrong: Verdict) => string; steps: string[]; trap: string }
type Make = (rng: Rng, target: Verdict, level: Level) => Comparison | null;

const SIDE = ['ก', 'ข'] as const;
const bySign = (d: number): Verdict => (d > 0 ? 0 : d < 0 ? 1 : 2);
const tidy = (v: number, places = 2): boolean => Math.abs(v * 10 ** places - Math.round(v * 10 ** places)) < 1e-7;
const clean = (v: number): number => Math.round(v * 100) / 100;
/** Near enough that a glance does not settle it. */
const near = (a: number, b: number, share: number): boolean => a === b || Math.abs(a - b) <= share * Math.max(Math.abs(a), Math.abs(b));

// ---------- two numbers ----------

interface Side { text: string; value: number; work: string }
/** Reasons and steps of a comparison where both sides can be worked out. `lure` is the glance that points at the wrong side. */
function known(a: Side, b: Side, o: { exact: number; unit?: string; lure: (side: 0 | 1) => string | undefined; trap: string; first?: string; cross?: boolean }): Comparison {
  const unit = o.unit === undefined ? '' : ` ${o.unit}`, key = bySign(clean(a.value) - clean(b.value)), [va, vb] = [`${say(clean(a.value))}${unit}`, `${say(clean(b.value))}${unit}`];
  const v = (i: number): string => (i === 0 ? va : vb), both = o.cross === true ? `คูณไขว้แล้วฝั่ง ก ได้ ${va} ฝั่ง ข ได้ ${vb}` : `ก ได้ ${va} ข ได้ ${vb}`;
  const why = (wrong: Verdict): string => {
    if (wrong === 3) return `ทุกตัวในโจทย์เป็นเลขที่รู้ค่าแล้ว เทียบกันได้แน่นอน ${both}`;
    if (wrong === 2) return `${both} ยังต่างกันอยู่ ${say(clean(Math.abs(a.value - b.value)))}${unit}`;
    const other = wrong === 0 ? 1 : 0, lure = o.lure(wrong);
    return `${lure === undefined ? '' : `${lure} `}${o.cross === true ? 'คูณไขว้แล้วฝั่ง ' : ''}${SIDE[wrong]} ได้ ${v(wrong)} ${key === 2 ? `ฝั่ง ${SIDE[other]} ก็ได้ ${v(other)} จึงไม่มากกว่ากัน` : `น้อยกว่าฝั่ง ${SIDE[other]} ที่ได้ ${v(other)}`}`;
  };
  return { a: a.text, b: b.text, key, again: bySign(o.exact), why, trap: o.trap,
    steps: [...(o.first === undefined ? [] : [o.first]), `ก: ${a.work}`, `ข: ${b.work}`, key === 2 ? `สองข้างได้ ${va} เท่ากัน` : `${key === 0 ? va : vb} มากกว่า ${key === 0 ? vb : va} ดังนั้น ${SIDE[key as 0 | 1]} มากกว่า`] };
}

/** p% of n in the steps a person would take. */
export function percentWork(p: number, n: number): string {
  const v = say(clean((p * n) / 100)), t = clean(n / 10), k = Math.floor(p / 10);
  if (p === 50) return `50% คือครึ่งหนึ่ง ${say(n)} ÷ 2 = ${v}`;
  if (p === 25) return `25% คือหนึ่งในสี่ ${say(n)} ÷ 4 = ${v}`;
  if (p === 20) return `20% คือหนึ่งในห้า ${say(n)} ÷ 5 = ${v}`;
  if (p === 75) return `75% คือสามในสี่ ${say(n)} ÷ 4 × 3 = ${v}`;
  if (p === 10) return `10% ของ ${say(n)} คือ ${v}`;
  if (p === 5) return `10% ของ ${say(n)} คือ ${say(t)} ดังนั้น 5% คือครึ่งหนึ่ง ได้ ${v}`;
  if (p % 10 === 0) return `10% ของ ${say(n)} คือ ${say(t)} ดังนั้น ${say(p)}% คือ ${say(t)} × ${say(k)} = ${v}`;
  if (p % 5 === 0) return `10% ของ ${say(n)} คือ ${say(t)} ดังนั้น ${say(p)}% คือ ${say(clean(t * k))} + ${say(clean(t / 2))} = ${v}`;
  if ([20, 25, 50, 75].includes(n)) return `สลับที่คูณได้ ${say(p)}% ของ ${say(n)} เท่ากับ ${say(n)}% ของ ${say(p)} คือ ${v}`;
  return `${say(p)} × ${say(n)} ÷ 100 = ${v}`;
}
const ROUND_PERCENTS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 75, 80, 90], SWAPPED = [12, 16, 24, 28, 32, 36, 44, 48, 64, 72, 84];
const percent: Make = (rng, target) => {
  const pick = (): [number, number] => (rng.chance(0.35) ? [rng.pick(SWAPPED), rng.pick([20, 25, 50, 75])] : [rng.pick(ROUND_PERCENTS), rng.int(2, 45) * rng.pick([4, 10, 20])]);
  let [p, n] = pick(), [q, m] = pick();
  // The same two numbers the other way round, exactly or with one of them moved a little.
  if (rng.chance(0.4)) { [q, m] = [n, p]; if (target !== 2) { if (rng.chance(0.5)) m += rng.pick([-4, -2, 2, 4]); else q += rng.pick([-5, 5]); } if (rng.chance(0.5)) [p, n, q, m] = [q, m, p, n]; }
  const a = (p * n) / 100, b = (q * m) / 100, swap = p === m && q === n;
  if (p === q || n === m || [p, q].some((x) => x < 5 || x > 95) || [n, m].some((x) => x < 10) || !tidy(a, 1) || !tidy(b, 1) || a < 2 || !near(a, b, 0.2) || (a !== b && Math.abs(a - b) < 0.5) || [[p, n], [q, m]].some(([x = 0, y = 0]) => x % 5 !== 0 && y % 25 !== 0 && y !== 20)) return null;
  const part = (x: number, y: number): Side => ({ text: `${say(x)}% ของ ${say(y)}`, value: (x * y) / 100, work: percentWork(x, y) });
  return known(part(p, n), part(q, m), {
    exact: p * n - q * m, trap: 'เปอร์เซ็นต์ของคนละจำนวน เทียบที่ตัวเปอร์เซ็นต์อย่างเดียวไม่ได้',
    ...(swap ? { first: `เลขชุดเดียวกันแค่สลับที่ ${say(p)} × ${say(n)} กับ ${say(q)} × ${say(m)} ตอบได้โดยไม่ต้องคิดต่อ` } : {}),
    lure: (s) => { const [x, y, u, v] = s === 0 ? [p, n, q, m] : [q, m, p, n]; return x > u ? `${say(x)}% มากกว่า ${say(u)}% ก็จริง แต่คิดจาก ${say(y)} กับ ${say(v)} คนละจำนวนกัน` : `${say(y)} มากกว่า ${say(v)} ก็จริง แต่เอามาแค่ ${say(x)}% อีกข้างเอามา ${say(u)}%`; },
  });
};

interface Measure { of: string; big: string; small: string; per: number; max: number }
const MEASURES: readonly Measure[] = [
  { of: 'น้ำหนัก', big: 'กิโลกรัม', small: 'กรัม', per: 1000, max: 9 }, { of: 'น้ำหนัก', big: 'กิโลกรัม', small: 'ขีด', per: 10, max: 30 }, { of: 'ระยะทาง', big: 'กิโลเมตร', small: 'เมตร', per: 1000, max: 9 },
  { of: 'ความยาว', big: 'เมตร', small: 'เซนติเมตร', per: 100, max: 12 }, { of: 'เวลา', big: 'ชั่วโมง', small: 'นาที', per: 60, max: 5 }, { of: 'เวลา', big: 'นาที', small: 'วินาที', per: 60, max: 9 }, { of: 'น้ำ', big: 'ลิตร', small: 'มิลลิลิตร', per: 1000, max: 8 },
];
type Form = 'mixed' | 'small' | 'decimal';
/** One size written as "2 kg 45 g", "2,045 g" or "2.4 kg", with the size a careless reader sees. */
function measured(u: Measure, form: Form, value: number): Side & { misread?: number; slip?: string } {
  const big = Math.floor(value / u.per), extra = value % u.per, v = say(value), tenths = say(value / u.per);
  if (form === 'small') return { text: `${u.of} ${v} ${u.small}`, value, work: `${v} ${u.small} อยู่แล้ว` };
  if (form === 'decimal') {
    const read = { misread: big * 60 + (extra / 6) * 10, slip: `${tenths} ${u.big} ไม่ใช่ ${say(big)} ${u.big} ${say((extra / 6) * 10)} ${u.small} เพราะ 1 ${u.big} มี 60 ${u.small}` };
    return { text: `${u.of} ${tenths} ${u.big}`, value, work: `${tenths} × ${say(u.per)} = ${v} ${u.small}`, ...(u.per === 60 ? read : {}) };
  }
  const misread = u.per === 60 ? big * 100 + extra : (u.per === 1000 && extra < 100) || (u.per === 100 && extra < 10) ? big * u.per + extra * 10 : undefined;
  return { text: `${u.of} ${say(big)} ${u.big} ${say(extra)} ${u.small}`, value, work: `${say(big)} ${u.big} คือ ${say(big * u.per)} ${u.small} รวมกับ ${say(extra)} ได้ ${v} ${u.small}`, ...(misread === undefined ? {} : { misread, slip: `${say(big)} ${u.big} ${say(extra)} ${u.small} ไม่ใช่ ${say(misread)} ${u.small}` }) };
}
const LEFT: Readonly<Record<number, readonly number[]>> = { 1000: [5, 20, 25, 30, 40, 45, 50, 60, 75, 80, 200, 300, 400, 450, 500, 600, 750, 800], 100: [5, 8, 20, 25, 30, 40, 45, 50, 60, 75, 80], 60: [5, 10, 12, 15, 18, 20, 24, 25, 30, 35, 36, 40, 45, 48, 50], 10: [1, 2, 3, 4, 5, 6, 7, 8, 9] };
const units: Make = (rng, target) => {
  const u = rng.pick(MEASURES), [fa, fb] = rng.shuffle(['mixed', 'small', 'decimal']) as [Form, Form], big = rng.int(1, u.max);
  const size = (f: Form): number => big * u.per + (f === 'decimal' ? (rng.int(1, 9) * u.per) / 10 : rng.pick(LEFT[u.per] ?? []));
  const one = size(fa === 'decimal' || fb === 'decimal' ? 'decimal' : 'mixed'), a = measured(u, fa, target === 2 ? one : size(fa)), b = measured(u, fb, target === 2 ? one : size(fb));
  if (!near(a.value, b.value, 0.15)) return null;
  return known(a, b, {
    exact: a.value - b.value, unit: u.small, first: `แปลงเป็น${u.small}ทั้งสองข้าง 1 ${u.big} เท่ากับ ${say(u.per)} ${u.small}`, trap: `แปลงให้เป็นหน่วยเดียวกันก่อนเทียบ 1 ${u.big} มี ${say(u.per)} ${u.small}`,
    lure: (s) => (a.misread !== undefined && bySign(a.misread - b.value) === s ? a.slip : b.misread !== undefined && bySign(a.value - b.misread) === s ? b.slip : undefined),
  });
};

interface Goods { name: string; one: string; low: number; high: number }
const GOODS: readonly Goods[] = [
  { name: 'สมุด', one: 'เล่ม', low: 12, high: 45 }, { name: 'ปากกา', one: 'ด้าม', low: 7, high: 35 }, { name: 'แก้วน้ำ', one: 'ใบ', low: 25, high: 75 }, { name: 'ผ้าเช็ดมือ', one: 'ผืน', low: 15, high: 60 }, { name: 'น้ำผลไม้', one: 'กล่อง', low: 12, high: 30 },
  { name: 'ต้นกล้า', one: 'ต้น', low: 15, high: 80 }, { name: 'หลอดไฟ', one: 'หลอด', low: 35, high: 95 }, { name: 'สบู่', one: 'ก้อน', low: 12, high: 45 }, { name: 'ถุงเท้า', one: 'คู่', low: 20, high: 60 },
];
const times = (a: number, b: number): string => {
  const [big, small] = [Math.floor(b / 10) * 10, b % 10];
  return small === 0 || big === 0 || a % 10 === 0 ? `${say(a)} × ${say(b)} = ${say(a * b)}` : `${say(a)} × ${say(b)} = ${say(a * big)} + ${say(a * small)} = ${say(a * b)}`;
};
const product: Make = (rng, target) => {
  const [g, h] = rng.shuffle(GOODS) as [Goods, Goods], a = rng.int(6, 36), p = rng.int(g.low, g.high), c = rng.int(6, 36), d = target === 2 ? (a * p) / c : rng.int(h.low, h.high);
  if (!Number.isInteger(d) || d < h.low || d > h.high || a === c || p === d || !near(a * p, c * d, 0.1)) return null;
  const side = (x: Goods, k: number, price: number): Side => ({ text: `ราคารวมของ${x.name} ${say(k)} ${x.one} ${x.one}ละ ${say(price)} บาท`, value: k * price, work: `${times(k, price)} บาท` });
  return known(side(g, a, p), side(h, c, d), {
    exact: a / c - d / p, unit: 'บาท', trap: 'ชิ้นมากกว่าหรือราคาต่อชิ้นแพงกว่า ยังบอกยอดรวมไม่ได้ ต้องคูณกันก่อน',
    lure: (s) => { const [k, price, k2, price2] = s === 0 ? [a, p, c, d] : [c, d, a, p]; return k > k2 ? `ซื้อ ${say(k)} มากกว่า ${say(k2)} ก็จริง แต่ราคาต่อชิ้นคือ ${say(price)} กับ ${say(price2)}` : price > price2 ? `ราคาต่อชิ้น ${say(price)} แพงกว่า ${say(price2)} ก็จริง แต่ซื้อ ${say(k)} กับ ${say(k2)}` : undefined; },
  });
};

const fraction: Make = (rng, target) => {
  const b = rng.int(5, 24), d = rng.int(5, 24), a = rng.int(2, b - 1), c = target === 2 ? (a * d) / b : rng.int(2, d - 1);
  if (!Number.isInteger(c) || c < 2 || b === d || a === c || !near(a * d, c * b, 0.12)) return null;
  return known({ text: `${say(a)}/${say(b)}`, value: a * d, work: `ตัวบนของ ก คูณตัวล่างของ ข ${say(a)} × ${say(d)} = ${say(a * d)}` }, { text: `${say(c)}/${say(d)}`, value: c * b, work: `ตัวบนของ ข คูณตัวล่างของ ก ${say(c)} × ${say(b)} = ${say(c * b)}` }, {
    exact: a / b - c / d === 0 || a * d === c * b ? 0 : a / b - c / d, cross: true, first: 'คูณไขว้ แล้วเขียนผลคูณไว้ฝั่งของตัวบน', trap: 'เศษส่วนที่ตัวเลขใหญ่กว่าไม่ได้มีค่ามากกว่าเสมอไป ต้องคูณไขว้',
    lure: (s) => {
      const [x, y, u, v] = s === 0 ? [a, b, c, d] : [c, d, a, b];
      if (x > u && y > v) return `${say(x)} กับ ${say(y)} เป็นเลขที่ใหญ่กว่า ${say(u)} กับ ${say(v)} แต่เศษส่วนต้องดูตัวบนเทียบกับตัวล่าง`;
      return y < v ? `ตัวล่าง ${say(y)} น้อยกว่า ${say(v)} แปลว่าแต่ละส่วนใหญ่กว่า แต่มีแค่ ${say(x)} ส่วน` : undefined;
    },
  });
};

const MINUTES = [10, 12, 15, 20, 24, 30, 36, 40, 45, 50, 54, 70, 75, 80, 90, 100, 105, 120, 135, 150];
const hours = (t: number): string => { const g = gcd(t, 60); return t % 60 === 0 ? `${say(t / 60)} ชั่วโมง` : `${say(t / g)}/${say(60 / g)} ชั่วโมง`; };
const RIDES: readonly { who: string; low: number; high: number }[] = [{ who: 'รถยนต์วิ่ง', low: 8, high: 18 }, { who: 'รถไฟวิ่ง', low: 8, high: 16 }, { who: 'จักรยานยนต์วิ่ง', low: 6, high: 12 }, { who: 'รถโดยสารวิ่ง', low: 6, high: 16 }];
const distance: Make = (rng, target) => {
  const both = rng.chance(0.7), [r1, r2] = [rng.pick(RIDES), rng.pick(RIDES)], v = rng.int(r1.low, r1.high) * 5, t = rng.pick(MINUTES), w = rng.int(r2.low, r2.high) * 5, u = rng.pick(MINUTES), a = (v * t) / 60;
  const b = both ? (w * u) / 60 : target === 2 ? a : a + rng.pick([-8, -6, -5, -4, -3, -2, 2, 3, 4, 5, 6, 8]);
  if (!tidy(a, 0) || !tidy(b, 0) || b < 4 || v === w || t === u || !near(a, b, 0.2)) return null;
  const ride = (who: string, s: number, m: number): Side => ({ text: `ระยะทางที่${who}ด้วยความเร็ว ${say(s)} กม./ชม. นาน ${say(m)} นาที`, value: (s * m) / 60, work: `${say(m)} นาที คือ ${hours(m)} ได้ ${say(s)} × ${hours(m).replace(' ชั่วโมง', '')} = ${say((s * m) / 60)} กิโลเมตร` });
  const left = ride(r1.who, v, t), right = both ? ride(r2.who, w, u) : { text: `ระยะทาง ${say(b)} กิโลเมตร`, value: b, work: `${say(b)} กิโลเมตร อยู่แล้ว` }, turn = !both && rng.chance(0.5);
  return known(turn ? right : left, turn ? left : right, {
    exact: (turn ? -1 : 1) * (both ? v * t - w * u : v * t - 60 * b), unit: 'กิโลเมตร', trap: 'ความเร็วเป็นต่อชั่วโมง ต้องแปลงนาทีเป็นส่วนของชั่วโมงก่อนคูณ',
    lure: (s) => {
      if (!both) return (s === 0) === turn ? undefined : `ถ้าเอา ${say(v)} × ${say(t)} ตรง ๆ จะมากเกินจริง เพราะ ${say(t)} เป็นนาที`;
      const [x, m, y, n] = s === 0 ? [v, t, w, u] : [w, u, v, t];
      return x > y ? `${say(x)} กม./ชม. เร็วกว่าก็จริง แต่วิ่ง ${say(m)} นาที อีกคันวิ่ง ${say(n)} นาที` : m > n ? `วิ่งนานกว่า คือ ${say(m)} นาที ก็จริง แต่เร็ว ${say(x)} กม./ชม. อีกคันเร็ว ${say(y)}` : undefined;
    },
  });
};

/** `sizes`: packs as shops sell them. */
const PACKS: readonly (Goods & { sizes: readonly number[] })[] = [
  { name: 'สบู่', one: 'ก้อน', low: 11, high: 38, sizes: [2, 3, 4, 6, 8, 10, 12] }, { name: 'นม', one: 'กล่อง', low: 8, high: 22, sizes: [3, 4, 6, 12, 24, 36] }, { name: 'ทิชชู', one: 'ห่อ', low: 9, high: 32, sizes: [3, 4, 5, 6, 8, 10, 12] }, { name: 'บะหมี่', one: 'ซอง', low: 5, high: 16, sizes: [5, 6, 10, 12, 30] },
  { name: 'น้ำดื่ม', one: 'ขวด', low: 5, high: 16, sizes: [6, 12, 20, 24] }, { name: 'ถ่านไฟฉาย', one: 'ก้อน', low: 9, high: 35, sizes: [2, 4, 6, 8, 10, 12] }, { name: 'ไข่', one: 'ฟอง', low: 3, high: 8, sizes: [4, 6, 10, 12, 15, 30] },
];
const unitPrice: Make = (rng, target) => {
  const g = rng.pick(PACKS), m = rng.pick(g.sizes), n = rng.pick(g.sizes), p = Math.round(m * rng.int(g.low * 4, g.high * 4) / 4), q = target === 2 ? (p * n) / m : Math.round((p * n) / m) + rng.pick([-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6]);
  if (m === n || !Number.isInteger(q) || q < 10 || !near(p * n, q * m, 0.1)) return null;
  const pack = (k: number, price: number): string => `ราคาต่อ${g.one}ของ${g.name} เมื่อซื้อแพ็ก ${say(k)} ${g.one} ${say(price)} บาท`;
  return known({ text: pack(m, p), value: p * n, work: `ราคาของ ก คูณจำนวนของ ข ${times(p, n)}` }, { text: pack(n, q), value: q * m, work: `ราคาของ ข คูณจำนวนของ ก ${times(q, m)}` }, {
    exact: p * n === q * m ? 0 : p / m - q / n, cross: true, first: `ราคาต่อ${g.one}คือ ${say(p)}/${say(m)} กับ ${say(q)}/${say(n)} เทียบด้วยการคูณไขว้`, trap: `โจทย์ถามราคาต่อ${g.one} ไม่ใช่ราคาทั้งแพ็ก`,
    lure: (s) => { const [x, k, y] = s === 0 ? [p, m, q] : [q, n, p]; return x > y ? `ทั้งแพ็ก ${say(x)} บาท แพงกว่า ${say(y)} บาท ก็จริง แต่ได้ตั้ง ${say(k)} ${g.one}` : undefined; },
  });
};

const SALE = ['รองเท้า', 'กระเป๋า', 'พัดลม', 'เสื้อ', 'หม้อหุงข้าว', 'โต๊ะพับ', 'นาฬิกา', 'กระทะ'];
const discount: Make = (rng, target) => {
  const [g, h] = rng.shuffle(SALE) as [string, string], cut = (): number => rng.pick([5, 10, 15, 20, 25, 30, 40, 50]), off = (): number[] => (rng.chance(0.5) ? [cut()] : [cut(), rng.pick([5, 10, 20, 50])]);
  const [p, q, x, y] = [rng.int(4, 40) * 50, rng.int(4, 40) * 50, off(), off()], after = (n: number, cuts: number[]): number => cuts.reduce((v, c) => (v * (100 - c)) / 100, n), [a, b] = [after(p, x), after(q, y)];
  if (x.length + y.length === 2 || String(x) === String(y) || !Number.isInteger(a) || !Number.isInteger(b) || !Number.isInteger(after(p, x.slice(0, 1))) || !Number.isInteger(after(q, y.slice(0, 1))) || !near(a, b, 0.1) || bySign(a - b) !== target) return null;
  const side = (name: string, n: number, [c = 0, d]: number[]): Side => {
    const one = after(n, [c]), first = `ลด ${say(c)}% เหลือ ${say(100 - c)}% คือ ${say(n)} × ${say(100 - c)} ÷ 100 = ${say(one)}`;
    return d === undefined ? { text: `ราคา${name}หลังลด ${say(c)}% จาก ${say(n)} บาท`, value: one, work: `${first} บาท` }
      : { text: `ราคา${name}หลังลด ${say(c)}% จาก ${say(n)} บาท แล้วลดอีก ${say(d)}% จากราคาที่ลดแล้ว`, value: after(n, [c, d]), work: `${first} แล้วลดอีก ${say(d)}% ของ ${say(one)} คือลด ${say(one - after(n, [c, d]))} บาท เหลือ ${say(after(n, [c, d]))} บาท` };
  };
  return known(side(g, p, x), side(h, q, y), {
    exact: p * x.reduce((v, c) => v * (100 - c), 1) * 100 ** (2 - x.length) - q * y.reduce((v, c) => v * (100 - c), 1) * 100 ** (2 - y.length), unit: 'บาท', trap: 'ลดสองครั้ง ครั้งหลังคิดจากราคาที่ลดแล้ว เอาสองเปอร์เซ็นต์มาบวกกันไม่ได้',
    lure: (s) => {
      const [n, cuts, m, rest] = s === 0 ? [p, x, q, y] : [q, y, p, x], sum = (c: number[]): number => c.reduce((i, j) => i + j, 0);
      if (rest.length === 2 && (n * (100 - sum(cuts))) / 100 > (m * (100 - sum(rest))) / 100) return `อีกข้างลดสองครั้ง เอา ${rest.map(say).join(' + ')} = ${say(sum(rest))}% มาลดรวดเดียวจะลดมากเกินไป`;
      return n > m ? `ราคาตั้งต้น ${say(n)} บาท มากกว่า ${say(m)} บาท ก็จริง แต่ลดไม่เท่ากัน` : undefined;
    },
  });
};

// ---------- with an unknown ----------

/** c0 + c1·x + c2·x², over one common divisor. */
interface Expr { text: string; c: readonly [number, number, number]; over?: number }
interface Domain { text: string; lo: number; hi: number }
const at = (e: Expr, x: number): number => (e.c[0] + e.c[1] * x + e.c[2] * x * x) / (e.over ?? 1);
const term = (k: number, v: string): string => (k === 1 ? v : k === -1 ? `−${v}` : `${say(k)}${v}`);
/** "x² + 6x − 9" */
export function polynomial(c: readonly [number, number, number]): string {
  const parts = [[c[2], 'x²'], [c[1], 'x'], [c[0], '']] as const;
  return parts.filter(([k]) => k !== 0).map(([k, v], i) => { const size = v === '' ? say(Math.abs(k)) : term(Math.abs(k), v); return i === 0 ? (k < 0 ? `−${size}` : size) : `${k < 0 ? '−' : '+'} ${size}`; }).join(' ') || '0';
}
const toVerdict = (least: number, most: number): Verdict => (least > 0 ? 0 : most < 0 ? 1 : least === 0 && most === 0 ? 2 : 3);
/** Least and largest value of d over the whole numbers of the domain, by algebra: the ends, the turning point and where it runs off to. */
export function rangeOf(d: readonly [number, number, number], { lo, hi }: Pick<Domain, 'lo' | 'hi'>): [number, number] {
  const value = (x: number): number => d[0] + d[1] * x + d[2] * x * x, away = (up: boolean): number => (d[2] !== 0 ? Math.sign(d[2]) * Infinity : d[1] !== 0 ? Math.sign(d[1]) * (up ? Infinity : -Infinity) : d[0]);
  const turn = d[2] === 0 ? [] : [Math.floor(-d[1] / (2 * d[2])), Math.ceil(-d[1] / (2 * d[2]))].filter((x) => x >= lo && x <= hi).map(value);
  const all = [Number.isFinite(lo) ? value(lo) : away(false), Number.isFinite(hi) ? value(hi) : away(true), ...turn];
  return [Math.min(...all), Math.max(...all)];
}
/** The verdict over every allowed whole number up to 400 away from the ends. */
function tryAll(a: Expr, b: Expr, d: Domain): Verdict {
  const from = Number.isFinite(d.lo) ? d.lo : Math.min(d.hi, 0) - 400, to = Number.isFinite(d.hi) ? d.hi : Math.max(d.lo, 0) + 400, seen = new Set<number>();
  for (let x = from; x <= to; x++) seen.add(Math.sign(Math.round((at(a, x) - at(b, x)) * 1e6)));
  return seen.size > 1 ? 3 : bySign([...seen][0] ?? 0);
}
const whole = (text: string): string => `x เป็นจำนวนเต็ม${text}`;
const from = (rng: Rng, lo: number): Domain => ({ text: rng.chance(0.5) ? whole(`ที่ไม่น้อยกว่า ${say(lo)}`) : whole(`ที่มากกว่า ${say(lo - 1)}`), lo, hi: Infinity });
const between = (lo: number, hi: number): Domain => ({ text: whole(`ตั้งแต่ ${say(lo)} ถึง ${say(hi)}`), lo, hi });
const POSITIVE: Domain = { text: whole('บวก'), lo: 1, hi: Infinity }, NEGATIVE: Domain = { text: whole('ลบ'), lo: -Infinity, hi: -1 }, ANY: Domain = { text: whole(' เป็นบวก เป็น 0 หรือติดลบก็ได้'), lo: -Infinity, hi: Infinity };
const sample = (d: Domain, step = 1): number[] => {
  const base = Number.isFinite(d.lo) ? d.lo : Number.isFinite(d.hi) ? d.hi : 0, way = Number.isFinite(d.lo) || !Number.isFinite(d.hi) ? 1 : -1, first = way > 0 ? Math.ceil(base / step) * step : Math.floor(base / step) * step;
  const reach = [0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 30, 50, 100, 200].flatMap((k) => [first + way * k * step, ...(Number.isFinite(d.lo) || Number.isFinite(d.hi) ? [] : [-k * step])]);
  return [...new Set([...reach, ...(Number.isFinite(d.hi) && Number.isFinite(d.lo) ? [d.hi] : [])])].filter((x) => x >= d.lo && x <= d.hi);
};

/** Reasons that quote a value of x, shared by every comparison with one unknown. */
function unknown(a: Expr, b: Expr, d: Domain, o: { work: string[]; because: string; last?: string; trap: string; step?: number }): Comparison | null {
  const over = (a.over ?? 1) * (b.over ?? 1), diff = [0, 1, 2].map((i) => (a.c[i] ?? 0) * (b.over ?? 1) - (b.c[i] ?? 0) * (a.over ?? 1)) as [number, number, number];
  if (over <= 0) return null;
  const key = toVerdict(...rangeOf(diff, d)), again = tryAll(a, b, d), xs = sample(d, o.step).filter((x) => [at(a, x), at(b, x)].every((v) => tidy(v, 0)));
  const sign = (x: number): Verdict => bySign(at(a, x) - at(b, x)), [first, second = first] = xs;
  if (first === undefined || second === undefined || xs.length < 3) return null;
  const show = (x: number, brief = false): string => `x = ${say(x)} ${brief ? '' : 'ได้ '}ก ${say(at(a, x))} ข ${say(at(b, x))}`, said = (v: Verdict): string => (v === 2 ? 'เท่ากัน' : `${SIDE[v as 0 | 1]} มากกว่า`);
  if (key !== 3) return { given: d.text, a: a.text, b: b.text, key, again, trap: o.trap, steps: [...o.work, `${o.last ?? o.because} ดังนั้น${key === 2 ? 'เท่ากันเสมอ' : ` ${said(key)}เสมอ`}`],
    why: (wrong) => (wrong === 3 ? `มี x ไม่ได้แปลว่าสรุปไม่ได้ ${o.because}` : wrong === 2 ? `ลอง ${show(second)} ยังไม่เท่ากัน` : `ลอง ${show(wrong === 0 ? first : second)} ${key === 2 ? 'เท่ากัน ค่าอื่นก็เท่ากันแบบนี้' : `${said(key)} ค่าอื่นก็ได้แบบเดียวกัน`}`) };
  // Two values of x that the question allows and that disagree, the first as close to the end as possible.
  const one = first, two = xs.find((x) => sign(x) < 2 && sign(one) < 2 && sign(x) !== sign(one)) ?? xs.find((x) => sign(x) !== sign(one));
  if (two === undefined) return null;
  return { given: d.text, a: a.text, b: b.text, key, again, trap: o.trap,
    steps: [...o.work, `ลอง ${show(one)} รอบนี้${said(sign(one)) === 'เท่ากัน' ? '' : ' '}${said(sign(one))}`, `ลอง ${show(two)} รอบนี้${said(sign(two)) === 'เท่ากัน' ? '' : ' '}${said(sign(two))}`, 'โจทย์ยอมทั้งสองค่า แต่ผลไม่เหมือนกัน จึงสรุปไม่ได้'],
    why: (wrong) => {
      const yes = xs.find((x) => sign(x) === wrong), no = wrong === 2 ? (sign(two) === 2 ? one : two) : xs.find((x) => sign(x) === 1 - wrong) ?? xs.find((x) => sign(x) === 2) ?? one;
      return yes === undefined ? `ลอง ${show(one)} แล้วลอง ${show(two)} ไม่มีครั้งไหนที่${wrong === 2 ? 'เท่ากัน' : ` ${said(wrong)}`}` : `จริงแค่บางค่า ${show(yes, true)} ${said(wrong)} แต่ ${show(no, true)} ${said(sign(no))}`;
    } };
}

/** What is left after the same things are taken off both sides, and why the result holds over the whole domain. */
function settle(a: Expr, b: Expr, d: Domain): { work: string[]; because: string; last?: string } {
  const c = [0, 1, 2].map((i) => Math.min(a.c[i] ?? 0, b.c[i] ?? 0)) as [number, number, number], left = a.c.map((v, i) => v - (c[i] ?? 0)) as [number, number, number], right = b.c.map((v, i) => v - (c[i] ?? 0)) as [number, number, number];
  const off = [...(c[2] !== 0 ? [`ลบ ${polynomial([0, 0, c[2]])}`] : []), ...(c[1] > 0 ? [`ลบ ${term(c[1], 'x')}`] : c[1] < 0 ? [`บวก ${term(-c[1], 'x')}`] : []), ...(c[0] > 0 ? [`ลบ ${say(c[0])}`] : c[0] < 0 ? [`บวก ${say(-c[0])}`] : [])];
  const same = polynomial(a.c) === polynomial(b.c), rest = `เหลือ ก ${polynomial(left)} ข ${polynomial(right)}`;
  const open = [a, b].flatMap((e, i) => (e.text === polynomial(e.c) ? [] : [`${SIDE[i as 0 | 1]} ${e.text} = ${polynomial(e.c)}`])), opened = open.length === 0 ? [] : [`${[a, b].some((e) => e.text.includes('(')) ? 'คูณออกมา' : 'รวม x เข้าด้วยกัน'} ${open.join(' และ ')}`];
  if (same) return { work: opened, because: `จัดรูปแล้วสองข้างเป็น ${polynomial(a.c)} เหมือนกัน` };
  const work = [...opened, ...(off.length === 0 ? [] : [`${off.join(' แล้ว')} ทั้งสองข้าง ${rest}`])], slope = left[1] - right[1];
  if (slope === 0) return { work, because: `ตัดของที่เหมือนกันออกแล้ว${rest} ไม่มี x เหลือ ผลจึงไม่เปลี่ยน`, last: 'ไม่มี x เหลือแล้ว ผลจึงไม่เปลี่ยน' };
  // The difference moves one way only, so the end of the domain nearest to a draw settles it.
  const gapAt = (x: number): number => left[0] - right[0] + slope * x, ends = [d.lo, d.hi].filter(Number.isFinite), [near0 = 0] = ends.toSorted((x, y) => Math.abs(gapAt(x)) - Math.abs(gapAt(y)));
  const put = (e: readonly [number, number, number]): string => say(e[0] + e[1] * near0);
  return { work, because: `${near0 === d.lo ? 'x น้อยที่สุด' : 'x มากที่สุด'}คือ ${say(near0)} ตอนนั้น ก เหลือ ${put(left)} ข เหลือ ${put(right)} ${near0 === d.lo ? 'x ยิ่งมาก' : 'x ยิ่งน้อย'} สองข้างยิ่งห่างกัน` };
}

/** One side written in another way: a bracket, or x in two places. */
function written(rng: Rng, k: number, c: number): string {
  const plain = polynomial([c, k, 0]), forms = [plain];
  for (const m of [2, 3, 4, 5]) if (k === m && c !== 0 && c % m === 0) forms.push(`${say(m)}(${polynomial([c / m, 1, 0])})`, `${say(m)}(${polynomial([c / m, 1, 0])})`);
  if (k >= 3 && c > 0) { const part = rng.int(1, k - 1); forms.push(`${term(part, 'x')} + ${say(c)} + ${term(k - part, 'x')}`); }
  return rng.pick(forms);
}
const variable: Make = (rng, target) => {
  const same = target === 2 || rng.chance(target === 3 ? 0 : 0.35), k = rng.int(2, 6), m = same ? k : rng.int(1, 6), c = rng.int(-12, 15), e = target === 2 ? c : rng.int(-12, 15);
  const lo = rng.int(0, 12), d = rng.pick([POSITIVE, from(rng, lo), from(rng, lo), from(rng, lo), between(Math.max(1, lo), lo + rng.int(5, 12))]);
  if (!same && m === k) return null;
  const a: Expr = { text: written(rng, k, c), c: [c, k, 0] }, b: Expr = { text: written(rng, m, e), c: [e, m, 0] };
  if (a.text === b.text || (target === 2 && ![a, b].some((x) => x.text.includes('('))) || Math.abs(c - e) > 14) return null;
  // The balance point lies close to the start of the domain, inside it or just outside.
  const even = same ? d.lo : (e - c) / (k - m);
  if (even < d.lo - 4 || even > Math.min(d.lo + 9, d.hi + 4)) return null;
  return unknown(a, b, d, { ...settle(a, b, d), trap: 'เห็น x อย่าเพิ่งตอบว่าสรุปไม่ได้ ตัดของที่เหมือนกันออก แล้วลองค่าริมที่โจทย์ยอมก่อน' });
};

const ZERO: Domain = { text: whole('ที่ไม่น้อยกว่า 0'), lo: 0, hi: Infinity };
const part: Make = (rng, target) => {
  const b = rng.int(2, 9), d = rng.int(2, 12), a = rng.int(1, b - 1), c = target === 2 ? (a * d) / b : rng.int(1, d - 1), domain = rng.pick(target === 3 ? [ZERO, ANY, ZERO, ANY, between(-d, 2 * d)] : target === 2 ? [POSITIVE, NEGATIVE, ZERO, ANY] : [POSITIVE, NEGATIVE]);
  if (!Number.isInteger(c) || b === d || gcd(a, b) !== 1 && target !== 2 || !near(a * d, c * b, 0.4)) return null;
  const say2 = (p: number, q: number): string => `${term(p, 'x')}/${say(q)}`, [p, q] = [a * d, c * b], big: 0 | 1 = p > q ? 0 : 1, step = (b * d) / gcd(b, d);
  const lines = [`ตัวคูณของ x คือ ${say(a)}/${say(b)} กับ ${say(c)}/${say(d)} คูณไขว้ได้ ${say(p)} กับ ${say(q)} ${p === q ? 'เท่ากัน' : `ตัวคูณของ ${SIDE[big]} จึงมากกว่า`}`];
  const because = p === q ? `${say(a)}/${say(b)} กับ ${say(c)}/${say(d)} เป็นเศษส่วนเดียวกัน คูณ x ตัวเดียวกันจึงได้เท่ากัน` : domain === NEGATIVE ? `x ติดลบ ข้างที่ตัวคูณมากกว่าคือ ${SIDE[big]} จึงติดลบมากกว่า เช่น x = ${say(-step)} ได้ ก ${say((-step * a) / b)} ข ${say((-step * c) / d)}` : `x เป็นบวก ข้างที่ตัวคูณมากกว่าคือ ${SIDE[big]} จึงมากกว่า เช่น x = ${say(step)} ได้ ก ${say((step * a) / b)} ข ${say((step * c) / d)}`;
  return unknown({ text: say2(a, b), c: [0, a, 0], over: b }, { text: say2(c, d), c: [0, c, 0], over: d }, domain, { work: lines, because, step, trap: 'ดูก่อนว่า x เป็น 0 หรือติดลบได้ไหม เป็น 0 สองข้างเท่ากัน ติดลบแล้วผลกลับข้าง' });
};

const squared = (c: number): string => `(${polynomial([c, 1, 0])})²`;
type Shape = 'open' | 'middle' | 'two' | 'pair' | 'times';
const shapes = (kinds: readonly Shape[]): Make => (rng, target) => {
  const c = rng.int(1, 9) * (rng.chance(0.3) ? -1 : 1), kind = rng.pick(kinds), size = Math.abs(c), lo = rng.int(0, 6);
  const d = rng.pick([POSITIVE, ZERO, NEGATIVE, ANY, from(rng, lo + 1), between(1, rng.int(6, 12))]), other = rng.int(1, 9) * (rng.chance(0.3) ? -1 : 1), add = target === 2 ? 0 : rng.pick([-5, -4, -3, -2, -1, 0, 0, 1, 2, 3, 4, 5, size]);
  const full = [c * c, 2 * c, 1] as const, left: Expr = { text: squared(c), c: full };
  const made = ((): [Expr, Expr] | null => {
    const poly = (p: readonly [number, number, number]): Expr => ({ text: polynomial(p), c: p });
    if (kind === 'open') return [left, poly([c * c + add, 0, 1])];
    if (kind === 'middle') return [left, poly([c * c + add, target === 2 ? 2 * c : rng.pick([2 * c, 2 * c, c, 3 * c]), 1])];
    if (kind === 'pair') return [{ text: `(x + ${say(size)})(x − ${say(size)})`, c: [-c * c, 0, 1] }, poly([-c * c + add, 0, 1])];
    if (kind === 'two') return [left, { text: squared(other), c: [other * other, 2 * other, 1] }];
    return null;
  })();
  const flip = rng.chance(0.5);
  if (kind === 'times') {
    // x² against kx: below k the product wins, at k they meet.
    const k = rng.int(2, 15), dom = rng.pick([from(rng, k + 1), from(rng, k), from(rng, Math.max(1, k - 1)), between(1, k - 1), between(1, k), between(1, k + 3), POSITIVE, NEGATIVE, between(k + 1, 2 * k + 2)]);
    if (dom.hi < dom.lo + 2) return null;
    const p: Expr = { text: 'x²', c: [0, 0, 1] }, q: Expr = { text: term(k, 'x'), c: [0, k, 0] };
    const because = dom === NEGATIVE ? `x ติดลบ x² เป็นบวกเสมอ ส่วน ${term(k, 'x')} ติดลบ` : `x² คือ x × x ส่วน ${term(k, 'x')} คือ ${say(k)} × x จึงเทียบแค่ x กับ ${say(k)} และโจทย์ให้ x ${dom.lo > k ? `มากกว่า ${say(k)}` : `น้อยกว่า ${say(k)}`}เสมอ`;
    return unknown(flip ? q : p, flip ? p : q, dom, { work: dom === NEGATIVE ? ['เลขติดลบคูณเลขติดลบได้บวก'] : [`เอา x ที่คูณอยู่ออกข้างละตัว เหลือ x กับ ${say(k)}`], because, trap: `ดูว่า x เท่ากับ ${say(k)} หรือข้าม ${say(k)} ไปอีกฝั่งได้ไหม` });
  }
  if (made === null || made[0].text === made[1].text) return null;
  const [a, b] = flip ? [made[1], made[0]] : made;
  return unknown(a, b, d, { ...settle(a, b, d), trap: kind === 'pair' ? '(x + a)(x − a) คูณแล้ว x ตัวกลางหักกันหมด' : '(x + a)² มีพจน์กลาง 2ax ด้วย อย่าลืม และดูว่า x เป็น 0 หรือติดลบได้ไหม' });
};

/** A squared bracket: (x + 3)² against x² + 9, against its own middle term, or against another bracket. */
const square = shapes(['open', 'open', 'middle', 'two']);
/** Products that are not a squared bracket: (x + 3)(x − 3), and x² against 5x. */
const otherProduct = shapes(['pair', 'times']);

interface Scene { noun: string; what: (who: string) => string; unit: string; lowest: string; add: (n: number) => string; amount: readonly number[] }
const SCENES: readonly Scene[] = [
  { noun: 'มีเงิน', what: (w) => `เงินทั้งหมดของ${w}`, unit: 'บาท', lowest: 'ทุกคนมีเงินเป็นจำนวนเต็มบาท', add: (n) => `เมื่อได้เพิ่มอีก ${say(n)} บาท`, amount: [10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80] },
  { noun: 'มีแต้มสะสม', what: (w) => `แต้มทั้งหมดของ${w}`, unit: 'แต้ม', lowest: 'แต้มเป็นจำนวนเต็ม', add: (n) => `เมื่อได้เพิ่มอีก ${say(n)} แต้ม`, amount: [5, 8, 10, 12, 15, 18, 20, 25, 30, 35, 40] },
  { noun: 'สอบได้', what: (w) => `คะแนนสอบของ${w}`, unit: 'คะแนน', lowest: 'คะแนนเป็นจำนวนเต็ม', add: (n) => `รวมกับคะแนนเก็บ ${say(n)} คะแนน`, amount: [5, 8, 10, 12, 14, 15, 16, 18, 20, 22, 24, 25] },
  { noun: 'อ่านหนังสือไปแล้ว', what: (w) => `จำนวนหน้าที่${w}อ่านแล้วทั้งหมด`, unit: 'หน้า', lowest: 'นับเป็นหน้าเต็ม', add: (n) => `เมื่ออ่านต่ออีก ${say(n)} หน้า`, amount: [5, 8, 10, 12, 15, 18, 20, 24, 25, 30, 32] },
  { noun: 'เดินไปแล้ว', what: (w) => `ระยะทางทั้งหมดที่${w}เดิน`, unit: 'เมตร', lowest: 'ระยะเป็นจำนวนเต็มเมตร', add: (n) => `เมื่อเดินต่ออีก ${say(n)} เมตร`, amount: [50, 60, 80, 100, 120, 150, 180, 200, 250, 300] },
  { noun: 'เก็บมะม่วงได้', what: (w) => `จำนวนมะม่วงทั้งหมดของ${w}`, unit: 'ผล', lowest: 'นับเป็นผลเต็ม', add: (n) => `เมื่อเก็บเพิ่มอีก ${say(n)} ผล`, amount: [4, 5, 6, 8, 10, 12, 14, 15, 18, 20, 24] },
];
const PEOPLE = ['นิด', 'แดง', 'เมย์', 'ก้อย', 'เอก', 'มาลี', 'เจน', 'ฝน'];
interface Lead { text: string; lo: number; hi: number }
/** Two people, one known to have more: by so much, by some, by at most or by at least so much. */
const order: Make = (rng) => {
  const s = rng.pick(SCENES), [p, q] = rng.shuffle(PEOPLE) as [string, string], n = rng.pick(s.amount), [x, y] = [rng.pick(s.amount), rng.pick(s.amount)], u = s.unit;
  const lead: Lead = rng.pick([
    { text: `มากกว่า${q} ${say(n)} ${u}`, lo: n, hi: n }, { text: `มากกว่า${q} ${say(n)} ${u}`, lo: n, hi: n }, { text: `มากกว่า${q} แต่ไม่รู้ว่ามากกว่ากี่${u}`, lo: 1, hi: Infinity },
    { text: `มากกว่า${q} แต่มากกว่าไม่เกิน ${say(n)} ${u}`, lo: 1, hi: n }, { text: `มากกว่า${q}อย่างน้อย ${say(n)} ${u}`, lo: n, hi: Infinity },
  ]);
  const [least, most] = [lead.lo + x - y, lead.hi + x - y], key0 = toVerdict(least, most);
  if (x === y && rng.chance(0.8)) return null;
  if (lead.lo !== lead.hi && [least, most].some((v) => Math.abs(v) === 1) && key0 === 3 || Math.abs(least) > 60 && lead.hi === Infinity || s.amount.every((v) => v < Math.abs(y - x))) return null;
  const turn = rng.chance(0.5), flipped = (v: Verdict): Verdict => (turn && v < 2 ? (1 - v) as Verdict : v), key = flipped(key0), P = turn ? 'ข' : 'ก', Q = turn ? 'ก' : 'ข';
  // Second route: hand out every whole amount and look.
  const signs = new Set<number>(); for (let b = 1; b <= 12; b++) for (let more = lead.lo; more <= Math.min(lead.hi, lead.lo + 400); more++) signs.add(Math.sign(b + more + x - (b + y)));
  const again = flipped(signs.size > 1 ? 3 : bySign([...signs][0] ?? 0)), base = rng.pick(s.amount) * 2;
  const shown = (more: number, b = base): string => { const v = [b + more + x, b + y]; return `สมมติ${q} ${say(b)} ${p} ${say(b + more)} จะได้ ก ${say(v[turn ? 1 : 0] ?? 0)} ข ${say(v[turn ? 0 : 1] ?? 0)}`; };
  const result = (more: number): string => { const v = flipped(bySign(more + x - y)); return v === 2 ? 'เท่ากัน' : `${SIDE[v as 0 | 1]} มากกว่า`; };
  const extra = y - x, small = lead.lo, large = lead.hi === Infinity ? Math.max(extra, small) + 10 : lead.hi;
  const start = `เดิม${p}มากกว่า${q}อยู่${lead.lo === lead.hi ? ` ${say(n)}` : lead.hi !== Infinity ? ` 1 ถึง ${say(n)}` : `อย่างน้อย ${say(lead.lo)}`}`;
  const added = extra > 0 ? `ส่วน${q}ได้เพิ่มมากกว่า${p} ${say(y)} − ${say(x)} = ${say(extra)}` : extra < 0 ? `${p}ยังได้เพิ่มมากกว่า${q}อีก ${say(x)} − ${say(y)} = ${say(-extra)}` : `ทั้งสองคนได้เพิ่มเท่ากันคือ ${say(x)}`;
  const last = key0 === 3 ? `เดิม${p}อาจมากกว่าอยู่ ${say(small)} หรือ ${say(large)} ก็ได้ ผลไม่เหมือนกัน จึงสรุปไม่ได้` : key0 === 2 ? `มากกว่าอยู่เดิม ${say(n)} กับที่ได้เพิ่มมากกว่า ${say(extra)} หักกันพอดี จึงเท่ากัน` : key0 === 0 ? (extra > 0 ? `ที่${q}ได้เพิ่มมากกว่า ${say(extra)} ยังไม่ถึงที่${p}มากกว่าอยู่เดิม ดังนั้น ${P} มากกว่า` : `${p}มากกว่าอยู่เดิม และไม่ได้เพิ่มน้อยกว่า${q} ดังนั้น ${P} มากกว่า`) : `ที่${q}ได้เพิ่มมากกว่า ${say(extra)} เกินกว่าที่${p}มากกว่าอยู่เดิม ดังนั้น ${Q} มากกว่า`;
  return {
    given: `${p}${s.noun}${lead.text} (${s.lowest})`, a: turn ? `${s.what(q)} ${s.add(y)}` : `${s.what(p)} ${s.add(x)}`, b: turn ? `${s.what(p)} ${s.add(x)}` : `${s.what(q)} ${s.add(y)}`, key, again,
    steps: [start, added, ...(key0 === 3 ? [`${shown(small)} ${result(small)}`, `${shown(large)} ${result(large)}`] : [`ลองเลขดู ${shown(small)}`]), last], trap: 'ไม่รู้ว่าแต่ละคนมีเท่าไรก็อาจตอบได้ ให้เทียบที่มากกว่าอยู่เดิมกับที่ได้เพิ่มมากกว่า',
    why: (wrong) => {
      if (wrong === 3) return `ไม่รู้จำนวนจริงก็เทียบได้ ${start} ${added} ผลจึงเป็นแบบเดียวทุกครั้ง`;
      const tries = [...new Set([small, large])].filter((v) => flipped(bySign(v + x - y)) !== wrong), m = (wrong === 2 ? tries.at(-1) : tries[0]) ?? small, b = wrong === 1 || key0 === 3 ? base : base + 10;
      return `${shown(m, b)} ${result(m)}${key0 === 3 ? ` ซึ่งโจทย์ยอม จึงตอบว่า${wrong === 2 ? 'เท่ากัน' : ` ${SIDE[wrong]} มากกว่า`}เสมอไม่ได้` : wrong === 2 ? ' ไม่เท่ากัน' : key0 === 2 ? ` ไม่ใช่ ${SIDE[wrong]} มากกว่า` : ''}`;
    },
  };
};

/** Two unknown whole numbers of which one is larger, each multiplied and added to. */
const multiples: Make = (rng, target) => {
  const m = rng.int(1, 5), n = target === 2 ? m : rng.int(1, 5), gap = rng.int(1, 9), p = rng.int(0, 20), q = target === 2 ? p + m * gap : rng.int(0, 30), exact = target === 2 || rng.chance(0.5), low = rng.pick([1, 1, rng.int(2, 8)]);
  if (m === 1 && n === 1 || p === 0 && q === 0 && m === n) return null;
  const hi = exact ? gap : Infinity, lo = exact ? gap : 1, value = (b: number, g: number): number => m * (b + g) + p - n * b - q;
  // By algebra: (m − n)b + m·gap + p − q is a straight line in both unknowns, so its ends decide.
  const least = m < n ? -Infinity : value(low, lo), most = m > n || hi === Infinity ? Infinity : value(low, hi);
  const key0 = toVerdict(least, most), signs = new Set<number>();
  for (let b = low; b <= low + 150; b++) for (let g = lo; g <= Math.min(hi, 150); g++) signs.add(Math.sign(value(b, g)));
  const again0: Verdict = signs.size > 1 ? 3 : bySign([...signs][0] ?? 0), turn = rng.chance(0.5), flipped = (v: Verdict): Verdict => (turn && v < 2 ? (1 - v) as Verdict : v);
  if (key0 !== 3 && key0 !== 2 && Math.abs(value(low, lo)) > 14) return null;
  const left = `${term(m, 'a')}${p === 0 ? '' : ` + ${say(p)}`}`, right = `${term(n, 'b')}${q === 0 ? '' : ` + ${say(q)}`}`, [P, Q] = turn ? ['ข', 'ก'] as const : ['ก', 'ข'] as const;
  const show = (b: number, g: number): string => { const v = [say(m * (b + g) + p), say(n * b + q)]; return `a = ${say(b + g)} b = ${say(b)} ได้ ก ${v[turn ? 1 : 0] ?? ''} ข ${v[turn ? 0 : 1] ?? ''}`; }, result = (b: number, g: number): string => { const v = flipped(bySign(value(b, g))); return v === 2 ? 'เท่ากัน' : `${SIDE[v as 0 | 1]} มากกว่า`; };
  const grid = [0, 1, 2, 3, 5, 8, 10, 15, 20, 30, 50, 100].flatMap((i) => (exact ? [gap] : [1, 2, 5, 10, 20, 40]).map((g): [number, number] => [low + i, g])), first: [number, number] = [low, lo];
  const other = grid.find(([b, g]) => Math.sign(value(b, g)) !== Math.sign(value(...first)));
  if (key0 === 3 && other === undefined) return null;
  const gaps = (v: number): string => (v > 0 ? `${P} มากกว่าอยู่ ${say(v)}` : `${Q} มากกว่าอยู่ ${say(-v)}`), start = value(...first);
  const swap = exact ? `a มากกว่า b อยู่ ${say(gap)} จึงแทน a ด้วย b + ${say(gap)} ได้ ${left} = ${term(m, 'b')} + ${say(m * gap + p)}` : `a มากกว่า b อย่างน้อย 1 ค่าที่เล็กที่สุดคือ b = ${say(low)} a = ${say(low + 1)}`;
  const because = key0 === 2 ? `แทนแล้วสองข้างเป็น ${right} เหมือนกัน` : m === n && exact ? `ตัด ${term(m, 'b')} ออกทั้งสองข้าง เหลือ ${say(m * gap + p)} กับ ${say(q)} ไม่มีตัวไม่รู้ค่าเหลือ` : m > n || !exact && m === n ? `ตอนค่าเล็กที่สุด ${gaps(start)} พอ a และ b มากขึ้น ฝั่ง ${P} เพิ่มเร็วกว่าหรือเท่ากัน ผลจึงไม่กลับข้าง` : `ตอนค่าเล็กที่สุด ${gaps(start)} พอ b มากขึ้น ฝั่ง ${Q} เพิ่มเร็วกว่า ผลจึงไม่กลับข้าง`;
  const second: [number, number] = [low + 3, exact ? gap : 2];
  return {
    given: `a และ b เป็นจำนวนเต็ม${low === 1 ? 'บวก' : `ที่ไม่น้อยกว่า ${say(low)}`} และ a มากกว่า b${exact ? ` อยู่ ${say(gap)}` : ''}`, a: turn ? right : left, b: turn ? left : right, key: flipped(key0), again: flipped(again0), trap: 'a มากกว่า b ไม่ได้แปลว่าข้างที่มี a มากกว่าเสมอ ดูตัวคูณและเลขที่บวกด้วย',
    steps: [swap, ...(key0 === 3 && other !== undefined ? [`ลอง ${show(...first)} ${result(...first)}`, `ลอง ${show(...other)} ${result(...other)}`, 'โจทย์ยอมทั้งสองชุด แต่ผลไม่เหมือนกัน จึงสรุปไม่ได้'] : [`ลอง ${show(...first)}`, `${because} ดังนั้น${key0 === 2 ? 'เท่ากันเสมอ' : ` ${SIDE[flipped(key0) as 0 | 1]} มากกว่าเสมอ`}`])],
    why: (wrong) => {
      if (wrong === 3) return `มี a กับ b ก็ยังตอบได้ ${because}`;
      const no = grid.find(([b, g]) => flipped(bySign(value(b, g))) !== wrong && (key0 !== 2 || (wrong === 0) === (b === low))) ?? second;
      return `ลอง ${show(...no)} ${result(...no)}${key0 === 3 ? ' ซึ่งโจทย์ยอม' : wrong === 2 ? ' ไม่เท่ากัน' : ''} จึงตอบว่า${wrong === 2 ? 'เท่ากัน' : ` ${SIDE[wrong]} มากกว่า`}ไม่ได้`;
    },
  };
};

/** Every set of r different whole numbers from 1 up that adds up to `total` and leaves out `used`. */
export function setsOf(r: number, total: number, used: readonly number[], least = 1): number[][] {
  if (r === 1) return total >= least && !used.includes(total) ? [[total]] : [];
  const out: number[][] = [];
  for (let v = least; r * v + (r * (r - 1)) / 2 <= total; v++) if (!used.includes(v)) for (const rest of setsOf(r - 1, total - v, used, v + 1)) out.push([v, ...rest]);
  return out;
}
interface Group { given: (n: number, avg: string) => string; one: string; has: string; most: string; least: string; rest: string; sum: string; unit: string }
const GROUPS: readonly Group[] = [
  { given: (n, avg) => `จำนวนเต็มบวก ${say(n)} จำนวนที่ไม่ซ้ำกัน มีค่าเฉลี่ย ${avg}`, one: 'จำนวน', has: 'คือ', most: 'จำนวนที่มากที่สุด', least: 'จำนวนที่น้อยที่สุด', rest: 'จำนวนที่เหลือ', sum: 'ผลรวมของอีก 2 จำนวนที่เหลือ', unit: '' },
  { given: (n, avg) => `ส้ม ${say(n)} กอง เฉลี่ยกองละ ${avg} ทุกกองมีส้ม และแต่ละกองมีจำนวนส้มไม่เท่ากัน`, one: 'กอง', has: 'มี', most: 'จำนวนส้มของกองที่มากที่สุด', least: 'จำนวนส้มของกองที่น้อยที่สุด', rest: 'จำนวนส้มของกองที่เหลือ', sum: 'จำนวนส้มของอีก 2 กองรวมกัน', unit: ' ผล' },
  { given: (n, avg) => `เพื่อน ${say(n)} คนมีเงินเฉลี่ยคนละ ${avg} ทุกคนมีเงินอย่างน้อย 1 บาท เป็นจำนวนเต็มบาท และแต่ละคนมีเงินไม่เท่ากัน`, one: 'คน', has: 'มี', most: 'เงินของคนที่มีมากที่สุด', least: 'เงินของคนที่มีน้อยที่สุด', rest: 'เงินของคนที่เหลือ', sum: 'เงินของอีก 2 คนรวมกัน', unit: ' บาท' },
  { given: (n, avg) => `ห้อง ${say(n)} ห้องมีเก้าอี้เฉลี่ยห้องละ ${avg} ทุกห้องมีเก้าอี้ และแต่ละห้องมีจำนวนเก้าอี้ไม่เท่ากัน`, one: 'ห้อง', has: 'มี', most: 'จำนวนเก้าอี้ของห้องที่มากที่สุด', least: 'จำนวนเก้าอี้ของห้องที่น้อยที่สุด', rest: 'จำนวนเก้าอี้ของห้องที่เหลือ', sum: 'จำนวนเก้าอี้ของอีก 2 ห้องรวมกัน', unit: ' ตัว' },
];
const averageUnknown: Make = (rng, target) => {
  const g = rng.pick(GROUPS), n = rng.int(3, 4), avg = rng.int(6, 24), total = n * avg, ask = rng.pick(target === 2 ? ['sum', 'rest'] as const : target === 3 ? ['most', 'least'] as const : ['sum', 'rest', 'most', 'least'] as const), u = g.unit, sum = (v: readonly number[]): number => v.reduce((x, y) => x + y, 0);
  const told = ask === 'rest' ? n - 1 : ask === 'sum' ? n - 2 : 0, facts = Array.from({ length: told }, () => rng.int(Math.ceil(avg / 3), avg * 2)), r = n - told, left = total - sum(facts);
  if (new Set(facts).size < told || left < (r * (r + 1)) / 2 + 2) return null;
  const worlds = setsOf(r, left, facts);
  if (worlds.length === 0) return null;
  const of = (w: readonly number[]): number => (ask === 'most' ? Math.max(...w) : ask === 'least' ? Math.min(...w) : sum(w)), values = worlds.map(of), [least, most] = [Math.min(...values), Math.max(...values)];
  // By hand: spread the others as low as they go, or pull all of them together.
  const low = (k: number): number => (k * (k + 1)) / 2, over = total - low(n - 1), tight = Array.from({ length: n }, (_, i) => Math.floor(over / n) + i + (i >= n - (over % n) ? 1 : 0)), spread = [...Array.from({ length: n - 1 }, (_, i) => i + 1), total - low(n - 1)];
  const bounds: readonly [number, number] = ask === 'most' ? [Math.max(...tight), Math.max(...spread)] : ask === 'least' ? [1, Math.min(...tight)] : [left, left];
  const step = rng.int(0, 3), t = target === 2 ? left : target === 0 ? least - 1 - step : target === 1 ? most + 1 + step : rng.int(least, most);
  if (t < 1 || target === 3 && least === most) return null;
  const tightly = (w: readonly number[]): string => w.map(say).join(', '), askText = { most: g.most, least: g.least, rest: g.rest, sum: g.sum }[ask];
  const given = `${g.given(n, `${say(avg)}${u}`)}${told === 0 ? '' : told === 1 ? ` โดย${g.one}หนึ่ง${g.has} ${say(facts[0] ?? 0)}${u}` : ` โดย ${say(told)} ${g.one}${g.has} ${facts.map(say).join(told === 2 ? ' กับ ' : ', ')}${u}`}`;
  const key = toVerdict(bounds[0] - t, bounds[1] - t), again = toVerdict(least - t, most - t), all = `ผลรวมทั้งหมดคือ ${say(avg)} × ${say(n)} = ${say(total)}`;
  const fixed = ask === 'sum' || ask === 'rest', minus = `${say(total)} − ${facts.map(say).join(' − ')} = ${say(left)}`, [near1, far1] = ask === 'most' ? [tight, spread] : [spread, tight];
  const lines = fixed ? [all, `ลบที่รู้แล้วออก เหลือ ${minus}`] : [all, `จัดให้เกาะกลุ่ม ${tightly(tight)} ${ask === 'most' ? 'มากที่สุด' : 'น้อยที่สุด'}คือ ${say(of(tight))}`, `จัดให้กระจาย ${tightly(spread)} ${ask === 'most' ? 'มากที่สุด' : 'น้อยที่สุด'}คือ ${say(of(spread))}`];
  const range = fixed ? `ก มีค่าเดียวคือ ${say(left)}` : `ก เป็นได้ตั้งแต่ ${say(bounds[0])} ถึง ${say(bounds[1])}`, setBelow = near1, setAbove = far1;
  return {
    given, a: askText, b: `${say(t)}${u}`, key, again, trap: fixed ? 'ค่าเฉลี่ยบอกผลรวมได้เสมอ รู้ตัวอื่นครบก็ลบหาส่วนที่เหลือได้' : 'ค่าเฉลี่ยบอกผลรวม แต่ไม่บอกว่าแต่ละตัวเป็นเท่าไร ให้ลองจัดสองแบบสุดทาง',
    steps: [...lines, `${range} เทียบกับ ${say(t)} ${key === 3 ? 'จึงยังสรุปไม่ได้' : key === 2 ? 'จึงเท่ากัน' : `ดังนั้น ${SIDE[key]} มากกว่า`}`],
    why: (wrong) => {
      if (key !== 3) return wrong === 3 ? `ค่าเฉลี่ยให้ผลรวม ${say(total)} มาแล้ว ${range} เทียบกับ ${say(t)} ได้แน่นอน` : wrong === 2 ? `${range} ไม่มีทางเท่ากับ ${say(t)}` : `${range} ${key === 2 ? `เท่ากับ ${say(t)} พอดี ${wrong === 0 ? 'ก จึงไม่ได้มากกว่า' : 'ข จึงไม่ได้มากกว่า'}` : `${wrong === 0 ? 'น้อยกว่า' : 'มากกว่า'} ${say(t)}${fixed ? '' : ' ทุกแบบ'}`}`;
      const w = wrong === 0 ? setBelow : wrong === 1 ? setAbove : of(setBelow) === t ? setAbove : setBelow, v = of(w);
      return `${tightly(w)} รวมได้ ${say(total)} เหมือนกัน แบบนี้ ก คือ ${say(v)} ${v === t ? 'เท่ากับ' : v > t ? 'มากกว่า' : 'น้อยกว่า'} ${say(t)} จึงตอบว่า${wrong === 2 ? 'เท่ากัน' : ` ${SIDE[wrong as 0 | 1]} มากกว่า`}เสมอไม่ได้`;
    },
  };
};

// ---------- templates ----------

const TRIES = 3000;
/** The pattern and the verdict are settled first and kept, so each verdict is the key equally often. */
function template(id: string, levels: readonly Level[], makers: Partial<Record<Level, Record<string, Make>>>, verdicts: readonly Verdict[]): Template {
  return {
    id, skill: 'quantity', levels, fixedOrder: COMPARE, patterns: [...new Set(Object.values(makers).flatMap((m) => Object.keys(m)))].map((p) => `quantity.${p}`),
    draw(rng, level): Draft | null {
      const [name, make] = rng.pick(Object.entries(makers[level] ?? {})), target = rng.pick(verdicts);
      for (let i = 0; i < TRIES; i++) {
        const c = make(rng, target, level);
        if (c?.key !== target || c.again !== c.key) continue;
        const wrong = ([0, 1, 2, 3] as const).filter((v) => v !== c.key), why = wrong.map((v) => spaced(c.why(v)));
        if (new Set(why).size < 3) continue;
        return { pattern: `quantity.${name}`, stem: spaced(`${c.given === undefined ? '' : `${c.given}\n`}ปริมาณ ก   ${c.a}\nปริมาณ ข   ${c.b}\nข้อใดถูกต้อง`.replaceAll('   ', '\u0001')).replaceAll('\u0001', '   '),
          correct: COMPARE[c.key], wrong: wrong.map((v) => COMPARE[v]), why, steps: c.steps.map(spaced), trap: spaced(c.trap) };
      }
      return null;
    },
  };
}

export const quantityNextTemplates: Template[] = [
  template('quantity-2', [1, 2], { 1: { percent, product, units }, 2: { fraction, distance, 'unit-price': unitPrice, discount } }, [0, 1, 2]),
  template('quantity-x', [3, 4], { 3: { variable, part, order }, 4: { square, 'square-product': otherProduct, multiples, 'average-unknown': averageUnknown } }, [0, 1, 2, 3]),
];
