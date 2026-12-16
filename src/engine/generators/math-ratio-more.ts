import type { Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { about, close, gcd, inPercent, inUnit, lcm, n, NAMES, need, ratioText, subSlips, twoNames, weight, type Problem, type Slip } from './problem.ts';
import { believable, quotedTemplate } from './quote.ts';

const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);
const ratio = (list: readonly number[]): string => list.map(n).join(' : ');
const listed = (names: readonly string[]): string => (names.length === 2 ? names.join('และ') : `${names.slice(0, -1).join(' ')} และ${names.at(-1) ?? ''}`);
const get = <T>(list: readonly T[], i: number): T => { const v = list[i]; need(v !== undefined); return v; };
const asRatio = (a: number, b: number, why: string): Slip => ({ value: a / b, text: ratioText(a, b), why });

// ---------------------------------------------------------------- one share or a gap is known

/** Things shared in a ratio. `before` and `after` stand round the name: "ใช้ปูน", "มาลีได้". */
interface Shared { unit: string; part: readonly [number, number, number]; names: readonly string[]; tell: (names: string) => string; before: string; after: string; total: string; /** Mixtures that people really make: there is more sand than cement. */ fits?: (parts: readonly number[]) => boolean }
const rising = (list: readonly number[]): boolean => list.every((v, i) => i === 0 || v > (list[i - 1] ?? 0));
const lastLeast = (list: readonly number[]): boolean => list.length < 3 || (list[2] ?? 0) < Math.min(list[0] ?? 0, list[1] ?? 0);
const shared = (r: Rng): Shared[] => [
  { unit: 'บาท', part: [100, 2, 30], names: r.shuffle(NAMES).slice(0, 3), tell: (x) => `${x}แบ่งเงินกัน`, before: '', after: 'ได้', total: 'เงินทั้งหมดมีกี่บาท' },
  { unit: 'ถัง', part: [1, 2, 12], names: ['ปูน', 'ทราย', 'หิน'], tell: (x) => `ช่างผสม${x}`, before: 'ใช้', after: '', total: 'ผสมแล้วใช้ของทั้งหมดกี่ถัง', fits: rising },
  { unit: 'คน', part: [1, 4, 30], names: ['ผู้ชาย', 'ผู้หญิง'], tell: (x) => `สำนักงานแห่งหนึ่งมี${x}`, before: 'มี', after: '', total: 'สำนักงานนี้มีคนทั้งหมดกี่คน' },
  { unit: 'มิลลิลิตร', part: [10, 2, 12], names: ['น้ำส้ม', 'โซดา', 'น้ำเชื่อม'], tell: (x) => `ร้านเครื่องดื่มผสม${x}`, before: 'ใช้', after: '', total: 'ผสมแล้วได้เครื่องดื่มกี่มิลลิลิตร', fits: lastLeast },
  { unit: 'ไร่', part: [1, 2, 9], names: ['ที่นา', 'ที่สวน', 'บ่อน้ำ'], tell: (x) => `ชาวนาคนหนึ่งแบ่งที่ดินเป็น${x}`, before: 'มี', after: '', total: 'ที่ดินทั้งหมดมีกี่ไร่', fits: lastLeast },
  { unit: 'เล่ม', part: [10, 3, 30], names: ['หนังสือภาษาไทย', 'หนังสือภาษาอังกฤษ', 'หนังสือเด็ก'], tell: (x) => `ห้องสมุดมี${x}`, before: 'มี', after: '', total: 'มีหนังสือสามประเภทนี้รวมกี่เล่ม' },
  { unit: 'ต้น', part: [1, 5, 40], names: ['มะม่วง', 'ขนุน', 'ลำไย'], tell: (x) => `สวนแห่งหนึ่งปลูก${x}`, before: 'ปลูก', after: '', total: 'ปลูกต้นไม้ทั้งหมดกี่ต้น' },
];

const ratioPart = quotedTemplate('math.ratio-part', 'math-ratio', [2], () => ['other', 'other', 'total', 'apart', 'gap-one', 'gap-one', 'gap-total'] as const, (r, _level, kind): Problem => {
  const t = r.pick(shared(r)), count = t.names.length === 2 || r.chance(0.5) ? 2 : 3, names = t.names.slice(0, count);
  const parts = names.map(() => r.int(2, 9)), all = sum(parts), one = r.int(t.part[1], t.part[2]) * t.part[0];
  need(new Set(parts).size === count && parts.reduce(gcd) === 1 && (t.fits?.(parts) ?? true));
  const [i, j] = r.shuffle(names.map((_, k) => k)) as [number, number], a = get(parts, i), b = get(parts, j), A = get(names, i), B = get(names, j);
  const open = `${t.tell(listed(names))} ตามอัตราส่วน ${ratio(parts)}`, say = (x: string): string => `${t.before}${x}${t.after}`;
  const total = all * one, show = inUnit(t.unit), total3 = count === 2 && t.names.length === 3 ? t.total.replace('สามประเภท', 'สองประเภท') : t.total;
  if (kind === 'gap-one' || kind === 'gap-total') {
    need(a > b);
    const gap = (a - b) * one, k = r.pick(names.map((_, x) => x)), c = get(parts, k), C = get(names, k), whole = kind === 'gap-total';
    return {
      pattern: 'math.ratio-part-gap', value: whole ? total : c * one, show,
      stem: `${open} ${say(A)}มากกว่า${B} ${n(gap)} ${t.unit} ${whole ? total3 : `${say(C)}กี่${t.unit}`}`,
      slips: [
        ...(whole
          ? [{ value: (gap * all) / a, why: `คิดว่า ${n(gap)} คือส่วนของ${A}ทั้ง ${n(a)} ส่วน ที่จริงเป็นแค่ผลต่าง ${n(a - b)} ส่วน` }, { value: gap * all, why: `เอา ${n(gap)} คูณ ${n(all)} เลย ลืมหารด้วย ${n(a - b)} ส่วนก่อน` }, ...names.map((x, y) => ({ value: get(parts, y) * one, why: `นี่คือส่วนของ${x}อย่างเดียว โจทย์ถามทั้งหมด` })), { value: total - c * one, why: `นี่คือทั้งหมดที่ยังไม่รวมส่วนของ${C} ${n(c * one)} ${t.unit}` }, { value: total + gap, why: `บวกผลต่าง ${n(gap)} ซ้ำอีกครั้ง แต่ ${n(total)} รวมครบ ${n(all)} ส่วนแล้ว` }]
          : [{ value: (gap / all) * c, why: `เอา ${n(gap)} ไปหารด้วยผลรวม ${n(all)} ส่วน ที่จริง ${n(gap)} เป็นแค่ผลต่าง ${n(a - b)} ส่วน` }, { value: gap * c, why: `คูณ ${n(c)} เลย ลืมหารด้วย ${n(a - b)} ส่วนก่อน` }, ...names.flatMap((x, y) => (y === k ? [] : [{ value: get(parts, y) * one, why: `นี่คือส่วนของ${x} โจทย์ถาม${C}` }])), { value: total, why: 'นี่คือทั้งหมดรวมกัน' }]),
        { value: one, why: 'นี่คือ 1 ส่วน ยังไม่ได้คูณจำนวนส่วน' },
        { value: (gap / a) * (whole ? all : c), why: `เอา ${n(gap)} ไปหารด้วย ${n(a)} ซึ่งเป็นส่วนของ${A}อย่างเดียว` },
      ],
      steps: [`ผลต่างของ${A}กับ${B}คือ ${n(a)} − ${n(b)} = ${n(a - b)} ส่วน`, a - b === 1 ? `1 ส่วนจึงเท่ากับผลต่าง ${n(gap)} ${t.unit}` : `${n(a - b)} ส่วนคือ ${n(gap)} ${t.unit} ดังนั้น 1 ส่วน = ${n(gap)} ÷ ${n(a - b)} = ${n(one)} ${t.unit}`, whole ? `รวม ${parts.map(n).join(' + ')} = ${n(all)} ส่วน = ${n(one)} × ${n(all)} = ${n(total)} ${t.unit}` : `${C} ${n(c)} ส่วน = ${n(one)} × ${n(c)} = ${n(c * one)} ${t.unit}`],
      trap: `${n(gap)} คือผลต่าง ต้องหารด้วยผลต่างของส่วน ${n(a - b)} ไม่ใช่ผลรวม ${n(all)}`,
      check: close((gap / (a - b)) * all, total) && sum(parts.map((x) => x * one)) === total,
    };
  }
  const known = a * one, first = `${n(known)} ${t.unit}คือ ${n(a)} ส่วน ดังนั้น 1 ส่วน = ${n(known)} ÷ ${n(a)} = ${n(one)} ${t.unit}`, told = `${open} ${say(A)} ${n(known)} ${t.unit}`;
  const trap = `${n(known)} คือส่วนของ${A} ต้องหารด้วย ${n(a)} ไม่ใช่ผลรวม ${n(all)}`;
  if (kind === 'total') return {
    pattern: 'math.ratio-part-share', value: total, show, stem: `${told} ${total3}`,
    slips: [
      { value: known * all, why: `เอา ${n(known)} คูณ ${n(all)} เลย ลืมหารด้วย ${n(a)} ก่อน` },
      { value: total - known, why: `นี่คือส่วนที่ไม่ใช่${A} ยังไม่ได้รวม ${n(known)}` },
      { value: (known * all) / b, why: `หารด้วย ${n(b)} ซึ่งเป็นส่วนของ${B} แต่ ${n(known)} เป็นของ${A}` },
      { value: total + known, why: `รวม ${n(known)} ซ้ำสองครั้ง` },
      { value: known * count, why: `คูณ ${n(count)} เหมือนทุกส่วนเท่ากัน แต่แต่ละส่วนไม่เท่ากัน` },
      { value: b * one, why: `นี่คือส่วนของ${B} โจทย์ถามทั้งหมด` },
    ],
    steps: [first, `รวม ${parts.map(n).join(' + ')} = ${n(all)} ส่วน`, `ทั้งหมด = ${n(one)} × ${n(all)} = ${n(total)} ${t.unit}`], trap, check: close((total * a) / all, known),
  };
  if (kind === 'apart') { need(b - a > 1); const gap = (b - a) * one; return {
    pattern: 'math.ratio-part-share', value: gap, show, stem: `${told} ${say(B)}มากกว่า${A}กี่${t.unit}`,
    slips: [
      { value: b * one, why: `นี่คือส่วนของ${B} โจทย์ถามว่ามากกว่ากันเท่าไร` },
      { value: one, why: `นี่คือ 1 ส่วน แต่ผลต่างคือ ${n(b)} − ${n(a)} = ${n(b - a)} ส่วน` },
      { value: (known * (b - a)) / all, why: `เอา ${n(known)} ไปหารผลรวม ${n(all)} ส่วน ที่จริงเป็นแค่ ${n(a)} ส่วนของ${A}` },
      { value: (known * (b - a)) / b, why: `หารด้วย ${n(b)} ซึ่งเป็นส่วนของ${B} แต่ ${n(known)} เป็นของ${A}` },
      { value: (a + b) * one, why: `นี่คือสองส่วนรวมกัน ต้องลบกัน` },
      { value: known, why: `นี่คือส่วนของ${A}ที่โจทย์บอกมาแล้ว` },
    ],
    steps: [first, `ผลต่างคือ ${n(b)} − ${n(a)} = ${n(b - a)} ส่วน`, `${n(one)} × ${n(b - a)} = ${n(gap)} ${t.unit}`], trap, check: close(b * one - known, gap),
  }; }
  return {
    pattern: 'math.ratio-part-share', value: b * one, show, stem: `${told} ${say(B)}กี่${t.unit}`,
    slips: [
      { value: (known * b) / all, why: `เอา ${n(known)} ไปหารผลรวม ${n(all)} ส่วน ที่จริงเป็นแค่ ${n(a)} ส่วนของ${A}` },
      { value: (known * a) / b, why: `คิดว่า ${n(known)} คือ ${n(b)} ส่วน แล้วคูณ ${n(a)} แต่ ${n(known)} เป็นของ${A}ซึ่งมี ${n(a)} ส่วน` },
      { value: one, why: `นี่คือ 1 ส่วน ${B}มี ${n(b)} ส่วน` },
      { value: Math.abs(b - a) >= known / 20 ? known + b - a : 0, why: `เอาผลต่างของอัตราส่วนไปบวกหรือลบตรง ๆ แต่ 1 ส่วนคือ ${n(one)} ${t.unit}` },
      { value: total, why: 'นี่คือทั้งหมดรวมกัน' },
      ...(count === 3 ? [{ value: get(parts, 3 - i - j) * one, why: `นี่คือส่วนของ${get(names, 3 - i - j)} โจทย์ถาม${B}` }] : []),
      { value: Math.abs(b - a) * one, why: `นี่คือผลต่างของสองส่วน ไม่ใช่ส่วนของ${B}` },
    ],
    steps: [first, `${B} ${n(b)} ส่วน = ${n(one)} × ${n(b)} = ${n(b * one)} ${t.unit}`], trap, check: close((b * one) / known, b / a),
  };
}, ['ratio-part-share', 'ratio-part-gap']);

// ---------------------------------------------------------------- joining two ratios

interface Chained { unit: string; part: readonly [number, number, number]; of: string; names: readonly string[]; say: (x: string) => string; total: string; together: string; /** Believable amounts for one name. */ fits: (name: string, amount: number) => boolean }
/** Believable prices of one kilogram of fruit, in baht. */
const FRUIT: Record<string, readonly [number, number]> = { ส้ม: [30, 90], ฝรั่ง: [20, 60], มะม่วง: [25, 120], องุ่น: [70, 250] };
const chains = (r: Rng): Chained[] => [
  { unit: 'บาท', part: [100, 1, 9], of: 'เงินของ', names: r.shuffle(NAMES).slice(0, 3), say: (x) => `${x}มีเงิน`, total: 'สามคนมีเงินรวมกันกี่บาท', together: 'ทั้งสามคนมีเงินรวมกัน', fits: () => true },
  { unit: 'คน', part: [1, 2, 6], of: 'จำนวนคนของ', names: r.shuffle(['ฝ่ายบัญชี', 'ฝ่ายขาย', 'ฝ่ายช่าง', 'ฝ่ายบุคคล']).slice(0, 3), say: (x) => `${x}มี`, total: 'สามฝ่ายมีคนรวมกันกี่คน', together: 'ทั้งสามฝ่ายมีคนรวมกัน', fits: (_, v) => v >= 3 && v <= 90 },
  { unit: 'บาท', part: [1, 2, 9], of: 'ราคาต่อกิโลกรัมของ', names: r.shuffle(['ส้ม', 'ฝรั่ง', 'มะม่วง', 'องุ่น']).slice(0, 3), say: (x) => `${x}กิโลกรัมละ`, total: 'ซื้ออย่างละ 1 กิโลกรัม จ่ายรวมกี่บาท', together: 'ทั้งสามอย่างรวมกันได้', fits: (x, v) => { const [low, high] = FRUIT[x] ?? [0, 0]; return v >= low && v <= high; } },
  { unit: 'คัน', part: [1, 2, 8], of: 'จำนวน', names: r.shuffle(['รถเก๋ง', 'รถกระบะ', 'รถตู้', 'รถจักรยานยนต์']).slice(0, 3), say: (x) => `มี${x}`, total: 'รถสามชนิดนี้มีรวมกี่คัน', together: 'ทั้งสามอย่างรวมกันได้', fits: () => true },
  { unit: 'กิโลกรัม', part: [1, 2, 15], of: 'น้ำหนักของ', names: r.shuffle(['น้ำตาล', 'แป้ง', 'เนย']), say: (x) => `ใช้${x}`, total: 'ใช้สามอย่างรวมกันกี่กิโลกรัม', together: 'ทั้งสามอย่างรวมกันได้', fits: (_, v) => v <= 120 },
  { unit: 'เล่ม', part: [1, 2, 15], of: 'จำนวน', names: r.shuffle(['นิยาย', 'หนังสือเรียน', 'หนังสือเด็ก', 'นิตยสาร']).slice(0, 3), say: (x) => `มี${x}`, total: 'สามอย่างนี้มีรวมกี่เล่ม', together: 'ทั้งสามอย่างรวมกันได้', fits: () => true },
];

/** How the two sentences name the shared one: in the middle, first in both, or last in both. Each tells which of the sentences is turned round. */
const ORDERS = [[false, false], [false, false], [false, false], [true, false], [true, false], [false, true], [false, true]] as const;
const ratioJoin = quotedTemplate('math.ratio-join', 'math-ratio', [3], () => ['ratio', 'ratio', 'end', 'total', 'split'] as const, (r, _level, kind): Problem => {
  // A : B = a : b and B : C = c : d. B is the shared name.
  const t = r.pick(chains(r)), [A, B, C] = [get(t.names, 0), get(t.names, 1), get(t.names, 2)], amount = kind !== 'ratio', [a, b, c, d] = [r.int(amount ? 2 : 1, 9), r.int(2, 9), r.int(2, 9), r.int(amount ? 2 : 1, 9)];
  need(a !== b && c !== d && b !== c && gcd(a, b) === 1 && gcd(c, d) === 1);
  const m = lcm(b, c), x = (a * m) / b, z = (d * m) / c, both = x + m + z, one = t.part[0] * r.int(t.part[1], t.part[2]);
  need(m <= 24 && x !== z && x <= 40 && z <= 40 && gcd(gcd(x, m), z) === 1 && t.fits(A, x * one) && t.fits(B, m * one) && t.fits(C, z * one));
  const [turn1, turn2] = r.pick(ORDERS), middle = !turn1 && !turn2, first = turn1 ? [b, a] as const : [a, b] as const, second = turn2 ? [d, c] as const : [c, d] as const;
  const say1 = turn1 ? `${B}ต่อ${A}` : `${A}ต่อ${B}`, say2 = turn2 ? `${C}ต่อ${B}` : `${B}ต่อ${C}`;
  const open = `อัตราส่วน${t.of}${say1}เป็น ${ratio(first)} และ${t.of}${say2}เป็น ${ratio(second)}`, show = inUnit(t.unit);
  const scale = (p: number, q: number, by: number): string => (by === 1 ? `${ratio([p, q])} ใช้ได้เลย` : `${ratio([p, q])} คูณ ${n(by)} ได้ ${ratio([p * by, q * by])}`);
  const turned = [...(turn1 ? [`${say1} ${ratio(first)} สลับเป็น${A}ต่อ${B} ${ratio([a, b])}`] : []), ...(turn2 ? [`${say2} ${ratio(second)} สลับเป็น${B}ต่อ${C} ${ratio([c, d])}`] : [])].join(' และ ');
  const join = [middle ? `${B}อยู่ในทั้งสองอัตราส่วน เป็น ${n(b)} กับ ${n(c)} ต้องทำให้เป็น ${n(m)} เท่ากัน` : `เอา${B}ที่ซ้ำกันไว้ตรงกลาง: ${turned}`, `${middle ? '' : `ทำ${B}เป็น ${n(m)} ทั้งคู่: `}${scale(a, b, m / b)} และ ${scale(c, d, m / c)}`, `${A} : ${B} : ${C} = ${ratio([x, m, z])}`];
  const trap = `${B}เป็น ${n(b)} ในอัตราส่วนหนึ่ง และเป็น ${n(c)} ในอีกอัตราส่วนหนึ่ง ต้องทำให้เท่ากันก่อนจึงต่อกันได้`;
  const check = close(x / m, a / b) && close(m / z, c / d), uneven = `${B}ยังเป็น ${n(b)} กับ ${n(c)} ไม่เท่ากัน`;
  if (kind === 'ratio') return {
    pattern: 'math.ratio-join-ratio', value: x / z, text: ratioText(x, z), show: n, stem: `${open} อัตราส่วน${t.of}${A}ต่อ${C}เป็นเท่าไร`,
    slips: [
      asRatio(a, d, `เอา ${n(a)} กับ ${n(d)} มาต่อกันเลย ทั้งที่${uneven}`),
      ...(middle ? [] : [asRatio(first[0] * second[0], first[1] * second[1], `ต่อ ${ratio(first)} กับ ${ratio(second)} ทันที โดยไม่ได้สลับให้${B}อยู่ตรงกลาง`)]),
      asRatio(z, x, `${n(z)} กับ ${n(x)} ถูก แต่สลับลำดับ โจทย์ถาม${A}ก่อน${C}`),
      ...(middle ? [asRatio(a * d, b * c, `เอาตัวนอก ${n(a)} × ${n(d)} กับตัวใน ${n(b)} × ${n(c)} ซึ่งไม่ได้ทำให้${B}เท่ากัน`)] : []),
      asRatio(first[0] + second[0], first[1] + second[1], `เอา ${ratio(first)} กับ ${ratio(second)} มาบวกกันตรง ๆ`),
      asRatio(x, m, `นี่คือ${A}ต่อ${B} โจทย์ถาม${A}ต่อ${C}`),
      asRatio(m, z, `นี่คือ${B}ต่อ${C} โจทย์ถาม${A}ต่อ${C}`),
    ],
    steps: [...join, `${A}ต่อ${C} = ${ratio([x, z])}${gcd(x, z) > 1 ? ` = ${ratioText(x, z)}` : ''}`], trap, check,
  };
  const [X, , Z] = [x * one, m * one, z * one], total = both * one;
  need(total <= 60_000);
  const wise = (key: number, slips: Slip[]): Slip[] => believable(slips, Math.max(2 * t.part[0], key / 6), 6 * key);
  if (kind === 'end') return {
    pattern: 'math.ratio-join-amount', value: Z, show, stem: `${open} ${t.say(A)} ${n(X)} ${t.unit} ${t.say(C)}กี่${t.unit}`,
    slips: wise(Z, [
      { value: (X * d) / a, why: `เทียบ ${n(a)} กับ ${n(d)} เลย ทั้งที่${uneven}` },
      { value: m * one, why: `นี่คือของ${B} โจทย์ถาม${C}` },
      { value: (X * x) / z, why: `สลับส่วนกัน ${A}มี ${n(x)} ส่วน ${C}มี ${n(z)} ส่วน` },
      { value: one * d, why: `1 ส่วนคือ ${n(one)} แล้วคูณ ${n(d)} แต่หลังทำให้${B}เท่ากัน ${C}เป็น ${n(z)} ส่วน` },
      { value: total, why: `นี่คือยอดรวมของทั้งสาม โจทย์ถาม${C}` },
      { value: (X * d) / c, why: `เอา ${ratio(second)} ไปใช้กับ${A} แต่อัตราส่วนนั้นเป็นของ${say2}` },
    ]),
    steps: [...join, `${A} ${n(x)} ส่วนคือ ${n(X)} ${t.unit} 1 ส่วน = ${n(X)} ÷ ${n(x)} = ${n(one)} ${t.unit}`, `${C} ${n(z)} ส่วน = ${n(one)} × ${n(z)} = ${n(Z)} ${t.unit}`], trap, check: check && close((X * b * d) / (a * c), Z),
  };
  if (kind === 'total') return {
    pattern: 'math.ratio-join-amount', value: total, show, stem: `${open} ${t.say(A)} ${n(X)} ${t.unit} ${t.total}`,
    slips: wise(total, [
      { value: (X * (a + b + d)) / a, why: `รวมเป็น ${n(a)} + ${n(b)} + ${n(d)} = ${n(a + b + d)} ส่วน ทั้งที่${uneven}` },
      { value: (X * (a + b + c + d)) / a, why: `นับ${B}สองครั้งเป็น ${n(b)} กับ ${n(c)} ส่วน` },
      { value: total - X, why: `ยังไม่ได้รวมของ${A} ${n(X)} ${t.unit}` },
      { value: total + m * one, why: `นับ${B} ${n(m * one)} ${t.unit}ซ้ำสองครั้ง` },
      { value: X * 3, why: `เอา ${n(X)} คูณ 3 เหมือนทั้งสามอย่างเท่ากัน` },
      { value: X + Z, why: `ลืมรวมของ${B} ${n(m * one)} ${t.unit}` },
    ]),
    steps: [...join, `${n(X)} คือ ${n(x)} ส่วน 1 ส่วน = ${n(X)} ÷ ${n(x)} = ${n(one)} ${t.unit}`, `รวม ${n(x)} + ${n(m)} + ${n(z)} = ${n(both)} ส่วน = ${n(one)} × ${n(both)} = ${n(total)} ${t.unit}`], trap, check: check && close(X + (X * b) / a + (X * b * d) / (a * c), total),
  };
  need(!t.total.includes('จ่าย'));
  const k = r.int(0, 2), who = get([A, B, C], k), parts = [x, m, z], value = get(parts, k) * one, raw = get([a, b, d], k);
  return {
    pattern: 'math.ratio-join-amount', value, show, stem: `${open} ${t.together} ${n(total)} ${t.unit} ${t.say(who)}กี่${t.unit}`,
    slips: wise(value, [
      { value: (total * raw) / (a + b + d), why: `แบ่งเป็น ${n(a)} + ${n(b)} + ${n(d)} = ${n(a + b + d)} ส่วน ทั้งที่${uneven}` },
      { value: (total * raw) / (a + b + c + d), why: `นับ${B}สองครั้ง ทำให้ได้ ${n(a + b + c + d)} ส่วน` },
      ...[A, B, C].flatMap((w, i) => (i === k ? [] : [{ value: get(parts, i) * one, why: `นี่คือของ${w} โจทย์ถาม${who}` }])),
      { value: total / 3, why: `เอา ${n(total)} หาร 3 เหมือนทั้งสามอย่างเท่ากัน` },
      { value: one * raw, why: `1 ส่วนคือ ${n(one)} แล้วคูณ ${n(raw)} แต่หลังทำให้${B}เท่ากัน ${who}เป็น ${n(get(parts, k))} ส่วน` },
    ]),
    steps: [...join, `รวม ${n(x)} + ${n(m)} + ${n(z)} = ${n(both)} ส่วน 1 ส่วน = ${n(total)} ÷ ${n(both)} = ${n(one)} ${t.unit}`, `${who} ${n(get(parts, k))} ส่วน = ${n(one)} × ${n(get(parts, k))} = ${n(value)} ${t.unit}`], trap, check: check && close(value / get(parts, k), total / both),
  };
}, ['ratio-join-ratio', 'ratio-join-amount']);

// ---------------------------------------------------------------- the ratio after a change

interface Moving {
  unit: string; part: readonly [number, number, number]; step: readonly [number, number, number]; pair: readonly [string, string];
  open: string; say: (x: string) => string; plus: (k: string) => string; minus: (k: string) => string;
  onePlus?: (x: string, k: string) => string; oneMinus?: (x: string, k: string) => string; need?: (x: string) => string; leave?: (x: string) => string; /** The event in a question about what comes after it; "หลัง" and `plus` or `minus` where it is missing. */ later?: (k: string) => string; label: string; least?: number; most?: number; both: string;
}
const movings = (r: Rng): Moving[] => {
  const [a, b] = twoNames(r);
  return [
    { unit: 'คน', part: [1, 3, 20], step: [1, 2, 20], pair: ['ผู้ชาย', 'ผู้หญิง'], open: 'สำนักงานแห่งหนึ่งมีผู้ชายต่อผู้หญิงเป็น', say: (x) => `มี${x}`, plus: (k) => `รับผู้ชายและผู้หญิงเพิ่มฝั่งละ ${k} คน`, minus: (k) => `ผู้ชายและผู้หญิงลาออกฝั่งละ ${k} คน`, onePlus: (x, k) => `รับ${x}เพิ่ม ${k} คน`, oneMinus: (x, k) => `${x}ลาออก ${k} คน`, need: (x) => `ต้องรับ${x}เพิ่มกี่คน`, leave: (x) => `ต้องย้าย${x}ไปที่อื่นกี่คน`, label: 'ผู้ชายต่อผู้หญิง', both: 'ทั้งสองฝั่งรวมกันมีกี่คน' },
    { unit: 'บาท', part: [1000, 2, 8], step: [1000, 1, 8], least: 9000, most: 60000, pair: [a, b], open: `เงินเดือนของ${a}ต่อ${b}เป็น`, say: (x) => `${x}ได้เงินเดือน`, plus: (k) => `ทั้งสองคนได้ขึ้นเงินเดือนคนละ ${k} บาท`, minus: (k) => `ทั้งสองคนถูกลดเงินเดือนคนละ ${k} บาท`, onePlus: (x, k) => `${x}ได้ขึ้นเงินเดือน ${k} บาท`, need: (x) => `${x}ต้องได้ขึ้นเงินเดือนกี่บาท`, label: `เงินเดือนของ${a}ต่อ${b}`, both: 'เงินเดือนของสองคนรวมกันกี่บาท' },
    { unit: 'ปี', part: [1, 2, 12], step: [1, 2, 15], least: 5, most: 75, pair: [a, b], open: `อายุของ${a}ต่อ${b}เป็น`, say: (x) => `${x}อายุ`, plus: (k) => `เวลาผ่านไป ${k} ปี`, later: (k) => `อีก ${k} ปีข้างหน้า`, minus: (k) => `ย้อนกลับไป ${k} ปีก่อน`, label: `อายุของ${a}ต่อ${b}`, both: 'อายุของสองคนรวมกันกี่ปี' },
    { unit: 'บาท', part: [100, 2, 15], step: [100, 1, 15], pair: [a, b], open: `เงินเก็บของ${a}ต่อ${b}เป็น`, say: (x) => `${x}มีเงินเก็บ`, plus: (k) => `ทั้งสองคนเก็บเงินเพิ่มคนละ ${k} บาท`, minus: (k) => `ทั้งสองคนถอนไปใช้คนละ ${k} บาท`, onePlus: (x, k) => `${x}เก็บเงินเพิ่ม ${k} บาท`, oneMinus: (x, k) => `${x}ถอนไปใช้ ${k} บาท`, need: (x) => `${x}ต้องเก็บเพิ่มกี่บาท`, leave: (x) => `${x}ต้องถอนออกกี่บาท`, label: `เงินเก็บของ${a}ต่อ${b}`, both: 'เงินเก็บของสองคนรวมกันกี่บาท' },
    { unit: 'ลูก', part: [1, 2, 12], step: [1, 2, 15], pair: ['ลูกบอลสีแดง', 'ลูกบอลสีขาว'], open: 'ในกล่องมีลูกบอลสีแดงต่อลูกบอลสีขาวเป็น', say: (x) => `มี${x}`, plus: (k) => `ใส่เพิ่มสีละ ${k} ลูก`, minus: (k) => `หยิบออกสีละ ${k} ลูก`, onePlus: (x, k) => `ใส่${x}เพิ่ม ${k} ลูก`, oneMinus: (x, k) => `หยิบ${x}ออก ${k} ลูก`, need: (x) => `ต้องใส่${x}เพิ่มกี่ลูก`, leave: (x) => `ต้องหยิบ${x}ออกกี่ลูก`, label: 'ลูกบอลสีแดงต่อลูกบอลสีขาว', both: 'สองสีรวมกันมีกี่ลูก' },
    { unit: 'ตัว', part: [1, 3, 15], step: [1, 2, 20], pair: ['วัว', 'แพะ'], open: 'ฟาร์มแห่งหนึ่งมีวัวต่อแพะเป็น', say: (x) => `มี${x}`, plus: (k) => `ซื้อเพิ่มอย่างละ ${k} ตัว`, minus: (k) => `ขายไปอย่างละ ${k} ตัว`, onePlus: (x, k) => `ซื้อ${x}เพิ่ม ${k} ตัว`, oneMinus: (x, k) => `ขาย${x}ไป ${k} ตัว`, need: (x) => `ต้องซื้อ${x}เพิ่มกี่ตัว`, leave: (x) => `ต้องขาย${x}ไปกี่ตัว`, label: 'วัวต่อแพะ', both: 'วัวกับแพะรวมกันมีกี่ตัว' },
    { unit: 'เล่ม', part: [1, 4, 30], step: [1, 4, 40], pair: ['หนังสือภาษาไทย', 'หนังสือภาษาอังกฤษ'], open: 'ชั้นหนังสือมีหนังสือภาษาไทยต่อหนังสือภาษาอังกฤษเป็น', say: (x) => `มี${x}`, plus: (k) => `วางเพิ่มอย่างละ ${k} เล่ม`, minus: (k) => `หยิบออกอย่างละ ${k} เล่ม`, onePlus: (x, k) => `วาง${x}เพิ่ม ${k} เล่ม`, oneMinus: (x, k) => `หยิบ${x}ออก ${k} เล่ม`, need: (x) => `ต้องวาง${x}เพิ่มกี่เล่ม`, leave: (x) => `ต้องหยิบ${x}ออกกี่เล่ม`, label: 'หนังสือภาษาไทยต่อหนังสือภาษาอังกฤษ', both: 'สองอย่างรวมกันมีกี่เล่ม' },
  ];
};

const ratioChange = quotedTemplate('math.ratio-change', 'math-ratio', [3, 4], (level) => (level === 3 ? (['both', 'both', 'side'] as const) : (['start', 'start', 'start-side', 'need', 'need', 'leave', 'leave'] as const)), (r, _level, kind): Problem => {
  const t = r.pick(movings(r)), [A, B] = t.pair, a = r.int(1, 9), b = r.int(1, 9), one = t.part[0] * r.int(t.part[1], t.part[2]), k = t.step[0] * r.int(t.step[1], t.step[2]);
  need(a !== b && gcd(a, b) === 1);
  const x = a * one, y = b * one, show = inUnit(t.unit), first = r.chance(0.5), gone = r.chance(0.4), dir = gone ? -1 : 1, open = `${t.open} ${ratio([a, b])}`; need(!gone || t.unit !== 'ปี');
  // Pay is not cut for two people at once, and a raise is at most three tenths of the pay.
  const pay = t.least === 9000; need(!pay || kind === 'need' || (kind !== 'leave' && !gone && k <= 0.3 * Math.min(x, y)));
  need(Math.min(x, y) >= (t.least ?? 4) && Math.max(x, y) <= (t.most ?? Infinity));
  // Nothing more than doubles at once; years pass on their own.
  need(gone || t.unit === 'ปี' || k <= 0.8 * Math.max(x, y));
  const verb = gone ? 'ลบ' : 'บวก';
  if (kind === 'need' || kind === 'leave') {
    const leave = kind === 'leave', ask = leave ? t.leave : t.need; need(ask !== undefined);
    // Only the second one grows or shrinks, until the ratio is c : d. It rarely doubles and never loses more than half.
    const [c, d] = [r.int(1, 9), r.int(1, 9)], target = (x * d) / c, moved = leave ? y - target : target - y, limit = leave ? r.pick([0.3, 0.4, 0.5]) : pay ? 0.35 : r.pick([0.4, 0.5, 0.6, 0.6, 1]);
    need(gcd(c, d) === 1 && Number.isInteger(target) && moved > 0 && moved <= limit * y && target >= 4 && target <= (t.most ?? Infinity) && (t.unit !== 'บาท' || moved % 100 === 0));
    const known = r.chance(0.5), part = x / c, after = leave ? 'ลดแล้ว' : 'เพิ่มแล้ว';
    // The change is the smallest number of all too often when the numbers are drawn freely.
    need(Number.isInteger(part) && (r.chance(0.12) || [one, part, Math.abs(target - x), Math.abs(x - y)].filter((v) => v > 0 && v < moved).length >= 2));
    return {
      pattern: leave ? 'math.ratio-change-leave' : 'math.ratio-change-need', value: moved, show, stem: `${open} ${known ? `${t.say(A)} ${n(x)}` : `${t.say(B)} ${n(y)}`} ${t.unit} ${ask(B)} อัตราส่วนจึงจะเป็น ${ratio([c, d])}`,
      slips: [
        { value: target, why: `นี่คือจำนวนของ${B}หลัง${after} โจทย์ถามเฉพาะส่วนที่${leave ? 'ลด' : 'เพิ่ม'}` },
        ...((d - b) * (leave ? -1 : 1) > 0 ? [{ value: Math.abs(d - b) * one, why: `เอา ${n(Math.max(b, d))} − ${n(Math.min(b, d))} = ${n(Math.abs(d - b))} ส่วนมาคูณ 1 ส่วนเดิม ${n(one)} แต่ 1 ส่วนใหม่คือ ${n(part)}` }] : []),
        { value: y, why: `นี่คือจำนวนของ${B}ตอนแรก ยังไม่ได้เทียบกับ ${n(target)}` },
        { value: x, why: `นี่คือจำนวนของ${A} ซึ่งไม่เปลี่ยน` },
        { value: part, why: `นี่คือ 1 ส่วนใหม่ ยังไม่ได้คูณ ${n(d)} แล้วเทียบกับของเดิม ${n(y)}` },
        { value: Math.abs(target - x), why: `นี่คือผลต่างของ${A} ${n(x)} กับ${B} ${n(target)} หลัง${after}` },
        { value: one, why: `นี่คือ 1 ส่วนเดิม ยังไม่ได้หาว่า${B}ต้องเป็นเท่าไร` },
        { value: Math.abs(x - y), why: `นี่คือผลต่างของ${A}กับ${B}ตอนแรก ${n(Math.max(x, y))} − ${n(Math.min(x, y))}` },
        { value: target + y, why: `เอา ${n(target)} กับ ${n(y)} มาบวกกัน ต้องลบกัน` },
      ],
      steps: [`1 ส่วนเดิม = ${known ? `${n(x)} ÷ ${n(a)}` : `${n(y)} ÷ ${n(b)}`} = ${n(one)} ตอนแรก${A} ${n(x)} กับ${B} ${n(y)} ${t.unit}`, `${A}ไม่เปลี่ยน ${n(x)} ${t.unit}คือ ${n(c)} ส่วนใหม่ 1 ส่วนใหม่ = ${n(x)} ÷ ${n(c)} = ${n(part)}`, `${B}ต้องเป็น ${n(d)} ส่วนใหม่ = ${n(part)} × ${n(d)} = ${n(target)} ${t.unit}`, leave ? `ต้องลดลง ${n(y)} − ${n(target)} = ${n(moved)} ${t.unit}` : `ต้องเพิ่ม ${n(target)} − ${n(y)} = ${n(moved)} ${t.unit}`],
      trap: part === one ? `${n(y)} คือของเดิมของ${B} ต้องหาก่อนว่า${B}ใหม่เป็นเท่าไร โดยเริ่มจาก${A}ที่ไม่เปลี่ยน` : `1 ส่วนใหม่คือ ${n(part)} ไม่ใช่ ${n(one)} ต้องเริ่มจาก${A}ที่ไม่เปลี่ยน`, check: close(x / (y + (leave ? -moved : moved)), c / d) && close(x / y, a / b),
    };
  }
  if (kind === 'start' || kind === 'start-side') {
    const side = kind === 'start-side';
    if (side) need((gone ? t.oneMinus : t.onePlus) !== undefined);
    const x2 = x + dir * k, y2 = side ? y : y + dir * k, g = gcd(x2, y2), c = x2 / g, d = y2 / g;
    need(x2 > 0 && y2 > 0 && c <= 12 && d <= 12 && c !== d && a / b !== c / d && x2 >= (t.least ?? 4) && y2 >= (t.least ?? 4) && Math.max(x2, y2) <= (t.most ?? Infinity));
    // What does not change: the other side, or the gap between the two.
    const still = side ? lcm(b, d) : lcm(Math.abs(a - b), Math.abs(c - d)), p = still / (side ? b : Math.abs(a - b)), q = still / (side ? d : Math.abs(c - d)), [a1, b1, c1, d1] = [a * p, b * p, c * q, d * q];
    const moved = Math.abs(c1 - a1), part = k / moved;
    need((side ? b1 === d1 : Math.abs(a1 - b1) === Math.abs(c1 - d1)) && moved > 0 && Math.max(a1, b1, c1, d1) <= 60);
    const ask = r.pick(['old', 'old', 'total', 'new'] as const), who = side ? A : first ? A : B, mine = who === A, old = mine ? x : y, now = mine ? x2 : y2;
    const value = ask === 'old' ? old : ask === 'total' ? x + y : now, partOld = mine ? a1 : b1, partNow = mine ? c1 : d1;
    const event = side ? ((gone ? t.oneMinus : t.onePlus)?.(A, n(k)) ?? '') : (gone ? t.minus : t.plus)(n(k));
    const grow = (u: number, v: number, by: number): string => (by === 1 ? ratio([u, v]) : `${ratio([u, v])} คูณ ${n(by)} เป็น ${ratio([u * by, v * by])}`);
    const raw = Math.abs(c - a);
    return {
      pattern: 'math.ratio-change-start', value, show,
      stem: `${open} ${event} แล้วอัตราส่วนเป็น ${ratio([c, d])} ${ask === 'old' ? `เดิม${t.say(who)}กี่${t.unit}` : ask === 'total' ? `เดิม${t.both}` : `หลังจากนั้น${t.say(who)}กี่${t.unit}`}`,
      slips: [
        ...(ask === 'old' ? [{ value: now, why: `นี่คือจำนวนของ${who}หลังเปลี่ยนแล้ว โจทย์ถามตอนเดิม` }] : ask === 'new' ? [{ value: old, why: `นี่คือจำนวนเดิมของ${who} โจทย์ถามหลังเปลี่ยนแล้ว` }] : [{ value: x2 + y2, why: 'นี่คือยอดรวมหลังเปลี่ยนแล้ว โจทย์ถามตอนเดิม' }]),
        ...(raw > 0 && (p !== 1 || q !== 1) ? [{ value: (k / raw) * (ask === 'total' ? a + b : ask === 'old' ? (mine ? a : b) : mine ? c : d), why: `เทียบ ${n(a)} กับ ${n(c)} เลย ทั้งที่ 1 ส่วนของสองอัตราส่วนยังไม่เท่ากัน` }] : []),
        { value: k * (ask === 'total' ? a + b : ask === 'old' ? (mine ? a : b) : mine ? c : d), why: `คิดว่า 1 ส่วนคือ ${n(k)} ${t.unit} แต่ ${n(k)} คือส่วนที่เปลี่ยนไป ${n(moved)} ส่วน` },
        ...(ask === 'total' ? [{ value: Math.max(x, y), why: 'นี่คือจำนวนของฝั่งเดียว ยังไม่ได้รวมกัน' }, { value: Math.min(x, y), why: 'นี่คือจำนวนของฝั่งที่น้อยกว่า ยังไม่ได้รวมกัน' }] : [{ value: mine ? (ask === 'old' ? y : y2) : ask === 'old' ? x : x2, why: `นี่คือของ${mine ? B : A} โจทย์ถาม${who}` }]),
        { value: part, why: 'นี่คือ 1 ส่วน ยังไม่ได้คูณจำนวนส่วน' },
        { value: value + dir * k, why: `${verb} ${n(k)} ${gone ? 'ออก' : 'เพิ่ม'}อีกครั้ง ทั้งที่ได้คำตอบแล้ว` },
        { value: value - dir * k, why: `${gone ? 'บวก' : 'ลบ'} ${n(k)} กลับอีกครั้ง ทั้งที่ได้คำตอบแล้ว` },
      ],
      steps: [
        side ? `${B}ไม่เปลี่ยน จึงทำส่วนของ${B}ให้เท่ากัน` : `${gone ? 'ลด' : 'เพิ่ม'}เท่ากันทั้งสองฝั่ง ผลต่างจึงไม่เปลี่ยน ทำผลต่างของส่วนให้เท่ากัน`,
        `เดิม ${grow(a, b, p)} ใหม่ ${grow(c, d, q)}`,
        `${A}เปลี่ยนจาก ${n(a1)} เป็น ${n(c1)} ส่วน คือ ${n(moved)} ส่วน = ${n(k)} ${t.unit} ดังนั้น 1 ส่วน = ${n(part)} ${t.unit}`,
        ask === 'total' ? `เดิมรวม ${n(a1 + b1)} ส่วน = ${n(part)} × ${n(a1 + b1)} = ${n(value)} ${t.unit}` : `${who}${ask === 'old' ? 'เดิม' : 'หลังเปลี่ยน'} ${n(ask === 'old' ? partOld : partNow)} ส่วน = ${n(value)} ${t.unit}`,
      ],
      trap: `1 ส่วนของ ${ratio([a, b])} กับ 1 ส่วนของ ${ratio([c, d])} ไม่เท่ากัน ต้องหาสิ่งที่ไม่เปลี่ยนก่อน`,
      check: close(a1 * part, x) && close(b1 * part, y) && close((a1 * part + dir * k) / (side ? b1 * part : b1 * part + dir * k), c / d),
    };
  }
  const side = kind === 'side';
  if (side) need((gone ? t.oneMinus : t.onePlus) !== undefined);
  const x2 = side && !first ? x : x + dir * k, y2 = side && first ? y : y + dir * k, g = gcd(x2, y2), known = r.chance(0.5);
  need(x2 > 0 && y2 > 0 && x2 / g <= 25 && y2 / g <= 25 && Math.max(x2, y2) <= (t.most ?? Infinity) && Math.min(x2, y2) >= (t.least ?? 1) && x2 !== y2 && a / b !== x2 / y2);
  const event = side ? ((gone ? t.oneMinus : t.onePlus)?.(first ? A : B, n(k)) ?? '') : (gone ? t.minus : t.plus)(n(k));
  const ok = (u: number, v: number, why: string): Slip[] => (u > 0 && v > 0 && Math.max(u, v) / gcd(u, v) <= 60 ? [asRatio(u, v, why)] : []);
  const small = k <= 20 ? k : k / t.step[0];
  return {
    pattern: 'math.ratio-change-new', value: x2 / y2, text: ratioText(x2, y2), show: n, stem: `${open} ${t.say(known ? A : B)} ${n(known ? x : y)} ${t.unit} ${side ? `หลัง${event}` : (gone ? undefined : t.later?.(n(k))) ?? `หลัง${event}`} อัตราส่วน${t.label}จะเป็นเท่าไร`,
    slips: [
      ...ok(side && !first ? a : a + dir * small, side && first ? b : b + dir * small, `เอา ${n(small)} ไป${verb}กับตัวเลข ${ratio([a, b])} ตรง ๆ แต่ ${n(a)} กับ ${n(b)} เป็นจำนวนส่วน ไม่ใช่จำนวน${t.unit}`),
      ...(side ? [] : [asRatio(a, b, `คิดว่า${verb} ${n(k)} เท่ากันแล้วอัตราส่วนเท่าเดิม แต่ตั้งต้นไม่เท่ากัน ${n(x)} กับ ${n(y)}`)]),
      ...(side ? ok(x + dir * k, y + dir * k, `${verb} ${n(k)} ทั้งสองฝั่ง ได้ ${n(x + dir * k)} กับ ${n(y + dir * k)} แต่โจทย์เปลี่ยนแค่${first ? A : B}`) : [...ok(x2, y, `${verb} ${n(k)} แค่${A} ได้ ${n(x2)} กับ ${n(y)} แต่โจทย์เปลี่ยนทั้งสองฝั่ง`), ...ok(x, y2, `${verb} ${n(k)} แค่${B} ได้ ${n(x)} กับ ${n(y2)} แต่โจทย์เปลี่ยนทั้งสองฝั่ง`)]),
      ...ok(side && !first ? x : x - dir * k, side && first ? y : y - dir * k, `${gone ? 'บวก' : 'ลบ'} ${n(k)} แทนที่จะ${verb} ${n(k)}`),
      ...ok(y2, x2, `${n(y2)} กับ ${n(x2)} ถูก แต่สลับลำดับ โจทย์ถาม${A}ก่อน${B}`),
      ...(side ? ok(first ? x : x2 + dir * k, first ? y2 + dir * k : y, `${verb} ${n(k)} ให้${first ? B : A} ที่จริงต้อง${verb}ให้${first ? A : B}`) : []),
    ],
    steps: [
      `1 ส่วน = ${known ? `${n(x)} ÷ ${n(a)}` : `${n(y)} ÷ ${n(b)}`} = ${n(one)} เดิมคือ${A} ${n(x)} กับ${B} ${n(y)} ${t.unit}`,
      `หลังเปลี่ยน ${A} ${x2 === x ? `${n(x)} เท่าเดิม` : `${n(x)} ${gone ? '−' : '+'} ${n(k)} = ${n(x2)}`} และ${B} ${y2 === y ? `${n(y)} เท่าเดิม` : `${n(y)} ${gone ? '−' : '+'} ${n(k)} = ${n(y2)}`}`,
      `อัตราส่วนใหม่ ${ratio([x2, y2])}${g > 1 ? ` หารด้วย ${n(g)} ได้ ${ratioText(x2, y2)}` : ''}`,
    ],
    trap: `ต้องเปลี่ยนส่วนเป็นจำนวนจริงก่อน แล้วจึง${verb} ${n(k)}`, check: close((x2 / g) * y2, (y2 / g) * x2) && close(x / y, a / b),
  };
}, ['ratio-change-new', 'ratio-change-start', 'ratio-change-need', 'ratio-change-leave']);

// ---------------------------------------------------------------- an average that moves

interface Group { unit: string; one: string; count: readonly [number, number]; mean: readonly [number, number]; least: number; most: number; step: number; is: (k: string, m: string) => string }
const leavers: (Group & { out: (v: string) => string; left: string; who: (m: string) => string })[] = [
  { unit: 'คะแนน', one: 'คน', count: [5, 15], mean: [50, 85], least: 20, most: 100, step: 1, is: (k, m) => `ผู้เข้าอบรม ${k} คน ได้คะแนนเฉลี่ย ${m} คะแนน`, out: (v) => `คนที่ได้ ${v} คะแนนถอนตัวไป 1 คน`, left: 'คนที่เหลือได้คะแนนเฉลี่ยกี่คะแนน', who: (m) => `มีคนถอนตัวไป 1 คน คนที่เหลือได้คะแนนเฉลี่ย ${m} คะแนน คนที่ถอนตัวได้กี่คะแนน` },
  { unit: 'ปี', one: 'คน', count: [5, 15], mean: [28, 45], least: 20, most: 60, step: 1, is: (k, m) => `พนักงาน ${k} คน มีอายุเฉลี่ย ${m} ปี`, out: (v) => `คนที่อายุ ${v} ปีลาออกไป 1 คน`, left: 'คนที่เหลือมีอายุเฉลี่ยกี่ปี', who: (m) => `มีคนลาออกไป 1 คน คนที่เหลือมีอายุเฉลี่ย ${m} ปี คนที่ลาออกอายุกี่ปี` },
  { unit: 'กิโลกรัม', one: 'ใบ', count: [5, 15], mean: [12, 40], least: 4, most: 80, step: 1, is: (k, m) => `กล่อง ${k} ใบ หนักเฉลี่ยใบละ ${m} กิโลกรัม`, out: (v) => `ยกใบที่หนัก ${v} กิโลกรัมออกไป`, left: 'กล่องที่เหลือหนักเฉลี่ยใบละกี่กิโลกรัม', who: (m) => `ยกออกไป 1 ใบ กล่องที่เหลือหนักเฉลี่ยใบละ ${m} กิโลกรัม ใบที่ยกออกหนักกี่กิโลกรัม` },
  { unit: 'บาท', one: 'วัน', count: [5, 12], mean: [12, 60], least: 400, most: 9000, step: 100, is: (k, m) => `ร้านค้าขายของ ${k} วัน ได้เงินเฉลี่ยวันละ ${m} บาท`, out: (v) => `ถ้าไม่นับวันที่ขายได้ ${v} บาท`, left: 'วันที่เหลือขายได้เฉลี่ยวันละกี่บาท', who: (m) => `ถ้าไม่นับวันแรก 1 วัน วันที่เหลือขายได้เฉลี่ยวันละ ${m} บาท วันแรกขายได้กี่บาท` },
];
const aims: (Group & { want: (k: string, m: string, more: string) => string })[] = [
  { unit: 'คะแนน', one: 'ครั้ง', count: [3, 9], mean: [55, 85], least: 40, most: 100, step: 1, is: (k, m) => `สอบย่อยไปแล้ว ${k} ครั้ง ได้คะแนนเฉลี่ย ${m} คะแนน`, want: (k, m) => `ถ้าอยากให้สอบครบ ${k} ครั้งแล้วได้เฉลี่ย ${m} คะแนน ครั้งต่อไปต้องได้กี่คะแนน` },
  { unit: 'แก้ว', one: 'วัน', count: [3, 9], mean: [40, 160], least: 20, most: 400, step: 1, is: (k, m) => `ร้านกาแฟเปิดมา ${k} วัน ขายได้เฉลี่ยวันละ ${m} แก้ว`, want: (k, m) => `ถ้าอยากให้ครบ ${k} วันแล้วขายได้เฉลี่ยวันละ ${m} แก้ว วันต่อไปต้องขายกี่แก้ว` },
  { unit: 'กิโลเมตร', one: 'วัน', count: [3, 9], mean: [4, 12], least: 2, most: 20, step: 1, is: (k, m) => `วิ่งมาแล้ว ${k} วัน ได้ระยะทางเฉลี่ยวันละ ${m} กิโลเมตร`, want: (k, m) => `ถ้าอยากให้ครบ ${k} วันแล้วได้เฉลี่ยวันละ ${m} กิโลเมตร วันต่อไปต้องวิ่งกี่กิโลเมตร` },
  { unit: 'บาท', one: 'เดือน', count: [3, 11], mean: [10, 60], least: 500, most: 12000, step: 100, is: (k, m) => `เก็บเงินมาแล้ว ${k} เดือน ได้เฉลี่ยเดือนละ ${m} บาท`, want: (k, m) => `ถ้าอยากให้ครบ ${k} เดือนแล้วเก็บได้เฉลี่ยเดือนละ ${m} บาท เดือนต่อไปต้องเก็บกี่บาท` },
];
const records: (Group & { wrong: (t: string, v: string) => string; right: string })[] = [
  { unit: 'คะแนน', one: 'คน', count: [5, 25], mean: [50, 80], least: 20, most: 100, step: 1, is: (k, m) => `ครูหาคะแนนเฉลี่ยของนักเรียน ${k} คน ได้ ${m} คะแนน`, wrong: (t, v) => `แต่จดคะแนนของคนหนึ่งผิด ที่จริงได้ ${t} คะแนน แต่จดเป็น ${v} คะแนน`, right: 'คะแนนเฉลี่ยที่ถูกต้องคือกี่คะแนน' },
  { unit: 'กิโลกรัม', one: 'คน', count: [5, 20], mean: [50, 70], least: 35, most: 99, step: 1, is: (k, m) => `พยาบาลหาน้ำหนักเฉลี่ยของคน ${k} คน ได้ ${m} กิโลกรัม`, wrong: (t, v) => `แต่จดน้ำหนักของคนหนึ่งผิด ที่จริงหนัก ${t} กิโลกรัม แต่จดเป็น ${v} กิโลกรัม`, right: 'น้ำหนักเฉลี่ยที่ถูกต้องคือกี่กิโลกรัม' },
  { unit: 'บาท', one: 'วัน', count: [5, 12], mean: [20, 80], least: 1000, most: 9900, step: 100, is: (k, m) => `ร้านค้าคิดยอดขายเฉลี่ยของ ${k} วัน ได้วันละ ${m} บาท`, wrong: (t, v) => `แต่ลงบัญชีผิดไปวันหนึ่ง ที่จริงขายได้ ${t} บาท แต่ลงไว้ ${v} บาท`, right: 'ยอดขายเฉลี่ยที่ถูกต้องคือวันละกี่บาท' },
  { unit: 'คน', one: 'วัน', count: [5, 12], mean: [40, 90], least: 10, most: 200, step: 1, is: (k, m) => `ห้องสมุดคิดจำนวนผู้ใช้เฉลี่ยของ ${k} วัน ได้วันละ ${m} คน`, wrong: (t, v) => `แต่นับผิดไปวันหนึ่ง ที่จริงมี ${t} คน แต่นับเป็น ${v} คน`, right: 'จำนวนผู้ใช้เฉลี่ยที่ถูกต้องคือวันละกี่คน' },
];

const averageChange = quotedTemplate('math.average-change', 'math-ratio', [3], () => ['leaves', 'who', 'needed', 'needed', 'copied', 'copied'] as const, (r, _level, kind): Problem => {
  const g = r.pick<Group>(kind === 'needed' ? aims : kind === 'copied' ? records : leavers), k = r.int(...g.count), m = r.int(...g.mean) * g.step, total = k * m, show = inUnit(g.unit), fits = (v: number): boolean => v >= g.least && v <= g.most;
  const choices = (key: number, slips: Slip[]): Slip[] => believable(slips, 0.45 * Math.min(m, key), 2 * Math.max(m, key));
  const totalStep = `ยอดรวมเดิม ${n(k)} × ${n(m)} = ${n(total)} ${g.unit}`, move = kind === 'needed' ? r.int(1, 6) * g.step : r.pick([-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6]) * g.step;
  if (kind === 'leaves' || kind === 'who') {
    const t = g as (typeof leavers)[number], now = m + move, v = total - now * (k - 1);
    // The one that leaves stays within what one day, one box or one person can be beside the others.
    need(fits(v) && v !== m && v >= 0.4 * m && v <= 2 * m);
    if (kind === 'leaves') return {
      pattern: 'math.average-change-leaves', value: now, show, stem: `${g.is(n(k), n(m))} ${t.out(n(v))} ${t.left}`,
      slips: choices(now, [
        { value: (total - v) / k, why: `หักยอดรวมแล้ว แต่ยังหารด้วย ${n(k)} ตอนนี้เหลือ ${n(k - 1)} ${g.one}` },
        { value: m - move, why: `เลื่อนจาก ${n(m)} ผิดทาง เอา ${n(v)} ซึ่ง${v > m ? 'สูง' : 'ต่ำ'}กว่า ${n(m)} ออก ค่าเฉลี่ยต้อง${v > m ? 'ลดลง' : 'เพิ่มขึ้น'}` },
        { value: (total + v) / (k + 1), why: `บวก ${n(v)} เข้าไปเป็น ${n(k + 1)} ${g.one} แต่โจทย์เอาออก ต้องหักออก` },
        { value: (total + v) / (k - 1), why: `บวก ${n(v)} เข้าไปในยอดรวม แต่โจทย์เอาออก ต้องหักออก` },
        { value: (m + v) / 2, why: `เอา ${n(m)} กับ ${n(v)} มาหารสอง แต่ ${n(m)} เป็นค่าเฉลี่ยของ ${n(k)} ${g.one}` },
        { value: m, why: `คิดว่าค่าเฉลี่ยเท่าเดิม แต่ค่าที่ออกไปคือ ${n(v)} ไม่เท่ากับ ${n(m)}` },
        { value: total / (k - 1), why: `หารด้วย ${n(k - 1)} แล้ว แต่ลืมหัก ${n(v)} ออกจากยอดรวม` },
        { value: (total - v) / (k - 2), why: `หารด้วย ${n(k - 2)} แต่เหลือ ${n(k - 1)} ${g.one}` },
      ]),
      steps: [totalStep, `หักออก ${n(total)} − ${n(v)} = ${n(total - v)} ${g.unit}`, `เหลือ ${n(k - 1)} ${g.one} ค่าเฉลี่ยใหม่ ${n(total - v)} ÷ ${n(k - 1)} = ${n(now)} ${g.unit}`],
      trap: `ยอดรวมลดลง และจำนวนก็ลดเหลือ ${n(k - 1)} ${g.one}ด้วย`, check: close((now * (k - 1) + v) / k, m),
    };
    return {
      pattern: 'math.average-change-leaves', value: v, show, stem: `${g.is(n(k), n(m))} ${t.who(n(now))}`,
      slips: choices(v, [
        { value: m - move, why: `เลื่อนจาก ${n(m)} ไปแค่ ${n(Math.abs(move))} แต่ค่าเฉลี่ยของ ${n(k - 1)} ${g.one}เปลี่ยนไป${g.one}ละ ${n(Math.abs(move))}` },
        { value: now, why: `นี่คือค่าเฉลี่ยของ ${n(k - 1)} ${g.one}ที่เหลือ โจทย์ถามเฉพาะ 1 ${g.one}ที่ออกไป` },
        { value: m + move * (k - 1), why: `คิดผิดทาง ค่าเฉลี่ย${move > 0 ? 'สูงขึ้น' : 'ต่ำลง'}จาก ${n(m)} เป็น ${n(now)} แปลว่าค่าที่ออกไป${move > 0 ? 'ต่ำ' : 'สูง'}กว่าค่าเฉลี่ยเดิม` },
        { value: Math.abs(k * (m - now)), why: `คูณผลต่างของค่าเฉลี่ยด้วย ${n(k)} ยังไม่ใช่ค่าของตัวที่ออกไป` },
        { value: (m + now) / 2, why: `เอาค่าเฉลี่ย ${n(m)} กับ ${n(now)} มาหารสอง ต้องเอายอดรวมมาลบกัน` },
        { value: v - move, why: `คิดเป็น ${n(k + 1)} ${g.one} แต่เดิมมี ${n(k)} ${g.one}` },
      ]),
      steps: [totalStep, `ยอดรวมที่เหลือ ${n(k - 1)} × ${n(now)} = ${n(now * (k - 1))} ${g.unit}`, `ส่วนที่หายไป ${n(total)} − ${n(now * (k - 1))} = ${n(v)} ${g.unit}`],
      trap: 'เอาค่าเฉลี่ยมาลบกันไม่ได้ ต้องเอายอดรวมมาลบกัน', check: close((total - v) / (k - 1), now),
    };
  }
  if (kind === 'needed') {
    const t = g as (typeof aims)[number], aim = m + move, v = aim * (k + 1) - total, name = r.chance(0.5) ? r.pick(NAMES) : '';
    need(fits(v) && aim > 0);
    const told = name === '' || g.unit === 'แก้ว' ? g.is(n(k), n(m)) : `${name}${g.is(n(k), n(m))}`;
    return {
      pattern: 'math.average-change-needed', value: v, show, stem: `${told} ${t.want(n(k + 1), n(aim), '')}`,
      slips: choices(v, [
        { value: 2 * aim - m, why: `คิดเหมือนมีแค่ 2 ${g.one} แต่ของเดิมมี ${n(k)} ${g.one} ต้องชดเชยให้ครบทุก${g.one}` },
        { value: aim, why: `ได้ ${n(aim)} ยังไม่พอ เพราะ ${n(k)} ${g.one}แรกเฉลี่ยแค่ ${n(m)}` },
        { value: Math.abs(move) * k, why: `นี่คือส่วนที่ต้องชดเชย ${n(Math.abs(move))} × ${n(k)} ยังไม่ได้คิดร่วมกับ ${n(aim)}` },
        { value: aim * k - total + m, why: `คูณ ${n(aim)} ด้วย ${n(k)} แต่ต้องครบ ${n(k + 1)} ${g.one}` },
        { value: v + move, why: `นับเป็น ${n(k + 2)} ${g.one} แต่โจทย์ให้ครบ ${n(k + 1)} ${g.one}` },
        { value: aim * (k + 1) - m * (k - 1), why: `หักยอดรวมเดิมแค่ ${n(k - 1)} ${g.one} แต่มีแล้ว ${n(k)} ${g.one}` },
        { value: m, why: `ได้เท่าค่าเฉลี่ยเดิม ค่าเฉลี่ยจะอยู่ที่ ${n(m)} ไม่ถึง ${n(aim)}` },
        ...subSlips(aim * (k + 1), total),
      ]),
      steps: [`ยอดรวมที่ต้องได้ ${n(k + 1)} × ${n(aim)} = ${n(aim * (k + 1))} ${g.unit}`, `ยอดรวมที่มีแล้ว ${n(k)} × ${n(m)} = ${n(total)} ${g.unit}`, `ต้องได้อีก ${n(aim * (k + 1))} − ${n(total)} = ${n(v)} ${g.unit}`],
      trap: `ต้องเทียบยอดรวมของ ${n(k + 1)} ${g.one} ไม่ใช่เทียบค่าเฉลี่ยสองค่า`, check: close((total + v) / (k + 1), aim),
    };
  }
  const t = g as (typeof records)[number], real = r.int(Math.ceil(g.least / g.step), Math.floor(g.most / g.step)) * g.step, put = real - move * k, right = m + move;
  need(fits(put) && put !== real && Math.max(put, real) <= total * 0.6);
  const off = Math.abs(real - put), low = real > put;
  return {
    pattern: 'math.average-change-copied', value: right, show, stem: `${g.is(n(k), n(m))} ${t.wrong(n(real), n(put))} ${t.right}`,
    slips: choices(right, [
      { value: m - move, why: `ปรับผิดทาง จด ${n(put)} ${low ? 'น้อย' : 'มาก'}กว่า ${n(real)} ค่าเฉลี่ยที่ถูกต้อง${low ? 'เพิ่มขึ้น' : 'ลดลง'}จาก ${n(m)}` },
      { value: m + (low ? off : -off), why: `เอาส่วนที่ผิด ${n(off)} ไป${low ? 'บวก' : 'ลบ'}ทั้งก้อน ต้องเฉลี่ยให้ ${n(k)} ${g.one}ก่อน` },
      { value: (total + (low ? off : -off)) / (k - 1), why: `หารด้วย ${n(k - 1)} แต่ยังมี ${n(k)} ${g.one}เท่าเดิม` },
      { value: m, why: `นี่คือค่าเฉลี่ยเดิม คิดจาก ${n(put)} ที่จดผิด ต้องแก้เป็น ${n(real)} ก่อน` },
      { value: (m + real) / 2, why: `เอาค่าเฉลี่ยกับ ${n(real)} มาหารสอง ต้องแก้ที่ยอดรวม` },
      { value: m + 2 * move, why: `ปรับซ้ำสองครั้ง ส่วนที่ผิดต่อ${g.one}คือ ${n(Math.abs(move))}` },
    ]),
    steps: [`ยอดรวมที่จดไว้ ${n(k)} × ${n(m)} = ${n(total)} ${g.unit}`, `จด${low ? 'ขาด' : 'เกิน'}ไป ${n(Math.max(real, put))} − ${n(Math.min(real, put))} = ${n(off)} ${g.unit}`, `ยอดรวมที่ถูก ${n(total)} ${low ? '+' : '−'} ${n(off)} = ${n(total + real - put)} ${g.unit}`, `ค่าเฉลี่ยที่ถูก ${n(total + real - put)} ÷ ${n(k)} = ${n(right)} ${g.unit}`],
    trap: `ส่วนที่ผิดอยู่ในยอดรวม ต้องหารด้วย ${n(k)} ก่อนนำไปปรับค่าเฉลี่ย`, check: close((right * k - real + put) / k, m),
  };
}, ['average-change-leaves', 'average-change-needed', 'average-change-copied']);

// ---------------------------------------------------------------- the size of a group

const twoGroups = [
  { unit: 'คน', pair: ['ผู้ชาย', 'ผู้หญิง'], mean: [50, 90, 1], gap: 'ได้คะแนนเฉลี่ย', of: 'คะแนน', open: 'ในการสอบครั้งหนึ่ง', whole: 'ทุกคนได้คะแนนเฉลี่ย' },
  { unit: 'คน', pair: ['พนักงานประจำ', 'พนักงานชั่วคราว'], mean: [35, 80, 10], gap: 'ได้ค่าแรงเฉลี่ยวันละ', of: 'บาท', open: 'ร้านอาหารแห่งหนึ่ง', whole: 'ทุกคนได้ค่าแรงเฉลี่ยวันละ' },
  { unit: 'ใบ', pair: ['ตั๋วผู้ใหญ่', 'ตั๋วเด็ก'], mean: [4, 30, 10], gap: 'ราคาใบละ', of: 'บาท', open: 'สวนสนุกขายตั๋วสองแบบ', whole: 'ขายไปแล้วได้เงินเฉลี่ยใบละ' },
  { unit: 'กล่อง', pair: ['กล่องใหญ่', 'กล่องเล็ก'], mean: [4, 40, 1], gap: 'หนักกล่องละ', of: 'กิโลกรัม', open: 'รถส่งของบรรทุกกล่องสองขนาด', whole: 'ทุกกล่องรวมกันหนักเฉลี่ยกล่องละ' },
  { unit: 'คน', pair: ['นักเรียนรอบเช้า', 'นักเรียนรอบค่ำ'], mean: [18, 50, 1], gap: 'มีอายุเฉลี่ย', of: 'ปี', open: 'โรงเรียนสอนภาษาแห่งหนึ่ง', whole: 'ทุกคนมีอายุเฉลี่ย' },
  { unit: 'แปลง', pair: ['นาปี', 'นาปรัง'], mean: [30, 80, 10], gap: 'ได้ข้าวเฉลี่ยแปลงละ', of: 'กิโลกรัม', open: 'ตำบลหนึ่งทำนาสองแบบ', whole: 'ทุกแปลงรวมกันได้ข้าวเฉลี่ยแปลงละ' },
] as const;

const groupSize = quotedTemplate('math.group-size', 'math-ratio', [4], () => ['other', 'other', 'total'] as const, (r, _level, kind): Problem => {
  const t = r.pick(twoGroups), [A, B] = r.shuffle(t.pair) as [string, string], step = t.mean[2], mean = (): number => r.int(t.mean[0], t.mean[1]) * step;
  const [a, b, all] = [mean(), mean(), mean()], da = Math.abs(a - all), db = Math.abs(b - all), g = gcd(da, db), p = db / g, q = da / g, k = r.int(2, 20), x = p * k, y = q * k;
  need(Math.min(a, b) < all && all < Math.max(a, b) && da !== db && p <= 9 && q <= 9 && x >= 5 && y >= 5 && x <= 90 && y <= 90 && Math.max(a, b) <= 3 * Math.min(a, b));
  need(!(t.unit === 'ใบ' || t.unit === 'กล่อง' || t.pair[0] === 'พนักงานประจำ') || (A === t.pair[0]) === (a > b));
  const told = `${t.open} ${A}${t.gap} ${n(a)} ${t.of} ${B}${t.gap} ${n(b)} ${t.of} ${t.whole} ${n(all)} ${t.of}`, show = inUnit(t.unit);
  const weigh = [`${A}ห่างจากค่าเฉลี่ยรวม ${n(Math.max(a, all))} − ${n(Math.min(a, all))} = ${n(da)} และ${B}ห่าง ${n(Math.max(b, all))} − ${n(Math.min(b, all))} = ${n(db)}`, `จำนวน${t.unit}กลับด้านกับระยะห่าง: ${A} : ${B} = ${ratio([db, da])}${g > 1 ? ` = ${ratio([p, q])}` : ''}`];
  const trap = `ค่าเฉลี่ยรวมอยู่ใกล้กลุ่มที่ใหญ่กว่า ${da < db ? A : B}ห่างน้อยกว่า จึงมีจำนวนมากกว่า`;
  const check = close(x * a + y * b, (x + y) * all), have = t.unit === 'ใบ' ? 'ขาย' : 'มี';
  if (kind === 'other') return {
    pattern: 'math.group-size-other', value: y, show, stem: `${told} ถ้า${have}${A} ${n(x)} ${t.unit} จะ${have}${B}กี่${t.unit}`,
    slips: [
      { value: (x * p) / q, why: `ใช้ ${A} : ${B} = ${ratio([q, p])} กลับด้าน กลุ่มที่ห่างจาก ${n(all)} มากต้องมีจำนวนน้อย จึงเป็น ${ratio([p, q])}` },
      { value: x + y, why: `นี่คือสองกลุ่มรวมกัน โจทย์ถามเฉพาะ${B}` },
      { value: x, why: `คิดว่าสองกลุ่มมี ${n(x)} ${t.unit}เท่ากัน ถ้าเท่ากัน ค่าเฉลี่ยรวมต้องเป็น ${n((a + b) / 2)} ไม่ใช่ ${n(all)}` },
      { value: Math.abs(y - x), why: `นี่คือผลต่างของสองกลุ่ม ${n(Math.max(x, y))} − ${n(Math.min(x, y))} โจทย์ถามจำนวนของ${B}` },
      { value: (x * b) / a, why: `เอาค่าเฉลี่ยของสองกลุ่ม ${n(a)} กับ ${n(b)} มาเทียบกัน ต้องเทียบระยะห่างจาก ${n(all)}` },
      { value: (x * all) / a, why: `เทียบ ${n(all)} กับ ${n(a)} ตรง ๆ ต้องเทียบระยะห่างจากค่าเฉลี่ยรวม` },
    ],
    steps: [...weigh, `${A} ${n(p)} ส่วนคือ ${n(x)} ${t.unit} 1 ส่วน = ${n(k)} ดังนั้น${B} ${n(q)} ส่วน = ${n(y)} ${t.unit}`, `ตรวจ: ${n(x)} × ${n(a)} + ${n(y)} × ${n(b)} = ${n(x * a + y * b)} หาร ${n(x + y)} ได้ ${n(all)}`], trap, check,
  };
  return {
    pattern: 'math.group-size-total', value: y, show, stem: `${told} ถ้า${have}ทั้งหมด ${n(x + y)} ${t.unit} จะ${have}${B}กี่${t.unit}`,
    slips: [
      { value: x, why: `นี่คือจำนวนของ${A}ซึ่งมี ${n(p)} ส่วน ส่วน${B}มี ${n(q)} ส่วน` },
      { value: (x + y) / 2, why: `แบ่งครึ่งจาก ${n(x + y)} ถ้าเท่ากัน ค่าเฉลี่ยรวมต้องเป็น ${n((a + b) / 2)} ไม่ใช่ ${n(all)}` },
      { value: ((x + y) * b) / (a + b), why: `แบ่งตามค่าเฉลี่ย ${ratio([a, b])} ต้องแบ่งตามระยะห่างจาก ${n(all)}` },
      { value: ((x + y) * a) / (a + b), why: `แบ่งตามค่าเฉลี่ย ${ratio([b, a])} ต้องแบ่งตามระยะห่างจาก ${n(all)}` },
      { value: Math.abs(x - y), why: `นี่คือผลต่างของสองกลุ่ม ${n(Math.max(x, y))} − ${n(Math.min(x, y))} โจทย์ถามจำนวนของ${B}` },
      { value: k, why: `นี่คือ 1 ส่วน ${B}มี ${n(q)} ส่วน` },
      { value: (x + y) / q, why: `หารด้วย ${n(q)} แต่ต้องแบ่งเป็น ${n(p + q)} ส่วนก่อน` },
    ],
    steps: [...weigh, `รวม ${n(p + q)} ส่วนคือ ${n(x + y)} ${t.unit} 1 ส่วน = ${n(k)} ดังนั้น${B} ${n(q)} ส่วน = ${n(y)} ${t.unit}`, `ตรวจ: ${n(x)} × ${n(a)} + ${n(y)} × ${n(b)} = ${n(x * a + y * b)} หาร ${n(x + y)} ได้ ${n(all)}`], trap, check,
  };
}, ['group-size-other', 'group-size-total']);

// ---------------------------------------------------------------- mixing two strengths

/** Liquids with the weakest and strongest mixtures that exist, in percent: water holds about 26% salt and no more. */
const LIQUIDS = [['น้ำเกลือ', 5, 25], ['น้ำเชื่อม', 10, 65], ['น้ำยาฆ่าเชื้อ', 5, 50], ['แอลกอฮอล์', 10, 95], ['ปุ๋ยน้ำ', 5, 50], ['น้ำหวาน', 10, 60], ['น้ำยาล้างพื้น', 5, 40], ['น้ำยาล้างจาน', 5, 30]] as const;
/** What is boiled down: the liquid, what stays, the strengths it starts with, and the greatest strength, in percent. */
const BOILS = [['น้ำเกลือ', 'เกลือ', 2, 12, 25], ['น้ำเชื่อม', 'น้ำตาล', 10, 40, 60], ['น้ำอ้อย', 'น้ำตาล', 10, 20, 60], ['น้ำตาลสด', 'น้ำตาล', 10, 20, 60], ['น้ำมะพร้าว', 'น้ำตาล', 4, 6, 40], ['น้ำซุป', 'เกลือ', 1, 2, 5], ['นม', 'โปรตีน', 3, 4, 12]] as const;
/** Two dry goods with the prices of a kilogram, in baht. */
const DRY = [['ข้าวหอม', 35, 60, 'ข้าวขาว', 20, 35], ['กาแฟอย่างดี', 300, 600, 'กาแฟธรรมดา', 150, 350], ['ชาเขียว', 250, 600, 'ชาดำ', 150, 400], ['ถั่วลิสง', 60, 110, 'ถั่วเหลือง', 30, 60], ['ลูกอมนม', 120, 220, 'ลูกอมผลไม้', 80, 150], ['ปลาแห้งตัวใหญ่', 200, 450, 'ปลาแห้งตัวเล็ก', 100, 250], ['พริกแห้ง', 120, 260, 'พริกแห้งเกรดรอง', 70, 140]] as const;

const blend = quotedTemplate('math.blend', 'math-ratio', [4], () => ['pour', 'boil', 'boil-loss', 'add', 'price', 'price-add'] as const, (r, _level, kind): Problem => {
  if (kind === 'boil' || kind === 'boil-loss') {
    const [liquid, solid, weakest, strong, strongest] = r.pick(BOILS), unit = r.pick(['กิโลกรัม', 'กรัม'] as const), V = r.int(2, 20) * (unit === 'กิโลกรัม' ? 5 : 100), from = r.pick([1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 16, 18, 20, 24, 25, 30, 35, 40].filter((v) => v >= weakest && v <= strong)), to = r.pick([2, 3, 4, 5, 6, 8, 10, 12, 15, 16, 20, 24, 25, 30, 32, 36, 40, 45, 48, 50, 54, 60].filter((v) => v > from && v <= strongest));
    const pure = (V * from) / 100, left = (pure * 100) / to, lost = V - left;
    need(to > from && Number.isInteger(left) && lost > 0 && weight(pure) <= 2);
    const open = `${liquid} ${n(V)} ${unit} มี${solid}อยู่ ${n(from)}%`, keep = `มี${solid} ${n(V)} × ${n(from)}/100 = ${n(pure)} ${unit} ต้มแล้ว${solid}ไม่หายไป`;
    if (kind === 'boil') return {
      pattern: 'math.blend-boil', value: to, show: inPercent, apart: 1, stem: `${open} ต้มจนน้ำระเหยไป ${n(lost)} ${unit} จะมี${solid}กี่เปอร์เซ็นต์`,
      slips: [
        { value: (pure / lost) * 100, why: `เอา${solid} ${n(pure)} ไปหารน้ำที่ระเหย ${n(lost)} ต้องหารส่วนที่เหลือ ${n(left)}` },
        { value: from, why: `คิดว่ายังเป็น ${n(from)}% เท่าเดิม แต่น้ำหายไป ${n(lost)} ${unit} ${liquid}จึงเข้มขึ้น` },
        { value: (pure / (V + lost)) * 100, why: `เอา ${n(lost)} ไปบวก แต่น้ำระเหยต้องลบออก` },
        { value: from + (lost / V) * 100, why: `เอาเปอร์เซ็นต์ของน้ำที่หายไป ${n((lost / V) * 100)} บวกกับ ${n(from)} ตรง ๆ` },
        { value: (from * left) / V, why: `คิดว่า${solid}ลดลงตามน้ำ แต่${solid}ยังอยู่ครบ ${n(pure)} ${unit}` },
        { value: 2 * from, why: `คูณสองเลย ต้องเทียบ${solid}กับส่วนที่เหลือ ${n(left)} ${unit}` },
        { value: pure, why: `${n(pure)} คือจำนวน${unit}ของ${solid} ยังไม่ได้คิดเป็นเปอร์เซ็นต์` },
      ],
      steps: [keep, `เหลือ${liquid} ${n(V)} − ${n(lost)} = ${n(left)} ${unit}`, `${n(pure)}/${n(left)} × 100 = ${n(to)}%`],
      trap: `น้ำหายไปแต่${solid}ยังเท่าเดิม ต้องหารด้วยส่วนที่เหลือ`, check: close((left * to) / 100, (V * from) / 100),
    };
    return {
      pattern: 'math.blend-boil', value: lost, show: inUnit(unit), stem: `${open} ต้องต้มให้น้ำระเหยไปกี่${unit}จึงจะมี${solid} ${n(to)}%`,
      slips: [
        { value: left, why: `นี่คือ${liquid}ที่เหลือ โจทย์ถามน้ำที่ระเหยไป` },
        { value: (V * (to - from)) / 100, why: `เอาผลต่าง ${n(to)}% − ${n(from)}% ไปคูณ ${n(V)} ตรง ๆ` },
        { value: (V * to) / 100, why: `คิด ${n(to)}% ของ ${n(V)} แต่ ${n(to)}% คิดจากส่วนที่เหลือ` },
        { value: pure, why: `นี่คือจำนวน${solid} ไม่ใช่น้ำที่ระเหย` },
        { value: (V * to) / from - V, why: `คิดกลับด้าน เอา ${n(V)} × ${n(to)}/${n(from)} ได้มากขึ้น ทั้งที่ต้มแล้วต้องน้อยกว่า ${n(V)}` },
        { value: left - pure, why: `นี่คือน้ำที่ยังเหลืออยู่ ไม่ใช่น้ำที่ระเหยไป` },
      ],
      steps: [keep, `ให้ ${n(pure)} ${unit}เป็น ${n(to)}% ต้องเหลือทั้งหมด ${n(pure)} × 100/${n(to)} = ${n(left)} ${unit}`, `น้ำระเหยไป ${n(V)} − ${n(left)} = ${n(lost)} ${unit}`],
      trap: `${solid}ไม่หายไป เริ่มคิดจาก${solid} ${n(pure)} ${unit}ที่เท่าเดิม`, check: close((pure / (V - lost)) * 100, to),
    };
  }
  const money = kind === 'price' || kind === 'price-add', [A, lowA, highA, B, lowB, highB] = r.pick(DRY), [liquid, thin, thick] = r.pick(LIQUIDS), price = (low: number, high: number): number => { const step = high > 120 ? 10 : 5; return r.int(Math.ceil(low / step), Math.floor(high / step)) * step; };
  const a = money ? price(lowA, highA) : r.int(thin / 5, thick / 5) * 5, b = money ? price(lowB, highB) : r.int(thin / 5, thick / 5) * 5, x = r.int(1, 12) * (money ? r.pick([1, 5]) : r.pick([5, 10, 50])), y = r.int(1, 12) * (money ? r.pick([1, 5]) : r.pick([5, 10, 50]));
  const mix = (a * x + b * y) / (x + y);
  need(a !== b && x !== y && Number.isInteger(mix) && x + y >= 6 && Math.max(x, y) <= 8 * Math.min(x, y) && Math.abs(a - b) >= 10 && (!money || Math.max(a, b) <= 3 * Math.min(a, b)));
  if (money) {
    need(a > b);
    const each = `${A}กิโลกรัมละ ${n(a)} บาท`, other = `${B}กิโลกรัมละ ${n(b)} บาท`, total = a * x + b * y;
    if (kind === 'price') return {
      pattern: 'math.blend-price', value: mix, show: inUnit('บาท'), stem: `ร้านค้าผสม${each} จำนวน ${n(x)} กิโลกรัม กับ${other} จำนวน ${n(y)} กิโลกรัม ต้นทุนของที่ผสมแล้วกิโลกรัมละกี่บาท`,
      slips: [
        { value: (a + b) / 2, why: `เอาสองราคามาหารสอง แต่ใช้ไม่เท่ากัน ${n(x)} กับ ${n(y)} กิโลกรัม` },
        { value: (a * y + b * x) / (x + y), why: `สลับน้ำหนัก ใช้${A} ${n(x)} กิโลกรัม ไม่ใช่ ${n(y)} กิโลกรัม` },
        { value: a + b, why: `เอาสองราคามาบวกกัน แต่ต้นทุนที่ผสมแล้วต้องอยู่ระหว่าง ${n(b)} กับ ${n(a)} บาท` },
        { value: Math.abs(a - b), why: `เอาสองราคามาลบกัน แต่ต้นทุนที่ผสมแล้วต้องอยู่ระหว่าง ${n(b)} กับ ${n(a)} บาท` },
        { value: total / Math.max(x, y), why: `หารด้วย ${n(Math.max(x, y))} แต่ผสมแล้วหนัก ${n(x + y)} กิโลกรัม` },
        { value: total / (x + y + 1), why: `หารด้วย ${n(x + y + 1)} แต่ผสมแล้วหนัก ${n(x + y)} กิโลกรัม` },
      ],
      steps: [`ราคารวม ${n(x)} × ${n(a)} + ${n(y)} × ${n(b)} = ${n(a * x)} + ${n(b * y)} = ${n(total)} บาท`, `น้ำหนักรวม ${n(x)} + ${n(y)} = ${n(x + y)} กิโลกรัม`, `กิโลกรัมละ ${n(total)} ÷ ${n(x + y)} = ${n(mix)} บาท`],
      trap: 'สองอย่างใช้ไม่เท่ากัน ต้องหาราคารวมก่อน แล้วหารด้วยน้ำหนักรวม', check: close((a - mix) * x, (mix - b) * y),
    };
    const da = a - mix, db = mix - b;
    return {
      pattern: 'math.blend-price-add', value: y, show: inUnit('กิโลกรัม'), stem: `มี${each} อยู่ ${n(x)} กิโลกรัม ต้องผสม${other} กี่กิโลกรัม จึงจะได้ต้นทุนเฉลี่ยกิโลกรัมละ ${n(mix)} บาท`,
      slips: [
        { value: (x * db) / da, why: `กลับด้าน เอา ${n(x)} × ${n(db)} ÷ ${n(da)} แต่ส่วนที่แพงเกินคือ ${n(x)} × ${n(da)} แล้วหารด้วย ${n(db)}` },
        { value: x, why: `คิดว่าใช้เท่ากัน ถ้าเท่ากันราคาจะเป็น ${about((a + b) / 2)} บาท` },
        { value: x + y, why: `นี่คือน้ำหนักรวมหลังผสม โจทย์ถามเฉพาะ${B}` },
        { value: (x * a) / b, why: `เทียบราคา ${n(a)} กับ ${n(b)} ตรง ๆ ต้องเทียบกับราคา ${n(mix)} ที่ต้องการ` },
        { value: (x * da) / b, why: `เอาส่วนเกิน ${n(x * da)} บาทไปหาร ${n(b)} ต้องหารด้วยส่วนที่ถูกกว่าราคาที่ต้องการคือ ${n(db)}` },
        { value: Math.abs(x - y), why: `นี่คือผลต่างของน้ำหนัก ${n(Math.max(x, y))} − ${n(Math.min(x, y))} โจทย์ถามน้ำหนักของ${B}` },
      ],
      steps: [`${A}แพงกว่าราคาที่ต้องการกิโลกรัมละ ${n(a)} − ${n(mix)} = ${n(da)} บาท รวม ${n(x)} × ${n(da)} = ${n(x * da)} บาท`, `${B}ถูกกว่าราคาที่ต้องการกิโลกรัมละ ${n(mix)} − ${n(b)} = ${n(db)} บาท`, `ต้องใช้ ${n(x * da)} ÷ ${n(db)} = ${n(y)} กิโลกรัม`],
      trap: `ส่วนที่แพงเกินของ${A} ${n(x * da)} บาท ต้องพอดีกับส่วนที่ถูกกว่าของ${B}`, check: close((a * x + b * y) / (x + y), mix),
    };
  }
  const unit = r.pick(x + y >= 100 ? (['มิลลิลิตร', 'ลิตร'] as const) : (['ลิตร'] as const)), sa = (a * x) / 100, sb = (b * y) / 100;
  if (kind === 'pour') return {
    pattern: 'math.blend-pour', value: mix, show: inPercent, apart: 1, stem: `เท${liquid}เข้มข้น ${n(a)}% จำนวน ${n(x)} ${unit} รวมกับ${liquid}เข้มข้น ${n(b)}% จำนวน ${n(y)} ${unit} ได้${liquid}เข้มข้นกี่เปอร์เซ็นต์`,
    slips: [
      { value: (a + b) / 2, why: `เอา ${n(a)}% กับ ${n(b)}% มาหารสอง แต่ปริมาณไม่เท่ากัน ${n(x)} กับ ${n(y)} ${unit}` },
      ...(a + b < 100 ? [{ value: a + b, why: `เอา ${n(a)}% บวก ${n(b)}% แต่หลังผสมต้องอยู่ระหว่าง ${n(Math.min(a, b))}% กับ ${n(Math.max(a, b))}%` }] : []),
      { value: (a * y + b * x) / (x + y), why: `สลับปริมาณ เอา ${n(a)}% ไปคูณ ${n(y)} และ ${n(b)}% ไปคูณ ${n(x)} ${unit}` },
      { value: Math.abs(a - b), why: `เอา ${n(Math.max(a, b))}% ลบ ${n(Math.min(a, b))}% แต่หลังผสมต้องอยู่ระหว่างสองค่านี้` },
      { value: ((sa + sb) / Math.max(x, y)) * 100, why: `หารด้วย ${n(Math.max(x, y))} แต่เทรวมแล้วมี ${n(x + y)} ${unit}` },
      ...(sa + sb < 100 ? [{ value: sa + sb, why: `นี่คือเนื้อสารรวมเป็น${unit} ยังไม่ได้เทียบกับ ${n(x + y)} ${unit}` }] : []),
    ],
    steps: [`เนื้อสารรวม ${n(x)} × ${n(a)}/100 + ${n(y)} × ${n(b)}/100 = ${n(sa)} + ${n(sb)} = ${n(sa + sb)} ${unit}`, `ปริมาณรวม ${n(x)} + ${n(y)} = ${n(x + y)} ${unit}`, `${n(sa + sb)}/${n(x + y)} × 100 = ${n(mix)}%`],
    trap: 'เอาเปอร์เซ็นต์มาเฉลี่ยกันตรง ๆ ไม่ได้ เพราะปริมาณไม่เท่ากัน', check: close((a - mix) * x, (mix - b) * y),
  };
  const da = Math.abs(a - mix), db = Math.abs(b - mix);
  return {
    pattern: 'math.blend-add', value: y, show: inUnit(unit), stem: `มี${liquid}เข้มข้น ${n(a)}% อยู่ ${n(x)} ${unit} ต้องเติม${liquid}เข้มข้น ${n(b)}% กี่${unit}จึงจะได้ความเข้มข้น ${n(mix)}%`,
    slips: [
      { value: (x * db) / da, why: `กลับด้าน เอา ${n(x)} × ${n(db)} ÷ ${n(da)} ที่ถูกคือ ${n(x)} × ${n(da)} ÷ ${n(db)}` },
      { value: x + y, why: `นี่คือปริมาณรวมหลังเติม ยังไม่ได้หักของเดิม ${n(x)} ${unit}` },
      { value: x, why: `คิดว่าเติมเท่ากัน ถ้าเท่ากันจะได้ ${about((a + b) / 2)}%` },
      { value: (x * da) / 100, why: `เอาผลต่าง ${n(da)}% ไปคูณ ${n(x)} ตรง ๆ โดยไม่ดูความเข้มข้นของที่เติม` },
      { value: (x * da) / b, why: `หารด้วย ${n(b)} แต่ต้องหารด้วยผลต่างจาก ${n(mix)}% คือ ${n(db)}` },
      { value: Math.abs(x - y), why: `นี่คือผลต่าง ${n(Math.max(x, y))} − ${n(Math.min(x, y))} โจทย์ถามปริมาณที่เติม` },
    ],
    steps: [`${liquid}เดิมห่างจาก ${n(mix)}% อยู่ ${n(da)} และที่เติมห่างอยู่ ${n(db)}`, `ส่วนที่ต่างต้องหักกันพอดี: ${n(x)} × ${n(da)} = ปริมาณที่เติม × ${n(db)}`, `ต้องเติม ${n(x * da)} ÷ ${n(db)} = ${n(y)} ${unit}`],
    trap: 'ยิ่งห่างจากความเข้มข้นที่ต้องการมาก ยิ่งใช้น้อย', check: close(((sa + sb) / (x + y)) * 100, mix),
  };
}, ['blend-pour', 'blend-boil', 'blend-add', 'blend-price', 'blend-price-add']);

// ---------------------------------------------------------------- middle, most common, spread, average

const DATA = [
  { open: 'คะแนนสอบของผู้เข้าอบรม {k} คน คือ', unit: 'คะแนน', from: 10, to: 60, what: 'คะแนน' },
  { open: 'อายุของพนักงาน {k} คน คือ', unit: 'ปี', from: 21, to: 58, what: 'อายุ' },
  { open: 'จำนวนลูกค้าของร้านค้าใน {k} วัน คือ', unit: 'คน', from: 12, to: 60, what: 'จำนวนลูกค้า' },
  { open: 'น้ำหนักของพัสดุ {k} กล่อง คือ', unit: 'กิโลกรัม', from: 2, to: 30, what: 'น้ำหนัก' },
  { open: 'เวลาเดินทางไปทำงาน {k} วัน คือ', unit: 'นาที', from: 15, to: 60, what: 'เวลาเดินทาง' },
  { open: 'อุณหภูมิสูงสุดของ {k} วัน คือ', unit: 'องศา', from: 25, to: 41, what: 'อุณหภูมิ' },
  { open: 'จำนวนหน้าที่อ่านได้ใน {k} คืน คือ', unit: 'หน้า', from: 5, to: 40, what: 'จำนวนหน้าที่อ่าน' },
  { open: 'จำนวนแก้วกาแฟที่ขายได้ใน {k} ชั่วโมง คือ', unit: 'แก้ว', from: 6, to: 40, what: 'จำนวนแก้วที่ขายได้' },
] as const;

const statistics = quotedTemplate('math.statistics', 'math-ratio', [2, 3], (level) => (level === 2 ? (['median', 'mode', 'range', 'mean'] as const) : (['median', 'median', 'mode', 'range', 'apart'] as const)), (r, level, kind): Problem => {
  const t = r.pick(DATA), k = level === 2 ? r.pick([5, 7]) : kind === 'median' ? r.pick([6, 8]) : r.pick([6, 8, 9]), show = inUnit(t.unit);
  const often = r.int(t.from, t.to), times = k >= 8 && r.chance(0.5) ? 3 : 2, list = r.shuffle([...Array.from({ length: times }, () => often), ...Array.from({ length: k - times }, () => r.int(t.from, t.to))]);
  const counts = new Map<number, number>(); for (const v of list) counts.set(v, (counts.get(v) ?? 0) + 1);
  const sorted = [...list].sort((x, y) => x - y), low = get(sorted, 0), high = get(sorted, k - 1), even = k % 2 === 0, m1 = get(sorted, even ? k / 2 - 1 : (k - 1) / 2), m2 = get(sorted, even ? k / 2 : (k - 1) / 2), median = (m1 + m2) / 2;
  const total = sum(list), mean = total / k, range = high - low, centre = even ? (get(list, k / 2 - 1) + get(list, k / 2)) / 2 : get(list, (k - 1) / 2);
  need([...counts].every(([v, c]) => (v === often ? c === times : c < times)) && list.join() !== sorted.join());
  need(new Set([median, often, mean, range]).size === 4 && Number.isInteger(median) && (kind !== 'mean' || Number.isInteger(mean)) && centre !== median && (!even || m1 !== m2));
  // The most common value is the largest one too often when it is drawn freely.
  need(kind !== 'mode' || new Set(sorted.filter((v) => v > often)).size >= 2 || r.chance(0.4));
  const open = `${t.open.replace('{k}', n(k))} ${list.map(n).join(', ')} ${t.unit}`, line = `เรียงจากน้อยไปมาก: ${sorted.map(n).join(', ')}`;
  const middle = even ? `มี ${n(k)} จำนวน ตัวกลางมีสองตัวคือ ${n(m1)} กับ ${n(m2)} มัธยฐาน = (${n(m1)} + ${n(m2)}) ÷ 2 = ${n(median)}` : `มี ${n(k)} จำนวน ตัวที่ ${n((k + 1) / 2)} อยู่ตรงกลาง มัธยฐาน = ${n(median)}`;
  const slips: Record<'median' | 'mode' | 'range' | 'mean' | 'centre', Slip> = {
    median: { value: median, why: 'นี่คือมัธยฐาน คือตัวที่อยู่ตรงกลางเมื่อเรียงแล้ว' }, mode: { value: often, why: `นี่คือฐานนิยม คือค่าที่ซ้ำมากที่สุด` }, range: { value: range, why: `นี่คือพิสัย ${n(high)} − ${n(low)}` },
    mean: { value: mean, why: `นี่คือค่าเฉลี่ย ${n(total)} ÷ ${n(k)}` }, centre: { value: centre, why: `หยิบ ${n(centre)} ที่อยู่ตรงกลางของโจทย์เลย โดยยังไม่ได้เรียงจากน้อยไปมาก` },
  };
  if (kind === 'apart') {
    need(Math.abs(median - often) >= 3);
    return {
      pattern: 'math.statistics-compare', value: Math.abs(median - often), show, stem: `${open} มัธยฐานกับฐานนิยมของ${t.what}ต่างกันเท่าไร`,
      slips: [
        { value: Math.abs(centre - often), why: `ใช้ ${n(centre)} ที่อยู่ตรงกลางของโจทย์เป็นมัธยฐาน โดยยังไม่ได้เรียง` }, { value: Math.abs(mean - often), why: `ใช้ค่าเฉลี่ย ${n(mean)} แทนมัธยฐาน ${n(median)}` }, { value: Math.abs(mean - median), why: `ใช้ค่าเฉลี่ย ${n(mean)} แทนฐานนิยม ${n(often)}` }, slips.range,
        { value: Math.abs(high - median), why: `ใช้ค่ามากที่สุด ${n(high)} แทนฐานนิยม` }, { value: Math.abs(low - median), why: `ใช้ค่าน้อยที่สุด ${n(low)} แทนฐานนิยม` },
        ...(even ? [m1, m2].map((m) => ({ value: Math.abs(m - often), why: `ใช้ ${n(m)} เป็นมัธยฐาน แต่ตัวกลางมีสองตัวคือ ${n(m1)} กับ ${n(m2)} ต้องเอามาเฉลี่ยกัน` })) : []),
        { value: times, why: `${n(often)} ซ้ำ ${n(times)} ครั้ง นี่คือจำนวนครั้ง ไม่ใช่ผลต่าง` }, slips.median, slips.mode,
      ],
      steps: [line, middle, `${n(often)} ซ้ำ ${n(times)} ครั้ง มากที่สุด ฐานนิยม = ${n(often)}`, `ต่างกัน ${n(Math.max(median, often))} − ${n(Math.min(median, often))} = ${n(Math.abs(median - often))} ${t.unit}`],
      trap: 'มัธยฐานต้องเรียงจากน้อยไปมากก่อน ฐานนิยมดูแค่ค่าที่ซ้ำมากที่สุด', check: sorted.filter((v) => v < median).length <= k / 2 && sorted.filter((v) => v > median).length <= k / 2,
    };
  }
  const name = { median: 'มัธยฐาน', mode: 'ฐานนิยม', range: 'พิสัย', mean: 'ค่าเฉลี่ย' }[kind];
  return {
    pattern: `math.statistics-${kind}`, value: { median, mode: often, range, mean }[kind], show, stem: `${open} ${name}ของ${t.what}คือเท่าไร`,
    slips: {
      median: [slips.centre, slips.mean, slips.mode, ...(even ? [{ value: m1, why: `มี ${n(k)} จำนวน ตัวกลางมีสองตัว ${n(m1)} กับ ${n(m2)} ต้องเอามาเฉลี่ยกัน` }, { value: m2, why: `เลือกแค่ ${n(m2)} แต่ตัวกลางมีสองตัว ต้องเฉลี่ยกับ ${n(m1)} ด้วย` }] : []), { value: (low + high) / 2, why: `เอาค่าน้อยที่สุด ${n(low)} กับมากที่สุด ${n(high)} มาหารสอง` }, slips.range],
      mode: [slips.median, slips.mean, { value: high, why: `${n(high)} คือค่ามากที่สุด ฐานนิยมคือค่าที่ซ้ำมากที่สุด` }, { value: times, why: `${n(often)} ซ้ำ ${n(times)} ครั้ง แต่ฐานนิยมคือตัวค่า ไม่ใช่จำนวนครั้ง` }, slips.range, { value: low, why: `${n(low)} คือค่าน้อยที่สุด` },
        { value: get(list, 0), why: `${n(get(list, 0))} เป็นแค่ตัวแรกในโจทย์ ฐานนิยมต้องดูว่าค่าไหนซ้ำมากที่สุด` }, { value: get(list, k - 1), why: `${n(get(list, k - 1))} เป็นแค่ตัวสุดท้ายในโจทย์ ฐานนิยมต้องดูว่าค่าไหนซ้ำมากที่สุด` }],
      range: [{ value: Math.abs(get(list, 0) - get(list, k - 1)), why: `เอาตัวแรก ${n(get(list, 0))} กับตัวสุดท้าย ${n(get(list, k - 1))} มาลบกัน ต้องใช้ค่ามากที่สุด ${n(high)} กับน้อยที่สุด ${n(low)}` }, { value: high, why: `${n(high)} คือค่ามากที่สุด ต้องลบด้วยค่าน้อยที่สุด ${n(low)}` }, slips.median, slips.mean, slips.mode, { value: get(sorted, k - 2) - low, why: `ใช้ ${n(get(sorted, k - 2))} แต่ค่ามากที่สุดคือ ${n(high)}` }, { value: high - get(sorted, 1), why: `ใช้ ${n(get(sorted, 1))} แต่ค่าน้อยที่สุดคือ ${n(low)}` }],
      mean: [slips.median, slips.mode, slips.range, { value: (low + high) / 2, why: `เอาค่าน้อยที่สุด ${n(low)} กับมากที่สุด ${n(high)} มาหารสอง ต้องใช้ทั้ง ${n(k)} จำนวน` }, { value: total / (k - 1), why: `หารด้วย ${n(k - 1)} แต่มี ${n(k)} จำนวน` }, { value: (total - often * (times - 1)) / k, why: `บวก ${n(often)} แค่ครั้งเดียว ทั้งที่มี ${n(times)} ตัว` }],
    }[kind],
    steps: {
      median: [line, middle], mode: [`ดูว่าค่าไหนซ้ำมากที่สุด: ${n(often)} มี ${n(times)} ตัว`, `ค่าอื่นมีน้อยกว่า ${n(times)} ตัว ฐานนิยมจึงเป็น ${n(often)} ${t.unit}`], range: [`ค่ามากที่สุด ${n(high)} ค่าน้อยที่สุด ${n(low)}`, `พิสัย = ${n(high)} − ${n(low)} = ${n(range)} ${t.unit}`],
      mean: [`บวกทุกจำนวน: ${list.map(n).join(' + ')} = ${n(total)}`, `หารด้วย ${n(k)} จำนวน: ${n(total)} ÷ ${n(k)} = ${n(mean)} ${t.unit}`],
    }[kind],
    trap: { median: 'ต้องเรียงจากน้อยไปมากก่อน แล้วจึงหาตัวกลาง', mode: 'ฐานนิยมคือค่าที่ซ้ำมากที่สุด ไม่ใช่ค่าที่มากที่สุด', range: 'พิสัยคือค่ามากที่สุดลบค่าน้อยที่สุด ไม่ใช่ตัวแรกลบตัวสุดท้าย', mean: `ต้องบวกทุกจำนวน ตัวที่ซ้ำก็ต้องบวกทุกตัว แล้วหาร ${n(k)}` }[kind],
    check: sorted.filter((v) => v < median).length <= k / 2 && sorted.filter((v) => v > median).length <= k / 2 && close(sum(list.map((v) => v - mean)), 0) && list.every((v) => v >= low && v <= low + range),
  };
}, ['statistics-median', 'statistics-mode', 'statistics-range', 'statistics-mean', 'statistics-compare']);

export const mathRatioMoreTemplates: Template[] = [ratioPart, ratioJoin, ratioChange, averageChange, groupSize, blend, statistics];
