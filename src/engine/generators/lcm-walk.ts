import { clock } from './math-rate-more.ts';
import { gcd, get, lcm, listed, n, need } from './problem.ts';

const multiples = (step: number, last: number): number[] => Array.from({ length: last / step }, (_, i) => step * (i + 1));

/** A walk up the multiples of the longest round, written the way the lesson prints it. */
export interface Walk {
  /** The least number that every round divides. */
  value: number;
  /** The most multiples written in one row; 1 when the rounds are simply multiplied. */
  length: number;
  lines: string[];
  /** "ตรวจ: 60 ÷ 15 = 4 และ 60 ÷ 20 = 3" */
  proof: string;
}

/** Two rounds: multiply when only 1 divides both, otherwise climb by the longer one until the shorter one fits. */
function climbTwo(low: number, high: number, name: string): { line: string; value: number; length: number } {
  const value = lcm(low, high);
  if (gcd(low, high) === 1) return { line: `${name}มีแค่ 1 ที่หารได้ทั้งคู่ จึงคูณกัน ${n(low)} × ${n(high)} = ${n(value)}`, value, length: 1 };
  const row = multiples(high, value);
  return { line: `${name}ไล่ทีละ ${n(high)}: ${row.map(n).join(', ')} หยุดที่ ${n(value)} เพราะ ${n(low)} หารลงตัวเป็นตัวแรก`, value, length: row.length };
}

/** The least common multiple of two or three different rounds, none of which is a multiple of all the others. */
export function walk(rounds: readonly number[]): Walk {
  const all = [...rounds].sort((a, b) => a - b), dropped = all.filter((v) => all.some((w) => w > v && w % v === 0)), left = all.filter((v) => !dropped.includes(v));
  if (left.length < 2) throw new RangeError(`the longest round of ${listed(all)} is already the answer`);
  const lines: string[] = [], [high, mid, low] = [get(left, -1), get(left, -2), left.at(-3)];
  for (const v of dropped) lines.push(`${n(v)} หาร ${n(all.find((w) => w > v && w % v === 0) ?? 0)} ลงตัวอยู่แล้ว ตัด ${n(v)} ออกได้ เหลือ ${n(mid)} กับ ${n(high)}`);
  const first = climbTwo(mid, high, low === undefined ? '' : `สองรอบใหญ่คือ ${n(high)} กับ ${n(mid)} `);
  let { value, length } = first;
  lines.push(first.line);
  if (low !== undefined) {
    if (value % low === 0) lines.push(`รอบที่สาม: ${n(value)} ÷ ${n(low)} = ${n(value / low)} ลงตัวด้วย จบที่ ${n(value)}`);
    else {
      const row = multiples(value, lcm(value, low));
      lines.push(`รอบที่สาม: ${n(value)} หารด้วย ${n(low)} ไม่ลงตัว ไล่ต่อทีละ ${n(value)}: ${row.map(n).join(', ')} หยุดที่ ${n(get(row, -1))} เพราะ ${n(low)} หารลงตัวแล้ว`);
      value = get(row, -1); length = Math.max(length, row.length);
    }
  }
  return { value, length, lines, proof: `ตรวจ: ${rounds.map((v) => `${n(value)} ÷ ${n(v)} = ${n(value / v)}`).join(' และ ')}` };
}

/** Refuses a walk that nobody would write out by hand: more than eight numbers in one row. */
export const shortWalk = (w: Walk): void => { need(w.length <= 8); };

/** A clock time some minutes later, worked as the lesson does: whole hours first, then up to the next hour, then the rest. */
export function laterBy(from: number, minutes: number): string {
  const hours = Math.floor(minutes / 60), rest = minutes % 60, parts: string[] = [];
  let at = from;
  if (minutes >= 60) parts.push(`${n(minutes)} นาทีคือ ${n(hours)} ชั่วโมง${rest === 0 ? '' : ` ${n(rest)} นาที`}`);
  if (hours > 0) { at += hours * 60; parts.push(`${clock(from)} บวก ${n(hours)} ชั่วโมงเป็น ${clock(at)}`); }
  if (rest === 0) return parts.join(' ');
  const toHour = 60 - (at % 60), opening = hours > 0 ? '' : `${clock(from)} `;
  parts.push(at % 60 !== 0 && rest > toHour ? `${opening}บวก ${n(toHour)} นาทีเป็น ${clock(at + toHour)} แล้วบวกอีก ${n(rest - toHour)} นาทีเป็น ${clock(at + rest)}` : `${opening}บวก ${n(rest)} นาทีเป็น ${clock(at + rest)}`);
  return parts.join(' ');
}

/** The time someone gets who adds the minutes like an ordinary number and carries at 100, or NaN when that is no time on a clock. */
export function carriedAtHundred(from: number, minutes: number): number {
  const read = Math.floor(from / 60) * 100 + (from % 60) + minutes, [hour, minute] = [Math.floor(read / 100), read % 100];
  return minute < 60 && hour < 24 ? hour * 60 + minute : NaN;
}
