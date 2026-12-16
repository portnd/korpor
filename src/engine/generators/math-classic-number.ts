import { tidyAnswer } from './numbered.ts';
import { versions, type Offer, type Say } from './versions.ts';
import { boxes, circle, parts, percentOf } from './two-circles.ts';
import type { Template } from '../item.ts';
import { carriedAtHundred, laterBy, shortWalk, walk } from './lcm-walk.ts';
import { clock } from './math-rate-more.ts';
import { balancedTemplate, close, gcd, get, inUnit, lcm, listed, n, need, reduced, whole, type Problem, type Slip } from './problem.ts';

const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);
const range = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);

// ---------------------------------------------------------------- together again

interface Cycle { unit: 'นาที' | 'วัน' | 'วินาที'; who: readonly [string, string, string]; verb: string; /** Given "ทั้งสอง" or "ทั้งสาม". */ start: (all: string) => string; again: string; /** Cookies bake faster than bread, bread faster than cake. */ rising?: true; pool: readonly number[]; most: number; span: string }
const CYCLES: readonly Cycle[] = [
  { unit: 'นาที', who: ['รถสายแดง', 'รถสายเขียว', 'รถสายฟ้า'], verb: 'ออกจากท่า', start: (k) => `รถ${k}สายเพิ่งออกพร้อมกัน`, again: 'ออกพร้อมกันอีกครั้ง', pool: [8, 10, 12, 15, 18, 20, 24, 25, 30, 36, 40, 45], most: 360, span: 'ชั่วโมง' },
  { unit: 'วินาที', who: ['ไฟดวงแดง', 'ไฟดวงเขียว', 'ไฟดวงน้ำเงิน'], verb: 'กะพริบ', start: (k) => `ไฟ${k}ดวงเพิ่งกะพริบพร้อมกัน`, again: 'กะพริบพร้อมกันอีกครั้ง', pool: [4, 5, 6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 21, 24, 28], most: 360, span: 'นาที' },
  { unit: 'วัน', who: ['พี่ชาย', 'พี่สาว', 'น้องเล็ก'], verb: 'กลับบ้าน', start: (k) => `วันนี้${k}คนกลับบ้านตรงกันพอดี`, again: 'กลับบ้านตรงกันอีกครั้ง', pool: [5, 6, 7, 8, 9, 10, 12, 14, 15, 18, 20, 21, 24, 28, 30], most: 240, span: 'วัน' },
  { unit: 'วัน', who: ['เครื่องจักรตัวที่หนึ่ง', 'เครื่องจักรตัวที่สอง', 'เครื่องจักรตัวที่สาม'], verb: 'ต้องหยอดน้ำมัน', start: (k) => `วันนี้หยอดน้ำมันพร้อมกัน${k}ตัว`, again: 'ต้องหยอดน้ำมันในวันเดียวกันอีกครั้ง', pool: [6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 24, 30, 36, 40], most: 360, span: 'วัน' },
  { unit: 'นาที', who: ['คุกกี้', 'ขนมปัง', 'เค้ก'], verb: 'ออกจากเตา', start: (k) => `ขนม${k}อย่างเพิ่งออกจากเตาพร้อมกัน`, again: 'ออกจากเตาพร้อมกันอีกครั้ง', pool: [10, 12, 14, 15, 16, 18, 20, 24, 25, 28, 30, 35, 36, 40, 45], most: 360, span: 'ชั่วโมง', rising: true },
  { unit: 'วัน', who: ['แผนกบัญชี', 'แผนกพัสดุ', 'แผนกบุคคล'], verb: 'ส่งรายงาน', start: (k) => `วันนี้${k}แผนกส่งรายงานพร้อมกัน`, again: 'ส่งรายงานวันเดียวกันอีกครั้ง', pool: [6, 7, 8, 10, 12, 14, 15, 20, 21, 28, 30, 35, 42, 45], most: 420, span: 'วัน' },
  { unit: 'นาที', who: ['เครื่องสูบน้ำสวนหน้า', 'เครื่องสูบน้ำสวนข้าง', 'เครื่องสูบน้ำสวนหลัง'], verb: 'เริ่มทำงาน', start: (k) => `${k}เครื่องเพิ่งเริ่มทำงานพร้อมกัน`, again: 'เริ่มทำงานพร้อมกันอีกครั้ง', pool: [12, 15, 16, 18, 20, 24, 25, 30, 32, 35, 36, 40, 45, 48], most: 360, span: 'ชั่วโมง' },
];
const together = balancedTemplate('math.lcm-bells-2', 'math-number', [2, 3], (level) => (level === 2 ? (['next', 'next', 'clock'] as const) : (['next', 'clock', 'times'] as const)), (r, level, kind): Problem => {
  const s = r.pick(CYCLES.filter((c) => kind !== 'clock' || c.unit === 'นาที')), size = level === 2 ? 2 : 3, some = r.shuffle(s.pool).slice(0, size), list = s.rising ? [...some].sort((x, y) => x - y) : some, L = list.reduce(lcm), top = Math.max(...list), low = Math.min(...list), [a, b] = [get(list, 0), get(list, 1)], U = s.unit;
  need(L > top && L <= s.most && (L < a * b || size === 3 || r.chance(0.3)) && L % 5 + L % 2 < 5);
  const facts = `${list.map((v, i) => `${get(s.who, i)}${s.verb}ทุก ${n(v)} ${U}`).join(' ')} ${s.start(size === 2 ? 'ทั้งสอง' : 'ทั้งสาม')}`, check = range(1, L).find((t) => list.every((x) => t % x === 0)) === L, rows = `ต้องหาจำนวนที่น้อยที่สุดซึ่ง ${listed(list)} หารลงตัว คือ ค.ร.น.`;
  const multiples = range(1, L / top).map((i) => i * top), run = multiples.length <= 8 ? `ไล่เลขของรอบที่ยาวสุด: ${multiples.map(n).join(', ')}` : `${n(L)} ÷ ${list.map((x) => `${n(x)} = ${n(L / x)}`).join(` และ ${n(L)} ÷ `)} ลงตัวทุกตัว`;
  const not = (v: number): number => list.find((x) => v % x !== 0) ?? 0;
  const misses: readonly (readonly [number, () => string])[] = [
    [size === 2 && a * b !== L ? a * b : NaN, () => `${n(a)} × ${n(b)} = ${n(a * b)} พร้อมกันจริง แต่ไม่ใช่ครั้งแรก เพราะ ${n(L)} ก็ลงตัวแล้ว`], [size === 3 ? lcm(a, b) === L ? lcm(b, get(list, -1)) === L ? NaN : lcm(b, get(list, -1)) : lcm(a, b) : NaN, () => `คิดครบแค่สองตัว แต่ยังมีอีกตัวที่หารไม่ลงตัว`],
    [sum(list), () => `เอารอบมาบวกกันได้ ${n(sum(list))} แต่ ${n(sum(list))} หารด้วย ${n(not(sum(list)))} ไม่ลงตัว`], [2 * L, () => `${n(2 * L)} พร้อมกันจริง แต่เป็นครั้งที่สอง ครั้งแรกคือ ${n(L)}`], [L / 2, () => `${n(L / 2)} หารด้วย ${n(not(L / 2))} ไม่ลงตัว`],
    [L - top, () => `${n(L - top)} หารด้วย ${n(not(L - top))} ไม่ลงตัว`], [L + top, () => `${n(L + top)} หารด้วย ${n(not(L + top))} ไม่ลงตัว`], [top, () => `${n(top)} คือรอบที่ยาวที่สุด แต่หารด้วย ${n(not(top))} ไม่ลงตัว`], [L + low, () => `${n(L + low)} หารด้วย ${n(not(L + low))} ไม่ลงตัว`], [3 * L, () => `${n(3 * L)} พร้อมกันจริง แต่เป็นครั้งที่สาม ครั้งแรกคือ ${n(L)}`],
  ];
  const trap = `"พร้อมกันอีกครั้ง" ใช้ ค.ร.น. คือ ${n(L)} ไม่ใช่เอารอบมาบวกกัน`;
  if (kind === 'next') return { pattern: 'math.lcm-bells', value: L, show: inUnit(U), check, trap, stem: `${facts} อีกกี่${U}จะ${s.again}`, slips: whole(...misses), steps: [rows, run, `ค.ร.น. = ${n(L)} จึงพร้อมกันอีกครั้งในอีก ${n(L)} ${U}`] };
  if (kind === 'clock') {
    const from = r.int(6, 14) * 60 + r.pick([0, 0, 10, 15, 20, 30, 45]), at = from + L; need(at < 23 * 60);
    return { pattern: 'math.lcm-bells', value: at, show: clock, check, trap, stem: `${facts}เมื่อเวลา ${clock(from)} จะ${s.again}เวลาใด`, slips: whole(...misses).filter((x) => from + x.value < 24 * 60).map((x) => ({ value: from + x.value, why: `${x.why} จึงได้เวลา ${clock(from + x.value)}` })), steps: [rows, `${run} ได้ ค.ร.น. = ${n(L)}`, `${clock(from)} บวก ${n(L)} ${U} เป็น ${clock(at)}`] };
  }
  const big = s.span === 'วัน' ? 1 : 60, count = r.int(2, 9), D = Math.ceil((count * L + r.pick([0, 0, L / 2])) / big) * big, value = Math.floor(D / L); need(value >= 2 && D / big <= (big === 1 ? 365 : s.span === 'ชั่วโมง' ? 12 : 24) && D / big >= 1 && L <= 180);
  const when = big === 1 ? `${n(D)} วัน` : `${n(D / big)} ${s.span}`;
  return {
    pattern: 'math.lcm-bells', value, show: inUnit('ครั้ง'), trap: `หา ค.ร.น. ได้ ${n(L)} ${U}ก่อน แล้วดูว่า ${n(D)} ${U}มีกี่รอบ`, check: check && range(1, D).filter((t) => list.every((x) => t % x === 0)).length === value, stem: `${facts} ภายใน ${when}ข้างหน้าจะ${s.again.replace('อีกครั้ง', 'อีกกี่ครั้ง')} ไม่นับครั้งนี้ แต่ถ้ามีครั้งที่ตรงกับตอนครบเวลาพอดีให้นับด้วย`,
    slips: whole([value + 1, () => `นับครั้งแรกที่โจทย์บอกว่าไม่นับเข้าไปด้วย`], [value - 1, () => (D % L === 0 ? `${n(L)} × ${n(value)} = ${n(D)} ตรงกับตอนครบเวลาพอดี โจทย์บอกให้นับด้วย` : `${n(L)} × ${n(value)} = ${n(L * value)} ยังไม่เกิน ${n(D)} ต้องนับครั้งนี้ด้วย`)], [Math.floor(D / top), () => `นี่คือจำนวนรอบของตัวที่นานสุด ซึ่งไม่ได้ตรงกับตัวอื่นทุกรอบ`], [Math.floor(D / low), () => `นี่คือจำนวนรอบของตัวที่ถี่สุด ซึ่งไม่ได้ตรงกับตัวอื่นทุกรอบ`], [Math.floor(D / sum(list)), () => `เอารอบมาบวกกันเป็น ${n(sum(list))} แล้วไปหาร ต้องใช้ ค.ร.น. ${n(L)}`], [2 * value, () => `ใช้ ${n(L / 2)} เป็นรอบ แต่ ${n(L / 2)} หารด้วย ${n(not(L / 2))} ไม่ลงตัว`], [value / 2, () => `ใช้ ${n(2 * L)} เป็นรอบ แต่ ค.ร.น. คือ ${n(L)}`], [value + 2, () => `${n(L)} × ${n(value + 2)} = ${n(L * (value + 2))} เกิน ${n(D)} ${U}`]),
    steps: [`${rows} ได้ ${n(L)} ${U}`, ...(big === 1 ? [] : [`${when} = ${n(D / big)} × 60 = ${n(D)} ${U}`]), D % L === 0 ? `${n(D)} ÷ ${n(L)} = ${n(value)} ครั้ง` : `${n(D)} ÷ ${n(L)} ได้ ${n(value)} เหลือเศษ ${n(D % L)} จึงพร้อมกัน ${n(value)} ครั้ง`],
  };
}, ['lcm-bells']);

/**
 * The same questions worked as the lesson works them: the walk along the longest round is always written out, the times
 * are added hour by hour, and every reason quotes its numbers. `math.lcm-bells-2` stays above for the questions already answered.
 */
const togetherAgain = balancedTemplate('math.lcm-bells-3', 'math-number', [2, 3], (level) => (level === 2 ? (['next', 'next', 'clock'] as const) : (['next', 'clock', 'times'] as const)), (r, level, kind): Problem => {
  const s = r.pick(CYCLES.filter((c) => kind !== 'clock' || c.unit === 'นาที')), size = level === 2 ? 2 : 3, some = r.shuffle(range(0, 2)).slice(0, size).sort((x, y) => x - y).map((i) => get(s.who, i)).map((who, i) => (size === 2 ? who.replace(/(?<=เครื่องจักร)ตัวที่\S+$/, i === 0 ? 'ตัวเก่า' : 'ตัวใหม่') : who)), picked = r.shuffle(s.pool).slice(0, size), list = s.rising ? [...picked].sort((x, y) => x - y) : picked;
  const L = list.reduce(lcm), top = Math.max(...list), low = Math.min(...list), [a, b] = [get(list, 0), get(list, 1)], U = s.unit, product = list.reduce((x, y) => x * y), total = sum(list);
  need(L > top && L <= s.most && (L < a * b || size === 3 || r.chance(0.3)));
  const w = walk(list); shortWalk(w);
  const facts = `${list.map((v, i) => `${get(some, i)}${s.verb}ทุก ${n(v)} ${U}`).join(' ')} ${s.start(size === 2 ? 'ทั้งสอง' : 'ทั้งสาม')}`, check = w.value === L && range(1, L).find((t) => list.every((x) => t % x === 0)) === L;
  const first = `พร้อมกันอีกครั้ง คือเลขแรกที่ ${listed(list)} หารลงตัวครบทุกตัว เรียกว่า ค.ร.น.`;
  /** A round that does not divide a number, so the reason can name it. A number every round divides is no mistake of this kind. */
  const not = (v: number): number => list.find((x) => v % x !== 0) ?? NaN, off = (v: number, why: string): readonly [number, () => string] => [Number.isNaN(not(v)) ? NaN : v, () => `${why} แต่ ${n(v)} หารด้วย ${n(not(v))} ไม่ลงตัว`];
  const pairs = size === 2 ? [] : list.map((c, i) => { const [x, y] = list.filter((_, j) => j !== i) as [number, number]; return { x, y, c, both: lcm(x, y) }; }).filter((p) => p.both !== L);
  const misses: readonly (readonly [number, () => string])[] = [
    [product === L ? NaN : product, () => `${list.map(n).join(' × ')} = ${n(product)} ตอนนั้นพร้อมกันจริง แต่พร้อมกันไปก่อนแล้วตั้งแต่ ${n(L)}`],
    ...r.shuffle(pairs).map((p): [number, () => string] => [p.both, () => `${n(p.both)} หารด้วย ${n(p.x)} และ ${n(p.y)} ลงตัว แต่หารด้วย ${n(p.c)} ไม่ลงตัว พร้อมกันแค่สองอย่าง`]),
    off(total, `เอารอบมาบวกกัน ${list.map(n).join(' + ')} = ${n(total)}`), [2 * L, () => `${n(2 * L)} พร้อมกันจริง แต่เป็นครั้งที่สอง ครั้งแรกคือ ${n(L)}`],
    off(L - top, `หยุดไล่เร็วไปหนึ่งตัวที่ ${n(L - top)}`), off(L + top, `ไล่เลย ${n(L)} ไปอีกหนึ่งตัวเป็น ${n(L + top)}`), off(top, `${n(top)} คือรอบที่ยาวที่สุด`), off(L / 2, `เอา ${n(L)} มาหารสองอีก`),
  ];
  if (kind === 'next') return { pattern: 'math.lcm-bells', value: L, show: inUnit(U), check, trap: `ต้องหารลงตัวครบทุกรอบ เอา ${list.map(n).join(' + ')} มาบวกกันไม่ได้`, stem: `${facts} อีกกี่${U}จะ${s.again}`, slips: whole(...misses), steps: [first, ...w.lines, w.proof, `จึงพร้อมกันอีกครั้งในอีก ${n(L)} ${U}`] };
  if (kind === 'clock') {
    const from = r.int(6, 14) * 60 + r.pick([0, 0, 10, 15, 20, 30, 45, 50]), at = from + L; need(at < 23 * 60);
    return {
      pattern: 'math.lcm-bells', value: at, show: clock, apart: 1, check, trap: `ได้ ${n(L)} นาทีแล้วต้องบวกกับเวลาเริ่ม ครบ 60 นาทีจึงขึ้นชั่วโมงใหม่`, stem: `${facts}เมื่อเวลา ${clock(from)} จะ${s.again}เวลาใด`,
      slips: whole([carriedAtHundred(from, L), () => `เอานาที ${n(from % 60)} + ${n(L)} = ${n((from % 60) + L)} แล้วทดเมื่อครบ 100 แต่นาทีต้องทดเมื่อครบ 60`], ...misses.filter(([v]) => from + v < 24 * 60).map(([v, why]): [number, () => string] => [from + v, () => `บวก ${n(v)} นาที ${why()}`])),
      steps: [first, ...w.lines, w.proof, laterBy(from, L)],
    };
  }
  const big = s.span === 'วัน' ? 1 : 60, count = r.int(2, 9), D = Math.ceil((count * L + r.pick([0, 0, L / 2])) / big) * big, value = Math.floor(D / L), hours = D / big; need(value >= 2 && hours <= (big === 1 ? 365 : s.span === 'ชั่วโมง' ? 12 : 24) && hours >= 2 && L <= 180);
  const when = big === 1 ? `${n(D)} วัน` : `${n(hours)} ${s.span}`, who = (v: number): string => get(some, list.indexOf(v)), times = (round: number): number => Math.floor(D / round), said = (round: number): string => (D % round === 0 ? `${n(D)} ÷ ${n(round)} = ${n(times(round))}` : `${n(D)} ÷ ${n(round)} ได้ ${n(times(round))}`);
  return {
    pattern: 'math.lcm-bells', value, show: inUnit('ครั้ง'), trap: `พร้อมกันทุก ${n(L)} ${U} จึงหาว่า ${n(D)} ${U}มี ${n(L)} อยู่กี่ก้อน`, check: check && range(1, D).filter((t) => list.every((x) => t % x === 0)).length === value, stem: `${facts} ภายใน ${when}ข้างหน้าจะ${s.again.replace('อีกครั้ง', 'อีกกี่ครั้ง')} ไม่นับครั้งนี้ แต่ถ้ามีครั้งที่ตรงกับตอนครบเวลาพอดีให้นับด้วย`,
    slips: whole(
      [value + 1, () => `${n(value + 1)} คือนับครั้งที่เพิ่งพร้อมกันตอนนี้เข้าไปด้วย แต่โจทย์บอกว่าไม่นับครั้งนี้`],
      [D % L === 0 ? value - 1 : NaN, () => `ตัดครั้งสุดท้ายออก แต่ ${n(L)} × ${n(value)} = ${n(D)} ตรงกับตอนครบเวลาพอดี โจทย์ให้นับด้วย`],
      [times(top), () => `${said(top)} คือจำนวนครั้งของ${who(top)}อย่างเดียว บางครั้งไม่ตรงกับ${who(low)}`],
      ...pairs.map((p): [number, () => string] => [times(p.both), () => `${said(p.both)} แต่ ${n(p.both)} คือรอบที่${who(p.x)}ตรงกับ${who(p.y)}เท่านั้น ยังไม่ได้ดู${who(p.c)}`]),
      [times(low), () => `${said(low)} คือจำนวนครั้งของ${who(low)}อย่างเดียว บางครั้งไม่ตรงกับ${who(top)}`],
      [times(total), () => `เอารอบมาบวกกันเป็น ${n(total)} แล้วคิด ${said(total)} ต้องหารด้วย ค.ร.น. ${n(L)}`],
      [product === L ? NaN : times(product), () => `${said(product)} แต่ ${n(product)} มาจาก ${list.map(n).join(' × ')} ที่จริงพร้อมกันทุก ${n(L)}`],
      [big === 1 ? NaN : Math.floor((hours * 100) / L), () => `คิด ${when}เป็น ${n(hours * 100)} ${U} ที่จริงคือ ${n(hours)} × 60 = ${n(D)}`],
    ),
    steps: [first, ...w.lines, w.proof, `${big === 1 ? '' : `${when}คือ ${n(hours)} × 60 = ${n(D)} ${U} `}${D % L === 0 ? `${n(D)} ÷ ${n(L)} = ${n(value)} จึงพร้อมกันอีก ${n(value)} ครั้ง` : `${n(D)} ÷ ${n(L)} ได้ ${n(value)} เหลือ ${n(D % L)} จึงพร้อมกันอีก ${n(value)} ครั้ง`}`],
  };
}, ['lcm-bells']);

// ---------------------------------------------------------------- the middle of two circles

interface Pair { open: (v: string) => string; unit: string; a: string; b: string; both: string; none: string; onlyA: string; onlyB: string; one: string; any: string }
/** "อย่าง", "แบบ" or "วิชา", as the setting itself says it. */
const sort = (both: string): string => both.split('ทั้งสอง')[1] ?? 'อย่าง';
const same = (open: (v: string) => string, unit: string, any: string, a: string, b: string, both: string, none: string): Pair => ({ open, unit, any, a, b, both, none, onlyA: `${a}อย่างเดียว`, onlyB: `${b}อย่างเดียว`, one: `${any}เพียง${sort(both)}เดียวจากสอง${sort(both)}นี้` });
const PAIRS: readonly Pair[] = [
  same((v) => `เจ้าหน้าที่ในสำนักงานมี ${v} คน`, 'คน', 'ใช้', 'ใช้รถไฟฟ้า', 'ใช้รถเมล์', 'ใช้ทั้งสองอย่าง', 'ไม่ใช้เลยสักอย่าง'),
  same((v) => `ลูกค้าร้านข้าวแกง ${v} คน`, 'คน', 'สั่ง', 'สั่งแกงเขียวหวาน', 'สั่งผัดกะเพรา', 'สั่งทั้งสองอย่าง', 'ไม่สั่งสองอย่างนี้เลย'),
  same((v) => `บ้านในตำบลมี ${v} หลัง`, 'หลัง', 'ติด', 'ติดเครื่องกรองน้ำ', 'ติดแผงโซลาร์', 'ติดทั้งสองอย่าง', 'ไม่ติดเลยสักอย่าง'),
  same((v) => `สมาชิกห้องสมุด ${v} คน`, 'คน', 'ยืม', 'ยืมหนังสือเล่ม', 'ยืมหนังสือเสียง', 'ยืมทั้งสองแบบ', 'ไม่ยืมเลยสักแบบ'),
  same((v) => `ผู้เข้าอบรม ${v} คน`, 'คน', 'ลงเรียน', 'ลงเรียนภาษาอังกฤษ', 'ลงเรียนคอมพิวเตอร์', 'ลงเรียนทั้งสองวิชา', 'ไม่ลงเรียนสองวิชานี้เลย'),
  same((v) => `นาในตำบลมี ${v} แปลง`, 'แปลง', 'ใส่', 'ใส่ปุ๋ยหมัก', 'ใส่ปุ๋ยคอก', 'ใส่ทั้งสองอย่าง', 'ไม่ใส่เลยสักอย่าง'),
  same((v) => `นักท่องเที่ยว ${v} คน`, 'คน', 'ซื้อ', 'ซื้อผ้าไหม', 'ซื้อเครื่องเงิน', 'ซื้อทั้งสองอย่าง', 'ไม่ซื้อเลยสักอย่าง'),
  same((v) => `เอกสารที่ส่งมา ${v} ชุด`, 'ชุด', 'แนบ', 'แนบสำเนาบัตร', 'แนบรูปถ่าย', 'แนบทั้งสองอย่าง', 'ไม่แนบเลยสักอย่าง'),
];
const twoSets = balancedTemplate('math.two-sets-2', 'math-number', [2, 3], (level) => (level === 2 ? (['all', 'none', 'none'] as const) : (['none', 'one', 'percent', 'parts'] as const)), (r, level, kind): Problem => {
  const s = r.pick(PAIRS), U = s.unit, show = inUnit(U), pc = kind === 'percent', N = r.pick([40, 50, 60, 80, 100, 120, 150, 160, 200, 250, 300, 400]), pct = (v: number): number => (N * v * 5) / 100;
  const big = level === 2 ? 30 : 60, [x, y, both, some] = pc ? [pct(r.int(2, 8)), pct(r.int(2, 8)), pct(r.int(1, 6)), 0] : [r.int(6, big), r.int(6, big), r.int(4, big), r.int(3, 25)], T = pc ? N : x + y + both + (kind === 'all' ? 0 : some), none = T - x - y - both, a = x + both, b = y + both, least = T - none;
  need([x, y, both].every(Number.isInteger) && none >= (kind === 'all' ? 0 : 1) && new Set([x, y, both, none]).size === 4 && a !== b);
  const ask = `มี${U === 'หลัง' ? 'บ้าน' : U === 'ชุด' ? 'เอกสาร' : U === 'แปลง' ? 'นา' : 'คน'}ที่${s.both}กี่${U}`, trap = `พวกที่${s.both}ถูกนับทั้งใน ${n(a)} และใน ${n(b)} ผลบวกจึงเกินมาเท่ากับจำนวนนี้พอดี`, check = close(x + y + both + none, T);
  const common: readonly (readonly [number, () => string])[] = [
    [x, () => `นี่คือพวกที่${s.onlyA} ไม่ใช่พวกที่${s.both}`], [y, () => `นี่คือพวกที่${s.onlyB} ไม่ใช่พวกที่${s.both}`], [Math.abs(a - b), () => `เอา ${n(Math.max(a, b))} ลบ ${n(Math.min(a, b))} ได้แค่ผลต่างของสองกลุ่ม`], [x + y, () => `นี่คือพวกที่เลือกอย่างเดียว รวมสองฝั่ง ${n(x)} + ${n(y)}`],
    [both / 2, () => `ได้ ${n(both)} แล้วหารสองอีก แต่พวกที่${s.both}ถูกนับเกินมาแค่รอบเดียว`],
  ];
  if (kind === 'parts') return {
    pattern: 'math.two-sets', value: both, show, check, trap: `สี่พวกรวมกันต้องได้ ${n(T)} เอาสามพวกที่รู้แล้วไปลบออก`, stem: `${s.open(n(T))} ${s.onlyA} ${n(x)} ${U} ${s.onlyB} ${n(y)} ${U} ${s.none} ${n(none)} ${U} ${ask}`,
    slips: whole([both + none, () => `ลืมลบพวกที่${s.none} ${n(none)} ${U}`], [x + y, () => `${n(x)} + ${n(y)} คือพวกที่เลือกอย่างเดียว ยังไม่ได้เอาไปลบจาก ${n(T)}`], [both + y, () => `ลบแค่พวกที่${s.onlyA} แต่ยังไม่ได้ลบพวกที่${s.onlyB} ${n(y)} ${U}`], [both + x, () => `ลบแค่พวกที่${s.onlyB} แต่ยังไม่ได้ลบพวกที่${s.onlyA} ${n(x)} ${U}`], [both - none, () => `ลบ ${n(none)} ซ้ำสองครั้ง`], [both / 2, () => `ได้ ${n(both)} แล้วหารสองอีก ตรงนี้แต่ละพวกไม่ซ้ำกัน ไม่ต้องหาร`], [Math.abs(x - y), () => `เอา ${n(Math.max(x, y))} ลบ ${n(Math.min(x, y))} ได้แค่ผลต่างของสองฝั่ง`], [none, () => `นี่คือพวกที่${s.none}`]),
    steps: [`สามพวกที่รู้แล้ว ${n(x)} + ${n(y)} + ${n(none)} = ${n(x + y + none)} ${U}`, `${s.both} ${n(T)} − ${n(x + y + none)} = ${n(both)} ${U}`],
  };
  if (kind === 'one') return {
    pattern: 'math.two-sets', value: both, show, check: close(a + b - 2 * both, x + y) && check, trap: `${n(a)} + ${n(b)} นับพวกที่${s.both}สองครั้ง จึงต้องหาร 2 ตอนท้าย`, stem: `${s.open(n(T))} ${s.a} ${n(a)} ${U} ${s.b} ${n(b)} ${U} และ${s.one} ${n(x + y)} ${U} ${ask}`,
    slips: whole([2 * both, () => `ลบแล้วได้ ${n(2 * both)} แต่ยังไม่ได้หาร 2 เพราะพวกที่${s.both}ถูกนับสองครั้ง`], [a + b - T, () => `ใช้ทั้งหมด ${n(T)} มาลบ แต่ ${n(T)} ยังมีพวกที่${s.none}ปนอยู่`], [T - x - y, () => `เอา ${n(T)} ลบ ${n(x + y)} แต่ยังมีพวกที่${s.none}ปนอยู่`], ...common.slice(0, 3), [both / 2, () => `หารสองเกินมาหนึ่งครั้ง`], [none, () => `นี่คือพวกที่${s.none}`]),
    steps: [`${n(a)} + ${n(b)} = ${n(a + b)} นับพวกที่${s.both}สองครั้ง`, `ตัดพวกที่เลือกอย่างเดียวออก ${n(a + b)} − ${n(x + y)} = ${n(2 * both)}`, `หาร 2 ได้ ${n(both)} ${U}`],
  };
  if (pc) {
    const p = (v: number): string => `ร้อยละ ${n((v / N) * 100)}`, q = (both / N) * 100;
    return {
      pattern: 'math.two-sets', value: both, show, check, trap: `ร้อยละ ${n(q)} ยังไม่ใช่คำตอบ โจทย์ถามเป็น${U} ต้องคิดจาก ${n(N)}`, stem: `${s.open(n(T))} ${s.a}${p(a)} ${s.b}${p(b)} ${s.none}${p(none)} ${ask}`,
      slips: whole([q === both ? NaN : q, () => `นี่คือร้อยละ ${n(q)} ยังไม่ได้เปลี่ยนเป็น${U}`], [both - none, () => `ลืมหักพวกที่${s.none}ออกจาก 100 ก่อน`], [both + none, () => `หักพวกที่${s.none}ซ้ำสองครั้ง`], ...common),
      steps: [`${s.a}หรือ${s.b}อย่างน้อยหนึ่งอย่าง ร้อยละ 100 − ${n((none / N) * 100)} = ${n((least / N) * 100)}`, `ทั้งสองอย่าง ร้อยละ ${n((a / N) * 100)} + ${n((b / N) * 100)} − ${n((least / N) * 100)} = ${n(q)}`, `ร้อยละ ${n(q)} ของ ${n(N)} คือ ${n(both)} ${U}`],
    };
  }
  const all = kind === 'all';
  return {
    pattern: 'math.two-sets', value: both, show, check, trap, stem: all ? `${s.open(n(T))} ทุก${U}${s.any}อย่างน้อยหนึ่ง${sort(s.both)} ${s.a} ${n(a)} ${U} ${s.b} ${n(b)} ${U} ${ask}` : `${s.open(n(T))} ${s.a} ${n(a)} ${U} ${s.b} ${n(b)} ${U} ${s.none} ${n(none)} ${U} ${ask}`,
    slips: whole(...(all ? [] : [[both - none, () => `เอา ${n(T)} มาลบเลย ลืมหักพวกที่${s.none} ${n(none)} ${U}ออกก่อน`], [both + none, () => `หักพวกที่${s.none}ซ้ำสองครั้ง`]] as const), ...common, [Math.min(a, b), () => `คิดว่ากลุ่มที่น้อยกว่าเลือกทั้งสองอย่างทุก${U}`], [2 * both, () => `นับส่วนที่ซ้ำสองรอบ แต่ผลบวกเกินมาแค่ ${n(both)}`]),
    steps: [...(all ? [] : [`เลือกอย่างน้อยหนึ่งอย่าง ${n(T)} − ${n(none)} = ${n(least)} ${U}`]), `เอาสองกลุ่มมาบวก ${n(a)} + ${n(b)} = ${n(a + b)} ${U}`, `เกินมา ${n(a + b)} − ${n(least)} = ${n(both)} คือพวกที่ถูกนับสองครั้ง`],
  };
}, ['two-sets']);

/**
 * The same four questions, each with a pattern of its own so that a short test cannot miss a method. Groups have a size that fits
 * the place, percents are never taken of 100 people, and the working fills the boxes of the lesson's table.
 */
const twoCircles = balancedTemplate('math.two-sets-3', 'math-number', [2, 3], (level) => (level === 2 ? (['all', 'none', 'none'] as const) : (['none', 'one', 'percent', 'parts'] as const)), (r, level, kind): Problem => {
  const s = circle(r), U = s.unit, show = inUnit(U), ask = `มี${s.who}ที่${s.both}กี่${U}`;
  if (kind === 'percent') {
    const N = r.pick([40, 60, 80, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300, 320, 360, 400]), [x, y, q] = [r.int(2, 8) * 5, r.int(2, 8) * 5, r.int(1, 6) * 5], none = 100 - x - y - q, a = x + q, b = y + q, value = (N * q) / 100, least = 100 - none, of = (v: number): number => (N * v) / 100;
    need(N >= s.size[0] && N <= s.size[1] && none >= 5 && new Set([x, y, q, none]).size === 4 && a !== b && Number.isInteger(value) && value !== q);
    const turned = (v: number): string => `ร้อยละ ${n(v)} ของ ${n(N)} จึงได้ ${n(of(v))} ${U}`;
    return {
      pattern: 'math.two-sets-percent', value, show, trap: `ได้ร้อยละ ${n(q)} แล้วยังไม่จบ โจทย์ถามเป็น${U} ต้องคิดร้อยละ ${n(q)} ของ ${n(N)}`, check: close(of(x) + of(y) + value + of(none), N),
      stem: `${s.open(n(N))} ${s.a}ร้อยละ ${n(a)} ${s.b}ร้อยละ ${n(b)} ${s.none}ร้อยละ ${n(none)} ${ask}`,
      slips: whole(
        [q, () => `${n(q)} คือร้อยละ มาจาก ${n(a)} + ${n(b)} − ${n(least)} ยังไม่ได้คิดเป็น${U}จาก ${n(N)}`],
        [a + b > 100 ? of(a + b - 100) : NaN, () => `เอา ${n(a)} + ${n(b)} − 100 = ${n(a + b - 100)} ลืมเอาร้อยละ ${n(none)} ที่${s.none}ออกก่อน ${turned(a + b - 100)}`],
        [of(Math.abs(a - b)), () => `เอา ${n(Math.max(a, b))} − ${n(Math.min(a, b))} = ${n(Math.abs(a - b))} เป็นแค่ผลต่างของสองกลุ่ม ${turned(Math.abs(a - b))}`],
        [of(x), () => `${n(a)} − ${n(q)} = ${n(x)} คือพวกที่${s.onlyA} ${turned(x)}`], [of(y), () => `${n(b)} − ${n(q)} = ${n(y)} คือพวกที่${s.onlyB} ${turned(y)}`],
        [value / 2, () => `ได้ร้อยละ ${n(q)} แล้วหารสองอีก แต่พวกที่${s.both}ถูกนับเกินมาแค่รอบเดียว`], [of(none), () => `${n(of(none))} คือพวกที่${s.none} มาจากร้อยละ ${n(none)} ของ ${n(N)}`],
        [of(least), () => `100 − ${n(none)} = ${n(least)} คือพวกที่${s.least} ${turned(least)}`],
      ),
      steps: [`คิดเหมือนมี 100 ${U} ${s.least} 100 − ${n(none)} = ${n(least)}`, `บวก ${n(a)} + ${n(b)} = ${n(a + b)} เกินมา ${n(a + b)} − ${n(least)} = ${n(q)} คือร้อยละ ${n(q)} ที่${s.both}`, percentOf(q, N, U), boxes(s, { onlyA: x, onlyB: y, both: q, none })],
    };
  }
  const p = parts(r, s, level === 2 ? 35 : 80, kind === 'all'), { onlyA: x, onlyB: y, both, none } = p, a = x + both, b = y + both, T = x + y + both + none, least = T - none, sum = a + b, check = close(x + y + both + none, T) && close(sum - least, both), big = Math.max(a, b), small = Math.min(a, b);
  const said = { x: `เอาช่อง ทั้งคู่ ${n(both)} ออกจาก ${n(a)} ได้ ${n(x)} คือพวกที่${s.onlyA} ไม่ใช่พวกที่${s.both}`, y: `เอาช่อง ทั้งคู่ ${n(both)} ออกจาก ${n(b)} ได้ ${n(y)} คือพวกที่${s.onlyB} ไม่ใช่พวกที่${s.both}`, gap: `เอา ${n(big)} − ${n(small)} = ${n(big - small)} เป็นแค่ผลต่างของสองกลุ่ม` };
  if (kind === 'parts') { const known = x + y + none; return {
    pattern: 'math.two-sets-parts', value: both, show, check, trap: `สี่ช่องรวมกันต้องได้ ${n(T)} เอาสามช่องที่รู้แล้วไปลบออก`, stem: `${s.open(n(T))} ${s.onlyA} ${n(x)} ${U} ${s.onlyB} ${n(y)} ${U} ${s.none} ${n(none)} ${U} ${ask}`,
    slips: whole([both + none, () => `${n(T)} − ${n(x)} − ${n(y)} = ${n(both + none)} ลืมลบพวกที่${s.none} ${n(none)} ${U}`], [x + y, () => `${n(x)} + ${n(y)} = ${n(x + y)} คือพวกที่${s.one} ยังไม่ได้เอาไปลบจาก ${n(T)}`], [both + y, () => `${n(T)} − ${n(x)} − ${n(none)} = ${n(both + y)} ลืมลบพวกที่${s.onlyB} ${n(y)} ${U}`], [both + x, () => `${n(T)} − ${n(y)} − ${n(none)} = ${n(both + x)} ลืมลบพวกที่${s.onlyA} ${n(x)} ${U}`], [both / 2, () => `ได้ ${n(both)} แล้วหารสองอีก ข้อนี้ไม่มีใครถูกนับซ้ำ ไม่ต้องหาร`], [Math.abs(x - y), () => `เอา ${n(Math.max(x, y))} − ${n(Math.min(x, y))} = ${n(Math.abs(x - y))} เป็นแค่ผลต่างของสองฝั่ง`], [none, () => `${n(none)} คือพวกที่${s.none} โจทย์ถามช่อง ทั้งคู่`], [both - none, () => `${n(T)} − ${n(known)} − ${n(none)} = ${n(both - none)} ลบพวกที่${s.none}ซ้ำสองครั้ง`], [known, () => `${n(x)} + ${n(y)} + ${n(none)} = ${n(known)} คือสามช่องที่รู้ ต้องเอาไปลบจาก ${n(T)} ก่อน`]),
    steps: [`สามช่องที่รู้ ${n(x)} + ${n(y)} + ${n(none)} = ${n(known)}`, `ช่อง ทั้งคู่ ${n(T)} − ${n(known)} = ${n(both)} ${U}`, boxes(s, p)],
  }; }
  if (kind === 'one') return {
    pattern: 'math.two-sets-one', value: both, show, check: check && close(sum - 2 * both, x + y), trap: `${n(a)} + ${n(b)} นับพวกที่${s.both}สองรอบ จึงต้องหารสองตอนท้าย`, stem: `${s.open(n(T))} ${s.a} ${n(a)} ${U} ${s.b} ${n(b)} ${U} ${s.justOne} ${n(x + y)} ${U} ${ask}`,
    slips: whole([2 * both, () => `${n(a)} + ${n(b)} − ${n(x + y)} = ${n(2 * both)} ยังไม่ได้หารสอง พวกที่${s.both}ถูกนับสองรอบอยู่`], [T - x - y, () => `เอา ${n(T)} − ${n(x + y)} = ${n(T - x - y)} แต่ในนี้ยังมีพวกที่${s.none}ปนอยู่`], [sum - T, () => `เอา ${n(a)} + ${n(b)} − ${n(T)} = ${n(sum - T)} แต่ใน ${n(T)} ยังมีพวกที่${s.none}ปนอยู่`], [x, () => said.x], [y, () => said.y], [big - small, () => said.gap], [both / 2, () => `${n(2 * both)} ÷ 2 = ${n(both)} แล้วหารสองซ้ำอีกรอบ`]),
    steps: [`บวกสองกลุ่ม ${n(a)} + ${n(b)} = ${n(sum)}`, `เอาพวกที่${s.justOne.split('จากสอง')[0] ?? ''}ออก ${n(sum)} − ${n(x + y)} = ${n(2 * both)} เหลือแต่พวกที่ถูกนับสองรอบ`, `หารสอง ${n(2 * both)} ÷ 2 = ${n(both)} ${U}`, `ตรวจ ${s.boxA} ${n(a)} − ${n(both)} = ${n(x)} ${s.boxB} ${n(b)} − ${n(both)} = ${n(y)} รวม ${n(x)} + ${n(y)} = ${n(x + y)} ตรงกับที่โจทย์บอก`],
  };
  const all = kind === 'all';
  return {
    pattern: 'math.two-sets', value: both, show, check, trap: `พวกที่${s.both}ถูกนับทั้งใน ${n(a)} และใน ${n(b)} ผลบวกจึงเกินมาเท่ากับจำนวนนี้พอดี ไม่ต้องหารสอง`,
    stem: all ? r.pick([`${s.open(n(T))} ${s.every} ${s.a} ${n(a)} ${U} ${s.b} ${n(b)} ${U} ${ask}`, `${s.open(n(T))} ${s.a} ${n(a)} ${U} ${s.b} ${n(b)} ${U} ${s.every} ${ask}`]) : `${s.open(n(T))} ${s.a} ${n(a)} ${U} ${s.b} ${n(b)} ${U} ${s.none} ${n(none)} ${U} ${ask}`,
    slips: whole(...(all ? [] : [[sum > T ? sum - T : NaN, () => `เอา ${n(a)} + ${n(b)} − ${n(T)} = ${n(sum - T)} ลืมเอา ${n(none)} ${U}ที่${s.none}ออกก่อน`], [both + none, () => `เอา ${n(none)} ${U}ที่${s.none}ออกสองครั้ง เหลือ ${n(T)} − ${n(none)} − ${n(none)} = ${n(least - none)} จึงได้ ${n(sum)} − ${n(least - none)} = ${n(both + none)}`], [least, () => `${n(T)} − ${n(none)} = ${n(least)} คือพวกที่${s.least} ยังไม่ได้ดูส่วนที่เกิน`]] as const), [both / 2, () => `ได้ ${n(both)} แล้วหารสองอีก แต่พวกที่${s.both}ถูกนับเกินมาแค่รอบเดียว`], [x, () => said.x], [y, () => said.y], [x + y, () => `${n(x)} + ${n(y)} = ${n(x + y)} คือพวกที่${s.one} รวมสองฝั่ง`], [big - small, () => said.gap], [small, () => `คิดว่ากลุ่มที่น้อยกว่า ${n(small)} ${U} ${s.both}ทุก${U}`]),
    steps: [...(all ? [] : [`เอาออก ${n(T)} − ${n(none)} = ${n(least)} คือพวกที่${s.least}`]), `บวก ${n(a)} + ${n(b)} = ${n(sum)}`, `เกินมา ${n(sum)} − ${n(least)} = ${n(both)} คือพวกที่${s.both}`, boxes(s, p)],
  };
}, ['two-sets', 'two-sets-one', 'two-sets-parts', 'two-sets-percent']);

// ---------------------------------------------------------------- every pair once

const choose2 = (k: number): number => (k * (k - 1)) / 2;
interface Meet { who: string; unit: string; one: string; act: string; count: string; start: string; many: string; twice?: string; /** The largest believable number of them. */ most: number; /** New ones who come later. */ late?: string; /** For married couples: whom each one meets, and that nobody meets twice. */ each?: readonly [string, string]; /** Why some of them do not meet each other, and how many those can be. */ apart?: readonly [string, number] }
const MEETS: readonly Meet[] = [
  { who: 'ผู้เข้าประชุม', unit: 'คน', one: 'คน', act: 'จับมือกันทุกคู่ คู่ละหนึ่งครั้ง', count: 'ครั้ง', start: 'จับมือทั้งหมด', many: 'ครั้ง', most: 30, late: 'มีคนมาเพิ่มอีก', apart: ['มาจากหน่วยงานเดียวกัน', 8] },
  { who: 'นักหมากรุก', unit: 'คน', one: 'คน', act: 'แข่งแบบพบกันหมด คู่ละหนึ่งกระดาน', count: 'กระดาน', start: 'แข่งทั้งหมด', many: 'กระดาน', twice: 'แข่งแบบพบกันหมด คู่ละสองกระดาน', most: 20 },
  { who: 'ทีมฟุตบอลหมู่บ้าน', unit: 'ทีม', one: 'ทีม', act: 'แข่งแบบพบกันหมด คู่ละหนึ่งนัด', count: 'นัด', start: 'แข่งทั้งหมด', many: 'นัด', twice: 'แข่งแบบพบกันหมด เหย้าและเยือน', most: 20 },
  { who: 'หมู่บ้าน', unit: 'แห่ง', one: 'แห่ง', act: 'มีถนนสายตรงเชื่อมถึงกันทุกคู่ คู่ละหนึ่งสาย', count: 'สาย', start: 'มีถนนทั้งหมด', many: 'สาย', most: 10 },
  { who: 'เพื่อนเก่า', unit: 'คน', one: 'คน', act: 'โทรหากันครบทุกคู่ คู่ละหนึ่งสาย', count: 'สาย', start: 'โทรทั้งหมด', many: 'สาย', most: 24, late: 'มีเพื่อนเข้ากลุ่มเพิ่มอีก', each: ['โทรคุยกับ', 'สองคนใดคุยกันแล้วจะไม่โทรซ้ำ'], apart: ['อยู่บ้านเดียวกัน', 4] },
  { who: 'แขกในงานเลี้ยง', unit: 'คน', one: 'คน', act: 'ชนแก้วกันครบทุกคู่ คู่ละหนึ่งครั้ง', count: 'ครั้ง', start: 'ชนแก้วทั้งหมด', many: 'ครั้ง', most: 30, late: 'มีคนมาเพิ่มอีก', each: ['ชนแก้วกับ', 'สองคนใดชนแก้วกันแล้วจะไม่ชนซ้ำ'], apart: ['มาจากครอบครัวเดียวกัน', 6] },
  { who: 'ทีมตะกร้อ', unit: 'ทีม', one: 'ทีม', act: 'แข่งแบบพบกันหมด คู่ละหนึ่งแมตช์', count: 'แมตช์', start: 'แข่งทั้งหมด', many: 'แมตช์', twice: 'แข่งแบบพบกันหมด คู่ละสองแมตช์', most: 20 },
];
const [handshakes, handshakesAgain] = versions('math.handshakes', 'math-number', [2, 3], (level) => (level === 2 ? (['pairs', 'days', 'join', 'join'] as const) : (['twice', 'back', 'days2', 'without', 'without'] as const)), (r, _level, kind, wide): Offer => {
  const s = r.pick(MEETS.filter((m) => kind === 'twice' || kind === 'days2' || kind === 'days' ? m.twice !== undefined : kind === 'join' || kind === 'without' ? m.unit === 'คน' && m.twice === undefined : true)), k = r.int(5, Math.min(wide ? 30 : 25, s.most)), C = choose2(k), U = s.unit, show = inUnit(s.count);
  const pairs = range(1, k - 1).reduce((a, b) => a + b, 0) === C, half = `แต่ละ${U}เจออีก ${n(k - 1)} ${U} ได้ ${n(k)} × ${n(k - 1)} = ${n(k * (k - 1))}`, cut = `คู่เดียวกันถูกนับสองครั้ง จึงหาร 2 ได้ ${n(C)} ${s.count}`;
  const direct = s.twice?.includes('เหย้า') === true ? `เหย้ากับเยือนนับเป็นคนละนัด ทุก${U}เป็นเจ้าบ้าน ${n(k - 1)} นัด ไม่ต้องหาร 2 ได้ ` : `คู่ละสอง${s.count} นับคู่เดียวกันสองครั้งจึงถูกแล้ว ไม่ต้องหาร 2 ได้ `;
  const near: readonly (readonly [number, () => string])[] = [
    [k * (k - 1), () => `${n(k)} × ${n(k - 1)} นับคู่เดียวกันสองครั้ง ต้องหาร 2`], [choose2(k + 1), () => `คิดแต่ละ${U}เจอครบ ${n(k)} ${U} แบบนั้นนับรวมตัวเองด้วย`], [choose2(k - 1), () => `นับคนขาดไป 1 คิดเหมือนมี ${n(k - 1)} ${U}`.replace('นับคน', `นับ${U}`)], [k * k, () => `${n(k)} × ${n(k)} นับการเจอตัวเองและนับแต่ละคู่สองครั้ง`], [C + k - 1, () => `นับของ${U}แรก ${n(k - 1)} ${s.count}ซ้ำอีกรอบ`], [C - (k - 1), () => `ลืมนับของ${U}แรก ${n(k - 1)} ${s.count}`], [2 * k, () => `เอา 2 คูณ ${n(k)} แต่แต่ละ${U}เจอหลาย${U} ไม่ใช่แค่ 2`],
  ];
  if (kind === 'pairs') return { pattern: 'math.handshakes', value: C, show, check: pairs, trap: `คู่เดียวกันนับแค่ครั้งเดียว ต้องหาร ${n(k * (k - 1))} ด้วย 2`, stem: `${s.who} ${n(k)} ${U} ${s.act} รวมแล้วกี่${s.count}`, slips: whole(...near), steps: [half, cut] };
  if (kind === 'twice') return {
    pattern: 'math.handshakes', value: 2 * C, show, check: pairs, trap: `คู่ละสอง${s.count} ได้ ${n(C)} คู่ × 2`, stem: `${s.who} ${n(k)} ${U} ${get([s.twice ?? ''], 0)} รวมแล้วกี่${s.count}`,
    slips: whole([C, () => `${n(C)} คือจำนวนคู่ แต่ละคู่แข่งสอง${s.count} ต้องคูณ 2`], [k * k, () => `${n(k)} × ${n(k)} นับการแข่งกับตัวเองด้วย แต่ละ${U}เจออีกแค่ ${n(k - 1)} ${U}`], [4 * C, () => `คูณ 2 ซ้ำสองครั้ง ${n(k)} × ${n(k - 1)} นับครบสอง${s.count}ต่อคู่แล้ว`], [(k + 1) * k, () => `คิดเหมือนมี ${n(k + 1)} ${U}`], [(k - 1) * (k - 2), () => `คิดเหมือนมี ${n(k - 1)} ${U}`], [2 * C - k, () => `หัก ${n(k)} ออกอีกครั้ง ทั้งที่ ${n(k)} × ${n(k - 1)} ไม่ได้นับตัวเองอยู่แล้ว`], [2 * C + 2, () => `นับเกินไปหนึ่งคู่`]),
    steps: [`จำนวนคู่ ${n(k)} × ${n(k - 1)} ÷ 2 = ${n(C)} คู่`, `คู่ละสอง${s.count} รวม ${n(C)} × 2 = ${n(2 * C)} ${s.count}`],
    third: () => ({ trap: `คู่ละสอง${s.count} จึงเป็น ${n(k)} × ${n(k - 1)} พอดี ไม่ต้องหาร 2`, steps: [`แต่ละ${U}เจออีก ${n(k - 1)} ${U}`, `${direct}${n(k)} × ${n(k - 1)} = ${n(2 * C)} ${s.count}`] }),
  };
  // The largest number that times the one before it stays within the printed count: the answer of someone who forgot to double it.
  const root = range(2, k).findLast((v) => v * (v - 1) <= C) ?? NaN;
  if (kind === 'back') return {
    pattern: 'math.handshakes', value: k, show: inUnit(U), check: pairs, more: () => whole([k / 2, () => `ได้ ${n(k)} × ${n(k - 1)} = ${n(2 * C)} แล้วหารสองอีก แต่ ${n(k)} คือคำตอบแล้ว`], [C, () => `${n(C)} คือจำนวน${s.count} ไม่ใช่จำนวน${U}`], [2 * C, () => `${n(C)} × 2 = ${n(2 * C)} ยังต้องแยกเป็น ${n(k)} × ${n(k - 1)} ก่อน`], [root, () => `ลืมคูณ ${n(C)} ด้วย 2 จึงหยุดที่ ${n(root)} × ${n(root - 1)} = ${n(root * (root - 1))}`], [k * 2 - 1, () => `${n(k)} + ${n(k - 1)} = ${n(2 * k - 1)} เอาสองตัวที่คูณกันมาบวก`]), trap: `จำนวน${U}คูณกับจำนวนที่น้อยกว่าอยู่ 1 ต้องได้ 2 × ${n(C)} = ${n(2 * C)}`, stem: `${s.who}กลุ่มหนึ่ง ${s.act} นับได้รวม ${n(C)} ${s.count} กลุ่มนี้มีกี่${U}`,
    slips: whole([k - 1, () => `${n(k - 1)} คือจำนวนที่แต่ละ${U}เจอ ต้องนับตัวเองอีก 1`], [k + 1, () => `ถ้ามี ${n(k + 1)} ${U}จะได้ ${n(choose2(k + 1))} ${s.count} ไม่ใช่ ${n(C)}`], [C / 2, () => `เอา ${n(C)} หาร 2 เหมือน${U}หนึ่งอยู่ได้คู่เดียว แต่${U}หนึ่งอยู่ได้หลายคู่`], [k - 2, () => `ถ้ามี ${n(k - 2)} ${U}จะได้ ${n(choose2(k - 2))} ${s.count} ไม่ใช่ ${n(C)}`], [k + 2, () => `ถ้ามี ${n(k + 2)} ${U}จะได้ ${n(choose2(k + 2))} ${s.count} ไม่ใช่ ${n(C)}`], [2 * k, () => `ถ้ามี ${n(2 * k)} ${U}จะได้ ${n(choose2(2 * k))} ${s.count} ไม่ใช่ ${n(C)}`], [k - 3, () => `ถ้ามี ${n(k - 3)} ${U}จะได้ ${n(choose2(k - 3))} ${s.count} ไม่ใช่ ${n(C)}`]),
    steps: [`จำนวน${U} × (จำนวน${U} − 1) ÷ 2 = ${n(C)}`, `จำนวน${U} × (จำนวน${U} − 1) = ${n(C)} × 2 = ${n(2 * C)}`, `${n(k)} × ${n(k - 1)} = ${n(2 * C)} จึงมี ${n(k)} ${U}`],
  };
  if (kind === 'days' || kind === 'days2') {
    const two = kind === 'days2', games = two ? 2 * C : C, per = r.int(2, 12), value = games / per; need(Number.isInteger(value) && value >= 3 && value <= 90 && 2 * per <= k + (two ? 1 : 0) && per !== value);
    const last = two ? [`จำนวนคู่ ${n(k)} × ${n(k - 1)} ÷ 2 = ${n(C)} คู่`, `คู่ละสอง${s.count} รวม ${n(games)} ${s.count}`] : [half, cut];
    return {
      pattern: 'math.handshakes', value, show: inUnit('วัน'), check: pairs, trap: `หาจำนวน${s.count}ทั้งหมดก่อน คือ ${n(games)} แล้วจึงหารด้วย ${n(per)}`, stem: `${s.who} ${n(k)} ${U} ${two ? (s.twice ?? '') : s.act} ถ้าจัดวันละ ${n(per)} ${s.count} ต้องใช้กี่วันจึงจะแข่งครบ`,
      more: () => whole([games, () => `${n(games)} คือจำนวน${s.count}ทั้งหมด ยังต้องหารด้วยวันละ ${n(per)} ${s.count}`], [k, () => `${n(k)} คือจำนวน${U} โจทย์ถามจำนวนวัน`], [((two ? 2 : 1) * k) / per, () => `เอา ${n((two ? 2 : 1) * k)} หาร ${n(per)} แต่จำนวน${s.count}ทั้งหมดคือ ${n(games)}`], [games - per, () => `เอา ${n(games)} ลบ ${n(per)} แต่แบ่งเป็นวันละ ${n(per)} ต้องหาร`]),
      slips: whole([two ? C / per : (2 * C) / per, () => (two ? `คิดแค่คู่ละหนึ่ง${s.count} ได้ ${n(C)} ${s.count} ที่จริงมี ${n(games)}` : `นับคู่ซ้ำเป็น ${n(2 * C)} ${s.count} ที่จริงมี ${n(C)}`)], [Math.ceil((k * k) / per), () => `ใช้ ${n(k)} × ${n(k)} แบบนั้นนับการแข่งกับตัวเองด้วย`], [value + 1, () => `${n(per)} × ${n(value)} = ${n(games)} ครบแล้ว ไม่ต้องเพิ่มวัน`], [value - 1, () => `${n(per)} × ${n(value - 1)} = ${n(per * (value - 1))} ยังไม่ครบ ${n(games)} ${s.count}`], [two ? 2 * value : value / 2, () => (two ? `คูณสองซ้ำอีกครั้ง ทั้งที่ ${n(games)} ครบสอง${s.count}ต่อคู่แล้ว` : `หารสองซ้ำอีกครั้ง ทั้งที่ ${n(C)} ไม่มีคู่ซ้ำแล้ว`)], [Math.ceil(choose2(k + 1) / per) === value ? NaN : Math.ceil(((two ? 2 : 1) * choose2(k + 1)) / per), () => `คิดเหมือนมี ${n(k + 1)} ${U}`], [Math.ceil(((two ? 2 : 1) * choose2(k - 1)) / per), () => `คิดเหมือนมี ${n(k - 1)} ${U}`], [value + 2, () => `${n(per)} × ${n(value)} = ${n(games)} ครบแล้ว ไม่ต้องเพิ่มวัน`]),
      ...(two ? { third: () => ({ steps: [`แต่ละ${U}เจออีก ${n(k - 1)} ${U}`, `${direct}${n(k)} × ${n(k - 1)} = ${n(games)} ${s.count}`, `วันละ ${n(per)} ${s.count} ใช้ ${n(games)} ÷ ${n(per)} = ${n(value)} วัน`] }) } : {}),
      steps: [...last, `วันละ ${n(per)} ${s.count} ใช้ ${n(games)} ÷ ${n(per)} = ${n(value)} วัน`],
    };
  }
  const verb = s.act.slice(0, s.act.indexOf('กัน')), seen = s.act.split('กัน')[0] ?? '';
  if (kind === 'join') {
    const m = r.int(2, wide ? 12 : 8), total = choose2(k + m), value = total - C; need(k <= (wide ? 28 : 20) && k + m <= s.most && value !== C && m !== k);
    return {
      pattern: 'math.handshakes', value, show, check: value === k * m + choose2(m), trap: `${U}ที่มาทีหลังต้องเจอทั้ง${U}เดิม ${n(k)} ${U} และเจอกันเองด้วย`, stem: `${s.who} ${n(k)} ${U} ${s.act.replace(/(?:ครบ)?ทุกคู่/, 'ครบทุกคู่แล้ว')} ต่อมา${s.late ?? ''} ${n(m)} ${U} ถ้าจะให้ครบทุกคู่ ต้อง${verb}กันเพิ่มอีกกี่${s.count}`,
      more: () => whole([k * m + m * (m - 1), () => `คนใหม่ด้วยกันเอง ${n(m)} × ${n(m - 1)} = ${n(m * (m - 1))} นับคู่ซ้ำสองครั้ง ต้องหาร 2`]),
      slips: whole([k * m, () => `${n(k)} × ${n(m)} คือคนใหม่กับคนเดิม ยังขาดคนใหม่ด้วยกันเองอีก ${n(choose2(m))} ${s.count}`], [total, () => `นี่คือทั้งหมดของ ${n(k + m)} ${U} รวมของเดิม ${n(C)} ${s.count}ที่ทำไปแล้ว`], [choose2(m), () => `คิดแค่คนใหม่ด้วยกันเอง ยังขาดคนใหม่กับคนเดิมอีก ${n(k)} × ${n(m)}`], [k * m + m * (m - 1), () => `คนใหม่ด้วยกันเองนับคู่ซ้ำสองครั้ง`], [k * m + m * m, () => `ให้คนใหม่แต่ละคนเจอครบ ${n(k + m)} คน แบบนั้นนับตัวเองด้วย`], [(k - 1) * m, () => `คิดว่าคนใหม่เจอคนเดิมแค่ ${n(k - 1)} คน ที่จริงมี ${n(k)} คน`], [C, () => `${n(C)} คือของเดิมที่ทำไปแล้ว`], [k + m, () => `เอา ${n(k)} บวก ${n(m)} ได้จำนวนคน ไม่ใช่จำนวน${s.count}`]),
      steps: [`คนใหม่กับคนเดิม ${n(m)} × ${n(k)} = ${n(m * k)} ${s.count}`, `คนใหม่ด้วยกันเอง ${n(m)} × ${n(m - 1)} ÷ 2 = ${n(choose2(m))} ${s.count}`, `รวม ${n(m * k)} + ${n(choose2(m))} = ${n(value)} ${s.count}`],
    };
  }
  const c = r.int(3, wide ? 15 : 12), odd = wide && s.each === undefined && r.chance(0.5), people = 2 * c - (odd ? 1 : 0), all = choose2(people), [reason, limit] = s.apart ?? ['', 2], old = r.int(2, Math.min(limit, people - 2)), couples = s.each !== undefined && r.chance(wide ? 0.4 : 0.6), [whom, once] = s.each ?? ['', ''], gone = couples ? 'คู่สามีภรรยา' : `คู่ที่ไม่${seen}กัน`, out = couples ? c : choose2(old), value = all - out; need(people <= Math.min(wide ? 30 : 24, s.most) && out < all / 2);
  return {
    now: () => [[/^นับทุกคู่สองครั้ง และยังไม่ได้หัก/, `${n(people)} × ${n(people - 1)} นับทุกคู่สองครั้ง และยังไม่ได้หัก`]],
    pattern: 'math.handshakes', value, show, check: couples ? value === (people * (people - 2)) / 2 : value === old * (people - old) + choose2(people - old), trap: `คิดทุกคู่ก่อน ได้ ${n(all)} แล้วหัก${gone}ออก ${n(out)} คู่`,
    stem: couples ? `${s.who} ${n(people)} คน เป็นสามีภรรยากัน ${n(c)} คู่ แต่ละคน${whom}คนอื่นทุกคน ยกเว้นสามีหรือภรรยาของตัวเอง ${once} รวมแล้วกี่${s.count}` : `${s.who} ${n(people)} คน ในนี้มี ${n(old)} คน${reason} จึงไม่${seen}กันเอง นอกนั้น${s.act} รวมแล้วกี่${s.count}`,
    slips: whole([all, () => `คิดเหมือนทุกคน${seen}กันหมด ยังไม่ได้หัก${gone} ${n(out)} คู่`], [2 * value, () => `นับคู่เดียวกันสองครั้ง ต้องหาร 2`], [couples ? all - people : all - old, () => `หัก ${n(couples ? people : old)} ซึ่งเป็นจำนวนคน แต่ต้องหักเป็นคู่ คือ ${n(out)} คู่`], [couples ? NaN : choose2(people - old), () => `นับแค่ ${n(people - old)} คนที่เหลือ ลืมที่ต้องเจอกับ ${n(old)} คนนั้นด้วย`], [couples ? choose2(c) : old * (people - old), () => (couples ? `คิดเหมือนมีแค่ ${n(c)} คน ที่จริงมี ${n(people)} คน` : `นับแค่ ${n(old)} คนนั้นกับคนอื่น ลืมคนอื่นด้วยกันเอง`)], [couples ? NaN : all - old * (old - 1), () => `หักคู่ใน ${n(old)} คนนั้นซ้ำสองครั้ง`], [people * (people - 1), () => `นับทุกคู่สองครั้ง และยังไม่ได้หักคู่ที่ไม่${seen}กัน`], [value + 1, () => `หักคู่ที่ไม่${seen}กันขาดไป 1 คู่`], [value - 1, () => `หักคู่ที่ไม่${seen}กันเกินไป 1 คู่`]),
    steps: [`ถ้าทุกคน${seen}กันหมด ${n(people)} × ${n(people - 1)} ÷ 2 = ${n(all)} ${s.count}`, couples ? `สามีภรรยาที่ไม่${seen}กันมี ${n(c)} คู่` : `ใน ${n(old)} คนนั้นมี ${n(old)} × ${n(old - 1)} ÷ 2 = ${n(out)} คู่ที่ไม่${seen}กัน`, `เหลือ ${n(all)} − ${n(out)} = ${n(value)} ${s.count}`],
  };
}, ['handshakes'], /^ถ้ามี|ยังไม่ครบ|ไม่ต้องเพิ่มวัน|^คนใหม่ด้วยกันเองนับ|^หักคู่|^นับเกินไปหนึ่งคู่/, [], {
  names: { pairs: 'handshakes', days: 'handshakes', join: 'handshakes-join', twice: 'handshakes-twice', days2: 'handshakes-twice', back: 'handshakes-back', without: 'handshakes-apart' },
});

// ---------------------------------------------------------------- posts and gaps

interface Row { thing: string; unit: string; put: string; line: (d: string) => string; ring: (d: string) => string; far: string; gaps: readonly [number, number]; /** The longest believable line or ring. */ most: number; /** A line, or a ring, that has two sides: the stem must say which. */ sides?: true; ringSides?: true; /** The shortest believable ring. */ ringLeast?: number }
const ROWS: readonly Row[] = [
  { thing: 'เสาไฟ', unit: 'ต้น', put: 'ปัก', line: (d) => `ถนนยาว ${d} เมตร`, ring: (d) => `ถนนรอบบึงยาวรอบละ ${d} เมตร`, far: 'เมตร', gaps: [8, 40], most: 2000, sides: true, ringSides: true, ringLeast: 200 },
  { thing: 'ต้นปาล์ม', unit: 'ต้น', put: 'ปลูก', line: (d) => `ทางเข้าวัดยาว ${d} เมตร`, ring: (d) => `สระน้ำวงกลมยาวโดยรอบ ${d} เมตร`, far: 'เมตร', gaps: [3, 12], most: 400, sides: true },
  { thing: 'ธง', unit: 'ผืน', put: 'ปัก', line: (d) => `ริมทางเดินยาว ${d} เมตร`, ring: (d) => `ลู่วิ่งรอบสนามยาวรอบละ ${d} เมตร`, far: 'เมตร', gaps: [2, 10], most: 400, sides: true, ringLeast: 150 },
  { thing: 'กรวยจราจร', unit: 'อัน', put: 'วาง', line: (d) => `แนวซ่อมถนนยาว ${d} เมตร`, ring: (d) => `วงเวียนยาวโดยรอบ ${d} เมตร`, far: 'เมตร', gaps: [2, 8], most: 400, ringLeast: 60 },
  { thing: 'เสารั้ว', unit: 'ต้น', put: 'ปัก', line: (d) => `แนวรั้วด้านหน้ายาว ${d} เมตร`, ring: (d) => `แนวรั้วล้อมสวนยาวโดยรอบ ${d} เมตร`, far: 'เมตร', gaps: [2, 6], most: 200, ringLeast: 40 },
  { thing: 'กระถาง', unit: 'ใบ', put: 'วาง', line: (d) => `ริมระเบียงยาว ${d} เซนติเมตร`, ring: (d) => `น้ำพุกลมยาวโดยรอบ ${d} เซนติเมตร`, far: 'เซนติเมตร', gaps: [25, 80], most: 2000, ringLeast: 300 },
  { thing: 'จุดพักน้ำ', unit: 'จุด', put: 'ตั้ง', line: (d) => `เส้นทางวิ่งยาว ${d} กิโลเมตร`, ring: (d) => `เส้นทางปั่นจักรยานรอบอ่างยาวรอบละ ${d} กิโลเมตร`, far: 'กิโลเมตร', gaps: [2, 5], most: 42 },
];
const [posts, postsAgain] = versions<'line' | 'ring' | 'sides' | 'gap' | 'length' | 'one' | 'none' | 'round'>('math.posts', 'math-number', [1, 2], (level) => (level === 1 ? (['line', 'ring'] as const) : (['sides', 'gap', 'length', 'one', 'round'] as const)), (r, level, kind): Offer => {
  const s = r.pick(ROWS.filter((x) => kind !== 'sides' || !/รั้ว|กระถาง|จุดพัก/.test(x.thing))), g = r.int(...s.gaps), k = r.int(6, s.far === 'กิโลเมตร' ? 20 : level === 1 ? 40 : 50), D = g * k, U = s.unit, F = s.far, show = inUnit(U); need(D <= s.most && ((kind !== 'ring' && kind !== 'round') || D >= (s.ringLeast ?? 0)) && g !== k && (g <= 12 || g % 5 === 0));
  const closed = kind === 'ring' || kind === 'round', one = kind !== 'sides' && (closed ? s.ringSides : s.sides) ? 'ฝั่งเดียว ' : '', plain = one === '' ? 'โจทย์มีแนวเดียว' : 'โจทย์บอกว่าฝั่งเดียว', apart = `${s.put}${s.thing}${one}ห่างกันช่วงละ ${n(g)} ${F}`, ends = `ทั้งที่ต้นแนวและปลายแนว`, gaps = `จำนวนช่วง ${n(D)} ÷ ${n(g)} = ${n(k)} ช่วง`, spots = range(0, k).map((i) => i * g), check = spots.at(-1) === D && spots.length === k + 1;
  const wrongGap: readonly (readonly [number, () => string])[] = [[D / (g + 1), () => `หารด้วย ${n(g + 1)} แต่แต่ละช่วงยาว ${n(g)} ${F}`], [D / (g - 1), () => `หารด้วย ${n(g - 1)} แต่แต่ละช่วงยาว ${n(g)} ${F}`]];
  if (kind === 'line') return {
    now: () => [[/^คิดสองฝั่ง/, `คิดสองฝั่งเป็น 2 × ${n(k + 1)}`]],
    pattern: 'math.posts', value: k + 1, show, check, trap: `${n(k)} คือจำนวนช่วง แนวตรงที่มี${ends}ต้องบวก 1`, stem: `${s.line(n(D))} ${apart} โดย${s.put}${ends} ต้องใช้กี่${U}`,
    more: () => whole([k + 2, () => `บวก 2 เพราะมีหัวกับท้าย แต่ ${n(k)} ช่วงมี ${n(k + 1)} ${U} บวกแค่ 1`]),
    slips: whole([k, () => `${n(k)} คือจำนวนช่วง ยังไม่ได้บวก${U}แรก`], [k - 1, () => `ลบ 1 ซึ่งใช้เมื่อไม่${s.put}ที่ต้นแนวและปลายแนว ข้อนี้${s.put}ทั้งสองที่`], [k + 2, () => `บวก 2 แต่ ${n(k)} ช่วงมี ${n(k + 1)} ${U} บวกแค่ 1`], [2 * (k + 1), () => `คิดสองฝั่ง แต่${plain}`], [k + 3, () => `${n(k + 3)} ${U}จะมี ${n(k + 2)} ช่วง ยาว ${n((k + 2) * g)} ${F} เกินไป`], ...wrongGap), steps: [gaps, `แนวตรงที่มี${ends} ใช้มากกว่าจำนวนช่วง 1 ได้ ${n(k)} + 1 = ${n(k + 1)} ${U}`],
  };
  if (kind === 'ring') return {
    now: () => [[/^คิดสองฝั่ง/, `คิดสองฝั่งเป็น 2 × ${n(k)}`], [/^หารสอง แต่แนววงไม่ได้ใช้ครึ่งเดียว/, `ได้ ${n(k)} แล้วหารสองอีก แต่แนววงต้อง${s.put}ครบทั้ง ${n(k)} ${U}`]],
    pattern: 'math.posts', value: k, show, check, trap: `แนววงปิด จุดเริ่มกับจุดจบคือที่เดียวกัน จึงไม่ต้องบวก 1`, stem: `${s.ring(n(D))} ${apart}จนครบรอบ ต้องใช้กี่${U}`,
    slips: whole([k + 1, () => `บวก 1 ซึ่งใช้กับแนวตรง แนววง${U}สุดท้ายจะไปซ้อนกับ${U}แรก`], [k - 1, () => `ลบ 1 ซึ่งใช้กับแนวตรงที่ไม่มีหัวท้าย แนววงมี${U}เท่ากับจำนวนช่วง`], [k + 2, () => `บวก 2 สำหรับหัวกับท้าย แต่แนววงไม่มีหัวท้าย`], [k - 2, () => `${n(k - 2)} ${U}จะได้ ${n(k - 2)} ช่วง ยาวแค่ ${n((k - 2) * g)} ${F}`], [2 * k, () => `คิดสองฝั่ง แต่${plain}`], [k / 2, () => `หารสอง แต่แนววงไม่ได้ใช้ครึ่งเดียว`], ...wrongGap), steps: [gaps, `แนววงปิด จำนวน${U}เท่ากับจำนวนช่วง จึงใช้ ${n(k)} ${U}`],
  };
  if (kind === 'sides') return {
    pattern: 'math.posts', value: 2 * (k + 1), show, check, trap: `บวก 1 ให้แต่ละฝั่งก่อน แล้วค่อยคูณ 2`, stem: `${s.line(n(D))} ${apart}ทั้งสองฝั่ง โดย${s.put}${ends} รวมสองฝั่งต้องใช้กี่${U}`,
    slips: whole([2 * k, () => `ลืมบวก 1 ให้แต่ละฝั่ง ฝั่งหนึ่งมี ${n(k + 1)} ${U}`], [k + 1, () => `นี่คือฝั่งเดียว โจทย์ถามสองฝั่ง`], [2 * k + 1, () => `คูณ 2 ก่อนแล้วบวก 1 ครั้งเดียว แต่มีสองฝั่ง ต้องบวกฝั่งละ 1`], [2 * k + 4, () => `บวกฝั่งละ 2 แต่ ${n(k)} ช่วงบวกแค่ 1 ต่อฝั่ง`], [2 * k + 3, () => `คูณ 2 แล้วบวก 3 แต่สองฝั่งบวกรวมแค่ 2`], [2 * k + 6, () => `บวกฝั่งละ 3 แต่ ${n(k)} ช่วงบวกแค่ 1 ต่อฝั่ง`], [2 * (k - 1), () => `ลบ 1 แต่ละฝั่ง ซึ่งใช้เมื่อไม่มีหัวท้าย`]), steps: [gaps, `ฝั่งหนึ่งใช้ ${n(k)} + 1 = ${n(k + 1)} ${U}`, `สองฝั่ง ${n(k + 1)} × 2 = ${n(2 * (k + 1))} ${U}`],
  };
  if (kind === 'one') return {
    now: () => [[/^คิดสองฝั่ง/, `คิดสองฝั่งเป็น 2 × ${n(k)}`]],
    pattern: 'math.posts', value: k, show, check, trap: `เว้นต้นแนวไว้ จำนวน${U}จึงเท่ากับจำนวนช่วง`, stem: `${s.line(n(D))} ${apart} ต้นแนวมีป้ายอยู่แล้วจึงไม่${s.put} แต่ปลายแนว${s.put}ด้วย ต้องใช้กี่${U}`,
    slips: whole([k + 1, () => `บวก 1 เหมือน${s.put}ทั้งสองปลาย แต่ต้นแนวไม่ได้${s.put}`], [k - 1, () => `ลบ 1 เหมือนเว้นทั้งสองปลาย แต่ปลายแนว${s.put}ด้วย`], [k + 2, () => `บวก 2 สำหรับหัวกับท้าย แต่ต้นแนวเว้นไว้`], [k - 2, () => `หักหัวกับท้ายออก 2 แต่${s.put}ที่ปลายแนวด้วย`], [2 * k, () => `คิดสองฝั่ง แต่${plain}`], ...wrongGap), steps: [gaps, `ถ้า${s.put}ทั้งสองปลายใช้ ${n(k + 1)} ${U} เว้นต้นแนว 1 ${U} เหลือ ${n(k)} ${U}`],
  };
  if (kind === 'none') return {
    now: () => [[/^คิดสองฝั่ง/, `คิดสองฝั่งเป็น 2 × ${n(k - 1)}`]],
    pattern: 'math.posts', value: k - 1, show, check, trap: `เว้นทั้งสองปลาย จำนวน${U}จึงน้อยกว่าจำนวนช่วงอยู่ 1`, stem: `${s.line(n(D))} ${apart} ต้นแนวและปลายแนวมีป้ายอยู่แล้วจึงไม่${s.put}ทั้งสองที่ ต้องใช้กี่${U}`,
    slips: whole([k + 1, () => `บวก 1 เหมือน${s.put}ทั้งสองปลาย แต่ข้อนี้เว้นทั้งสองปลาย`], [k, () => `${n(k)} คือจำนวนช่วง เว้นสองปลายต้องลบ 1`], [k - 2, () => `เอาจำนวนช่วง ${n(k)} ลบ 2 ที่ถูกคือลบ 2 จาก ${n(k + 1)} ${U}`], [2 * (k - 1), () => `คิดสองฝั่ง แต่${plain}`], ...wrongGap), steps: [gaps, `ถ้า${s.put}ทั้งสองปลายใช้ ${n(k + 1)} ${U}`, `เว้นทั้งสองปลาย ${n(k + 1)} − 2 = ${n(k - 1)} ${U}`],
  };
  const m = kind === 'round' ? k : k + 1, ring = kind === 'round', rule = ring ? `แนววงปิด ${n(m)} ${U}มี ${n(k)} ช่วง` : `แนวตรง ${n(m)} ${U}มีช่วงแค่ ${n(m)} − 1 = ${n(k)} ช่วง`;
  if (kind === 'gap' || (ring && r.chance(0.5))) return {
    pattern: 'math.posts', value: g, show: inUnit(F), check, trap: ring ? 'แนววงปิด จำนวนช่วงเท่ากับจำนวนที่ปัก ไม่ต้องลบ 1'.replace('ปัก', s.put) : `${n(m)} ${U}มีช่วงแค่ ${n(k)} ช่วง อย่าเอา ${n(m)} ไปหาร`, stem: ring ? `${s.ring(n(D))} ${s.put}${s.thing} ${n(m)} ${U}${one === '' ? 'รอบ ๆ ' : 'ฝั่งเดียว '}โดยห่างเท่ากันทุกช่วง แต่ละช่วงห่างกันกี่${F}` : `${s.line(n(D))} ${s.put}${s.thing} ${n(m)} ${U}${one === '' ? '' : 'ฝั่งเดียว '}ห่างเท่ากัน โดย${s.put}${ends} แต่ละช่วงห่างกันกี่${F}`,
    more: () => whole([ring ? D / (k + 1) : NaN, () => `บวก 1 เป็น ${n(k + 1)} ก่อนหาร แบบนั้นเป็นเรื่องของแนวตรง แนววงมี ${n(k)} ช่วง`], [D / (k - 1), () => (ring ? `ลบ 1 ก่อนหาร แต่แนววงมี ${n(k)} ช่วงพอดี` : `ลบ 2 ก่อนหาร แต่ ${n(m)} ${U}มี ${n(k)} ช่วง`)], [k, () => `${n(k)} คือจำนวนช่วง โจทย์ถามว่าช่วงหนึ่งยาวกี่${F}`], [g / 2, () => `ได้ ${n(g)} แล้วหารสองอีก ทั้งที่มีแนวเดียว`], [m, () => `${n(m)} คือจำนวน${s.thing} โจทย์ถามว่าช่วงหนึ่งยาวกี่${F}`]),
    slips: whole([D / (ring ? k - 1 : k + 1), () => (ring ? `ลบ 1 ก่อนหาร แต่แนววงมี ${n(k)} ช่วงพอดี` : `หารด้วยจำนวน${U} ${n(m)} ต้องหารด้วยจำนวนช่วง ${n(k)}`)], [D / (k + 2), () => `หารด้วย ${n(k + 2)} แต่มี ${n(k)} ช่วง`], [g + 1, () => `${n(k)} × ${n(g + 1)} = ${n(k * (g + 1))} เกิน ${n(D)} ${F}`], [g - 1, () => `${n(k)} × ${n(g - 1)} = ${n(k * (g - 1))} ไม่ถึง ${n(D)} ${F}`], [2 * g, () => `${n(k)} × ${n(2 * g)} = ${n(2 * D)} เป็นสองเท่าของระยะจริง`], [g / 2, () => `หารสองอีกครั้ง ทั้งที่มีแนวเดียว`], [g + 2, () => `${n(k)} × ${n(g + 2)} = ${n(k * (g + 2))} เกิน ${n(D)} ${F}`], [g - 2, () => `${n(k)} × ${n(g - 2)} = ${n(k * (g - 2))} ไม่ถึง ${n(D)} ${F}`]), steps: [rule, `ช่วงละ ${n(D)} ÷ ${n(k)} = ${n(g)} ${F}`],
  };
  return {
    pattern: 'math.posts', value: D, show: inUnit(F), check, trap: ring ? `แนววงปิด ${n(m)} ${U}มี ${n(m)} ช่วง` : `${n(m)} ${U}มีช่วงแค่ ${n(k)} ช่วง`, stem: ring ? `${s.put}${s.thing} ${n(m)} ${U}เป็นวงรอบพื้นที่ ห่างกันช่วงละ ${n(g)} ${F} ระยะทางรอบวงนี้ยาวกี่${F}` : `${s.put}${s.thing} ${n(m)} ${U}เป็นแนวตรง ห่างกันช่วงละ ${n(g)} ${F} จาก${U}แรกถึง${U}สุดท้ายห่างกันกี่${F}`,
    slips: whole([(k + 1) * g, () => (ring ? `คิดเป็น ${n(k + 1)} ช่วง แต่วงปิดมี ${n(k)} ช่วง` : `${n(m)} × ${n(g)} คูณด้วยจำนวน${U} ต้องคูณด้วยจำนวนช่วง ${n(k)}`)], [(k - 1) * g, () => (ring ? `คิดเป็นแนวตรง มี ${n(k - 1)} ช่วง แต่วงปิดมี ${n(k)} ช่วง` : `ลบ 2 ก่อนคูณ แต่ ${n(m)} ${U}มี ${n(k)} ช่วง`)], [(k + 2) * g, () => `คิดเป็น ${n(k + 2)} ช่วง แต่มีแค่ ${n(k)} ช่วง`], [(k - 2) * g, () => `คิดเป็น ${n(k - 2)} ช่วง แต่มีถึง ${n(k)} ช่วง`], [2 * D, () => `คูณ 2 เหมือนมีสองฝั่ง แต่มีแนวเดียว`], [m + g, () => `เอา ${n(m)} บวก ${n(g)} แต่ต้องคูณจำนวนช่วงกับระยะ`], [D + 1, () => `บวก 1 ให้ระยะทาง แต่ 1 ใช้กับจำนวน${U} ไม่ใช่${F}`]), steps: [rule, `ระยะ ${n(k)} × ${n(g)} = ${n(D)} ${F}`],
  };
}, ['posts'], /^บวก 2 แต่|^\d[\d,]* \S+จะ|^หารด้วย .*แต่แต่ละช่วงยาว|^\d[\d,]* × .*(?:เกิน|ไม่ถึง) |แล้วบวก 3 แต่|^บวกฝั่งละ 3|^หารด้วย \d+ แต่มี|^หารสองอีกครั้ง/, [
  [/แนวตรงที่มีทั้งที่ต้นแนวและปลายแนว/, 'แนวตรงที่มีครบทั้งต้นแนวและปลายแนว'], [/แนววงมี(\S+?)เท่ากับจำนวนช่วง/, 'แนววงมีจำนวน$1เท่ากับจำนวนช่วง'],
], {
  kinds: (level) => (level === 1 ? ['line', 'ring'] : ['sides', 'sides', 'gap', 'length', 'one', 'none', 'round']),
  names: { line: 'posts', ring: 'posts-ring', sides: 'posts-sides', one: 'posts-open', none: 'posts-open', gap: 'posts-gap', length: 'posts-gap', round: 'posts-gap' },
});

// ---------------------------------------------------------------- two at once

const odds = (a: number, b: number, why: () => string): Slip[] => (a > 0 && a < b && b / gcd(a, b) < 1000 ? [{ value: a / b, text: reduced(a, b), why: why() }] : []);
interface Lot { place: string; a: string; b: string; c: string; unit: string; /** What tells them apart: colour, sex, filling. */ sort: string; act: (k: string) => string }
const LOTS: readonly Lot[] = [
  { place: 'กล่องหนึ่งมีบัตร', a: 'สีแดง', b: 'สีน้ำเงิน', c: 'สีเขียว', unit: 'ใบ', sort: 'สี', act: (k) => `หยิบพร้อมกัน ${k} ใบ` },
  { place: 'ในตู้มีเสื้อ', a: 'สีขาว', b: 'สีดำ', c: 'สีเทา', unit: 'ตัว', sort: 'สี', act: (k) => `สุ่มหยิบพร้อมกัน ${k} ตัว` },
  { place: 'ในตะกร้ามี', a: 'ไข่เป็ด', b: 'ไข่ไก่', c: 'ไข่นกกระทา', unit: 'ฟอง', sort: 'ชนิด', act: (k) => `สุ่มหยิบพร้อมกัน ${k} ฟอง` },
  { place: 'ในลังมีถ่านไฟฉาย', a: 'ก้อนใหม่', b: 'ก้อนเก่า', c: '', unit: 'ก้อน', sort: 'แบบ', act: (k) => `หลับตาหยิบพร้อมกัน ${k} ก้อน` },
  { place: 'คณะทำงานมี', a: 'ผู้หญิง', b: 'ผู้ชาย', c: '', unit: 'คน', sort: 'เพศ', act: (k) => `จับสลากเลือกพร้อมกัน ${k} คน` },
  { place: 'ในถาดมีขนม', a: 'ไส้เผือก', b: 'ไส้ถั่ว', c: 'ไส้กล้วย', unit: 'ชิ้น', sort: 'ไส้', act: (k) => `สุ่มหยิบพร้อมกัน ${k} ชิ้น` },
  { place: 'แฟ้มใบสมัครมี', a: 'ใบที่ครบถ้วน', b: 'ใบที่ขาดเอกสาร', c: '', unit: 'ใบ', sort: 'แบบ', act: (k) => `สุ่มดึงพร้อมกัน ${k} ใบ` },
];
const draws = <T>(list: readonly T[], k: number): T[][] => (k === 0 ? [[]] : list.flatMap((x, i) => draws(list.slice(i + 1), k - 1).map((s) => [x, ...s])));
const [drawBalls, drawBallsAgain] = versions('math.draw-balls', 'math-number', [3, 4], (level) => (level === 3 ? (['both', 'both', 'ways'] as const) : (['mixed', 'same', 'least', 'three'] as const)), (r, _level, kind, wide): Offer => {
  const base = r.pick(LOTS), s0 = r.chance(0.5) ? base : { ...base, a: base.b, b: base.a }, three = kind === 'three', third = base.c !== '' && kind !== 'mixed' && kind !== 'same' && r.chance(0.7), x = r.int(2, wide ? 12 : 10), y = r.int(2, wide ? 12 : 10), z = third ? r.int(1, y - 1) : 0, s = third ? { ...s0, b: 'แบบอื่น' } : s0, T = x + y, U = s.unit, apiece = `${s.sort === 'แบบ' ? 'อย่าง' : s.sort}ละ 1 ${U}`, all = choose2(T); need(x !== y && x !== y - z && x !== z && y !== 2 * z && T <= (three ? 10 : 15) && (!three || x >= 3));
  const things = range(1, T).map((i) => i <= x), taken = draws(things, three ? 3 : 2).map((d) => d.filter(Boolean).length), count = (f: (v: number) => boolean): number => taken.filter(f).length;
  const A2 = choose2(x), B2 = choose2(y), AB = x * y, held = [`${s.a} ${n(x)} ${U}`, `${s0.b} ${n(y - z)} ${U}`, ...(third ? [`${s.c} ${n(z)} ${U}`] : [])], facts = s.place + (wide ? r.shuffle(held) : held).join(' '), allWays = `หยิบ 2 ${U}จาก ${n(T)} ${U}ได้ ${n(T)} × ${n(T - 1)} ÷ 2 = ${n(all)} วิธี`.replace('หยิบ', U === 'คน' ? 'เลือก' : 'หยิบ');
  const fraction = (a: number, b: number): Pick<Offer, 'pattern' | 'value' | 'text' | 'show' | 'now'> => ({ now, pattern: 'math.draw-balls', value: a / b, text: reduced(a, b), show: n }), end = (a: number, b: number): string => `โอกาส = ${n(a)}/${n(b)}${gcd(a, b) > 1 ? ` = ${reduced(a, b)}` : ''}`;
  const now = (): Say => [[/^คิดแค่\S+แรก ยังไม่ได้คิด/, `${n(x)}/${n(T)} คิดแค่${U}แรก ยังไม่ได้คิด`], [/^คิดแค่\S+ที่สอง ลืมคูณ/, `${n(x - 1)}/${n(T - 1)} คิดแค่${U}ที่สอง ลืมคูณ`], [/แต่สองแบบมีไม่เท่ากัน$/, `แต่${s.a}มี ${n(x)} จาก ${n(T)} ${U}`], [/ต้องนับจริง$/, `แต่${s.a}มี ${n(x)} ${s.b}มี ${n(y)} ${U}`], [/^หักแค่ตอนได้(\S+)ทั้งคู่ ยังไม่ได้หัก/, 'หักแค่$1ทั้งคู่ ยังไม่ได้หัก'], [/^คิดแค่\S+แรกของแบบที่มีมากกว่า/, `${n(Math.max(x, y))}/${n(T)} คิดแค่${U}แรกของแบบที่มีมากกว่า`]];
  const square = `คิดว่า${U}ที่สองยังมีให้เลือกครบ ${n(T)} แต่หยิบพร้อมกัน ${U}ที่สองเลือกจาก ${n(T - 1)}`;
  if (kind === 'ways') return {
    pattern: 'math.draw-balls', value: A2, show: inUnit('วิธี'), check: count((v) => v === 2) === A2, trap: `สลับลำดับกันก็ยังเป็น 2 ${U}เดิม จึงต้องหาร 2`, stem: `${facts} ${s.act('2')} มีกี่วิธีที่ได้${s.a}ทั้งคู่`,
    slips: whole([x * (x - 1), () => `${n(x)} × ${n(x - 1)} นับ 2 ${U}เดิมสองครั้ง ต้องหาร 2`], [all, () => `นี่คือทุกวิธีจาก ${n(T)} ${U} รวม${s.b}ด้วย`], [AB, () => `${n(x)} × ${n(y)} คือวิธีที่ได้${apiece}`], [B2, () => `นี่คือวิธีที่ได้${s.b}ทั้งคู่`], [choose2(x + 1), () => `คิดเหมือนมี${s.a} ${n(x + 1)} ${U}`], [choose2(x - 1), () => `คิดเหมือนมี${s.a} ${n(x - 1)} ${U}`], [x * x, () => `${n(x)} × ${n(x)} นับการหยิบ${U}เดิมซ้ำด้วย`], [x, () => `${n(x)} คือจำนวน${s.a} ไม่ใช่จำนวนวิธี`]), steps: [`สนใจแค่${s.a} ${n(x)} ${U} ${U}แรกเลือกได้ ${n(x)} แบบ ${U}ที่สองเลือกได้ ${n(x - 1)} แบบ`, `สลับกันนับเป็นวิธีเดียว จึงได้ ${n(x)} × ${n(x - 1)} ÷ 2 = ${n(A2)} วิธี`],
  };
  if (three) {
    const total = (T * (T - 1) * (T - 2)) / 6, good = (x * (x - 1) * (x - 2)) / 6, rest = (y * (y - 1) * (y - 2)) / 6; need(good < total);
    return {
      ...fraction(good, total), check: count((v) => v === 3) === good && taken.length === total, trap: `แต่ละครั้งของเหลือน้อยลง 1 ทั้งตัวบนและตัวล่าง`, stem: `${facts} ${s.act('3')} โอกาสที่จะได้${s.a}ทั้งสาม${U}เป็นเท่าใด`,
      slips: [...odds(x ** 3, T ** 3, () => `คิดว่าทุก${U}เลือกจาก ${n(T)} เท่าเดิม แต่ของเหลือน้อยลงทีละ 1`), ...odds(x, T, () => `คิดแค่${U}แรก ยังเหลืออีก 2 ${U}`), ...odds(A2, all, () => `คิดแค่ 2 ${U} ยังเหลืออีก 1 ${U}`), ...odds(3, x === 3 ? T : x, () => (x === 3 ? `เอา 3 หาร ${n(T)} ต้องคูณทีละ${U}` : `เอา 3 หาร ${n(x)} ต้องเทียบกับทั้งหมด`)), ...odds(rest, total, () => `นี่คือโอกาสได้${s.b}ทั้งสาม${U}`), ...odds(1, total, () => `นับแค่วิธีเดียว แต่มี ${n(good)} วิธี`).filter(() => good > 1), ...odds(total - good, total, () => `นี่คือโอกาสที่จะไม่ได้${s.a}ครบสาม${U}`), ...odds(good, total - good, () => `เอา ${n(good)} ไปเทียบกับวิธีที่เหลือ ${n(total - good)} ตัวล่างต้องเป็นทั้งหมด ${n(total)}`), ...odds(1, 8, () => `คิดว่าแต่ละ${U}มีโอกาสครึ่งหนึ่ง แต่สองแบบมีไม่เท่ากัน`), ...odds(good + 1, total, () => `นับเกินไป 1 วิธี ที่จริงมี ${n(good)} วิธี`), ...odds(x * (x - 1) * (x - 2), T ** 3, () => `ตัวบนลดทีละ 1 แล้ว แต่ตัวล่างยังใช้ ${n(T)} ทุกครั้ง`)],
      steps: [`${U}แรกได้${s.a} ${n(x)}/${n(T)} ${U}ที่สอง ${n(x - 1)}/${n(T - 1)} ${U}ที่สาม ${n(x - 2)}/${n(T - 2)}`, `คูณกัน ${n(x * (x - 1) * (x - 2))}/${n(T * (T - 1) * (T - 2))} = ${reduced(good, total)}`],
    };
  }
  const near = (good: number): Slip[] => [...odds(good + 1, all, () => `นับเกินไป 1 วิธี ที่จริงมี ${n(good)} วิธี`), ...odds(good - 1, all, () => `นับขาดไป 1 วิธี ที่จริงมี ${n(good)} วิธี`), ...odds(all - good, all, () => `นี่คือโอกาสที่จะไม่ได้ตามที่ถาม`)];
  if (kind === 'both') return {
    ...fraction(A2, all), check: count((v) => v === 2) === A2 && taken.length === all, trap: `หยิบพร้อมกันคือไม่ใส่คืน ${U}ที่สองมีให้เลือกแค่ ${n(T - 1)} ${U}`.replace('หยิบพร้อมกันคือไม่ใส่คืน', U === 'คน' ? 'เลือกพร้อมกันคือไม่ซ้ำคนเดิม' : 'หยิบพร้อมกันคือไม่ใส่คืน'), stem: `${facts} ${s.act('2')} โอกาสที่จะได้${s.a}ทั้งคู่เป็นเท่าใด`,
    slips: [...odds(x * x, T * T, () => square), ...odds(x, T, () => `คิดแค่${U}แรก ยังไม่ได้คิด${U}ที่สอง`), ...odds(B2, all, () => `นี่คือโอกาสที่จะได้${s.b}ทั้งคู่`), ...odds(2, T, () => `เอา 2 หาร ${n(T)} ยังไม่ได้ดูว่า${s.a}มีกี่${U}`), ...odds(x * (x - 1), T * T, () => `ตัวบนลดเหลือ ${n(x - 1)} แล้ว แต่ตัวล่างยังใช้ ${n(T)} ทั้งสองครั้ง`), ...odds(AB, all, () => `นี่คือโอกาสที่จะได้${apiece}`), ...odds(x - 1, T - 1, () => `คิดแค่${U}ที่สอง ลืมคูณกับ${U}แรก`), ...odds(A2, x * (T - 1), () => `ตัวล่างต้องเป็นทุกวิธี ${n(all)} วิธี`), ...odds(1, 4, () => `คิดว่าแต่ละ${U}มีโอกาสครึ่งหนึ่ง แต่สองแบบมีไม่เท่ากัน`), ...near(A2)],
    steps: [allWays, `ได้${s.a}ทั้งคู่ ${n(x)} × ${n(x - 1)} ÷ 2 = ${n(A2)} วิธี`, end(A2, all)],
  };
  if (kind === 'mixed') return {
    ...fraction(AB, all), check: count((v) => v === 1) === AB, trap: `แต่ละ${U}ของแบบแรกจับคู่กับแบบที่สองได้ทุก${U} จึงคูณ ${n(x)} × ${n(y)}`, stem: `${facts} ${s.act('2')} โอกาสที่จะได้${apiece}เป็นเท่าใด`,
    slips: [...odds(AB, T * (T - 1), () => `ตัวล่างนับ 2 ${U}เดิมสองครั้ง ต้องหาร 2 เป็น ${n(all)}`), ...odds(2 * AB, T * T, () => square), ...odds(1, 2, () => `คิดว่าเหมือนกันหรือต่างกันมีโอกาสเท่ากัน ต้องนับจริง`), ...odds(A2 + B2, all, () => `นี่คือโอกาสที่จะได้${s.sort}เดียวกันทั้งคู่`), ...odds(T, all, () => `เอา ${n(x)} บวก ${n(y)} ต้องคูณกัน`), ...odds(all - A2, all, () => `หักแค่ตอนได้${s.a}ทั้งคู่ ยังไม่ได้หัก${s.b}ทั้งคู่`), ...odds(all - B2, all, () => `หักแค่ตอนได้${s.b}ทั้งคู่ ยังไม่ได้หัก${s.a}ทั้งคู่`), ...odds(2, T, () => `เอา 2 หาร ${n(T)} ยังไม่ได้ดูว่าแต่ละแบบมีกี่${U}`)],
    steps: [allWays, `ได้${apiece} ${n(x)} × ${n(y)} = ${n(AB)} วิธี`, end(AB, all)],
  };
  if (kind === 'same') return {
    ...fraction(A2 + B2, all), check: count((v) => v !== 1) === A2 + B2, trap: `${s.sort}เดียวกันมีสองกรณี ต้องบวกทั้งสองกรณี`, stem: `${facts} ${s.act('2')} โอกาสที่จะได้${s.sort}เดียวกันทั้งคู่เป็นเท่าใด`,
    slips: [...odds(A2, all, () => `นับแค่${s.a}ทั้งคู่ ยังขาด${s.b}ทั้งคู่อีก ${n(B2)} วิธี`), ...odds(B2, all, () => `นับแค่${s.b}ทั้งคู่ ยังขาด${s.a}ทั้งคู่อีก ${n(A2)} วิธี`), ...odds(AB, all, () => `นี่คือโอกาสที่จะได้${apiece}`), ...odds(x * x + y * y, T * T, () => square), ...odds(1, 2, () => `คิดว่าเหมือนกันหรือต่างกันมีโอกาสเท่ากัน ต้องนับจริง`), ...near(A2 + B2).slice(0, 2), ...odds(Math.max(x, y), T, () => `คิดแค่${U}แรกของแบบที่มีมากกว่า`), ...odds(all - T, all, () => `หัก ${n(T)} วิธี แต่วิธีที่ได้ต่างกันมี ${n(x)} × ${n(y)} = ${n(AB)}`)],
    steps: [allWays, `${s.a}ทั้งคู่ ${n(x)} × ${n(x - 1)} ÷ 2 = ${n(A2)} วิธี ${s.b}ทั้งคู่ ${n(y)} × ${n(y - 1)} ÷ 2 = ${n(B2)} วิธี`, `รวม ${n(A2)} + ${n(B2)} = ${n(A2 + B2)} วิธี ${end(A2 + B2, all)}`],
  };
  const good = all - B2;
  return {
    ...fraction(good, all), check: count((v) => v >= 1) === good, trap: `"อย่างน้อย 1" คิดจากทุกวิธี แล้วหักตอนที่ไม่ได้เลย`, stem: `${facts} ${s.act('2')} โอกาสที่จะได้${s.a}อย่างน้อย 1 ${U}เป็นเท่าใด`,
    slips: [...odds(AB, all, () => `นี่คือได้${s.a} 1 ${U}พอดี ยังขาดตอนได้${s.a}ทั้งคู่`), ...odds(B2, all, () => `นี่คือโอกาสที่จะไม่ได้${s.a}เลย ต้องเอาไปหักออก`), ...odds(T * T - y * y, T * T, () => square), ...odds(x, T, () => `คิดแค่${U}แรก ยังไม่ได้คิด${U}ที่สอง`), ...odds(all - A2, all, () => `หักตอนได้${s.a}ทั้งคู่ แต่ต้องหักตอนที่ไม่ได้${s.a}เลย`), ...odds(A2, all, () => `นี่คือได้${s.a}ทั้งคู่ แต่ได้ 1 ${U}ก็นับด้วย`), ...near(good).slice(0, 2), ...odds(T * (T - 1) - B2, T * (T - 1), () => `หักวิธีที่ไม่ได้${s.a}แค่ลำดับเดียว แต่ตัวล่างนับสองลำดับ`)],
    steps: [allWays, `${third ? `ที่ไม่ใช่${s.a}มี ${n(y - z)} + ${n(z)} = ${n(y)} ${U} ` : ''}ไม่ได้${s.a}เลย ${n(y)} × ${n(y - 1)} ÷ 2 = ${n(B2)} วิธี`, `อย่างน้อย 1 ${U}มี ${n(all)} − ${n(B2)} = ${n(good)} วิธี ${end(good, all)}`],
  };
}, ['draw-balls'], /^นับ(?:เกิน|ขาด)ไป 1 วิธี/, [], {
  names: { both: 'draw-balls', mixed: 'draw-balls', same: 'draw-balls', ways: 'draw-balls-ways', least: 'draw-balls-least', three: 'draw-balls-three' },
  fit: tidyAnswer,
});

/** Questions of the first version that learners answered are still rebuilt from it, so it stays as it was and is no longer drawn. */
export const classicNumber: Template[] = [{ ...together, retired: true }, togetherAgain, { ...twoSets, retired: true }, twoCircles, handshakes, handshakesAgain, posts, postsAgain, drawBalls, drawBallsAgain];
