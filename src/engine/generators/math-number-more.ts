import { numbered, roomy, tidyAnswer } from './numbered.ts';
import { boxes, circle, parts } from './two-circles.ts';
import type { Level, Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { carriedAtHundred, laterBy, shortWalk, walk, type Walk } from './lcm-walk.ts';
import { clock } from './math-rate-more.ts';
import { addSlips, balancedTemplate, close, gcd, get, inPercent, inUnit, lcm, listed, n, NAMES, need, oneStyle, reduced, subSlips, tableSlips, twoNames, weight, whole, type Problem, type Slip } from './problem.ts';

const range = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
const add = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);
/** A template of this topic, whose key is as often the smallest choice as the largest. */
const numberTemplate = <K extends string>(id: string, levels: Level[], kinds: (level: Level) => readonly K[], make: (r: Rng, level: Level, kind: K) => Problem, patterns: readonly string[]): Template =>
  balancedTemplate(id, 'math-number', levels, kinds, (r, level, kind) => tidyAnswer(r, roomy(r, numbered(make(r, level, kind)))), patterns);
const HOW_MANY = ['', 'หนึ่ง', 'สอง', 'สาม'] as const;

// ---------------------------------------------------------------- the biggest number that divides them all

const divisors = (v: number): number[] => range(1, v).filter((d) => v % d === 0);
/**
 * Divides every amount by the same small numbers until nothing more goes into all of them. A divisor too big to spot,
 * such as 23, is found as the lesson does: subtract two of the amounts and try what divides the difference, largest first.
 */
export function ladder(amounts: readonly number[]): { lines: string[]; result: string; value: number } {
  let row = [...amounts];
  const tools: number[] = [], parts: string[] = [], lines: string[] = [];
  for (let g = row.reduce(gcd); g > 1; g = row.reduce(gcd)) {
    const tool = [10, 6, 5, 4, 3, 2, 7].find((k) => g % k === 0);
    if (tool === undefined) {
      const pair = row.flatMap((x) => row.filter((y) => y < x).map((y) => [x, y] as const)).reduce((best, p) => (p[0] - p[1] < best[0] - best[1] ? p : best)), apart = pair[0] - pair[1];
      const tries = divisors(apart).filter((d) => d > g).reverse();
      lines.push(`${parts.length === 0 ? `${listed(row)} ` : `${parts.join(' ')} ${HOW_MANY[row.length] ?? ''}จำนวนนี้`}หารด้วย 2, 3, 5 และ 7 ไม่ได้ครบทุกตัว จึงเอามาลบกัน ${n(pair[0])} − ${n(pair[1])} = ${n(apart)} เลขที่หาร ${n(apart)} ลงตัวคือ ${listed(divisors(apart))}`);
      lines.push(`${tries.length === 0 ? '' : `ลองจากตัวมากลงมา ${listed(tries)} หารไม่ครบทุกตัว `}ลอง ${n(g)}: ${row.map((v) => `${n(v)} ÷ ${n(g)} = ${n(v / g)}`).join(' และ ')} ลงตัวทุกตัว`);
      tools.push(g); row = row.map((v) => v / g);
      continue;
    }
    row = row.map((v) => v / tool);
    parts.push(`${tools.length === 0 ? 'หารทุกจำนวนด้วย' : 'หารต่อด้วย'} ${n(tool)} ได้ ${listed(row)}`);
    tools.push(tool);
  }
  if (lines.length === 0) lines.push(parts.length === 0 ? 'ไม่มีเลขใดนอกจาก 1 หารได้ครบทุกตัว' : `${parts.join(' ')} แล้วไม่มีเลขใดนอกจาก 1 หารได้ครบทุกตัวอีก`);
  const value = tools.reduce((a, b) => a * b, 1);
  return { lines, result: `ห.ร.ม. = ${tools.length === 0 ? '1' : tools.map(n).join(' × ')}${tools.length > 1 ? ` = ${n(value)}` : ''}`, value };
}

/** Every amount is cut into pieces of one size: the size is the ห.ร.ม. */
interface Cut { told: (v: readonly number[]) => string; ask: string; many: string; unit: string; piece: string; noun: string; one: string; parts: 'line' | 'tile' | 'fence'; /** The sizes of a piece that the story can carry. */ fit?: readonly [number, number] }
const cuts = (k: 2 | 3): Cut[] => [
  { told: (v) => `เชือก${HOW_MANY[k]}เส้นยาว ${listed(v)} เมตร ตัดทุกเส้นเป็นท่อนยาวเท่ากันและไม่เหลือเศษ`, ask: 'ท่อนหนึ่งยาวที่สุดได้กี่เมตร', many: 'ถ้าให้แต่ละท่อนยาวที่สุด จะได้ทั้งหมดกี่ท่อน', unit: 'เมตร', piece: 'ท่อน', noun: 'ท่อน', one: 'ความยาวของหนึ่งท่อน', parts: 'line' },
  { told: (v) => `ผ้า${HOW_MANY[k]}ม้วนยาว ${listed(v)} เมตร ตัดทุกม้วนเป็นผืนยาวเท่ากันให้หมดพอดี`, ask: 'ผืนหนึ่งยาวที่สุดได้กี่เมตร', many: 'ถ้าให้แต่ละผืนยาวที่สุด จะได้ทั้งหมดกี่ผืน', unit: 'เมตร', piece: 'ผืน', noun: 'ผืน', one: 'ความยาวของหนึ่งผืน', parts: 'line' },
  { told: (v) => `น้ำมัน${HOW_MANY[k]}ถังมี ${listed(v)} ลิตร ตวงใส่แกลลอนขนาดเดียวกันให้เต็มทุกใบและหมดทุกถัง โดยไม่เอาน้ำมันต่างถังมาปนกัน`, ask: 'แกลลอนหนึ่งใบจุได้มากที่สุดกี่ลิตร', many: 'ถ้าใช้แกลลอนขนาดใหญ่ที่สุด ต้องใช้ทั้งหมดกี่ใบ', unit: 'ลิตร', piece: 'ใบ', noun: 'แกลลอน', one: 'จำนวนลิตรในหนึ่งแกลลอน', parts: 'line' },
  { told: (v) => `แฟ้ม${k === 2 ? 'สีแดงและสีเขียว' : 'สีแดง สีเขียว และสีเหลือง'}มี ${listed(v)} แฟ้มตามลำดับ เก็บใส่กล่องกล่องละเท่ากันให้หมดพอดี กล่องหนึ่งมีแฟ้มสีเดียว`, ask: 'กล่องหนึ่งใส่ได้มากที่สุดกี่แฟ้ม', many: 'ต้องใช้กล่องน้อยที่สุดกี่ใบ', unit: 'แฟ้ม', piece: 'ใบ', noun: 'กล่อง', one: 'จำนวนแฟ้มในหนึ่งกล่อง', parts: 'line' },
  ...(k === 2 ? [
    { told: (v) => `นักเรียนชาย ${n(get(v, 0))} คน หญิง ${n(get(v, 1))} คน เข้าแถวแถวละเท่ากันทุกแถว ชายกับหญิงอยู่คนละแถว และไม่มีใครเหลือ`, ask: 'แถวหนึ่งมีได้มากที่สุดกี่คน', many: 'ถ้าให้แต่ละแถวยาวที่สุด จะมีทั้งหมดกี่แถว', unit: 'คน', piece: 'แถว', noun: 'แถว', one: 'จำนวนคนในหนึ่งแถว', parts: 'line' },
    { told: (v) => `ที่ดินสี่เหลี่ยมผืนผ้ากว้าง ${n(get(v, 0))} เมตร ยาว ${n(get(v, 1))} เมตร ${gcd(get(v, 0), get(v, 1)) <= 6 ? 'ปักเสารั้ว' : 'ตั้งเสาไฟ'}รอบที่ดินให้ห่างเท่ากันทุกต้น และต้องมีเสาที่มุมทั้งสี่`, ask: 'เสาแต่ละต้นห่างกันได้มากที่สุดกี่เมตร', many: 'ถ้าให้เสาห่างกันมากที่สุด ต้องใช้เสากี่ต้น', unit: 'เมตร', piece: 'ต้น', noun: 'เสา', one: 'ระยะห่างระหว่างเสา', parts: 'fence' },
    ...[
      { what: 'กระดาษแผ่นหนึ่ง', unit: 'เซนติเมตร', act: 'ตัดเป็นรูปสี่เหลี่ยมจัตุรัสขนาดเท่ากันโดยไม่เหลือเศษกระดาษ', each: 'แต่ละรูปยาวด้านละ', big: 'ตัดให้ได้รูปใหญ่ที่สุด', piece: 'รูป' },
      { what: 'ผ้าผืนหนึ่ง', unit: 'เซนติเมตร', act: 'ตัดเป็นผ้ารองแก้วสี่เหลี่ยมจัตุรัสขนาดเท่ากันโดยไม่เหลือเศษผ้า', each: 'ผ้ารองแก้วหนึ่งผืนยาวด้านละ', big: 'ตัดให้ได้ผืนใหญ่ที่สุด', piece: 'ผืน', fit: [8, 15] as const },
      { what: 'ที่ดินแปลงหนึ่ง', unit: 'เมตร', act: 'แบ่งเป็นแปลงผักรูปสี่เหลี่ยมจัตุรัสขนาดเท่ากันให้หมดพอดี', each: 'แปลงผักหนึ่งแปลงยาวด้านละ', big: 'แบ่งให้ได้แปลงผักใหญ่ที่สุด', piece: 'แปลง' },
    ].map((t): Cut => ({
      told: (v) => `${t.what}กว้าง ${n(get(v, 0))} ${t.unit} ยาว ${n(get(v, 1))} ${t.unit} ${t.act}`,
      ask: `${t.each}มากที่สุดกี่${t.unit}`, many: `ถ้า${t.big} จะได้ทั้งหมดกี่${t.piece}`, unit: t.unit, piece: t.piece, noun: t.piece, one: 'ความยาวด้านของหนึ่ง' + t.piece, parts: 'tile', ...(t.fit === undefined ? {} : { fit: t.fit }),
    })),
  ] satisfies Cut[] : []),
];

/** Everything is shared into sets that are all alike: the number of sets is the ห.ร.ม. */
interface Pack { things: readonly (readonly [string, string])[]; open: string; act: string; ask: string; set: string; most: string; per: string }
const PACKS: readonly Pack[] = [
  { things: [['ส้ม', 'ผล'], ['มังคุด', 'ผล'], ['ชมพู่', 'ผล']], open: 'แม่ค้ามี', act: 'จัดใส่ถุงให้ทุกถุงเหมือนกันและไม่เหลือเศษ', ask: 'จัดได้มากที่สุดกี่ถุง', set: 'ถุง', most: 'ถ้าจัดให้ได้หลายถุงที่สุด', per: 'ถุงหนึ่งมี' },
  { things: [['ข้าวสาร', 'ถุง'], ['ปลากระป๋อง', 'กระป๋อง'], ['น้ำดื่ม', 'ขวด']], open: 'ศูนย์ช่วยเหลือมี', act: 'จัดเป็นชุดให้ทุกชุดเหมือนกันและของหมดพอดี', ask: 'จัดได้มากที่สุดกี่ชุด', set: 'ชุด', most: 'ถ้าจัดให้ได้หลายชุดที่สุด', per: 'ชุดหนึ่งมี' },
  { things: [['ดินสอ', 'แท่ง'], ['สมุด', 'เล่ม'], ['ยางลบ', 'ก้อน']], open: 'ครูมี', act: 'แจกนักเรียนให้ทุกคนได้เหมือนกันและของหมดพอดี', ask: 'แจกได้มากที่สุดกี่คน', set: 'คน', most: 'ถ้าแจกให้ได้หลายคนที่สุด', per: 'แต่ละคนได้' },
  { things: [['กุหลาบ', 'ดอก'], ['ดอกบัว', 'ดอก'], ['ดาวเรือง', 'ดอก']], open: 'ร้านดอกไม้มี', act: 'จัดใส่แจกันให้ทุกแจกันเหมือนกันและดอกไม้หมดพอดี', ask: 'จัดได้มากที่สุดกี่แจกัน', set: 'แจกัน', most: 'ถ้าจัดให้ได้หลายแจกันที่สุด', per: 'แจกันหนึ่งมี' },
  { things: [['ผู้ชาย', 'คน'], ['ผู้หญิง', 'คน'], ['เด็ก', 'คน']], open: 'ค่ายอาสาแห่งหนึ่งมี', act: 'แบ่งเป็นกลุ่มให้ทุกกลุ่มมีคนแต่ละแบบเท่ากันและไม่มีใครเหลือ', ask: 'แบ่งได้มากที่สุดกี่กลุ่ม', set: 'กลุ่ม', most: 'ถ้าแบ่งให้ได้หลายกลุ่มที่สุด', per: 'กลุ่มหนึ่งมี' },
  { things: [['ขนมปัง', 'ชิ้น'], ['กล้วย', 'ผล'], ['นม', 'กล่อง']], open: 'ฝ่ายจัดประชุมมี', act: 'จัดเป็นชุดอาหารว่างให้ทุกชุดเหมือนกันและไม่เหลือเศษ', ask: 'จัดได้มากที่สุดกี่ชุด', set: 'ชุด', most: 'ถ้าจัดให้ได้หลายชุดที่สุด', per: 'ชุดหนึ่งมี' },
];

/** Sharing with something left over: the left-overs go first. */
const leftovers = (a: number, b: number, x: number, y: number): { stem: string; unit: string }[] => [
  { stem: `ครูมีดินสอ ${n(a)} แท่ง สมุด ${n(b)} เล่ม แจกนักเรียนห้องหนึ่งให้ได้คนละเท่ากัน ดินสอเหลือ ${n(x)} แท่ง สมุดเหลือ ${n(y)} เล่ม ห้องนี้มีนักเรียนมากที่สุดกี่คน`, unit: 'คน' },
  { stem: `จำนวนที่มากที่สุดที่เอาไปหาร ${n(a)} แล้วเหลือเศษ ${n(x)} และเอาไปหาร ${n(b)} แล้วเหลือเศษ ${n(y)} คือเท่าใด`, unit: '' },
  { stem: `ลวดสองเส้นยาว ${n(a)} และ ${n(b)} เซนติเมตร ตัดเป็นท่อนยาวเท่ากันทุกท่อน เส้นแรกเหลือเศษ ${n(x)} เซนติเมตร เส้นที่สองเหลือเศษ ${n(y)} เซนติเมตร ท่อนหนึ่งยาวที่สุดได้กี่เซนติเมตร`, unit: 'เซนติเมตร' },
  { stem: `ร้านค้ามีไข่ไก่ ${n(a)} ฟอง ไข่เป็ด ${n(b)} ฟอง จัดใส่ถาดถาดละเท่ากันโดยไม่ปนกัน ไข่ไก่เหลือ ${n(x)} ฟอง ไข่เป็ดเหลือ ${n(y)} ฟอง ถาดหนึ่งใส่ได้มากที่สุดกี่ฟอง`, unit: 'ฟอง' },
  { stem: `จัดเก้าอี้เข้าห้องประชุมสองห้อง ห้องแรก ${n(a)} ตัว ห้องที่สอง ${n(b)} ตัว ทุกแถวในสองห้องยาวเท่ากัน ห้องแรกเหลือเก้าอี้ ${n(x)} ตัว ห้องที่สองเหลือ ${n(y)} ตัว แถวหนึ่งมีได้มากที่สุดกี่ตัว`, unit: 'ตัว' },
];
/** The other direction: small things are joined up, so the amount is the ค.ร.น. `must` says what the sizes have to divide. */
interface Least { stem: string; unit: string; must: string }
const leasts = (r: Rng, v: readonly number[]): Least[] => [
  { stem: `ส้มกองหนึ่ง ${v.map((x) => `ถ้าจัดถุงละ ${n(x)} ผลก็หมดพอดี`).join(' ')} ส้มกองนี้มีน้อยที่สุดกี่ผล`, unit: 'ผล', must: 'จำนวนส้ม' },
  { stem: `นักเรียนกลุ่มหนึ่ง ${v.map((x) => `ถ้าเข้าแถวแถวละ ${n(x)} คนก็ไม่มีใครเหลือ`).join(' ')} นักเรียนกลุ่มนี้มีน้อยที่สุดกี่คน`, unit: 'คน', must: 'จำนวนนักเรียน' },
  { stem: `ดินสอลังหนึ่ง ${v.map((x) => `ถ้าใส่กล่องกล่องละ ${n(x)} แท่งก็หมดพอดี`).join(' ')} ดินสอลังนี้มีน้อยที่สุดกี่แท่ง`, unit: 'แท่ง', must: 'จำนวนดินสอ' },
  { stem: `จำนวนนับที่น้อยที่สุดที่หารด้วย ${listed(v)} ลงตัวทุกตัว คือเท่าใด`, unit: '', must: 'จำนวนนี้' },
  ...(v.length > 2 ? [] : ((a: number, b: number, who: readonly string[]): Least[] => [
    { stem: `กระเบื้องแผ่นหนึ่งกว้าง ${n(a)} เซนติเมตร ยาว ${n(b)} เซนติเมตร เอามาเรียงไปทางเดียวกันให้เป็นสี่เหลี่ยมจัตุรัส จัตุรัสที่เล็กที่สุดยาวด้านละกี่เซนติเมตร`, unit: 'เซนติเมตร', must: 'ความยาวด้านของจัตุรัส' },
    { stem: `ไม้แบบแรกยาวท่อนละ ${n(a)} เซนติเมตร แบบที่สองยาวท่อนละ ${n(b)} เซนติเมตร เอาแบบแรกมาต่อกันเป็นแถวหนึ่ง แบบที่สองอีกแถวหนึ่ง ให้สองแถวยาวเท่ากัน แต่ละแถวยาวน้อยที่สุดกี่เซนติเมตร`, unit: 'เซนติเมตร', must: 'ความยาวของแถว' },
    { stem: `${get(who, 0)}เข้าเวรทุก ${n(a)} วัน ${get(who, 1)}เข้าเวรทุก ${n(b)} วัน วันนี้สองคนเข้าเวรพร้อมกัน อีกกี่วันจะเข้าเวรพร้อมกันอีกครั้ง`, unit: 'วัน', must: 'จำนวนวัน' },
    { stem: `ไส้กรอกขายแพ็กละ ${n(a)} ชิ้น ขนมปังขายแพ็กละ ${n(b)} ชิ้น ถ้าจะซื้อให้ไส้กรอกกับขนมปังมีจำนวนเท่ากันพอดี ต้องซื้ออย่างละน้อยที่สุดกี่ชิ้น`, unit: 'ชิ้น', must: 'จำนวนชิ้น' },
  ])(get(v, 0), get(v, 1), twoNames(r))),
];
/** The ค.ร.น. is found first, and then how many pieces of one kind it takes. */
const USED = [
  { stem: (a: number, b: number): string => `ไม้แบบแรกยาวท่อนละ ${n(a)} เซนติเมตร แบบที่สองยาวท่อนละ ${n(b)} เซนติเมตร เอาแบบแรกมาต่อกันเป็นแถวหนึ่ง แบบที่สองอีกแถวหนึ่ง ให้สองแถวยาวเท่ากันและสั้นที่สุด`, things: ['ไม้แบบแรก', 'ไม้แบบที่สอง'], ask: 'ต้องใช้', piece: 'ท่อน', all: 'ความยาวของแถว', unit: 'เซนติเมตร' },
  { stem: (a: number, b: number): string => `ไส้กรอกขายแพ็กละ ${n(a)} ชิ้น ขนมปังขายแพ็กละ ${n(b)} ชิ้น ถ้าจะซื้อให้ไส้กรอกกับขนมปังมีจำนวนเท่ากันพอดีและน้อยที่สุด`, things: ['ไส้กรอก', 'ขนมปัง'], ask: 'ต้องซื้อ', piece: 'แพ็ก', all: 'จำนวนชิ้นของแต่ละอย่าง', unit: 'ชิ้น' },
  { stem: (a: number, b: number): string => `แก้วน้ำขายกล่องละ ${n(a)} ใบ จานรองแก้วขายกล่องละ ${n(b)} ใบ ถ้าจะซื้อให้แก้วน้ำกับจานรองแก้วมีจำนวนเท่ากันพอดีและน้อยที่สุด`, things: ['แก้วน้ำ', 'จานรองแก้ว'], ask: 'ต้องซื้อ', piece: 'กล่อง', all: 'จำนวนใบของแต่ละอย่าง', unit: 'ใบ' },
] as const;
/** The same amount left over whichever way it is shared. */
const SPARE = [
  { say: (v: number, left: number): string => `ถ้าจัดถุงละ ${n(v)} ผลจะเหลือ ${n(left)} ผล`, open: 'ส้มกองหนึ่งมีมากกว่า', ask: 'ส้มกองนี้มีน้อยที่สุดกี่ผล', unit: 'ผล' },
  { say: (v: number, left: number): string => `ถ้าเข้าแถวแถวละ ${n(v)} คนจะเหลือ ${n(left)} คน`, open: 'นักเรียนกลุ่มหนึ่งมีมากกว่า', ask: 'นักเรียนกลุ่มนี้มีน้อยที่สุดกี่คน', unit: 'คน' },
  { say: (v: number, left: number): string => `ถ้าใส่กล่องกล่องละ ${n(v)} แท่งจะเหลือ ${n(left)} แท่ง`, open: 'ดินสอลังหนึ่งมีมากกว่า', ask: 'ดินสอลังนี้มีน้อยที่สุดกี่แท่ง', unit: 'แท่ง' },
  { say: (v: number, left: number): string => `เอา ${n(v)} ไปหารแล้วเหลือเศษ ${n(left)}`, open: 'จำนวนหนึ่งมากกว่า', ask: 'จำนวนนี้น้อยที่สุดคือเท่าใด', unit: '' },
] as const;
/** Two rounds, the second longer and not a multiple of the first, whose walk is short enough to write out. */
const twoRounds = (r: Rng, top: number, most: number): { a: number; b: number; w: Walk; g: number; past: number } => {
  const [a, b] = [r.int(4, top - 4), r.int(6, top)], g = gcd(a, b);
  need(a < b && b % a !== 0 && lcm(a, b) <= most && (g > 1 || (a * b <= 200 && r.chance(0.2))));
  const w = walk([a, b]); shortWalk(w);
  const near = range(2, 12).filter((k) => b * k < 2 * w.value && (b * k) % a !== 0);
  need(near.length > 0);
  return { a, b, w, g, past: r.pick(near) * b };
};
/** Plain words first: the name ห.ร.ม. is taught only after these questions. */
const wrongWay = (g: number, a: number, b: number): string => `${n(g)} เอาไปหาร ${n(a)} กับ ${n(b)} ได้ลงตัวทั้งคู่ แต่ข้อนี้กลับกัน ต้องหาเลขที่ ${n(a)} กับ ${n(b)} หารลงตัว จึงน้อยกว่า ${n(b)} ไม่ได้ (เลขแบบ ${n(g)} เรียกว่า ห.ร.ม.)`;
const least = (r: Rng): Problem => {
  const form = r.pick(['two', 'two', 'three', 'used', 'left', 'left'] as const);
  if (form === 'three') {
    const v = [r.int(3, 20), r.int(4, 24), r.int(6, 30)].sort((x, y) => x - y), [a, b, c] = [get(v, 0), get(v, 1), get(v, 2)], L = v.reduce(lcm);
    need(a < b && b < c && L > c && L <= 360);
    const w = walk(v), s = r.pick(leasts(r, v)), misses = (x: number): number => v.find((y) => x % y !== 0) ?? NaN; shortWalk(w);
    const two = ([[a, b, c], [a, c, b], [b, c, a]] as const).map(([x, y, z]): [number, () => string] => [lcm(x, y) === L ? NaN : lcm(x, y), () => `${n(lcm(x, y))} หารด้วย ${n(x)} กับ ${n(y)} ลงตัว แต่หารด้วย ${n(z)} ไม่ลงตัว ยังไม่ครบสามแบบ`]);
    const off = (x: number, why: string): [number, () => string] => [Number.isNaN(misses(x)) ? NaN : x, () => `${why} แต่ ${n(x)} หารด้วย ${n(misses(x))} ไม่ลงตัว`];
    return {
      pattern: 'math.hcf-lcm', value: L, show: s.unit === '' ? n : inUnit(s.unit), stem: s.stem,
      slips: whole(...r.shuffle(two), off(a + b + c, `เอา ${n(a)} + ${n(b)} + ${n(c)} = ${n(a + b + c)}`), [a * b * c, () => `${n(a)} × ${n(b)} × ${n(c)} = ${n(a * b * c)} ลงตัวทุกแบบก็จริง แต่ ${n(L)} น้อยกว่าและลงตัวทุกแบบแล้ว`], [2 * L, () => `${n(2 * L)} ลงตัวทุกแบบก็จริง แต่ยังมี ${n(L)} ที่น้อยกว่า`], off(L + c, `ไล่เลย ${n(L)} ไปอีกหนึ่งตัวเป็น ${n(L + c)}`), off(L - c, `หยุดเร็วไปหนึ่งตัวที่ ${n(L - c)}`)),
      steps: [`${s.must}ต้องหารด้วย ${listed(v)} ลงตัวทุกตัว ตัวน้อยที่สุดคือ ค.ร.น.`, ...w.lines, w.proof], trap: 'ต้องหารลงตัวครบทั้งสามตัว ครบแค่สองตัวยังไม่พอ',
      check: w.value === L && range(1, L).find((x) => v.every((y) => x % y === 0)) === L,
    };
  }
  const { a, b, w, g, past } = twoRounds(r, 40, 360), value = w.value, check = range(1, value).find((v) => v % a === 0 && v % b === 0) === value;
  const start = (what: string): string => `${what}ต้องหารด้วย ${n(a)} และ ${n(b)} ลงตัว ตัวน้อยที่สุดคือ ค.ร.น.`;
  if (form === 'used') {
    const s = r.pick(USED), i = r.int(0, 1), [own, other] = i === 0 ? [a, b] : [b, a], count = value / own, [it, them] = i === 0 ? s.things : [s.things[1], s.things[0]];
    return {
      pattern: 'math.hcf-lcm', value: count, show: inUnit(s.piece), stem: `${s.stem(a, b)} ${s.ask}${it}กี่${s.piece}`,
      slips: whole(
        [value / other, () => `${n(value)} ÷ ${n(other)} = ${n(value / other)} คือจำนวน${s.piece}ของ${them} โจทย์ถาม${it}`],
        [value, () => `${n(value)} คือ${s.all} ยังไม่ได้หารด้วย ${n(own)}`],
        [g === 1 ? NaN : other, () => `ใช้ ${n(a)} × ${n(b)} = ${n(a * b)} แล้วหารด้วย ${n(own)} แต่ ${n(value)} น้อยกว่าและเท่ากันแล้ว`],
        [value / a + value / b, () => `${n(value / a)} + ${n(value / b)} = ${n(value / a + value / b)} คือสองอย่างรวมกัน โจทย์ถามแค่${it}`],
        [2 * count, () => `${n(2 * count)} ${s.piece}ทำให้เท่ากันก็จริง แต่แค่ ${n(count)} ${s.piece}ก็เท่ากันแล้ว`],
        [g, () => `${n(g)} เอาไปหาร ${n(a)} กับ ${n(b)} ได้ลงตัวทั้งคู่ แต่ไม่ใช่จำนวน${s.piece}`],
      ),
      steps: [start(s.all), ...w.lines, w.proof, `${it}ได้ ${n(own)} ${s.unit}ต่อ 1 ${s.piece} จึงใช้ ${n(value)} ÷ ${n(own)} = ${n(count)} ${s.piece}`], trap: `ค.ร.น. คือ${s.all} ต้องหารต่อจึงได้จำนวน${s.piece}`, check: check && count * own === value,
    };
  }
  if (form === 'left') {
    // The same remainder each time: the ค.ร.น. and then the remainder on top. More than one full group, or the remainder itself would do.
    const left = r.int(1, a - 1), more = value + left, t = r.pick(SPARE);
    return {
      pattern: 'math.hcf-lcm', value: more, show: t.unit === '' ? n : inUnit(t.unit), stem: `${t.open} ${n(b)}${t.unit === '' ? '' : ` ${t.unit}`} ${t.say(a, left)} ${t.say(b, left)} ${t.ask}`,
      slips: whole(
        [value, () => `${n(value)} หารด้วย ${n(a)} และ ${n(b)} ลงตัวพอดี ยังไม่เหลือ ${n(left)}`],
        [value - left, () => `${n(value)} − ${n(left)} = ${n(value - left)} มีเหลืออยู่ต้องบวก ไม่ใช่ลบ`],
        [g === 1 ? NaN : a * b + left, () => `${n(a)} × ${n(b)} + ${n(left)} = ${n(a * b + left)} เหลือ ${n(left)} ทั้งสองแบบก็จริง แต่ยังมี ${n(more)} ที่น้อยกว่า`],
        [value + 2 * left, () => `บวก ${n(left)} สองครั้ง แต่ที่เหลือคือของชุดเดียวกัน บวกครั้งเดียวได้ ${n(more)}`],
        [past + left, () => `${n(past + left)} หารด้วย ${n(b)} เหลือ ${n(left)} ก็จริง แต่หารด้วย ${n(a)} ไม่เหลือ ${n(left)}`],
        [(a + b) % a === 0 ? NaN : a + b + left, () => `เอา ${n(a)} กับ ${n(b)} มาบวกกัน แต่ ${n(a + b)} หารด้วย ${n(a)} ไม่ลงตัว`],
        [2 * value + left, () => `${n(2 * value + left)} เหลือ ${n(left)} ทั้งสองแบบก็จริง แต่ยังมี ${n(more)} ที่น้อยกว่า`],
      ),
      steps: [`แยกที่เหลือ ${n(left)} ไว้ก่อน ส่วนที่แบ่งได้พอดีต้องหารด้วย ${n(a)} และ ${n(b)} ลงตัว ตัวน้อยที่สุดคือ ค.ร.น.`, ...w.lines, `บวกที่เหลือคืน ${n(value)} + ${n(left)} = ${n(more)}`, `ตรวจ: ${n(more)} ÷ ${n(a)} ได้ ${n(value / a)} เหลือ ${n(left)} และ ${n(more)} ÷ ${n(b)} ได้ ${n(value / b)} เหลือ ${n(left)}`],
      trap: 'หา ค.ร.น. ให้ลงตัวก่อน แล้วบวกส่วนที่เหลือครั้งเดียว', check: range(b + 1, more).find((v) => v % a === left && v % b === left) === more,
    };
  }
  const s = r.pick(leasts(r, [a, b])); need(s.unit !== 'วัน' || (b <= 30 && value <= 180));
  return {
    pattern: 'math.hcf-lcm', value, show: s.unit === '' ? n : inUnit(s.unit), stem: s.stem,
    slips: whole(
      [a * b, () => `${n(a)} × ${n(b)} = ${n(a * b)} ลงตัวทั้งคู่ก็จริง แต่ยังมี ${n(value)} ที่น้อยกว่า`],
      [a + b, () => `${n(a)} + ${n(b)} = ${n(a + b)} แต่ ${n(a + b)} หารด้วย ${n(a)} ไม่ลงตัว`],
      [g === 1 ? NaN : g, () => wrongWay(g, a, b)],
      [past, () => `${n(past)} หารด้วย ${n(b)} ลงตัว แต่หารด้วย ${n(a)} ไม่ลงตัว`],
      [2 * value, () => `${n(2 * value)} ลงตัวทั้งคู่ก็จริง แต่ยังมี ${n(value)} ที่น้อยกว่า`],
      [value + b, () => `ไล่เลย ${n(value)} ไปอีกหนึ่งตัวเป็น ${n(value + b)} แต่ ${n(value + b)} หารด้วย ${n(a)} ไม่ลงตัว`],
      [value - b, () => `หยุดเร็วไปหนึ่งตัวที่ ${n(value - b)} แต่ ${n(value - b)} หารด้วย ${n(a)} ไม่ลงตัว`],
      [b, () => `${n(b)} หารด้วย ${n(a)} ไม่ลงตัว`],
    ),
    steps: [start(s.must), ...w.lines, w.proof], trap: `คำตอบต้องหารด้วย ${n(a)} และ ${n(b)} ลงตัว จึงน้อยกว่า ${n(b)} ไม่ได้`, check,
  };
};
const together = (a: number, b: number, at: string): string[] => [
  `รถเมล์สองสายออกจากท่าเดียวกัน สายแรกออกทุก ${n(a)} นาที สายที่สองออกทุก ${n(b)} นาที ออกพร้อมกันเวลา ${at} จะออกพร้อมกันอีกครั้งเวลาใด`,
  `เครื่องรดน้ำเครื่องแรกทำงานทุก ${n(a)} นาที เครื่องที่สองทำงานทุก ${n(b)} นาที ทำงานพร้อมกันเวลา ${at} จะทำงานพร้อมกันอีกครั้งเวลาใด`,
  `น้ำพุหน้าอาคารพุ่งทุก ${n(a)} นาที ไฟประดับเปลี่ยนสีทุก ${n(b)} นาที ทั้งสองอย่างเกิดพร้อมกันเวลา ${at} จะเกิดพร้อมกันอีกครั้งเวลาใด`,
];
const againAt = (r: Rng): Problem => {
  const { a, b, w, g, past } = twoRounds(r, 45, 240), value = w.value, start = r.int(36, 96) * 10;
  need(start + 2 * value < 24 * 60);
  return {
    pattern: 'math.hcf-lcm-clock', value: start + value, show: clock, apart: 1, stem: r.pick(together(a, b, clock(start))),
    slips: whole(
      [g === 1 ? NaN : start + a * b, () => `บวก ${n(a)} × ${n(b)} = ${n(a * b)} นาที แต่พร้อมกันไปก่อนแล้วตั้งแต่นาทีที่ ${n(value)}`],
      [start + a + b, () => `บวก ${n(a)} + ${n(b)} = ${n(a + b)} นาที แต่ ${n(a + b)} หารด้วย ${n(a)} ไม่ลงตัว`],
      [carriedAtHundred(start, value), () => `เอานาที ${n(start % 60)} + ${n(value)} = ${n((start % 60) + value)} แล้วทดเมื่อครบ 100 แต่นาทีต้องทดเมื่อครบ 60`],
      [g === 1 ? NaN : start + g, () => `บวกแค่ ${n(g)} นาที ${n(g)} เอาไปหาร ${n(a)} กับ ${n(b)} ได้ลงตัวก็จริง แต่นาทีที่ ${n(g)} ยังไม่ถึงรอบของอย่างไหนเลย`],
      [start + past, () => `นาทีที่ ${n(past)} ถึงรอบ ${n(b)} นาทีอย่างเดียว เพราะ ${n(past)} หารด้วย ${n(a)} ไม่ลงตัว`],
      [start + b, () => `บวกแค่ ${n(b)} นาที แต่ ${n(b)} หารด้วย ${n(a)} ไม่ลงตัว ตอนนั้นยังไม่ถึงรอบ ${n(a)} นาที`],
      [start + 2 * value, () => `นาทีที่ ${n(2 * value)} พร้อมกันจริง แต่เป็นครั้งที่สอง ครั้งแรกคือนาทีที่ ${n(value)}`],
      [start + value + b, () => `ไล่เลย ${n(value)} ไปเป็น ${n(value + b)} แต่ ${n(value + b)} หารด้วย ${n(a)} ไม่ลงตัว`],
    ).filter((s) => s.value < 24 * 60),
    steps: [`พร้อมกันอีกครั้ง คือนาทีแรกที่ ${n(a)} และ ${n(b)} หารลงตัวทั้งคู่ เรียกว่า ค.ร.น.`, ...w.lines, w.proof, laterBy(start, value)], trap: 'ได้ ค.ร.น. เป็นนาทีแล้ว ต้องบวกกับเวลาเริ่ม และครบ 60 นาทีจึงขึ้นชั่วโมงใหม่',
    check: range(1, value).find((v) => v % a === 0 && v % b === 0) === value,
  };
};

const hcf = numberTemplate('math.hcf', [2, 3], (level) => (level === 2 ? (['size', 'sets', 'each', 'count'] as const) : (['size', 'sets', 'each', 'count', 'left', 'left', 'least', 'clock'] as const)), (r, level, kind): Problem => {
  if (kind === 'least') return least(r);
  if (kind === 'clock') return againAt(r);
  const g = level === 2 ? r.int(4, 18) : r.int(6, 30), three = level === 3 && kind !== 'left' && r.chance(0.6), k = three ? 3 : 2;
  const parts = range(1, k).map(() => r.int(2, three ? 7 : 9)).sort((x, y) => x - y), amounts = parts.map((p) => p * g);
  need(parts.reduce(gcd) === 1 && new Set(parts).size === k && Math.max(...amounts) <= (level === 2 ? 130 : 360) && amounts.every((v) => v !== 100));
  const brute = (list: readonly number[]): number => Math.max(...range(1, Math.min(...list)).filter((d) => list.every((v) => v % d === 0)));
  const [p, q] = [get(parts, 0), get(parts, 1)], all = amounts.reduce(lcm), low = [2, 3, 5, 7].find((d) => g % d === 0 && g > d) ?? NaN;
  /** Goes into the first amounts but not into all of them. */
  const bad = [2, 3, 4].flatMap((f) => { const hit = amounts.find((v) => v % (f * g) === 0), miss = amounts.find((v) => v % (f * g) !== 0); return hit !== undefined && miss !== undefined ? [{ d: f * g, hit, miss }] : []; });
  const over = bad.flatMap((x) => whole([x.d, () => `${n(x.d)} หาร ${n(x.hit)} ลงตัว แต่หาร ${n(x.miss)} ไม่ลงตัว`]));
  const gap = get(amounts, 1) - get(amounts, 0), misses: Slip[] = [...over, ...whole(
    ...range(2, g - 1).filter((d) => g % d === 0).reverse().map((d): [number, () => string] => [d, () => `${n(d)} หารทุกจำนวนลงตัวก็จริง แต่ยังมี ${n(g)} ที่มากกว่า`]),
    [all, () => `${n(all)} คือ ค.ร.น. ซึ่งมากกว่า ${n(get(amounts, -1))} ในโจทย์ เอาไปแบ่งไม่ได้`],
    [gap === g ? NaN : gap, () => `เอา ${n(get(amounts, 1))} ลบ ${n(get(amounts, 0))} ได้ ${n(gap)} แต่ ${n(gap)} หาร ${n(amounts.find((v) => v % gap !== 0) ?? 0)} ไม่ลงตัว`],
    [get(amounts, 1) % get(amounts, 0) === 0 ? NaN : get(amounts, 0), () => `${n(get(amounts, 0))} เอาไปหาร ${n(get(amounts, 1))} ไม่ลงตัว`],
  )];
  if (kind === 'left') {
    const [x, y] = [r.int(1, 5), r.int(1, 5)], a = get(amounts, 0) + x, b = get(amounts, 1) + y, s = r.pick(leftovers(a, b, x, y)), steps = ladder([a - x, b - y]);
    need(g > x && g > y && g >= 8 && a % g === x && b % g === y);
    const added = gcd(a + x, b + y), raw = gcd(a, b);
    return {
      pattern: 'math.hcf-left', value: g, show: s.unit === '' ? n : inUnit(s.unit), stem: s.stem,
      slips: [...whole(
        [raw > 2 ? raw : NaN, () => `${n(raw)} คือ ห.ร.ม. ของ ${n(a)} กับ ${n(b)} ลืมลบเศษออกก่อน`],
        [added > 2 ? added : NaN, () => `เอาเศษไปบวกเป็น ${n(a + x)} กับ ${n(b + y)} แล้วหา ห.ร.ม. ต้องลบเศษออก`],
        [g + x, () => `หาได้ ${n(g)} แล้วเอาเศษ ${n(x)} มาบวกอีก ทั้งที่เอาเศษออกไปตั้งแต่แรก`],
        [g - x, () => `หาได้ ${n(g)} แล้วลบเศษ ${n(x)} ซ้ำอีกครั้ง`],
        [g / low > Math.max(x, y) ? g / low : NaN, () => `${n(g / low)} หาร ${n(a - x)} กับ ${n(b - y)} ลงตัวก็จริง แต่ยังมี ${n(g)} ที่มากกว่า`],
      ), ...over],
      steps: [`ลบเศษออกก่อน: ${n(a)} − ${n(x)} = ${n(a - x)} และ ${n(b)} − ${n(y)} = ${n(b - y)} แล้วหา ห.ร.ม.`, ...steps.lines, steps.result, `ตรวจ: ${n(a)} ÷ ${n(g)} ได้ ${n((a - x) / g)} เหลือ ${n(x)} และ ${n(b)} ÷ ${n(g)} ได้ ${n((b - y) / g)} เหลือ ${n(y)}`],
      trap: 'ส่วนที่เหลือเศษไม่ได้ถูกแบ่ง ต้องลบออกก่อนหา ห.ร.ม.', check: steps.value === g && range(1, a).filter((d) => a % d === x && b % d === y).at(-1) === g,
    };
  }
  const way = ladder(amounts), check = way.value === g && brute(amounts) === g, need1 = `หาเลขมากที่สุดที่หาร ${listed(amounts)} ลงตัวทุกตัว คือ ห.ร.ม.`;
  if (kind === 'sets' || kind === 'each') {
    const s = r.pick(PACKS), things = r.shuffle(s.things).slice(0, k), told = `${s.open}${things.map(([name, unit], i) => `${name} ${n(get(amounts, i))} ${unit}`).join(' ')} ${s.act}`;
    if (kind === 'sets') return {
      pattern: 'math.hcf-sets', value: g, show: inUnit(s.set), stem: `${told} ${s.ask}`,
      slips: [...misses, ...whole([add(parts), () => `นี่คือยอดรวมต่อ 1 ${s.set} โจทย์ถามจำนวน${s.set}`])],
      steps: [need1, ...way.lines, `${way.result} จึงได้ ${n(g)} ${s.set}`], trap: 'แบ่งให้ได้มากที่สุดแบบหมดพอดี ใช้ ห.ร.ม. ไม่ใช่ ค.ร.น.', check,
    };
    const i = r.int(0, k - 1), j = (i + 1) % k, [name, unit] = get(things, i), part = get(parts, i), other = get(parts, j);
    return {
      pattern: 'math.hcf-each', value: part, show: inUnit(unit), stem: `${told} ${s.most} ${s.per}${name}กี่${unit}`,
      slips: [...whole(
        [other, () => `นี่คือ${get(things, j)[0]}ต่อ 1 ${s.set} โจทย์ถาม${name}`],
        [part * low, () => `แบ่งเป็น ${n(g / low)} ${s.set} แต่ยังแบ่งได้มากกว่านั้นถึง ${n(g)} ${s.set}`],
        [g, () => `นี่คือจำนวน${s.set} ยังไม่ได้เอาไปหาร ${n(get(amounts, i))}`],
        [add(parts), () => `นี่คือยอดรวมต่อ 1 ${s.set} โจทย์ถามเฉพาะ${name}`],
        ...divisors(g).slice(1, -1).map((d): [number, () => string] => [part * (g / d), () => `แบ่งเป็น ${n(d)} ${s.set} แต่ยังแบ่งได้มากกว่านั้นถึง ${n(g)} ${s.set}`]),
        ...bad.filter((x) => get(amounts, i) % x.d === 0).map((x): [number, () => string] => [get(amounts, i) / x.d, () => `แบ่งเป็น ${n(x.d)} ${s.set} แต่ ${n(x.d)} หาร ${n(x.miss)} ไม่ลงตัว`]),
        [Math.abs(part - other), () => `เอา${name}ลบ${get(things, j)[0]} ${n(Math.max(part, other))} − ${n(Math.min(part, other))} โจทย์ถาม${name}อย่างเดียว`],
      ), ...(k === 3 ? whole([get(parts, 3 - i - j), () => `นี่คือ${get(things, 3 - i - j)[0]}ต่อ 1 ${s.set} โจทย์ถาม${name}`]) : [])],
      steps: [need1, ...way.lines, `${way.result} จึงแบ่งได้ ${n(g)} ${s.set}`, `${name}ต่อ 1 ${s.set}: ${n(get(amounts, i))} ÷ ${n(g)} = ${n(part)} ${unit}`], trap: `ห.ร.ม. คือจำนวน${s.set} ต้องเอาไปหารต่อจึงได้จำนวนต่อ 1 ${s.set}`, check: check && part * g === get(amounts, i),
    };
  }
  const c = r.pick(cuts(k).filter(({ fit }) => fit === undefined || (g >= fit[0] && g <= fit[1]))), told = c.told(amounts), count = c.parts === 'line' ? add(parts) : c.parts === 'tile' ? p * q : 2 * (p + q);
  if (kind === 'size') return {
    pattern: 'math.hcf-size', value: g, show: inUnit(c.unit), stem: `${told} ${c.ask}`,
    slips: [...misses, ...whole([count, () => `นี่คือจำนวน${c.noun} โจทย์ถาม${c.one}`])],
    steps: [need1, ...way.lines, `${way.result} จึงได้ ${n(g)} ${c.unit}`], trap: 'แบ่งให้ใหญ่ที่สุดแบบหมดพอดี ใช้ ห.ร.ม. ไม่ใช่ ค.ร.น.', check,
  };
  need(count >= 5);
  const first = get(amounts, 0), second = get(amounts, 1);
  return {
    pattern: 'math.hcf-count', value: count, show: inUnit(c.piece), stem: `${told} ${c.many}`,
    slips: [...whole([g, () => `นี่คือ${c.one} ยังไม่ได้นับจำนวน${c.noun}`]), ...(c.parts === 'line' ? whole(
        [count * low, () => `ใช้ ${n(g / low)} ${c.unit}ต่อ 1 ${c.noun} แต่แบ่งให้ใหญ่กว่านี้ได้อีก`],
        [count - p, () => `ลืมนับที่ได้จาก ${n(first)} ${c.unit} อีก ${n(p)} ${c.piece}`],
        [p * q, () => `เอา ${n(p)} กับ ${n(q)} มาคูณกัน ต้องบวกกัน`],
        [count - q, () => `ลืมนับที่ได้จาก ${n(second)} ${c.unit} อีก ${n(q)} ${c.piece}`],
        ...divisors(g).slice(1, -1).reverse().map((d): [number, () => string] => [count * (g / d), () => `ใช้ ${n(d)} ${c.unit}ต่อ 1 ${c.noun} แต่แบ่งให้ใหญ่ได้ถึง ${n(g)} ${c.unit}`]),
        ...bad.map((x): [number, () => string] => [Math.floor(add(amounts) / x.d), () => `ใช้ ${n(x.d)} ${c.unit}ต่อ 1 ${c.noun} แต่ ${n(x.d)} หาร ${n(x.miss)} ไม่ลงตัว`]),
      ) : c.parts === 'tile' ? whole(
        [p + q, () => `เอา ${n(p)} กับ ${n(q)} มาบวกกัน แต่ต้องคูณ เพราะวางเต็มทั้งพื้นที่`],
        [count * low * low, () => `ใช้ด้านละ ${n(g / low)} ${c.unit} แต่ใช้ขนาดใหญ่กว่านี้ได้อีก`],
        [2 * (p + q), () => `นับแค่รอบขอบ 2 × (${n(p)} + ${n(q)}) ต้องนับเต็มทั้งพื้นที่`],
        [(p + 1) * (q + 1), () => `บวก 1 ทั้งสองด้าน แต่${c.piece}วางชิดกัน ไม่ต้องบวก`],
      ) : whole(
        [p + q, () => `นับแค่ด้านกว้างหนึ่งด้านกับด้านยาวหนึ่งด้าน แต่ที่ดินมี 4 ด้าน`],
        [count + 4, () => `นับเสามุมเพิ่มอีก 4 ต้น ทั้งที่นับไปพร้อมแต่ละด้านแล้ว`],
        [count + 1, () => `บวก 1 แบบแนวตรง แต่เสาล้อมรอบที่ดินจนมาบรรจบกัน ไม่ต้องบวก`],
        [count * low, () => `ให้ห่างกัน ${n(g / low)} เมตร แต่ยังห่างกว่านี้ได้อีก`],
        [p * q, () => `เอา ${n(p)} กับ ${n(q)} มาคูณกัน แบบนั้นคือนับเต็มพื้นที่ ไม่ใช่รอบที่ดิน`],
      ))],
    steps: [need1, ...way.lines, way.result, c.parts === 'line' ? `${amounts.map((v, i) => `${n(v)} ÷ ${n(g)} = ${n(get(parts, i))}`).join(' และ ')} รวม ${parts.map(n).join(' + ')} = ${n(count)} ${c.piece}`
      : c.parts === 'tile' ? `ด้านกว้างได้ ${n(first)} ÷ ${n(g)} = ${n(p)} ด้านยาวได้ ${n(second)} ÷ ${n(g)} = ${n(q)} รวม ${n(p)} × ${n(q)} = ${n(count)} ${c.piece}`
        : `ด้านกว้างมี ${n(p)} ช่วง ด้านยาวมี ${n(q)} ช่วง รอบที่ดินมี 2 × (${n(p)} + ${n(q)}) = ${n(count)} ช่วง จึงใช้เสา ${n(count)} ต้น`],
    trap: `ห.ร.ม. คือ${c.one} ต้องคิดต่อเพื่อหาจำนวน${c.noun}`, check: check && (c.parts === 'line' ? close(add(amounts) / g, count) : c.parts === 'tile' ? close((first * second) / (g * g), count) : close((2 * (first + second)) / g, count)),
  };
}, ['hcf-size', 'hcf-sets', 'hcf-each', 'hcf-count', 'hcf-left', 'hcf-lcm', 'hcf-lcm-clock']);

// ---------------------------------------------------------------- two circles: only one, neither, at least one

/** The four parts of the picture, counted one by one over every member. */
const tally = (parts: { onlyA: number; onlyB: number; both: number; none: number }): { a: number; b: number; all: number; one: number; least: number } => {
  const members = [...Array.from({ length: parts.onlyA }, () => [true, false]), ...Array.from({ length: parts.onlyB }, () => [false, true]), ...Array.from({ length: parts.both }, () => [true, true]), ...Array.from({ length: parts.none }, () => [false, false])];
  const count = (f: (m: readonly boolean[]) => boolean): number => members.filter(f).length;
  return { a: count((m) => m[0] === true), b: count((m) => m[1] === true), all: members.length, one: count((m) => m[0] !== m[1]), least: count((m) => m[0] === true || m[1] === true) };
};

const setPart = numberTemplate('math.set-part', [2, 3], (level) => (level === 2 ? (['only', 'one', 'none', 'least'] as const) : (['only', 'one', 'none', 'group', 'total', 'gap'] as const)), (r, level, kind): Problem => {
  const s = circle(r);
  const hundred = level === 3 && kind === 'none', tens = hundred ? [r.int(2, 9) * 5, r.int(2, 9) * 5, r.int(1, 6) * 5] as const : null, p = tens === null ? parts(r, s, 50) : { onlyA: tens[0], onlyB: tens[1], both: tens[2], none: Math.max(0, 100 - tens[0] - tens[1] - tens[2]) }, { onlyA, onlyB, both, none } = p, { a, b, all, one, least } = tally({ onlyA, onlyB, both, none });
  const U = s.unit, show = inUnit(U), ask = (what: string): string => `มี${s.who}ที่${what}กี่${U}`, A = `${s.a} ${n(a)} ${U}`, B = `${s.b} ${n(b)} ${U}`, T = `${s.both} ${n(both)} ${U}`, N = `${s.none} ${n(none)} ${U}`, open = s.open(n(all));
  need(onlyA !== onlyB && onlyA !== both && onlyB !== both && none !== both && onlyA !== none && onlyB !== none);
  /** Finds the middle from the number who do neither. */
  const middle = [`${s.least} ${n(all)} − ${n(none)} = ${n(least)} ${U}`, `บวกสองกลุ่ม ${n(a)} + ${n(b)} = ${n(a + b)} เกินมา ${n(a + b)} − ${n(least)} = ${n(both)} ใส่ช่อง ทั้งคู่`], filled = boxes(s, p);
  if (kind === 'only') {
    const given = level === 2, v = onlyA;
    return {
      pattern: 'math.set-part-only', value: v, show, stem: given ? `${open} ${A} ${B} ${T} ${ask(s.onlyA)}` : `${open} ${A} ${B} ${N} ${ask(s.onlyA)}`,
      slips: whole(
        [a, () => `${n(a)} ${U}นี้รวมพวกที่${s.both}ไว้ด้วย ต้องลบออก`],
        [onlyB, () => `เอาช่อง ทั้งคู่ ${n(both)} ออกจาก ${n(b)} ได้ ${n(onlyB)} คือพวกที่${s.onlyB} โจทย์ถามอีกฝั่ง`],
        ...subSlips(a, both).map((x): [number, () => string] => [x.value, () => x.why]),
        [Math.abs(a - b), () => `เอา ${n(Math.max(a, b))} − ${n(Math.min(a, b))} = ${n(Math.abs(a - b))} เป็นแค่ผลต่างของสองกลุ่ม`],
        [a - 2 * both, () => `ลบ ${n(both)} ซ้ำสองครั้ง แต่พวกที่${s.both}อยู่ใน ${n(a)} แค่ครั้งเดียว`],
        [one, () => `${n(onlyA)} + ${n(onlyB)} = ${n(one)} คือสองฝั่งรวมกัน โจทย์ถามแค่พวกที่${s.onlyA}`],
        [given ? all - b : NaN, () => `${n(all)} − ${n(b)} ยังมีพวกที่${s.none}ปนอยู่`],
        [given ? NaN : all - b, () => `${n(all)} − ${n(b)} ยังมีพวกที่${s.none}อีก ${n(none)} ${U}ปนอยู่`],
        [given ? NaN : a - none, () => `เอา ${n(none)} มาลบ แต่พวกที่${s.none}ไม่ได้อยู่ใน ${n(a)} ตั้งแต่แรก`],
        [given ? NaN : both, () => `${n(a + b)} − ${n(least)} = ${n(both)} คือพวกที่${s.both} โจทย์ถามพวกที่${s.onlyA}`],
      ),
      steps: given ? [`${n(a)} ${U}ที่${s.a} มีพวกที่${s.both}รวมอยู่ ${n(both)} ${U}`, `ช่อง ${s.boxA} ${n(a)} − ${n(both)} = ${n(v)} ${U}`, `ตรวจ ${s.boxA} ${n(v)} กับ ทั้งคู่ ${n(both)} รวม ${n(v)} + ${n(both)} = ${n(a)} ตรงกับที่โจทย์บอก`] : [...middle, `ช่อง ${s.boxA} ${n(a)} − ${n(both)} = ${n(v)} ${U}`, filled],
      trap: `คำว่า "${s.a}" นับพวกที่${s.both}ด้วย ต้องลบออกจึงเหลือพวกที่${s.onlyA}`, check: v + onlyB + both + none === all,
    };
  }
  if (kind === 'one') return {
    pattern: 'math.set-part-one', value: one, show, stem: level === 2 ? `${open} ${A} ${B} ${T} ${ask(s.one)}` : `${open} ${A} ${B} ${N} ${ask(s.one)}`,
    slips: whole(
      [least, () => level === 2 ? `${n(a)} + ${n(b)} − ${n(both)} = ${n(least)} คือพวกที่${s.least} ยังรวมพวกที่${s.both}อยู่ ${n(both)} ${U}` : `${n(all)} − ${n(none)} = ${n(least)} คือพวกที่${s.least} ยังรวมพวกที่${s.both}อยู่ ${n(both)} ${U}`],
      [a + b, () => `เอา ${n(a)} + ${n(b)} = ${n(a + b)} พวกที่${s.both}จึงถูกนับสองครั้ง`],
      [onlyA, () => `เอาช่อง ทั้งคู่ ${n(both)} ออกจาก ${n(a)} ได้ ${n(onlyA)} คือพวกที่${s.onlyA} ยังไม่ได้รวมอีกฝั่ง`], [onlyB, () => `เอาช่อง ทั้งคู่ ${n(both)} ออกจาก ${n(b)} ได้ ${n(onlyB)} คือพวกที่${s.onlyB} ยังไม่ได้รวมอีกฝั่ง`],
      [all - both, () => `${n(all)} − ${n(both)} = ${n(all - both)} ยังมีพวกที่${s.none} ${n(none)} ${U}ปนอยู่`],
      [Math.abs(a - b), () => `เอา ${n(Math.max(a, b))} − ${n(Math.min(a, b))} = ${n(Math.abs(a - b))} เป็นแค่ผลต่างของสองกลุ่ม`], [both, () => (level === 2 ? `${n(both)} คือพวกที่${s.both} โจทย์ถามพวกที่${s.one}` : `${n(a + b)} − ${n(least)} = ${n(both)} คือพวกที่${s.both} โจทย์ถามพวกที่${s.one}`)],
    ),
    steps: [...(level === 2 ? [] : middle), `ช่อง ${s.boxA} ${n(a)} − ${n(both)} = ${n(onlyA)} ช่อง ${s.boxB} ${n(b)} − ${n(both)} = ${n(onlyB)}`, `รวม ${n(onlyA)} + ${n(onlyB)} = ${n(one)} ${U}`, ...(level === 2 ? [] : [filled])],
    trap: `"${s.one}" ไม่นับพวกที่${s.both} ต้องลบออกจากทั้งสองฝั่ง`, check: one === a + b - 2 * both && one + both + none === all,
  };
  if (kind === 'least') { const apart = r.chance(0.5); return {
    pattern: 'math.set-part-least', value: least, show, stem: apart ? `${open} ${s.onlyA} ${n(onlyA)} ${U} ${s.onlyB} ${n(onlyB)} ${U} ${T} ${ask(s.least)}` : `${open} ${A} ${B} ${T} ${ask(s.least)}`,
    slips: whole(
      [a + b, () => (apart ? `${n(onlyA)} + ${n(onlyB)} + ${n(both)} + ${n(both)} = ${n(a + b)} บวกพวกที่${s.both}เข้าไปสองครั้ง` : `เอา ${n(a)} บวก ${n(b)} พวกที่${s.both} ${n(both)} ${U}จึงถูกนับสองครั้ง`)],
      [one, () => `${n(onlyA)} + ${n(onlyB)} = ${n(one)} คือพวกที่${s.one} ยังไม่ได้รวมพวกที่${s.both} ${n(both)} ${U}`],
      [both, () => `${n(both)} คือพวกที่${s.both} แต่ "อย่างน้อยหนึ่ง" นับพวกที่${s.one}ด้วย`],
      [none, () => `${n(all)} − ${n(least)} = ${n(none)} คือพวกที่${s.none}`],
      [all - both, () => `${n(all)} − ${n(both)} = ${n(all - both)} ยังมีพวกที่${s.none}ปนอยู่`], [apart ? NaN : a + b + both, () => `บวกทุกตัวเลข ${n(a)} + ${n(b)} + ${n(both)} = ${n(a + b + both)} พวกที่${s.both}จึงถูกนับสามครั้ง`],
    ),
    steps: apart ? [`สามช่องนี้ไม่มีใครซ้ำกัน จึงบวกกันได้เลย`, `${s.least} ${n(onlyA)} + ${n(both)} + ${n(onlyB)} = ${n(least)} ${U}`]
      : [`บวกสองกลุ่ม ${n(a)} + ${n(b)} = ${n(a + b)} ตรงนี้พวกที่${s.both}ถูกนับสองครั้ง`, `ลบออกหนึ่งครั้ง ${n(a + b)} − ${n(both)} = ${n(least)} ${U}`, `ตรวจ ${s.boxA} ${n(onlyA)} ทั้งคู่ ${n(both)} ${s.boxB} ${n(onlyB)} รวม ${n(onlyA)} + ${n(both)} + ${n(onlyB)} = ${n(least)}`],
    trap: `"อย่างน้อยหนึ่ง" รวมพวกที่${s.both}ด้วย แต่นับแค่ครั้งเดียว`, check: least === a + b - both && least + none === all,
  }; }
  if (kind === 'none') {
    const percent = level === 3, value = all - (a + b - both);
    need(value > 0 && (!percent || all === 100));
    return {
      pattern: 'math.set-part-none', value, show: percent ? inPercent : show,
      stem: percent ? `จาก${s.group}ทั้งหมด ${s.a}ร้อยละ ${n(a)} ${s.b}ร้อยละ ${n(b)} ${s.both}ร้อยละ ${n(both)} ${s.none}ร้อยละเท่าไร` : `${open} ${A} ${B} ${T} ${ask(s.none)}`,
      slips: whole(
        [Math.abs(all - a - b), () => `${n(a)} + ${n(b)} = ${n(a + b)} ต่างจาก ${n(all)} อยู่ ${n(Math.abs(all - a - b))} แต่ใน ${n(a + b)} นับพวกที่${s.both}สองครั้ง`], [Math.abs(a - b), () => `เอา ${n(Math.max(a, b))} − ${n(Math.min(a, b))} = ${n(Math.abs(a - b))} เป็นแค่ผลต่างของสองกลุ่ม`],
        [all - both, () => `ลบแค่พวกที่${s.both} ${n(all)} − ${n(both)} = ${n(all - both)} ยังมีพวกที่${s.one}ปนอยู่`],
        [least, () => `${n(a)} + ${n(b)} − ${n(both)} = ${n(least)} คือพวกที่${s.least} โจทย์ถามพวกที่เหลือ`],
        [both, () => `${n(both)} คือพวกที่${s.both} ไม่ใช่พวกที่${s.none}`],
        [all - a, () => `ลบแค่พวกที่${s.a} ${n(all)} − ${n(a)} = ${n(all - a)} ยังมีพวกที่${s.onlyB}ปนอยู่`], [all - b, () => `ลบแค่พวกที่${s.b} ${n(all)} − ${n(b)} = ${n(all - b)} ยังมีพวกที่${s.onlyA}ปนอยู่`],
        [none + both, () => `ลบแค่ ${n(onlyA)} + ${n(onlyB)} = ${n(one)} พวกที่${s.both} ${n(both)} จึงยังปนอยู่`],
      ),
      steps: percent ? [`${s.least} ${n(a)} + ${n(b)} − ${n(both)} = ${n(least)} คือร้อยละ ${n(least)}`, `${s.none} 100 − ${n(least)} = ${n(value)} คือร้อยละ ${n(value)}`, filled] : [`${s.least} ${n(a)} + ${n(b)} − ${n(both)} = ${n(least)} ${U}`, `ช่อง ไม่เลย ${n(all)} − ${n(least)} = ${n(value)} ${U}`, filled],
      trap: `บวกสองกลุ่มแล้วต้องลบพวกที่${s.both}ออกหนึ่งครั้ง ก่อนเอาไปลบจากทั้งหมด`, check: onlyA + onlyB + both + value === all,
    };
  }
  if (kind === 'group') return {
    pattern: 'math.set-part-group', value: b, show, stem: `${open} ${A} ${T} ${N} ${s.b}ทั้งหมดกี่${U}`,
    slips: whole(
      [onlyB, () => `${n(least)} − ${n(a)} = ${n(onlyB)} คือพวกที่${s.onlyB} แต่คำว่า "${s.b}ทั้งหมด" ต้องรวมพวกที่${s.both}ด้วย`],
      [all - a, () => `${n(all)} − ${n(a)} = ${n(all - a)} ยังมีพวกที่${s.none}ปนอยู่ และขาดพวกที่${s.both}`],
      [all - a + both, () => `${n(all)} − ${n(a)} + ${n(both)} = ${n(all - a + both)} ลืมเอาพวกที่${s.none} ${n(none)} ${U}ออก`],
      [a - both, () => `เอาช่อง ทั้งคู่ ${n(both)} ออกจาก ${n(a)} ได้ ${n(onlyA)} คือพวกที่${s.onlyA} โจทย์ถามอีกกลุ่ม`], [least, () => `${n(all)} − ${n(none)} = ${n(least)} คือพวกที่${s.least} ยังไม่ได้ลบพวกที่${s.onlyA}`],
    ),
    steps: [`${s.least} ${n(all)} − ${n(none)} = ${n(least)} ${U}`, `เอา ${n(a)} ${U}ที่${s.a}ออก ช่อง ${s.boxB} ${n(least)} − ${n(a)} = ${n(onlyB)}`, `${s.b}ทั้งหมด คือช่อง ทั้งคู่ กับ ${s.boxB} ${n(both)} + ${n(onlyB)} = ${n(b)} ${U}`, filled],
    trap: `ลบเสร็จได้แค่พวกที่${s.onlyB} ต้องบวกพวกที่${s.both}กลับเข้าไป`, check: a + b - both + none === all,
  };
  if (kind === 'gap') {
    // The two sides compared: what is asked may be either side, either whole group, or everybody.
    const gap = onlyA - onlyB, more = `พวกที่${s.onlyA}มากกว่าพวกที่${s.onlyB}อยู่ ${n(gap)} ${U}`, asked = r.pick(['larger', 'smaller', 'smaller', 'side', 'less', 'total'] as const);
    need(gap >= 2 && gap !== both && gap !== none && gap !== onlyB);
    const trap = asked === 'side' || asked === 'less' ? `ตัดส่วนที่มากกว่า ${n(gap)} ${U}ออกก่อน แล้วจึงแบ่งครึ่ง` : `ได้ช่องข้างเดียวแล้ว ต้องบวกช่อง ทั้งคู่ ${n(both)} ${U}ด้วย`, check = a + b - both + none === all && onlyB + gap === onlyA;
    if (asked === 'total') return {
      pattern: 'math.set-part-gap', value: all, show, stem: `${s.start} ${more} ${B} ${T} ${N} ${s.ask}`,
      slips: whole(
        [least, () => `ลืมบวกพวกที่${s.none} ${n(none)} ${U}`], [2 * b + gap + none, () => `เอา ${n(b)} ไปบวก ${n(gap)} ทันที แล้วรวมเป็น ${n(b + gap)} + ${n(b)} + ${n(none)} พวกที่${s.both}จึงถูกนับสองครั้ง`],
        [b + gap + none, () => `บวกแค่ ${n(b)} + ${n(gap)} + ${n(none)} แต่ ${n(gap)} เป็นแค่ส่วนที่มากกว่า ไม่ใช่พวกที่${s.onlyA}ทั้งหมด`], [onlyA + onlyB + none, () => `ลืมบวกพวกที่${s.both} ${n(both)} ${U}`],
        [b + onlyB - gap + none, () => `เอา ${n(gap)} ไปลบจาก ${n(onlyB)} แต่พวกที่${s.onlyA}มากกว่า ต้องบวก`], [a + none, () => `ลืมบวกพวกที่${s.onlyB} ${n(onlyB)} ${U}`],
      ),
      steps: [`ช่อง ${s.boxB} ${n(b)} − ${n(both)} = ${n(onlyB)}`, `ช่อง ${s.boxA} มากกว่าอยู่ ${n(gap)} จึงเป็น ${n(onlyB)} + ${n(gap)} = ${n(onlyA)}`, `รวมสี่ช่อง ${n(onlyA)} + ${n(both)} + ${n(onlyB)} + ${n(none)} = ${n(all)} ${U}`], trap: `${n(b)} ${U}ที่${s.b} มีพวกที่${s.both}รวมอยู่แล้ว ต้องลบออกก่อนเทียบ`, check,
    };
    const value = { larger: a, smaller: b, side: onlyA, less: onlyB }[asked], question = { larger: `${s.a}ทั้งหมดกี่${U}`, smaller: `${s.b}ทั้งหมดกี่${U}`, side: ask(s.onlyA), less: ask(s.onlyB) }[asked], name = { larger: `${s.a}ทั้งหมด`, smaller: `${s.b}ทั้งหมด`, side: s.onlyA, less: s.onlyB }[asked], asks = `โจทย์ถามพวกที่${name}`;
    /** The larger or the smaller side on its own, with the sum it comes from. */
    const halved = (larger: boolean): string => `${n(all)} − ${n(none)} − ${n(both)} = ${n(one)} แล้ว (${n(one)} ${larger ? '+' : '−'} ${n(gap)}) ÷ 2 = ${n(larger ? onlyA : onlyB)}`;
    const rest = one - gap, finds = asked === 'larger' || asked === 'side';
    return {
      pattern: 'math.set-part-gap', value, show, stem: `${open} ${more} ${T} ${N} ${question}`,
      slips: whole(
        [asked === 'larger' ? onlyA : asked === 'smaller' ? onlyB : NaN, () => `${halved(asked === 'larger')} คือพวกที่${asked === 'larger' ? s.onlyA : s.onlyB} ยังไม่ได้รวมพวกที่${s.both} ${n(both)} ${U}`],
        [finds ? onlyB : onlyA, () => `${halved(!finds)} คือพวกที่${finds ? s.onlyB : s.onlyA} ${asks}`], [finds ? b : a, () => `${n(finds ? onlyB : onlyA)} + ${n(both)} = ${n(finds ? b : a)} คือพวกที่${finds ? s.b : s.a}ทั้งหมด ${asks}`],
        [one / 2 + (asked === 'larger' || asked === 'smaller' ? both : 0), () => `${n(all)} − ${n(none)} − ${n(both)} = ${n(one)} แล้วแบ่งครึ่งเลย ยังไม่ได้ตัดส่วนที่มากกว่า ${n(gap)} ${U}ออกก่อน`],
        [(least + (finds ? gap : -gap)) / 2, () => `เริ่มแบ่งจาก ${n(all)} − ${n(none)} = ${n(least)} ยังไม่ได้เอาพวกที่${s.both} ${n(both)} ${U}ออกก่อน`], [rest, () => `${n(all)} − ${n(none)} − ${n(both)} − ${n(gap)} = ${n(rest)} ยังไม่ได้แบ่งครึ่ง`], [one, () => `${n(all)} − ${n(none)} − ${n(both)} = ${n(one)} คือพวกที่${s.one} รวมสองฝั่ง`],
        [asked === 'side' ? a : asked === 'less' ? b : NaN, () => `${n(value)} + ${n(both)} = ${n(value + both)} รวมพวกที่${s.both}ไปด้วย แต่${asks}`],
      ),
      steps: [`สองช่องข้างรวมกัน ${n(all)} − ${n(none)} − ${n(both)} = ${n(one)}`, `ตัดส่วนที่มากกว่าออก ${n(one)} − ${n(gap)} = ${n(rest)} แล้วแบ่งครึ่ง ${n(rest)} ÷ 2 = ${n(onlyB)} คือช่อง ${s.boxB}`,
        ...(finds ? [`ช่อง ${s.boxA} ${n(onlyB)} + ${n(gap)} = ${n(onlyA)}`] : []), ...(asked === 'larger' ? [`${s.a}ทั้งหมด ${n(onlyA)} + ${n(both)} = ${n(a)} ${U}`] : asked === 'smaller' ? [`${s.b}ทั้งหมด ${n(onlyB)} + ${n(both)} = ${n(b)} ${U}`] : []), filled], trap, check,
    };
  }
  const ways = r.chance(0.5);
  return {
    pattern: 'math.set-part-total', value: all, show, stem: ways ? `${s.start} ${A} ${B} ${T} ${N} ${s.ask}` : `${s.start} ${A} ${s.onlyB} ${n(onlyB)} ${U} ${N} ${s.ask}`,
    slips: ways ? whole(
      [a + b + none, () => `${n(a)} + ${n(b)} + ${n(none)} = ${n(a + b + none)} พวกที่${s.both} ${n(both)} ${U}ถูกนับสองครั้ง`],
      [least, () => `${n(a)} + ${n(b)} − ${n(both)} = ${n(least)} ลืมบวกพวกที่${s.none} ${n(none)} ${U}`],
      [a + b + both + none, () => `บวกทุกตัวเลข ${n(a)} + ${n(b)} + ${n(both)} + ${n(none)} = ${n(a + b + both + none)} พวกที่${s.both}จึงถูกนับสามครั้ง`],
      [one + none, () => `ลบพวกที่${s.both} ${n(both)} ออกสองครั้ง จนกลุ่มนี้หายไปหมด`],
      [a + b - both - none, () => `${n(least)} − ${n(none)} = ${n(least - none)} เอาพวกที่${s.none}ไปลบ ต้องบวก เพราะพวกนี้ก็อยู่ในยอดทั้งหมด`],
    ) : whole(
      [least, () => `${n(a)} + ${n(onlyB)} = ${n(least)} ลืมบวกพวกที่${s.none} ${n(none)} ${U}`],
      [a + onlyB - none, () => `${n(least)} − ${n(none)} = ${n(least - none)} เอาพวกที่${s.none}ไปลบ ต้องบวก เพราะพวกนี้ก็อยู่ในยอดทั้งหมด`],
      [a + none, () => `${n(a)} + ${n(none)} = ${n(a + none)} ลืมพวกที่${s.onlyB} ${n(onlyB)} ${U}`],
      [a + 2 * onlyB + none, () => `${n(a)} + ${n(onlyB)} + ${n(onlyB)} + ${n(none)} = ${n(a + 2 * onlyB + none)} นับพวกที่${s.onlyB}สองครั้ง`], [onlyB + none, () => `${n(onlyB)} + ${n(none)} = ${n(onlyB + none)} ลืมกลุ่มที่${s.a} ${n(a)} ${U}`],
    ),
    steps: ways ? [`${s.least} ${n(a)} + ${n(b)} − ${n(both)} = ${n(least)} ${U}`, `บวกพวกที่${s.none} ${n(least)} + ${n(none)} = ${n(all)} ${U}`, filled]
      : [`${n(a)} ${U}ที่${s.a} รวมพวกที่${s.both}ไว้แล้ว จึงบวกได้เลย`, `${s.least} ${n(a)} + ${n(onlyB)} = ${n(least)} ${U}`, `บวกพวกที่${s.none} ${n(least)} + ${n(none)} = ${n(all)} ${U}`],
    trap: ways ? `พวกที่${s.both}อยู่ในทั้งสองกลุ่ม ต้องลบออกหนึ่งครั้ง` : `พวกที่${s.onlyB}ไม่ซ้ำกับ ${n(a)} ${U}แรก จึงไม่ต้องลบ`, check: onlyA + onlyB + both + none === all,
  };
}, ['set-part-only', 'set-part-one', 'set-part-none', 'set-part-least', 'set-part-group', 'set-part-gap', 'set-part-total']);

// ---------------------------------------------------------------- powers and square roots

const RAISED: Record<string, string> = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', x: 'ˣ' };
/** "x+1" as "ˣ⁺¹" */
export const raised = (e: number | string): string => Array.from(String(e), (c) => { const t = RAISED[c]; if (t === undefined) throw new RangeError(`no raised ${c}`); return t; }).join('');
export const power = (base: number, e: number | string): string => `${String(base)}${raised(e)}`;
/** The exponent that makes `base` into `v`, found by multiplying up. */
export const exponentOf = (base: number, v: number): number | null => { let e = 0, p = 1; while (p < v) { p *= base; e += 1; } return p === v ? e : null; };
const spell = (base: number, e: number): string => Array.from({ length: e }, () => String(base)).join(' × ');

const BASES = [2, 3, 5] as const;
const NAMED: readonly (readonly [number, number, number])[] = [[4, 2, 2], [8, 2, 3], [16, 2, 4], [32, 2, 5], [64, 2, 6], [9, 3, 2], [27, 3, 3], [81, 3, 4], [243, 3, 5], [25, 5, 2], [125, 5, 3], [625, 5, 4], [128, 2, 7], [256, 2, 8], [512, 2, 9], [729, 3, 6], [36, 6, 2], [216, 6, 3], [49, 7, 2], [343, 7, 3], [100, 10, 2], [1000, 10, 3], [10000, 10, 4]];
/** The largest exponent whose value is still easy to write out. */
const topOf = (base: number): number => Math.floor(Math.log(1030) / Math.log(base));

/** Three things worked out one by one in the lesson's order: brackets, powers, times, then plus and minus from the left. */
const longer = (r: Rng, form: 'three' | 'nought' | 'mixed' | 'twice'): Problem => {
  const trap = 'ทำตามลำดับ วงเล็บ ยกกำลัง คูณ แล้วจึงบวกหรือลบ', small = (): [number, number, number] => { const b = r.pick([2, 2, 3, 3, 4, 5, 6, 7, 8, 9, 10]), e = r.int(2, 5), v = b ** e; need(v <= 260); return [b, e, v]; };
  /** The power read as a plain multiplication, or with one factor too many or too few. */
  const misread = (b: number, e: number, v: number, then: (w: number) => number): [number, () => string][] => [
    [b * e === v ? NaN : then(b * e), () => `คิด ${power(b, e)} เป็น ${n(b)} × ${n(e)} = ${n(b * e)} ที่จริงคือ ${spell(b, e)} = ${n(v)}`],
    [then(v / b), () => `คิด ${power(b, e)} ได้ ${n(v / b)} เพราะคูณ ${n(b)} ขาดไป 1 ตัว`], [then(v * b), () => `คิด ${power(b, e)} ได้ ${n(v * b)} เพราะคูณ ${n(b)} เกินไป 1 ตัว`],
  ];
  const [b, e, v] = small();
  if (form === 'three') {
    const [c, f, w] = small(), [d, g, u] = small(), plus = r.chance(0.5), mid = plus ? v + w : v - w, value = plus ? mid - u : mid + u, text = `${power(b, e)} ${plus ? '+' : '−'} ${power(c, f)} ${plus ? '−' : '+'} ${power(d, g)}`;
    need(new Set([v, w, u]).size === 3 && mid > 2 && value > 2 && new Set([b, c, d]).size > 1);
    return {
      pattern: 'math.exponent-value', value, show: n, stem: `${text} มีค่าเท่าใด`,
      slips: whole([plus ? v + w + u : v - w - u, () => (plus ? `เอามาบวกกันหมด แต่หน้า ${power(d, g)} เป็นเครื่องหมายลบ` : `เอา ${power(d, g)} ไปลบด้วย แต่หน้า ${power(d, g)} เป็นเครื่องหมายบวก`)], [mid, () => `${n(v)} ${plus ? '+' : '−'} ${n(w)} = ${n(mid)} ยังไม่ได้คิด ${power(d, g)}`], [b * e + (plus ? c * f - d * g : d * g - c * f), () => `คิดทุกตัวเป็นฐานคูณเลขชี้กำลัง เช่น ${power(b, e)} เป็น ${n(b)} × ${n(e)} ที่จริงคือ ${spell(b, e)} = ${n(v)}`], ...misread(b, e, v, (x) => value - v + x), ...misread(c, f, w, (x) => (plus ? value - w + x : value + w - x)), ...misread(d, g, u, (x) => (plus ? value + u - x : value - u + x))),
      steps: [`ยกกำลังก่อน: ${power(b, e)} = ${n(v)} ${power(c, f)} = ${n(w)} และ ${power(d, g)} = ${n(u)}`, `คิดจากซ้ายไปขวา ${n(v)} ${plus ? '+' : '−'} ${n(w)} = ${n(mid)}`, `${n(mid)} ${plus ? '−' : '+'} ${n(u)} = ${n(value)}`], trap, check: close(value, b ** e + (plus ? 1 : -1) * (c ** f - d ** g)),
    };
  }
  if (form === 'nought') {
    // Something raised to 0 beside a number in front or a bracket.
    const z = r.pick([4, 6, 7, 8, 9, 11, 12, 15, 18, 20]), plus = r.chance(0.5), sign = plus ? '+' : '−', inFront = r.chance(0.5);
    if (inFront) {
      const k = r.int(2, 9), big = k * v, value = plus ? big + 1 : big - 1; need(k !== b && k !== e && z !== b && big <= 1000 && big > z);
      return {
        pattern: 'math.exponent-value', value, show: n, stem: `${n(k)} × ${power(b, e)} ${sign} ${power(z, 0)} มีค่าเท่าใด`,
        slips: whole([big, () => `คิดว่า ${power(z, 0)} เป็น 0 ที่จริงเท่ากับ 1`], [plus ? big + z : big - z, () => `คิดว่า ${power(z, 0)} เป็น ${n(z)} ที่จริงเท่ากับ 1`], [(k * b) ** e + (plus ? 1 : -1), () => `เอา ${n(k)} คูณ ${n(b)} ก่อนแล้วค่อยยกกำลัง ต้องยกกำลังก่อน`], ...misread(b, e, v, (x) => k * x + (plus ? 1 : -1)), [plus ? v + 1 : v - 1, () => `ลืมคูณ ${n(k)} ข้างหน้า`], [plus ? k + v + 1 : NaN, () => `เอา ${n(k)} ไปบวก โจทย์ให้คูณ`]),
        steps: [`ยกกำลังก่อน: ${power(b, e)} = ${n(v)} และ ${power(z, 0)} = 1 เพราะเลขที่ไม่ใช่ 0 ยกกำลัง 0 ได้ 1`, `แล้วคูณ: ${n(k)} × ${n(v)} = ${n(big)}`, `${n(big)} ${sign} 1 = ${n(value)}`], trap: 'ยกกำลัง 0 ได้ 1 ไม่ใช่ 0', check: close(value, k * b ** e + (plus ? 1 : -1) * z ** 0),
      };
    }
    const [x, y] = [r.int(2, 9), r.int(2, 9)], f = r.pick([2, 2, 3]), inside = x + y, big = inside ** f, value = plus ? big + 1 : big - 1; need(x !== y && big <= 1000 && z !== inside);
    return {
      pattern: 'math.exponent-value', value, show: n, stem: `(${n(x)} + ${n(y)})${raised(f)} ${sign} ${power(z, 0)} มีค่าเท่าใด`,
      slips: whole([big, () => `คิดว่า ${power(z, 0)} เป็น 0 ที่จริงเท่ากับ 1`], [x ** f + y ** f + (plus ? 1 : -1), () => `ยกกำลังทีละตัวเป็น ${power(x, f)} + ${power(y, f)} ต้องคิดในวงเล็บให้เสร็จก่อน`], [plus ? big + z : big - z, () => `คิดว่า ${power(z, 0)} เป็น ${n(z)} ที่จริงเท่ากับ 1`], ...misread(inside, f, big, (w) => w + (plus ? 1 : -1))),
      steps: [`ในวงเล็บก่อน: ${n(x)} + ${n(y)} = ${n(inside)}`, `${power(inside, f)} = ${spell(inside, f)} = ${n(big)} และ ${power(z, 0)} = 1`, `${n(big)} ${sign} 1 = ${n(value)}`], trap: 'ยกกำลัง 0 ได้ 1 ไม่ใช่ 0', check: close(value, (x + y) ** f + (plus ? 1 : -1) * z ** 0),
    };
  }
  if (form === 'mixed') {
    const [x, y] = [r.int(2, 12), r.int(2, 9)], minusIn = r.chance(0.4), inside = minusIn ? x - y : x + y, f = r.pick([2, 2, 3]), big = inside ** f, plus = r.chance(0.5), sign = plus ? '+' : '−', value = plus ? big + v : big - v, inSign = minusIn ? '−' : '+', apart = minusIn ? x ** f - y ** f : x ** f + y ** f;
    need(inside >= 2 && x !== y && inside !== f && big <= 700 && value > 3 && b !== inside);
    return {
      pattern: 'math.exponent-value', value, show: n, stem: `(${n(x)} ${inSign} ${n(y)})${raised(f)} ${sign} ${power(b, e)} มีค่าเท่าใด`,
      slips: whole([plus ? apart + v : apart - v, () => `ยกกำลังทีละตัวเป็น ${power(x, f)} ${inSign} ${power(y, f)} ต้องคิดในวงเล็บให้เสร็จก่อน`], ...misread(inside, f, big, (w) => (plus ? w + v : w - v)), ...misread(b, e, v, (w) => (plus ? big + w : big - w)), [plus ? big - v : big + v, () => (plus ? `เอา ${n(v)} ไปลบ โจทย์ให้บวก` : `เอา ${n(v)} ไปบวก โจทย์ให้ลบ`)]),
      steps: [`ในวงเล็บก่อน: ${n(x)} ${inSign} ${n(y)} = ${n(inside)}`, `ยกกำลัง: ${power(inside, f)} = ${n(big)} และ ${power(b, e)} = ${n(v)}`, `${n(big)} ${sign} ${n(v)} = ${n(value)}`], trap, check: close(value, (minusIn ? x - y : x + y) ** f + (plus ? 1 : -1) * b ** e),
    };
  }
  const [c, f, w] = small(), [k, m] = [r.int(2, 6), r.int(2, 6)], [A, B] = [k * v, m * w], plus = r.chance(0.5), sign = plus ? '+' : '−', value = plus ? A + B : A - B, put = (p: number, q: number): number => (plus ? p + q : p - q);
  need(b !== c && k !== b && m !== c && A <= 600 && B <= 600 && value > 4);
  return {
    pattern: 'math.exponent-value', value, show: n, stem: `${n(k)} × ${power(b, e)} ${sign} ${n(m)} × ${power(c, f)} มีค่าเท่าใด`,
    slips: whole([put(A, w), () => `ลืมคูณ ${n(m)} หน้า ${power(c, f)}`], [put((k * b) ** e, B), () => `เอา ${n(k)} คูณ ${n(b)} ก่อนแล้วค่อยยกกำลัง ต้องยกกำลังก่อน`], [put(A, (m * c) ** f), () => `เอา ${n(m)} คูณ ${n(c)} ก่อนแล้วค่อยยกกำลัง ต้องยกกำลังก่อน`], ...misread(b, e, v, (x) => put(k * x, B)), ...misread(c, f, w, (x) => put(A, m * x)), [put(v, B), () => `ลืมคูณ ${n(k)} หน้า ${power(b, e)}`], [plus ? A - B : A + B, () => (plus ? `เอา ${n(B)} ไปลบ โจทย์ให้บวก` : `เอา ${n(B)} ไปบวก โจทย์ให้ลบ`)]),
    steps: [`ยกกำลังก่อน: ${power(b, e)} = ${n(v)} และ ${power(c, f)} = ${n(w)}`, `คูณทีละก้อน: ${n(k)} × ${n(v)} = ${n(A)} และ ${n(m)} × ${n(w)} = ${n(B)}`, `${n(A)} ${sign} ${n(B)} = ${n(value)}`], trap, check: close(value, k * b ** e + (plus ? 1 : -1) * m * c ** f),
  };
};

/** √196 as printed: no comma inside the sign. */
const radical = (a: number): string => `√${String(a * a)}`;
/** Where the root lies and what it ends in, the two questions of the lesson. */
const rootLine = (a: number): string => {
  const ten = Math.floor(a / 10) * 10, last = (a * a) % 10, ends = range(0, 9).filter((d) => (d * d) % 10 === last);
  if (a <= 12 || a % 10 === 0) return `${radical(a)} = ${n(a)} เพราะ ${n(a)} × ${n(a)} = ${n(a * a)}`;
  return `${n(a * a)} อยู่ระหว่าง ${n(ten)} × ${n(ten)} = ${n(ten * ten)} กับ ${n(ten + 10)} × ${n(ten + 10)} = ${n((ten + 10) ** 2)} และลงท้ายด้วย ${n(last)} รากจึงเป็น ${ends.map((d) => n(ten + d)).join(' หรือ ')} ซึ่ง ${n(a)} × ${n(a)} = ${n(a * a)}`;
};
/** Wrong values someone takes for √a²: half of it, the other number with the same last digit, and a neighbour not multiplied back. */
const misroot = (a: number, then: (w: number) => number): [number, () => string][] => {
  const twin = a < 10 || a % 5 === 0 ? NaN : Math.floor(a / 10) * 10 + 10 - (a % 10);
  return [
    [then((a * a) / 2), () => `คิด ${radical(a)} เป็น ${n(a * a)} ÷ 2 = ${n((a * a) / 2)} ที่จริงคือ ${n(a)} เพราะ ${n(a)} × ${n(a)} = ${n(a * a)}`],
    [then(twin), () => `คิด ${radical(a)} เป็น ${n(twin)} เลขลงท้ายตรงกันก็จริง แต่ ${n(twin)} × ${n(twin)} = ${n(twin * twin)} ไม่ใช่ ${n(a * a)}`],
    ...[a + 1, a - 1].map((w): [number, () => string] => [w < 2 ? NaN : then(w), () => `จำผิดว่า ${radical(a)} เป็น ${n(w)} ลองคูณกลับ ${n(w)} × ${n(w)} = ${n(w * w)} ไม่ใช่ ${n(a * a)}`]),
  ];
};
/** Square roots alone, in a square of known area, and beside powers and other roots. */
const root = (r: Rng, level: Level): Problem => {
  const a = r.int(4, level === 2 ? 20 : 25), form = r.pick(level === 2 ? (['side', 'plus', 'plus', 'square', 'roots', 'roots'] as const) : (['plus', 'plus', 'minus', 'minus', 'area', 'times', 'roots', 'roots', 'front', 'raised', 'raised', 'price', 'sides', 'sides'] as const)), pattern = 'math.exponent-root';
  if (form === 'side' || form === 'square') return {
    pattern, value: a, show: form === 'side' ? inUnit('เมตร') : n, stem: form === 'side' ? r.pick([`ที่ดินสี่เหลี่ยมจัตุรัสมีพื้นที่ ${n(a * a)} ตารางเมตร ยาวด้านละกี่เมตร`, `ห้องประชุมรูปสี่เหลี่ยมจัตุรัสใช้พรมปูเต็มพื้น ${n(a * a)} ตารางเมตร ห้องนี้ยาวด้านละกี่เมตร`]) : r.pick([`${radical(a)} มีค่าเท่าใด`, `จำนวนบวกที่ยกกำลังสองแล้วได้ ${n(a * a)} คือเท่าใด`, `จำนวนบวกจำนวนหนึ่งคูณกับตัวมันเองได้ ${n(a * a)} จำนวนนั้นคือเท่าใด`]),
    slips: whole(...misroot(a, (w) => w).slice(0, 1), [(a * a) / 4, () => (form === 'side' ? `เอา ${n(a * a)} หารสี่ด้าน แบบนั้นใช้กับความยาวรอบรูป` : `เอา ${n(a * a)} หารสี่ แต่ ${n((a * a) / 4)} × ${n((a * a) / 4)} ไม่ใช่ ${n(a * a)}`)], ...misroot(a, (w) => w).slice(1), ...[a + 2, a - 2].map((w): [number, () => string] => [w < 2 ? NaN : w, () => `จำผิด ลองคูณกลับ ${n(w)} × ${n(w)} = ${n(w * w)} ไม่ใช่ ${n(a * a)}`])),
    steps: [`หาเลขที่คูณตัวมันเองแล้วได้ ${n(a * a)}`, rootLine(a), `คำตอบคือ ${n(a)}`], trap: 'รากที่สองคือถามว่าเลขใดคูณตัวเองแล้วได้ค่านี้ ไม่ใช่หารสอง', check: Math.sqrt(a * a) === a,
  };
  if (form === 'area' || form === 'price') {
    const round = 4 * a, pay = form === 'price' ? r.pick([45, 60, 75, 80, 90, 120, 150, 180, 200, 250]) : 1, per = (v: number): number => v * pay, what = form === 'price' ? 'บาท' : 'เมตร', tail = form === 'price' ? ' แล้วคูณราคาต่อเมตร' : '';
    need(form !== 'price' || a % 2 === 0 || pay % 10 === 0);
    return {
      pattern, value: per(round), show: inUnit(what), stem: form === 'price' ? r.pick([`ที่ดินสี่เหลี่ยมจัตุรัสมีพื้นที่ ${n(a * a)} ตารางเมตร ทำรั้วรอบที่ดินเมตรละ ${n(pay)} บาท ต้องจ่ายค่ารั้วกี่บาท`, `บ่อปลารูปสี่เหลี่ยมจัตุรัสมีพื้นที่ ${n(a * a)} ตารางเมตร ขึงตาข่ายรอบบ่อเมตรละ ${n(pay)} บาท ต้องจ่ายค่าตาข่ายกี่บาท`]) : r.pick([`สนามรูปสี่เหลี่ยมจัตุรัสมีพื้นที่ ${n(a * a)} ตารางเมตร เดินรอบสนามหนึ่งรอบได้ระยะทางกี่เมตร`, `แปลงผักรูปสี่เหลี่ยมจัตุรัสมีพื้นที่ ${n(a * a)} ตารางเมตร ล้อมรั้วรอบแปลงต้องใช้รั้วยาวกี่เมตร`]),
      slips: whole([per(a), () => `คิดแค่ด้านเดียว ${n(a)} เมตร ต้องคิดให้ครบ 4 ด้าน`], [per((a * a) / 4), () => `เอาพื้นที่ ${n(a * a)} หารสี่${tail} ต้องหาความยาวด้านก่อน`], [per(2 * a), () => `คิดแค่ 2 ด้านได้ ${n(2 * a)} เมตร สี่เหลี่ยมมี 4 ด้าน`], [form === 'price' ? per(a * a) : NaN, () => `เอาพื้นที่ ${n(a * a)} คูณ ${n(pay)} แต่รั้วอยู่รอบนอก ต้องใช้ความยาวรอบ`], [per(3 * a), () => `นับแค่ 3 ด้านได้ ${n(3 * a)} เมตร สี่เหลี่ยมมี 4 ด้าน`], ...misroot(a, (w) => per(4 * w))),
      steps: [`ด้าน: ${rootLine(a)} ด้านจึงยาว ${n(a)} เมตร`, `รอบ: 4 × ${n(a)} = ${n(round)} เมตร`, ...(form === 'price' ? [`ค่าใช้จ่าย ${n(round)} × ${n(pay)} = ${n(per(round))} บาท`] : [])], trap: 'พื้นที่ให้ความยาวด้านก่อน แล้วจึงคูณ 4', check: (per(round) / pay / 4) ** 2 === a * a,
    };
  }
  const c = r.int(2, form === 'roots' || form === 'sides' ? 20 : 12);
  if (form === 'roots' || form === 'sides') {
    const minus = form === 'sides' || r.chance(0.5), value = minus ? a - c : a + c, sign = minus ? '−' : '+'; need(a !== c && value > 1 && c >= (form === 'sides' ? 4 : 2) && (!minus || value !== c));
    const merged = Math.sqrt(minus ? a * a - c * c : a * a + c * c);
    return {
      pattern, value, show: form === 'sides' ? inUnit('เมตร') : n, stem: form === 'sides' ? `ที่ดินสี่เหลี่ยมจัตุรัสสองแปลง แปลงใหญ่มีพื้นที่ ${n(a * a)} ตารางเมตร แปลงเล็กมีพื้นที่ ${n(c * c)} ตารางเมตร ด้านของแปลงใหญ่ยาวกว่าด้านของแปลงเล็กกี่เมตร` : `${radical(a)} ${sign} ${radical(c)} มีค่าเท่าใด`,
      slips: whole([merged, () => `เอา ${n(a * a)} ${sign} ${n(c * c)} ก่อนแล้วค่อยหาราก ต้องหารากทีละตัว`], [minus ? a + c : Math.abs(a - c), () => `ได้ ${n(a)} กับ ${n(c)} แล้วเอามา${minus ? 'บวก' : 'ลบ'}กัน ต้อง${minus ? 'ลบ' : 'บวก'}`], [c, () => (form === 'sides' ? `${n(c)} คือด้านของแปลงเล็ก โจทย์ถามว่ายาวกว่ากันเท่าไร` : `${n(c)} คือ ${radical(c)} ตัวเดียว ยังไม่ได้คิดกับ ${radical(a)}`)], [a, () => (form === 'sides' ? `${n(a)} คือด้านของแปลงใหญ่ โจทย์ถามว่ายาวกว่ากันเท่าไร` : `${n(a)} คือ ${radical(a)} ตัวเดียว ยังไม่ได้คิดกับ ${radical(c)}`)], [minus ? (a * a - c * c) / 2 : (a * a + c * c) / 2, () => `เอา ${n(a * a)} กับ ${n(c * c)} หารสองแล้ว${minus ? 'ลบ' : 'บวก'}กัน แต่รากที่สองไม่ใช่การหารสอง`], ...misroot(a, (w) => (minus ? w - c : w + c)), ...misroot(c, (w) => (minus ? a - w : a + w))),
      steps: [rootLine(a), rootLine(c), `${n(a)} ${sign} ${n(c)} = ${n(value)}`], trap: 'หารากทีละตัวให้เสร็จก่อน ห้ามรวมเป็นรากเดียว', check: close(Math.sqrt(a * a) + (minus ? -1 : 1) * Math.sqrt(c * c), value),
    };
  }
  if (form === 'times') { need(a !== c && a * c <= 200); return {
    pattern, value: a * c, show: n, stem: `${radical(a)} × ${radical(c)} มีค่าเท่าใด`,
    slips: whole([a + c, () => `ได้ ${n(a)} กับ ${n(c)} แล้วเอามาบวกกัน โจทย์ให้คูณ`], [a, () => `${n(a)} คือ ${radical(a)} ตัวเดียว ยังไม่ได้คูณ ${n(c)}`], [c, () => `${n(c)} คือ ${radical(c)} ตัวเดียว ยังไม่ได้คูณ ${n(a)}`], ...misroot(c, (w) => a * w), ...misroot(a, (w) => w * c)),
    steps: [rootLine(a), rootLine(c), `${n(a)} × ${n(c)} = ${n(a * c)}`], trap: 'หารากที่สองของแต่ละตัวก่อน แล้วจึงคูณ', check: Math.sqrt(a * a * c * c) === a * c,
  }; }
  if (form === 'front') {
    const k = r.int(2, 9), value = k * a; need(k !== a && value <= 200); return {
      pattern, value, show: n, stem: r.chance(0.5) ? `${n(k)} × ${radical(a)} มีค่าเท่าใด` : `${radical(a)} × ${n(k)} มีค่าเท่าใด`,
      slips: whole([a, () => `${n(a)} คือ ${radical(a)} ยังไม่ได้คูณ ${n(k)}`], [a + k, () => `เอา ${n(k)} ไปบวก ${n(a)} โจทย์ให้คูณ`], ...misroot(a, (w) => k * w), [k * k * a, () => `เอา ${n(k)} ไปคูณสองรอบ ต้องคูณรอบเดียว`], ...tableSlips(a, k).map((x): [number, () => string] => [x.value, () => x.why])),
      steps: [rootLine(a), `${n(k)} × ${n(a)} = ${n(value)}`], trap: 'หารากที่สองให้เสร็จก่อน แล้วจึงคูณ', check: close(k * Math.sqrt(a * a), value),
    };
  }
  const k = r.int(2, 3), B = c ** k; need(a !== c && B <= 125 && c <= 10);
  const wrongB = c * k === B ? NaN : c * k, read = (): string => `คิด ${power(c, k)} เป็น ${n(c)} × ${n(k)} = ${n(c * k)} ที่จริงคือ ${spell(c, k)} = ${n(B)}`, steps = [rootLine(a), `${power(c, k)} = ${spell(c, k)} = ${n(B)}`], trap = 'รากที่สองไม่ใช่หารสอง และยกกำลังไม่ใช่คูณด้วยเลขชี้กำลัง';
  if (form === 'raised') { const value = a * B; need(value <= 1000); return {
    pattern, value, show: n, stem: r.chance(0.5) ? `${radical(a)} × ${power(c, k)} มีค่าเท่าใด` : `${power(c, k)} × ${radical(a)} มีค่าเท่าใด`,
    slips: whole([a * wrongB, read], [a + B, () => `ได้ ${n(a)} กับ ${n(B)} แล้วเอามาบวกกัน โจทย์ให้คูณ`], ...misroot(a, (w) => w * B), [B, () => `${n(B)} คือ ${power(c, k)} ตัวเดียว ยังไม่ได้คูณ ${n(a)}`], [a * B * c, () => `คูณ ${n(c)} เกินไป 1 ตัว ได้ ${power(c, k + 1)}`], [a * c, () => `คูณ ${n(c)} แค่ตัวเดียว ต้องคูณ ${n(k)} ตัว`]),
    steps: [...steps, `${n(a)} × ${n(B)} = ${n(value)}`], trap, check: close(Math.sqrt(a * a) * c ** k, value),
  }; }
  const minus = form === 'minus', value = minus ? B - a : a + B; need(value > 2);
  return {
    pattern, value, show: n, stem: minus ? `${power(c, k)} − ${radical(a)} มีค่าเท่าใด` : r.pick([`${radical(a)} + ${power(c, k)} มีค่าเท่าใด`, `${power(c, k)} + ${radical(a)} มีค่าเท่าใด`]),
    slips: whole([minus ? wrongB - a : a + wrongB, read], [minus ? B + a : Math.abs(B - a), () => (minus ? `ได้ ${n(B)} กับ ${n(a)} แล้วเอามาบวกกัน โจทย์ให้ลบ` : `ได้ ${n(a)} กับ ${n(B)} แล้วเอามาลบกัน โจทย์ให้บวก`)], ...misroot(a, (w) => (minus ? B - w : w + B)), [a, () => `${n(a)} คือ ${radical(a)} ตัวเดียว ยังไม่ได้คิดกับ ${power(c, k)}`], [B, () => `${n(B)} คือ ${power(c, k)} ตัวเดียว ยังไม่ได้คิดกับ ${radical(a)}`]),
    steps: [...steps, minus ? `${n(B)} − ${n(a)} = ${n(value)}` : `${n(a)} + ${n(B)} = ${n(value)}`], trap, check: close(minus ? B - Math.sqrt(a * a) : Math.sqrt(a * a) + B, value),
  };
};

/** Something that keeps half of itself each time. `last` draws what is left at the end; a knockout needs a power of two, so that no round has an odd player. */
interface Halving { stem: (a: number, k: number) => string; back: (a: number, v: number) => string; unit: string; most: number; last: (r: Rng) => number; round: string; /** The k-th time, said in a reason. */ when: (k: number) => string; /** The k-th time as a choice. */ shown: (k: number) => string }
const HALVES: readonly Halving[] = [
  { stem: (a, k) => `ปล่อยลูกบอลจากที่สูง ${n(a)} เซนติเมตร ทุกครั้งที่เด้ง จะขึ้นสูงได้ครึ่งหนึ่งของความสูงก่อนหน้า เด้งครั้งที่ ${n(k)} ขึ้นสูงกี่เซนติเมตร`, back: (a, v) => `ปล่อยลูกบอลจากที่สูง ${n(a)} เซนติเมตร ทุกครั้งที่เด้ง จะขึ้นสูงได้ครึ่งหนึ่งของความสูงก่อนหน้า เด้งครั้งที่เท่าไรจึงขึ้นสูง ${n(v)} เซนติเมตร`, unit: 'เซนติเมตร', most: 400, last: (r) => r.int(3, 45), round: 'ครั้ง', when: (k) => `เด้งครั้งที่ ${n(k)}`, shown: (k) => `ครั้งที่ ${n(k)}` },
  { stem: (a, k) => `เชือกยาว ${n(a)} เซนติเมตร ตัดครึ่งแล้วเก็บไว้ท่อนเดียว เอาท่อนนั้นมาตัดครึ่งอีก ทำแบบนี้รวม ${n(k)} ครั้ง ท่อนสุดท้ายยาวกี่เซนติเมตร`, back: (a, v) => `เชือกยาว ${n(a)} เซนติเมตร ตัดครึ่งแล้วเก็บไว้ท่อนเดียว เอาท่อนนั้นมาตัดครึ่งอีก ต้องตัดแบบนี้รวมกี่ครั้งท่อนสุดท้ายจึงยาว ${n(v)} เซนติเมตร`, unit: 'เซนติเมตร', most: 900, last: (r) => r.int(3, 45), round: 'ครั้ง', when: (k) => `ตัด ${n(k)} ครั้ง`, shown: (k) => `${n(k)} ครั้ง` },
  { stem: (a, k) => `แข่งขันแบบแพ้คัดออก เริ่มมีผู้เล่น ${n(a)} คน จบแต่ละรอบเหลือครึ่งหนึ่งของรอบก่อน จบรอบที่ ${n(k)} เหลือผู้เล่นกี่คน`, back: (a, v) => `แข่งขันแบบแพ้คัดออก เริ่มมีผู้เล่น ${n(a)} คน จบแต่ละรอบเหลือครึ่งหนึ่งของรอบก่อน จบรอบที่เท่าไรจึงเหลือผู้เล่น ${n(v)} คน`, unit: 'คน', most: 512, last: (r) => r.pick([2, 4, 8, 16, 32, 64]), round: 'รอบ', when: (k) => `จบรอบที่ ${n(k)}`, shown: (k) => `รอบที่ ${n(k)}` },
  { stem: (a, k) => `ถังเก็บน้ำมีน้ำ ${n(a)} ลิตร แต่ละวันใช้น้ำไปครึ่งหนึ่งของที่เหลืออยู่ และไม่ได้เติม ครบ ${n(k)} วันเหลือน้ำกี่ลิตร`, back: (a, v) => `ถังเก็บน้ำมีน้ำ ${n(a)} ลิตร แต่ละวันใช้น้ำไปครึ่งหนึ่งของที่เหลืออยู่ และไม่ได้เติม ครบกี่วันจึงเหลือน้ำ ${n(v)} ลิตร`, unit: 'ลิตร', most: 2000, last: (r) => r.int(5, 60), round: 'วัน', when: (k) => `ครบ ${n(k)} วัน`, shown: (k) => `${n(k)} วัน` },
  { stem: (a, k) => `มีเงิน ${n(a)} บาท แต่ละสัปดาห์ใช้ไปครึ่งหนึ่งของเงินที่เหลืออยู่ ครบ ${n(k)} สัปดาห์เหลือเงินกี่บาท`, back: (a, v) => `มีเงิน ${n(a)} บาท แต่ละสัปดาห์ใช้ไปครึ่งหนึ่งของเงินที่เหลืออยู่ ครบกี่สัปดาห์จึงเหลือเงิน ${n(v)} บาท`, unit: 'บาท', most: 8000, last: (r) => r.int(5, 50) * 10, round: 'สัปดาห์', when: (k) => `ครบ ${n(k)} สัปดาห์`, shown: (k) => `${n(k)} สัปดาห์` },
];
const shrink = (r: Rng, level: Level): Problem => {
  const t = r.pick(HALVES), k = r.int(level === 2 ? 2 : 3, 6), v = t.last(r), a = v * 2 ** k; need(a <= t.most && v !== k);
  const down = range(0, k).map((i) => a / 2 ** i), trap = `เหลือครึ่งหนึ่งซ้ำ ๆ คือหาร 2 ทีละครั้ง ไม่ใช่หารด้วย 2 × จำนวน${t.round}`, check = range(1, k).reduce((x) => x * 2, v) === a, walked = `หาร 2 ทีละ${t.round}: ${down.map(n).join(', ')}`;
  if (level === 3 && r.chance(0.6)) return {
    pattern: 'math.exponent-growth', value: k, show: inUnit(t.round), text: t.shown(k), stem: t.back(a, v),
    slips: whole([k + 1, () => `นับ ${n(a)} ตอนเริ่มเป็น${t.round}ที่ 1 ไปด้วย แต่ตอนเริ่มยังไม่ได้หาร 2 เลย`], [k - 1, () => `${t.when(k - 1)}ยังเป็น ${n(2 * v)} ${t.unit} ต้องหาร 2 อีกครั้ง`], [a / v, () => `${n(a)} ÷ ${n(v)} = ${n(a / v)} คือจำนวนเท่า ต้องดูต่อว่า 2 คูณกันกี่ตัวจึงได้ ${n(a / v)}`], [a / v / 2, () => `เอา ${n(a / v)} หาร 2 ต้องดูว่า 2 คูณกันกี่ตัวจึงได้ ${n(a / v)}`], [k + 2, () => `${t.when(k + 2)}จะเหลือแค่ ${n(v / 4)} ${t.unit}`], [k - 2, () => `${t.when(k - 2)}ยังเป็น ${n(4 * v)} ${t.unit}`], [2 * k, () => `คิดว่าแต่ละ${t.round}หาร 2 แล้วคูณจำนวน${t.round}ด้วย 2 แต่${t.round}หนึ่งหาร 2 แค่ครั้งเดียว`]).map((x) => ({ ...x, text: t.shown(x.value) })),
    steps: [walked, `หาร 2 ไป ${n(k)} ครั้งจึงได้ ${n(v)} คำตอบคือ ${t.shown(k)}`], trap, check,
  };
  return {
    pattern: 'math.exponent-growth', value: v, show: inUnit(t.unit), stem: t.stem(a, k),
    slips: whole([a / (2 * k), () => `เอา ${n(a)} หาร 2 × ${n(k)} แต่ต้องหาร 2 ซ้ำ ${n(k)} ครั้ง คือหาร ${power(2, k)}`], [a / k, () => `เอา ${n(a)} หาร ${n(k)} แต่แต่ละ${t.round}เหลือครึ่งหนึ่ง`], [2 * v, () => `หาร 2 แค่ ${n(k - 1)} ครั้ง เพราะนับ ${n(a)} ตอนเริ่มเป็น${t.round}ที่ 1`], [v / 2, () => `หาร 2 เกินเป็น ${n(k + 1)} ครั้ง`], [4 * v, () => `หาร 2 แค่ ${n(k - 2)} ครั้ง`], [v / 4, () => `หาร 2 เกินเป็น ${n(k + 2)} ครั้ง`], [a / 2, () => `หาร 2 แค่ครั้งเดียว`]),
    steps: [walked, `หรือ ${n(a)} ÷ ${power(2, k)} = ${n(a)} ÷ ${n(2 ** k)} = ${n(v)} ${t.unit}`], trap, check,
  };
};

const exponent = numberTemplate('math.exponent', [2, 3, 4], (level) => (level === 2 ? (['times', 'over', 'tower', 'worth', 'worth', 'zero', 'root', 'root', 'grow', 'shrink'] as const)
  : level === 3 ? (['mix', 'mix', 'base', 'base', 'solve', 'solve', 'solve', 'sum', 'root', 'ungrow', 'ungrow', 'shrink'] as const) : (['base', 'below', 'double', 'both', 'then', 'then'] as const)), (r, level, kind): Problem => {
  /** A choice printed as a power. Sizes are compared by their logarithm, so 2⁵ and 2⁸ are believable neighbours. */
  const as = (base: number, e: number, why: string): Slip[] => (e >= 2 ? [{ value: e * Math.log(base), text: power(base, e), why }] : []);
  const powerOf = (b: number, e: number, rest: Pick<Problem, 'pattern' | 'stem' | 'slips' | 'steps' | 'trap' | 'check'>): Problem => { need(e >= 2 && e <= 14); return { value: e * Math.log(b), text: power(b, e), show: n, ...rest }; };
  const which = (what: string): string => r.pick([`${what} เท่ากับข้อใด`, `${what} เขียนให้สั้นลงได้ตามข้อใด`, `ข้อใดมีค่าเท่ากับ ${what}`]);
  const b = r.pick(kind === 'mix' ? [2, 3, 5, 7, 10] : kind === 'base' ? [2, 2, 2, 3, 3, 5, 6, 7, 10] : kind === 'then' ? [2, 3, 4, 5, 6, 10] : kind === 'both' ? BASES : [2, 2, 3, 3, 4, 5, 6, 7, 10]);
  if (kind === 'times' || kind === 'over' || kind === 'tower') {
    const base = r.pick([2, 3, 5, 7, 10]), over = kind === 'over', [p, q] = [r.int(over ? 5 : 2, over ? 12 : kind === 'tower' ? 5 : 9), r.int(2, kind === 'tower' ? 4 : 7)];
    if (kind === 'tower') return powerOf(base, p * q, {
      pattern: 'math.exponent-combine', stem: which(`(${power(base, p)})${raised(q)}`),
      slips: [...as(base, p + q, `เอา ${n(p)} บวก ${n(q)} แต่ยกกำลังซ้อนต้องคูณ`), ...as(base, p ** q <= 30 ? p ** q : 0, `คิด ${n(p)} ยกกำลัง ${n(q)} แต่ที่จริงคือ ${n(p)} คูณ ${n(q)}`), ...as(base * q, p, `เอา ${n(q)} ไปคูณตัวฐาน ${n(base)} ตัวฐานต้องคงเดิม`), ...as(base, p, `นี่คือ ${power(base, p)} ตัวเดียว ยังไม่ได้ยกกำลัง ${n(q)}`), ...as(base, p * (q + 1), `นับเกินไปหนึ่งชุด ที่จริงมี ${power(base, p)} อยู่ ${n(q)} ชุด`), ...as(base, p * (q - 1), `นับขาดไปหนึ่งชุด ที่จริงมี ${power(base, p)} อยู่ ${n(q)} ชุด`)],
      steps: [`(${power(base, p)})${raised(q)} คือเอา ${power(base, p)} มาคูณกัน ${n(q)} ตัว`, `มี ${n(base)} คูณกัน ${n(p)} × ${n(q)} = ${n(p * q)} ตัว จึงเป็น ${power(base, p * q)}`], trap: 'ยกกำลังซ้อนกัน เอาเลขชี้กำลังมาคูณกัน ไม่ใช่บวก',
      check: base ** (p * q) > Number.MAX_SAFE_INTEGER || (base ** p) ** q === base ** (p * q),
    });
    const e = over ? p - q : p + q; need(over || p !== q || p > 2);
    return powerOf(base, e, {
      pattern: 'math.exponent-combine', stem: which(`${power(base, p)} ${over ? '÷' : '×'} ${power(base, q)}`),
      slips: over ? [
        ...as(base, p % q === 0 ? p / q : 0, `เอา ${n(p)} หาร ${n(q)} แต่เลขชี้กำลังต้องลบกัน`), ...as(base, p + q, `เอา ${n(p)} บวก ${n(q)} แบบนั้นใช้ตอนคูณ`), ...as(base, p * q, `เอา ${n(p)} คูณ ${n(q)} แต่หารต้องลบเลขชี้กำลัง`), ...as(base, e + 1, `นับจาก ${n(q)} ถึง ${n(p)} ได้ ${n(e + 1)} ตัวเลข แต่ต้องลบกัน ${n(p)} − ${n(q)} = ${n(e)}`), ...as(base, q, `นี่คือตัวหาร ยังไม่ได้เอาไปหาร ${power(base, p)}`), ...as(base, p, `นี่คือตัวตั้ง ยังไม่ได้หารด้วย ${power(base, q)}`),
      ] : [
        ...as(base, p * q, `เอา ${n(p)} คูณ ${n(q)} แต่คูณกันต้องบวกเลขชี้กำลัง`), ...as(base * base, e, `เอาตัวฐานมาคูณกันเป็น ${n(base * base)} ด้วย ตัวฐานต้องคงเดิม`), ...as(base * base, p * q <= 30 ? p * q : 0, `เอา ${n(base)} คูณ ${n(base)} และ ${n(p)} คูณ ${n(q)} ที่ถูกคือตัวฐานคงเดิม เลขชี้กำลังบวกกัน`), ...as(base, Math.abs(p - q), `เอา ${n(Math.max(p, q))} ลบ ${n(Math.min(p, q))} แบบนั้นใช้ตอนหาร`), ...as(base, p, `นี่คือ ${power(base, p)} ตัวเดียว ยังไม่ได้คูณ ${power(base, q)}`), ...as(base, q, `นี่คือ ${power(base, q)} ตัวเดียว ยังไม่ได้คูณ ${power(base, p)}`),
      ],
      steps: [`${power(base, p)} คือ ${n(base)} คูณกัน ${n(p)} ตัว ${power(base, q)} คือ ${n(base)} คูณกัน ${n(q)} ตัว`, over ? `หารแล้วตัดกันไป ${n(q)} ตัว เหลือ ${n(p)} − ${n(q)} = ${n(e)} ตัว จึงเป็น ${power(base, e)}` : `คูณต่อกันได้ ${n(p)} + ${n(q)} = ${n(e)} ตัว จึงเป็น ${power(base, e)}`],
      trap: over ? 'ฐานเดียวกันหารกัน เอาเลขชี้กำลังลบกัน' : 'ฐานเดียวกันคูณกัน เอาเลขชี้กำลังบวกกัน ตัวฐานคงเดิม', check: Array.from({ length: over ? q : p }, () => base).reduce((v, x) => (over ? v / x : v * x), over ? base ** p : base ** q) === base ** e || base ** Math.max(p, e) > Number.MAX_SAFE_INTEGER,
    });
  }
  if (kind === 'mix') {
    const [p, q, s] = [r.int(2, 6), r.int(2, 4), r.int(2, 8)], form = r.pick(['tower-times', 'tower-over', 'three', 'under'] as const);
    need(form === 'three' ? q !== p && q !== s : form !== 'under' || (s !== p && s !== q));
    const e = form === 'tower-times' ? p * q + s : form === 'tower-over' ? p * q - s : form === 'three' ? p + s - q : p + q - s;
    const what = form === 'tower-times' ? `(${power(b, p)})${raised(q)} × ${power(b, s)}` : form === 'tower-over' ? `(${power(b, p)})${raised(q)} ÷ ${power(b, s)}` : form === 'three' ? `${power(b, p)} × ${power(b, s)} ÷ ${power(b, q)}` : `(${power(b, p)} × ${power(b, q)}) ÷ ${power(b, s)}`;
    const tower = form.startsWith('tower'), sign = form === 'tower-times' ? '+' : '−', first = tower ? p * q : form === 'three' ? p + s : p + q, last = form === 'three' ? q : s;
    return powerOf(b, e, {
      pattern: 'math.exponent-combine', stem: which(what),
      slips: tower ? [
        ...as(b, sign === '+' ? p + q + s : p + q - s, `คิด (${power(b, p)})${raised(q)} เป็น ${power(b, p + q)} แต่ยกกำลังซ้อนต้องคูณ เป็น ${power(b, p * q)}`), ...as(b, sign === '+' ? (p * q * s <= 40 ? p * q * s : 0) : (p * q) % s === 0 ? (p * q) / s : 0, sign === '+' ? `เอา ${n(p * q)} คูณ ${n(s)} ตอนคูณต้องบวกเลขชี้กำลัง` : `เอา ${n(p * q)} หาร ${n(s)} ตอนหารต้องลบเลขชี้กำลัง`),
        ...as(b, sign === '+' ? Math.abs(p * q - s) : p * q + s, sign === '+' ? `เอา ${n(p * q)} กับ ${n(s)} มาลบกัน ตอนคูณต้องบวก` : `เอา ${n(p * q)} บวก ${n(s)} ตอนหารต้องลบ`), ...as(b, p * q, `หยุดที่ ${power(b, p * q)} ยังไม่ได้${sign === '+' ? 'คูณ' : 'หาร'}ด้วย ${power(b, s)}`), ...as(b * b, e, `ตัวฐานต้องคงเดิมเป็น ${n(b)} ไม่ต้องคูณกัน`),
      ] : [
        ...as(b, p + q + s, `เอา ${n(p)} + ${n(q)} + ${n(s)} แต่ตัวที่หารคือ ${power(b, last)} ต้องลบ`), ...as(b, first, `หยุดที่ ${power(b, first)} ยังไม่ได้หารด้วย ${power(b, last)}`), ...as(b, form === 'three' ? p * s - q : p * q - s, `ตอนคูณเอา ${n(p)} × ${n(form === 'three' ? s : q)} ต้องเป็น ${n(p)} + ${n(form === 'three' ? s : q)}`), ...as(b * b, e, `เอาตัวฐานมาคูณกันเป็น ${n(b * b)} ตัวฐานต้องคงเดิม`), ...as(b, form === 'three' ? p - s + q : p - q + s, form === 'three' ? `สลับกัน เอา ${n(s)} ไปลบแล้วเอา ${n(q)} มาบวก แต่ตัวที่หารคือ ${power(b, q)}` : `สลับกัน เอา ${n(q)} ไปลบแล้วเอา ${n(s)} มาบวก แต่ตัวที่หารคือ ${power(b, s)}`), ...as(b, p, `นี่คือ ${power(b, p)} ตัวแรกตัวเดียว ยังไม่ได้คิดตัวที่เหลือ`), ...as(b, e + 1, `${n(first)} − ${n(last)} นับจาก ${n(last)} ถึง ${n(first)} ได้ ${n(e + 1)} ตัวเลข แต่ต้องลบกันได้ ${n(e)}`),
      ],
      steps: tower ? [`ยกกำลังซ้อนเอามาคูณ: (${power(b, p)})${raised(q)} = ${power(b, p * q)}`, `${sign === '+' ? 'คูณกันเอาเลขชี้กำลังบวก' : 'หารกันเอาเลขชี้กำลังลบ'}: ${n(p * q)} ${sign} ${n(s)} = ${n(e)} จึงเป็น ${power(b, e)}`]
        : [`คูณกันเอาเลขชี้กำลังบวก: ${n(p)} + ${n(form === 'three' ? s : q)} = ${n(first)}`, `หารกันเอาเลขชี้กำลังลบ: ${n(first)} − ${n(last)} = ${n(e)} จึงเป็น ${power(b, e)}`],
      trap: 'คูณให้บวก หารให้ลบ ยกกำลังซ้อนให้คูณเลขชี้กำลัง', check: e > 0 && (tower ? (sign === '+' ? (b ** p) ** q * b ** s : (b ** p) ** q / b ** s) : (b ** first) / b ** last) === b ** e,
    });
  }
  if (kind === 'base') {
    const set = NAMED.filter((x) => x[1] === b), [x, y, z] = [r.pick(set), r.pick(set), r.pick(set)], third = level === 4, p = r.int(third ? 2 : 1, 3), over = r.chance(third ? 0.6 : 0.4);
    const ex = x[2] * p, e = over ? ex - y[2] + (third ? z[2] : 0) : ex + y[2] + (third ? -z[2] : 0);
    need(x[0] !== y[0] && x[2] * p <= 12 && (p === 1 || x[0] <= 100) && (!third || (z[0] !== x[0] && z[0] !== y[0])) && e > 1);
    const slid = y[2] + (over ? -2 : 2), left = p === 1 ? n(x[0]) : power(x[0], p), what = `${left} ${over ? '÷' : '×'} ${n(y[0])}${third ? ` ${over ? '×' : '÷'} ${n(z[0])}` : ''}`;
    const line = `${power(b, ex)} ${over ? '÷' : '×'} ${power(b, y[2])}${third ? ` ${over ? '×' : '÷'} ${power(b, z[2])}` : ''}`;
    return powerOf(b, e, {
      pattern: 'math.exponent-base', stem: r.pick([`${what} เขียนเป็นเลขยกกำลังที่มีฐานเป็น ${n(b)} ได้ตามข้อใด`, `${what} เท่ากับ ${n(b)} ยกกำลังเท่าใด ตอบในรูปเลขยกกำลัง`, `ข้อใดมีค่าเท่ากับ ${what}`]),
      slips: [
        ...as(b, over ? ex + y[2] + (third ? z[2] : 0) : third ? ex + y[2] + z[2] : ex * y[2], over ? `เอาเลขชี้กำลังของตัวที่หาร คือ ${n(y[2])} ไปบวก ต้องลบ` : third ? `ตัวที่หารคือ ${n(z[0])} แต่เอาเลขชี้กำลังไปบวก ต้องลบ` : `เอาเลขชี้กำลัง ${n(ex)} คูณ ${n(y[2])} ต้องบวกกัน`),
        ...(third ? as(b, over ? ex - y[2] : ex + y[2], `คิดแค่สองตัวแรก ยังไม่ได้${over ? 'คูณ' : 'หาร'}ด้วย ${n(z[0])}`) : []), ...(p > 1 ? as(b, e - x[2] * p + x[2], `คิด ${left} เป็น ${power(b, x[2])} ลืมว่ายกกำลัง ${n(p)} อยู่`) : []), ...(p > 1 ? as(b, e - ex + x[2] + p, `คิด ${left} เป็น ${power(b, x[2] + p)} แต่ยกกำลังซ้อนต้องคูณ เป็น ${power(b, ex)}`) : []),
        ...[1, -1].flatMap((d) => { const off = y[2] + (over ? -d : d); return off < 1 ? [] : as(b, e + d, `คิด ${n(y[0])} เป็น ${power(b, off)} แต่ ${power(b, off)} = ${n(b ** off)} ส่วน ${n(y[0])} = ${power(b, y[2])}`); }), ...(slid >= 1 ? as(b, e + 2, `คิด ${n(y[0])} เป็น ${power(b, slid)} แต่ ${power(b, slid)} = ${n(b ** slid)} ส่วน ${n(y[0])} = ${power(b, y[2])}`) : []),
        ...as(b, over ? 0 : Math.abs(ex - y[2]), `เอาเลขชี้กำลังไปลบ แต่ ${left} กับ ${n(y[0])} คูณกันอยู่ ต้องบวก`), ...as(b, ex, `หยุดที่ ${left} = ${power(b, ex)} ยังไม่ได้${over ? 'หาร' : 'คูณ'}ด้วย ${n(y[0])}`),
      ],
      steps: [`${p === 1 ? `${n(x[0])} = ${power(b, x[2])}` : `${left} = (${power(b, x[2])})${raised(p)} = ${power(b, ex)}`} และ ${n(y[0])} = ${power(b, y[2])}${third ? ` และ ${n(z[0])} = ${power(b, z[2])}` : ''}`, `ได้ ${line}`, `คูณให้บวก หารให้ลบ: ${n(ex)} ${over ? '−' : '+'} ${n(y[2])}${third ? ` ${over ? '+' : '−'} ${n(z[2])}` : ''} = ${n(e)} จึงเป็น ${power(b, e)}`],
      trap: `เปลี่ยนทุกตัวให้เป็นฐาน ${n(b)} ก่อน แล้วจึงรวมเลขชี้กำลัง`, check: (over ? (x[0] ** p / y[0]) * (third ? z[0] : 1) : (x[0] ** p * y[0]) / (third ? z[0] : 1)) === b ** e,
    });
  }
  if (kind === 'worth' || kind === 'zero') {
    const base = r.pick(kind === 'zero' ? [4, 6, 7, 8, 9, 12, 15, 20] : [2, 3, 4, 5, 6, 7, 8, 9, 10]), c = r.pick(kind === 'zero' ? [2, 3, 4, 5, 6, 7, 8, 9] : [2, 3, 4, 5]), [p, q] = kind === 'zero' ? [0, r.int(2, 4)] : [r.int(5, 9), r.int(2, 7)], plus = r.chance(0.6);
    if (kind === 'worth' && r.chance(0.5)) {
      // A number in front, which the exponent does not touch.
      const k = r.int(2, 9), e = r.int(2, 4), big = base ** e, value = k * big; need(value <= 2000 && big <= 1000 && k !== base && k !== e && base !== e);
      return {
        pattern: 'math.exponent-value', value, show: n, stem: r.chance(0.5) ? `${n(k)} × ${power(base, e)} มีค่าเท่าใด` : `${power(base, e)} × ${n(k)} มีค่าเท่าใด`,
        slips: whole(
          [k * base * e, () => `คิด ${power(base, e)} เป็น ${n(base)} × ${n(e)} ที่จริงคือ ${spell(base, e)} = ${n(big)}`], [(k * base) ** e, () => `เอา ${n(k)} คูณ ${n(base)} ก่อนแล้วค่อยยกกำลัง แต่เลขชี้กำลัง ${n(e)} เป็นของ ${n(base)} ตัวเดียว`],
          [k + big, () => `เอา ${n(k)} ไปบวก โจทย์ให้คูณ`], [big, () => `นี่คือ ${power(base, e)} ยังไม่ได้คูณ ${n(k)}`], [k * base ** (e + 1), () => `คูณ ${n(base)} เกินไป 1 ตัว`], [k * base ** (e - 1), () => `คูณ ${n(base)} ขาดไป 1 ตัว`], ...tableSlips(big, k).map((x): [number, () => string] => [x.value, () => x.why]),
        ),
        steps: [`ยกกำลังก่อน: ${power(base, e)} = ${spell(base, e)} = ${n(big)}`, `แล้วคูณ: ${n(k)} × ${n(big)} = ${n(value)}`], trap: `เลขชี้กำลังเป็นของ ${n(base)} ตัวเดียว ไม่ใช่ของ ${n(k)} ด้วย`, check: range(1, e).reduce((v) => v * base, k) === value,
      };
    }
    if (kind === 'zero') {
      const big = c ** q, value = plus ? big + 1 : big - 1; need(base !== c && big <= 1000);
      const first = r.chance(0.5) && plus;
      return {
        pattern: 'math.exponent-value', value, show: n, stem: `${first ? `${power(base, 0)} + ${power(c, q)}` : `${power(c, q)} ${plus ? '+' : '−'} ${power(base, 0)}`} มีค่าเท่าใด`,
        slips: whole(
          [big, () => `คิดว่า ${power(base, 0)} เป็น 0 ที่จริงเท่ากับ 1`], [plus ? big + base : big - base, () => `คิดว่า ${power(base, 0)} เป็น ${n(base)} ที่จริงเท่ากับ 1`],
          [c === q ? NaN : plus ? c * q + 1 : c * q - 1, () => `คิด ${power(c, q)} เป็น ${n(c)} × ${n(q)} = ${n(c * q)} ที่จริงคือ ${spell(c, q)} = ${n(big)}`], [plus ? big - 1 : big + 1, () => plus ? 'เอา 1 ไปลบ โจทย์ให้บวก' : 'เอา 1 ไปบวก โจทย์ให้ลบ'],
          [c ** (q + 1) + (plus ? 1 : -1), () => `คิด ${power(c, q)} ได้ ${n(c ** (q + 1))} เพราะคูณเกินไป 1 ตัว`], [c ** (q - 1) + (plus ? 1 : -1), () => `คิด ${power(c, q)} ได้ ${n(c ** (q - 1))} เพราะคูณขาดไป 1 ตัว`],
        ),
        steps: [`เลขที่ไม่ใช่ 0 ยกกำลัง 0 เท่ากับ 1 จึงได้ ${power(base, 0)} = 1`, `${power(c, q)} = ${spell(c, q)} = ${n(big)}`, `${n(big)} ${plus ? '+' : '−'} 1 = ${n(value)}`], trap: 'ยกกำลัง 0 ได้ 1 ไม่ใช่ 0', check: base ** 0 === 1 && close(value, c ** q + (plus ? 1 : -1) * base ** 0),
      };
    }
    const e = p - q, value = base ** e; need(e >= 2 && value <= 1000 && base !== e);
    return {
      pattern: 'math.exponent-value', value, show: n, stem: r.pick([`${power(base, p)} ÷ ${power(base, q)} มีค่าเท่าใด`, `ผลลัพธ์ของ ${power(base, p)} ÷ ${power(base, q)} คือเท่าใด`, `เอา ${power(base, p)} ตั้ง หารด้วย ${power(base, q)} ได้เท่าใด`]),
      slips: whole(
        [base * e, () => `ได้ ${power(base, e)} ถูกแล้ว แต่คิดเป็น ${n(base)} × ${n(e)} ที่จริงคือ ${spell(base, e)}`], [base ** (e + 1), () => `นี่คือ ${power(base, e + 1)} แต่ ${n(p)} − ${n(q)} = ${n(e)}`], [base ** (e - 1), () => `นี่คือ ${power(base, e - 1)} แต่ ${n(p)} − ${n(q)} = ${n(e)}`],
        [p % q === 0 ? base ** (p / q) : NaN, () => `เอา ${n(p)} หาร ${n(q)} แต่เลขชี้กำลังต้องลบกัน`], [e, () => `นี่คือเลขชี้กำลัง ยังไม่ได้คิดค่า ${power(base, e)}`], [e ** base, () => `สลับที่กัน คิดเป็น ${n(e)} ยกกำลัง ${n(base)}`], ...tableSlips(base ** (e - 1), base).map((x): [number, () => string] => [x.value, () => x.why]),
      ),
      steps: [`หารกันเอาเลขชี้กำลังลบ: ${n(p)} − ${n(q)} = ${n(e)} ได้ ${power(base, e)}`, `${power(base, e)} = ${spell(base, e)} = ${n(value)}`], trap: `${power(base, e)} คือ ${n(base)} คูณกัน ${n(e)} ตัว ไม่ใช่ ${n(base)} × ${n(e)}`, check: base ** p / base ** q === value,
    };
  }
  if (kind === 'sum') {
    const [p, q] = [r.int(2, 6), r.int(1, 4)].sort((x, y) => y - x) as [number, number], c = r.pick([2, 3, 4, 5, 6, 7, 10]), minus = r.chance(0.4), A = b ** p, B = c ** q, form = r.pick(['plain', 'scaled', 'scaled', 'product', 'bracket', 'three', 'nought', 'mixed', 'twice'] as const);
    if (form === 'three' || form === 'nought' || form === 'mixed' || form === 'twice') return longer(r, form);
    if (form === 'bracket') {
      const [x, y] = [r.int(2, 12), r.int(2, 9)], e = r.pick([2, 2, 3]), inside = minus ? x - y : x + y, value = inside ** e, sign = minus ? '−' : '+', each = minus ? x ** e - y ** e : x ** e + y ** e; need(inside >= 2 && value <= 1000 && x !== y && inside !== e);
      return {
        pattern: 'math.exponent-value', value, show: n, stem: `(${n(x)} ${sign} ${n(y)})${raised(e)} มีค่าเท่าใด`,
        slips: whole([each, () => `ยกกำลังทีละตัวเป็น ${power(x, e)} ${sign} ${power(y, e)} ต้องคิดในวงเล็บให้เสร็จก่อน`], [inside * e, () => `คิด ${power(inside, e)} เป็น ${n(inside)} × ${n(e)} ที่จริงคือ ${spell(inside, e)}`], [inside, () => `${n(x)} ${sign} ${n(y)} = ${n(inside)} แค่ในวงเล็บ ยังไม่ได้ยกกำลัง ${n(e)}`], [inside ** (e + 1), () => `คูณ ${n(inside)} เกินไป 1 ตัว ต้องคูณกัน ${n(e)} ตัว`], [minus ? x - y ** e : x + y ** e, () => `ยกกำลังแค่ ${n(y)} แต่เลขชี้กำลังเป็นของทั้งวงเล็บ`], [minus ? x ** e - y : x ** e + y, () => `ยกกำลังแค่ ${n(x)} แต่เลขชี้กำลังเป็นของทั้งวงเล็บ`], ...tableSlips(inside ** (e - 1), inside).map((z): [number, () => string] => [z.value, () => z.why])),
        steps: [`ในวงเล็บก่อน: ${n(x)} ${sign} ${n(y)} = ${n(inside)}`, `${power(inside, e)} = ${spell(inside, e)} = ${n(value)}`], trap: 'มีวงเล็บ ต้องคิดในวงเล็บให้เสร็จก่อน แล้วจึงยกกำลัง', check: range(1, e).reduce((v) => v * (minus ? x - y : x + y), 1) === value,
      };
    }
    if (form === 'product') {
      const value = A * B; need(b !== c && q >= 2 && A <= 130 && B <= 130 && value <= 4000 && p <= 5);
      return {
        pattern: 'math.exponent-value', value, show: n, stem: `${power(b, p)} × ${power(c, q)} มีค่าเท่าใด`,
        slips: whole([b * p * c * q, () => `คิดเป็น ${n(b)} × ${n(p)} กับ ${n(c)} × ${n(q)} แต่ยกกำลังคือคูณตัวเองซ้ำ`], [A + B, () => `คิดได้ ${n(A)} กับ ${n(B)} แล้วเอามาบวกกัน โจทย์ให้คูณ`], [A * c * q, () => `คิด ${power(c, q)} เป็น ${n(c)} × ${n(q)} = ${n(c * q)} ที่จริงคือ ${n(B)}`], [b * p * B, () => `คิด ${power(b, p)} เป็น ${n(b)} × ${n(p)} = ${n(b * p)} ที่จริงคือ ${n(A)}`], [(value / b), () => `คูณ ${n(b)} ขาดไป 1 ตัว ได้ ${n(A / b)} แทนที่จะเป็น ${n(A)}`], [value * b, () => `คูณ ${n(b)} เกินไป 1 ตัว ได้ ${n(A * b)} แทนที่จะเป็น ${n(A)}`], [value * c, () => `คูณ ${n(c)} เกินไป 1 ตัว ได้ ${n(B * c)} แทนที่จะเป็น ${n(B)}`]),
        steps: [`${power(b, p)} = ${spell(b, p)} = ${n(A)}`, `${power(c, q)} = ${spell(c, q)} = ${n(B)}`, `${n(A)} × ${n(B)} = ${n(value)}`], trap: 'ฐานไม่เท่ากัน เอาเลขชี้กำลังมารวมกันไม่ได้ ต้องคิดค่าแต่ละตัว', check: close(value / c ** q, b ** p),
      };
    }
    if (form === 'scaled') {
      const k = r.int(2, 9), first = k * A, value = minus ? first - B : first + B, sign = minus ? '−' : '+'; need(q >= 2 && A <= 250 && B <= 250 && value > 4 && value <= 2000 && k !== b);
      return {
        pattern: 'math.exponent-value', value, show: n, stem: `${n(k)} × ${power(b, p)} ${sign} ${power(c, q)} มีค่าเท่าใด`,
        slips: whole([(k * b) ** p + (minus ? -B : B), () => `เอา ${n(k)} คูณ ${n(b)} ก่อนแล้วค่อยยกกำลัง ต้องยกกำลังก่อน`], [k * b * p + (minus ? -B : B), () => `คิด ${power(b, p)} เป็น ${n(b)} × ${n(p)} = ${n(b * p)} ที่จริงคือ ${n(A)}`], [k * (minus ? A - B : A + B), () => `เอา ${n(A)} ${sign} ${n(B)} ก่อนแล้วค่อยคูณ ${n(k)} ต้องคูณก่อน`], [first + (minus ? -1 : 1) * c * q, () => `คิด ${power(c, q)} เป็น ${n(c)} × ${n(q)} = ${n(c * q)} ที่จริงคือ ${n(B)}`], [minus ? A - B : A + B, () => `ลืมคูณ ${n(k)}`], [minus ? first + B : first - B, () => (minus ? 'เอามาบวกกัน โจทย์ให้ลบ' : 'เอามาลบกัน โจทย์ให้บวก')], ...(minus ? subSlips(first, B) : addSlips(first, B)).map((z): [number, () => string] => [z.value, () => z.why])),
        steps: [`ยกกำลังก่อน: ${power(b, p)} = ${n(A)} และ ${power(c, q)} = ${n(B)}`, `แล้วคูณ: ${n(k)} × ${n(A)} = ${n(first)}`, `${n(first)} ${sign} ${n(B)} = ${n(value)}`], trap: 'ทำตามลำดับ ยกกำลังก่อน แล้วคูณ แล้วจึงบวกหรือลบ', check: close((value - (minus ? -B : B)) / k, b ** p),
      };
    }
    const value = minus ? A - B : A + B; need(q >= 2 && value > 4 && A <= 730 && B <= 350 && (b !== c || p !== q));
    const same = b === c;
    return {
      pattern: 'math.exponent-value', value, show: n, stem: `${power(b, p)} ${minus ? '−' : '+'} ${power(c, q)} มีค่าเท่าใด`,
      slips: whole(
        [same ? (minus ? b ** (p - q) : b ** (p + q)) : NaN, () => `เอาเลขชี้กำลัง${minus ? 'ลบ' : 'บวก'}กันเป็น ${power(b, minus ? p - q : p + q)} แบบนั้นใช้ตอน${minus ? 'หาร' : 'คูณ'} ไม่ใช่ตอน${minus ? 'ลบ' : 'บวก'}`], [minus ? b * p - c * q : b * p + c * q, () => `คิด ${power(b, p)} เป็น ${n(b)} × ${n(p)}${c * q === B ? ` ที่จริงคือ ${n(A)}` : ` และ ${power(c, q)} เป็น ${n(c)} × ${n(q)}`}`],
        [minus ? b ** p - c * q : b ** p + c * q, () => `คิด ${power(c, q)} เป็น ${n(c)} × ${n(q)} = ${n(c * q)} ที่จริงคือ ${n(B)}`], [minus ? b ** (p - 1) - B : b ** (p - 1) + B, () => `คิด ${power(b, p)} ได้ ${n(b ** (p - 1))} เพราะคูณขาดไป 1 ตัว`], [minus ? A + B : A - B, () => (minus ? 'เอามาบวกกัน โจทย์ให้ลบ' : 'เอามาลบกัน โจทย์ให้บวก')], [minus ? b ** (p + 1) - B : b ** (p + 1) + B, () => `คิด ${power(b, p)} ได้ ${n(b ** (p + 1))} เพราะคูณเกินไป 1 ตัว`], ...(minus ? subSlips(A, B) : addSlips(A, B)).map((z): [number, () => string] => [z.value, () => z.why]),
      ),
      steps: [`${power(b, p)} = ${spell(b, p)} = ${n(A)}`, `${power(c, q)} = ${spell(c, q)} = ${n(B)}`, `${n(A)} ${minus ? '−' : '+'} ${n(B)} = ${n(value)}`], trap: 'ตอนบวกหรือลบ ต้องคิดค่าแต่ละตัวให้เสร็จก่อน เอาเลขชี้กำลังมารวมกันไม่ได้', check: close(value - A, minus ? -(c ** q) : c ** q),
    };
  }
  if (kind === 'root') return root(r, level);
  if (kind === 'shrink') return shrink(r, level);
  if (kind === 'grow' || kind === 'ungrow') {
    const t = r.pick([
      { who: 'เชื้อในจานทดลองเพิ่ม', now: 'ตอนนี้มี', ask: (k: number) => `อีก ${n(k)} ชั่วโมงจะมีกี่เซลล์`, goal: (v: number) => `อีกกี่ชั่วโมงจึงจะมี ${n(v)} เซลล์`, unit: 'เซลล์', time: 'ชั่วโมง', start: [3, 30, 1], by: [2, 2, 3, 4], most: 9000 },
      { who: 'ยอดคนดูสะสมของคลิปหนึ่งเพิ่ม', now: 'วันนี้มี', ask: (k: number) => `อีก ${n(k)} วันจะมียอดสะสมกี่คน`, goal: (v: number) => `อีกกี่วันจึงจะมียอดสะสม ${n(v)} คน`, unit: 'คน', time: 'วัน', start: [2, 30, 10], by: [2, 2, 3, 4], most: 20000 },
      { who: 'ผักตบชวาในบึงเพิ่ม', now: 'ตอนนี้มี', ask: (k: number) => `อีก ${n(k)} สัปดาห์จะมีกี่ต้น`, goal: (v: number) => `อีกกี่สัปดาห์จึงจะมี ${n(v)} ต้น`, unit: 'ต้น', time: 'สัปดาห์', start: [3, 40, 1], by: [2], most: 2000 },
      { who: 'ร้านเปิดใหม่ขายของได้เพิ่ม', now: 'เดือนนี้ขายได้', ask: (k: number) => `นับจากเดือนนี้ไปอีก ${n(k)} เดือน เฉพาะเดือนนั้นเดือนเดียวจะขายได้กี่ชิ้น`, goal: (v: number) => `อีกกี่เดือนยอดขายเฉพาะเดือนนั้นจึงจะเป็น ${n(v)} ชิ้น`, unit: 'ชิ้น', time: 'เดือน', start: [1, 20, 5], by: [2, 2, 3], most: 2000 },
      { who: 'สมาชิกกลุ่มออนไลน์เพิ่ม', now: 'ตอนนี้มีทั้งหมด', ask: (k: number) => `อีก ${n(k)} เดือนจะมีสมาชิกทั้งหมดกี่คน`, goal: (v: number) => `อีกกี่เดือนจึงจะมีสมาชิกทั้งหมด ${n(v)} คน`, unit: 'คน', time: 'เดือน', start: [3, 60, 1], by: [2, 2, 3, 5], most: 8000 },
    ] as const), by = r.pick(t.by), k = r.int(2, by === 2 ? 6 : 4), a = r.int(t.start[0], t.start[1]) * t.start[2], end = a * by ** k;
    need(end <= t.most && a !== by && a !== k);
    const climb = range(0, k).map((i) => a * by ** i), open = `${t.who}เป็น ${n(by)} เท่าทุก${t.time} ${t.now} ${n(a)} ${t.unit}`;
    if (kind === 'ungrow') { need(k >= 3); return {
      pattern: 'math.exponent-growth', value: k, show: inUnit(t.time), stem: `${open} ${t.goal(end)}`,
      slips: whole([k + 1, () => `นับ ${n(a)} ตอนเริ่มเป็น${t.time}ที่ 1 ด้วย แต่ตอนนั้นยังไม่ได้คูณ ${n(by)} เลย`], [k - 1, () => `ผ่านไป ${n(k - 1)} ${t.time}ได้แค่ ${n(get(climb, k - 1))} ${t.unit}`], [end / a / by, () => `เอา ${n(end / a)} หาร ${n(by)} แต่ต้องถามว่า ${n(by)} ยกกำลังเท่าไรจึงได้ ${n(end / a)}`], [end / a, () => `นี่คือจำนวนเท่าของตอนนี้ ไม่ใช่จำนวน${t.time}`], [k + 2, () => `ผ่านไป ${n(k + 2)} ${t.time}จะได้ ${n(end * by * by)} ${t.unit} เกินไป`], [k - 2, () => `ผ่านไป ${n(k - 2)} ${t.time}ได้แค่ ${n(get(climb, k - 2))} ${t.unit}`], [2 * k, () => `${n(2 * k)} ${t.time}นานเกินไป แค่ ${n(k)} ${t.time}ก็ได้ ${n(end)} ${t.unit}แล้ว`]),
      steps: [`เป็น ${n(end)} ÷ ${n(a)} = ${n(end / a)} เท่าของตอนนี้`, `${n(end / a)} = ${spell(by, k)} = ${power(by, k)} จึงผ่านไป ${n(k)} ${t.time}`], trap: `เพิ่มเป็น ${n(by)} เท่าซ้ำ ๆ คือยกกำลัง ไม่ใช่คูณด้วยจำนวน${t.time}`, check: exponentOf(by, end / a) === k,
    }; }
    const paper = r.chance(0.08) && k >= 3 && by === 2;
    if (paper) return {
      pattern: 'math.exponent-growth', value: 2 ** k, show: inUnit('ช่อง'), stem: `พับครึ่งกระดาษแผ่นหนึ่งซ้ำกัน ${n(k)} ครั้ง แล้วคลี่ออก รอยพับแบ่งกระดาษเป็นกี่ช่อง`,
      slips: whole([2 * k, () => `เอา 2 คูณ ${n(k)} แต่ทุกครั้งที่พับ จำนวนช่องเพิ่มเป็น 2 เท่าของเดิม`], [2 ** (k - 1), () => `นี่คือพับแค่ ${n(k - 1)} ครั้ง`], [2 ** (k + 1), () => `นี่คือพับ ${n(k + 1)} ครั้ง เกินไป 1`], [k * k, () => `เอา ${n(k)} คูณ ${n(k)} ต้องเอา 2 มาคูณกัน ${n(k)} ตัว`], [k + 1, () => `คิดว่าพับหนึ่งครั้งเพิ่ม 1 ช่อง แต่พับทีหนึ่งทุกช่องถูกแบ่งสอง`], [2 ** (k + 2), () => `นี่คือพับ ${n(k + 2)} ครั้ง เกินไป 2`], [2 ** k + 2, () => `พับครบ ${n(k)} ครั้งแล้วบวก 2 เกินมา`], [2 ** (k - 2), () => `นี่คือพับแค่ ${n(k - 2)} ครั้ง`]),
      steps: [`พับ 1 ครั้งได้ 2 ช่อง พับอีกครั้งทุกช่องถูกแบ่งสอง`, `พับ ${n(k)} ครั้งได้ ${spell(2, k)} = ${power(2, k)} = ${n(2 ** k)} ช่อง`], trap: 'เพิ่มเป็น 2 เท่าซ้ำ ๆ คือยกกำลัง ไม่ใช่คูณด้วยจำนวนครั้ง', check: get(range(1, k).reduce<number[]>((v) => [...v, get(v, -1) * 2], [1]), -1) === 2 ** k,
    };
    return {
      pattern: 'math.exponent-growth', value: end, show: inUnit(t.unit), stem: `${open} ${t.ask(k)}`,
      slips: whole([a * by * k, () => `คูณ ${n(by)} แล้วคูณ ${n(k)} แต่ต้องคูณ ${n(by)} ซ้ำ ${n(k)} ครั้ง`], [a * by ** (k - 1), () => `คูณ ${n(by)} แค่ ${n(k - 1)} ครั้ง แต่ผ่านไป ${n(k)} ${t.time}`], [a * by ** (k + 1), () => `คูณ ${n(by)} เกินเป็น ${n(k + 1)} ครั้ง`], [by ** k, () => `${power(by, k)} = ${n(by ** k)} คือจำนวนเท่า ยังไม่ได้คูณ ${n(a)} ที่มีอยู่ตอนนี้`], [a + by ** k, () => `เอา ${n(a)} มาบวก ต้องคูณ เพราะเพิ่มเป็นเท่า`], [a * (by + 1) ** k, () => `คูณทีละ ${n(by + 1)} แต่ "เพิ่มเป็น ${n(by)} เท่า" คือคูณ ${n(by)}`], [end + a, () => `บวก ${n(a)} ที่มีอยู่เดิมเข้าไปอีก ทั้งที่ ${n(end)} รวมของเดิมแล้ว`], [a * by ** (k + 2), () => `คูณ ${n(by)} เกินเป็น ${n(k + 2)} ครั้ง`]),
      steps: [`ทุก${t.time}คูณด้วย ${n(by)} ผ่านไป ${n(k)} ${t.time}จึงคูณ ${power(by, k)} = ${n(by ** k)}`, `${n(a)} × ${n(by ** k)} = ${n(end)} ${t.unit}`], trap: `เพิ่มเป็น ${n(by)} เท่าซ้ำ ๆ คือยกกำลัง ไม่ใช่คูณด้วยจำนวน${t.time}`, check: get(climb, k) === end,
    };
  }
  // What is left is to find x, or to use what is known about a power of x.
  const say = (v: number): string => (v < 0 ? `−${n(-v)}` : n(v)), found = (top: string, total: number, e: number, x: number, rest: string[], slips: Slip[], trap: string, stem: string, check: boolean, joined = ''): Problem => ({
    pattern: 'math.exponent-solve', value: x, show: say, signed: true, stem, slips, trap, check, steps: [...(joined === '' ? [] : [joined]), e === 1 ? `${n(total)} = ${power(b, 1)}` : `${n(total)} = ${spell(b, e)} = ${power(b, e)}`, `ฐานเท่ากันแล้ว เลขชี้กำลังต้องเท่ากัน: ${top} = ${n(e)}`, ...rest],
  });
  const ask = r.pick(['แล้ว x มีค่าเท่าใด', 'ค่าของ x คือเท่าใด', 'จงหาค่าของ x']);
  /** The right side counted one or two factors out, which moves x by as much. `total` is the base raised to `e`. */
  const miscounts = (total: number, e: number, x: number, by: readonly number[] = [1, -1, 2, -2]): [number, () => string][] => by.map((d) => [e + d < 1 ? NaN : x + d, () => `นับว่า ${n(total)} คือ ${power(b, e + d)} แต่ ${power(b, e + d)} = ${n(b ** (e + d))} ส่วน ${n(total)} = ${power(b, e)}`]);
  if (kind === 'solve') {
    const e = r.int(2, topOf(b)), c = r.int(1, 6), form = r.pick(['plus', 'minus', 'times', 'over', 'front', 'front', 'more', 'less'] as const), total = b ** e;
    if (form === 'front' || form === 'more' || form === 'less') {
      const k = form === 'front' ? r.int(2, 9) : r.int(2, 30), narrow = form === 'front' ? k * total : form === 'more' ? total + k : total - k, undo = form === 'front' ? `${n(narrow)} ÷ ${n(k)}` : form === 'more' ? `${n(narrow)} − ${n(k)}` : `${n(narrow)} + ${n(k)}`, lhs = (v: string): string => (form === 'front' ? `${n(k)} × ${v}` : `${v} ${form === 'more' ? '+' : '−'} ${n(k)}`);
      need(narrow > k && narrow <= 3000 && k !== b && k !== e && (form === 'front' || k % b !== 0) && total !== k);
      return {
        pattern: 'math.exponent-solve', value: e, show: n, stem: `ถ้า ${lhs(power(b, 'x'))} = ${n(narrow)} ${ask}`,
        slips: whole([total, () => `นี่คือค่าของ ${power(b, 'x')} ยังไม่ใช่ x`], ...miscounts(total, e, e), [exponentOf(b, narrow) ?? NaN, () => `ยังไม่ได้เอา ${n(k)} ออก ดูแค่ว่า ${n(narrow)} เป็น ${n(b)} คูณกันกี่ตัว`], [total / b, () => `ได้ ${power(b, 'x')} = ${n(total)} แล้วเอา ${n(total)} หาร ${n(b)} ต้องถามว่า ${n(b)} ยกกำลังเท่าไรจึงได้ ${n(total)}`]),
        steps: [`เอา ${n(k)} ออกก่อน: ${power(b, 'x')} = ${undo} = ${n(total)}`, `${n(total)} = ${spell(b, e)} = ${power(b, e)} จึงได้ x = ${n(e)}`], trap: `ต้องทำให้เหลือ ${power(b, 'x')} อยู่ข้างเดียวก่อน แล้วจึงดูเลขชี้กำลัง`, check: exponentOf(b, form === 'front' ? narrow / k : form === 'more' ? narrow - k : narrow + k) === e,
      };
    }
    const x = form === 'minus' || form === 'over' ? e + c : e - c;
    if (form === 'over') return found(`x − ${n(c)}`, total, e, x, [`x = ${n(e)} + ${n(c)} = ${n(x)}`], [
      ...whole([e, () => `นี่คือเลขชี้กำลังของ ${n(total)} แต่ x ต้องถูกลบ ${n(c)} ก่อนจึงได้ ${n(e)}`], [e - c > 0 ? e - c : NaN, () => `เอา ${n(c)} ไปลบ ต้องบวก เพราะ x − ${n(c)} = ${n(e)}`], [c > 1 ? e * c : NaN, () => `เอา ${n(e)} คูณ ${n(c)} แต่หารกันคือลบเลขชี้กำลัง ต้องบวกกลับ`], [total / b, () => `เอา ${n(total)} หาร ${n(b)} ต้องถามว่า ${n(b)} คูณกันกี่ตัวจึงได้ ${n(total)}`], ...miscounts(total, e, x)),
    ], 'ฐานเดียวกันหารกัน เลขชี้กำลังลบกัน', `ถ้า ${power(b, 'x')} ÷ ${c === 1 ? n(b) : power(b, c)} = ${n(total)} ${ask}`, close(b ** x / b ** c, total), `รวมก่อน ${power(b, 'x')} ÷ ${c === 1 ? n(b) : power(b, c)} = ${power(b, `x-${String(c)}`)}`);
    need(x >= 1 && x !== e && (form !== 'times' || c > 1));
    if (form === 'times') return found(`x + ${n(c)}`, total, e, x, [`x = ${n(e)} − ${n(c)} = ${n(x)}`], [
      ...whole([e, () => `นี่คือเลขชี้กำลังของ ${n(total)} แต่ x ยังต้องบวก ${n(c)}`], [e + c, () => `เอา ${n(c)} ไปบวก ต้องลบ เพราะ x + ${n(c)} = ${n(e)}`], [e % c === 0 && c > 1 ? e / c : NaN, () => `เอา ${n(e)} หาร ${n(c)} แต่คูณกันคือบวกเลขชี้กำลัง ต้องลบ`], [total / b ** c, () => `นี่คือค่าของ ${power(b, 'x')} ยังไม่ใช่ x`], ...miscounts(total, e, x)),
    ], 'ฐานเดียวกันคูณกัน เลขชี้กำลังบวกกัน', `ถ้า ${power(b, 'x')} × ${power(b, c)} = ${n(total)} ${ask}`, b ** x * b ** c === total, `รวมก่อน ${power(b, 'x')} × ${power(b, c)} = ${power(b, `x+${String(c)}`)}`);
    const plus = form === 'plus', sign = plus ? '+' : '−';
    return found(`x ${sign} ${n(c)}`, total, e, x, [`x = ${n(e)} ${plus ? '−' : '+'} ${n(c)} = ${n(x)}`], [
      ...whole([e, () => `${n(total)} = ${power(b, e)} จริง แต่เลขชี้กำลังคือ x ${sign} ${n(c)} ไม่ใช่ x`], [plus ? e + c : e - c, () => (plus ? `เอา ${n(c)} ไปบวก ต้องลบ เพราะ x + ${n(c)} = ${n(e)}` : `เอา ${n(c)} ไปลบ ต้องบวก เพราะ x − ${n(c)} = ${n(e)}`)], [total / b, () => `เอา ${n(total)} หาร ${n(b)} แต่ต้องถามว่า ${n(b)} ยกกำลังเท่าไรจึงได้ ${n(total)}`], ...miscounts(total, e, x)),
    ], `ได้เลขชี้กำลังรวมแล้ว ต้องย้าย ${n(c)} ต่อจึงได้ x`, `ถ้า ${power(b, plus ? `x+${String(c)}` : `x-${String(c)}`)} = ${n(total)} ${ask}`, exponentOf(b, total) === (plus ? x + c : x - c));
  }
  if (kind === 'below') {
    const e = r.int(1, Math.min(6, topOf(b))), x = -r.int(1, 5), c = e - x, total = b ** e;
    return found(`x + ${n(c)}`, total, e, x, [`x = ${n(e)} − ${n(c)} = ${say(x)}`], whole(
      [c - e, () => `เอา ${n(c)} ลบ ${n(e)} สลับกัน ต้องเป็น ${n(e)} − ${n(c)} ซึ่งต่ำกว่า 0`], [e + c, () => `เอา ${n(c)} ไปบวก ต้องลบ เพราะ x + ${n(c)} = ${n(e)}`], [e, () => `${n(total)} = ${power(b, e)} จริง แต่เลขชี้กำลังคือ x + ${n(c)} ไม่ใช่ x`], ...miscounts(total, e, x, [1, -1]), [-(e + c), () => `เอา ${n(e)} บวก ${n(c)} แล้วใส่เครื่องหมายลบ ที่ถูกคือ ${n(e)} − ${n(c)}`], [-c, () => `เอา ${n(c)} ใส่เครื่องหมายลบ แต่ลืมบวก ${n(e)}`], ...miscounts(total, e, x, [2, -2]),
    ), `${n(e)} น้อยกว่า ${n(c)} คำตอบจึงต่ำกว่า 0 ได้`, `ถ้า ${power(b, `x+${String(c)}`)} = ${n(total)} ${ask}`, close(b ** (x + c), total));
  }
  if (kind === 'double') {
    const x = r.int(2, 6), k = r.int(2, 4), c = r.int(1, 9), plus = r.chance(0.5), e = plus ? k * x + c : k * x - c, total = b ** e, sign = plus ? '+' : '−'; need(e >= 2 && total <= 1030);
    return found(`${n(k)}x ${sign} ${n(c)}`, total, e, x, [`${n(k)}x = ${n(e)} ${plus ? '−' : '+'} ${n(c)} = ${n(k * x)}`, `x = ${n(k * x)} ÷ ${n(k)} = ${n(x)}`], whole(
      [k * x, () => `นี่คือ ${n(k)}x ยังต้องหารด้วย ${n(k)}`], [e, () => `นี่คือเลขชี้กำลังทั้งหมด คือ ${n(k)}x ${sign} ${n(c)}`], [plus ? (e + c) / k : (e - c) / k, () => `ย้าย ${n(c)} ผิดเครื่องหมาย ต้อง${plus ? 'ลบ' : 'บวก'}`], [k * x - k, () => `เอา ${n(k)} ไปลบ แต่ ${n(k)}x คือ ${n(k)} คูณ x ต้องหาร`], [e / k, () => `เอา ${n(e)} หาร ${n(k)} เลย ลืมเอา ${n(c)} ออกก่อน`], [plus ? e + c : e - c, () => `ย้าย ${n(c)} ผิดเครื่องหมาย แล้วยังไม่ได้หารด้วย ${n(k)}`], [Math.abs(e - k), () => `เอา ${n(k)} ไปลบจาก ${n(e)} แต่ ${n(k)}x คือ ${n(k)} คูณ x ต้องเอา ${n(c)} ออกแล้วหาร`], [c, () => `${n(c)} คือเลขที่อยู่ข้าง ${n(k)}x ไม่ใช่ x`],
    ), `ได้ ${n(k)}x แล้ว ต้องหารด้วย ${n(k)} ต่อ`, `ถ้า ${power(b, `${String(k)}x${plus ? '+' : '-'}${String(c)}`)} = ${n(total)} ${ask}`, exponentOf(b, total) === (plus ? k * x + c : k * x - c));
  }
  if (kind === 'both') {
    const [big, , k] = r.pick(NAMED.filter((v) => v[1] === b && v[0] <= 32)), [small, , j] = r.pick(NAMED.filter((v) => v[1] === b && v[0] < big).concat([[b, b, 1]])), x = r.int(1, 6), c = (k - j) * x; need(k > j && c >= 1 && c <= 12 && c % j === 0);
    const add1 = c / j, stem = `ถ้า ${power(big, 'x')} = ${power(small, `x+${String(add1)}`)} ${ask}`;
    return {
      pattern: 'math.exponent-solve', value: x, show: n, stem,
      slips: whole([add1, () => `คิดว่าฐาน ${n(big)} กับ ${n(small)} เทียบกันได้เลย ต้องเปลี่ยนเป็นฐาน ${n(b)} ก่อน`], [c, () => (j === 1 ? `ได้ ${n(k)}x − x = ${n(c)} แล้วลืมหารต่อด้วย ${n(k - j)}` : `ได้ ${n(k)}x − ${n(j)}x = ${n(c)} แล้วลืมหารต่อ`)], [add1 / k, () => `เอา ${n(add1)} หาร ${n(k)} ลืมว่าอีกข้างก็มี x`], [k * x, () => `${n(k * x)} คือค่าของ ${n(k)}x ยังไม่ใช่ x`], [add1 + k, () => `เอา ${n(k)} ไปบวก ${n(add1)} แต่ ${n(k)}x คือ ${n(k)} คูณ x`], [Math.abs(add1 - k), () => `เอา ${n(k)} กับ ${n(add1)} มาลบกัน แต่ ${n(k)}x คือ ${n(k)} คูณ x`], [c / (k + j), () => `ย้าย ${j === 1 ? '' : n(j)}x ข้ามข้างแล้วเอาไปบวกเป็น ${n(k + j)}x ต้องลบ`], [c / k, () => `เอา ${n(c)} หาร ${n(k)} ลืมว่าอีกข้างก็มี x`]),
      steps: [`${n(big)} = ${power(b, k)}${j > 1 ? ` และ ${n(small)} = ${power(b, j)}` : ''} ข้างซ้ายจึงเป็น ${power(b, `${String(k)}x`)}${j > 1 ? ` ข้างขวาเป็น ${power(b, `${String(j)}x+${String(c)}`)}` : ''}`, `ฐานเท่ากันแล้ว เลขชี้กำลังเท่ากัน: ${n(k)}x = ${j === 1 ? '' : n(j)}x + ${n(c)}`, `${k - j === 1 ? '' : n(k - j)}x = ${n(c)}${k - j === 1 ? '' : ` ได้ x = ${n(x)}`}`],
      trap: `เปลี่ยนทั้งสองข้างให้เป็นฐาน ${n(b)} ก่อน จึงเทียบเลขชี้กำลังได้`, check: close(big ** x, small ** (x + add1)),
    };
  }
  const form = r.pick(['up', 'up', 'down', 'down', 'square', 'known'] as const), v = r.pick(range(3, form === 'square' ? 20 : 40).filter((x) => x % b !== 0)), c = r.int(2, 4);
  need(form !== 'up' && form !== 'down' || v * b ** c <= 1000);
  if (form === 'known') {
    const x = r.int(2, 6), e = b ** x, up = r.int(1, 4), value = b ** (x + up); need(value <= 1000);
    return {
      pattern: 'math.exponent-then', value, show: n, stem: `ถ้า ${power(b, 'x')} = ${n(e)} แล้ว ${power(b, `x+${String(up)}`)} มีค่าเท่าใด`,
      slips: whole([e + up, () => `เอา ${n(up)} ไปบวกค่า ${n(e)} แต่ ${n(up)} อยู่ที่เลขชี้กำลัง ต้องคูณด้วย ${power(b, up)}`], [e * up, () => `เอา ${n(e)} คูณ ${n(up)} ต้องคูณด้วย ${power(b, up)} = ${n(b ** up)}`], [x + up, () => `นี่คือเลขชี้กำลัง ยังไม่ได้คิดเป็นค่า`], [value * b, () => `คูณ ${n(b)} เกินไป 1 ครั้ง`], [value / b, () => `คูณ ${n(b)} ขาดไป 1 ครั้ง`], [e + b ** up, () => `เอา ${power(b, up)} = ${n(b ** up)} ไปบวก ต้องคูณ`]),
      steps: [`${power(b, `x+${String(up)}`)} = ${power(b, 'x')} × ${power(b, up)}`, `${n(e)} × ${n(b ** up)} = ${n(value)}`], trap: 'บวกที่เลขชี้กำลังคือการคูณ ไม่ใช่เอาไปบวกกับค่า', check: close(value, b ** (Math.round(Math.log(e) / Math.log(b)) + up)),
    };
  }
  const square = b * b, value = form === 'up' ? v * b ** c : form === 'down' ? v : v * v, given = form === 'down' ? v * b ** c : v;
  const top = form === 'up' ? power(b, `x+${String(c)}`) : form === 'down' ? power(b, `x-${String(c)}`) : power(square, 'x');
  return {
    pattern: 'math.exponent-then', value, show: n, stem: `ถ้า ${power(b, 'x')} = ${n(given)} แล้ว ${top} มีค่าเท่าใด`,
    slips: form === 'up' ? whole([v + c, () => `เอา ${n(c)} ไปบวก ${n(v)} แต่ ${n(c)} อยู่ที่เลขชี้กำลัง ต้องคูณด้วย ${power(b, c)}`], [v * b * c, () => `คิด ${power(b, c)} เป็น ${n(b)} × ${n(c)} ที่จริงคือ ${n(b ** c)}`], [v + b ** c, () => `เอา ${power(b, c)} = ${n(b ** c)} ไปบวก ต้องคูณ`], [v * c, () => `เอา ${n(v)} คูณ ${n(c)} ต้องคูณด้วย ${power(b, c)} = ${n(b ** c)}`], [v ** c, () => `เอา ${n(v)} ยกกำลัง ${n(c)} แต่ที่คูณเพิ่มคือ ${n(b)} อีก ${n(c)} ตัว`], [value / b, () => `คูณ ${n(b)} ขาดไป 1 ครั้ง`], [value * b, () => `คูณ ${n(b)} เกินไป 1 ครั้ง`])
      : form === 'down' ? whole([given - c, () => `เอา ${n(c)} ไปลบ ${n(given)} แต่ ${n(c)} อยู่ที่เลขชี้กำลัง ต้องหารด้วย ${power(b, c)}`], [given / b, () => `หารด้วย ${n(b)} แค่ครั้งเดียว ต้องหาร ${n(c)} ครั้ง`], [given - b ** c, () => `เอา ${power(b, c)} = ${n(b ** c)} ไปลบ ต้องหาร`], [given / c, () => `เอา ${n(given)} หาร ${n(c)} ต้องหารด้วย ${power(b, c)} = ${n(b ** c)}`], [v * b, () => `หารด้วย ${n(b)} ขาดไป 1 ครั้ง`], [v + c, () => `หารได้ ${n(v)} แล้วบวก ${n(c)} เข้าไปอีก`])
        : whole([2 * v, () => `เอา ${n(v)} คูณ 2 แต่ ${power(square, 'x')} = ${power(b, 'x')} × ${power(b, 'x')} ต้องคูณตัวเอง`], [b * v, () => `เอา ${n(v)} คูณ ${n(b)} แต่ ${power(square, 'x')} = ${power(b, 'x')} × ${power(b, 'x')}`], [v + square, () => `เอา ${n(square)} ไปบวก ${n(v)} ต้องเอา ${n(v)} คูณตัวเอง`], [square * v, () => `เอา ${n(v)} คูณ ${n(square)} ต้องเอา ${n(v)} คูณตัวเอง`], [v * v + v, () => `คูณด้วย ${n(v + 1)} ต้องคูณด้วย ${n(v)} ซึ่งเป็นตัวเดิม`], [v * (v - 1), () => `คูณด้วย ${n(v - 1)} ต้องคูณด้วย ${n(v)} ซึ่งเป็นตัวเดิม`]),
    steps: form === 'square' ? [`${n(square)} = ${n(b)} × ${n(b)} ดังนั้น ${power(square, 'x')} = ${power(b, 'x')} × ${power(b, 'x')}`, `${n(v)} × ${n(v)} = ${n(value)}`] : [`${top} = ${power(b, 'x')} ${form === 'up' ? '×' : '÷'} ${power(b, c)}`, `${n(given)} ${form === 'up' ? '×' : '÷'} ${n(b ** c)} = ${n(value)}`],
    trap: form === 'square' ? `ไม่ต้องหาค่า x เอา ${n(v)} คูณตัวเองได้เลย` : 'ไม่ต้องหาค่า x บวกที่เลขชี้กำลังคือคูณ ลบที่เลขชี้กำลังคือหาร', check: close(form === 'up' ? b ** (Math.log(given) / Math.log(b) + c) : form === 'down' ? b ** (Math.log(given) / Math.log(b) - c) : square ** (Math.log(given) / Math.log(b)), value),
  };
}, ['exponent-combine', 'exponent-value', 'exponent-root', 'exponent-growth', 'exponent-base', 'exponent-solve', 'exponent-then']);

// ---------------------------------------------------------------- chance

/** A chance printed as a fraction in lowest terms. */
const odds = (a: number, b: number, why: string): Slip[] => (a > 0 && a < b ? [{ value: a / b, text: reduced(a, b), why }] : []);
const percentOdds = (v: number, why: () => string): Slip[] => (v > 0 && v < 1 && Number.isInteger(Math.round(v * 1e6) / 1e4) ? [{ value: Math.round(v * 1e6) / 1e4, why: why() }] : []);

/** Things of two or three kinds, one of which is drawn without looking. */
interface Bag { place: string; kinds: readonly string[]; unit: string; act: (k: string) => string; got: (kind: string) => string; same: string }
const BAGS: readonly Bag[] = [
  { place: 'ในถุงมีลูกบอล', kinds: ['สีแดง', 'สีขาว', 'สีเขียว'], unit: 'ลูก', act: (k) => `สุ่มหยิบ ${k} ลูก`, got: (x) => `ได้${x}`, same: 'สีเดียวกัน' },
  { place: 'ในกล่องมีสลาก', kinds: ['รางวัลใหญ่', 'รางวัลเล็ก', 'ใบเปล่า'], unit: 'ใบ', act: (k) => `สุ่มหยิบ ${k} ใบ`, got: (x) => `ได้${x}`, same: 'แบบเดียวกัน' },
  { place: 'ในโหลมีลูกอม', kinds: ['รสส้ม', 'รสองุ่น', 'รสมะนาว'], unit: 'เม็ด', act: (k) => `หลับตาหยิบ ${k} เม็ด`, got: (x) => `ได้${x}`, same: 'รสเดียวกัน' },
  { place: 'ในลังมีหลอดไฟ', kinds: ['หลอดดี', 'หลอดเสีย'], unit: 'หลอด', act: (k) => `สุ่มหยิบ ${k} หลอด`, got: (x) => `ได้${x}`, same: 'แบบเดียวกัน' },
  { place: 'ฝ่ายหนึ่งมีเจ้าหน้าที่', kinds: ['ผู้ชาย', 'ผู้หญิง'], unit: 'คน', act: (k) => `จับชื่อ ${k} คนไปอบรม`, got: (x) => `ได้${x}`, same: 'เพศเดียวกัน' },
  { place: 'ในลิ้นชักมีปากกา', kinds: ['สีน้ำเงิน', 'สีดำ', 'สีแดง'], unit: 'ด้าม', act: (k) => `สุ่มหยิบ ${k} ด้าม`, got: (x) => `ได้${x}`, same: 'สีเดียวกัน' },
  { place: 'ในตู้แช่มีน้ำผลไม้', kinds: ['น้ำส้ม', 'น้ำองุ่น', 'น้ำฝรั่ง'], unit: 'ขวด', act: (k) => `หลับตาหยิบ ${k} ขวด`, got: (x) => `ได้${x}`, same: 'แบบเดียวกัน' },
  { place: 'ในแฟ้มมีเอกสาร', kinds: ['ภาษาไทย', 'ภาษาอังกฤษ', 'ภาษาจีน'], unit: 'แผ่น', act: (k) => `สุ่มดึงออกมา ${k} แผ่น`, got: (x) => `ได้เอกสาร${x}`, same: 'ภาษาเดียวกัน' },
];
/** Every way to take `k` different things out of a list. */
const draws = <T>(list: readonly T[], k: number): T[][] => (k === 0 ? [[]] : list.flatMap((x, i) => draws(list.slice(i + 1), k - 1).map((s) => [x, ...s])));
const FACES = range(1, 6);
/** One throw of a die of N faces: what is wanted, the count a common misreading gives, and why that is wrong. */
interface Throw { say: string; hit: (v: number) => boolean; near: (v: number) => boolean; note: string }
const throwsOf = (N: number): Throw[] => {
  const even = N % 2 === 0 ? N : N - 1, ks = range(1, N - 1), pairs = ks.flatMap((a) => range(a + 1, N).map((b) => [a, b] as const));
  return [
    ...ks.flatMap((k): Throw[] => [
      { say: `แต้มมากกว่า ${n(k)}`, hit: (v) => v > k, near: (v) => v >= k, note: `นับ ${n(k)} ด้วย แต่ "มากกว่า ${n(k)}" ไม่รวม ${n(k)}` }, { say: `แต้มไม่น้อยกว่า ${n(k)}`, hit: (v) => v >= k, near: (v) => v > k, note: `ลืมนับ ${n(k)} แต่ "ไม่น้อยกว่า ${n(k)}" รวม ${n(k)} ด้วย` },
      { say: `แต้มน้อยกว่า ${n(k)}`, hit: (v) => v < k, near: (v) => v <= k, note: `นับ ${n(k)} ด้วย แต่ "น้อยกว่า ${n(k)}" ไม่รวม ${n(k)}` }, { say: `แต้มไม่เกิน ${n(k)}`, hit: (v) => v <= k, near: (v) => v < k, note: `ลืมนับ ${n(k)} แต่ "ไม่เกิน ${n(k)}" รวม ${n(k)} ด้วย` },
    ]),
    { say: 'แต้มเป็นเลขคู่', hit: (v) => v % 2 === 0, near: (v) => v % 2 === 0 && v < even, note: `ลืมนับ ${n(even)} แต่ ${n(even)} ก็เป็นเลขคู่` }, { say: 'แต้มเป็นเลขคี่', hit: (v) => v % 2 === 1, near: (v) => v % 2 === 1 && v > 1, note: 'ลืมนับ 1 แต่ 1 ก็เป็นเลขคี่' },
    ...[3, 4, 5].filter((q) => 2 * q <= N).map((q): Throw => ({ say: `แต้มที่หารด้วย ${n(q)} ลงตัว`, hit: (v) => v % q === 0, near: (v) => v === q, note: `นับแค่ ${n(q)} แต่ ${n(2 * q)} ÷ ${n(q)} = 2 ก็ลงตัว` })),
    ...pairs.filter(([a, b]) => b > a + 1).map(([a, b]): Throw => ({ say: `แต้ม ${n(a)} หรือ ${n(b)}`, hit: (v) => v === a || v === b, near: (v) => v >= a && v <= b, note: `นับตั้งแต่ ${n(a)} ถึง ${n(b)} แต่โจทย์ต้องการแค่ ${n(a)} กับ ${n(b)}` })),
    ...pairs.filter(([a, b]) => a > 1 && b < N && b > a + 1).map(([a, b]): Throw => ({ say: `แต้มตั้งแต่ ${n(a)} ถึง ${n(b)}`, hit: (v) => v >= a && v <= b, near: (v) => v > a && v <= b, note: `เอา ${n(b)} ลบ ${n(a)} ได้ ${n(b - a)} แต่ต้องนับ ${n(a)} ด้วย` })),
  ];
};
/** Two dice: every rule that can be read off a table of 36. */
interface Double { say: (Z: string) => string; hit: (a: number, b: number) => boolean; near?: (a: number, b: number) => boolean; note?: string }
const PAIR_EVENTS: readonly Double[] = [
  ...range(3, 11).map((t): Double => ({ say: () => `ผลรวมของแต้มเป็น ${n(t)}`, hit: (a, b) => a + b === t })),
  ...range(5, 10).map((t): Double => ({ say: () => `ผลรวมของแต้มมากกว่า ${n(t)}`, hit: (a, b) => a + b > t, near: (a, b) => a + b >= t, note: `นับผลรวม ${n(t)} ด้วย แต่ "มากกว่า ${n(t)}" ไม่รวม ${n(t)}` })),
  ...range(4, 9).map((t): Double => ({ say: () => `ผลรวมของแต้มน้อยกว่า ${n(t)}`, hit: (a, b) => a + b < t, near: (a, b) => a + b <= t, note: `นับผลรวม ${n(t)} ด้วย แต่ "น้อยกว่า ${n(t)}" ไม่รวม ${n(t)}` })),
  ...range(7, 11).map((t): Double => ({ say: () => `ผลรวมของแต้มไม่น้อยกว่า ${n(t)}`, hit: (a, b) => a + b >= t, near: (a, b) => a + b > t, note: `ลืมนับผลรวม ${n(t)} แต่ "ไม่น้อยกว่า ${n(t)}" รวม ${n(t)} ด้วย` })),
  ...range(3, 7).map((t): Double => ({ say: () => `ผลรวมของแต้มไม่เกิน ${n(t)}`, hit: (a, b) => a + b <= t, near: (a, b) => a + b < t, note: `ลืมนับผลรวม ${n(t)} แต่ "ไม่เกิน ${n(t)}" รวม ${n(t)} ด้วย` })),
  ...[3, 4, 5].map((q): Double => ({ say: () => `ผลรวมของแต้มหารด้วย ${n(q)} ลงตัว`, hit: (a, b) => (a + b) % q === 0, near: (a, b) => a + b === q, note: `นับแค่ผลรวม ${n(q)} แต่ผลรวม ${n(2 * q)} ก็หารด้วย ${n(q)} ลงตัว` })),
  ...range(1, 4).map((d): Double => ({ say: () => `แต้มต่างกัน ${n(d)}`, hit: (a, b) => Math.abs(a - b) === d })),
  ...[4, 6, 8, 10, 12, 15, 18, 20, 24, 30].map((t): Double => ({ say: () => `ผลคูณของแต้มเป็น ${n(t)}`, hit: (a, b) => a * b === t })),
  ...range(1, 4).map((k): Double => ({ say: (Z) => `แต้มมากกว่า ${n(k)} ทั้งสอง${Z}`, hit: (a, b) => a > k && b > k, near: (a, b) => a > k || b > k, note: `นับตอนที่ได้แค่ฝั่งเดียวด้วย แต่โจทย์ต้องการทั้งสอง` })),
  ...range(2, 5).map((k): Double => ({ say: (Z) => `แต้มไม่เกิน ${n(k)} ทั้งสอง${Z}`, hit: (a, b) => a <= k && b <= k, near: (a, b) => a < k && b < k, note: `ลืมนับ ${n(k)} แต่ "ไม่เกิน ${n(k)}" รวม ${n(k)} ด้วย` })),
  ...FACES.map((k): Double => ({ say: (Z) => `แต้ม ${n(k)} อย่างน้อยหนึ่ง${Z}`, hit: (a, b) => a === k || b === k, near: (a, b) => (a === k) !== (b === k), note: `ลืมนับตอนที่ได้ ${n(k)} ทั้งคู่` })),
  ...FACES.map((k): Double => ({ say: (Z) => `แต้ม ${n(k)} เพียง${Z}เดียว`, hit: (a, b) => (a === k) !== (b === k), near: (a, b) => a === k || b === k, note: `นับตอนที่ได้ ${n(k)} ทั้งคู่ด้วย แต่โจทย์ต้องการแค่หนึ่ง` })),
  ...range(2, 6).map((k): Double => ({ say: () => `แต้มที่มากที่สุดเป็น ${n(k)}`, hit: (a, b) => Math.max(a, b) === k, near: (a, b) => Math.max(a, b) <= k, note: `นับทุกแบบที่ไม่เกิน ${n(k)} แต่ต้องมี ${n(k)} ออกมาด้วย` })),
  ...range(1, 5).map((k): Double => ({ say: () => `แต้มที่น้อยที่สุดเป็น ${n(k)}`, hit: (a, b) => Math.min(a, b) === k, near: (a, b) => Math.min(a, b) >= k, note: `นับทุกแบบที่ไม่น้อยกว่า ${n(k)} แต่ต้องมี ${n(k)} ออกมาด้วย` })),
  { say: (Z) => `แต้มเท่ากันทั้งสอง${Z}`, hit: (a, b) => a === b }, { say: (Z) => `แต้มเป็นเลขคู่ทั้งสอง${Z}`, hit: (a, b) => a % 2 === 0 && b % 2 === 0 }, { say: (Z) => `แต้มเป็นเลขคี่ทั้งสอง${Z}`, hit: (a, b) => a % 2 === 1 && b % 2 === 1 }, { say: (Z) => `แต้มของ${Z}แรกมากกว่า${Z}ที่สอง`, hit: (a, b) => a > b },
];

const chance = numberTemplate('math.chance', [2, 3], (level) => (level === 2 ? (['one', 'not', 'not', 'die', 'die', 'number', 'number', 'coin', 'toss'] as const) : (['two', 'two', 'least', 'least', 'free', 'free', 'free', 'dice', 'dice', 'back', 'back', 'more'] as const)), (r, level, kind): Problem => {
  const s = r.pick(BAGS), three = s.kinds.length === 3 && (kind === 'not' || kind === 'one' || kind === 'two' || kind === 'least') && r.chance(kind === 'not' ? 0.7 : 0.6);
  const kinds = r.shuffle(s.kinds).slice(0, three ? 3 : 2), counts = kinds.map(() => r.int(2, level === 2 ? 18 : 7)), total = add(counts);
  // The kind asked about stands at any place in the list, not always first.
  const facts = `${s.place} ${r.shuffle(range(0, kinds.length - 1)).map((i) => `${get(kinds, i)} ${n(get(counts, i))} ${s.unit}`).join(' ')}`, [x, y] = [get(counts, 0), get(counts, 1)], [X, Y] = [get(kinds, 0), get(kinds, 1)];
  // Big prizes are fewer than small ones and blanks are the most. A crate holds more good bulbs than broken ones.
  const held = (kind: string): number | undefined => counts[kinds.indexOf(kind)], inOrder = (...names: string[]): boolean => { const list = names.map(held).filter((v) => v !== undefined); return list.every((v, i) => i === 0 || v > get(list, i - 1)); };
  if (kind === 'one' || kind === 'not' || kind === 'two' || kind === 'least') need(inOrder('รางวัลใหญ่', 'รางวัลเล็ก', 'ใบเปล่า') && inOrder('หลอดเสีย', 'หลอดดี'));
  const members = counts.flatMap((c, i) => Array.from({ length: c }, () => i)), fraction = (a: number, b: number): Pick<Problem, 'value' | 'text' | 'show'> => ({ value: a / b, text: reduced(a, b), show: n }), cut = (a: number, b: number): string => (gcd(a, b) > 1 ? ` = ${reduced(a, b)}` : '');
  if (kind === 'one' || kind === 'not') {
    need(new Set(counts).size === counts.length && total >= 8 && total <= 40 && gcd(x, total) > 1);
    const z = total - x - y;
    if (kind === 'one') return {
      pattern: 'math.chance-one', ...fraction(x, total), stem: `${facts} ${s.act('1')} โอกาสที่จะ${s.got(X)}เป็นเท่าใด`,
      slips: [...odds(x, total - x, `เอา ${n(x)} ไปเทียบกับส่วนที่ไม่ใช่ คือ ${n(total - x)} ตัวล่างต้องเป็นทั้งหมด ${n(total)}`), ...odds(total - x, total, `นี่คือโอกาสที่จะไม่${s.got(X)}`), ...odds(1, kinds.length, `คิดว่ามี ${n(kinds.length)} แบบจึงมีโอกาสเท่ากัน แต่แต่ละแบบมีจำนวนไม่เท่ากัน`), ...odds(y, total, `นี่คือโอกาสที่จะ${s.got(Y)}`), ...odds(1, total, `นี่คือโอกาสได้ 1 ${s.unit}ที่เจาะจงไว้ แต่${X}มี ${n(x)} ${s.unit}`), ...odds(1, x, `เอา 1 หาร ${n(x)} ตัวล่างต้องเป็นทั้งหมด ${n(total)}`)],
      steps: [`ทั้งหมดมี ${counts.map(n).join(' + ')} = ${n(total)} ${s.unit} เป็น${X} ${n(x)} ${s.unit}`, `โอกาส = ${n(x)}/${n(total)}${cut(x, total)}`], trap: `ตัวบนคือแบบที่ต้องการ ตัวล่างคือทั้งหมด ${n(total)} ${s.unit}`, check: close(members.filter((m) => m === 0).length / members.length, x / total),
    };
    const either = three && r.chance(0.5), good = total - x;
    need(gcd(good, total) > 1 && (either || three || r.chance(0.5)));
    return {
      pattern: 'math.chance-not', ...fraction(good, total), stem: either ? `${facts} ${s.act('1')} โอกาสที่จะ${s.got(Y)}หรือ${get(kinds, 2)}เป็นเท่าใด` : `${facts} ${s.act('1')} โอกาสที่จะไม่${s.got(X)}เป็นเท่าใด`,
      slips: [...odds(x, total, `นี่คือโอกาสที่จะ${s.got(X)} โจทย์ถามอีกส่วน`), ...odds(x, good, `เอา ${n(x)} ไปเทียบกับ ${n(good)} ตัวล่างต้องเป็นทั้งหมด ${n(total)}`), ...(three ? [...odds(y, total, `นับเฉพาะ${Y} ยังขาด${get(kinds, 2)}อีก ${n(z)} ${s.unit}`), ...odds(z, total, `นับเฉพาะ${get(kinds, 2)} ยังขาด${Y}อีก ${n(y)} ${s.unit}`), ...odds(2, 3, `คิดว่ามี 3 แบบ ต้องการ 2 แบบ แต่แต่ละแบบมีจำนวนไม่เท่ากัน`)] : odds(1, 2, `คิดว่ามี 2 แบบจึงได้ครึ่งต่อครึ่ง แต่${X}มี ${n(x)} ${Y}มี ${n(y)} ไม่เท่ากัน`)), ...odds(good, total + x, `นับ${X} ${n(x)} ${s.unit}ซ้ำ ตัวล่างจึงเป็น ${n(total + x)} ที่จริงมี ${n(total)}`), ...(x > 1 && !either ? odds(total - 1, total, `หัก${X}ออกแค่ 1 ${s.unit} แต่${X}มี ${n(x)} ${s.unit}`) : [])],
      steps: [`ทั้งหมดมี ${counts.map(n).join(' + ')} = ${n(total)} ${s.unit}`, either ? `แบบที่ต้องการมี ${n(y)} + ${n(z)} = ${n(good)} ${s.unit}` : `แบบที่ไม่ใช่${X}มี ${n(total)} − ${n(x)} = ${n(good)} ${s.unit}`, `โอกาส = ${n(good)}/${n(total)}${cut(good, total)}`], trap: either ? 'ต้องการได้สองแบบ ให้บวกจำนวนของทั้งสองแบบก่อน' : `"ไม่ได้" คือทุกแบบที่เหลือรวมกัน`, check: close(members.filter((m) => m !== 0).length / members.length, 1 - x / total),
    };
  }
  if (kind === 'die' || kind === 'coin') {
    const N = r.pick([6, 6, 8, 10, 12, 20]), sides = range(1, N), e = r.pick(throwsOf(N)), hits = sides.filter(e.hit), miss = sides.filter(e.near).length, h = hits.length, run = h > 6 && get(hits, -1) - get(hits, 0) === h - 1;
    need(h >= 2 && h < N);
    const coins = r.pick([1, 1, 2]), face = r.pick(['หัว', 'ก้อย']), named = (list: readonly number[]): string => (list.length > 6 && get(list, -1) - get(list, 0) === list.length - 1 ? `ตั้งแต่ ${n(get(list, 0))} ถึง ${n(get(list, -1))}` : listed(list)), got = named(hits), ask = /^แต้ม(?: \d|ตั้งแต่)/.test(e.say) ? 'แต้มที่ต้องการ' : e.say, is = got.startsWith('ตั้งแต่') ? `คือ${got}` : `คือ ${got}`;
    need(h <= 6 || run);
    if (kind === 'die') {
      const when = N === 6 ? r.pick(['ทอดลูกเต๋า 1 ลูก 1 ครั้ง', 'ในเกมกระดาน ทอดลูกเต๋า 1 ลูก', 'ทอดลูกเต๋าที่เที่ยงตรง 1 ลูก']) : `ลูกเต๋าพิเศษลูกหนึ่งมี ${n(N)} หน้า เขียนเลข 1 ถึง ${n(N)} หน้าละเลข ทอดหนึ่งครั้ง`, flip = r.chance(0.4) && !e.say.startsWith('แต้มไม่'), v = flip ? N - h : h;
      return {
        pattern: 'math.chance-die', ...fraction(v, N), stem: `${when} โอกาสที่จะ${flip ? 'ไม่' : ''}ได้${e.say} คือเท่าใด`,
        slips: [...odds(flip ? N - miss : miss, N, flip ? `ตอนนับแต้มที่ต้องหักออก ${e.note}` : e.note), ...odds(N - v, N, flip ? `นี่คือโอกาสที่จะได้${e.say} โจทย์ถามว่าไม่ได้` : `นี่คือโอกาสของแต้มที่เหลือ ไม่ใช่${e.say}`), ...odds(Math.min(v, N - v), Math.max(v, N - v), `เอา ${n(Math.min(v, N - v))} ไปเทียบกับ ${n(Math.max(v, N - v))} ตัวล่างต้องเป็น ${n(N)} หน้า`), ...(N === 6 ? [] : odds(v, 6, `ใช้ 6 หน้าแบบลูกเต๋าธรรมดา แต่ลูกนี้มี ${n(N)} หน้า`)), ...(v > 1 ? odds(1, N, `นี่คือโอกาสออกแต้มเดียว แต่แต้มที่ต้องการมี ${n(v)} แต้ม`) : [])],
        steps: [`ลูกเต๋ามี ${n(N)} หน้า ${ask}${is}${flip ? '' : ` มี ${n(h)} หน้า`}`.replace('แต้มที่ต้องการ', flip ? 'แต้มที่ต้องหักออก' : 'แต้มที่ต้องการ'), ...(flip ? [h > N / 2 ? `ที่เหลือคือ ${named(sides.filter((f) => !e.hit(f)))} มี ${n(v)} หน้า` : `ที่เหลือมี ${n(N)} − ${n(h)} = ${n(v)} หน้า`] : []), `โอกาส = ${n(v)}/${n(N)}${cut(v, N)}`], trap: `เขียนแต้มที่ต้องการออกมาให้ครบก่อน แล้วหารด้วย ${n(N)}`, check: sides.filter((f) => e.hit(f) !== flip).length === v,
      };
    }
    const all = 2 ** coins * N, dice = N === 6 ? 'ทอดลูกเต๋า 1 ลูก' : `ทอดลูกเต๋า ${n(N)} หน้า 1 ลูกซึ่งมีเลข 1 ถึง ${n(N)}`, heads = coins === 1 ? `เหรียญออก${face}` : `เหรียญออก${face}ทั้งสองอัน`, told = `โยนเหรียญ ${n(coins)} อันพร้อมกับ${dice}`;
    return {
      pattern: 'math.chance-coin-die', ...fraction(h, all), stem: r.pick([`${told} โอกาสที่${heads}และลูกเต๋าได้${e.say} คือเท่าใด`, `เกมหนึ่งให้${told} ชนะเมื่อ${heads}และลูกเต๋าได้${e.say} โอกาสที่จะชนะเป็นเท่าใด`]),
      slips: [...odds(2 ** coins * h + N, all, `เอา 1/${n(2 ** coins)} บวก ${n(h)}/${n(N)} แต่ต้องเกิดทั้งคู่จึงต้องคูณ`), ...odds(h, N, `${n(h)}/${n(N)} คิดแค่ลูกเต๋า ยังไม่ได้คิดเหรียญ`), ...odds(1, 2 ** coins, `1/${n(2 ** coins)} คิดแค่เหรียญ ยังไม่ได้คิดลูกเต๋า`), ...odds(h + 1, N + 2 * coins, `เอาจำนวนแบบมาบวกกัน ${n(N)} + ${n(2 * coins)} ต้องคูณกัน`), ...odds(h, (coins === 2 ? 2 : 4) * N, coins === 2 ? 'คิดเหรียญแค่อันเดียวเป็น 1/2 แต่มี 2 อัน ต้องเป็น 1/4' : 'คิดเหรียญเป็น 1/4 แบบมี 2 อัน แต่มีอันเดียว ต้องเป็น 1/2'), ...odds(1, all, `นับแค่แต้มเดียว แต่แต้มที่ต้องการมี ${n(h)} แต้ม`), ...odds(miss, all, e.note), ...odds(N - h, all, `นับ ${n(N - h)} แต้มที่เหลือ แต่แต้มที่ต้องการมี ${n(h)} แต้ม`)],
      steps: [`เหรียญออก${face}${coins === 2 ? 'ทั้งสองอัน' : ''} มีโอกาส ${coins === 2 ? '1/2 × 1/2 = 1/4' : '1/2'}`, `${ask}${is} มีโอกาส ${n(h)}/${n(N)}`, `ต้องเกิดทั้งคู่จึงคูณ: 1/${n(2 ** coins)} × ${n(h)}/${n(N)} = ${n(h)}/${n(all)}${cut(h, all)}`], trap: 'ต้องเกิดทั้งสองอย่างพร้อมกัน ให้คูณ ไม่ใช่บวก',
      check: range(0, 2 ** coins - 1).flatMap((c) => sides.filter((f) => c === 0 && e.hit(f))).length === h,
    };
  }
  if (kind === 'toss') {
    const coins = r.pick([2, 3, 3, 4, 4, 5, 5, 6]), form = r.pick(['exact', 'exact', 'exact', 'least', 'least', 'most', 'most', 'same', 'more', 'split'] as const), k = form === 'split' ? coins / 2 : r.int(1, coins), face = r.pick(['หัว', 'ก้อย'] as const), back = face === 'หัว' ? 'ก้อย' : 'หัว', ways = range(0, 2 ** coins - 1).map((c) => range(0, coins - 1).map((i) => ((c >> i) & 1 ? face : back)));
    const count = (w: readonly string[]): number => w.filter((f) => f === face).length, half = Math.floor(coins / 2); need(((form !== 'least' && form !== 'most') || k < coins) && (form !== 'split' || coins % 2 === 0));
    const want = form === 'exact' || form === 'split' ? [k] : form === 'more' ? range(half + 1, coins) : form === 'least' ? range(k, coins) : form === 'most' ? range(0, k) : [0, coins], hits = ways.filter((w) => want.includes(count(w))), h = hits.length, all = ways.length, short = (w: readonly string[]): string => w.map((f) => (f === 'หัว' ? 'ห' : 'ก')).join('');
    const act = r.pick([`โยนเหรียญ ${n(coins)} อันพร้อมกัน`, `โยนเหรียญอันเดียว ${n(coins)} ครั้ง`]), once = act.includes('ครั้ง'), Z = once ? 'ครั้ง' : 'อัน', how = (m: number): number => draws(range(1, coins), m).length, edge = form === 'least' ? k : form === 'most' ? k : -1, short1 = edge < 0 ? 0 : h - how(edge);
    const say = form === 'split' ? 'เหรียญออกหัวกับก้อยจำนวนเท่ากัน' : form === 'more' ? `เหรียญออก${face}มากกว่า${back}` : form === 'same' ? `เหรียญทุก${Z}ออกเหมือนกัน` : form === 'exact' ? (k === coins ? `เหรียญออก${face}ทุก${Z}` : `เหรียญออก${face} ${n(k)} ${Z}พอดี`) : form === 'least' ? `เหรียญออก${face}อย่างน้อย ${n(k)} ${Z}` : `เหรียญออก${face}ไม่เกิน ${n(k)} ${Z}`;
    return {
      pattern: 'math.chance-coin', ...fraction(h, all), stem: r.pick([`${act} โอกาสที่${say}เป็นเท่าใด`, `เกมหนึ่งให้${act} ชนะเมื่อ${say} โอกาสที่จะชนะเป็นเท่าใด`]),
      slips: [...(edge < 0 ? [] : odds(short1, all, `ลืมนับตอนที่ได้ ${n(k)} ${Z}พอดี ซึ่งมี ${n(how(edge))} แบบ`)), ...(h > 1 ? odds(1, all, `นับแค่แบบเดียว แต่มี ${n(h)} แบบ`) : []), ...odds(1, coins, `เอา 1 หาร ${n(coins)} แต่ต้องหารด้วยจำนวนแบบทั้งหมด ${n(all)}`), ...odds(want.length, coins + 1, `คิดว่าได้${face}ตั้งแต่ 0 ถึง ${n(coins)} ${Z}มีโอกาสเท่ากัน แต่แต่ละอย่างมีจำนวนแบบไม่เท่ากัน`), ...odds(1, 2, once ? `คิดเหมือนโยนครั้งเดียว แต่โยน ${n(coins)} ครั้ง` : `คิดเหมือนมีเหรียญอันเดียว แต่มี ${n(coins)} อัน`), ...odds(all - h, all, 'นี่คือโอกาสที่จะไม่ได้ตามที่ถาม'), ...odds(h, 2 * coins, `นับทั้งหมดเป็น 2 × ${n(coins)} = ${n(2 * coins)} แบบ ที่จริงคือ ${range(1, coins).map(() => '2').join(' × ')} = ${n(all)} แบบ`)],
      steps: [`${once ? 'ครั้งหนึ่ง' : 'อันหนึ่ง'}ออกได้ 2 แบบ ทั้งหมดจึงมี ${range(1, coins).map(() => '2').join(' × ')} = ${n(all)} แบบ`, form === 'least' && k === 1 ? `มีแบบเดียวที่ไม่มี${face}เลย จึงเหลือ ${n(all)} − 1 = ${n(h)} แบบ` : h <= 6 ? `ให้ ห คือหัว ก คือก้อย แบบที่ต้องการคือ ${listed(hits.map(short))} มี ${n(h)} แบบ` : want.length === 1 ? `เลือกว่า ${n(k)} ${Z}ไหนจาก ${n(coins)} ${Z}ที่ออก${face} ได้ ${n(h)} แบบ` : `ได้${face} ${listed(want)} ${Z}มี ${want.map((m) => n(how(m))).join(' + ')} = ${n(h)} แบบ`, `โอกาส = ${n(h)}/${n(all)}${cut(h, all)}`],
      trap: `นับแบบทั้งหมดให้ครบ ${n(all)} แบบก่อน`, check: h === add(want.map(how)),
    };
  }
  if (kind === 'number') {
    const N = r.pick([10, 12, 15, 18, 20, 24, 25, 30, 40, 50]), k = r.int(3, 9), from = r.int(2, N - 2);
    const place = r.pick([`มีสลาก ${n(N)} ใบ เขียนเลข 1 ถึง ${n(N)} ใบละเลข สุ่มหยิบ 1 ใบ`, `ในกล่องมีลูกบอล ${n(N)} ลูก เขียนเลข 1 ถึง ${n(N)} ลูกละเลข สุ่มหยิบ 1 ลูก`, `จับเลขที่นักเรียน 1 คนจากห้องที่มีเลขที่ 1 ถึง ${n(N)}`]);
    const test = r.pick<{ say: string; hit: (v: number) => boolean; why: string; off: number; miss: [number, string][] }>([
      { say: `เลขที่หารด้วย ${n(k)} ลงตัว`, hit: (v: number) => v % k === 0, why: `มี ${listed(range(1, N).filter((v) => v % k === 0))}`, off: 1, miss: N % k === 0 ? [[N / k - 1, `ลืมนับ ${n(N)} ซึ่งก็หารด้วย ${n(k)} ลงตัว`]] : [[Math.ceil(N / k), `${n(N)} ÷ ${n(k)} ได้ ${n(Math.floor(N / k))} เศษ ${n(N % k)} แล้วปัดขึ้น แต่เศษไม่ครบ ${n(k)} จึงไม่ได้เลขเพิ่ม`]] },
      { say: `เลขที่มากกว่า ${n(from)}`, hit: (v: number) => v > from, why: `ตั้งแต่ ${n(from + 1)} ถึง ${n(N)} มี ${n(N)} − ${n(from)} = ${n(N - from)} เลข`, off: from, miss: [[N - from + 1, `นับ ${n(from)} ด้วย แต่ "มากกว่า ${n(from)}" ไม่รวม ${n(from)}`], [N - from - 1, `เอา ${n(N)} − ${n(from + 1)} = ${n(N - from - 1)} แต่ ${n(from + 1)} เองก็ต้องนับด้วย`]] },
      { say: 'เลขที่ลงท้ายด้วย 5 หรือ 0', hit: (v: number) => v % 5 === 0, why: `มี ${listed(range(1, N).filter((v) => v % 5 === 0))}`, off: 1, miss: [[Math.floor(N / 10), `นับเฉพาะเลขที่ลงท้ายด้วย 0 ได้ ${n(Math.floor(N / 10))} เลข ยังขาดเลขที่ลงท้ายด้วย 5`], [Math.floor((N + 5) / 10), `นับเฉพาะเลขที่ลงท้ายด้วย 5 ได้ ${n(Math.floor((N + 5) / 10))} เลข ยังขาดเลขที่ลงท้ายด้วย 0`]] },
      { say: 'เลขสองหลัก', hit: (v: number) => v >= 10, why: `ตั้งแต่ 10 ถึง ${n(N)} มี ${n(N - 9)} เลข`, off: 9, miss: [[N - 10, `เอา ${n(N)} − 10 = ${n(N - 10)} แต่ 10 เองก็เป็นเลขสองหลัก ต้องนับด้วย`]] },
    ]), hit = range(1, N).filter(test.hit).length, list = test.off === 1;
    need(hit >= 2 && hit < N && gcd(hit, N) > 1 && hit <= (list ? 10 : 49));
    return {
      pattern: 'math.chance-number', ...fraction(hit, N), stem: `${place} โอกาสที่จะได้${test.say}เป็นเท่าใด`,
      slips: [...odds(N - hit, N, `นี่คือโอกาสที่จะไม่ได้${test.say}`), ...test.miss.flatMap(([count, why]) => (count > 0 && count < N ? odds(count, N, why) : [])), ...odds(hit, N - hit, `เอา ${n(hit)} ไปเทียบกับที่เหลือ ${n(N - hit)} ตัวล่างต้องเป็นทั้งหมด ${n(N)}`), ...odds(1, N, `นี่คือโอกาสได้เลขเดียวที่เจาะจง แต่เลขที่ต้องการมี ${n(hit)} เลข`), ...(list && test.say.includes('หารด้วย') ? odds(k, N, `เอา ${n(k)} มาเป็นตัวบนเลย ต้องนับว่ามีกี่เลขที่หารด้วย ${n(k)} ลงตัว`) : [])],
      steps: [`${test.say}${test.why}${list ? ` รวม ${n(hit)} เลข` : ''}`, `โอกาส = ${n(hit)}/${n(N)}${cut(hit, N)}`], trap: 'นับเลขที่ต้องการให้ครบก่อน แล้วหารด้วยจำนวนทั้งหมด', check: range(1, N).filter(test.hit).length === hit && (list ? Math.floor(N / (test.say.includes('ลงท้าย') ? 5 : k)) : N - test.off) === hit,
    };
  }
  if (kind === 'two' || kind === 'least') {
    const person = s.unit === 'คน', again = !person && r.chance(kind === 'two' ? 0.55 : 0.35), second = again ? total : total - 1, all = total * second, out = total - x, Z = again ? 'ครั้ง' : s.unit, pair = again ? 'ทั้งสองครั้ง' : 'ทั้งคู่', pick1 = person ? 'จับ' : 'หยิบ';
    need(new Set(counts).size === counts.length && total >= 6 && total <= 16);
    /** Two of the same sort, in order: first with the rule of this question, then with the other rule, which is the usual mistake. */
    const twice = (v: number): number => v * (again ? v : v - 1), slack = (v: number): number => v * (again ? v - 1 : v), allSlack = total * (again ? total - 1 : total);
    const forgot = again ? `คิดว่าครั้งที่สองเหลือ ${n(total - 1)} ${s.unit} แต่ใส่คืนแล้วจึงมีครบ ${n(total)} ${s.unit}` : `คิดว่าครั้งที่สองยังมีครบ ${n(total)} ${s.unit} แต่เหลือ ${n(total - 1)} ${s.unit}`;
    const line = (a: number, c: number, same: boolean): string => `${n(a)}/${n(total)} × ${n(same && !again ? c - 1 : c)}/${n(second)} = ${n(a * (same && !again ? c - 1 : c))}/${n(all)}`;
    const told = `${facts} ${person ? s.act('2') : again ? `${s.act('1')} แล้วใส่คืน จากนั้น${s.act('1')}อีกครั้ง` : `${s.act('2')}โดยไม่ใส่คืน`}`, both = twice(x), none = twice(out), exact = all - both - none, others = three ? `แบบอื่นที่ไม่ใช่${X}` : Y, stemOf = (what: string): string => `${told} โอกาสที่จะ${what}เป็นเท่าใด`;
    const tries = members.flatMap((a, i) => members.flatMap((c, j): [number, number][] => (i === j && !again ? [] : [[a, c]]))), tally2 = (ok: (a: number, c: number) => boolean): number => tries.filter(([a, c]) => ok(a, c)).length;
    if (kind === 'least') { const good = all - none; return {
      pattern: 'math.chance-least', ...fraction(good, all), stem: stemOf(`${s.got(X)}อย่างน้อย 1 ${Z}`),
      slips: [...odds(none, all, `นี่คือโอกาสที่จะไม่${s.got(X)}เลย ต้องเอาไปลบออกจาก 1`), ...odds(both, all, `นี่คือโอกาสที่จะ${s.got(X)}${pair} แต่ "อย่างน้อย 1" นับตอนได้ 1 ${Z}ด้วย`), ...odds(exact, all, `นี่คือได้ 1 ${Z}พอดี ยังขาดตอนที่ได้${pair}`), ...odds(allSlack - slack(out), allSlack, forgot), ...odds(x, total, `${n(x)}/${n(total)} คิดแค่การ${pick1}ครั้งแรก`), ...odds(all - both, all, `เอาโอกาสที่จะ${s.got(X)}${pair}ไปลบออกจาก 1 ต้องเอาโอกาสที่ไม่ได้เลยไปลบ`), ...odds(2 * x, total, `เอา ${n(x)}/${n(total)} บวกกันสองครั้ง ตอนได้${pair}จึงถูกนับซ้ำ`), ...(three ? odds(all - twice(total - y), all, `นี่คือโอกาสที่จะ${s.got(Y)}อย่างน้อย 1 ${Z}`) : [])],
      steps: [`ไม่${s.got(X)}เลย: ${line(out, out, true)}${cut(none, all)}`, `อย่างน้อย 1 ${Z} = 1 − ${reduced(none, all)} = ${reduced(good, all)}`], trap: 'อย่างน้อย 1 คิดจากโอกาสที่ไม่ได้เลย แล้วเอาไปลบออกจาก 1', check: tries.length === all && tally2((a, c) => a === 0 || c === 0) === good,
    }; }
    const form = r.pick(three ? (['mixed', 'mixed', 'both', 'exact'] as const) : (['mixed', 'mixed', 'both', 'same'] as const)), base = { pattern: again ? 'math.chance-two-back' : 'math.chance-two' };
    if (form === 'both') return {
      ...base, ...fraction(both, all), stem: stemOf(`${s.got(X)}${pair}`),
      slips: [...odds(slack(x), allSlack, forgot), ...odds(x, total, `${n(x)}/${n(total)} คิดแค่การ${pick1}ครั้งแรก`), ...odds(all - none, all, `นี่คือโอกาสที่จะ${s.got(X)}อย่างน้อย 1 ${Z}`), ...odds(exact, all, `นี่คือโอกาสที่จะ${s.got(X)} 1 ${Z}พอดี`), ...odds(none, all, `นี่คือโอกาสที่จะไม่${s.got(X)}เลย`), ...odds(x, all, `คิดว่าครั้งที่สองเหลือ${X}แค่ 1 ${s.unit}`), ...odds(2 * both, all, `คูณ 2 เกินมา ได้${X}${pair}มีลำดับเดียว`), ...odds(both, 2 * all, `หาร 2 เกินมา ไม่ต้องหาร`)],
      steps: [`ครั้งแรก${s.got(X)} ${n(x)}/${n(total)} ครั้งที่สอง${again ? 'ใส่คืนแล้วจึงยังเป็น' : 'เหลือ'} ${n(again ? x : x - 1)}/${n(second)}`, `คูณกัน ${line(x, x, true)}${cut(both, all)}`], trap: again ? 'ใส่คืนแล้ว จำนวนทั้งหมดเท่าเดิมทั้งสองครั้ง' : `ไม่ใส่คืน ครั้งที่สองทั้งตัวบนและตัวล่างลดลง 1`.replace('ไม่ใส่คืน', person ? 'จับคนเดิมซ้ำไม่ได้' : 'ไม่ใส่คืน'), check: tally2((a, c) => a === 0 && c === 0) === both,
    };
    if (form === 'same') { const good = both + none; return {
      ...base, ...fraction(good, all), stem: stemOf(`ได้${s.same}${pair}`),
      slips: [...odds(both, all, `นับเฉพาะตอนได้${X}${pair} ยังขาดตอนได้${Y}${pair}อีก ${n(none)}/${n(all)}`), ...odds(none, all, `นับเฉพาะตอนได้${Y}${pair} ยังขาดตอนได้${X}${pair}อีก ${n(both)}/${n(all)}`), ...odds(exact, all, `นี่คือโอกาสที่จะไม่ได้${s.same}`), ...odds(slack(x) + slack(y), allSlack, forgot), ...odds(1, 2, `คิดว่าเหมือนกันหรือต่างกันมีโอกาสเท่ากัน แต่${X}มี ${n(x)} ${Y}มี ${n(y)} ต้องนับจริง`), ...odds(all - x * y, all, `หักตอนที่ได้คนละแบบแค่ลำดับเดียว คือ${X}ก่อน${Y} ยังมี${Y}ก่อน${X}อีก`)],
      steps: [`${X}${pair}: ${line(x, x, true)}`, `${Y}${pair}: ${line(y, y, true)}`, `รวม ${n(both)} + ${n(none)} = ${n(good)} ได้ ${n(good)}/${n(all)}${cut(good, all)}`], trap: `${s.same}${pair}มีได้สองทาง ต้องบวกกัน`, check: tally2((a, c) => a === c) === good,
    }; }
    const exactOne = form === 'exact', rest = exactOne ? out : y, good = 2 * x * rest, R = exactOne ? others : Y;
    return {
      ...base, ...fraction(good, all), stem: stemOf(exactOne ? `${s.got(X)} 1 ${Z}พอดี` : `ได้${X} 1 ${Z}และ${Y} 1 ${Z}`),
      slips: [...odds(x * rest, all, `${n(x * rest)}/${n(all)} คิดแค่${X}ก่อน${R} ยังมีตอนที่${R}มาก่อนอีก`), ...odds(good, allSlack, forgot), ...odds(all - good, all, 'นี่คือโอกาสที่จะไม่ได้ตามที่ถาม'), ...(exactOne ? [...odds(all - none, all, `นี่คือได้อย่างน้อย 1 ${Z} ต้องหักตอนที่ได้${pair}ออก`), ...odds(both, all, `นี่คือโอกาสที่จะ${s.got(X)}${pair}`), ...odds(2 * x * y, all, `นับเฉพาะตอนที่ได้${X}กับ${Y} ยังมี${get(kinds, 2)}อีก`)] : three ? [...odds(exact, all, `นับตอนที่ได้${X}คู่กับ${get(kinds, 2)}เข้ามาด้วย`), ...odds(x + y, total, `เอาโอกาสของ${X}กับ${Y}มาบวกกัน แบบนั้นคือหยิบครั้งเดียว`)] : [...odds(all - both, all, `หักแค่ตอนได้${X}${pair} ยังไม่ได้หักตอนได้${Y}${pair}อีก ${n(none)}/${n(all)}`), ...odds(all - none, all, `หักแค่ตอนได้${Y}${pair} ยังไม่ได้หักตอนได้${X}${pair}อีก ${n(both)}/${n(all)}`), ...odds(1, 2, `คิดว่าเหมือนกันหรือต่างกันมีโอกาสเท่ากัน แต่${X}มี ${n(x)} ${Y}มี ${n(y)} ต้องนับจริง`)]), ...odds(x, total, `${n(x)}/${n(total)} คิดแค่การ${pick1}ครั้งแรก`), ...odds(2, total, `เอา 2 หาร ${n(total)} ยังไม่ได้ดูว่าเป็นแบบไหน`)],
      steps: [`${X}ก่อนแล้ว${R}: ${line(x, rest, false)}`, `${R}ก่อนแล้ว${X}ก็เท่ากัน จึงคูณ 2`, `ได้ ${n(good)}/${n(all)}${cut(good, all)}`], trap: `${person ? 'จับชื่อ' : 'หยิบ'}สองครั้งสลับลำดับกันได้ จึงต้องคูณ 2`, check: tally2((a, c) => (exactOne ? (a === 0) !== (c === 0) : (a === 0 && c === 1) || (a === 1 && c === 0))) === good,
    };
  }
  if (kind === 'free') {
    const [p, q] = (r.chance(0.2) ? r.shuffle([2 * r.int(5, 45), 50]) : [r.int(2, 18) * 5, r.int(2, 18) * 5]) as [number, number], [A, B] = twoNames(r), [P, Q] = [100 - p, 100 - q], no = (P * Q) / 100, yes = (p * q) / 100, some = 100 - no; need(p !== q && Number.isInteger(no) && p + q !== 100);
    const t = r.pick([
      { facts: `พยากรณ์ว่าวันเสาร์มีโอกาสฝนตก ${n(p)}% วันอาทิตย์ ${n(q)}%`, free: 'ฝนของสองวันไม่เกี่ยวกัน', miss: 'ฝนไม่ตก', none: 'ฝนไม่ตกเลย', both: 'ฝนตกทั้งสองวัน', only: ['ตกแค่วันเสาร์', 'ตกแค่วันอาทิตย์'], ask: ['ฝนจะตกอย่างน้อย 1 วัน', 'ฝนจะตกทั้งสองวัน', 'ฝนจะไม่ตกเลยสักวัน', 'ฝนจะตกวันเดียวเท่านั้น'] },
      { facts: `${A}ยิงประตูเข้า ${n(p)}% ${B}ยิงประตูเข้า ${n(q)}%`, free: 'ผลของสองคนไม่เกี่ยวกัน ถ้ายิงคนละครั้ง', miss: 'ยิงไม่เข้า', none: 'ยิงไม่เข้าทั้งคู่', both: 'ยิงเข้าทั้งคู่', only: [`เข้าแค่ลูกของ${A}`, `เข้าแค่ลูกของ${B}`], ask: ['จะเข้าอย่างน้อย 1 ลูก', 'จะเข้าทั้งสองลูก', 'จะไม่เข้าเลยสักลูก', 'จะเข้าลูกเดียวเท่านั้น'] },
      { facts: `สำนักงานมีรถสองคัน คันแรกมีโอกาสสตาร์ตติด ${n(p)}% คันที่สอง ${n(q)}%`, free: 'รถสองคันไม่เกี่ยวกัน', miss: 'สตาร์ตไม่ติด', none: 'สตาร์ตไม่ติดทั้งคู่', both: 'สตาร์ตติดทั้งคู่', only: ['ติดแค่คันแรก', 'ติดแค่คันที่สอง'], ask: ['จะมีรถสตาร์ตติดอย่างน้อย 1 คัน', 'รถจะสตาร์ตติดทั้งสองคัน', 'รถจะสตาร์ตไม่ติดเลยสักคัน', 'รถจะสตาร์ตติดคันเดียวเท่านั้น'] },
      { facts: `${A}มีโอกาสสอบผ่าน ${n(p)}% ${B}มีโอกาสสอบผ่าน ${n(q)}%`, free: 'ผลสอบของสองคนไม่เกี่ยวกัน', miss: 'สอบไม่ผ่าน', none: 'สอบไม่ผ่านทั้งคู่', both: 'สอบผ่านทั้งคู่', only: [`${A}ผ่านคนเดียว`, `${B}ผ่านคนเดียว`], ask: ['จะมีคนสอบผ่านอย่างน้อย 1 คน', 'จะสอบผ่านทั้งสองคน', 'จะไม่มีใครสอบผ่านเลย', 'จะสอบผ่านคนเดียวเท่านั้น'] },
      { facts: `เมล็ดพันธุ์ชนิดแรกงอก ${n(p)}% ชนิดที่สองงอก ${n(q)}%`, free: 'ปลูกชนิดละ 1 เมล็ด การงอกไม่เกี่ยวกัน', miss: 'ไม่งอก', none: 'ไม่งอกเลย', both: 'งอกทั้งคู่', only: ['งอกแค่ชนิดแรก', 'งอกแค่ชนิดที่สอง'], ask: ['จะงอกอย่างน้อย 1 เมล็ด', 'จะงอกทั้งสองเมล็ด', 'จะไม่งอกเลยสักเมล็ด', 'จะงอกเมล็ดเดียวเท่านั้น'] },
    ]);
    need(!/สตาร์ต|เมล็ด/.test(t.facts) || Math.min(p, q) >= 50); // an office keeps a car that mostly starts, a farmer sows seed that mostly comes up
    const form = r.pick(['least', 'least', 'least', 'both', 'none', 'one', 'one'] as const), [one, two] = [(p * Q) / 100, (P * q) / 100], value = form === 'least' ? some : form === 'both' ? yes : form === 'none' ? no : one + two;
    need(Number.isInteger(value));
    const pc = (v: number, why: () => string): Slip[] => (Number.isInteger(v) ? percentOdds(v / 100, why) : []), product = (a: number, b: number, off: number): string => `${n(a)} × ${n(b)} = ${n(a * b)} หาร 100 ได้ ${n(off)}%`, misses = `${t.miss} 100 − ${n(p)} = ${n(P)}% และ 100 − ${n(q)} = ${n(Q)}%`;
    const small = Math.min(p, q), mean = (a: number, b: number): Slip[] => pc((a + b) / 2, () => `เอา ${n(a)} กับ ${n(b)} มาเฉลี่ยกัน โอกาสของสองอย่างเอามาเฉลี่ยไม่ได้`), slid = (a: number, b: number): Slip[] => pc((a * b) / 1000, () => `${n(a)} × ${n(b)} = ${n(a * b)} ต้องหาร 100 ไม่ใช่ 1,000`);
    const atLeast = pc(some, () => `นี่คือโอกาสที่${t.ask[0] ?? ''} รวมตอนที่ได้อย่างเดียวด้วย`), never = pc(no, () => `นี่คือโอกาสที่${t.none}`), always = pc(yes, () => `นี่คือโอกาสที่${t.both}`);
    const base = { value, show: inPercent, apart: 2, stem: `${t.facts} ${t.free} โอกาสที่${t.ask[['least', 'both', 'none', 'one'].indexOf(form)] ?? ''}เป็นเท่าใด` };
    if (form === 'both' || form === 'none') {
      const [a, b] = form === 'both' ? [p, q] : [P, Q];
      return {
        ...base, pattern: 'math.chance-free-all', slips: [...pc(a + b, () => `เอา ${n(a)} บวก ${n(b)} ต้องเกิดทั้งสองอย่างจึงต้องคูณ`), ...mean(a, b), ...slid(a, b), ...atLeast, ...(form === 'both' ? never : always), ...pc(Math.min(a, b), () => `ใช้แค่ ${n(Math.min(a, b))}% ยังไม่ได้คูณกับอีกตัว ${n(Math.max(a, b))}%`), ...pc(100 - value, () => `ได้ ${n(value)}% แล้วเอาไปลบออกจาก 100 อีก ไม่ต้องลบ`), ...pc(value / 2, () => `ได้ ${n(value)}% แล้วหารสองอีก เพราะเห็นว่ามีสองอย่าง แต่คูณแล้วจบเลย`), ...pc(Math.abs(a - b), () => `เอา ${n(Math.max(a, b))} ลบ ${n(Math.min(a, b))} ต้องเกิดทั้งสองอย่างจึงต้องคูณ`)],
        steps: [form === 'none' ? misses : `ต้องเกิดทั้งสองอย่าง จึงเอา ${n(a)}% คูณ ${n(b)}%`, `${form === 'both' ? t.both : t.none} ${product(a, b, value)}`], trap: 'ต้องเกิดทั้งสองอย่าง ให้เอาโอกาสมาคูณกัน', check: form === 'both' ? close(p + q - some, value) : close(100 - p - q + yes, value),
      };
    }
    if (form === 'one') return {
      ...base, pattern: 'math.chance-free-one', slips: [...pc(one, () => `คิดทางเดียว คือ${t.only[0] ?? ''} ยังขาด${t.only[1] ?? ''}อีก ${n(two)}%`), ...pc(two, () => `คิดทางเดียว คือ${t.only[1] ?? ''} ยังขาด${t.only[0] ?? ''}อีก ${n(one)}%`), ...atLeast, ...always, ...never, ...pc(p + q, () => `เอา ${n(p)} บวก ${n(q)} ยังรวมตอนที่${t.both}อยู่ด้วย`), ...mean(p, q)],
      steps: [misses, `${t.only[0] ?? ''} ${product(p, Q, one)}`, `${t.only[1] ?? ''} ${product(P, q, two)}`, `ได้ทางใดทางหนึ่งก็นับ จึงบวก ${n(one)} + ${n(two)} = ${n(value)}%`], trap: 'ได้อย่างเดียวมีสองทาง คิดให้ครบแล้วบวกกัน', check: close(some - yes, value),
    };
    return {
      ...base, pattern: 'math.chance-free',
      slips: [...pc(p + q, () => `เอา ${n(p)} บวก ${n(q)} ตอนที่เกิดทั้งคู่จึงถูกนับสองครั้ง`), ...pc(no, () => `นี่คือโอกาสที่${t.none} ต้องเอาไปลบออกจาก 100`), ...pc(yes, () => `นี่คือโอกาสที่${t.both} แต่ "อย่างน้อย 1" นับตอนที่ได้อย่างเดียวด้วย`), ...mean(p, q), ...pc(p + q - small, () => `ใช้แค่ ${n(p + q - small)}% ยังไม่ได้คิดอีกตัว ${n(small)}%`), ...pc(100 - yes, () => `เอา ${n(yes)}% ที่${t.both}ไปลบออกจาก 100 ต้องเอา ${n(no)}% ที่${t.none}ไปลบ`), ...subSlips(100, no).filter((z) => z.value < 100), ...pc(100 - no / 10, () => `${n(P)} × ${n(Q)} = ${n(P * Q)} หาร 1,000 ได้ ${n(no / 10)}% ที่ถูกคือหาร 100 ได้ ${n(no)}%`), ...pc(small, () => `ใช้แค่ ${n(small)}% ยังไม่ได้คิดอีกตัว ${n(p + q - small)}%`)].filter((z) => Number.isInteger(z.value)),
      steps: [misses, `${t.none} ${product(P, Q, no)}`, `อย่างน้อย 1 คือ 100 − ${n(no)} = ${n(value)}%`], trap: 'อย่างน้อย 1 คิดจากตอนที่ไม่เกิดเลย แล้วเอาไปลบออกจาก 100%', check: close(p + q - yes, value),
    };
  }
  if (kind === 'dice') {
    const pairs = FACES.flatMap((a) => FACES.map((b) => [a, b] as const)), twice = r.chance(0.5), Z = twice ? 'ครั้ง' : 'ลูก', e0 = r.pick(PAIR_EVENTS), e = { say: e0.say(Z), hit: e0.hit }, near = e0.near === undefined ? 0 : pairs.filter(([a, b]) => e0.near?.(a, b)).length,
      hits = pairs.filter(([a, b]) => e.hit(a, b)), h = hits.length, kindsOf = new Set(hits.map((p) => [...p].sort().join(''))).size, long = h > 6, byFirst = FACES.map((a) => pairs.filter((p) => p[0] === a && e.hit(p[0], p[1])).length);
    return {
      pattern: 'math.chance-dice', ...fraction(h, 36), stem: `${twice ? 'ทอดลูกเต๋าลูกหนึ่งสองครั้ง' : 'ทอดลูกเต๋าสองลูกพร้อมกัน'} โอกาสที่จะได้${e.say} คือเท่าใด`,
      slips: [...(e0.note === undefined ? [] : odds(near, 36, e0.note.replace('ฝั่ง', Z))), ...(kindsOf !== h ? odds(kindsOf, 36, `นับคู่ที่สลับกันเป็นแบบเดียว เช่น (${hits.filter(([a, b]) => a !== b).slice(0, 1).map(([a, b]) => `${n(a)}, ${n(b)}) กับ (${n(b)}, ${n(a)}`).join('')}) ต้องนับเป็นสองแบบ`) : []), ...odds(h, 12, 'เอา 6 บวก 6 เป็น 12 แบบ แต่สองลูกออกได้ 6 × 6 = 36 แบบ'), ...odds(36 - h, 36, 'นี่คือโอกาสที่จะไม่ได้ตามที่ถาม'), ...(h < 6 ? odds(h, 6, `เอา ${n(h)} หาร 6 เหมือนทอดลูกเดียว สองลูกออกได้ 36 แบบ`) : []), ...odds(1, 6, '1/6 คิดเหมือนทอดลูกเดียวแล้วต้องได้แต้มเดียว'), ...odds(1, 11, 'คิดว่าผลรวมตั้งแต่ 2 ถึง 12 มีโอกาสเท่ากัน แต่แต่ละผลรวมมีจำนวนแบบไม่เท่ากัน').filter(() => e.say.startsWith('ผลรวมของแต้มเป็น')), ...odds(1, 36, 'นับแค่แบบเดียว')],
      steps: [`ทอดสอง${Z}ออกได้ 6 × 6 = 36 แบบ`, long ? `ไล่${Z}แรกตั้งแต่ 1 ถึง 6 ได้แบบที่ต้องการ ${byFirst.map(n).join(' + ')} = ${n(h)} แบบ` : `แบบที่ต้องการคือ ${hits.map(([a, b]) => `(${n(a)}, ${n(b)})`).join(' ')} รวม ${n(h)} แบบ`, `โอกาส = ${n(h)}/36${cut(h, 36)}`], trap: `(1, 2) กับ (2, 1) นับเป็นสองแบบ เพราะ${Z}แรกกับ${Z}ที่สองออกไม่เหมือนกัน`, check: add(byFirst) === h,
    };
  }
  // The chance is known; a number of things is wanted.
  const q = r.int(3, 8), p = r.int(1, q - 1), one = r.int(2, 8), all = q * one, X2 = p * one, rest = all - X2; need(gcd(p, q) === 1 && rest !== X2 && all <= 60); const rare = ['รางวัลใหญ่', 'รางวัลเล็ก', 'ใบเปล่า', 'หลอดเสีย', 'หลอดดี'], [i, j] = [rare.indexOf(X), rare.indexOf(Y)]; need(i < 0 || (kind === 'more' ? X !== 'หลอดเสีย' : i < j === X2 < rest)); // nobody adds broken bulbs
  const told = `โอกาสที่จะ${s.got(X)}เป็น ${n(p)}/${n(q)}`, form = kind === 'more' ? kind : r.pick(['all', 'rest', 'part'] as const), show = inUnit(s.unit), base = { pattern: 'math.chance-back', show };
  if (form === 'more') {
    const extra = r.int(2, 12), now = r.int(2, 12), others = r.int(3, 15), goal = now + extra, g = gcd(goal, goal + others); need(g > 1 && (goal + others) / g <= 5 && now !== extra);
    const [a, b] = [goal / g, (goal + others) / g];
    return {
      ...base, value: extra, stem: `${s.place} ${X} ${n(now)} ${s.unit} ${Y} ${n(others)} ${s.unit} ต้องเพิ่ม${X}อีกกี่${s.unit}จึงจะทำให้โอกาสที่จะ${s.got(X)}เป็น ${n(a)}/${n(b)} เมื่อ${s.act('1')}`,
      slips: whole([goal, () => `นี่คือ${X}ทั้งหมดหลังเพิ่ม ต้องลบ ${n(now)} ที่มีอยู่แล้ว`], [((now + others) * a) / b - now, () => `คิดจากทั้งหมดเดิม ${n(now + others)} ${s.unit} แต่พอเพิ่ม${X} ทั้งหมดก็เพิ่มด้วย`], [g, () => `${n(g)} ${s.unit}คือ 1 ส่วน ยังไม่ใช่จำนวนที่ต้องเพิ่ม`], [goal + now, () => `${X}ต้องมี ${n(goal)} มีอยู่แล้ว ${n(now)} ต้องลบ ไม่ใช่บวก`], [a * 2 === b ? NaN : others - now, () => `ทำให้สองแบบมีเท่ากัน แบบนั้นโอกาสจะเป็น 1/2`], [goal + others, () => `${n(goal)} + ${n(others)} = ${n(goal + others)} คือทั้งหมดหลังเพิ่ม`], [(others * a) / b, () => `คิด ${n(a)}/${n(b)} ของ${Y} ${n(others)} ${s.unit} แต่ ${n(a)}/${n(b)} ต้องคิดจากทั้งหมด`]),
      steps: [`โอกาสที่จะได้${Y}ต้องเป็น ${n(b - a)}/${n(b)} และ${Y}มี ${n(others)} ${s.unit}เท่าเดิม`, `1 ส่วนคือ ${n(others)} ÷ ${n(b - a)} = ${n(g)} ${s.unit} ${X}ต้องมี ${n(a)} ส่วน คือ ${n(goal)} ${s.unit}`, `ต้องเพิ่ม ${n(goal)} − ${n(now)} = ${n(extra)} ${s.unit}`], trap: `เพิ่ม${X}แล้ว จำนวนทั้งหมดเพิ่มด้วย ให้ยึด${Y}ที่ไม่เปลี่ยน`, check: close((now + extra) / (now + extra + others), a / b),
    };
  }
  const opened = `${s.place}${X}กับ${Y} ${s.act('1')} ${told}`;
  const oneStep = (v: number, part: number): string => part === 1 ? `${X}มี ${n(v)} ${s.unit} 1 ส่วนจึงเท่ากับ ${n(one)} ${s.unit}` : `${n(v)} ${s.unit}คือ ${n(part)} ส่วน 1 ส่วน = ${n(v)} ÷ ${n(part)} = ${n(one)} ${s.unit}`;
  if (form === 'all') return {
    ...base, value: all, stem: `${opened} ถ้ามี${X} ${n(X2)} ${s.unit} มีทั้งหมดกี่${s.unit}`,
    slips: whole([rest, () => `นี่คือจำนวน${Y} โจทย์ถามทั้งหมด`], [p === 1 ? NaN : X2 * q, () => `คูณ ${n(q)} แล้วลืมหารด้วย ${n(p)}`], [X2 + q, () => `เอา ${n(q)} มาบวก ต้องคิดเป็นส่วน`], [all + one, () => `คิดเป็น ${n(q + 1)} ส่วน แต่ทั้งหมดคือ ${n(q)} ส่วน`], [all - one, () => `คิดเป็น ${n(q - 1)} ส่วน แต่ทั้งหมดคือ ${n(q)} ส่วน`], [all + X2, () => `บวก${X} ${n(X2)} ${s.unit}ซ้ำอีกครั้ง`]),
    steps: [`${n(p)}/${n(q)} แปลว่าทั้งหมด ${n(q)} ส่วน เป็น${X} ${n(p)} ส่วน`, oneStep(X2, p), `ทั้งหมด ${n(one)} × ${n(q)} = ${n(all)} ${s.unit}`], trap: 'ตัวล่างของโอกาสคือทั้งหมด ไม่ใช่อีกแบบหนึ่ง', check: close(X2 / all, p / q),
  };
  if (form === 'rest') return {
    ...base, value: rest, stem: `${opened} ถ้ามี${X} ${n(X2)} ${s.unit} มี${Y}กี่${s.unit}`,
    slips: whole([all, () => `นี่คือทั้งหมด ต้องลบ${X}ออก`], [(X2 * q) / (q - p), () => `คิดว่าตัวล่าง ${n(q)} เป็นส่วนของ${Y} ที่จริง ${n(q)} คือทั้งหมด`], [q - p === 1 ? NaN : one, () => `นี่คือ 1 ส่วน แต่${Y}มี ${n(q - p)} ส่วน`], [rest + one, () => `คิด${Y}เป็น ${n(q - p + 1)} ส่วน ที่จริง ${n(q)} − ${n(p)} = ${n(q - p)} ส่วน`], [rest - one, () => `คิด${Y}เป็น ${n(q - p - 1)} ส่วน ที่จริง ${n(q)} − ${n(p)} = ${n(q - p)} ส่วน`], [X2, () => `นี่คือจำนวน${X}ที่โจทย์บอกมาแล้ว`]),
    steps: [`ทั้งหมด ${n(q)} ส่วน เป็น${X} ${n(p)} ส่วน จึงเป็น${Y} ${n(q - p)} ส่วน`, oneStep(X2, p), q - p === 1 ? `${Y} 1 ส่วนจึงมี ${n(rest)} ${s.unit}` : `${Y} ${n(one)} × ${n(q - p)} = ${n(rest)} ${s.unit}`], trap: 'ตัวล่างของโอกาสคือทั้งหมด ไม่ใช่อีกแบบหนึ่ง', check: close(X2 / (X2 + rest), p / q),
  };
  return {
    ...base, value: rest, stem: `${opened} ถ้ามีทั้งหมด ${n(all)} ${s.unit} มี${Y}กี่${s.unit}`,
    slips: whole([X2, () => `นี่คือจำนวน${X} โจทย์ถาม${Y}`], [q - p === 1 ? NaN : one, () => `นี่คือ 1 ส่วน แต่${Y}มี ${n(q - p)} ส่วน`], [all - p, () => `เอา ${n(p)} ไปลบตรง ๆ ต้องคิดเป็น ${n(p)} ส่วนจาก ${n(q)} ส่วน`], [all - q, () => `เอา ${n(q)} ไปลบตรง ๆ ต้องคิดเป็นส่วน`], [rest + one, () => `คิด${Y}เป็น ${n(q - p + 1)} ส่วน ที่จริง ${n(q)} − ${n(p)} = ${n(q - p)} ส่วน`]),
    steps: [`${X} ${n(p)}/${n(q)} ของ ${n(all)} = ${n(X2)} ${s.unit}`, `${Y} ${n(all)} − ${n(X2)} = ${n(rest)} ${s.unit}`], trap: `โจทย์บอกโอกาสของ${X} แต่ถามจำนวน${Y}`, check: close(1 - rest / all, p / q),
  };
}, ['chance-one', 'chance-not', 'chance-die', 'chance-coin', 'chance-coin-die', 'chance-number', 'chance-two', 'chance-two-back', 'chance-least', 'chance-free', 'chance-free-all', 'chance-free-one', 'chance-dice', 'chance-back']);

// ---------------------------------------------------------------- shapes

const M = 'เมตร', M2 = 'ตารางเมตร', M3 = 'ลูกบาศก์เมตร', PI = 'กำหนดให้ π เท่ากับ 22/7', PI314 = 'กำหนดให้ π เท่ากับ 3.14';
/** Counts 1 by 1 squares, as the second route to an area of whole sides. */
const squares = (w: number, l: number): number => range(1, w).reduce((sum) => sum + range(1, l).length, 0);
const PLOTS = ['สนามหญ้ารูปสี่เหลี่ยมผืนผ้า', 'ที่ดินรูปสี่เหลี่ยมผืนผ้า', 'ลานจอดรถรูปสี่เหลี่ยมผืนผ้า', 'แปลงผักรูปสี่เหลี่ยมผืนผ้า', 'บ่อปลารูปสี่เหลี่ยมผืนผ้า'] as const;

const shape = numberTemplate('math.shape', [2, 3], (level) => (level === 2 ? (['area', 'tile-cost', 'triangle', 'edge', 'fence', 'circle', 'round', 'box'] as const) : (['path', 'path', 'inner', 'right', 'right', 'leg', 'fill', 'pack', 'side', 'half', 'compare', 'ring', 'turns'] as const)), (r, level, kind): Problem => {
  const w = r.int(3, level === 2 ? 20 : 30), l = w + r.int(1, 15), place = r.pick(PLOTS.filter((p) => w >= (p.startsWith('ที่ดิน') ? 8 : p.startsWith('ลานจอดรถ') ? 6 : 3))), area = w * l, edge = 2 * (w + l), told = `${place}กว้าง ${n(w)} ${M} ยาว ${n(l)} ${M}`;
  const isEdge = `นี่คือความยาวรอบรูป 2 × (${n(w)} + ${n(l)}) โจทย์ถามพื้นที่`, isArea = `นี่คือพื้นที่ ${n(w)} × ${n(l)} โจทย์ถามความยาวรอบ`;
  if (kind === 'area') {
    const back = r.chance(0.4);
    if (back) return {
      pattern: 'math.shape-area', value: l, show: inUnit(M), stem: `${place}มีพื้นที่ ${n(area)} ${M2} กว้าง ${n(w)} ${M} ยาวกี่${M}`,
      slips: whole([area / 2 - w, () => `เอา ${n(area)} หารสองแล้วลบ ${n(w)} แบบนั้นใช้กับความยาวรอบรูป`], [area - w, () => `เอา ${n(w)} ไปลบ ต้องหาร เพราะพื้นที่มาจากการคูณ`], [l / 2, () => `ได้ ${n(l)} แล้วหารสองอีก แบบนั้นใช้กับสามเหลี่ยม`], [w + l, () => `${n(w)} + ${n(l)} = ${n(w + l)} คือกว้างบวกยาว โจทย์ถามด้านยาว`], [area / 4, () => `เอา ${n(area)} หารสี่ด้าน แต่พื้นที่ไม่ได้มาจากการบวกด้าน`], [2 * l, () => `${n(area)} ÷ ${n(w)} = ${n(l)} ก็พอแล้ว ไม่ต้องคูณ 2 อีก`], [l - w, () => `นี่คือด้านยาวลบด้านกว้าง`]),
      steps: [`พื้นที่ = กว้าง × ยาว จึงได้ ${n(w)} × ยาว = ${n(area)}`, `ยาว = ${n(area)} ÷ ${n(w)} = ${n(l)} ${M}`], trap: 'รู้พื้นที่กับด้านหนึ่ง หาอีกด้านด้วยการหาร', check: squares(w, l) === area,
    };
    return {
      pattern: 'math.shape-area', value: area, show: inUnit(M2), stem: r.pick([`${told} มีพื้นที่กี่${M2}`, `ห้องประชุมกว้าง ${n(w)} ${M} ยาว ${n(l)} ${M} ปูพรมเต็มพื้น ต้องใช้พรมกี่${M2}`, ...(w <= 6 ? [`ผนังสูง ${n(w)} ${M} ยาว ${n(l)} ${M} ทาสีเต็มผนัง ต้องทาสีกี่${M2}`] : [])]),
      slips: whole([edge, () => isEdge], [w + l, () => `เอา ${n(w)} บวก ${n(l)} พื้นที่ต้องคูณ`], [area / 2, () => `${n(w)} × ${n(l)} = ${n(area)} แล้วหารสองอีก แบบนั้นใช้กับสามเหลี่ยม`], [2 * area, () => `${n(w)} × ${n(l)} = ${n(area)} แล้วคูณ 2 อีก ตัว 2 ใช้ตอนหาความยาวรอบรูป`], [l * l, () => `เอาด้านยาวคูณด้านยาว ต้องคูณด้วยด้านกว้าง ${n(w)}`], [w * w, () => `เอาด้านกว้างคูณด้านกว้าง ต้องคูณด้วยด้านยาว ${n(l)}`]),
      steps: ['พื้นที่สี่เหลี่ยม = ด้านหนึ่ง × อีกด้านหนึ่ง', `${n(w)} × ${n(l)} = ${n(area)} ${M2}`], trap: 'พื้นที่ใช้คูณ ความยาวรอบรูปใช้บวก', check: squares(w, l) === area,
    };
  }
  if (kind === 'tile-cost') {
    const t = r.pick([{ who: 'ปูกระเบื้องพื้นห้อง', each: [8, 30] }, { who: 'ปูหญ้าสนาม', each: [3, 9] }, { who: 'เทพื้นลานจอดรถ', each: [20, 40] }, { who: 'ทาสีผนัง', each: [4, 12] }] as const), each = r.int(t.each[0], t.each[1]) * 10, cost = area * each;
    need(w <= 12 && l <= 20 && area % 10 === 0);
    return {
      pattern: 'math.shape-area', value: cost, show: inUnit('บาท'), stem: `${t.who}ขนาด ${n(w)} × ${n(l)} ${M} ค่าจ้าง${M2}ละ ${n(each)} บาท ต้องจ่ายกี่บาท`,
      slips: whole([edge * each, () => `ใช้ความยาวรอบรูป ${n(edge)} ${M} แต่ค่าจ้างคิดจากพื้นที่`], [(w + l) * each, () => `เอา ${n(w)} บวก ${n(l)} พื้นที่ต้องคูณ`], [cost / 10, () => `ใส่ศูนย์ขาดไป 1 ตัว`], [cost / 2, () => `ได้ ${n(cost)} แล้วหารสองอีก สี่เหลี่ยมไม่ต้องหารสอง`], [2 * cost, () => 'คูณ 2 ด้วย ตัว 2 ใช้ตอนหาความยาวรอบรูป ไม่ใช่พื้นที่'], [l * l * each, () => `คิดพื้นที่เป็น ${n(l)} × ${n(l)} ต้องคูณด้วยด้านกว้าง ${n(w)}`]),
      steps: [`พื้นที่ ${n(w)} × ${n(l)} = ${n(area)} ${M2}`, `ค่าจ้าง ${n(area)} × ${n(each)} = ${n(cost)} บาท`], trap: `ราคาคิดต่อ${M2} จึงต้องหาพื้นที่ก่อน`, check: close(cost / each / l, w),
    };
  }
  if (kind === 'triangle') {
    const t = r.pick([{ what: 'ที่ดินรูปสามเหลี่ยม', u: M, base: [8, 30], high: [6, 24] }, { what: 'ธงรูปสามเหลี่ยม', u: 'เซนติเมตร', base: [10, 30], high: [8, 24] }, { what: 'ป้ายเตือนรูปสามเหลี่ยม', u: 'เซนติเมตร', base: [24, 36], high: [20, 30] }, { what: 'หน้าจั่วบ้านรูปสามเหลี่ยม', u: M, base: [7, 14], high: [3, 6] }] as const), base = r.int(t.base[0], t.base[1]), high = r.int(t.high[0], t.high[1]), v = (base * high) / 2, U = `ตาราง${t.u}`; need(Number.isInteger(v) && base !== high && v > 12);
    const way = r.pick(['area', 'area', 'slant', 'cost', 'high', 'base'] as const);
    if (way === 'base') return {
      pattern: 'math.shape-triangle', value: base, show: inUnit(t.u), stem: `${t.what}มีพื้นที่ ${n(v)} ${U} สูง ${n(high)} ${t.u} ฐานยาวกี่${t.u}`,
      slips: whole([v / high, () => `${n(v)} ÷ ${n(high)} = ${n(v / high)} ลืมคูณ 2 พื้นที่สามเหลี่ยมหารสองมาแล้ว`], [2 * base, () => `${n(2 * v)} × 2 = ${n(4 * v)} คูณ 2 เกินไปหนึ่งครั้ง`], [v - high, () => `เอา ${n(high)} ไปลบจาก ${n(v)} ต้องหาร`], [2 * v - high, () => `${n(v)} × 2 = ${n(2 * v)} แล้วเอา ${n(high)} ไปลบ ต้องหาร`], [base + high, () => `${n(base)} + ${n(high)} = ${n(base + high)} คือฐานบวกสูง`], [v / 2, () => `เอา ${n(v)} หารสอง ต้องคูณสองแล้วหารด้วยความสูง ${n(high)}`], [base / 4, () => `เอา ${n(v)} หารสองก่อนแล้วหาร ${n(high)} ต้องคูณสอง ไม่ใช่หารสอง`]),
      steps: [`ฐาน × สูง ÷ 2 = ${n(v)} จึงได้ ฐาน × สูง = ${n(v)} × 2 = ${n(2 * v)}`, `ฐาน = ${n(2 * v)} ÷ ${n(high)} = ${n(base)} ${t.u}`], trap: 'ย้อนจากพื้นที่สามเหลี่ยม ต้องคูณ 2 ก่อนหาร', check: squares(base, high) / 2 === v,
    };
    if (way === 'cost') {
      const [what, act, low, top, fee] = r.pick([['ที่ดินรูปสามเหลี่ยม', 'ค่าปูหญ้า', 8, 20, [30, 40, 50, 60, 80]], ['ลานรูปสามเหลี่ยม', 'ค่าเทปูน', 6, 16, [200, 250, 300, 400]], ['แปลงดอกไม้รูปสามเหลี่ยม', 'ค่าดินปลูก', 4, 10, [20, 30, 40, 50]]] as const), foot = r.int(low, top), tall = r.int(Math.ceil(foot / 2), foot - 1), flat = (foot * tall) / 2, each = r.pick(fee), pay = flat * each; need(Number.isInteger(flat));
      return {
        pattern: 'math.shape-triangle', value: pay, show: inUnit('บาท'), stem: `${what}ฐานยาว ${n(foot)} ${M} สูง ${n(tall)} ${M} ${act}${M2}ละ ${n(each)} บาท ต้องจ่ายทั้งหมดกี่บาท`,
        slips: whole([2 * pay, () => `ลืมหารสอง ใช้ ${n(foot)} × ${n(tall)} = ${n(2 * flat)} ซึ่งเป็นพื้นที่สี่เหลี่ยม`], [(foot + tall) * each, () => `เอา ${n(foot)} + ${n(tall)} = ${n(foot + tall)} ไปคูณราคา แต่พื้นที่ต้องคูณกัน`], [pay / 2, () => `หารสองเกินไปหนึ่งครั้ง พื้นที่คือ ${n(flat)} ${M2}`], [pay / 10, () => `${n(flat)} × ${n(each)} = ${n(pay)} ใส่ศูนย์ขาดไป 1 ตัว`], [pay * 10, () => `${n(flat)} × ${n(each)} = ${n(pay)} ใส่ศูนย์เกินมา 1 ตัว`], [((foot * foot) / 2) * each, () => `เอาฐาน ${n(foot)} คูณฐาน ต้องคูณกับความสูง ${n(tall)}`], [((tall * tall) / 2) * each, () => `เอาความสูง ${n(tall)} คูณความสูง ต้องคูณกับฐาน ${n(foot)}`]),
        steps: [`พื้นที่ ${n(foot)} × ${n(tall)} ÷ 2 = ${n(2 * flat)} ÷ 2 = ${n(flat)} ${M2}`, `${act} ${n(flat)} × ${n(each)} = ${n(pay)} บาท`], trap: 'สามเหลี่ยมเป็นครึ่งหนึ่งของสี่เหลี่ยม ต้องหารสองก่อนคูณราคา', check: (squares(foot, tall) * each) / 2 === pay,
      };
    }
    if (way === 'slant') {
      const flag = r.pick([{ what: 'ธงรูปสามเหลี่ยม', u: 'เซนติเมตร', size: 10 }, { what: 'ป้ายรูปสามเหลี่ยม', u: 'เซนติเมตร', size: 10 }, { what: 'ที่ดินรูปสามเหลี่ยม', u: M, size: 6 }, { what: 'ผ้าใบรูปสามเหลี่ยม', u: M, size: 3 }] as const);
      // Two equal slanting sides: half the base, the height and the side make a triangle the learner knows.
      const [half, tall, side] = r.pick([[3, 4, 5], [4, 3, 5], [5, 12, 13], [12, 5, 13], [6, 8, 10], [8, 6, 10], [8, 15, 17], [15, 8, 17], [9, 12, 15], [12, 9, 15], [12, 16, 20], [16, 12, 20], [7, 24, 25], [15, 20, 25], [20, 15, 25]] as const), foot = 2 * half, flat = half * tall, unit2 = `ตาราง${flag.u}`; need(foot >= flag.size && (flag.u !== M || foot <= 24) && (!flag.what.startsWith('ผ้าใบ') || (foot <= 12 && tall <= 8)));
      return {
        pattern: 'math.shape-triangle', value: flat, show: inUnit(unit2), stem: `${flag.what}ฐานยาว ${n(foot)} ${flag.u} สูง ${n(tall)} ${flag.u} ด้านเอียงสองด้านยาวด้านละ ${n(side)} ${flag.u} มีพื้นที่กี่${unit2}`,
        slips: whole([(foot * side) / 2, () => `เอาฐาน ${n(foot)} คูณด้านเอียง ${n(side)} ต้องคูณความสูง ${n(tall)}`], [2 * flat, () => `ลืมหารสอง ${n(foot)} × ${n(tall)} เป็นพื้นที่สี่เหลี่ยม`], [foot + 2 * side, () => `${n(foot)} + ${n(side)} + ${n(side)} = ${n(foot + 2 * side)} คือความยาวรอบรูป`], [(side * tall) / 2, () => `เอาด้านเอียง ${n(side)} คูณความสูง ต้องใช้ฐาน ${n(foot)}`], [flat / 2, () => `ได้ ${n(flat)} แล้วหารสองอีก หารแค่ครั้งเดียวพอ`], [foot + tall, () => `เอาฐาน ${n(foot)} บวกสูง ${n(tall)} พื้นที่ต้องคูณ`], [foot * side, () => `${n(foot)} × ${n(side)} เอาฐานคูณด้านเอียง และลืมหารสองด้วย`]),
        steps: [`ใช้ฐานกับความสูงเท่านั้น ด้านเอียง ${n(side)} ไม่ต้องใช้`, `${n(foot)} × ${n(tall)} ÷ 2 = ${n(2 * flat)} ÷ 2 = ${n(flat)} ${unit2}`], trap: 'ความสูงคือเส้นที่ตั้งฉากกับฐาน ไม่ใช่ด้านเอียง', check: squares(foot, tall) / 2 === flat && half * half + tall * tall === side * side,
      };
    }
    if (way === 'high') return {
      pattern: 'math.shape-triangle', value: high, show: inUnit(t.u), stem: `${t.what}มีพื้นที่ ${n(v)} ${U} ฐานยาว ${n(base)} ${t.u} สูงกี่${t.u}`,
      slips: whole([v / base, () => `เอา ${n(v)} หาร ${n(base)} แล้วลืมคูณ 2 พื้นที่สามเหลี่ยมหารสองมาแล้ว`], [2 * high, () => 'คูณ 2 เกินไปหนึ่งครั้ง'], [v - base, () => `เอา ${n(base)} ไปลบจาก ${n(v)} ต้องหาร`], [2 * v - base, () => `${n(v)} × 2 = ${n(2 * v)} แล้วเอา ${n(base)} ไปลบ ต้องหาร`], [base + high, () => `${n(base)} + ${n(high)} = ${n(base + high)} คือฐานบวกสูง`], [v / 2, () => `เอา ${n(v)} หารสอง ต้องคูณสองแล้วหารด้วยฐาน ${n(base)}`], [high / 4, () => `เอา ${n(v)} หารสองก่อนแล้วหาร ${n(base)} ต้องคูณสอง ไม่ใช่หารสอง`]),
      steps: [`ฐาน × สูง ÷ 2 = ${n(v)} จึงได้ ฐาน × สูง = ${n(v)} × 2 = ${n(2 * v)}`, `สูง = ${n(2 * v)} ÷ ${n(base)} = ${n(high)} ${t.u}`], trap: 'ย้อนจากพื้นที่สามเหลี่ยม ต้องคูณ 2 ก่อนหาร', check: squares(base, high) / 2 === v,
    };
    return {
      pattern: 'math.shape-triangle', value: v, show: inUnit(U), stem: `${t.what}ฐานยาว ${n(base)} ${t.u} สูง ${n(high)} ${t.u} มีพื้นที่กี่${U}`,
      slips: whole([2 * v, () => `ลืมหารสอง ${n(base)} × ${n(high)} เป็นพื้นที่สี่เหลี่ยม`], [base + high, () => `เอาฐาน ${n(base)} บวกสูง ${n(high)} พื้นที่ต้องคูณ`], [v / 2, () => `ได้ ${n(v)} แล้วหารสองอีกรอบ หารแค่ครั้งเดียวพอ`], [2 * (base + high), () => `คิดเป็นความยาวรอบสี่เหลี่ยม 2 × (${n(base)} + ${n(high)})`], [(base * base) / 2, () => `เอาฐาน ${n(base)} คูณฐาน ต้องคูณกับความสูง ${n(high)}`], [(high * high) / 2, () => `เอาความสูง ${n(high)} คูณความสูง ต้องคูณกับฐาน ${n(base)}`]),
      steps: ['พื้นที่สามเหลี่ยม = ฐาน × สูง ÷ 2', `${n(base)} × ${n(high)} ÷ 2 = ${n(2 * v)} ÷ 2 = ${n(v)} ${U}`], trap: 'สามเหลี่ยมเป็นครึ่งหนึ่งของสี่เหลี่ยม ต้องหารสอง', check: squares(base, high) / 2 === v,
    };
  }
  if (kind === 'edge') {
    const laps = r.int(2, 6), run = r.chance(0.5), v = run ? edge * laps : edge;
    if (!run && r.chance(0.5)) return {
      pattern: 'math.shape-edge', value: l, show: inUnit(M), stem: `${place}วัดความยาวรอบได้ ${n(edge)} ${M} กว้าง ${n(w)} ${M} ยาวกี่${M}`,
      slips: whole([edge - w, () => `${n(edge)} − ${n(w)} ลบด้านกว้างแค่ด้านเดียว แล้วยังไม่ได้หารสอง`], [edge - 2 * w, () => `นี่คือด้านยาวสองด้านรวมกัน ต้องหารสอง`], [edge / 2, () => `นี่คือกว้างบวกยาว ยังไม่ได้ลบ ${n(w)}`], [edge / 4, () => `เอา ${n(edge)} หารสี่ แต่สี่ด้านยาวไม่เท่ากัน`], [edge / w, () => `เอา ${n(edge)} หาร ${n(w)} แบบนั้นใช้กับพื้นที่`], [(edge - w) / 2, () => `(${n(edge)} − ${n(w)}) ÷ 2 ลบด้านกว้างแค่ด้านเดียว แต่มี 2 ด้าน`], [edge / 2 + w, () => `${n(edge)} ÷ 2 = ${n(edge / 2)} แล้วบวก ${n(w)} ต้องลบ`]),
      steps: [`กว้าง + ยาว = ${n(edge)} ÷ 2 = ${n(edge / 2)} ${M}`, `ยาว = ${n(edge / 2)} − ${n(w)} = ${n(l)} ${M}`], trap: 'รอบรูปมีด้านกว้าง 2 ด้าน ด้านยาว 2 ด้าน หารสองก่อนแล้วค่อยลบ', check: w + l + w + l === edge,
    };
    return {
      pattern: 'math.shape-edge', value: v, show: inUnit(M), stem: run ? `${told} ${r.pick(NAMES)}วิ่งรอบ${place.replace('รูปสี่เหลี่ยมผืนผ้า', '')} ${n(laps)} รอบ ได้ระยะทางกี่${M}` : `${told} วัดความยาวโดยรอบได้กี่${M}`,
      slips: whole([run ? area * laps : area, () => (run ? `คิดรอบละ ${n(area)} ซึ่งเป็นพื้นที่ ต้องใช้ความยาวรอบ` : isArea)], [run ? (w + l) * laps : w + l, () => `บวกแค่สองด้าน ต้องครบ 4 ด้าน`], [run ? edge : 2 * edge, () => (run ? `นี่คือรอบเดียว แต่วิ่ง ${n(laps)} รอบ` : `2 × (${n(w)} + ${n(l)}) = ${n(edge)} ครบ 4 ด้านแล้ว ไม่ต้องคูณ 2 อีก`)], [run ? (edge - w) * laps : edge - w, () => `บวกไม่ครบ ขาดด้านกว้าง ${n(w)} ${M}ไป 1 ด้าน`], [run ? (edge - l) * laps : edge - l, () => `บวกไม่ครบ ขาดด้านยาว ${n(l)} ${M}ไป 1 ด้าน`], [run ? NaN : 4 * l, () => `คิดว่าทุกด้านยาว ${n(l)} ${M} แต่ด้านกว้างคือ ${n(w)} ${M}`]),
      steps: [`รอบเดียว 2 × (${n(w)} + ${n(l)}) = ${n(edge)} ${M}`, run ? `${n(laps)} รอบ ${n(edge)} × ${n(laps)} = ${n(v)} ${M}` : `หรือบวกทีละด้าน ${n(w)} + ${n(l)} + ${n(w)} + ${n(l)} = ${n(edge)} ${M}`], trap: 'ความยาวรอบรูปต้องบวกให้ครบ 4 ด้าน', check: v === (w + l + w + l) * (run ? laps : 1),
    };
  }
  if (kind === 'fence') {
    const gate = r.int(2, 4), each = r.int(4, 20) * 10, money = r.chance(0.5), v = money ? edge * each : edge - gate; need(money ? edge % 10 === 0 || each % 100 === 0 : true);
    return money ? {
      pattern: 'math.shape-edge', value: v, show: inUnit('บาท'), stem: `${told} ล้อมรั้วโดยรอบ ค่ารั้ว${M}ละ ${n(each)} บาท ต้องจ่ายกี่บาท`,
      slips: whole([area * each, () => `ใช้พื้นที่ ${n(area)} แต่รั้วคิดตามความยาวรอบ`], [(w + l) * each, () => `${n(w)} + ${n(l)} = ${n(w + l)} คิดรั้วแค่สองด้าน ต้องครบ 4 ด้าน`], [2 * v, () => `รอบรูป ${n(edge)} เมตรครบ 4 ด้านแล้ว ไม่ต้องคูณ 2 อีก`], [(edge - w) * each, () => `ขาดด้านกว้างไป 1 ด้าน`], [(edge - l) * each, () => `ขาดด้านยาวไป 1 ด้าน`], [4 * l * each, () => `คิดว่าทุกด้านยาว ${n(l)} ${M}`]),
      steps: [`ความยาวรอบ 2 × (${n(w)} + ${n(l)}) = ${n(edge)} ${M}`, `ค่ารั้ว ${n(edge)} × ${n(each)} = ${n(v)} บาท`], trap: 'รั้วใช้ความยาวรอบรูป ไม่ใช่พื้นที่', check: close(v / each, w + w + l + l),
    } : {
      pattern: 'math.shape-edge', value: v, show: inUnit(M), stem: `${told} ล้อมรั้วโดยรอบ เว้นทางเข้ากว้าง ${n(gate)} ${M} ไว้ 1 แห่ง ต้องใช้รั้วยาวกี่${M}`,
      slips: whole([edge, () => `ลืมหักทางเข้า ${n(gate)} ${M}`], [edge + gate, () => `เอาทางเข้า ${n(gate)} ${M}ไปบวก ต้องลบ เพราะตรงนั้นไม่มีรั้ว`], [w + l - gate, () => `${n(w)} + ${n(l)} − ${n(gate)} คิดรั้วแค่สองด้าน ต้องครบ 4 ด้าน`], [area - gate, () => `ใช้พื้นที่ ${n(area)} แต่รั้วคิดตามความยาวรอบ`], [edge - 2 * gate, () => `หักทางเข้า ${n(gate)} ${M}สองครั้ง แต่มีแห่งเดียว`], [edge - w - gate, () => `ขาดด้านกว้าง ${n(w)} ${M}ไป 1 ด้าน`]),
      steps: [`ความยาวรอบ 2 × (${n(w)} + ${n(l)}) = ${n(edge)} ${M}`, `หักทางเข้า ${n(edge)} − ${n(gate)} = ${n(v)} ${M}`], trap: 'หาความยาวรอบให้ครบ 4 ด้านก่อน แล้วค่อยหักทางเข้า', check: v + gate === w + w + l + l,
    };
  }
  if (kind === 'circle' || kind === 'round') {
    const what = r.pick([{ t: 'สระน้ำรูปวงกลม', u: M, most: 45, one: 'สระ', laps: 'เดินรอบขอบสระ' }, { t: 'ลานรูปวงกลม', u: M, most: 60, one: 'ลาน', laps: 'วิ่งรอบขอบลาน' }, { t: 'แปลงดอกไม้รูปวงกลม', u: M, most: 25, one: 'แปลง', laps: 'ขึงเชือกรอบแปลง' }, { t: 'โต๊ะกลม', u: 'เซนติเมตร', most: 90, one: 'ตัว', laps: 'ติดเทปรอบขอบโต๊ะ' }, { t: 'ถาดกลม', u: 'เซนติเมตร', most: 35, one: 'ใบ', laps: 'พันเชือกรอบขอบถาด' }, { t: 'ฝาถังกลม', u: 'เซนติเมตร', most: 50, one: 'ฝา', laps: 'พันเทปรอบขอบฝา' }]);
    const seven = r.chance(0.6), radius = r.int(1, 12) * (seven ? 7 : 5), P = seven ? 22 / 7 : 3.14, pi = seven ? PI : 'กำหนดให้ π เท่ากับ 3.14', p = seven ? '22/7' : '3.14', u = what.u, wide = r.chance(0.5), U = `ตาราง${u}`; need(radius <= what.most && (seven || radius >= 10));
    const tidy = (v: number): number => Math.round(v * 100) / 100, full = tidy(P * radius * radius), round = tidy(2 * P * radius), size = wide ? `เส้นผ่านศูนย์กลาง ${n(2 * radius)} ${u}` : `รัศมี ${n(radius)} ${u}`, first = wide ? [`เส้นผ่านศูนย์กลาง ${n(2 * radius)} รัศมีคือครึ่งหนึ่ง = ${n(radius)} ${u}`] : [], rule = `พื้นที่วงกลม = π × รัศมี × รัศมี`, ring = `ความยาวรอบวง = 2 × π × รัศมี`;
    const of = (v: number, why: string): Slip[] => (v > 0 && Number.isInteger(tidy(v) * 2) ? [{ value: tidy(v), why }] : []), area1 = seven ? `${n(radius)} ÷ 7 = ${n(radius / 7)} จึงได้ 22 × ${n(radius / 7)} × ${n(radius)} = ${n(full)} ${U}` : `3.14 × ${n(radius * radius)} = ${n(full)} ${U}`, round1 = seven ? `${n(radius)} ÷ 7 = ${n(radius / 7)} จึงได้ 2 × 22 × ${n(radius / 7)} = ${n(round)} ${u}` : `${n(2 * radius)} × 3.14 = ${n(round)} ${u}`;
    const many = r.int(2, 6), form = kind === 'circle' ? r.pick(['one', 'half', 'many', 'many', 'back'] as const) : r.pick(['one', 'many', 'many', 'back'] as const), base = { pattern: 'math.shape-circle' };
    if (form === 'back') {
      const byArea = kind === 'circle', value = wide ? 2 * radius : radius, ask = wide ? 'เส้นผ่านศูนย์กลางยาว' : 'รัศมียาว', k = byArea ? radius * radius : 2 * radius; need(!byArea || radius <= 35);
      return {
        ...base, value, show: inUnit(u), stem: `${what.t}${byArea ? `มีพื้นที่ ${n(full)} ${U}` : `วัดรอบขอบได้ ${n(round)} ${u}`} ${ask}กี่${u} ${pi}`,
        slips: [...of(wide ? radius : 2 * radius, wide ? `${n(radius)} คือรัศมี โจทย์ถามเส้นผ่านศูนย์กลาง ต้องคูณ 2` : `${n(2 * radius)} คือเส้นผ่านศูนย์กลาง รัศมีเป็นครึ่งหนึ่ง`), ...of(byArea ? k : 4 * radius, byArea ? `${n(k)} คือรัศมี × รัศมี ต้องหาว่าตัวเลขใดคูณตัวเองได้เท่านี้` : `${n(2 * radius)} คือ 2 เท่าของรัศมีแล้ว แต่เอาไปคูณ 2 อีก`), ...of(byArea ? k / 2 : radius / 2, byArea ? `เอา ${n(k)} หารสอง ต้องหาตัวที่คูณตัวเองได้ ${n(k)}` : `${n(2 * radius)} หาร 2 ครั้งเดียวก็ได้รัศมีแล้ว แต่หาร 2 ซ้ำสองครั้ง`), ...of(byArea && wide ? 2 * k : NaN, `เอา ${n(k)} คูณ 2 ต้องหาตัวที่คูณตัวเองได้ ${n(k)} ก่อน`), ...of(byArea ? NaN : round / 2, `เอา ${n(round)} หาร 2 เลย ลืมหารด้วย ${p}`)],
        steps: [byArea ? rule : ring, byArea ? `รัศมี × รัศมี = ${n(full)} ÷ ${p} = ${n(k)}` : `2 × รัศมี = ${n(round)} ÷ ${p} = ${n(2 * radius)}`, byArea ? `${n(radius)} × ${n(radius)} = ${n(k)} รัศมีจึงเป็น ${n(radius)} ${u}${wide ? ` เส้นผ่านศูนย์กลาง ${n(2 * radius)} ${u}` : ''}` : wide ? `2 × รัศมี คือเส้นผ่านศูนย์กลาง ${n(2 * radius)} ${u}` : `รัศมี ${n(2 * radius)} ÷ 2 = ${n(radius)} ${u}`],
        trap: byArea ? 'หารด้วย π แล้วได้รัศมีคูณรัศมี ยังไม่ใช่รัศมี' : 'หารด้วย π แล้วได้ 2 เท่าของรัศมี', check: close(byArea ? (round * radius) / 2 : (full * 2) / radius, byArea ? full : round),
      };
    }
    if (kind === 'circle') {
      const half = form === 'half', m = form === 'many' ? many : 1, value = half ? full / 2 : full * m, total = half ? ` ครึ่งวงจึงมีพื้นที่ ${n(full)} ÷ 2 = ${n(value)} ${U}` : ''; need(!(half && /โต๊ะ|ถาด|ฝา/.test(what.t)) || what.t === 'โต๊ะกลม'); need(value <= 20000 && Number.isInteger(value * 2));
      const t = half ? (what.t === 'โต๊ะกลม' ? 'โต๊ะรูปครึ่งวงกลม' : what.t.replace('วงกลม', 'ครึ่งวงกลม')) : what.t;
      return {
        ...base, value, show: inUnit(U), stem: m > 1 ? `${t}ขนาดเท่ากัน ${n(m)} ${what.one} แต่ละ${what.one}${size} รวมทั้งหมดมีพื้นที่กี่${U} ${pi}` : half ? `${t}${wide ? `ด้านตรงยาว ${n(2 * radius)} ${u}` : size} มีพื้นที่กี่${U} ${pi}` : `${t}${size} มีพื้นที่กี่${U} ${pi}`,
        slips: [...of(wide ? 4 * value : 2 * value, wide ? `เอา ${n(2 * radius)} ไปใช้เป็นรัศมี ต้องหารสองก่อน` : half ? 'คิดเต็มวง แต่โจทย์มีแค่ครึ่งวง' : 'คูณ 2 เกินมา พื้นที่คือ π × รัศมี × รัศมี'), ...of(round * m, `นี่มาจากความยาวรอบวง 2 × ${p} × ${n(radius)} โจทย์ถามพื้นที่`), ...of(m > 1 ? full : NaN, `นี่คือพื้นที่ ${what.one}เดียว ต้องคูณ ${n(m)}`.replace('พื้นที่ ', 'พื้นที่')), ...of((value / full) * radius * radius, `ลืมคูณ ${p}`), ...of(value / 2, half ? 'หารสองซ้ำสองครั้ง' : 'หารสองเกินมา วงกลมไม่ต้องหารสอง'), ...of((value / full) * 4 * radius * radius, `คิดจากสี่เหลี่ยมจัตุรัสด้านละ ${n(2 * radius)} ซึ่งใหญ่กว่าวงกลม`), ...of(half && wide ? full : wide ? 2 * value : NaN, half ? 'คิดเต็มวง แต่โจทย์มีแค่ครึ่งวง' : `เอา ${n(2 * radius)} คูณ ${n(radius)} ต้องใช้รัศมีทั้งสองตัว`)],
        steps: [...(half && wide ? [`ด้านตรงคือเส้นผ่านศูนย์กลาง รัศมีคือครึ่งหนึ่ง = ${n(radius)} ${u}`] : first), `${rule} = ${p} × ${n(radius)} × ${n(radius)}`, `${area1}${total}`, ...(m > 1 ? [`${n(m)} ${what.one} ${n(full)} × ${n(m)} = ${n(value)} ${U}`] : [])], trap: half ? 'หาพื้นที่เต็มวงก่อน แล้วหารสองตอนท้าย' : 'พื้นที่ใช้รัศมีคูณรัศมี ถ้าโจทย์ให้เส้นผ่านศูนย์กลาง ต้องหารสองก่อน', check: close((round * radius) / 2, full),
      };
    }
    const m = form === 'many' ? many : 1, value = tidy(round * m);
    return {
      ...base, value, show: inUnit(u), stem: m > 1 ? `${what.t}${size} ${what.laps} ${n(m)} รอบ ${what.laps.startsWith('เดิน') || what.laps.startsWith('วิ่ง') ? 'ได้ระยะทาง' : `ต้องใช้${what.laps.includes('เทป') ? 'เทป' : 'เชือก'}ยาว`}กี่${u} ${pi}` : `${what.t}${size} วัดรอบขอบได้ยาวกี่${u} ${pi}`,
      slips: [...of(wide ? 2 * value : value / 2, wide ? `เอา ${n(2 * radius)} ไปใช้เป็นรัศมี ต้องหารสองก่อน` : `ใช้ ${p} × ${n(radius)} ลืมคูณ 2`), ...of(full * m, `นี่มาจากพื้นที่ โจทย์ถามความยาวรอบวง`), ...of(m > 1 ? round : NaN, `นี่คือรอบเดียว โจทย์ให้ ${n(m)} รอบ`), ...of(wide ? value / 2 : 2 * value, wide ? `ใช้ ${p} × รัศมี ต้องคูณเส้นผ่านศูนย์กลาง ${n(2 * radius)}` : 'คูณ 2 เกินไปหนึ่งครั้ง'), ...of(8 * radius * m, `เอา ${n(2 * radius)} คูณ 4 เหมือนสี่เหลี่ยมจัตุรัส`), ...of(6 * radius * m, `ใช้ π เป็น 3 แต่โจทย์ให้ใช้ ${p}`), ...of(m > 1 ? round * (m + 1) : NaN, `คิดเป็น ${n(m + 1)} รอบ แต่โจทย์ให้ ${n(m)} รอบ`)],
      steps: [...first, `${ring} = 2 × ${p} × ${n(radius)}`, round1, ...(m > 1 ? [`${n(m)} รอบ ${n(round)} × ${n(m)} = ${n(value)} ${u}`] : [])], trap: 'รอบวงคือ 2 × π × รัศมี ส่วน π × รัศมี × รัศมี คือพื้นที่', check: close((full * 2) / radius, round),
    };
  }
  if (kind === 'box' || kind === 'fill' || kind === 'pack') {
    const t = r.pick([{ t: 'กล่องทรงสี่เหลี่ยม', u: 'เซนติเมตร', long: [12, 50], wide: [6, 40], high: [5, 30] }, { t: 'กล่องทรงสี่เหลี่ยม', u: 'เซนติเมตร', long: [4, 12], wide: [3, 10], high: [2, 9] }, { t: 'โกดัง', u: M, long: [10, 30], wide: [6, 20], high: [4, 9] }, { t: 'ถังน้ำทรงสี่เหลี่ยม', u: M, long: [3, 9], wide: [2, 7], high: [2, 5] }, { t: 'ห้องเก็บของ', u: M, long: [3, 10], wide: [2, 8], high: [2, 4] }, { t: 'บ่อทรงสี่เหลี่ยม', u: M, long: [5, 25], wide: [3, 15], high: [2, 4] }] as const);
    const sized = kind === 'box' ? [t.long, t.wide, t.high].map(([lo, hi]) => r.int(lo, hi)) : [r.int(2, 9), r.int(2, 12), r.int(2, 8)].sort((x, y) => y - x), [a, b, c] = sized as [number, number, number], v = a * b * c, outer = 2 * (a * b + b * c + a * c), U = `ลูกบาศก์${t.u}`, deep = t.t.startsWith('บ่อ') ? 'ลึก' : 'สูง';
    need(new Set([a, b, c]).size === 3 && a > b && (kind === 'pack' || c <= 5) && weight(v) <= 3 && v <= 20000);
    if (kind === 'box') { need(outer !== v); return {
      pattern: 'math.shape-volume', value: v, show: inUnit(U), stem: `${t.t}กว้าง ${n(b)} ${t.u} ยาว ${n(a)} ${t.u} ${deep} ${n(c)} ${t.u} มีปริมาตรกี่${U}`,
      slips: whole([a * b, () => `คูณแค่กว้างกับยาว ยังไม่ได้คูณส่วน${deep} ${n(c)}`], [a + b + c, () => `${n(a)} + ${n(b)} + ${n(c)} บวกสามด้าน ปริมาตรต้องคูณ`], [outer, () => `นี่คือพื้นที่ผิวทั้งหกด้าน ไม่ใช่ปริมาตร`], [(a + b) * c, () => `เอา ${n(a)} บวก ${n(b)} ก่อนแล้วคูณ ${n(c)} ต้องคูณกันทั้งสามด้าน`], [2 * v, () => `ได้ ${n(v)} แล้วคูณ 2 อีก ปริมาตรคูณแค่สามด้าน`], [v / 2, () => `ได้ ${n(v)} แล้วหารสองอีก แบบนั้นใช้กับสามเหลี่ยม`], ...tableSlips(a * b, c).map((x): [number, () => string] => [x.value, () => x.why]), [a * c, () => `คูณแค่ยาวกับส่วน${deep} ยังไม่ได้คูณด้านกว้าง ${n(b)}`], [b * c, () => `คูณแค่กว้างกับส่วน${deep} ยังไม่ได้คูณด้านยาว ${n(a)}`]),
      steps: [`ปริมาตร = กว้าง × ยาว × ${deep}`, `${n(b)} × ${n(a)} × ${n(c)} = ${n(a * b)} × ${n(c)} = ${n(v)} ${U}`], trap: 'ปริมาตรต้องคูณครบสามด้าน', check: range(1, c).reduce((sum) => sum + squares(a, b), 0) === v,
    }; }
    if (kind === 'fill') {
      const liters = r.chance(0.5), flow = r.pick([2, 3, 4, 5, 6, 8, 10]);
      if (liters) { need(v % flow === 0 && v / flow >= 4 && v / flow !== flow); return {
        pattern: 'math.shape-volume', value: v / flow, show: inUnit('ชั่วโมง'), stem: `บ่อทรงสี่เหลี่ยมกว้าง ${n(b)} ${M} ยาว ${n(a)} ${M} ลึก ${n(c)} ${M} เติมน้ำได้ชั่วโมงละ ${n(flow)} ${M3} น้ำจะเต็มบ่อในกี่ชั่วโมง`,
        slips: whole([(a * b) / flow, () => `คิดแค่พื้นที่ก้นบ่อ ลืมคูณความลึก ${n(c)}`], [v, () => `นี่คือปริมาตรของบ่อ ยังไม่ได้หาร ${n(flow)}`], [((a + b) * c) / flow, () => `เอา ${n(b)} บวก ${n(a)} ก่อน ปริมาตรต้องคูณกันทั้งสามด้าน`], [v / flow / 2, () => `${n(v)} ÷ ${n(flow)} = ${n(v / flow)} แล้วหารสองอีก ไม่ต้องหาร`], [v - flow, () => `เอา ${n(v)} ลบ ${n(flow)} ต้องหาร`], [a + b + c, () => `${n(a)} + ${n(b)} + ${n(c)} บวกสามด้าน ปริมาตรต้องคูณ`], [(2 * v) / flow, () => `${n(v)} ÷ ${n(flow)} = ${n(v / flow)} ก็พอแล้ว ไม่ต้องคูณ 2 อีก`]),
        steps: [`บ่อจุ ${n(b)} × ${n(a)} × ${n(c)} = ${n(v)} ${M3}`, `ใช้เวลา ${n(v)} ÷ ${n(flow)} = ${n(v / flow)} ชั่วโมง`], trap: 'หาปริมาตรก่อน แล้วหารด้วยน้ำที่เติมได้ในหนึ่งชั่วโมง', check: range(1, v / flow).reduce((sum) => sum + flow, 0) === squares(a, b) * c,
      }; }
      return {
        pattern: 'math.shape-volume', value: c, show: inUnit(M), stem: `ถังน้ำทรงสี่เหลี่ยมก้นกว้าง ${n(b)} ${M} ยาว ${n(a)} ${M} ใส่น้ำไว้ ${n(v)} ${M3} น้ำสูงกี่${M}`,
        slips: whole([v / a, () => `หารด้วยด้านยาวอย่างเดียว ต้องหารด้วยด้านกว้าง ${n(b)} ด้วย`], [v / b, () => `หารด้วยด้านกว้างอย่างเดียว ต้องหารด้วยด้านยาว ${n(a)} ด้วย`], [v / (a + b), () => `เอา ${n(b)} บวก ${n(a)} แล้วหาร ก้นถังต้องใช้ ${n(b)} × ${n(a)}`], [2 * c, () => `ได้ ${n(c)} แล้วคูณ 2 อีก ไม่ต้องคูณ`], [c / 2, () => `ได้ ${n(c)} แล้วหาร 2 อีก ไม่ต้องหาร`], [v / a / a, () => `หารด้วยด้านยาว ${n(a)} สองครั้ง ต้องหารด้วย ${n(a)} กับ ${n(b)}`], [v / b / b, () => `หารด้วยด้านกว้าง ${n(b)} สองครั้ง ต้องหารด้วย ${n(a)} กับ ${n(b)}`], [v - a * b, () => `เอาพื้นที่ก้นถัง ${n(a * b)} ไปลบ ต้องหาร`]),
        steps: [`พื้นที่ก้นถัง ${n(b)} × ${n(a)} = ${n(a * b)} ${M2}`, `น้ำสูง ${n(v)} ÷ ${n(a * b)} = ${n(c)} ${M}`], trap: 'ปริมาตรหารด้วยพื้นที่ก้นถัง จึงได้ความสูง', check: squares(a, b) * c === v,
      };
    }
    const s = r.pick([5, 10, 20]), many = v; need(Math.max(a, b, c) * s <= 120);
    return {
      pattern: 'math.shape-volume', value: many, show: inUnit('กล่อง'), stem: `ลังทรงสี่เหลี่ยมกว้าง ${n(b * s)} เซนติเมตร ยาว ${n(a * s)} เซนติเมตร สูง ${n(c * s)} เซนติเมตร ใส่กล่องเล็กที่ทุกด้านยาว ${n(s)} เซนติเมตรให้เต็มพอดี ได้กี่กล่อง`,
      slips: whole([a + b + c, () => `${n(a)} + ${n(b)} + ${n(c)} เอามาบวกกัน ต้องคูณ`], [a * b, () => `นี่คือกล่องในชั้นเดียว แต่ซ้อนได้ ${n(c)} ชั้น`], [a * c, () => `คูณแค่ ${n(a)} × ${n(c)} ยังไม่ได้คูณด้านกว้างที่วางได้ ${n(b)} กล่อง`], [b * c, () => `คูณแค่ ${n(b)} × ${n(c)} ยังไม่ได้คูณด้านยาวที่วางได้ ${n(a)} กล่อง`], [v * s <= 5000 ? v * s : NaN, () => `หารด้วย ${n(s)} แค่สองด้าน ต้องหารทั้งสามด้าน`], [2 * v, () => `${n(b)} × ${n(a)} × ${n(c)} = ${n(v)} ก็พอแล้ว ไม่ต้องคูณ 2 อีก`]),
      steps: [`ด้านกว้างวางได้ ${n(b)} กล่อง ด้านยาวได้ ${n(a)} กล่อง ซ้อนได้ ${n(c)} ชั้น`, `รวม ${n(b)} × ${n(a)} × ${n(c)} = ${n(v)} กล่อง`], trap: 'หาว่าแต่ละด้านวางได้กี่กล่อง แล้วคูณกันทั้งสามด้าน', check: close((a * s * b * s * c * s) / s ** 3, v),
    };
  }
  if (kind === 'path' || kind === 'inner') {
    const d = r.int(1, 3), out = kind === 'path', [W, L] = out ? [w + 2 * d, l + 2 * d] : [w - 2 * d, l - 2 * d]; need(w > 2 * d + 1);
    const v = Math.abs(W * L - area), big = Math.max(W * L, area), small = Math.min(W * L, area), what = place.replace('รูปสี่เหลี่ยมผืนผ้า', ''), stem = out ? r.pick([`${told} ทำทางเดินกว้าง ${n(d)} ${M}รอบนอก${what}ทุกด้าน ทางเดินมีพื้นที่กี่${M2}`, `${told} เทปูนเป็นขอบกว้าง ${n(d)} ${M}ล้อมรอบด้านนอก ต้องเทปูนกี่${M2}`]) : r.pick([`${told} เว้นขอบด้านในกว้าง ${n(d)} ${M}ทุกด้านเป็นทางเดิน ทางเดินมีพื้นที่กี่${M2}`, `ห้องกว้าง ${n(w)} ${M} ยาว ${n(l)} ${M} ปูพรมกลางห้องโดยเว้นขอบทุกด้าน ${n(d)} ${M} ส่วนที่ไม่ได้ปูพรมมีกี่${M2}`]), edging = stem.includes('เทปูน') ? 'ขอบ' : 'ทางเดิน';
    // Nobody walks inside a fish pond.
    need(out || !stem.includes('บ่อ'));
    return {
      pattern: 'math.shape-path', value: v, show: inUnit(M2), stem,
      slips: whole([Math.abs((out ? (w + d) * (l + d) : (w - d) * (l - d)) - area), () => `${out ? 'เพิ่ม' : 'ลด'}ความกว้างและความยาวแค่ด้านเดียว แต่ขอบมีทั้งสองฝั่ง ต้อง${out ? 'บวก' : 'ลบ'} ${n(2 * d)}`], [edge * d, () => `เอาความยาวรอบ ${n(edge)} คูณ ${n(d)} ${out ? 'ยังขาดมุมทั้งสี่' : 'ตรงมุมทั้งสี่ถูกนับซ้ำ'}`], [W * L, () => (out ? 'นี่คือพื้นที่ใหญ่ทั้งหมด ยังไม่ได้ลบส่วนตรงกลาง' : 'นี่คือส่วนตรงกลาง โจทย์ถามขอบ')], [area, () => (out ? `นี่คือพื้นที่${what} ไม่ใช่${edging}` : 'นี่คือพื้นที่ทั้งหมด ยังไม่ได้ลบส่วนตรงกลาง')], [4 * d * d, () => `4 × ${n(d)} × ${n(d)} คิดแค่มุมทั้งสี่`], [(w + l) * d, () => `(${n(w)} + ${n(l)}) × ${n(d)} คิดขอบแค่สองด้าน ต้องครบ 4 ด้าน`]),
      steps: [out ? `รวม${edging}แล้วกว้าง ${n(w)} + ${n(d)} + ${n(d)} = ${n(W)} ${M} ยาว ${n(l)} + ${n(d)} + ${n(d)} = ${n(L)} ${M}` : `ส่วนตรงกลางกว้าง ${n(w)} − ${n(d)} − ${n(d)} = ${n(W)} ${M} ยาว ${n(l)} − ${n(d)} − ${n(d)} = ${n(L)} ${M}`, `พื้นที่ใหญ่ ${n(big)} พื้นที่เล็ก ${n(small)} ${M2}`, `ลบกัน ${n(big)} − ${n(small)} = ${n(v)} ${M2}`], trap: `ขอบมีทั้งสองฝั่ง จึงต้อง${out ? 'บวก' : 'ลบ'}ทั้งสองข้าง`, check: v === (out ? edge * d + 4 * d * d : edge * d - 4 * d * d),
    };
  }
  if (kind === 'right' || kind === 'leg') {
    const [P, Q, H, top] = r.pick([[3, 4, 5, 22], [3, 4, 5, 22], [5, 12, 13, 8], [8, 15, 17, 7], [7, 24, 25, 5], [20, 21, 29, 3], [9, 40, 41, 2], [12, 35, 37, 2]] as const), k = r.int(1, top), plain = P === 3, [x, y, z] = r.chance(0.5) ? [P * k, Q * k, H * k] : [Q * k, P * k, H * k], leg = kind === 'leg', [A] = twoNames(r); need(k !== 1 || !leg);
    const t = r.pick(leg ? [
      { stem: `บันไดยาว ${n(z)} ${M}พาดกำแพง โคนบันไดอยู่ห่างกำแพง ${n(x)} ${M} ปลายบันไดสูงจากพื้นกี่${M}`, ok: z <= 15 && y > x },
      { stem: `สายยึดเสายาว ${n(z)} ${M} ขึงจากยอดเสาลงมาที่พื้นห่างโคนเสา ${n(x)} ${M} เสาสูงกี่${M}`, ok: z <= 40 && y > x },
      { stem: `ที่ดินรูปสี่เหลี่ยมผืนผ้า เส้นทแยงมุมยาว ${n(z)} ${M} ด้านหนึ่งยาว ${n(x)} ${M} อีกด้านยาวกี่${M}`, ok: true },
      { stem: `ทางลาดยาว ${n(z)} ${M} วัดตามพื้นราบได้ ${n(x)} ${M} ปลายทางลาดสูงจากพื้นกี่${M}`, ok: z <= 30 && x > 2 * y },
    ] : [
      { stem: `${A}เดินไปทางทิศเหนือ ${n(x)} ${M} แล้วเลี้ยวไปทางทิศตะวันออก ${n(y)} ${M} ตอนนี้อยู่ห่างจากจุดเริ่มเป็นเส้นตรงกี่${M}`, ok: true },
      { stem: `เสาธงสูง ${n(x)} ${M} ขึงลวดจากยอดเสาลงมาที่พื้นห่างโคนเสา ${n(y)} ${M} ลวดยาวกี่${M}`, ok: x <= 24 && y <= 2 * x },
      { stem: `สนามรูปสี่เหลี่ยมผืนผ้ากว้าง ${n(Math.min(x, y))} ${M} ยาว ${n(Math.max(x, y))} ${M} เดินตัดจากมุมหนึ่งไปมุมตรงข้ามได้ระยะกี่${M}`, ok: true },
      { stem: `เรือออกจากท่าไปทางทิศใต้ ${n(x)} กิโลเมตร แล้วไปทางทิศตะวันตก ${n(y)} กิโลเมตร ถ้ากลับท่าเป็นเส้นตรงต้องแล่นกี่กิโลเมตร`, ok: true, unit: 'กิโลเมตร' },
      { stem: `${A}ขับรถจากบ้านไปทางทิศตะวันออก ${n(x)} กิโลเมตร แล้วไปทางทิศเหนือ ${n(y)} กิโลเมตร ถึงบ้านญาติ ถ้ามีทางตรงจากบ้านถึงบ้านญาติ จะสั้นกว่ากี่กิโลเมตร`, ok: plain ? k > 1 : z <= 60, shorter: true, unit: 'กิโลเมตร' },
    ]); need(t.ok);
    const unit = 'unit' in t && t.unit !== undefined ? t.unit : M, shorter = 'shorter' in t && t.shorter === true, v = leg ? y : shorter ? x + y - z : z;
    return {
      pattern: 'math.shape-right', value: v, show: inUnit(unit), stem: t.stem,
      slips: leg ? whole([z - x, () => `เอา ${n(z)} ลบ ${n(x)} ตรง ๆ ต้องยกกำลังสองก่อน`], [x + z, () => `เอามาบวกกัน แต่ด้านที่ถามต้องสั้นกว่า ${n(z)}`], [2 * (z - x), () => `คิดว่ายกกำลังสองคือคูณ 2 ได้ ${n(2 * z)} − ${n(2 * x)} ต้องเป็น ${n(z)} × ${n(z)} − ${n(x)} × ${n(x)}`], [(z * z - x * x) / 2, () => `ได้ ${n(z * z)} − ${n(x * x)} = ${n(z * z - x * x)} แล้วหารสอง ต้องหาจำนวนที่คูณตัวเองแล้วได้ ${n(z * z - x * x)}`], [Math.round(Math.hypot(x, z)), () => `เอา ${n(z)}² บวก ${n(x)}² แต่ ${n(z)} เป็นด้านเอียง ต้องลบ`], [(x + z) / 2, () => `เอา ${n(x)} กับ ${n(z)} มาเฉลี่ยกัน ที่จริงต้องเริ่มจาก ${n(z)}² − ${n(x)}²`])
        : shorter ? whole([z, () => `นี่คือระยะทางตรง โจทย์ถามว่าสั้นกว่าเท่าไร`], [x + y, () => `นี่คือระยะทางอ้อม โจทย์ถามว่าสั้นกว่าเท่าไร`], [Math.abs(x - y), () => `เอา ${n(x)} กับ ${n(y)} มาลบกัน`], [z - Math.min(x, y), () => `เอาทางตรงลบด้านเดียว ต้องเทียบกับ ${n(x)} + ${n(y)}`], [z - Math.max(x, y), () => `${n(z)} − ${n(Math.max(x, y))} = ${n(z - Math.max(x, y))} เอาทางตรงเทียบกับด้านเดียว ต้องเทียบกับ ${n(x)} + ${n(y)}`])
          : whole([x + y, () => `เอา ${n(x)} บวก ${n(y)} นี่คือระยะอ้อม เส้นตรงต้องสั้นกว่า`], [Math.abs(x - y), () => `เอา ${n(Math.max(x, y))} ลบ ${n(Math.min(x, y))} แต่ด้านเอียงต้องยาวกว่าทั้งสองด้าน`], [2 * Math.max(x, y) - Math.min(x, y) === z ? NaN : (x * x + y * y) / 2, () => `ได้ ${n(x * x)} + ${n(y * y)} = ${n(z * z)} แล้วหารสอง ต้องหาจำนวนที่คูณตัวเองแล้วได้ ${n(z * z)}`], [2 * (x + y), () => `คิดว่ายกกำลังสองคือคูณ 2 ได้ ${n(2 * x)} + ${n(2 * y)} ต้องเป็น ${n(x)} × ${n(x)} + ${n(y)} × ${n(y)}`], [(x + y) / 2, () => `เอา ${n(x)} กับ ${n(y)} มาเฉลี่ยกัน แต่ด้านเอียงต้องยาวกว่าทั้งสองด้าน`], [Math.max(x, y), () => `นี่คือด้านที่ยาวกว่า แต่เส้นเอียงต้องยาวกว่านี้อีก`]),
      steps: [
        `${k === 1 ? `มีมุมฉาก สองด้านคือ ${n(x)} กับ ${n(y)}` : leg ? `มีมุมฉาก ด้านเอียง ${n(z)} กับอีกด้าน ${n(x)} หารด้วย ${n(k)} ได้ ${n(H)} กับ ${n(x / k)}` : `มีมุมฉาก ${n(x)} กับ ${n(y)} หารด้วย ${n(k)} ได้ ${n(x / k)} กับ ${n(y / k)}`} เป็นชุด ${n(P)}, ${n(Q)}, ${n(H)}`,
        ...(k === 1 ? [`ตรวจชุดนี้ ${n(P * P)} + ${n(Q * Q)} = ${n(H * H)} = ${n(H)} × ${n(H)} ${shorter ? 'ทางตรง' : 'ด้านเอียง'}จึงยาว ${n(z)} ${unit}`] : [`${leg ? 'ด้านที่เหลือ' : shorter ? 'ทางตรง' : 'ด้านเอียง'}คือ ${n((leg ? y : z) / k)} × ${n(k)} = ${n(leg ? y : z)} ${unit}`]),
        ...(leg && y * y <= 5000 ? [`ตรวจ: ${n(z)} − ${n(x)} = ${n(z - x)} และ ${n(z)} + ${n(x)} = ${n(z + x)} คูณกันได้ ${n(y * y)} = ${n(y)} × ${n(y)} ตรงกัน`] : []),
        ...(shorter ? [`ทางอ้อม ${n(x)} + ${n(y)} = ${n(x + y)} จึงสั้นกว่า ${n(x + y)} − ${n(z)} = ${n(v)} ${unit}`] : []),
      ], trap: leg ? 'ด้านเอียงยาวที่สุด ด้านที่เหลือต้องสั้นกว่า' : 'เส้นตรงสั้นกว่าเดินอ้อม แต่ยาวกว่าแต่ละด้าน', check: Math.sqrt(x * x + y * y) === z,
    };
  }
  if (kind === 'side') {
    const form = r.pick(['edge-area', 'edge-area', 'area-edge', 'area-edge', 'laps', 'fence', 'grass'] as const);
    const wrongEdge = (then: (v: number) => number, tail: string): [number, () => string][] => [
      [then(w + l), () => `ใช้ ${n(w)} + ${n(l)} = ${n(w + l)} ${M} แค่สองด้าน ต้องครบ 4 ด้าน${tail}`], [then(area), () => `ใช้พื้นที่ ${n(area)} แต่ต้องใช้ความยาวรอบ ${n(edge)} ${M}`], [then(2 * l), () => `คิดแค่ด้านยาวสองด้าน ${n(2 * l)} ${M} ลืมด้านกว้าง`], [then(edge - w), () => `บวกไม่ครบ ขาดด้านกว้าง ${n(w)} ${M}ไป 1 ด้าน`], [then(4 * l), () => `คิดว่าทุกด้านยาว ${n(l)} ${M} แต่ด้านกว้างคือ ${n(w)} ${M}`], [then(2 * edge), () => `2 × (${n(w)} + ${n(l)}) = ${n(edge)} ครบรอบแล้ว ไม่ต้องคูณ 2 อีก`],
    ];
    if (form === 'laps') {
      const times = r.int(2, 8), go = edge * times, [where, who, move] = r.pick([['สนาม', 'นักเรียน', 'วิ่ง'], ['ลานออกกำลังกาย', 'คุณลุง', 'เดิน'], ['สวนหย่อม', 'คุณยาย', 'เดิน'], ['สนามหญ้า', 'เด็ก ๆ ', 'วิ่ง']] as const); need(w >= 8);
      return {
        pattern: 'math.shape-back', value: go, show: inUnit(M), stem: `${where}รูปสี่เหลี่ยมผืนผ้ามีพื้นที่ ${n(area)} ${M2} กว้าง ${n(w)} ${M} ${who}${move}ตามขอบ${where} ${n(times)} รอบ ได้ระยะทางกี่${M}`,
        slips: whole(...wrongEdge((v) => v * times, ''), [edge, () => `${n(edge)} ${M}คือ 1 รอบ แต่${move} ${n(times)} รอบ`]),
        steps: [`ด้านยาว ${n(area)} ÷ ${n(w)} = ${n(l)} ${M}`, `1 รอบ (${n(w)} + ${n(l)}) × 2 = ${n(edge)} ${M}`, `${n(times)} รอบ ${n(edge)} × ${n(times)} = ${n(go)} ${M}`], trap: 'จากพื้นที่ ต้องหารหาด้านที่เหลือก่อน แล้วค่อยบวกรอบ', check: close((2 * (area / w + w)) * times, go),
      };
    }
    if (form === 'fence') {
      const each = r.pick([50, 60, 80, 100, 120, 150, 200, 250]), pay = edge * each, [where, thing] = r.pick([['แปลงผัก', 'รั้วลวดตาข่าย'], ['สวนมะนาว', 'รั้วลวดหนาม'], ['ที่ดิน', 'รั้วตาข่าย'], ['เล้าไก่', 'ตาข่าย']] as const); need((where !== 'ที่ดิน' || w >= 8) && (where !== 'เล้าไก่' || l <= 14));
      return {
        pattern: 'math.shape-back', value: pay, show: inUnit('บาท'), stem: `${where}รูปสี่เหลี่ยมผืนผ้ามีพื้นที่ ${n(area)} ${M2} ด้านยาว ${n(l)} ${M} ล้อม${thing}ทั้งสี่ด้าน ราคา${M}ละ ${n(each)} บาท ต้องจ่ายกี่บาท`,
        slips: whole(...wrongEdge((v) => v * each, ''), [pay / 10, () => `${n(edge)} × ${n(each)} = ${n(pay)} ใส่ศูนย์ขาดไป 1 ตัว`]),
        steps: [`ด้านกว้าง ${n(area)} ÷ ${n(l)} = ${n(w)} ${M}`, `รอบแปลง (${n(w)} + ${n(l)}) × 2 = ${n(edge)} ${M}`.replace('รอบแปลง', 'ความยาวรอบ'), `จ่าย ${n(edge)} × ${n(each)} = ${n(pay)} บาท`], trap: 'รั้วคิดตามความยาวรอบ ต้องหาด้านที่เหลือจากพื้นที่ก่อน', check: close(2 * (area / l + l) * each, pay),
      };
    }
    if (form === 'grass') {
      const each = r.pick([10, 20, 30, 40, 50, 60, 80, 100]), pay = area * each, [where, work] = r.pick([['สนาม', 'ปูหญ้า'], ['ลานหน้าบ้าน', 'ปูหญ้าเทียม'], ['แปลงดอกไม้', 'ใส่ดินปลูก'], ['สวนหย่อม', 'ปูหญ้า']] as const); need((where !== 'ลานหน้าบ้าน' || l <= 16) && (where !== 'แปลงดอกไม้' || l <= 20));
      return {
        pattern: 'math.shape-back', value: pay, show: inUnit('บาท'), stem: `${where}รูปสี่เหลี่ยมผืนผ้ามีความยาวรอบ ${n(edge)} ${M} กว้าง ${n(w)} ${M} ${work}ทั่วทั้ง${where} ราคา${M2}ละ ${n(each)} บาท ต้องจ่ายกี่บาท`.replace('ทั่วทั้งลานหน้าบ้าน', 'เต็มลาน'),
        slips: whole([w * (edge - w) * each, () => `ลบด้านกว้างแค่ด้านเดียว ได้ด้านยาวผิดเป็น ${n(edge - w)}`], [w * (edge / 2) * each, () => `ใช้ ${n(edge / 2)} เป็นด้านยาว แต่นั่นคือกว้างบวกยาว`], [w * (edge - 2 * w) * each, () => `${n(edge - 2 * w)} คือด้านยาวสองด้านรวมกัน ต้องหารสอง`], [edge * each, () => `ใช้ความยาวรอบ ${n(edge)} ${M} แต่ราคาคิดจากพื้นที่`], [(edge / 2) * each, () => `${n(edge / 2)} คือกว้างบวกยาว ต้องเอาสองด้านมาคูณกัน`], [l * l * each, () => `เอาด้านยาวคูณด้านยาว ได้ ${n(l)} × ${n(l)}`], [w * w * each, () => `เอาด้านกว้างคูณด้านกว้าง ได้ ${n(w)} × ${n(w)}`], [pay / 10, () => `${n(area)} × ${n(each)} = ${n(pay)} ใส่ศูนย์ขาดไป 1 ตัว`], [pay / 2, () => `ได้ ${n(pay)} แล้วหารสองอีก สี่เหลี่ยมไม่ต้องหารสอง`]),
        steps: [`กว้าง + ยาว = ${n(edge)} ÷ 2 = ${n(edge / 2)} ยาว ${n(edge / 2)} − ${n(w)} = ${n(l)} ${M}`, `พื้นที่ ${n(w)} × ${n(l)} = ${n(area)} ${M2}`, `จ่าย ${n(area)} × ${n(each)} = ${n(pay)} บาท`], trap: 'จากความยาวรอบ ต้องหาด้านที่เหลือก่อน แล้วค่อยคูณ', check: w + l === edge / 2 && squares(w, l) * each === pay,
      };
    }
    const narrow = r.chance(0.5), [known, other, otherName] = narrow ? [w, l, 'ยาว'] as const : [l, w, 'กว้าง'] as const;
    if (form === 'edge-area') return {
      pattern: 'math.shape-back', value: area, show: inUnit(M2), stem: narrow ? `${place}มีความยาวรอบ ${n(edge)} ${M} กว้าง ${n(w)} ${M} มีพื้นที่กี่${M2}` : r.pick([`${place}วัดรอบได้ ${n(edge)} ${M} ด้านยาว ${n(l)} ${M} มีพื้นที่กี่${M2}`, `ใช้รั้ว ${n(edge)} ${M}ล้อม${place.replace('รูปสี่เหลี่ยมผืนผ้า', '')}รูปสี่เหลี่ยมผืนผ้าได้รอบพอดี ด้านยาว ${n(l)} ${M} มีพื้นที่กี่${M2}`]),
      slips: whole([known * (edge - known), () => `${n(edge)} − ${n(known)} = ${n(edge - known)} ยังไม่ใช่ด้าน${otherName} ต้องหาร ${n(edge)} ด้วย 2 ก่อนลบ`], [known * (edge / 2), () => `ใช้ ${n(edge / 2)} เป็นด้าน${otherName} แต่นั่นคือกว้างบวกยาว`], [known * (edge - 2 * known), () => `${n(edge - 2 * known)} คือด้าน${otherName}สองด้านรวมกัน ต้องหารสอง`], [(edge * edge) / 16, () => `คิดว่าทุกด้านยาวเท่ากัน ด้านละ ${n(edge / 4)}`], [l * l, () => `${n(l)} × ${n(l)} เอาด้านยาวคูณด้านยาว`], [w * w, () => `${n(w)} × ${n(w)} เอาด้านกว้างคูณด้านกว้าง`], [area / 2, () => `ได้ ${n(area)} แล้วหารสองอีก สี่เหลี่ยมไม่ต้องหารสอง`], [edge / 2, () => `${n(edge / 2)} คือกว้างบวกยาว ยังไม่ได้คูณกัน`]),
      steps: [`กว้าง + ยาว = ${n(edge)} ÷ 2 = ${n(edge / 2)} ${M}`, `ด้าน${otherName} ${n(edge / 2)} − ${n(known)} = ${n(other)} ${M}`, `พื้นที่ ${n(w)} × ${n(l)} = ${n(area)} ${M2}`], trap: 'จากความยาวรอบ ต้องหาด้านที่เหลือก่อน แล้วค่อยคูณ', check: w + l === edge / 2 && squares(w, l) === area,
    };
    return {
      pattern: 'math.shape-back', value: edge, show: inUnit(M), stem: `${place}มีพื้นที่ ${n(area)} ${M2} ${narrow ? 'กว้าง' : 'ด้านยาว'} ${n(known)} ${M} ${r.pick([`เดินรอบหนึ่งรอบได้ระยะทางกี่${M}`, `ต้องใช้รั้วล้อมรอบยาวกี่${M}`])}`,
      slips: whole([w + l, () => `${n(w)} + ${n(l)} บวกแค่สองด้าน ต้องครบ 4 ด้าน`], [l, () => `นี่คือด้านยาวด้านเดียว`], [2 * l, () => `2 × ${n(l)} คิดแค่ด้านยาวสองด้าน ลืมด้านกว้าง ${n(w)} ${M}`], [edge - w, () => `บวกไม่ครบ ขาดด้านกว้าง ${n(w)} ${M}ไป 1 ด้าน`], [2 * edge, () => `2 × (${n(w)} + ${n(l)}) = ${n(edge)} ครบรอบแล้ว ไม่ต้องคูณ 2 อีก`], [4 * l, () => `คิดว่าทุกด้านยาว ${n(l)} ${M} แต่ด้านกว้างคือ ${n(w)} ${M}`], [area / 2, () => `เอาพื้นที่ ${n(area)} หารสอง ต้องหาด้านที่เหลือก่อน`]),
      steps: [`ด้าน${otherName} ${n(area)} ÷ ${n(known)} = ${n(other)} ${M}`, `ความยาวรอบ (${n(w)} + ${n(l)}) × 2 = ${n(edge)} ${M}`], trap: 'จากพื้นที่ ต้องหารหาด้านที่เหลือก่อน แล้วค่อยบวกรอบ', check: close(2 * (area / w + w), edge),
    };
  }
  if (kind === 'half' || kind === 'compare') {
    if (kind === 'half') {
      const a = r.int(2, 5), b = r.int(1, 5), v = a * b; need(a !== b && v > 2);
      if (r.chance(0.6)) {
        const old = r.pick([6, 8, 12, 15, 16, 18, 20, 24, 25, 30, 35, 36, 40, 45, 48, 50, 60]), now = old * v, [what, grow] = r.pick([['แปลงผักรูปสี่เหลี่ยมผืนผ้า', 'ขยายแปลง'], ['ป้ายรูปสี่เหลี่ยมผืนผ้า', 'ทำป้ายใหม่'], ['ลานรูปสี่เหลี่ยมผืนผ้า', 'ขยายลาน'], ['บ่อปลารูปสี่เหลี่ยมผืนผ้า', 'ขุดขยายบ่อ']] as const); need(now <= 600 && (!what.startsWith('ป้าย') || now <= 200) && (what.startsWith('ป้าย') || old >= 12));
        return {
          pattern: 'math.shape-compare', value: now, show: inUnit(M2), stem: `${what}มีพื้นที่ ${n(old)} ${M2} ${grow}ให้ด้านกว้างเป็น ${n(a)} เท่าของเดิม ${b === 1 ? 'ด้านยาวเท่าเดิม' : `ด้านยาวเป็น ${n(b)} เท่าของเดิม`} พื้นที่ใหม่กี่${M2}`,
          slips: whole([b === 1 ? NaN : old * (a + b), () => `เอา ${n(a)} บวก ${n(b)} ได้ ${n(a + b)} เท่า แต่พื้นที่มาจากการคูณ ต้องเป็น ${n(a)} × ${n(b)} = ${n(v)} เท่า`], [b === 1 ? NaN : old * a, () => `${n(old)} × ${n(a)} คิดแค่ด้านกว้าง ด้านยาวก็ขยายด้วย`], [b === 1 ? NaN : old * b, () => `${n(old)} × ${n(b)} คิดแค่ด้านยาว ด้านกว้างก็ขยายด้วย`], [b === 1 ? old * a * a : NaN, () => `ขยายด้านยาว ${n(a)} เท่าด้วย แต่ด้านยาวเท่าเดิม`], [old + v, () => `เอา ${n(v)} ไปบวก แต่ ${n(v)} เท่าต้องคูณ`], [now - old, () => `${n(now)} − ${n(old)} = ${n(now - old)} คือส่วนที่เพิ่มขึ้น โจทย์ถามพื้นที่ใหม่ทั้งหมด`], [now + old, () => `${n(now)} คือพื้นที่ใหม่ทั้งหมดแล้ว ไม่ต้องบวก ${n(old)} ของเดิมอีก`], [2 * now, () => `ได้ ${n(now)} แล้วคูณ 2 อีก ตัว 2 ใช้ตอนหาความยาวรอบรูป`], [now / 2, () => `ได้ ${n(now)} แล้วหารสองอีก แต่รูปนี้ไม่ใช่สามเหลี่ยม`], [old, () => `${n(old)} คือพื้นที่เดิม ยังไม่ได้ขยาย`]),
          steps: [b === 1 ? `กว้าง ${n(a)} เท่า ยาวเท่าเดิม พื้นที่เป็น ${n(a)} × 1 = ${n(v)} เท่า` : `กว้าง ${n(a)} เท่า ยาว ${n(b)} เท่า พื้นที่เป็น ${n(a)} × ${n(b)} = ${n(v)} เท่า`, `พื้นที่ใหม่ ${n(old)} × ${n(v)} = ${n(now)} ${M2}`], trap: 'พื้นที่มาจากสองด้านคูณกัน จำนวนเท่าของสองด้านจึงต้องคูณกันด้วย', check: close(now / old / a, b),
        };
      }
      return {
        pattern: 'math.shape-compare', value: v, show: inUnit('เท่า'), stem: b === 1 ? `ขยายด้านกว้างของ${r.pick(['รูปภาพ', 'แปลงผัก', 'สนาม'])}เป็น ${n(a)} เท่าของเดิม ด้านยาวเท่าเดิม พื้นที่ใหม่เป็นกี่เท่าของเดิม` : `${r.pick(['ขยายรูปถ่าย', 'ขยายแปลงผักรูปสี่เหลี่ยมผืนผ้า', 'ขยายป้ายโฆษณา'])}ให้ด้านกว้างเป็น ${n(a)} เท่า ด้านยาวเป็น ${n(b)} เท่าของเดิม พื้นที่ใหม่เป็นกี่เท่าของเดิม`,
        slips: whole([a + b, () => `เอา ${n(a)} บวก ${n(b)} แต่พื้นที่มาจากการคูณ จึงต้องคูณกัน`], [Math.max(a, b), () => `คิดแค่ด้านที่ขยาย ${n(Math.max(a, b))} เท่า อีกด้านก็ขยาย ${n(Math.min(a, b))} เท่า`], [Math.min(a, b) > 1 ? Math.min(a, b) : NaN, () => `คิดแค่ด้านที่ขยาย ${n(Math.min(a, b))} เท่า อีกด้านก็ขยาย ${n(Math.max(a, b))} เท่า`], [2 * (a + b), () => `คิดเหมือนหาความยาวรอบรูป 2 × (${n(a)} + ${n(b)}) ต้องคูณกันอย่างเดียว`], [2 * a * b, () => `${n(a)} × ${n(b)} = ${n(a * b)} ก็พอแล้ว ไม่ต้องคูณ 2 อีก`], [a * b - 1, () => `นี่คือส่วนที่เพิ่มขึ้นมา โจทย์ถามว่าเป็นกี่เท่าของเดิม`]),
        steps: [`สมมติเดิมกว้าง 1 ยาว 1 พื้นที่เดิมคือ 1`, `ใหม่กว้าง ${n(a)} ยาว ${n(b)} พื้นที่ ${n(a)} × ${n(b)} = ${n(v)} จึงเป็น ${n(v)} เท่า`], trap: b === 1 ? `ด้านยาวเท่าเดิม พื้นที่จึงใหญ่ขึ้น ${n(a)} เท่าตามด้านกว้าง` : 'สองด้านขยายพร้อมกัน พื้นที่ขยายเป็นผลคูณ ไม่ใช่ผลบวก', check: (a * 7 * (b * 11)) / 77 === v,
      };
    }
    const room = r.pick([{ what: 'ห้องประชุมห้อง', one: 'ห้อง', wide: [5, 14] }, { what: 'ห้องเรียนห้อง', one: 'ห้อง', wide: [6, 9] }, { what: 'ที่ดินแปลง', one: 'แปลง', wide: [10, 30] }, { what: 'แปลงผักแปลง', one: 'แปลง', wide: [4, 15] }, { what: 'ลานจอดรถแห่ง', one: 'แห่ง', wide: [12, 30] }] as const), { what, one } = room;
    // Two rooms that somebody would compare: neither side of one is more than half as long again as that of the other, and nor is its floor twice as large.
    const side = (): number => r.int(room.wide[0], room.wide[1]), w1 = side(), l1 = w1 + r.int(1, Math.ceil(w1 / 2)), w2 = side(), l2 = w2 + r.int(1, Math.ceil(w2 / 2)), alike = (a: number, b: number): boolean => Math.max(a, b) <= 1.5 * Math.min(a, b);
    const a1 = w1 * l1, a2 = w2 * l2, edge1 = 2 * (w1 + l1), edge2 = 2 * (w2 + l2), v = Math.abs(a1 - a2); need(v > 3 && edge1 !== edge2 && alike(w1, w2) && alike(l1, l2) && Math.max(a1, a2) <= 2 * Math.min(a1, a2)); const [big, small] = a1 > a2 ? [a1, a2] : [a2, a1], win = a1 > a2 ? 'แรก' : 'ที่สอง', gap = Math.abs(edge1 - edge2);
    return {
      pattern: 'math.shape-compare', value: v, show: inUnit(M2), stem: `${what}แรกกว้าง ${n(w1)} ${M} ยาว ${n(l1)} ${M} ${one}ที่สองกว้าง ${n(w2)} ${M} ยาว ${n(l2)} ${M} ${one}${win}มีพื้นที่มากกว่าอยู่กี่${M2}`,
      slips: whole([gap, () => `นี่คือผลต่างของความยาวรอบ โจทย์ถามพื้นที่`], [a1 + a2, () => `เอา ${n(big)} บวก ${n(small)} โจทย์ถามว่ามากกว่าเท่าไร ต้องลบ`], [Math.abs(w1 - w2) * Math.abs(l1 - l2), () => `เอาด้านมาลบกันก่อน ได้ ${n(Math.abs(w1 - w2))} × ${n(Math.abs(l1 - l2))} ต้องหาพื้นที่แต่ละ${one}ก่อน`], ...subSlips(big, small).map((x): [number, () => string] => [x.value, () => x.why]), [big, () => `นี่คือพื้นที่ของ${one}${win} ยังไม่ได้ลบอีก${one}`], [small, () => `นี่คือพื้นที่ของ${one}ที่เล็กกว่า`]),
      steps: [`${one}แรก ${n(w1)} × ${n(l1)} = ${n(a1)} ${M2}`, `${one}ที่สอง ${n(w2)} × ${n(l2)} = ${n(a2)} ${M2}`, `ต่างกัน ${n(big)} − ${n(small)} = ${n(v)} ${M2}`], trap: `หาพื้นที่ของแต่ละ${one}ให้เสร็จก่อน แล้วค่อยลบกัน`, check: squares(w1, l1) - squares(w2, l2) === (a1 > a2 ? v : -v),
    };
  }
  // Both ways to write π are met in the exam: 22/7 with radii that 7 divides, and 3.14 with round radii, so either can be worked by hand.
  const seven = r.chance(0.55), P = seven ? 22 / 7 : 3.14, p = seven ? '22/7' : '3.14', pi = seven ? PI : PI314, tidy = (v: number): number => Math.round(v * 100) / 100;
  if (kind === 'ring') {
    const pool = r.chance(0.5), [R, q] = seven ? (pool ? r.pick([[21, 14], [28, 21], [35, 28], [42, 35], [14, 7]] as const) : r.pick([[14, 7], [21, 7], [28, 7], [35, 7], [28, 14], [35, 14], [42, 21], [42, 14]] as const)) : pool ? r.pick([[15, 10], [20, 15], [10, 5], [12, 8], [25, 20], [30, 25], [11, 9], [13, 12]] as const) : r.pick([[10, 5], [20, 10], [15, 5], [20, 5], [30, 10], [30, 20], [25, 5], [12, 2]] as const);
    const left = R * R - q * q, v = tidy(P * left), wide = R - q, big = tidy(P * R * R), small = tidy(P * q * q), of = (x: number, why: string): Slip[] => (x > 0 ? [{ value: tidy(x), why }] : []);
    return {
      pattern: 'math.shape-path', value: v, show: inUnit(M2), stem: pool ? `${r.pick(['สระน้ำ', 'บ่อปลา', 'เวที'])}รูปวงกลมรัศมี ${n(q)} ${M} มีลานปูนกว้าง ${n(wide)} ${M}ล้อมอยู่รอบนอก ลานปูนมีพื้นที่กี่${M2} ${pi}` : r.pick([`ลานรูปวงกลมรัศมี ${n(R)} ${M} ตรงกลางเป็นน้ำพุรูปวงกลมรัศมี ${n(q)} ${M} พื้นที่ลานที่เหลือมีกี่${M2} ${pi}`, `สนามหญ้ารูปวงกลมรัศมี ${n(R)} ${M} ตรงกลางเป็นแปลงดอกไม้รูปวงกลมรัศมี ${n(q)} ${M} ส่วนที่เป็นหญ้ามีพื้นที่กี่${M2} ${pi}`]),
      slips: [...of(P * wide * wide, `เอารัศมีลบกันก่อน ${n(R)} − ${n(q)} = ${n(wide)} แล้วคูณตัวเอง ต้องให้แต่ละวงคูณตัวเองก่อนแล้วจึงลบ`), ...of(big, `${n(big)} คือวงใหญ่ทั้งวง ยังไม่ได้ลบวงใน`), ...of(small, `${n(small)} คือพื้นที่วงใน ไม่ใช่ส่วนที่ล้อมอยู่`), ...of(2 * P * wide, `${n(tidy(2 * P * wide))} คือผลต่างของความยาวรอบวง ไม่ใช่พื้นที่`), ...of(left, `${n(left)} คือ ${n(R * R)} − ${n(q * q)} ยังไม่ได้คูณ ${p}`), ...of(big + small, `เอา ${n(big)} บวก ${n(small)} ต้องลบ`)],
      steps: [...(pool ? [`รัศมีวงใหญ่ ${n(q)} + ${n(wide)} = ${n(R)} ${M}`] : []), `วงใหญ่ลบวงเล็ก ${n(R)} × ${n(R)} − ${n(q)} × ${n(q)} = ${n(R * R)} − ${n(q * q)} = ${n(left)}`, seven ? `คูณ 22/7: ${n(left)} ÷ 7 = ${n(left / 7)} แล้ว ${n(left / 7)} × 22 = ${n(v)} ${M2}` : `คูณ 3.14: ${n(left)} × 3.14 = ${n(v)} ${M2}`], trap: 'ให้แต่ละวงคูณรัศมีกับตัวเองก่อนแล้วจึงลบกัน อย่าเอารัศมีมาลบกันก่อน', check: close(P * (R - q) * (R + q), v),
    };
  }
  const about = (v: number): string => `${Math.abs(v - Math.round(v)) < 1e-6 ? '' : 'ประมาณ'} ${n(Math.round(v))}`;
  const tenths = (v: number): boolean => Math.abs(v * 10 - Math.round(v * 10)) < 1e-6;
  const radius = seven ? r.pick([7, 14, 21, 28, 35, 42, 49]) : r.pick([10, 20, 25, 30, 50]), turns = r.int(2, 60) * 5, round = tidy(2 * P * radius), go = tidy((round * turns) / 100), backward = r.chance(0.5), t = r.pick(radius < 14 ? ['ล้อรถเข็น', 'ล้อวัดระยะ'] : radius < 28 ? ['ล้อรถเข็น', 'ล้อจักรยานเด็ก', 'ล้อวัดระยะ'] : radius < 40 ? ['ล้อรถยนต์', 'ล้อจักรยาน'] : ['ล้อรถบรรทุก', 'ล้อรถไถ']), across = r.chance(0.4), wheel = `${t}${across ? `มีเส้นผ่านศูนย์กลาง ${n(2 * radius)}` : `มีรัศมี ${n(radius)}`} เซนติเมตร`;
  need(tenths(go) && go !== turns && weight(turns) <= 2 && weight(go) <= 4);
  const of = (v: number, why: () => string): Slip[] => (tenths(v) ? [{ value: tidy(v), why: why() }] : []), once = [...(across ? [`รัศมีคือครึ่งหนึ่งของ ${n(2 * radius)} = ${n(radius)} เซนติเมตร`] : []), `หมุน 1 รอบไปได้ 2 × ${p} × ${n(radius)} = ${n(round)} เซนติเมตร`];
  const half = across ? `ใช้ ${n(2 * radius)} เป็นรัศมี แต่ ${n(2 * radius)} คือเส้นผ่านศูนย์กลาง` : `ใช้ 2 × รัศมี = ${n(2 * radius)} เป็นรัศมี แต่รัศมีคือ ${n(radius)}`;
  const story = r.pick(['wheel', 'wheel', 'rope', 'rate', 'measure'] as const);
  if (story === 'rope') {
    const reach = seven ? r.pick([7, 14, 21]) : r.pick([5, 10, 20]), ring = tidy(2 * P * reach), spins = r.int(2, 50), long = tidy((ring * spins) / 100), [what, act] = r.pick([['เชือก', 'ตักน้ำจากบ่อ'], ['สายยาง', 'รดน้ำ'], ['สายไฟ', 'ต่อไฟ']] as const), wound = `${what}พันรอบแกนกลมรัศมี ${n(reach)} เซนติเมตร`; need(tenths(long) && long >= 2 && long <= (what === 'เชือก' ? 20 : 40) && long !== spins && weight(long) <= 3);
    return backward ? {
      pattern: 'math.shape-turns', value: spins, show: inUnit('รอบ'), stem: `${wound} ดึงออกมา${act} ${n(long)} ${M} แกนหมุนกี่รอบ ${pi}`,
      slips: whole([spins * 2, () => `ใช้ ${p} × ${n(reach)} = ${n(tidy(ring / 2))} ลืมคูณ 2`], [spins / 2, () => `ใช้ 2 × ${n(reach)} = ${n(2 * reach)} เป็นรัศมี แต่รัศมีคือ ${n(reach)}`], [Math.round((long * 100) / (2 * reach)), () => `${n(tidy(long * 100))} ÷ ${n(2 * reach)} ได้${about((long * 100) / (2 * reach))} ลืมคูณ ${p}`], [spins / 10, () => `เปลี่ยน${M}เป็นเซนติเมตรผิด 1 ${M}มี 100 เซนติเมตร`], [spins * 10, () => `เปลี่ยน${M}เป็นเซนติเมตรเกินไป 10 เท่า`], [ring, () => `${n(ring)} เซนติเมตรคือ 1 รอบ โจทย์ถามจำนวนรอบ`]),
      steps: [`หมุน 1 รอบ ${what}ออกมา 2 × ${p} × ${n(reach)} = ${n(ring)} เซนติเมตร`, `${n(long)} ${M} = ${n(tidy(long * 100))} เซนติเมตร`, `หมุน ${n(tidy(long * 100))} ÷ ${n(ring)} = ${n(spins)} รอบ`], trap: `หมุน 1 รอบได้${what}ยาวเท่ารอบแกนพอดี และต้องใช้หน่วยเดียวกัน`, check: close(spins * ring, long * 100),
    } : {
      pattern: 'math.shape-turns', value: long, show: inUnit(M), stem: `${wound} ดึงออกมาจนแกนหมุนไป ${n(spins)} รอบ ได้${what}ยาวกี่${M} ${pi}`,
      slips: [...of(long / 2, () => `ใช้ ${p} × ${n(reach)} = ${n(tidy(ring / 2))} ลืมคูณ 2`), ...of(long * 2, () => `ใช้ 2 × ${n(reach)} = ${n(2 * reach)} เป็นรัศมี แต่รัศมีคือ ${n(reach)}`), ...of(long * 10, () => `เปลี่ยนเซนติเมตรเป็น${M}ผิด ต้องหาร 100`), ...of(long / 10, () => `เปลี่ยนเซนติเมตรเป็น${M}ผิด หารด้วย 1,000 ต้องหาร 100`), ...of((reach * spins) / 100, () => `เอารัศมีคูณจำนวนรอบ แต่ 1 รอบคือรอบแกน ${n(ring)} เซนติเมตร`)],
      steps: [`หมุน 1 รอบ ${what}ออกมา 2 × ${p} × ${n(reach)} = ${n(ring)} เซนติเมตร`, `${n(spins)} รอบได้ ${n(ring)} × ${n(spins)} = ${n(tidy(ring * spins))} เซนติเมตร`, `หาร 100 เป็น ${n(long)} ${M}`], trap: `หมุน 1 รอบได้${what}ยาวเท่ารอบแกน ไม่ใช่รัศมี`, check: close((long * 100) / spins / 2 / P, reach),
    };
  }
  if (story === 'rate') {
    const [ride, at7, at10, low, high] = r.pick([['จักรยาน', 35, 30, 40, 90], ['จักรยานเด็ก', 21, 20, 40, 90], ['รถเข็น', 14, 10, 20, 60], ['รถไถ', 70, 50, 10, 40], ['สามล้อถีบ', 28, 25, 30, 80]] as const), reach = seven ? at7 : at10, ring = tidy(2 * P * reach), rate = r.int(Math.ceil(low / 5), Math.floor(high / 5)) * 5, mins = r.int(2, 10), way = tidy((ring * rate * mins) / 100); need(weight(way) <= 4 && tenths(way) && rate !== mins);
    return {
      pattern: 'math.shape-turns', value: way, show: inUnit(M), stem: `ล้อ${ride}มีรัศมี ${n(reach)} เซนติเมตร หมุนนาทีละ ${n(rate)} รอบ ${n(mins)} นาทีไปได้ระยะทางกี่${M} ${pi}`,
      slips: [...of(way / 2, () => `ใช้ ${p} × ${n(reach)} = ${n(tidy(ring / 2))} ลืมคูณ 2`), ...of(way * 2, () => `ใช้ 2 × ${n(reach)} = ${n(2 * reach)} เป็นรัศมี แต่รัศมีคือ ${n(reach)}`), ...of(way / mins, () => `${n(tidy(way / mins))} ${M}คือระยะใน 1 นาที แต่ไป ${n(mins)} นาที`), ...of(way * 10, () => `เปลี่ยนเซนติเมตรเป็น${M}ผิด ต้องหาร 100`), ...of(way / 10, () => `เปลี่ยนเซนติเมตรเป็น${M}ผิด หารด้วย 1,000 ต้องหาร 100`), ...of((reach * rate * mins) / 100, () => `เอารัศมีคูณจำนวนรอบ แต่ 1 รอบคือรอบล้อ ${n(ring)} เซนติเมตร`)],
      steps: [`หมุน 1 รอบไปได้ 2 × ${p} × ${n(reach)} = ${n(ring)} เซนติเมตร`, `${n(mins)} นาทีหมุน ${n(rate)} × ${n(mins)} = ${n(rate * mins)} รอบ`, `ระยะทาง ${n(ring)} × ${n(rate * mins)} = ${n(tidy(ring * rate * mins))} เซนติเมตร หาร 100 เป็น ${n(way)} ${M}`], trap: 'หาจำนวนรอบทั้งหมดก่อน แล้วคูณด้วยความยาวรอบล้อ', check: close((way * 100) / ring, rate * mins),
    };
  }
  if (story === 'measure') {
    const reach = seven ? r.pick([7, 14, 21]) : r.pick([10, 20, 25]), ring = tidy(2 * P * reach), spins = r.int(3, 80) * 5, long = tidy((ring * spins) / 100), where = r.pick(['ถนนในหมู่บ้าน', 'ทางเท้าหน้าโรงเรียน', 'แนวท่อน้ำ', 'แนวรั้ววัด']), tool = `ใช้ล้อวัดระยะเส้นผ่านศูนย์กลาง ${n(2 * reach)} เซนติเมตรวัด${where}`; need(tenths(long) && long >= 10 && long !== spins && weight(long) <= 4);
    return backward ? {
      pattern: 'math.shape-turns', value: spins, show: inUnit('รอบ'), stem: `${tool}ซึ่งยาว ${n(long)} ${M} ล้อต้องหมุนกี่รอบ ${pi}`,
      slips: whole([spins / 2, () => `ใช้ ${n(2 * reach)} เป็นรัศมี แต่ ${n(2 * reach)} คือเส้นผ่านศูนย์กลาง`], [spins * 2, () => `ใช้ ${p} × ${n(reach)} = ${n(tidy(ring / 2))} ลืมคูณ 2`], [Math.round((long * 100) / (2 * reach)), () => `${n(tidy(long * 100))} ÷ ${n(2 * reach)} ได้${about((long * 100) / (2 * reach))} ลืมคูณ ${p}`], [spins / 10, () => `เปลี่ยน${M}เป็นเซนติเมตรผิด 1 ${M}มี 100 เซนติเมตร`], [spins * 10, () => `เปลี่ยน${M}เป็นเซนติเมตรเกินไป 10 เท่า`]),
      steps: [`หมุน 1 รอบวัดได้ ${p} × ${n(2 * reach)} = ${n(ring)} เซนติเมตร`, `${n(long)} ${M} = ${n(tidy(long * 100))} เซนติเมตร`, `หมุน ${n(tidy(long * 100))} ÷ ${n(ring)} = ${n(spins)} รอบ`], trap: 'หมุน 1 รอบวัดได้เท่ากับความยาวรอบล้อ และต้องใช้หน่วยเดียวกัน', check: close(spins * ring, long * 100),
    } : {
      pattern: 'math.shape-turns', value: long, show: inUnit(M), stem: `${tool} ล้อหมุนไป ${n(spins)} รอบ ${where}ยาวกี่${M} ${pi}`,
      slips: [...of(long * 2, () => `ใช้ ${n(2 * reach)} เป็นรัศมี แต่ ${n(2 * reach)} คือเส้นผ่านศูนย์กลาง`), ...of(long / 2, () => `ใช้ ${p} × ${n(reach)} = ${n(tidy(ring / 2))} ลืมคูณ 2`), ...of(long * 10, () => `เปลี่ยนเซนติเมตรเป็น${M}ผิด ต้องหาร 100`), ...of(long / 10, () => `เปลี่ยนเซนติเมตรเป็น${M}ผิด หารด้วย 1,000 ต้องหาร 100`), ...of((2 * reach * spins) / 100, () => `เอา ${n(2 * reach)} คูณจำนวนรอบ ลืมคูณ ${p}`)],
      steps: [`หมุน 1 รอบวัดได้ ${p} × ${n(2 * reach)} = ${n(ring)} เซนติเมตร`, `${n(spins)} รอบได้ ${n(ring)} × ${n(spins)} = ${n(tidy(ring * spins))} เซนติเมตร`, `หาร 100 เป็น ${n(long)} ${M}`], trap: 'หมุน 1 รอบวัดได้เท่ากับความยาวรอบล้อ ไม่ใช่เส้นผ่านศูนย์กลาง', check: close((long * 100) / spins / P, 2 * reach),
    };
  }
  return backward ? {
    pattern: 'math.shape-turns', value: turns, show: inUnit('รอบ'), stem: `${wheel} กลิ้งไปเป็นทาง ${n(go)} ${M} ล้อหมุนกี่รอบ ${pi}`,
    slips: whole([turns * 2, () => `ใช้ ${p} × รัศมี ลืมคูณ 2`], [turns / 2, () => half], [Math.round((go * 100) / (2 * radius)), () => `เอา ${n(tidy(go * 100))} เซนติเมตรหารด้วยเส้นผ่านศูนย์กลาง ${n(2 * radius)} ได้${about((go * 100) / (2 * radius))} ลืมคูณ ${p}`], [turns / 10, () => `เปลี่ยน${M}เป็นเซนติเมตรผิด 1 ${M}มี 100 เซนติเมตร`], [turns * 10, () => `เปลี่ยน${M}เป็นเซนติเมตรเกินไป 10 เท่า`]),
    steps: [...once, `${n(go)} ${M} = ${n(tidy(go * 100))} เซนติเมตร`, `หมุน ${n(tidy(go * 100))} ÷ ${n(round)} = ${n(turns)} รอบ`], trap: 'หมุน 1 รอบไปได้เท่ากับความยาวรอบวง และต้องใช้หน่วยเดียวกัน', check: close(turns * round, go * 100),
  } : {
    pattern: 'math.shape-turns', value: go, show: inUnit(M), stem: `${wheel} หมุนไป ${n(turns)} รอบ กลิ้งไปได้ระยะทางกี่${M} ${pi}`,
    slips: [...of(go / 2, () => `ใช้ ${p} × รัศมี ลืมคูณ 2`), ...of(go * 2, () => half), ...of(go * 10, () => `เปลี่ยนเซนติเมตรเป็น${M}ผิด ต้องหาร 100`), ...of(go / 10, () => `เปลี่ยนเซนติเมตรเป็น${M}ผิด หารด้วย 1,000 ต้องหาร 100`), ...of((radius * turns) / 100, () => `เอารัศมีคูณจำนวนรอบ แต่ 1 รอบคือความยาวรอบวง`)],
    steps: [...once, `${n(turns)} รอบได้ ${n(round)} × ${n(turns)} = ${n(tidy(round * turns))} เซนติเมตร`, `หาร 100 เป็น ${n(go)} ${M}`], trap: 'หมุน 1 รอบไปได้เท่ากับความยาวรอบวง ไม่ใช่รัศมี', check: close((go * 100) / turns / 2 / P, radius),
  };
}, ['shape-area', 'shape-triangle', 'shape-edge', 'shape-circle', 'shape-volume', 'shape-path', 'shape-right', 'shape-back', 'shape-compare', 'shape-turns']);

export const mathNumberMoreTemplates: Template[] = [hcf, setPart, exponent, chance, shape].map(oneStyle);
