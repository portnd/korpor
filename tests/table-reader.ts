import type { Item, Table } from '../src/engine/item.ts';

/** Answers table questions from the printed table and the printed question alone, with no help from the generators. */
export const numeral = (s: string): number => {
  const part = /1 ใน ([\d,]+)/.exec(s);
  if (part !== null) return Number((part[1] ?? '').replaceAll(',', ''));
  const m = /−?\d[\d,]*(?:\.\d+)?/.exec(s);
  return m === null ? NaN : Number(m[0].replaceAll(',', '').replace('−', '-'));
};
export type Reading = (v: number) => number;
const at = <T>(list: readonly T[], i: number): T => { const x = list[i]; if (x === undefined) throw new Error(`nothing at ${String(i)}`); return x; };
export const add = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);

/** A number cut to its first three digits, by rounding or by dropping the rest. */
export const three = (how: 'round' | 'drop'): Reading => (v) => {
  let unit = 1;
  while (Math.abs(v) / unit >= 1000) unit *= 10;
  return (how === 'round' ? Math.round(v / unit) : Math.trunc(v / unit)) * unit;
};

export interface Grid { names: string[]; years: string[]; cells: (number | null)[][]; mains: number[]; gaps: number }
/** Reads the table and works out what the "?" must be. The two kinds of table have their own rules, printed above them. */
export function gridOf(t: Table, look: Reading = (v) => v): Grid {
  const percentAt = t.head.findIndex((h) => h.includes('(%)')), flow = !/^\d{4}$/.test(at(t.head, 1));
  const cells = t.rows.map((r) => r.slice(1).map((c, i) => (c === '?' ? null : i + 1 === percentAt ? numeral(c) : look(numeral(c)))));
  const gaps = cells.flat().filter((c) => c === null).length, names = t.rows.map((r) => at(r, 0)), subs = new Set(t.sub);
  const mains = names.map((_, i) => i).filter((i) => !subs.has(i) && i !== t.total);
  const families: [number, number[]][] = mains.map((m): [number, number[]] => { const own: number[] = []; for (let i = m + 1; subs.has(i); i++) own.push(i); return [m, own]; }).filter(([, own]) => own.length > 0);
  if (t.total !== undefined) families.push([t.total, mains]);
  for (let moved = gaps > 0; moved;) {
    moved = false;
    const set = (r: number, c: number, v: number): void => { at(cells, r)[c] = v; moved = true; };
    if (flow) for (const [r, row] of cells.entries()) {
      const [came = null, went = null, left = null] = row;
      if (came === null && went !== null && left !== null) set(r, 0, went + left);
      else if (went === null && came !== null && left !== null) set(r, 1, came - left);
      else if (left === null && came !== null && went !== null) set(r, 2, came - went);
    } else {
      const lastYear = percentAt - 2;
      for (const [whole, own] of families) for (let c = 0; c <= lastYear; c++) {
        const parts = own.map((r) => at(cells, r)[c] ?? null), all = at(cells, whole)[c] ?? null, known = add(parts.filter((x) => x !== null)), open = own.filter((_, i) => parts[i] === null);
        if (all === null && open.length === 0) set(whole, c, known);
        if (all !== null && open.length === 1) set(at(open, 0), c, all - known);
      }
      for (const [r, row] of cells.entries()) {
        const was = row[lastYear - 1] ?? null, is = row[lastYear] ?? null, p = row[lastYear + 1] ?? null;
        if (is === null && was !== null && p !== null) set(r, lastYear, (was * (100 + p)) / 100);
        else if (was === null && is !== null && p !== null) set(r, lastYear - 1, (is * 100) / (100 + p));
        else if (p === null && was !== null && is !== null) set(r, lastYear + 1, (100 * (is - was)) / was);
      }
    }
  }
  return { names, years: t.head.slice(1).filter((h) => /^\d{4}$/.test(h)), cells, mains, gaps };
}

/** Which of the names stand in the text, in reading order; "รถไฟฟ้า" is not "รถไฟ". */
export function named(text: string, names: readonly string[]): number[] {
  const found: [number, number][] = [];
  let rest = text;
  for (const i of names.map((_, k) => k).sort((a, b) => at(names, b).length - at(names, a).length)) {
    const name = at(names, i);
    for (let p = rest.indexOf(name); p >= 0; p = rest.indexOf(name)) { found.push([p, i]); rest = rest.slice(0, p) + '\0'.repeat(name.length) + rest.slice(p + name.length); }
  }
  return found.sort((a, b) => a[0] - b[0]).map(([, i]) => i);
}

/** The columns of a table of what comes in, goes out and is left, by the words a question uses for them. */
const FLOWS: [RegExp, number][] = [[/คงเหลือ|สุทธิ|ดุลการค้า/, 2], [/รายจ่าย|ค่าใช้จ่าย|ย้ายออก|ปล่อยออก|เงินถอน|จ่ายออก|จำหน่ายออก|นำเข้า/, 1], [/./, 0]];

/** The value the question asks for. */
export function solve(item: Item, look?: Reading): number {
  const t = item.stimulus?.table;
  if (t === undefined) throw new Error('no table');
  const g = gridOf(t, look), q = item.stem, v = (r: number, c: number): number => { const x = at(g.cells, r)[c]; if (x === null || x === undefined) throw new Error(`no number for ${q}`); return x; };
  if (g.cells.flat().includes(null)) throw new Error(`a gap stays open: ${q}`);
  if (g.years.length === 0) {
    const asked = (q.match(/ปี (\d{4})/g) ?? []).map((y) => g.names.indexOf(y.replace(/^ปี /, '')) >= 0 ? g.names.indexOf(y.replace(/^ปี /, '')) : g.names.indexOf(y)), r = at(asked, 0), col = (FLOWS.find(([w]) => w.test(q)) ?? [null, 0])[1];
    if (q.includes('ที่ตารางไม่ได้บอก')) return v(r, col);
    if (q.includes('รวมกัน')) return v(r, 2) + v(at(asked, 1), 2);
    if (q.includes('ร้อยละ')) return (100 * Math.abs(v(r, col) - v(at(asked, 1), col))) / v(at(asked, 1), col);
    if (v(r, 2) > 0 !== v(at(asked, 1), 2) > 0) throw new Error(`two signs: ${q}`);
    return (Math.abs(v(r, 2)) - Math.abs(v(at(asked, 1), 2))) * (q.includes('น้อยกว่า') ? -1 : 1);
  }
  const rows = named(q, g.names), all = g.years.map((_, c) => c), years = [...q.matchAll(/ปี (\d{4})/g)].map((m) => g.years.indexOf(m[1] ?? '')).filter((c) => c >= 0);
  const r = rows[0] ?? -1, c = years[0] ?? -1, d = years[1] ?? -1, last = all.length - 1, wide = years.length >= 2 ? all.slice(Math.min(c, d), Math.max(c, d) + 1) : all;
  const column = (y: number): number => add(g.mains.map((x) => v(x, y))), across = (x: number, ys: number[] = all): number => add(ys.map((y) => v(x, y)));
  const [front = '', back = ''] = q.split('กี่เท่าของ'), p = numeral(/ร้อยละ ([\d.]+)/.exec(q)?.[1] ?? '');
  if (q.includes('กี่เท่าของ')) {
    const ys = q.startsWith('รวมทุกปี') ? all : [c], top = named(front, g.names)[0], under = at(named(back, g.names), 0);
    return (top === undefined ? add(ys.map(column)) : across(top, ys)) / across(under, ys);
  }
  if (q.startsWith('ถ้า')) {
    const now = v(r, last);
    if (q.includes('เป็นจำนวนเท่ากับที่')) return 2 * now - v(r, last - 1);
    if (q.includes('ในอัตราร้อยละเดียวกับที่')) return (now * now) / v(r, last - 1);
    const part = (now * p) / 100, change = q.includes('ลดลง') ? -part : part;
    if (/ส่วน.+เท่าเดิม/.test(q)) return column(last) + change;
    return /จะ(?:ลดลง|เพิ่มขึ้น)/.test(q) ? part : now + change;
  }
  const who = (y: number): number => (rows.length === 0 ? column(y) : add(rows.map((x) => v(x, y)))), sign = q.includes('น้อยกว่า') || q.includes('ลดลง') ? -1 : 1;
  if (/เดือน/.test(q)) {
    if (q.startsWith('ตั้งแต่ต้น')) return across(r, wide) / (12 * wide.length);
    if (rows.length === 2) return (v(r, c) - v(at(rows, 1), c)) / 12;
    return years.length === 2 ? (sign * (v(r, c) - v(r, d))) / 12 : v(r, c) / 12;
  }
  if (q.includes('รวมทุกปีในตาราง')) return (100 * (years.length === 2 ? across(r, wide) : v(r, c))) / across(r);
  if (q.includes('คิดเป็น')) {
    const [a = '', b = ''] = q.split(/(?:เท่าใดของ)/), top = add(named(a, g.names).map((x) => v(x, c))), whole = named(b, g.names)[0], base = whole === undefined ? column(c) : v(whole, c);
    return a.includes('ร้อยละ') ? (100 * top) / base : base / top;
  }
  if (q.includes('ร้อยละ')) return (sign * 100 * (who(c) - who(d))) / who(d);
  if (q.includes('ที่ตารางไม่ได้บอก')) return v(r, c);
  if (q.includes('เฉลี่ยต่อปีมากกว่า')) return (across(r, wide) - across(at(rows, 1), wide)) / wide.length;
  if (q.includes('เฉลี่ยปีละ')) return add(wide.map(who)) / wide.length;
  if (q.includes('เฉลี่ย')) return column(c) / g.mains.length;
  if (q.startsWith('รวมทุกปี')) return across(r) - across(at(rows, 1));
  if (years.length === 2) return sign * (who(c) - who(d));
  if (rows.length === 3) return v(r, c) + v(at(rows, 1), c) - v(at(rows, 2), c);
  if (rows.length === 2) return q.includes('รวมกัน') ? v(r, c) + v(at(rows, 1), c) : v(r, c) - v(at(rows, 1), c);
  throw new Error(`cannot read ${q}`);
}

/** How badly a ratio fits the numbers: 0 when they stand exactly in that ratio. */
export function misfits(item: Item, ratio: string, look?: Reading): number {
  const t = item.stimulus?.table;
  if (t === undefined) throw new Error('no table');
  const g = gridOf(t, look), c = g.years.indexOf(/ปี (\d{4})/.exec(item.stem)?.[1] ?? ''), values = named(item.stem, g.names).map((r) => at(g.cells, r)[c] ?? NaN), parts = ratio.split(' : ').map(Number);
  if (parts.length !== values.length) throw new Error(`${ratio} for ${String(values.length)} rows`);
  const shares = values.map((v, i) => v / at(parts, i)), mid = add(shares) / shares.length;
  return Math.max(...shares.map((x) => Math.abs(x / mid - 1)));
}

/** Growth of every row over the years named in the question, as a share of where it began. */
export function growth(item: Item, look?: Reading): Map<string, number> {
  const t = item.stimulus?.table;
  if (t === undefined) throw new Error('no table');
  const g = gridOf(t, look), [a = -1, b = -1] = [...item.stem.matchAll(/ปี (\d{4})/g)].map((m) => g.years.indexOf(m[1] ?? ''));
  return new Map(g.names.map((n, r) => { const row = at(g.cells, r), x = row[a] ?? NaN; return [n, ((row[b] ?? NaN) - x) / x]; }));
}

/** Whether a printed statement about the table holds. A stated number holds within 2.5% and fails from 8% off; anything between is an error. */
export function holds(t: Table, text: string, look?: Reading): boolean {
  const g = gridOf(t, look), rows = named(text, g.names), years = [...text.matchAll(/ปี (\d{4})/g)].map((m) => g.years.indexOf(m[1] ?? '')), v = (r: number, c: number): number => at(g.cells, r)[c] ?? NaN;
  const r = rows[0] ?? -1, s = rows[1] ?? -1, c = years[0] ?? -1, d = years[1] ?? -1, all = g.years.map((_, y) => y), column = (y: number): number => add(g.names.map((_, x) => v(x, y)));
  const told = (value: number, words: RegExp): boolean => {
    const off = Math.abs(numeral(words.exec(text)?.[1] ?? '') / value - 1);
    if (off <= 0.025) return true;
    if (off >= 0.08) return false;
    throw new Error(`too close to call (${off.toFixed(3)}): ${text}`);
  };
  const more = (a: number, b: number): boolean => { if (Math.abs(a / b - 1) < 0.003) throw new Error(`too close to call: ${text}`); return a > b; };
  /** One clear failure is enough to say no; a yes needs every comparison to be clear. */
  const always = (pairs: [number, number][]): boolean => !pairs.some(([a, b]) => a < b * 0.997) && pairs.every(([a, b]) => more(a, b));
  if (text.includes('เพิ่มขึ้นทุกปี')) return always(all.slice(1).map((y) => [v(r, y), v(r, y - 1)]));
  if (text.includes('ในอัตราสูงที่สุด')) return always(g.names.flatMap((_, x): [number, number][] => (x === r ? [] : [[v(r, d) / v(r, c), v(x, d) / v(x, c)]])));
  if (text.includes('ครึ่งหนึ่ง')) return more(v(r, c) + v(s, c), column(c) / 2) === text.includes('มากกว่า');
  if (text.includes('อันดับ')) return 1 + g.names.filter((_, x) => x !== r && more(v(x, c), v(r, c))).length === Number(/อันดับ (\d)/.exec(text)?.[1]);
  if (text.includes('เดือนละ')) return told(v(r, c) / 12, /ประมาณ ?([\d,.]+)/);
  if (text.includes('ปีละ')) return told(add(all.map((y) => v(r, y))) / all.length, /ประมาณ ?([\d,.]+)/);
  if (text.includes('เท่าของ')) return told(v(r, c) / v(s, c), /ประมาณ ?([\d,.]+) เท่า/);
  if (text.includes('คิดเป็น')) return told((100 * v(r, c)) / column(c), /ร้อยละ ([\d,.]+)/);
  if (text.includes('ร้อยละ')) {
    // A change is told in whole points: within one it holds, from two off it does not.
    const off = Math.abs((100 * Math.abs(v(r, c) - v(r, d))) / v(r, d) - numeral(/ร้อยละ ([\d,.]+)/.exec(text)?.[1] ?? ''));
    if (off > 1 && off < 2) throw new Error(`too close to call (${off.toFixed(2)} points): ${text}`);
    return (v(r, c) > v(r, d)) === text.includes('เพิ่มขึ้น') && off <= 1;
  }
  if (s >= 0) return told(v(r, c) - v(s, c), /ประมาณ ?([\d,.]+)/);
  return more(column(c), column(d)) === text.includes('มากกว่า');
}
