import type { Level, Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { balancedTemplate, close, inUnit, n, NAMES, need, twoNames, weight, whole, type Problem } from './problem.ts';

const baht = inUnit('บาท'), rate = (p: number): string => ` ${n(p)}%`;

/** "20%" said as "ร้อยละ 20". */
const inWords = (text: string): string => text.replace(/([ก-๙]) ([\d,.]+)%/g, '$1ร้อยละ $2').replace(/([\d,.]+)%/g, 'ร้อยละ $1');
/** The exam prints both "20%" and "ร้อยละ 20". One question keeps to one of them, from the stem to the last reason. Kinds whose choices are percents stay with the sign. */
const oneVoice = <K extends string>(make: (r: Rng, level: Level, kind: K) => Problem, signOnly: readonly string[] = []) => (r: Rng, level: Level, kind: K): Problem => {
  const p = make(r, level, kind);
  return signOnly.includes(kind) || r.chance(0.5) ? p : { ...p, stem: inWords(p.stem), steps: p.steps.map(inWords), trap: inWords(p.trap), slips: p.slips.map((s) => ({ ...s, why: inWords(s.why) })) };
};

// ---------------------------------------------------------------- a price cut, once or twice

interface Sale { /** Who buys and owns every discount. */ who: string; first: (price: string, cut: string) => string; second: (cut: string) => string; thing: string; /** Believable full prices, in hundreds of baht. */ price: readonly [number, number]; /** The deepest first cut, in percent. */ most: number }
const sales = (r: Rng, A: string): Sale[] => {
  const [good, low, high] = r.pick(GOODS);
  return [
    { who: A, first: (p, c) => `${A}ซื้อ${good}ราคา ${p} บาท ทางร้านลดให้${c}`, second: (c) => ` และ${A}เป็นสมาชิกของร้าน จึงได้ลดอีก${c} จากราคาที่ลดแล้ว`, thing: `ราคา${good}`, price: [low, high], most: 40 },
    { who: A, first: (p, c) => `${A}จองห้องพักหนึ่งคืน ราคา ${p} บาท จองล่วงหน้าจึงได้ลด${c}`, second: (c) => ` และจ่ายผ่านแอปจึงได้ลดอีก${c} จากราคาที่ลดแล้ว`, thing: 'ค่าห้อง', price: [8, 40], most: 40 },
    { who: A, first: (p, c) => `${A}สมัครอบรมคอมพิวเตอร์ ค่าสมัคร ${p} บาท สมัครก่อนสิ้นเดือนจึงได้ลด${c}`, second: (c) => ` และเคยเรียนที่นี่มาก่อน จึงได้ลดอีก${c} จากราคาที่ลดแล้ว`, thing: 'ค่าสมัคร', price: [12, 45], most: 30 },
    { who: A, first: (p, c) => `${A}เอารถไปซ่อม ค่าซ่อม ${p} บาท อู่ลดให้${c}`, second: (c) => ` แล้ว${A}ใช้คูปองลดได้อีก${c} จากราคาที่ลดแล้ว`, thing: 'ค่าซ่อม', price: [10, 60], most: 20 },
    { who: A, first: (p, c) => `${A}ซื้อตั๋วเครื่องบินราคา ${p} บาท ได้ลดช่วงโปรโมชัน${c}`, second: (c) => ` แล้วใช้คะแนนสะสมลดได้อีก${c} จากราคาที่ลดแล้ว`, thing: 'ค่าตั๋ว', price: [12, 60], most: 40 },
    { who: A, first: (p, c) => `${A}ซื้อหนังสือเตรียมสอบทั้งชุดราคา ${p} บาท งานหนังสือลดให้${c}`, second: (c) => ` แล้ว${A}ใช้บัตรนักศึกษาลดได้อีก${c} จากราคาที่ลดแล้ว`, thing: 'ค่าหนังสือ', price: [4, 20], most: 30 },
    { who: 'คุณยาย', first: (p, c) => `คุณยายไปทำฟัน ค่าทำฟัน ${p} บาท คลินิกลดให้ผู้สูงอายุ${c}`, second: (c) => ` แล้วคุณยายใช้บัตรสมาชิกลดได้อีก${c} จากราคาที่ลดแล้ว`, thing: 'ค่าทำฟัน', price: [6, 40], most: 20 },
    { who: A, first: (p, c) => `${A}ตัดแว่นราคา ${p} บาท ร้านเพิ่งเปิดสาขาใหม่จึงลดให้${c}`, second: (c) => ` แล้ว${A}ใช้บัตรข้าราชการลดได้อีก${c} จากราคาที่ลดแล้ว`, thing: 'ค่าแว่น', price: [10, 50], most: 30 },
  ];
};
const GOODS = [['พัดลม', 5, 20], ['กระเป๋าเดินทาง', 8, 45], ['รองเท้า', 5, 40], ['หม้อหุงข้าว', 5, 30], ['โต๊ะทำงาน', 15, 60], ['เครื่องพิมพ์', 20, 60], ['เก้าอี้สำนักงาน', 12, 60], ['เครื่องกรองน้ำ', 15, 60]] as const;

const discount = balancedTemplate('math.discount-2', 'math-percent', [1, 2], (level) => (level === 1 ? (['pay', 'pay', 'save', 'change'] as const) : (['pay', 'pay', 'save', 'change'] as const)), oneVoice((r, level, kind): Problem => {
  const s = r.pick(sales(r, r.pick(NAMES))), A = s.who, P = r.int(...s.price) * 100, p = r.pick([5, 10, 15, 20, 25, 30, 40].filter((x) => x <= s.most)), q = level === 1 ? 0 : r.pick([5, 10, 15, 20]);
  const cut = (P * p) / 100, mid = P - cut, cut2 = (mid * q) / 100, end = mid - cut2, saved = cut + cut2;
  need(Number.isInteger(end) && Number.isInteger(mid) && weight(end) <= 4);
  const stem = `${s.first(n(P), rate(p))}${q === 0 ? '' : s.second(rate(q))}`;
  const wrongPay = q === 0 ? whole(
    [P - p, () => `เอา ${n(p)} ไปลบตรง ๆ แต่ ${n(p)}% ของ ${n(P)} คือ ${n(cut)} บาท ไม่ใช่ ${n(p)} บาท`],
    [cut, () => `${n(cut)} บาทคือส่วนที่ลดลง ไม่ใช่เงินที่ต้องจ่าย`],
    [P + cut, () => `เอาส่วนลด ${n(cut)} ไปบวกกับ ${n(P)} แต่ลดราคาต้องลบ`],
    [end - cut, () => `หักส่วนลด ${n(cut)} บาทสองครั้ง แต่ลดแค่ครั้งเดียว`],
    [p === 10 ? NaN : P * 0.9, () => `ลดแค่ 10% ของ ${n(P)} แต่โจทย์ให้ลด ${n(p)}%`],
    [P - 10 * p, () => `คิดว่า 1% คือ 10 บาท แต่ 1% ของ ${n(P)} คือ ${n(P / 100)} บาท`],
    [P - P / p, () => `เอา ${n(P)} หาร ${n(p)} แต่ ${n(p)}% ต้องคูณ ${n(p)} แล้วหาร 100`],
    [end / 10, () => `ตัดศูนย์เกินไปหนึ่งตัว ${n(P)} × ${n(100 - p)}/100 ได้ ${n(end)}`],
  ) : whole(
    [(P * (100 - p - q)) / 100, () => `เอา ${n(p)} กับ ${n(q)} มารวมเป็น ${n(p + q)}% แต่ครั้งที่สองคิดจาก ${n(mid)} บาท ไม่ใช่ ${n(P)} บาท`],
    [mid, () => `ลดแค่ครั้งแรก ยังไม่ได้ลดอีก ${n(q)}%`],
    [(P * (100 - q)) / 100, () => `ลดแค่ ${n(q)}% ลืมลด ${n(p)}% ครั้งแรก`],
    [end - cut2, () => `หักส่วนลดครั้งที่สอง ${n(cut2)} บาทซ้ำสองครั้ง`],
    [mid - q, () => `เอา ${n(q)} ไปลบตรง ๆ แต่ ${n(q)}% ของ ${n(mid)} คือ ${n(cut2)} บาท`],
    [saved, () => `${n(saved)} บาทคือส่วนที่ลดไปทั้งหมด ไม่ใช่เงินที่ต้องจ่าย`],
    [end - cut, () => `หักส่วนลดครั้งแรก ${n(cut)} บาทซ้ำสองครั้ง`],
    [P - (P * p * q) / 10000, () => `เอา ${n(p)}% คูณ ${n(q)}% แล้วลดแค่นั้น ต้องลดทีละครั้ง`],
  );
  const first = `ลด ${n(p)}% เหลือจ่าย ${n(100 - p)}%: ${n(P)} × ${n(100 - p)}/100 = ${n(mid)} บาท`;
  const second = q === 0 ? [] : [`ลดอีก ${n(q)}% จาก ${n(mid)} บาท เหลือจ่าย ${n(100 - q)}%: ${n(mid)} × ${n(100 - q)}/100 = ${n(end)} บาท`];
  const check = close(P - (P * p) / 100 - (mid * q) / 100, end), twice = `ลดครั้งที่สองคิดจาก ${n(mid)} บาท จึงเอา ${n(p)}% กับ ${n(q)}% มาบวกกันไม่ได้`;
  if (kind === 'pay') return {
    pattern: 'math.discount', value: end, show: baht, apart: 2, check, stem: `${stem} ${r.pick([`${A}ต้องจ่ายกี่บาท`, `${s.thing}หลังลดแล้วเหลือกี่บาท`])}`, slips: wrongPay,
    steps: q === 0 ? [`ราคาเดิมเป็น 100 ส่วน ลด ${n(p)}% คือลด ${n(p)} ส่วน เหลือจ่าย 100 − ${n(p)} = ${n(100 - p)} ส่วน`, `${n(P)} × ${n(100 - p)}/100 = ${n(end)} บาท`] : [first, ...second], trap: q === 0 ? `โจทย์ถามเงินที่จ่าย ไม่ใช่ส่วนที่ลด ${n(cut)} บาท` : twice,
  };
  if (kind === 'change') {
    const unit = r.pick([500, 1000]), M = Math.ceil(P / unit) * unit; need(M - end >= 20 && M <= 5000);
    return {
      pattern: 'math.discount', value: M - end, show: baht, apart: 2, check, stem: `${stem} ถ้า${A}จ่ายด้วยเงิน ${n(M)} บาท จะได้เงินทอนกี่บาท`,
      slips: [...whole([end, () => `${n(end)} บาทคือเงินที่ต้องจ่าย โจทย์ถามเงินทอน`]), ...whole([M - P, () => `เอาราคาเต็ม ${n(P)} ไปลบ ลืมลดราคาก่อน`]), ...wrongPay.map((w) => ({ value: M - w.value, why: w.why.startsWith(n(w.value)) ? `เอาส่วนลด ${n(w.value)} บาทไปลบ ต้องเอาเงินที่จ่ายจริงไปลบ` : `${w.why} จึงได้เงินทอนผิด` }))],
      steps: [first, ...second, `เงินทอน ${n(M)} − ${n(end)} = ${n(M - end)} บาท`], trap: `ต้องหาเงินที่จ่ายจริงก่อน แล้วค่อยเอาไปลบจาก ${n(M)} บาท`,
    };
  }
  return {
    pattern: 'math.discount', value: saved, show: baht, apart: 2, check, stem: `${stem} ${r.pick([`${A}จ่ายน้อยกว่าราคาเต็มกี่บาท`, `${q === 0 ? '' : 'รวมแล้ว'}ประหยัดไปได้กี่บาท`])}`,
    slips: q === 0 ? whole(
      [end, () => `${n(end)} บาทคือเงินที่ต้องจ่าย โจทย์ถามส่วนที่ลดลง`],
      [p, () => `${n(p)} คือเปอร์เซ็นต์ ไม่ใช่จำนวนบาท`],
      [10 * p, () => `คิดว่า 1% คือ 10 บาท แต่ 1% ของ ${n(P)} คือ ${n(P / 100)} บาท`],
      [p === 10 ? NaN : P / p, () => `เอา ${n(P)} หาร ${n(p)} แต่ ${n(p)}% ต้องคูณ ${n(p)} แล้วหาร 100`],
      [p === 10 ? NaN : P / 10, () => `คิดแค่ 10% ของ ${n(P)} แต่โจทย์ให้ลด ${n(p)}%`],
      [cut / 10, () => `ตัดศูนย์เกินไปหนึ่งตัว ${n(P)} × ${n(p)}/100 ได้ ${n(cut)}`],
      [2 * cut, () => `คิดส่วนลด ${n(cut)} บาทสองครั้ง แต่ลดแค่ครั้งเดียว`],
      [(end * p) / 100, () => `คิด ${n(p)}% จากราคาหลังลด ${n(end)} บาท ต้องคิดจากราคาเต็ม ${n(P)} บาท`],
      [cut + p, () => `หาส่วนลดได้ ${n(cut)} แล้วยังบวก ${n(p)} เข้าไปอีก`],
    ) : whole(
      [(P * (p + q)) / 100, () => `เอา ${n(p)} กับ ${n(q)} มารวมเป็น ${n(p + q)}% แต่ครั้งที่สองคิดจาก ${n(mid)} บาท ไม่ใช่ ${n(P)} บาท`],
      [cut, () => `${n(cut)} บาทคือส่วนลดครั้งแรกเท่านั้น ต้องรวมครั้งที่สองด้วย`],
      [end, () => `${n(end)} บาทคือเงินที่ต้องจ่าย โจทย์ถามส่วนที่ลดลง`],
      [saved + cut2, () => `นับส่วนลดครั้งที่สอง ${n(cut2)} บาทซ้ำสองครั้ง`],
      [cut2, () => `${n(cut2)} บาทคือส่วนลดครั้งที่สองเท่านั้น ต้องรวมครั้งแรกด้วย`],
      [cut + q, () => `เอา ${n(q)} ไปบวกตรง ๆ แต่ ${n(q)}% ของ ${n(mid)} คือ ${n(cut2)} บาท`],
      [2 * cut, () => `คิดว่าครั้งที่สองลดเท่าครั้งแรกคือ ${n(cut)} บาท แต่ครั้งที่สองลด ${n(cut2)} บาท`],
    ),
    steps: q === 0 ? [`ลด ${n(p)}% คือ ${n(p)} ส่วนจาก 100 ส่วนของราคาเต็ม`, `${n(P)} × ${n(p)}/100 = ${n(cut)} บาท`] : [first, ...second, `ลดไปทั้งหมด ${n(P)} − ${n(end)} = ${n(saved)} บาท`], trap: q === 0 ? `โจทย์ถามส่วนที่ลด ไม่ใช่เงินที่จ่าย ${n(end)} บาท` : twice,
  };
}), ['discount']);

// ---------------------------------------------------------------- back from the selling price to the cost

interface Shop { sold: (v: string) => string; cost: string; again: string; /** Believable costs: from, to, step. */ /** Sold by the pair: the profit is asked by the pair. */ per?: string; grid: readonly [number, number, number]; /** The greatest believable gain and loss, in percent of the cost. */ gain: number; loss: number }
const shops = (r: Rng, A: string): Shop[] => [
  { sold: (v) => `${A}ขาย${r.pick(['พัดลม', 'ตู้เย็นมือสอง', 'โต๊ะทำงาน', 'จักรยาน'])}ไปในราคา ${v} บาท`, cost: 'ต้นทุนกี่บาท', again: 'ต้องขายกี่บาท', grid: [12, 60, 50], gain: 40, loss: 30 },
  { sold: (v) => `ร้านขายส่งขายข้าวสารกระสอบหนึ่งราคา ${v} บาท`, cost: 'ร้านซื้อข้าวสารกระสอบนี้มากี่บาท', again: 'ต้องขายกระสอบละกี่บาท', grid: [16, 48, 50], gain: 25, loss: 10 },
  { sold: (v) => `${A}ซื้อโทรศัพท์มือสองมา แล้วขายต่อได้ ${v} บาท`, cost: 'ซื้อโทรศัพท์มากี่บาท', again: 'ต้องขายต่อกี่บาท', grid: [10, 50, 200], gain: 40, loss: 30 },
  { sold: (v) => `ชาวสวนขายแตงโมทั้งแปลงได้เงิน ${v} บาท`, cost: 'ลงทุนปลูกแตงโมไปกี่บาท', again: 'ต้องขายให้ได้เงินกี่บาท', grid: [10, 60, 500], gain: 50, loss: 30 },
  { sold: (v) => `กลุ่มแม่บ้านขายผ้าทอผืนหนึ่งได้ ${v} บาท`, cost: 'ต้นทุนของผ้าผืนนี้กี่บาท', again: 'ต้องขายผืนละกี่บาท', grid: [8, 50, 50], gain: 50, loss: 20 },
  { sold: (v) => `สหกรณ์โรงเรียนขายรองเท้านักเรียนคู่ละ ${v} บาท`, cost: 'สหกรณ์รับมาคู่ละกี่บาท', again: 'ต้องขายคู่ละกี่บาท', per: 'คู่ละ', grid: [10, 40, 20], gain: 25, loss: 10 },
  { sold: (v) => `${A}รับเสื้อกันหนาวมาขายทั้งกอง ขายได้รวม ${v} บาท`, cost: 'ลงทุนไปทั้งหมดกี่บาท', again: 'ต้องขายทั้งกองให้ได้กี่บาท', grid: [10, 60, 100], gain: 50, loss: 30 },
];
const costPrice = balancedTemplate('math.cost-price-2', 'math-percent', [2, 3], (level) => (level === 2 ? (['cost', 'cost', 'amount'] as const) : (['cost', 'amount', 'again', 'again'] as const)), oneVoice((r, _level, kind): Problem => {
  const t = r.pick(shops(r, r.pick(NAMES))), C = r.int(t.grid[0], t.grid[1]) * t.grid[2], gain = kind === 'again' ? r.chance(0.3) : r.chance(0.55), p = r.pick([5, 10, 15, 20, 25, 30, 40, 50].filter((x) => x <= (gain ? t.gain : t.loss))), way = gain ? 100 + p : 100 - p, other = gain ? 100 - p : 100 + p, S = (C * way) / 100, move = (C * p) / 100;
  need(Number.isInteger(S) && Number.isInteger(move) && weight(S) <= 4);
  const word = gain ? 'กำไร' : 'ขาดทุน', stem = `${t.sold(n(S))} ${gain ? 'ได้กำไร' : 'ขาดทุน'}${rate(p)} ของต้นทุน`;
  const opening = `ให้ต้นทุนเป็น 100 ส่วน ${word} ${n(p)} ส่วน ราคาขายจึงเป็น ${n(way)} ส่วน`, back = `ต้นทุน ${n(S)} × 100/${n(way)} = ${n(C)} บาท`;
  const trap = `${word}คิดจากต้นทุน ไม่ใช่จากราคาขาย ${n(S)} บาท`, check = close(gain ? C + (C * p) / 100 : C - (C * p) / 100, S), turned = gain ? 'ลบ' : 'บวก';
  const fromSale = (): string => `คิด ${n(p)}% จากราคาขาย ${n(S)} บาท แต่${word}คิดจากต้นทุน`;
  if (kind === 'cost') return {
    pattern: 'math.cost-price', value: C, show: baht, apart: 2, check, trap, stem: `${stem} ${t.cost}`,
    slips: whole(
      [(S * other) / 100, () => `เอา ${n(p)}% ของราคาขาย ${n(S)} ไป${turned} แต่ ${n(p)}% นี้คิดจากต้นทุน`],
      [(S * way) / 100, () => `เอา ${n(S)} คูณ ${n(way)}/100 ต้องหารย้อนกลับ เพราะ ${n(S)} คือ ${n(way)} ส่วนแล้ว`],
      [gain ? S - p : S + p, () => `เอา ${n(p)} ไป${turned}ตรง ๆ แต่ ${n(p)}% ไม่ใช่ ${n(p)} บาท`],
      [(S * 100) / other, () => `หารด้วย ${n(other)} ส่วน ซึ่งใช้ตอน${gain ? 'ขาดทุน' : 'กำไร'} ข้อนี้${word}`],
      [(S * p) / 100, () => `นี่คือ ${n(p)}% ของ ${n(S)} ไม่ใช่ต้นทุน`],
      [gain ? C - move : C + move, () => `หาต้นทุนได้ ${n(C)} แล้วยัง${turned}${word} ${n(move)} บาทซ้ำอีก`],
      [p < 30 || gain ? NaN : (S * 100) / p, () => `หารด้วย ${n(p)} ส่วน แต่ราคาขายคือ ${n(way)} ส่วน`],
      [gain ? S : S + 10 * p, () => (gain ? `${n(S)} บาทคือราคาขาย ไม่ใช่ต้นทุน` : `คิดว่า 1% คือ 10 บาท แล้วบวกเพิ่ม ${n(10 * p)}`)],
    ),
    steps: [opening, back, `ตรวจ: ${n(p)}% ของ ${n(C)} คือ ${n(move)} บาท และ ${n(C)} ${gain ? '+' : '−'} ${n(move)} = ${n(S)}`],
  };
  if (kind === 'amount') return {
    pattern: 'math.cost-price', value: move, show: baht, apart: 2, check, trap, stem: `${stem} ${t.per === undefined ? r.pick([`คิดเป็นเงิน${word}กี่บาท`, gain ? 'กำไรที่ได้เป็นเงินกี่บาท' : 'ขาดทุนไปกี่บาท']) : `${gain ? 'ได้กำไร' : 'ขาดทุน'}${t.per}กี่บาท`}`,
    slips: whole(
      [(S * p) / 100, fromSale],
      [C, () => `${n(C)} บาทคือต้นทุน โจทย์ถาม${word}`],
      [p, () => `${n(p)} คือเปอร์เซ็นต์ ไม่ใช่จำนวนบาท`],
      [move / 10, () => `ตัดศูนย์เกินไปหนึ่งตัว ที่จริง ${n(p)}% ของ ${n(C)} คือ ${n(move)}`],
      [Math.abs((S * way) / 100 - S), () => fromSale()],
      [2 * move, () => `คิด${word} ${n(move)} บาทสองครั้ง`],
      [p === 10 ? NaN : C / p, () => `หาต้นทุนได้ ${n(C)} แล้วหารด้วย ${n(p)} ต้องคูณ ${n(p)} แล้วหาร 100`],
      [p === 10 ? NaN : C / 10, () => `คิดแค่ 10% ของต้นทุน ${n(C)} แต่${word} ${n(p)}%`],
      [10 * p, () => `คิดว่า 1% คือ 10 บาท แต่ 1% ของ ${n(C)} คือ ${n(C / 100)} บาท`],
      [move + p, () => `หา${word}ได้ ${n(move)} แล้วยังบวก ${n(p)} เข้าไปอีก`],
    ),
    steps: [opening, back, `${word} ${n(gain ? S : C)} − ${n(gain ? C : S)} = ${n(move)} บาท`],
  };
  const wishes = [10, 15, 20, 25, 30, 40, 50].filter((x) => x !== p && x <= t.gain && !(gain && x < p)); need(wishes.length > 0);
  const q = r.pick(wishes), value = (C * (100 + q)) / 100; need(value !== S);
  return {
    pattern: 'math.cost-price', value, show: baht, apart: 2, check, stem: `${stem} ถ้าอยากได้กำไร${rate(q)} ของต้นทุน ${t.again}`,
    slips: whole(
      [(S * (100 + q)) / 100, () => `คิดกำไร ${n(q)}% จากราคาขายเดิม ${n(S)} บาท ต้องคิดจากต้นทุน ${n(C)} บาท`],
      [C, () => `${n(C)} บาทคือต้นทุน ขายเท่านี้ไม่ได้กำไรเลย`],
      [C + q, () => `เอา ${n(q)} ไปบวกตรง ๆ แต่ ${n(q)}% ของ ${n(C)} คือ ${n((C * q) / 100)} บาท`],
      [(S * other * (100 + q)) / 10000, () => `หาต้นทุนผิดเป็น ${n((S * other) / 100)} เพราะคิด ${n(p)}% จากราคาขาย`],
      [(C * (100 + p + q)) / 100, () => `เอา ${n(p)} กับ ${n(q)} มารวมกัน แต่ต้นทุน ${n(C)} บาทเป็นฐานใหม่แล้ว บวกแค่ ${n(q)}%`],
      [(S * (100 + p + q)) / 100, () => `เอา ${n(p)} กับ ${n(q)} มารวมแล้วคิดจากราคาขายเดิม ต้องคิดจากต้นทุน`],
      [value + move, () => `บวก${word}ครั้งก่อน ${n(move)} บาทเข้าไปอีก ทั้งที่คิดจากต้นทุนแล้ว`],
      [(C * (100 - q)) / 100, () => `เอา ${n(q)}% ไปลบ แบบนี้คือขาดทุน ไม่ใช่กำไร`],
      [(S * 100) / (100 - q), () => `เอาราคาขายเดิมไปหารด้วย ${n(100 - q)} ส่วน ต้องกลับไปหาต้นทุนก่อน`],
    ),
    steps: [opening, back, `กำไร ${n(q)}% ต้องขาย ${n(C)} × ${n(100 + q)}/100 = ${n(value)} บาท`], trap: `ต้องย้อนหาต้นทุนก่อน แล้วคิดกำไร ${n(q)}% จากต้นทุน ไม่ใช่จาก ${n(S)} บาท`,
  };
}), ['cost-price']);

// ---------------------------------------------------------------- two changes in a row

interface Yearly { has: string; unit: string; turns: readonly [string, string]; thing: string; /** The thing named again, without its owner. */ short: string; grid: readonly [number, number, number]; /** The greatest believable rise and fall in one turn, in percent. */ rise: number; fall: number }
const YEARLY: readonly Yearly[] = [
  { has: 'หน่วยงานได้งบปีละ', unit: 'ล้านบาท', turns: ['ปีแรก', 'ปีต่อมา'], thing: 'งบของหน่วยงาน', short: 'งบ', grid: [2, 24, 20], rise: 30, fall: 30 },
  { has: 'ตลาดนัดมีร้านค้า', unit: 'ร้าน', turns: ['ปีแรก', 'ปีต่อมา'], thing: 'จำนวนร้านค้าในตลาดนัด', short: 'จำนวนร้านค้า', grid: [2, 20, 20], rise: 50, fall: 40 },
  { has: 'อุทยานมีนักท่องเที่ยวเดือนละ', unit: 'คน', turns: ['เดือนแรก', 'เดือนต่อมา'], thing: 'จำนวนนักท่องเที่ยวของอุทยาน', short: 'จำนวนนักท่องเที่ยว', grid: [4, 40, 100], rise: 50, fall: 50 },
  { has: 'โรงเรียนมีนักเรียน', unit: 'คน', turns: ['ปีแรก', 'ปีต่อมา'], thing: 'จำนวนนักเรียนของโรงเรียน', short: 'จำนวนนักเรียน', grid: [4, 30, 40], rise: 25, fall: 20 },
  { has: 'ร้านกาแฟขายได้เดือนละ', unit: 'แก้ว', turns: ['เดือนแรก', 'เดือนต่อมา'], thing: 'ยอดขายของร้านกาแฟ', short: 'ยอดขาย', grid: [4, 30, 100], rise: 50, fall: 40 },
  { has: 'ที่ดินแปลงหนึ่งราคา', unit: 'บาท', turns: ['ปีแรก', 'ปีต่อมา'], thing: 'ราคาที่ดินแปลงหนึ่ง', short: 'ราคาที่ดิน', grid: [5, 40, 20000], rise: 30, fall: 20 },
  { has: 'ฟาร์มเลี้ยงไก่ไว้', unit: 'ตัว', turns: ['เดือนแรก', 'เดือนต่อมา'], thing: 'จำนวนไก่ในฟาร์ม', short: 'จำนวนไก่', grid: [4, 30, 100], rise: 50, fall: 40 },
  { has: 'เพจของร้านมีผู้ติดตาม', unit: 'คน', turns: ['เดือนแรก', 'เดือนต่อมา'], thing: 'จำนวนผู้ติดตามเพจของร้าน', short: 'จำนวนผู้ติดตาม', grid: [3, 40, 200], rise: 50, fall: 20 },
  { has: 'สหกรณ์มีสมาชิก', unit: 'คน', turns: ['ปีแรก', 'ปีต่อมา'], thing: 'จำนวนสมาชิกสหกรณ์', short: 'จำนวนสมาชิก', grid: [4, 40, 50], rise: 30, fall: 20 },
];
const moved = (v: number): string => (v > 0 ? 'เพิ่มขึ้น' : 'ลดลง');
const moreLess = (v: number): string => `${moved(v)} ${n(Math.abs(v))}%`;

const percentChain = balancedTemplate('math.percent-chain-2', 'math-percent', [3, 4], (level) => (level === 3 ? (['end', 'start', 'start'] as const) : (['start', 'start', 'net'] as const)), oneVoice((r, level, kind): Problem => {
  const t = r.pick(YEARLY), one = (): number => { const up = r.chance(0.5); return r.pick([5, 10, 20, 25, 30, 40, 50].filter((x) => x <= (up ? t.rise : t.fall))) * (up ? 1 : -1); }, a = one(), b = one(), f = 100 + a, g = 100 + b, f2 = 100 - a, g2 = 100 - b;
  need((level === 4 || (a % 10 === 0 && b % 10 === 0)) && (kind === 'net' || a > 0 || b > 0));
  const S = r.int(t.grid[0], t.grid[1]) * t.grid[2], mid = (S * f) / 100, end = (mid * g) / 100, both = a + b, show = inUnit(t.unit);
  const told = `${t.turns[0]}${moved(a)}${rate(Math.abs(a))} ${t.turns[1]}${moved(b)}${rate(Math.abs(b))} จาก${t.turns[1].replace('ต่อมา', 'ก่อนหน้า')}`;
  const A = `${moved(a)} ${n(Math.abs(a))}%`, B = `${moved(b)} ${n(Math.abs(b))}%`, trap = `ครั้งหลังคิดจากยอดหลัง${t.turns[0]} ไม่ใช่ยอดเดิม จึงเอา ${n(Math.abs(a))}% กับ ${n(Math.abs(b))}% มา${a * b > 0 ? 'บวก' : 'หัก'}กันตรง ๆ ไม่ได้`;
  if (kind === 'net') {
    const value = both + (a * b) / 100;
    return {
      pattern: 'math.percent-chain', value, show: moreLess, signed: true, apart: 1, stem: `${told.replace(moved(a), `${t.thing}${moved(a)}`)} ครบสอง${t.turns[0].replace('แรก', '')}แล้ว ${t.short}เปลี่ยนไปจากเดิมอย่างไร`,
      slips: [
        { value: both, why: `เอา ${n(Math.abs(a))} กับ ${n(Math.abs(b))} มา${a * b > 0 ? 'บวก' : 'หัก'}กันตรง ๆ แต่ครั้งหลังคิดจาก ${n(f)} ไม่ใช่ 100` },
        { value: -value, why: `ขนาดถูกแต่ผิดทาง ยอดสุดท้าย ${n((f * g) / 100)} ${value > 0 ? 'มาก' : 'น้อย'}กว่า 100` },
        { value: a, why: `คิดแค่${t.turns[0]} ยังไม่ได้คิด${t.turns[1]}` }, { value: b, why: `คิดแค่${t.turns[1]} ลืม${t.turns[0]}` },
        { value: both - (a * b) / 100, why: `ส่วนต่าง ${n(Math.abs(a * b) / 100)} ที่เกิดจากฐานเปลี่ยน เอาไปใส่กลับด้าน` },
        { value: -both, why: `เอาสองเปอร์เซ็นต์มาคิดกันตรง ๆ และยังผิดทาง` }, { value: Math.abs(a) + Math.abs(b), why: `เอา ${n(Math.abs(a))} บวก ${n(Math.abs(b))} โดยไม่ดูว่าเพิ่มหรือลด` },
      ],
      steps: [`ให้ของเดิมเป็น 100 ${t.turns[0]}${A} เป็น ${n(f)}`, `${t.turns[1]}${B} จาก ${n(f)}: ${n(f)} × ${n(g)}/100 = ${n((f * g) / 100)}`, `จาก 100 เป็น ${n((f * g) / 100)} คือ${moreLess(value)}`], trap, check: close((100 * f * g) / 10000 - 100, value),
    };
  }
  const again = t.has.replace('หนึ่ง', 'นี้');
  need(Number.isInteger(mid) && Number.isInteger(end) && weight(end) <= 4 && end !== S && Number.isInteger((f * g) / 50));
  if (kind === 'end') return {
    pattern: 'math.percent-chain', value: end, show, apart: 1, stem: `เดิม${t.has} ${n(S)} ${t.unit} ${told} ตอนนี้${again}กี่${t.unit}`,
    slips: whole(
      [(S * (100 + both)) / 100, () => `เอา ${n(Math.abs(a))}% กับ ${n(Math.abs(b))}% มา${a * b > 0 ? 'บวก' : 'หัก'}กัน แล้วคิดจาก ${n(S)} ทีเดียว แต่ครั้งหลังต้องคิดจาก ${n(mid)}`],
      [mid, () => `${n(mid)} คือยอดหลัง${t.turns[0]} ยังไม่ได้คิด${t.turns[1]}`],
      [(S * g) / 100, () => `คิดแค่${t.turns[1]}จาก ${n(S)} ลืม${t.turns[0]}`],
      [(mid * g2) / 100, () => `${t.turns[1]}${moved(b)} แต่คิดเป็น${moved(-b)}`],
      [(S * f2 * g) / 10000, () => `${t.turns[0]}${moved(a)} แต่คิดเป็น${moved(-a)}`],
      [2 * mid - S, () => `คิดว่า${t.turns[1]}เปลี่ยนไปเท่ากับ${t.turns[0]}คือ ${n(Math.abs(mid - S))} ${t.unit}`],
      [2 * end - mid, () => `คิด${t.turns[1]}ซ้ำสองครั้ง`],
    ),
    steps: [`${t.turns[0]}${A}: ${n(S)} × ${n(f)}/100 = ${n(mid)} ${t.unit}`, `${t.turns[1]}${B} จาก ${n(mid)}: ${n(mid)} × ${n(g)}/100 = ${n(end)} ${t.unit}`], trap, check: close(S + (S * a) / 100 + ((S + (S * a) / 100) * b) / 100, end),
  };
  return {
    pattern: 'math.percent-chain', value: S, show, apart: 1, stem: `${told.replace(moved(a), `${t.thing}${moved(a)}`)} ตอนนี้${again} ${n(end)} ${t.unit} เดิม${again}กี่${t.unit}`,
    slips: whole(
      [(end * 100) / (100 + both), () => `เอา ${n(Math.abs(a))}% กับ ${n(Math.abs(b))}% มา${a * b > 0 ? 'บวก' : 'หัก'}กัน คิดว่าตอนนี้เป็น ${n(100 + both)} ส่วน แต่ที่จริงคือ ${n((f * g) / 100)} ส่วน`],
      [mid, () => `ย้อนแค่${t.turns[1]} ${n(mid)} คือยอดหลัง${t.turns[0]} ต้องย้อนอีกครั้ง`],
      [(end * 100) / f, () => `ย้อนแค่${t.turns[0]} ลืมย้อน${t.turns[1]}`],
      [(end * f2 * g2) / 10000, () => `คิดเปอร์เซ็นต์จากยอดตอนนี้ ${n(end)} แต่เปอร์เซ็นต์ของแต่ละครั้งคิดจากยอดก่อนหน้า`],
      [(end * (100 - both)) / 100, () => `เอา ${n(Math.abs(both))}% ของ ${n(end)} ไป${both > 0 ? 'ลบ' : 'บวก'} แต่ต้องย้อนทีละครั้งด้วยการหาร`],
      [(end * f * g) / 10000, () => `คิดไปข้างหน้าอีกสองครั้งจาก ${n(end)} ต้องย้อนกลับ`],
      [(mid * g2) / 100, () => `ย้อน${t.turns[1]}ถูกได้ ${n(mid)} แล้วไปคิด ${n(Math.abs(b))}% ซ้ำแทน ${n(Math.abs(a))}%`],
      [(mid * f2) / 100, () => `ย้อนได้ ${n(mid)} แล้วเอา ${n(Math.abs(a))}% ของ ${n(mid)} ไป${a > 0 ? 'ลบ' : 'บวก'} ต้องหารด้วย ${n(f)}/100`],
    ),
    steps: [`ให้ของเดิมเป็น 100 ${t.turns[0]}${A} เป็น ${n(f)}`, `${t.turns[1]}${B}: ${n(f)} × ${n(g)}/100 = ${n((f * g) / 100)} ตอนนี้จึงเป็น ${n((f * g) / 100)} ส่วน`, `ของเดิม ${n(end)} × 100/${n((f * g) / 100)} = ${n(S)} ${t.unit}`], trap, check: close((S + (S * a) / 100) * (1 + b / 100), end),
  };
}, ['net']), ['percent-chain']);

// ---------------------------------------------------------------- interest

interface Money {
  put: (v: string) => string; gain: string; all: string; two: (p: string, x: string, y: string) => string; /** What the two rates belong to. */ pair: string;
  /** Rates a year that such money really carries, and for how many years it is left or owed. */
  rates: readonly number[]; years: readonly [number, number];
  /** Believable sums: from, to, step, for level 2 and for the levels above. */
  small: readonly [number, number, number]; large: readonly [number, number, number];
  /** Money that may stay and earn interest on interest. */
  grows?: true;
}
const DEPOSIT = [1, 1.5, 2, 2.5, 3, 4], LOAN = [5, 6, 7, 8, 9, 10];
const monies = (r: Rng): Money[] => {
  const [A, B] = twoNames(r);
  return [
    { put: (v) => `${A}ฝากเงิน ${v} บาทกับธนาคาร`, gain: 'ได้ดอกเบี้ยทั้งหมดกี่บาท', all: 'จะมีเงินในบัญชีรวมกี่บาท', two: (p, x, y) => `${A}จะฝากเงิน ${p} บาท ธนาคารแรกให้ดอกเบี้ย${x} ต่อปี ธนาคารที่สองให้${y} ต่อปี`, pair: 'ดอกเบี้ยของสองธนาคารนี้', rates: DEPOSIT, years: [2, 5], small: [4, 40, 1000], large: [4, 60, 5000], grows: true },
    { put: (v) => `${A}ฝากเงินกับสหกรณ์ออมทรัพย์ ${v} บาท`, gain: 'ได้ดอกเบี้ยทั้งหมดกี่บาท', all: 'จะมีเงินในบัญชีรวมกี่บาท', two: (p, x, y) => `${A}มีเงิน ${p} บาท ฝากธนาคารได้ดอกเบี้ย${x} ต่อปี ฝากสหกรณ์ออมทรัพย์ได้${y} ต่อปี`, pair: 'ดอกเบี้ยที่ได้จากสองแห่งนี้', rates: [2, 2.5, 3, 4, 5], years: [2, 6], small: [4, 40, 1000], large: [4, 60, 5000], grows: true },
    { put: (v) => `พ่อเปิดบัญชีเงินฝากให้ลูก ${v} บาท`, gain: 'ลูกได้ดอกเบี้ยทั้งหมดกี่บาท', all: 'จะมีเงินในบัญชีรวมกี่บาท', two: (p, x, y) => `พ่อจะฝากเงินให้ลูก ${p} บาท บัญชีแบบแรกได้ดอกเบี้ย${x} ต่อปี แบบที่สองได้${y} ต่อปี`, pair: 'ดอกเบี้ยของสองบัญชีนี้', rates: DEPOSIT, years: [2, 6], small: [4, 40, 1000], large: [4, 40, 5000], grows: true },
    { put: (v) => `${A}กู้เงินสหกรณ์ ${v} บาท`, gain: 'ต้องจ่ายดอกเบี้ยทั้งหมดกี่บาท', all: 'ต้องจ่ายคืนเงินต้นพร้อมดอกเบี้ยกี่บาท', two: (p, x, y) => `${A}จะกู้เงิน ${p} บาท สหกรณ์คิดดอกเบี้ย${x} ต่อปี ธนาคารคิด${y} ต่อปี`, pair: 'ดอกเบี้ยของสองแห่งนี้', rates: LOAN, years: [2, 5], small: [10, 40, 1000], large: [4, 40, 5000] },
    { put: (v) => `กองทุนหมู่บ้านให้${A}กู้เงิน ${v} บาท`, gain: 'กองทุนได้ดอกเบี้ยทั้งหมดกี่บาท', all: 'กองทุนได้คืนเงินต้นพร้อมดอกเบี้ยกี่บาท', two: (p, x, y) => `กองทุนหมู่บ้านมีเงิน ${p} บาท ถ้าให้กลุ่มเลี้ยงปลากู้จะได้ดอกเบี้ย${x} ต่อปี ถ้าให้กลุ่มทอผ้ากู้จะได้${y} ต่อปี`, pair: 'ดอกเบี้ยที่ได้จากสองกลุ่มนี้', rates: [4, 5, 6, 7, 8], years: [2, 4], small: [5, 30, 1000], large: [2, 12, 5000] },
    { put: (v) => `${A}ซื้อพันธบัตร ${v} บาท`, gain: 'ได้ดอกเบี้ยทั้งหมดกี่บาท', all: 'ได้เงินต้นคืนพร้อมดอกเบี้ยกี่บาท', two: (p, x, y) => `${A}จะซื้อพันธบัตร ${p} บาท รุ่นแรกให้ดอกเบี้ย${x} ต่อปี รุ่นที่สองให้${y} ต่อปี`, pair: 'ดอกเบี้ยของสองรุ่นนี้', rates: [2, 2.5, 3, 4, 5], years: [3, 7], small: [5, 40, 1000], large: [4, 60, 5000] },
    { put: (v) => `${A}ให้${B}กู้เงิน ${v} บาทโดยทำสัญญาไว้`, gain: `${B}ต้องจ่ายดอกเบี้ยทั้งหมดกี่บาท`, all: `${B}ต้องคืนเงินทั้งหมดกี่บาท`, two: (p, x, y) => `${A}กับ${B}กู้เงินคนละ ${p} บาท ${A}เสียดอกเบี้ย${x} ต่อปี ${B}เสีย${y} ต่อปี`, pair: 'ดอกเบี้ยของสองคนนี้', rates: [5, 6, 8, 10, 12], years: [2, 4], small: [5, 30, 1000], large: [2, 12, 5000] },
    { put: (v) => `ร้านค้ากู้เงินธนาคาร ${v} บาทมาตกแต่งร้าน`, gain: 'ร้านต้องจ่ายดอกเบี้ยทั้งหมดกี่บาท', all: 'ร้านต้องจ่ายคืนธนาคารรวมกี่บาท', two: (p, x, y) => `ร้านค้าต้องกู้เงิน ${p} บาท ธนาคารแรกคิดดอกเบี้ย${x} ต่อปี ธนาคารที่สองคิด${y} ต่อปี`, pair: 'ดอกเบี้ยของสองธนาคารนี้', rates: LOAN, years: [2, 6], small: [4, 18, 5000], large: [4, 60, 5000], grows: true },
  ];
};
const interest = balancedTemplate('math.interest-2', 'math-percent', [2, 3, 4], (level) => (level === 2 ? (['gain', 'gain', 'all'] as const) : level === 3 ? (['all', 'two', 'gain'] as const) : (['twice', 'twice', 'twice-all'] as const)), oneVoice((r, level, kind): Problem => {
  const t = r.pick(monies(r).filter((m) => level !== 4 || m.grows)), [from, to, step] = level === 2 || (level === 4 && r.chance(0.5)) ? t.small : t.large, P = r.int(from, to) * step, year = r.pick(t.rates), y = r.int(...t.years), one = (P * year) / 100, I = one * y;
  need(Number.isInteger(one));
  if (kind === 'gain' || kind === 'all') {
    const all = kind === 'all', base = all ? P : 0, compound = P * ((1 + year / 100) ** y - 1), plus = (why: string): string => (all ? `คิดดอกเบี้ยผิดก่อนรวมเงินต้น: ${why}` : why);
    return {
      pattern: 'math.interest', value: base + I, show: baht, apart: 2, stem: `${t.put(n(P))} ดอกเบี้ยคงต้น${rate(year)} ต่อปี ครบ ${n(y)} ปี ${all ? t.all : t.gain}`,
      slips: whole(
        [base + one, () => plus(`คิดดอกเบี้ยแค่ปีเดียว ${n(one)} บาท แต่ครบ ${n(y)} ปี`)],
        ...(all ? [[I, () => `${n(I)} บาทคือดอกเบี้ยอย่างเดียว ต้องรวมเงินต้น ${n(P)} บาทด้วย`] as const] : [[P + I, () => `${n(P + I)} บาทรวมเงินต้นไว้ด้วย โจทย์ถามแค่ดอกเบี้ย`] as const]),
        [base + I + one, () => plus(`นับเกินไปหนึ่งปี ดอกเบี้ยปีละ ${n(one)} บาท ครบ ${n(y)} ปี ไม่ใช่ ${n(y + 1)} ปี`)],
        [base + (y === 2 ? compound : NaN), () => plus(`เอาดอกเบี้ยปีแรกไปคิดดอกเบี้ยต่อ แบบนั้นคือทบต้น โจทย์บอกว่าคงต้น`)],
        [base + I - one, () => plus(`นับขาดไปหนึ่งปี คิดแค่ ${n(y - 1)} ปี`)],
        [base + 10 * I, () => plus(`ลืมตัดศูนย์หนึ่งตัว ที่จริง ${n(year)}% ของ ${n(P)} คือ ${n(one)} ไม่ใช่ ${n(10 * one)}`)],
        [base + (P * (year + y)) / 100, () => plus(`เอา ${n(year)} บวก ${n(y)} ต้องคูณ เพราะได้ ${n(year)}% ทุกปี`)],
        [base + I / 10, () => plus(`ตัดศูนย์เกินไปหนึ่งตัว ที่จริง ${n(year)}% ของ ${n(P)} คือ ${n(one)} ไม่ใช่ ${n(one / 10)}`)],
      ),
      steps: [`ดอกเบี้ยปีละ ${n(P)} × ${n(year)}/100 = ${n(one)} บาท`, `${n(y)} ปี ได้ ${n(one)} × ${n(y)} = ${n(I)} บาท`, ...(all ? [`รวมเงินต้น ${n(P)} + ${n(I)} = ${n(P + I)} บาท`] : [])], trap: all ? 'โจทย์ถามเงินทั้งหมด ต้องเอาเงินต้นไปรวมกับดอกเบี้ย' : `ดอกเบี้ย ${n(year)}% เป็นของปีเดียว ต้องคูณ ${n(y)} ปี`,
      check: close(Array.from({ length: y }, () => one).reduce((x, v) => x + v, base), base + I),
    };
  }
  if (kind === 'two') {
    const more = r.pick(t.rates.filter((x) => x !== year)), other = (P * more) / 100, value = Math.abs(one - other) * y, [hi, lo] = [Math.max(year, more), Math.min(year, more)];
    return {
      pattern: 'math.interest', value, show: baht, apart: 2, stem: `${t.two(n(P), rate(year), rate(more))} เป็นดอกเบี้ยคงต้นทั้งคู่ ครบ ${n(y)} ปี ${t.pair}ต่างกันกี่บาท`,
      slips: whole(
        [value / y, () => `นี่คือผลต่างของปีเดียว แต่ครบ ${n(y)} ปี`],
        [((P * hi) / 100) * y, () => `นี่คือดอกเบี้ยของแบบ ${n(hi)}% อย่างเดียว ยังไม่ได้ลบอีกแบบ`],
        [((P * lo) / 100) * y, () => `นี่คือดอกเบี้ยของแบบ ${n(lo)}% อย่างเดียว โจทย์ถามผลต่าง`],
        [(one + other) * y, () => `เอาดอกเบี้ยสองแบบมาบวกกัน โจทย์ถามว่าต่างกันเท่าไร`],
        [(value / y) * (y + 1), () => `นับเกินไปหนึ่งปี ครบ ${n(y)} ปี ไม่ใช่ ${n(y + 1)} ปี`],
        [(value / y) * (y - 1), () => `นับขาดไปหนึ่งปี คิดแค่ ${n(y - 1)} ปี`],
        [(P * lo) / 100, () => `นี่คือดอกเบี้ยปีเดียวของแบบ ${n(lo)}%`],
        [value / 10, () => `ตัดศูนย์เกินไปหนึ่งตัว ที่จริง ${n(hi - lo)}% ของ ${n(P)} คือ ${n(value / y)}`],
      ),
      steps: [`แบบแรก ${n(P)} × ${n(year)}/100 × ${n(y)} = ${n(I)} บาท`, `แบบที่สอง ${n(P)} × ${n(more)}/100 × ${n(y)} = ${n(other * y)} บาท`, `ต่างกัน ${n(Math.max(I, other * y))} − ${n(Math.min(I, other * y))} = ${n(value)} บาท`], trap: `ผลต่างปีเดียวคือ ${n(value / y)} บาท ต้องคูณ ${n(y)} ปีด้วย`, check: close((P * (hi - lo) * y) / 100, value),
    };
  }
  const three = (year === 10 || year === 5) && r.chance(0.5), later = ((P + one) * year) / 100, third = ((P + one + later) * year) / 100, all = kind === 'twice-all', base = all ? P : 0, years = three ? 3 : 2, total = one + later + (three ? third : 0), last = three ? third : later;
  need(Number.isInteger(total) && Number.isInteger(later) && weight(total) <= 4);
  const plus = (why: string): string => (all ? `คิดดอกเบี้ยผิดก่อนรวมเงินต้น: ${why}` : why);
  return {
    pattern: 'math.interest', value: base + total, show: baht, apart: 2, stem: `${t.put(n(P))} ดอกเบี้ยทบต้นปีละครั้ง${rate(year)} ต่อปี ครบ ${n(years)} ปี ${all ? t.all : t.gain}`,
    slips: whole(
      [base + years * one, () => plus(`คิดแบบคงต้น ได้ปีละ ${n(one)} บาทเท่ากันทุกปี แต่ทบต้นต้องเอาดอกเบี้ยปีแรกไปคิดต่อ`)],
      [all ? total : P + total, () => (all ? `${n(total)} บาทคือดอกเบี้ยอย่างเดียว ต้องรวมเงินต้น ${n(P)} บาทด้วย` : `${n(P + total)} บาทรวมเงินต้นไว้ด้วย โจทย์ถามแค่ดอกเบี้ย`)],
      [base + (years + 1) * one, () => plus(`คิดแบบคงต้นและนับเป็น ${n(years + 1)} ปี`)],
      [base + last, () => plus(`คิดแค่ดอกเบี้ยของปีที่ ${n(years)} คือ ${n(last)} บาท ลืมปีก่อนหน้า`)],
      [base + one, () => plus(`คิดดอกเบี้ยแค่ปีแรก ${n(one)} บาท`)],
      [base + years * last, () => plus(`คิดว่าทุกปีได้ดอกเบี้ยเท่าปีที่ ${n(years)} คือ ${n(last)} บาท แต่ปีแรกได้ ${n(one)} บาท`)],
      [base + total + (three ? NaN : third), () => plus(`คิดเกินเป็น ${n(years + 1)} ปี`)],
      [base + total + one, () => plus(`นับดอกเบี้ยปีแรก ${n(one)} บาทซ้ำสองครั้ง`)],
    ),
    steps: [`ปีที่ 1: ${n(P)} × ${n(year)}/100 = ${n(one)} บาท เงินต้นใหม่ ${n(P + one)} บาท`, `ปีที่ 2: ${n(P + one)} × ${n(year)}/100 = ${n(later)} บาท`, ...(three ? [`ปีที่ 3: ${n(P + one + later)} × ${n(year)}/100 = ${n(third)} บาท`] : []),
      `ดอกเบี้ยทั้งหมด ${n(one)} + ${n(later)}${three ? ` + ${n(third)}` : ''} = ${n(total)} บาท`, ...(all ? [`รวมเงินต้น ${n(P)} + ${n(total)} = ${n(P + total)} บาท`] : [])], trap: `ปีที่ 2 ต้องคิดดอกเบี้ยจาก ${n(P + one)} บาท ไม่ใช่ ${n(P)} บาท`, check: close(P * (1 + year / 100) ** years - P, total),
  };
}), ['interest']);

export const classicPercent: Template[] = [discount, costPrice, percentChain, interest];
