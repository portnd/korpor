import type { Example } from './operator-more.ts';
import { say } from './series-more.ts';

/**
 * The order of looking that the lessons teach, so that a worked answer and the lesson show one method.
 * Start from the line whose two numbers multiply to the most. "Near" means that the result differs from that product by no more than the two numbers added.
 * The ways: 1 product, 2 first number squared, 3 result ÷ sum, 4 twice the product, 5 take the first number away once, twice, three times.
 */
export type Way = 1 | 2 | 3 | 4 | 5;
/** `lesson` says which ways the learner knows; `found` names what turns up when the rule is met. */
export interface Goal { lesson: 'near' | 'sum' | 'far'; way: Way; found: string }
interface Seen { found: string | null; text: string }

const past = (gap: number): string => `${gap > 0 ? 'เกินมา' : 'ขาดไป'} ${say(Math.abs(gap))}`;
const signed = (gap: number, names: readonly (readonly [number, string])[]): string | null => { const hit = names.find(([v]) => v === Math.abs(gap)); return hit === undefined ? null : `${gap > 0 ? '+' : '-'}${hit[1]}`; };
/** What one way shows on one line. */
export function look(way: Way, [a, b, r]: Example, far: boolean): Seen {
  const sum = a + b, times = a * b;
  if (way === 1) {
    const gap = r - times, found = signed(gap, [[a, 'a'], [b, 'b'], [sum, 'sum']]) ?? (far && a > b && gap === 2 * (a - b) ? '+gap' : null), not = `ส่วนต่าง ${say(Math.abs(gap))} ไม่ใช่`;
    if (found === null) return { found: gap === 0 ? 'same' : null, text: `${not} ${say(a)}, ${say(b)} หรือ ${say(sum)}${far && a > b ? ' และไม่ใช่สองเท่าของผลต่าง' : ''}` };
    if (found === '+gap') return { found, text: `${not} ${say(a)}, ${say(b)} หรือ ${say(sum)} แต่ ${say(a)} − ${say(b)} = ${say(a - b)} และ ${say(a - b)} × 2 = ${say(gap)}` };
    return { found, text: found.endsWith('sum') ? `${not} ${say(a)} ไม่ใช่ ${say(b)} แต่ ${say(a)} + ${say(b)} = ${say(sum)}` : `ส่วนต่าง ${say(Math.abs(gap))} คือตัว${found.endsWith('a') ? 'หน้า' : 'หลัง'}` };
  }
  if (way === 2) {
    const gap = r - a * a, found = gap === 1 - b ? '-b+1' : signed(gap, [[b, 'b'], [b * b, 'b²']]), start = `ตัวหน้าคูณตัวเอง ${say(a)} × ${say(a)} = ${say(a * a)} ผลลัพธ์${past(gap)}`;
    if (found === null) return { found: gap === 0 ? 'same' : null, text: `${start} ไม่ใช่ ${say(b)} และไม่ใช่ ${say(b)} × ${say(b)}` };
    return { found, text: found === '-b+1' ? `${start} ตัวหลังคือ ${say(b)} คลาดกัน 1` : `${start} คือ${found.endsWith('²') ? ` ${say(b)} × ${say(b)}` : 'ตัวหลัง'}` };
  }
  if (way === 3) {
    const q = r / sum, start = `ผลบวก ${say(sum)} และ ${say(r)} ÷ ${say(sum)}`;
    if (!Number.isInteger(q)) return { found: null, text: `${start} ไม่ลงตัว` };
    const found = q === 2 || q === 3 ? String(q) : q === a ? 'a' : q === sum ? 'sum' : null;
    return { found, text: found === null ? `${start} = ${say(q)} ไม่ใช่ 2, 3 หรือ ${say(a)}` : `${start} = ${say(q)}${found === 'a' ? ' คือตัวหน้า' : found === 'sum' ? ' คือผลบวกเอง' : ` คือ ${say(q)} เท่าพอดี`}` };
  }
  if (way === 4) {
    const gap = r - 2 * times, found = signed(gap, [[b, 'b']]), start = `สองเท่าของผลคูณ ${say(times)} × 2 = ${say(2 * times)} ผลลัพธ์${past(gap)}`;
    return { found: gap === 0 ? 'same' : found, text: `${start} ${found === null ? 'ไม่ใช่' : 'คือ'}ตัวหลัง` };
  }
  const missed: string[] = [];
  for (const p of [1, 2, 3]) {
    const left = r - p * a, taken = p === 1 ? `หักตัวหน้า ${say(a)}` : `หักตัวหน้า ${say(p)} เท่า คือ ${say(p * a)}`;
    if (left === 0) return { found: 'same', text: taken };
    if (left > 0 && left % b === 0) return { found: `${say(p)},${say(left / b)}`, text: `${missed.length > 0 ? `หักตัวหน้า ${missed.join(' หรือ ')} เท่า ไม่เหลือเป็นเท่าของ ${say(b)} แต่` : ''}${taken} เหลือ ${say(left)} ${left === b ? 'เท่าตัวหลังพอดี' : `คือ ${say(b)} × ${say(left / b)}`}` };
    if (p === 3 && left === -b) return { found: '3,-1', text: `หักตัวหน้า 1 หรือ 2 เท่า ไม่เหลือเป็นเท่าของ ${say(b)} ${taken} ไม่พอ ขาดไป ${say(b)} คือตัวหลัง` };
    missed.push(say(p));
  }
  return { found: null, text: `หักตัวหน้าทีละเท่า ไม่มีครั้งไหนเหลือเป็นเท่าของ ${say(b)}` };
}

/** The line to start from: the one whose numbers multiply to the most. */
export const startLine = (examples: readonly Example[]): Example => examples.reduce((best, e) => (e[0] * e[1] > best[0] * best[1] ? e : best));
/** Where to look, in order, from how far the result is from the product. */
export function order([a, b, r]: Example, lesson: Goal['lesson']): Way[] {
  const gap = r - a * b, near = Math.abs(gap) <= a + b;
  if (lesson === 'near') return near ? [1] : [];
  if (lesson === 'sum') return near ? [1, 3, 5] : gap < 0 ? [3, 5] : [];
  return near ? [1, 2, 3, 5] : gap > 0 ? [2, 3, 4, 1] : [3, 5, 2, 1];
}
/**
 * The lines that lead to the rule, or null when the starting line would lead a careful learner astray:
 * something else turns up first, or more than two ways fail before the right one.
 */
export function routine(goal: Goal, examples: readonly Example[], put: (a: number, b: number) => string): string[] | null {
  const start = startLine(examples), [a, b, r] = start, gap = r - a * b, size = Math.abs(gap), sum = a + b, failed: string[] = [];
  // Numbers of one digit with a result close to the two written side by side are tried that way first.
  if (examples.every(([x, y]) => x < 10 && y < 10) && Math.abs(r - 10 * a - b) <= 5) return null;
  for (const way of order(start, goal.lesson)) {
    const seen = look(way, start, goal.lesson === 'far');
    if (way === goal.way && seen.found === goal.found) {
      const far = size > sum, measure = far ? `มากกว่าผลบวก ${say(sum)} จึง${gap > 0 ? 'ใหญ่' : 'เล็ก'}กว่าผลคูณมาก` : `${size === sum ? 'เท่ากับ' : 'ไม่ถึง'}ผลบวก ${say(sum)} จึงใกล้ผลคูณ`;
      return [`เริ่มที่บรรทัดที่คูณได้มากที่สุด ${put(a, b)} = ${say(r)} ผลคูณ ${say(a * b)} ผลลัพธ์${past(gap)} ${measure}`, ...(failed.length > 0 ? [`${failed.join(' ส่วน')} จึงไปต่อ`] : []), seen.text];
    }
    if (seen.found !== null || failed.length === 2) return null;
    failed.push(seen.text);
  }
  return null;
}

const easy = (x: number, y: number): boolean => Math.max(x, y) < 100 && Math.min(x, y) <= 15;
const reckon = (text: string): number => text.split(/ (?=[+−] )/).reduce((total, part) => {
  const [, sign, body] = /^([+−] )?(.*)$/.exec(part) ?? [], value = (body ?? '').split(' × ').reduce((v, t) => v * (t.endsWith('²') ? Number(t.slice(0, -1)) ** 2 : Number(t)), 1);
  return total + (sign === '− ' ? -value : value);
}, 0);
/** Whether a line asks for a multiplication or division past two digits by one digit, or by a number up to 15. */
export function heavy(line: string): boolean {
  let text = line.replaceAll(',', '');
  while (/\(\d[^()☐ก-๙]*\)/.test(text)) text = text.replace(/\((\d[^()☐ก-๙]*)\)/, (_, inner: string) => String(Math.abs(reckon(inner))));
  if ([...text.matchAll(/(\d+)²/g)].some(([, n]) => !easy(Number(n), Number(n)))) return true;
  for (const [chain] of text.matchAll(/\d+²?(?: [×÷] \d+²?)+/g)) {
    const parts = chain.split(' ');
    let so = reckon(parts[0] ?? '');
    for (let i = 1; i < parts.length; i += 2) {
      const n = reckon(parts[i + 1] ?? ''), divide = parts[i] === '÷';
      if (!easy(n, divide ? Math.round(so / n) : so)) return true;
      so = divide ? so / n : so * n;
    }
  }
  return false;
}
