import type { Item } from '../src/engine/item.ts';

/**
 * Solves a puzzle from its printed Thai alone. Shares no code with the generators: names, things and conditions are read back
 * from the text, every arrangement is listed again, and each conclusion is judged on all of them.
 */
export type Answer = 'true' | 'false' | 'uncertain';
type Assign = readonly (readonly number[])[];
type Said = (w: Assign) => boolean;
export interface Solved { names: string[]; clues: string[]; worlds: Assign[]; claims: string[]; verdicts: Answer[]; tests: Said[];
  /** What each conclusion says, and every arrangement before any condition. */
  says: Said[]; all: Assign[]; show: (w: Assign, p: number) => string[] }

const must = <T>(v: T | undefined | null, what: string): T => { if (v === undefined || v === null) throw new Error(`cannot read: ${what}`); return v; };
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
const lists = new Map<number, number[][]>();
const orders = (n: number): number[][] => { const known = lists.get(n) ?? build(n); lists.set(n, known); return known; };
const build = (n: number): number[][] => (n === 0 ? [[]] : orders(n - 1).flatMap((p) => range(n).map((i) => [...p.slice(0, i), n - 1, ...p.slice(i)])));
const subsets = (n: number): number[][] => range(n).flatMap((a) => range(n).filter((b) => b > a).map((b) => [a, b]));
/** Which of the words stand in the text, in reading order. Longer words first, so that no word is found inside another. */
function found(text: string, words: readonly string[]): number[] {
  let rest = text;
  const hits: [number, number][] = [];
  for (const i of range(words.length).sort((a, b) => (words[b] ?? '').length - (words[a] ?? '').length)) {
    const word = must(words[i], 'word');
    for (let at = rest.indexOf(word); at >= 0; at = rest.indexOf(word)) { hits.push([at, i]); rest = rest.slice(0, at) + '#'.repeat(word.length) + rest.slice(at + word.length); }
  }
  return hits.sort((a, b) => a[0] - b[0]).map((h) => h[1]);
}
/** "กิตติ มาลี และสุดา ..." gives the three names. */
function namesOf(line: string): string[] {
  const words = line.split(' '), last = words.findIndex((w) => w.startsWith('และ'));
  return [...words.slice(0, last), must(words[last], line).slice(3)];
}
const NO = /ไม่ได้|ไม่ใช่/;
const one = (list: readonly number[], text: string): number => { if (list.length !== 1) throw new Error(`expected one in: ${text}`); return list[0] ?? -1; };

/** One thing each, nobody shares. world[attribute][person] = thing */
function readTable(names: readonly string[], things: readonly (readonly string[])[]): (text: string) => Said {
  const all = things.flatMap((list, a) => list.map((_, v) => ({ a, v }))), words = things.flat();
  return (text) => {
    const no = NO.test(text), who = found(text, names), what = found(text, words).map((i) => must(all[i], text));
    const has = (w: Assign, p: number, i: number): boolean => { const x = must(what[i], text); return w[x.a]?.[p] === x.v; };
    if (text.startsWith('คนที่')) {
      if (who.length > 0) { if (what.length !== 1) throw new Error(text); return (w) => who.some((p) => has(w, p, 0)) !== no; }
      if (what.length !== 2) throw new Error(text);
      return (w) => names.some((_, p) => has(w, p, 0) && has(w, p, 1) !== no);
    }
    const p = one(who, text), parts = what.map((_, i) => i);
    if (parts.length === 0 || parts.length > 2 || (parts.length === 2 && text.includes('หรือ') === no)) throw new Error(`cannot read: ${text}`);
    return (w) => parts.some((i) => has(w, p, i)) !== no;
  };
}

/** Two things each. world[person] = the two things. */
function readPick(names: readonly string[], things: readonly string[]): (text: string) => Said {
  const has = (w: Assign, p: number, t: number): boolean => must(w[p], 'person').includes(t);
  const common = (w: Assign, p: number, q: number): number => must(w[p], 'person').filter((t) => has(w, q, t)).length;
  const read = (text: string): Said => {
    const who = found(text, names), what = found(text, things), [p = -1, q = -1] = who, [t = -1, u = -1] = what;
    const counted = (n: number): Said => { one(what, text); return (w) => names.filter((_, x) => has(w, x, t)).length === n; };
    if (text.startsWith('ไม่มีใครในสามคนนี้')) return counted(0);
    if (/^ในสามคนนี้ มีคน.*เพียงคนเดียว$/.test(text)) return counted(1);
    if (/^ในสามคนนี้ มีคน.* 2 คนเท่านั้น$/.test(text)) return counted(2);
    if (text.startsWith('ทั้งสามคน')) return counted(3);
    if (/^ในสามคนนี้ .*เป็นคนเดียวที่/.test(text)) return (w) => has(w, p, t) && names.filter((_, x) => has(w, x, t)).length === 1;
    const same = /ไม่มี.*เหมือนกันเลย$/.test(text) ? 0 : /เหมือนกัน 1 \S+เท่านั้น$/.test(text) ? 1 : /เหมือนกันทั้ง 2 \S+$/.test(text) ? 2 : null;
    if (same !== null) { if (who.length !== 2 || what.length !== 0) throw new Error(text); return (w) => common(w, p, q) === same; }
    const joined = /^ถ้า(.+) แล้ว(.+)$/.exec(text);
    if (joined !== null) { const a = read(joined[1] ?? ''), b = read(joined[2] ?? ''); return (w) => !a(w) || b(w); }
    const either = /^(.+) หรือ(.+) จริงอย่างน้อยหนึ่งอย่าง$/.exec(text);
    if (either !== null) { const a = read(either[1] ?? ''), b = read(either[2] ?? ''); return (w) => a(w) || b(w); }
    const but = /^(.+) แต่(.+)$/.exec(text);
    if (but !== null) { const a = read(but[1] ?? ''), b = read(but[2] ?? ''); return (w) => a(w) && b(w); }
    if (text.endsWith('ทั้งสองคน')) { one(what, text); return (w) => has(w, p, t) && has(w, q, t); }
    if (text.includes(' คือ ')) { one(who, text); if (what.length !== 2) throw new Error(text); return (w) => has(w, p, t) && has(w, p, u); }
    if (who.length === 2) { const [a = '', b = ''] = text.split(' และ'), x = read(a), y = read(b); return (w) => x(w) && y(w); }
    one(who, text);
    if (/อย่างน้อย 1 \S+$/.test(text)) { if (what.length !== 2) throw new Error(text); return (w) => has(w, p, t) || has(w, p, u); }
    const no = NO.test(text);
    if (what.length !== 1 && !(no && what.length === 2)) throw new Error(`cannot read: ${text}`);
    return (w) => what.every((x) => has(w, p, x) !== no);
  };
  return read;
}

const DAYS = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'], MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน'];
/** One line or ranking. world[0][person] = place from 0 */
function readOrder(names: readonly string[], intro: string): (text: string) => Said {
  const n = names.length, rank = intro.includes('อันดับที่ 1'), labels = intro.includes('เดือน') ? MONTHS : DAYS;
  const at = (w: Assign, p: number): number => w[0]?.[p] ?? -1;
  return (text) => {
    const who = found(text, names), [p = -1, q = -1, r = -1] = who, two = who.length === 2, gap = /(\d) \S+พอดี$/.exec(text);
    if (gap !== null && two) return (w) => Math.abs(at(w, p) - at(w, q)) === Number(gap[1]) + 1;
    if (two && text.includes('ติด')) { const no = /ไม่ได้|ไม่ติด/.test(text); return (w) => (Math.abs(at(w, p) - at(w, q)) === 1) !== no; }
    if (rank) {
      const up = /(สูง|มาก|ไกลที่ทำงาน)กว่า/, down = /(เตี้ย|น้อย|ใกล้ที่ทำงาน)กว่า/;
      if (who.length === 3) { const [a = '', b = ''] = text.split(' แต่'); if (up.test(a) === up.test(b) || down.test(a) === down.test(b)) throw new Error(text); return (w) => (up.test(a) ? at(w, p) < at(w, q) && at(w, p) > at(w, r) : at(w, p) > at(w, q) && at(w, p) < at(w, r)); }
      if (two) { if (up.test(text) === down.test(text)) throw new Error(text); return (w) => (at(w, p) < at(w, q)) === up.test(text); }
      one(who, text);
      const no = NO.test(text), place = /อันดับที่ (\d)$/.exec(text), goal = place !== null ? Number(place[1]) - 1 : /(สูง|มาก|ไกลที่ทำงาน)ที่สุด$/.test(text) ? 0 : /(เตี้ย|น้อย|ใกล้ที่ทำงาน)ที่สุด$/.test(text) ? n - 1 : null;
      const spot = must(goal, text);
      return (w) => (at(w, p) === spot) !== no;
    }
    if (two) {
      const first = /ทางซ้ายของ|ก่อน|ต่ำกว่า|ใกล้ปากซอยกว่า/.test(text), after = /ทางขวาของ|หลัง|สูงกว่า|ไกลปากซอยกว่า/.test(text);
      if (first === after) throw new Error(`cannot read: ${text}`);
      return (w) => (at(w, p) < at(w, q)) === first;
    }
    one(who, text);
    if (text.includes('หรือ')) { const ends = [...found(text, labels).map((x) => x + 1), ...(text.match(/\d/g) ?? []).map(Number)]; if (ends.join() !== `1,${String(n)}`) throw new Error(text); return (w) => at(w, p) === 0 || at(w, p) === n - 1; }
    const place = / (\d)$/.exec(text), spot = place !== null ? Number(place[1]) - 1 : one(found(text, labels), text), no = NO.test(text);
    return (w) => (at(w, p) === spot) !== no;
  };
}

export function solvePrinted(i: Item): Solved {
  const lines = must(i.stimulus?.text, 'conditions').split('\n'), clues = lines.filter((l) => /^\d+\. /.test(l)).map((l) => l.replace(/^\d+\. /, '')), intro = lines.slice(0, lines.length - clues.length).join('\n');
  const names = namesOf(lines[0] ?? ''), n = names.length, claims = i.stem.split('\n').map((l) => must(/^ข้อสรุปที่ \d {3}(.+)$/.exec(l), l)[1] ?? '');
  const kinds = [...intro.matchAll(/(\d+) \S+ คือ (.+?)(?= บาง|\n|$)/g)].map((m) => { const words = (m[2] ?? '').split(' ').map((w, k, all) => (k === all.length - 1 ? w.replace(/^และ/, '') : w)); if (words.length !== Number(m[1])) throw new Error(`cannot read: ${m[0]}`); return words; });
  const pick = intro.includes('คนละ 2 ');
  const [read, worlds, show]: [(text: string) => Said, Assign[], Solved['show']] = pick
    ? ((): [(text: string) => Said, Assign[], Solved['show']] => { const things = must(kinds[0], intro), two = subsets(things.length); return [readPick(names, things), two.flatMap((a) => two.flatMap((b) => two.map((c) => [a, b, c]))), (w, p) => (w[p] ?? []).map((t) => things[t] ?? '')]; })()
    : kinds.length > 0
      ? [readTable(names, kinds), kinds.length === 1 ? orders(n).map((a) => [a]) : orders(n).flatMap((a) => orders(n).map((b) => [a, b])), (w, p) => kinds.map((list, a) => list[w[a]?.[p] ?? -1] ?? '')]
      : [readOrder(names, intro), orders(n).map((a) => [a]), (w, p) => [String((w[0]?.[p] ?? -1) + 1)]];
  for (const list of kinds) { const days = list.map((x) => DAYS.indexOf(x)); if (!days.includes(-1) && days.some((d, k) => k > 0 && d < (days[k - 1] ?? 0))) throw new Error(`days out of order: ${list.join(' ')}`); }
  const tests = clues.map(read), fits = worlds.filter((w) => tests.every((t) => t(w)));
  const verdicts = claims.map((c): Answer => { const t = read(c), hits = fits.filter(t).length; return hits === 0 ? 'false' : hits === fits.length ? 'true' : 'uncertain'; });
  // Nothing useless: without any one condition more arrangements would fit.
  const alone = new Set<number>();
  for (const w of worlds) { const broken = tests.findIndex((t) => !t(w)); if (broken >= 0 && tests.every((t, j) => j <= broken || t(w))) alone.add(broken); }
  tests.forEach((_, k) => { if (!alone.has(k)) throw new Error(`condition ${String(k + 1)} adds nothing`); });
  return { names, clues, worlds: fits, claims, verdicts, tests, says: claims.map(read), all: worlds, show };
}
