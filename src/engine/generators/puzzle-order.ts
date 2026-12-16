import type { Draft, Level, Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { askPairs, at, chooseClues, cite, listed, NAMES, numbered, openRange, permutations, planSet, tell, upTo, wordsFor, type Claim, type Clue } from './puzzle-kit.ts';
import { VERDICT_CHOICES } from './verdicts.ts';

/** world[person] = place in the line, from 0 */
type World = readonly number[];
/** A setting with numbered places: seats, a queue, floors, days. */
interface Line {
  kind: 'line';
  intro: (names: string, n: number) => string;
  /** What "left of" or "before" does not mean, said before anyone can misread it. */
  note: string;
  /** What the order of the printed names does not tell. */
  unsaid: string;
  /** Name of one place in the drawing. */
  slot: (k: number) => string;
  place: (k: number) => string;
  before: string; after: string;
  near: (a: string, b: string) => string; far: (a: string, b: string) => string;
  gap: (a: string, b: string, k: number) => string;
  edge: (n: number) => string;
}
/** A setting that compares one measure: height, age, score. Place 0 holds the most. */
interface Rank { kind: 'rank'; intro: (names: string) => string; unsaid: string; more: string; less: string; most: string; least: string; place: (k: number) => string }
type Scene = Line | Rank;

const num = (k: number): string => String(k + 1);
/** People who do something one after another. */
const turns = (intro: (names: string) => string, act: string, note: string): Line => ({
  kind: 'line', intro, note, unsaid: `ใคร${act === 'มาถึง' ? 'มา' : act}ก่อนใคร`, slot: num, place: (k) => `${act}เป็นคนที่ ${num(k)}`, before: `${act}ก่อน`, after: `${act}หลัง`,
  near: (a, b) => `${a}กับ${b}${act}ติดกัน ไม่มีใครคั่น`, far: (a, b) => `${a}กับ${b}ไม่ได้${act}ติดกัน`,
  gap: (a, b, k) => `ระหว่าง${a}กับ${b}มีคนอื่น${act} ${String(k)} คนพอดี`, edge: (n) => `${act}เป็นคนที่ 1 หรือคนที่ ${String(n)}`,
});
/** People side by side, from left to right. */
const row = (intro: (names: string, n: number) => string, act: string, spot: string, thing: string): Line => ({
  kind: 'line', intro, note: 'คำว่า “ทางซ้าย” กับ “ทางขวา” บอกแค่ทิศ ไม่ได้แปลว่าต้องติดกัน', unsaid: 'ใครอยู่ตรงไหน', slot: num, place: (k) => `${act}${spot} ${num(k)}`, before: `${act}ทางซ้ายของ`, after: `${act}ทางขวาของ`,
  near: (a, b) => `${a}${act}ติดกับ${b}`, far: (a, b) => `${a}ไม่ได้${act}ติดกับ${b}`, gap: (a, b, k) => `ระหว่าง${a}กับ${b}มี${thing}คั่นอยู่ ${String(k)} ${thing === 'คน' ? 'คน' : 'คัน'}พอดี`, edge: (n) => `${act}${spot} 1 หรือ${spot} ${String(n)}`,
});
/** One person per day or month. */
const calendar = (act: string, unit: string, names: readonly string[]): Line => ({
  kind: 'line', intro: (people, n) => `${people} ${act}คนละ 1 ${unit} ไม่ซ้ำกัน ตั้งแต่${unit}${at(names, 0)}ถึง${unit}${at(names, n - 1)}`, note: `คำว่า “ก่อน” กับ “หลัง” ไม่ได้แปลว่าต้องเป็น${unit}ติดกัน`, unsaid: `ใคร${act}${unit}ไหน`,
  slot: (k) => at(names, k), place: (k) => `${act}${unit}${at(names, k)}`, before: `${act}ก่อน`, after: `${act}หลัง`,
  near: (a, b) => `${a}กับ${b}${act}${unit}ติดกัน`, far: (a, b) => `${a}กับ${b}ไม่ได้${act}${unit}ติดกัน`, gap: (a, b, k) => `ระหว่าง${unit}ที่${a}กับ${b}${act} มี${unit}อื่นคั่นอยู่ ${String(k)} ${unit}พอดี`,
  edge: (n) => `${act}${unit}${at(names, 0)}หรือ${unit}${at(names, n - 1)}`,
});
const rank = (intro: string, more: string, less: string, most: string, least: string, place: string): Rank => ({ kind: 'rank', unsaid: `ใคร${more}ใคร`, intro: (names) => `${names} ${intro}`, more, less, most, least, place: (k) => `${place}เป็นอันดับที่ ${num(k)}` });

const BEFORE = 'คำว่า “ก่อน” กับ “หลัง” ไม่ได้แปลว่าต้องติดกัน';
export const SCENES: readonly Scene[] = [
  row((x, n) => `${x} นั่งเรียงแถวเดียวบนเก้าอี้ ${String(n)} ตัว ตัวที่ 1 อยู่ซ้ายสุด`, 'นั่ง', 'เก้าอี้ตัวที่', 'คน'),
  row((x, n) => `${x} ยืนเรียงแถวถ่ายรูป ${String(n)} คน ตำแหน่งที่ 1 อยู่ซ้ายสุดของภาพ`, 'ยืน', 'ตำแหน่งที่', 'คน'),
  row((x, n) => `${x} จอดรถคนละคันเรียงกัน ${String(n)} ช่อง ช่องที่ 1 อยู่ซ้ายสุด`, 'จอดรถ', 'ช่องที่', 'รถ'),
  turns((x) => `${x} มาถึงที่ทำงานทีละคน ไม่มีใครมาพร้อมกัน`, 'มาถึง', BEFORE),
  turns((x) => `${x} ขึ้นพูดบนเวทีทีละคน`, 'ขึ้นพูด', BEFORE),
  turns((x) => `${x} เข้าห้องสัมภาษณ์ทีละคน`, 'เข้าสัมภาษณ์', BEFORE),
  turns((x) => `${x} วิ่งเข้าเส้นชัยทีละคน ไม่มีใครเข้าพร้อมกัน`, 'เข้าเส้นชัย', BEFORE),
  turns((x) => `${x} เข้าตรวจสุขภาพทีละคน`, 'เข้าตรวจ', BEFORE),
  turns((x) => `${x} ต่อคิวซื้อตั๋วทีละคน`, 'ซื้อตั๋ว', BEFORE),
  turns((x) => `${x} ส่งรายงานทีละคน ไม่มีใครส่งพร้อมกัน`, 'ส่งรายงาน', BEFORE),
  { kind: 'line', intro: (x, n) => `${x} อยู่ตึก ${String(n)} ชั้น ชั้นละ 1 คน ชั้น 1 อยู่ล่างสุด`, note: 'คำว่า “ต่ำกว่า” กับ “สูงกว่า” ไม่ได้แปลว่าต้องเป็นชั้นติดกัน', unsaid: 'ใครอยู่ชั้นไหน', slot: (k) => `ชั้น ${num(k)}`, place: (k) => `อยู่ชั้น ${num(k)}`, before: 'อยู่ชั้นต่ำกว่า', after: 'อยู่ชั้นสูงกว่า',
    near: (a, b) => `${a}กับ${b}อยู่ชั้นติดกัน`, far: (a, b) => `${a}กับ${b}ไม่ได้อยู่ชั้นติดกัน`, gap: (a, b, k) => `ระหว่างชั้นของ${a}กับ${b}มีชั้นคั่นอยู่ ${String(k)} ชั้นพอดี`, edge: (n) => `อยู่ชั้น 1 หรือชั้น ${String(n)}` },
  { kind: 'line', intro: (x, n) => `${x} อยู่บ้าน ${String(n)} หลังที่เรียงกันในซอย หลังละ 1 คน หลังที่ 1 อยู่ปากซอย`, note: 'คำว่า “ใกล้ปากซอยกว่า” ไม่ได้แปลว่าบ้านต้องติดกัน', unsaid: 'ใครอยู่บ้านหลังไหน', slot: num, place: (k) => `อยู่บ้านหลังที่ ${num(k)}`, before: 'อยู่ใกล้ปากซอยกว่า', after: 'อยู่ไกลปากซอยกว่า',
    near: (a, b) => `บ้านของ${a}ติดกับบ้านของ${b}`, far: (a, b) => `บ้านของ${a}ไม่ติดกับบ้านของ${b}`, gap: (a, b, k) => `ระหว่างบ้านของ${a}กับ${b}มีบ้านคั่นอยู่ ${String(k)} หลังพอดี`, edge: (n) => `อยู่บ้านหลังที่ 1 หรือหลังที่ ${String(n)}` },
  calendar('เข้าเวร', 'วัน', ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์']),
  calendar('ลาพักร้อน', 'เดือน', ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน']),
  rank('ไม่มีใครสูงเท่ากัน อันดับที่ 1 คือคนที่สูงที่สุด', 'สูงกว่า', 'เตี้ยกว่า', 'สูงที่สุด', 'เตี้ยที่สุด', 'สูง'),
  rank('ไม่มีใครอายุเท่ากัน อันดับที่ 1 คือคนที่อายุมากที่สุด', 'อายุมากกว่า', 'อายุน้อยกว่า', 'อายุมากที่สุด', 'อายุน้อยที่สุด', 'อายุมาก'),
  rank('สอบได้คะแนนไม่เท่ากันเลย อันดับที่ 1 คือคนที่ได้คะแนนมากที่สุด', 'ได้คะแนนมากกว่า', 'ได้คะแนนน้อยกว่า', 'ได้คะแนนมากที่สุด', 'ได้คะแนนน้อยที่สุด', 'ได้คะแนนมาก'),
  rank('มีเงินเก็บไม่เท่ากันเลย อันดับที่ 1 คือคนที่มีเงินเก็บมากที่สุด', 'มีเงินเก็บมากกว่า', 'มีเงินเก็บน้อยกว่า', 'มีเงินเก็บมากที่สุด', 'มีเงินเก็บน้อยที่สุด', 'มีเงินเก็บมาก'),
  rank('ขายของได้ไม่เท่ากันเลย อันดับที่ 1 คือคนที่ขายได้มากที่สุด', 'ขายได้มากกว่า', 'ขายได้น้อยกว่า', 'ขายได้มากที่สุด', 'ขายได้น้อยที่สุด', 'ขายได้มาก'),
  rank('อยู่ห่างจากที่ทำงานไม่เท่ากันเลย อันดับที่ 1 คือคนที่อยู่ไกลที่สุด', 'อยู่ไกลที่ทำงานกว่า', 'อยู่ใกล้ที่ทำงานกว่า', 'อยู่ไกลที่ทำงานที่สุด', 'อยู่ใกล้ที่ทำงานที่สุด', 'อยู่ไกลที่ทำงาน'),
];

type Shape =
  | { k: 'place' | 'not-place'; p: number; at: number }
  | { k: 'before'; a: number; b: number }
  | { k: 'near' | 'far'; a: number; b: number }
  | { k: 'gap'; a: number; b: number; n: number }
  | { k: 'edge' | 'most' | 'least' | 'not-most' | 'not-least'; p: number }
  | { k: 'middle'; a: number; p: number; b: number };
type Kind = Shape['k'];
type Fact = Clue<World> & { shape: Shape };

/** The people a condition speaks about. */
const inside = (s: Shape): number[] => ('a' in s ? ('p' in s ? [s.a, s.p, s.b] : [s.a, s.b]) : [s.p]);
function testOf(s: Shape, n: number): (w: World) => boolean {
  const pos = (w: World, p: number): number => w[p] ?? -1;
  switch (s.k) {
    case 'place': return (w) => pos(w, s.p) === s.at;
    case 'not-place': return (w) => pos(w, s.p) !== s.at;
    case 'before': return (w) => pos(w, s.a) < pos(w, s.b);
    case 'near': case 'far': return (w) => (Math.abs(pos(w, s.a) - pos(w, s.b)) === 1) === (s.k === 'near');
    case 'gap': return (w) => Math.abs(pos(w, s.a) - pos(w, s.b)) === s.n + 1;
    case 'edge': return (w) => pos(w, s.p) === 0 || pos(w, s.p) === n - 1;
    case 'most': case 'not-most': return (w) => (pos(w, s.p) === 0) === (s.k === 'most');
    case 'least': case 'not-least': return (w) => (pos(w, s.p) === n - 1) === (s.k === 'least');
    case 'middle': return (w) => pos(w, s.a) < pos(w, s.p) && pos(w, s.p) < pos(w, s.b);
  }
}
/** `turned` says the same the other way round: "A before B" as "B after A". */
function textOf(scene: Scene, people: readonly string[], s: Shape, turned: boolean): string {
  const who = (p: number): string => at(people, p), n = people.length;
  if (scene.kind === 'rank') {
    switch (s.k) {
      case 'place': return who(s.p) + scene.place(s.at);
      case 'not-place': return `${who(s.p)}ไม่ใช่คนที่${scene.place(s.at)}`;
      case 'before': return turned ? who(s.b) + scene.less + who(s.a) : who(s.a) + scene.more + who(s.b);
      case 'middle': return turned ? `${who(s.p)}${scene.less}${who(s.a)} แต่${scene.more}${who(s.b)}` : `${who(s.p)}${scene.more}${who(s.b)} แต่${scene.less}${who(s.a)}`;
      case 'most': case 'not-most': return `${who(s.p)}${s.k === 'most' ? '' : 'ไม่ใช่คนที่'}${scene.most}`;
      case 'least': case 'not-least': return `${who(s.p)}${s.k === 'least' ? '' : 'ไม่ใช่คนที่'}${scene.least}`;
      default: throw new Error(`no words for ${s.k}`);
    }
  }
  switch (s.k) {
    case 'place': return who(s.p) + scene.place(s.at);
    case 'not-place': return `${who(s.p)}ไม่ได้${scene.place(s.at)}`;
    case 'before': return turned ? who(s.b) + scene.after + who(s.a) : who(s.a) + scene.before + who(s.b);
    case 'near': return turned ? scene.near(who(s.b), who(s.a)) : scene.near(who(s.a), who(s.b));
    case 'far': return turned ? scene.far(who(s.b), who(s.a)) : scene.far(who(s.a), who(s.b));
    case 'gap': return turned ? scene.gap(who(s.b), who(s.a), s.n) : scene.gap(who(s.a), who(s.b), s.n);
    case 'edge': return who(s.p) + scene.edge(n);
    default: throw new Error(`no words for ${s.k}`);
  }
}

function trueFact(rng: Rng, scene: Scene, people: readonly string[], truth: World, kind: Kind): Fact | null {
  const n = people.length, [p = 0, q = 0, r = 0] = rng.shuffle(upTo(n)), pos = (x: number): number => truth[x] ?? 0, space = Math.abs(pos(p) - pos(q)) - 1;
  const [a, b] = pos(p) < pos(q) ? [p, q] : [q, p];
  const shape = ((): Shape | null => {
    switch (kind) {
      case 'place': return { k: kind, p, at: pos(p) };
      case 'not-place': return { k: kind, p, at: at(rng.shuffle(upTo(n).filter((x) => x !== pos(p))), 0) };
      case 'before': return { k: kind, a, b };
      case 'near': return space === 0 ? { k: kind, a, b } : null;
      case 'far': return null;
      case 'gap': return space > 0 ? { k: kind, a, b, n: space } : null;
      case 'edge': return pos(p) === 0 || pos(p) === n - 1 ? { k: kind, p } : null;
      case 'most': return pos(p) === 0 ? { k: kind, p } : null;
      case 'least': return pos(p) === n - 1 ? { k: kind, p } : null;
      case 'not-most': return pos(p) === 0 ? null : { k: kind, p };
      case 'not-least': return pos(p) === n - 1 ? null : { k: kind, p };
      case 'middle': { const [x = 0, y = 0, z = 0] = [p, q, r].sort((u, v) => pos(u) - pos(v)); return { k: kind, a: x, p: y, b: z }; }
    }
  })();
  if (shape === null) return null;
  const halves = shape.k === 'middle' ? [testOf({ k: 'before', a: shape.a, b: shape.p }, n), testOf({ k: 'before', a: shape.p, b: shape.b }, n)] : undefined;
  return { shape, key: JSON.stringify(shape), text: textOf(scene, people, shape, rng.chance(0.5)), test: testOf(shape, n), halves, plain: ['place', 'most', 'least', 'middle'].includes(shape.k) };
}

/** A drawing of the line so far. In a ranking only the order counts, so people still to come have no place yet. */
function sketch(scene: Scene, people: readonly string[], w: World, known: ReadonlySet<number>): string {
  const line = upTo(people.length).map((k) => w.indexOf(k));
  if (scene.kind === 'rank') return line.filter((p) => known.has(p)).map((p) => at(people, p)).join(' > ');
  return line.map((p, k) => `${scene.slot(k)}: ${known.has(p) ? at(people, p) : '_'}`).join(' | ');
}

/**
 * Takes the conditions one at a time, in the order that needs the fewest drawings, and shows every drawing that still fits.
 * Null when every order has some step with more than `limit` drawings: too much for paper.
 */
function solve(scene: Scene, people: readonly string[], facts: readonly Fact[], all: readonly World[], limit: number): string[] | null {
  interface Stage { worlds: readonly World[]; known: ReadonlySet<number>; drawings: readonly string[]; cost: number; path: readonly number[] }
  // What stands on the paper depends on which conditions were used, not on their order, so each group is drawn once.
  const full = (1 << facts.length) - 1, best = new Map<number, Stage>([[0, { worlds: all, known: new Set(), drawings: [], cost: 0, path: [] }]]);
  for (let used = 0; used < full; used++) {
    const from = best.get(used);
    if (from === undefined) continue;
    for (const [i, f] of facts.entries()) {
      if ((used & (1 << i)) !== 0) continue;
      const known = new Set([...from.known, ...inside(f.shape)]);
      // "Not the tallest" draws nothing until that person stands among others.
      if (scene.kind === 'rank' && used === 0 && known.size === 1) continue;
      const seen = best.get(used | (1 << i)), worlds = seen?.worlds ?? from.worlds.filter(f.test), drawings = seen?.drawings ?? [...new Set(worlds.map((w) => sketch(scene, people, w, known)))];
      const idle = known.size === from.known.size && drawings.length === from.drawings.length, cost = from.cost + drawings.length;
      if (idle || drawings.length > limit || (seen !== undefined && seen.cost <= cost)) continue;
      best.set(used | (1 << i), { worlds, known, drawings, cost, path: [...from.path, i] });
    }
  }
  const end = best.get(full), steps: string[] = [];
  if (end === undefined) return null;
  const { worlds, known } = end;
  let used = 0;
  for (const i of end.path) {
    const was = best.get(used), now = best.get(used |= 1 << i);
    if (was === undefined || now === undefined) return null;
    const before = was.drawings.length, count = now.drawings.length, fresh = [...now.known].filter((p) => !was.known.has(p)).map((p) => at(people, p));
    const what = fresh.length > 0 ? `วาง${fresh.join('กับ')}${before === 0 ? '' : 'เพิ่ม'} ${count === 1 ? 'ได้แบบเดียว' : `ได้ ${String(count)} แบบ`}` : `ตัดแบบที่ไม่ตรงทิ้ง เหลือ${count === 1 ? 'แบบเดียว' : ` ${String(count)} แบบ`}`;
    steps.push(`${cite(facts, i)}: ${what}\n${now.drawings.join('\n')}`);
  }
  const missing = people.filter((_, p) => !known.has(p));
  if (missing.length > (scene.kind === 'rank' ? 0 : 1)) return null;
  // One drawing with everybody in it was just shown.
  if (missing.length === 0 && worlds.length === 1) return steps;
  const list = worlds.map((w, i) => `${worlds.length === 1 ? '' : `แบบที่ ${String(i + 1)}   `}${sketch(scene, people, w, new Set(people.keys()))}`).join('\n');
  steps.push(`${missing.length === 1 ? `เหลือ${missing.join('')}คนเดียว ใส่ในช่องที่ว่าง ` : ''}ใช้เงื่อนไขครบแล้ว ${worlds.length === 1 ? 'มีแบบเดียว' : `มี ${String(worlds.length)} แบบที่ตรงทุกข้อ`}\n${list}`);
  return steps;
}

function claimsOf(scene: Scene, people: readonly string[], facts: readonly Fact[]): Claim<World>[] {
  const out: Claim<World>[] = [], n = people.length, pos = (w: World, p: number): number => w[p] ?? 0;
  const aboutOf = (s: Shape): string => {
    switch (s.k) {
      case 'before': return `order${[s.a, s.b].sort().join()}`;
      case 'near': case 'far': case 'gap': return `space${[s.a, s.b].sort().join()}`;
      case 'place': case 'not-place': return `place${String(s.p)}:${String(s.at)}`;
      case 'middle': return `middle${[s.a, s.p, s.b].sort().join()}`;
      default: return `end${String(s.p)}`;
    }
  };
  const fixed = new Set(facts.flatMap(({ shape: s }) => (s.k === 'place' ? [s.p] : []))), printed = new Set(facts.flatMap(({ shape: s }) => (s.k === 'middle' ? [aboutOf(s), aboutOf({ k: 'before', a: s.a, b: s.p }), aboutOf({ k: 'before', a: s.p, b: s.b })] : [aboutOf(s)])));
  const add = (kind: string, s: Shape, turned: boolean, say: (w: World) => string): void => {
    const alone = inside(s);
    if (!printed.has(aboutOf(s)) && !(alone.length === 1 && fixed.has(at(alone, 0)))) out.push({ kind, about: aboutOf(s), text: textOf(scene, people, s, turned), test: testOf(s, n), say });
  };
  const order = (a: number, b: number, turned: boolean) => (w: World): string => { const [x, y] = pos(w, a) < pos(w, b) ? [a, b] : [b, a]; return textOf(scene, people, { k: 'before', a: x, b: y }, turned); };
  const space = (a: number, b: number) => (w: World): string => { const d = Math.abs(pos(w, a) - pos(w, b)) - 1; return textOf(scene, people, d === 0 ? { k: 'near', a, b } : { k: 'gap', a, b, n: d }, false); };
  for (const p of upTo(n)) {
    const place = (w: World): string => textOf(scene, people, { k: 'place', p, at: pos(w, p) }, false);
    for (const k of upTo(n)) { add('place', { k: 'place', p, at: k }, false, place); add('not-place', { k: 'not-place', p, at: k }, false, place); }
    if (scene.kind === 'rank') { for (const k of ['most', 'least', 'not-most', 'not-least'] as const) add(k.startsWith('not') ? 'not-end' : 'end', { k, p }, false, place); } else add('edge', { k: 'edge', p }, false, place);
    for (const q of upTo(n)) if (q !== p) {
      add('before', { k: 'before', a: p, b: q }, false, order(p, q, false));
      add('after', { k: 'before', a: p, b: q }, true, order(p, q, true));
      if (scene.kind === 'rank') {
        for (const r of upTo(n)) if (r !== p && r !== q) add('middle', { k: 'middle', a: p, p: q, b: r }, p < r, (w) => `เรียงเป็น ${[p, q, r].sort((x, y) => pos(w, x) - pos(w, y)).map((x) => at(people, x)).join(' > ')}`);
      } else if (p < q) {
        add('near', { k: 'near', a: p, b: q }, false, space(p, q));
        add('far', { k: 'far', a: p, b: q }, false, space(p, q));
        for (const k of upTo(n - 2)) if (k > 0) add('gap', { k: 'gap', a: p, b: q, n: k }, false, space(p, q));
      }
    }
  }
  return out;
}

interface Rules { people: readonly number[]; questions: number; sizes: readonly number[]; open: readonly [number, number]; solvedShare: number; easy: number; drawings: number }
const RULES: Partial<Record<Level, Rules>> = {
  2: { people: [4], questions: 2, sizes: [3], open: [2, 3], solvedShare: 0.3, easy: 0, drawings: 4 },
  3: { people: [5], questions: 3, sizes: [3, 4], open: [2, 3], solvedShare: 0.25, easy: 0, drawings: 4 },
  4: { people: [5, 6], questions: 3, sizes: [4, 5], open: [2, 4], solvedShare: 0.2, easy: 0, drawings: 5 },
};
const FACTS: Record<Scene['kind'], readonly Kind[]> = {
  line: ['place', 'not-place', 'before', 'before', 'near', 'near', 'gap', 'gap', 'edge'],
  rank: ['before', 'before', 'before', 'middle', 'most', 'least', 'not-most', 'not-least'],
};
/** "Not the tallest" is never asked: true, it only reads one condition back, so it would always be false or uncertain. */
const CLAIMS: Record<Scene['kind'], readonly string[]> = { line: ['place', 'not-place', 'before', 'after', 'near', 'far', 'gap', 'edge'], rank: ['place', 'not-place', 'before', 'after', 'end', 'middle'] };
const ALL = new Map([4, 5, 6].map((n) => [n, permutations(n)]));
/** "At one of the two ends" and "not first" only add up to "last". */
const addUp = (x: Shape, y: Shape): boolean => 'p' in x && 'p' in y && x.p === y.p && [x.k, y.k].includes('edge') && [x.k, y.k].includes('not-place');
const TRIES = 2400;
function draw(rng: Rng, r: Rules): Draft[] | null {
  const scene = rng.pick(SCENES), plan = planSet(rng, r.questions, r.solvedShare, r.open[1]), n = rng.pick(r.people), all = ALL.get(n) ?? [];
  const people = rng.shuffle(NAMES).slice(0, n);
  for (let t = 0; t < TRIES; t++) {
    const truth = rng.pick(all), size = rng.pick(r.sizes);
    const made = chooseClues<World, Fact>(rng, all, size, openRange(plan, r.open), () => trueFact(rng, scene, people, truth, rng.pick(FACTS[scene.kind])), (chosen, f) => (f.shape.k !== 'place' || !chosen.some((x) => x.shape.k === 'place')) && !chosen.some((x) => addUp(x.shape, f.shape)));
    if (made === null) continue;
    const { clues, worlds } = made, solved = solve(scene, people, clues, all, r.drawings);
    if (solved === null) continue;
    const pairs = askPairs(rng, { plan, all, clues, worlds, claims: claimsOf(scene, people, clues), easy: r.easy, again: 0, words: wordsFor(rng, plan, CLAIMS[scene.kind]) });
    if (pairs === null) continue;
    const stimulus = [scene.intro(listed(people), n), ...(scene.kind === 'line' ? [scene.note] : []), `ลำดับชื่อที่พิมพ์ไว้ไม่ได้บอกว่า${scene.unsaid}`, ...numbered(clues)].join('\n');
    const board = scene.kind === 'rank' ? 'ลำดับที่เรียงได้' : 'แถวที่วาดได้';
    if (scene.kind === 'rank') solved[0] = `${solved[0] ?? ''}\n(เครื่องหมาย > แปลว่า ${scene.more})`;
    return pairs.map((claims) => {
      const negative = claims.findIndex((x) => ['not-place', 'far', 'not-end'].includes(x.kind));
      const trap = scene.kind === 'line' && claims.some((x) => x.kind === 'before' || x.kind === 'after') ? `คิดว่า “${claims.some((x) => x.kind === 'before') ? scene.before : scene.after}” ต้องอยู่ติดกัน ทั้งที่มีคนคั่นได้`
        : negative >= 0 ? `ข้อสรุปที่ ${String(negative + 1)} มีคำว่า “ไม่” ถ้าอ่านข้ามคำนี้จะตัดสินกลับด้าน` : scene.kind === 'line' ? 'วางคู่ที่ติดกันไว้ที่เดียว แล้วลืมลองเลื่อนไปช่องอื่นหรือสลับข้างกัน' : 'รู้ว่าใครอยู่หลังใคร แล้วรีบสรุปอันดับ ทั้งที่ยังมีคนอื่นแทรกกลางได้';
      return tell({ pattern: 'puzzle.order', claims, worlds, solved, board, stimulus, trap });
    });
  }
  return null;
}

/** Map unit 765: people in a line or ranked by one measure. */
export const puzzleOrderTemplates: Template[] = [
  { id: 'puzzle-order', skill: 'puzzle', levels: [2, 3, 4], patterns: ['puzzle.order'], fixedOrder: VERDICT_CHOICES, draw: (rng, level) => { const r = RULES[level]; return r === undefined ? null : draw(rng, r); } },
];
