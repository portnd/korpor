import type { Draft, Figure, Level, Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { around, filling, oneHalfName, SHAPE_TH, tellFigure, tellFigures, way, wayOf } from './figure-words.ts';
import { say } from './series-more.ts';

type Attribute = 'shape' | 'count' | 'fill' | 'turn';
const NAME: Record<Attribute, string> = { shape: 'รูปทรง', count: 'จำนวน', fill: 'การระบาย', turn: 'การหมุน' };
const ORDER: readonly Attribute[] = ['shape', 'count', 'fill', 'turn'];
/** One quality of a picture in words. */
const word = (a: Attribute, g: Figure): string => (a === 'shape' ? SHAPE_TH[g.shape] : a === 'count' ? `${say(g.count)} รูป` : a === 'fill' ? filling(g) : way(g));
/** What it needs and what it has: "ต้องมี 5 รูป ข้อนี้มี 4 รูป", "ต้องชี้ขวา ข้อนี้ชี้ซ้าย". */
function needs(a: Attribute, key: Figure, wrong: Figure): string {
  if (a === 'count') return `ต้องมี ${word(a, key)} ข้อนี้มี ${word(a, wrong)}`;
  if (a !== 'turn') return `${NAME[a]}ต้องเป็น${word(a, key)} ข้อนี้เป็น${word(a, wrong)}`;
  return key.shape === 'arrow' ? `ต้องชี้${wayOf(key)} ข้อนี้ชี้${wayOf(wrong)}` : `${key.shape === 'ell' ? 'มุมหัก' : 'ด้านทึบ'}ต้องอยู่${wayOf(key)} ข้อนี้อยู่${wayOf(wrong)}`;
}
const brief = (a: Attribute, g: Figure): string => (a === 'count' ? say(g.count) : a === 'turn' ? wayOf(g) : word(a, g));

// ---------- the second route: what else could come next ----------

const FILLS: readonly Figure['fill'][] = ['empty', 'half', 'solid'];
const SHAPES: readonly Figure['shape'][] = ['triangle', 'square', 'pentagon', 'circle', 'arrow', 'ell'];
/** One quality as a number. With `sides`, a half-filled circle dark on the left and one dark on the right are two fillings, not one circle turned. */
export function codeOf(a: Attribute, g: Figure, sides: boolean): number {
  if (a === 'count') return g.count;
  if (a === 'shape') return SHAPES.indexOf(g.shape);
  if (a === 'turn') return sides ? 0 : around(g.turn) / 45;
  return FILLS.indexOf(g.fill) + (sides && g.fill === 'half' ? 10 + around(g.turn) : 0);
}
/** Every value that a simple rule fitting the whole row gives next. Counts and turns may grow; shapes and fillings can only repeat. */
export function nexts(row: readonly number[], a: Attribute): Set<number> {
  const out = new Set<number>(), n = row.length, at = (i: number): number => row[i] ?? 0, wrap = (v: number): number => (a === 'turn' ? ((v % 8) + 8) % 8 : v), same = (x: number, y: number): boolean => wrap(x - y) === 0;
  for (let p = 1; p < n; p++) if (row.every((v, i) => i < p || v === at(i - p))) out.add(at(n - p));
  if (a === 'shape' || a === 'fill') return out;
  const steps = row.slice(1).map((v, i) => v - at(i)), step = (i: number): number => steps[i] ?? 0, m = steps.length;
  if (steps.every((s) => same(s, step(0)))) out.add(wrap(at(n - 1) + step(0)));
  if (m >= 3 && steps.every((s, i) => i < 2 || same(s, step(i - 2)))) out.add(wrap(at(n - 1) + step(m - 2)));
  if (m >= 3 && steps.every((s, i) => i < 2 || same(s - step(i - 1), step(1) - step(0)))) out.add(wrap(at(n - 1) + step(m - 1) + step(1) - step(0)));
  // Two rows laid into each other, each going by its own equal steps.
  const [own, other] = [row.filter((_, i) => i % 2 === n % 2), row.filter((_, i) => i % 2 !== n % 2)], even = (r: readonly number[]): boolean => r.every((v, i) => i < 2 || same(v - (r[i - 1] ?? 0), (r[1] ?? 0) - (r[0] ?? 0)));
  if (own.length >= 2 && other.length >= 2 && n >= 5 && even(own) && even(other)) out.add(wrap((own.at(-1) ?? 0) * 2 - (own.at(-2) ?? 0)));
  return out;
}
/** No offered picture but the key may follow from another rule, quality by quality. */
const onlyKey = (ways: (a: Attribute) => Set<number>, key: Figure, wrong: readonly Figure[], sides: boolean): boolean =>
  ORDER.every((a) => { const next = ways(a), own = codeOf(a, key, sides); return next.has(own) && wrong.every((w) => codeOf(a, w, sides) === own || !next.has(codeOf(a, w, sides))); });

/**
 * What two qualities give when they are read together: every combination shown once, or each value of one tied to a value of the other.
 * Returns the pairs of values such a reading leads to.
 */
export function together(a: readonly number[], b: readonly number[]): [number, number][] {
  const n = a.length, [xs, ys] = [[...new Set(a)], [...new Set(b)]], shown = new Set(a.map((v, i) => `${String(v)} ${String(b[i])}`));
  if (xs.length < 2 || ys.length < 2) return [];
  const open = shown.size < n ? [] : xs.flatMap((x) => ys.flatMap((y): [number, number][] => (shown.has(`${String(x)} ${String(y)}`) ? [] : [[x, y]])));
  const tied = (from: readonly number[], to: readonly number[], size: number): [number, number][] => (size < n && from.every((v, i) => to[from.indexOf(v)] === to[i]) ? from.map((v, i) => [v, to[i] ?? 0]) : []);
  return [...(open.length <= 2 ? open : []), ...tied(a, b, xs.length), ...tied(b, a, ys.length).map(([y, x]): [number, number] => [x, y])];
}
/** No wrong picture may follow from two qualities read together while the rest goes by its own rule. */
function noPairing(shown: readonly Figure[], key: Figure, wrong: readonly Figure[], active: readonly Attribute[], ways: (a: Attribute) => Set<number>): boolean {
  const code = (a: Attribute, g: Figure): number => codeOf(a, g, false);
  return active.every((a, i) => active.slice(i + 1).every((b) => {
    const found = together(shown.map((g) => code(a, g)), shown.map((g) => code(b, g)));
    return wrong.every((w) => (code(a, w) === code(a, key) && code(b, w) === code(b, key)) || !found.some(([x, y]) => x === code(a, w) && y === code(b, w)) || active.some((c) => c !== a && c !== b && !ways(c).has(code(c, w))));
  }));
}

// ---------- rules of a row ----------

/** `load` is how much work the rule is to find; `hard` marks a kind that only levels 3 and 4 have. */
interface Rule { load: 1 | 2 | 3; hard?: boolean; attribute: Attribute; text: string; at: (i: number) => Partial<Figure>; /** Other values this quality can take. */ pool: readonly Partial<Figure>[] }
const cycle = <T>(list: readonly T[], i: number): T => list[((i % list.length) + list.length) % list.length] as T;
const ROUND = ['', '', 'สลับกันสองแบบ', 'วนซ้ำทีละ 3 รูป', 'วนซ้ำทีละ 4 รูป'] as const;

/** A block that repeats, seen at least once and a half. */
function repeating(rng: Rng, attribute: Attribute, pool: readonly Partial<Figure>[], n: number, hard: boolean): Rule {
  const v = rng.shuffle(pool), [a = {}, b = {}, c = {}, d = {}] = v;
  const blocks = n === 4 ? [[a, b]] : n === 5 ? (hard ? [[a, b, b], [a, a, b]] : [[a, b], [a, b, c], [a, b, c]]) : hard ? [[a, b, b], [a, a, b], [a, b, a, c], [a, a, b, b]] : v.length < 4 ? [[a, b], [a, b, c]] : [[a, b], [a, b, c, d], [a, b, c], [a, b, c]];
  const block = rng.pick(blocks);
  return { attribute, pool, text: ROUND[block.length] ?? '', load: block.length === 4 ? 3 : block.length === 3 ? 2 : 1, hard: hard && n > 4, at: (i) => cycle(block, i) };
}
function counting(rng: Rng, n: number, hard: boolean): Rule | null {
  const pool = [1, 2, 3, 4, 5, 6].map((count) => ({ count })), up = rng.chance(0.5) ? 1 : -1, from = (k: number): number => (up === 1 ? k : 7 - k), rule = (text: string, load: Rule['load'], of: (i: number) => number): Rule => ({ attribute: 'count', pool, text, load, hard: load > 1, at: (i) => ({ count: of(i) }) });
  if (n === 4) { const start = from(rng.int(1, 2)); return rule(`${up === 1 ? 'เพิ่ม' : 'ลด'}ทีละ 1 รูป`, 1, (i) => start + up * i); }
  if (!hard) return repeating(rng, 'count', pool, n, false);
  if (rng.chance(0.4)) return repeating(rng, 'count', pool, n, true);
  if (rng.chance(0.35)) { const start = from(rng.int(1, 3)); return rule(`ซ้ำกัน 2 รูป แล้ว${up === 1 ? 'เพิ่ม' : 'ลด'} 1 รูป`, 2, (i) => start + up * Math.floor(i / 2)); }
  const [big, small] = rng.pick([[2, 1], [2, 1], [3, 2], [3, 1]] as const), start = from(rng.int(1, 2));
  return rule(up === 1 ? `เพิ่ม ${say(big)} แล้วลด ${say(small)} สลับกัน` : `ลด ${say(big)} แล้วเพิ่ม ${say(small)} สลับกัน`, 3, (i) => start + up * (Math.ceil(i / 2) * big - Math.floor(i / 2) * small));
}
const turned = (by: number): string => `${by > 0 ? 'ตามเข็มนาฬิกา' : 'ทวนเข็มนาฬิกา'} ${say(Math.abs(by))} องศา`;
function turning(rng: Rng, hard: boolean, slant: boolean): Rule {
  const start = slant ? rng.int(0, 7) * 45 : rng.int(0, 3) * 90, pool = Array.from({ length: slant ? 8 : 4 }, (_, i) => ({ turn: i * (slant ? 45 : 90) }));
  if (hard) { const [a, b] = rng.pick<readonly [number, number]>(slant ? [[90, 45], [45, 90], [90, -45], [-90, 45], [-45, -90], [-90, -45], [135, -45], [-135, 45]] : [[90, 180], [-90, 180], [180, 90], [180, -90]]); return { attribute: 'turn', load: 3, hard: true, pool, text: `หมุน${turned(a)} แล้ว${turned(b)} สลับกัน`, at: (i) => ({ turn: around(start + Math.ceil(i / 2) * a + Math.floor(i / 2) * b) }) }; }
  const step = rng.pick(slant ? [45, -45, 135, -135] : [90, -90]);
  return { attribute: 'turn', load: 1, pool, text: `หมุน${turned(step)} ทุกครั้ง`, at: (i) => ({ turn: around(start + step * i) }) };
}

// ---------- wrong pictures ----------

/** What went wrong with one quality, with what the picture has and what it needs. */
function fault(a: Attribute, key: Figure, wrong: Figure, seen: readonly Figure[], after: Figure | null): string {
  const last = seen.at(-1) ?? key, is = (g: Figure | null | undefined): boolean => g !== null && g !== undefined && word(a, g) === word(a, wrong), need = needs(a, key, wrong);
  const by = around(wrong.turn - last.turn), short = by > 180 ? by - 360 : by, must = around(key.turn - last.turn), due = must > 180 ? must - 360 : must;
  if (is(last)) return `${need} คือยังเหมือนรูปสุดท้าย ไม่ได้เปลี่ยน`;
  if (a === 'turn') return `${need} ${short === -due ? `คือหมุนกลับทาง เป็น${turned(short)}` : `คือหมุน${short === 180 ? 'กลับหัว 180 องศา' : turned(short)} ไม่ใช่${due === 0 ? 'อยู่ที่เดิม' : turned(due)}`}`;
  if (is(after)) return `${need} คือข้ามไป 1 รูป`;
  if (a === 'count') return `${need} ${wrong.count > key.count ? 'เกิน' : 'ขาด'}ไป ${say(Math.abs(wrong.count - key.count))} รูป`;
  return `${need} ${seen.some(is) ? 'ซึ่งยังไม่ถึงคิว' : 'ซึ่งไม่มีในชุดนี้เลย'}`;
}
const differ = (a: Attribute, g: Figure, h: Figure): boolean => word(a, g) !== word(a, h);
function reasonFor(key: Figure, wrong: Figure, active: readonly Attribute[], tellFault: (a: Attribute) => string): string {
  const bad = ORDER.filter((a) => differ(a, key, wrong) && (active.includes(a) || a === 'shape')), good = active.filter((a) => !bad.includes(a));
  return `${good.length > 0 ? `${good.map((a) => NAME[a]).join('กับ')}ถูกแล้ว แต่` : ''}${bad.map(tellFault).join(' แล้ว')}`;
}
/** Two qualities: right and wrong in every pairing, so each value is offered twice. */
const spread = (key: Figure, [a = {}, b = {}]: readonly Partial<Figure>[]): Figure[] => [{ ...key, ...a }, { ...key, ...b }, { ...key, ...a, ...b }];
/**
 * Three qualities, the one with the hardest rule first. In every layout two choices are left without the hardest rule.
 * - `each`: every wrong picture has one thing wrong. No rule can be skipped, but the key is the picture most like the others.
 * - `chain`: the hardest rule is broken in all three, with a second and a third fault added one by one. The key is one of two end pictures. Only `figure-2` has it.
 * - `hub`: the hardest rule is broken in all three, and two of them have one fault more. The picture most like the others is wrong.
 * - `cross`: the hardest rule is broken, or the other two, or all three. Every value is shown twice and all four pictures stand alike, so looks say nothing.
 */
type Layout = 'each' | 'chain' | 'hub' | 'cross';
const threefold = (key: Figure, [a = {}, b = {}, c = {}]: readonly Partial<Figure>[], layout: Layout): Figure[] => {
  const faults = { each: [a, b, c], chain: [a, { ...a, ...b }, { ...a, ...b, ...c }], hub: [a, { ...a, ...b }, { ...a, ...c }], cross: [a, { ...b, ...c }, { ...a, ...b, ...c }] } as const;
  return faults[layout].map((f) => ({ ...key, ...f }));
};
/** Share of the questions of `figure-2` in which the commonest look is wrong. */
const LURED = 0.6;
/** One in five rewards the commonest look, one in five punishes it, and in the rest looks say nothing. */
const LAYOUTS: readonly Layout[] = ['each', 'hub', 'cross', 'cross', 'cross'];
/** Of two rules that take as much work, the turn is the harder one to see, then the count. */
const TO_SEE: readonly Attribute[] = ['shape', 'fill', 'count', 'turn'];
/** Four values of one quality. For counts the place of the key among them is drawn first. */
function four(rng: Rng, a: Attribute, key: Figure, likely: readonly Figure[], pool: readonly Partial<Figure>[]): Figure[] | null {
  const seen = new Set([word(a, key)]), all: Figure[] = [];
  for (const g of [...likely, ...rng.shuffle(pool).map((p) => ({ ...key, ...p }))]) if (g.count >= 1 && g.count <= 6 && !seen.has(word(a, g))) { seen.add(word(a, g)); all.push(g); }
  if (a !== 'count') return all.length < 3 ? null : all.slice(0, 3);
  const below = rng.int(0, 3), low = all.filter((g) => g.count < key.count).slice(0, below), high = all.filter((g) => g.count > key.count).slice(0, 3 - below);
  return low.length + high.length < 3 ? null : [...low, ...high];
}

const TRAP: Record<Attribute, string> = {
  shape: 'ไล่ชื่อรูปทรงออกเสียงทีละรูป จะได้ยินเองว่าวนกลับมาตรงไหน', count: 'เขียนจำนวนกำกับใต้ทุกรูป แล้วดูว่าต่างกันทีละเท่าไร อย่ากะด้วยตา', fill: 'ดูแค่การระบายอย่างเดียวก่อน เขียนกำกับว่าโปร่ง ทึบครึ่ง หรือทึบ แล้วหาจุดที่เริ่มซ้ำ', turn: 'ตามเข็มกับทวนเข็มให้ผลคนละรูป ลองหมุนนิ้วตามทีละรูปก่อนเลือก',
};
/** A count that comes round again has no steps to measure: the learner looks for the place where it starts over. */
const TRAP_ROUND = 'เขียนจำนวนกำกับใต้ทุกรูป แล้วหาว่าตัวเลขเริ่มวนซ้ำที่รูปไหน ไม่ต้องดูว่าเพิ่มหรือลดทีละเท่าไร';
const MANY = 'อย่าเลือกเพราะถูกแค่อย่างเดียว ตรวจให้ครบทุกอย่างที่เปลี่ยน';

/** Small shapes turned by 45 degrees are hard to tell apart on a phone, unless they are arrows. Two slanted Ls touch and read as one zigzag; `figure-2` still draws them. */
const legible = (g: Figure, old = false): boolean => g.turn % 90 === 0 || g.shape === 'arrow' || g.count <= (g.shape === 'ell' && !old ? 1 : 2);
/** Put the drawn pictures together, or refuse: four different pictures, and only the key follows from a rule. */
function finish(d: Omit<Draft, 'correct' | 'wrong' | 'figures'>, key: Figure, wrong: readonly Figure[], ways: (a: Attribute) => Set<number>, sides: boolean, old = false): Draft | null {
  const all = [key, ...wrong], row = d.stimulus?.figures ?? [], names = tellFigures(all, row), name = oneHalfName([...all, ...row]);
  if (wrong.length !== 3 || new Set(names).size !== 4 || all.some((g) => g.count < 1 || g.count > 6) || ![...all, ...row].every((g) => legible(g, old)) || !onlyKey(ways, key, wrong, sides)) return null;
  return { ...d, steps: d.steps.map(name), ...(d.why === undefined ? {} : { why: d.why.map(name) }), correct: names[0] ?? '', wrong: names.slice(1), figures: Object.fromEntries(all.map((g, i) => [names[i] ?? '', g])) };
}

const PAIRS: readonly (readonly Attribute[])[] = [['count', 'fill'], ['count', 'shape'], ['count', 'turn'], ['fill', 'turn'], ['fill', 'shape']], TRIPLES: readonly (readonly Attribute[])[] = [['count', 'fill', 'shape'], ['count', 'fill', 'turn']];

/** `old` draws exactly what `figure-2` drew, so that an answered question opens as it was. */
function tryRow(rng: Rng, level: Level, active: readonly Attribute[], layout: Layout, old: boolean): Draft | null {
  const turns = active.includes('turn'), alone = active.length === 1, sides = alone && active[0] === 'fill', hard = level >= 3, n = rng.pick(hard ? [5, 5, 6] : active.includes('count') ? (alone ? [4, 5, 5, 6, 6] : [4, 5, 5, 6]) : alone && !turns ? [5, 6] : [4, 5, 5, 6]);
  const halves = turns && !active.includes('fill') && rng.chance(0.4), shape = turns ? (halves ? rng.pick(['circle', 'square'] as const) : rng.pick(['arrow', 'ell'] as const)) : sides ? rng.pick(['circle', 'square'] as const) : rng.pick(['triangle', 'square', 'pentagon', 'circle'] as const);
  // Only an arrow is easy to read at 45 degrees when it is small; an L is drawn slanted one at a time, the others one or two.
  const slant = (shape === 'arrow' || !active.includes('count')) && rng.chance(hard ? 0.7 : 0.5), base: Figure = { shape, count: rng.int(1, slant && shape !== 'arrow' ? (shape === 'ell' && !old ? 1 : 2) : turns ? 4 : 6), fill: halves ? 'half' : rng.pick(FILLS), turn: 0 }, twist = hard ? rng.int(0, active.length - 1) : -1;
  const rules: Rule[] = [];
  for (const [i, a] of active.entries()) {
    const tough = i === twist || (level === 3 && rng.chance(0.4));
    const pool: Partial<Figure>[] = a === 'shape' ? ['triangle', 'square', 'pentagon', 'circle', 'arrow'].map((s) => ({ shape: s as Figure['shape'] })) : sides ? [{ fill: 'empty', turn: 0 }, { fill: 'solid', turn: 0 }, ...[0, 90, 180, 270].map((turn) => ({ fill: 'half' as const, turn }))] : FILLS.map((fill) => ({ fill }));
    const rule = a === 'count' ? counting(rng, n, tough) : a === 'turn' ? turning(rng, tough, slant) : repeating(rng, a, pool, n, tough);
    if (rule === null) return null;
    rules.push(rule);
  }
  // Two heavy rules at once do not fit in a minute. Levels 3 and 4 always have a rule that level 2 never shows.
  if (rules.reduce((sum, r) => sum + r.load, 0) > (level === 4 ? 5 : 4) || (hard && !rules.some((r) => r.hard === true))) return null;
  const at = (i: number): Figure => rules.reduce<Figure>((g, r) => ({ ...g, ...r.at(i) }), base), shown = Array.from({ length: n }, (_, i) => at(i)), key = at(n), after = at(n + 1), last = shown.at(-1) ?? key;
  if ([...shown, key].some((g) => g.count < 1 || g.count > 6) || (halves && shape === 'square' && slant && rng.chance(0.5))) return null;
  // Likely slips first: not changed at all, one picture too far, turned the other way.
  const likely = (r: Rule): Figure[] => { const back = { ...key, turn: around(2 * last.turn - key.turn) }; return rng.shuffle([{ ...key, ...r.at(n - 1) }, { ...key, ...r.at(n + 1) }, ...(r.attribute === 'turn' ? [back] : shown.map((_, i) => ({ ...key, ...r.at(i) })))]); };
  const [only] = rules;
  let wrong: Figure[] | null;
  if (alone && only !== undefined) wrong = four(rng, only.attribute, key, likely(only), only.pool);
  else {
    const bent = rules.map((r) => { const g = [...likely(r), ...rng.shuffle(r.pool).map((p) => ({ ...key, ...p }))].find((x) => differ(r.attribute, x, key) && x.count >= 1 && x.count <= 6); return g === undefined ? {} : r.attribute === 'shape' ? { shape: g.shape } : r.attribute === 'count' ? { count: g.count } : r.attribute === 'fill' ? { fill: g.fill } : { turn: g.turn }; });
    const rank = (i: number): number => (rules[i]?.load ?? 0) * 10 + TO_SEE.indexOf(rules[i]?.attribute ?? 'shape'), order = rng.shuffle(rules.map((_, i) => i)), top = order.reduce((x, y) => (rank(y) > rank(x) ? y : x), 0);
    wrong = bent.length === 2 ? spread(key, bent) : threefold(key, [top, ...order.filter((i) => i !== top)].map((i) => bent[i] ?? {}), layout);
  }
  // Two qualities that always change together are one rule, not two.
  const twins = active.some((a, i) => active.slice(i + 1).some((b) => { const [x, y] = [a, b].map((q) => new Set(shown.map((g) => codeOf(q, g, false))).size), both = new Set(shown.map((g) => `${String(codeOf(a, g, false))} ${String(codeOf(b, g, false))}`)).size; return both < n && x === both && y === both; }));
  // On the harder levels the whole picture may not simply come round again, or copying an early one would do.
  const whole = shown.map(tellFigure), copies = hard && whole.some((_, p) => p > 0 && whole.every((w, i) => i < p || w === whole[i - p]));
  if (twins || copies) return null;
  const ways = (a: Attribute): Set<number> => nexts(shown.map((g) => codeOf(a, g, sides)), a);
  if (wrong === null || !noPairing(shown, key, wrong, active, ways)) return null;
  return finish({
    pattern: `figure.${[...active].sort().join('-')}`, stem: 'รูปที่มาแทนเครื่องหมาย ? คือข้อใด', stimulus: { id: '', title: 'ดูลำดับรูปจากซ้ายไปขวา', figures: shown }, why: wrong.map((w) => reasonFor(key, w, active, (a) => fault(a, key, w, shown, after))),
    steps: [...(alone ? [`มีแค่${NAME[active[0] ?? 'shape']}ที่เปลี่ยน อย่างอื่นเหมือนกันทุกรูป`] : []), ...rules.map((r) => `ดู${NAME[r.attribute]}อย่างเดียว ${shown.map((g) => brief(r.attribute, g)).join(', ')} คือ${r.text} รูปต่อไป${r.attribute === 'count' ? 'มี ' : r.attribute === 'turn' ? '' : 'เป็น'}${word(r.attribute, key)}`), `รูปถัดไปจึงเป็น${tellFigure(key)}`],
    trap: !alone ? MANY : only?.attribute === 'count' && ROUND.some((t) => t !== '' && t === only.text) ? TRAP_ROUND : TRAP[active[0] ?? 'shape'],
  }, key, wrong, ways, sides, old);
}

// ---------- picture pairs: the first becomes the second, so the third becomes what? ----------

/** Which way each shape faces at turn 0, in steps of 45 degrees from straight up: the tip of an arrow, the corner of an L, the dark half. */
const FACES = (g: Figure): number => (g.shape === 'arrow' ? 0 : g.shape === 'ell' ? 5 : 6);
/** "It faces the other way": half round, left for right, or top for bottom. The last two are seen with the shape as it is drawn. */
const OPPOSITE: readonly ((a: number, face: number) => number)[] = [(a) => a + 4, (a, face) => -a - 2 * face, (a, face) => 4 - a - 2 * face];
/** Every simple change that turns a into b, applied to c. `face` and `other` say which way the first and the third shape face at turn 0. */
export function changes(a: number, b: number, c: number, kind: Attribute, face = 0, other = face): Set<number> {
  const lean = face - other, wrap = (v: number): number => (kind === 'turn' ? ((v % 8) + 8) % 8 : v);
  if (a === b) return new Set([c]);
  const out = new Set([b]);
  if (kind === 'count' || kind === 'turn') out.add(wrap(c + b - a));
  if (kind === 'count' && (c * b) % a === 0) out.add((c * b) / a);
  if (kind === 'turn') {
    // Facing where the second one faces, or turned over like a page along any line.
    out.add(wrap(b + lean)); out.add(wrap(a + b - c + 2 * lean));
    if (OPPOSITE.some((far) => wrap(b - far(a, face)) === 0)) out.add(wrap(c + 4));
  }
  return out;
}
function tryPair(rng: Rng, active: readonly Attribute[]): Draft | null {
  const turns = active.includes('turn'), fills = active.includes('fill'), alone = active.length === 1, halves = turns && !fills && rng.chance(0.4), sides = alone && fills && rng.chance(0.5);
  const [one = 'circle', two = 'square'] = rng.shuffle<Figure['shape']>(halves || sides ? ['circle', 'square'] : turns ? ['arrow', 'ell'] : ['triangle', 'square', 'pentagon', 'circle', 'arrow']);
  const looks: Partial<Figure>[] = sides ? [{ fill: 'empty', turn: 0 }, { fill: 'solid', turn: 0 }, ...[0, 90, 180, 270].map((turn) => ({ fill: 'half' as const, turn }))] : FILLS.map((fill) => ({ fill })), [before = {}, then = {}] = rng.shuffle(looks);
  const add = rng.pick([1, 1, 2, 2, 3, -1, -1, -2, -2, -3]), by = rng.pick([45, -45, 90, -90, 90, -90, 135, -135]), counted = active.includes('count');
  const a: Figure = { shape: one, count: rng.int(1, 6), fill: halves ? 'half' : rng.pick(FILLS), turn: turns ? rng.int(0, 7) * 45 : 0, ...(fills ? before : {}) };
  const change = (g: Figure): Figure => ({ ...g, count: g.count + (counted ? add : 0), turn: around(g.turn + (turns ? by : 0)), ...(fills ? then : {}) });
  const c: Figure = { ...a, shape: two, count: rng.chance(0.3) ? a.count : rng.int(1, 6), fill: fills || halves ? a.fill : rng.pick(FILLS), turn: turns ? rng.int(0, 7) * 45 : a.turn }, b = change(a), key = change(c);
  if ([b, key].some((g) => g.count < 1 || g.count > 6) || (counted && Math.max(a.count, c.count) < 1)) return null;
  // Slips: nothing changed, the change made the other way, copied from the second picture, too much or too little.
  const slips = (q: Attribute): Figure[] => rng.shuffle(q === 'count' ? [c.count, c.count - add, key.count + 1, key.count - 1].map((count) => ({ ...key, count })) : q === 'turn' ? [c.turn, c.turn - by, c.turn + by * 2, key.turn + 180].map((turn) => ({ ...key, turn: around(turn) })) : [{ ...key, fill: c.fill, turn: sides ? c.turn : key.turn }]);
  const pool = (q: Attribute): Partial<Figure>[] => (q === 'count' ? [1, 2, 3, 4, 5, 6].map((count) => ({ count })) : q === 'turn' ? Array.from({ length: 8 }, (_, i) => ({ turn: i * 45 })) : looks), ways = (q: Attribute): Set<number> => changes(codeOf(q, a, sides), codeOf(q, b, sides), codeOf(q, c, sides), q, FACES(a), FACES(c)), [q = 'count'] = active;
  const clean = (x: Attribute, g: Figure): boolean => legible(g) && !ways(x).has(codeOf(x, g, sides)), allowed = (x: Attribute): Figure[] => [...slips(x), ...rng.shuffle(pool(x)).map((p) => ({ ...key, ...p }))].filter((g) => g.count >= 1 && g.count <= 6 && clean(x, g));
  const copied = alone && (q === 'fill' ? !sides : rng.chance(0.25));
  const bent = (x: Attribute): Partial<Figure> => { const [g] = allowed(x); return g === undefined ? {} : x === 'count' ? { count: g.count } : x === 'fill' ? { fill: g.fill, turn: g.turn } : { turn: g.turn }; };
  const wrong = alone && !copied ? four(rng, q, key, allowed(q).slice(0, 3), allowed(q)) : spread(key, copied ? [bent(q), { shape: one }] : active.map((x) => (x === 'fill' ? { fill: bent(x).fill ?? key.fill } : bent(x))));
  if (wrong === null) return null;
  const told = (x: Attribute): string => (x === 'count' ? `${add > 0 ? 'เพิ่ม' : 'ลด'} ${say(Math.abs(add))} รูป` : x === 'turn' ? `หมุน${turned(by)}` : `เปลี่ยนจาก${word('fill', a)}เป็น${word('fill', b)}`);
  const slip = (x: Attribute, w: Figure): string => {
    if (x === 'shape') return `รูปทรงต้องเป็น${word(x, key)}ตามรูปที่ 3 ข้อนี้เป็น${word(x, w)} คือลอกมาจากรูปที่ 2`;
    const has = needs(x, key, w), moved = around(w.turn - c.turn), short = moved > 180 ? moved - 360 : moved;
    if (!differ(x, w, c)) return `${has} คือยังเหมือนรูปที่ 3 ไม่ได้เปลี่ยน`;
    if (x === 'count') return `${has} คือ${w.count > c.count ? 'เพิ่ม' : 'ลด'} ${say(Math.abs(w.count - c.count))} รูป ไม่ใช่${told(x)}`;
    return x === 'turn' ? `${has} คือหมุน${short === 180 ? 'กลับหัว 180 องศา' : turned(short)} ไม่ใช่${turned(by)}` : `${has} ไม่ตรงกับที่รูปที่ 2 เป็น`;
  };
  const seen = active.map((x) => (x === 'fill' ? `การระบายเปลี่ยนจาก${word(x, a)}เป็น${word(x, b)}` : x === 'turn' ? `${NAME[x]}จาก${word(x, a)} ไปเป็น${word(x, b)} คือ${told(x)}` : `${NAME[x]}เปลี่ยนจาก ${word(x, a)} เป็น ${word(x, b)} คือ${told(x)}`));
  return finish({
    pattern: alone ? 'figure.pair-one' : 'figure.pair-two', stem: 'รูปที่ 1 เปลี่ยนเป็นรูปที่ 2 อย่างไร รูปที่ 3 ก็เปลี่ยนอย่างนั้น\nรูปที่มาแทนเครื่องหมาย ? คือข้อใด', stimulus: { id: '', title: 'ดูรูปทีละคู่', figures: [a, b, c], pair: true },
    why: wrong.map((w) => reasonFor(key, w, active, (x) => slip(x, w))),
    steps: [`จากรูปที่ 1 ไปรูปที่ 2 ${seen.join(' แล้ว')}`, ...active.map((x) => (x === 'count' ? `รูปที่ 3 มี ${word(x, c)} ${told(x)}เหมือนกัน ${say(c.count)} ${add > 0 ? '+' : '−'} ${say(Math.abs(add))} = ${say(key.count)} รูป` : x === 'turn' ? `รูปที่ 3 ${word(x, c)} ${told(x)}เหมือนกัน ได้${word(x, key)}` : `รูปที่ 3 เป็น${word(x, c)} เปลี่ยนเป็น${word(x, key)}เหมือนกัน`)), `รูปทรงยังเป็น${word('shape', c)}ตามรูปที่ 3 คำตอบจึงเป็น${tellFigure(key)}`],
    trap: alone ? (turns ? 'จำว่าหมุนไปเท่าไรและทางไหน ไม่ใช่จำว่ารูปที่ 2 หันไปทางใด' : 'เอาเฉพาะสิ่งที่เปลี่ยนไปใช้กับรูปที่ 3 อย่าลอกรูปที่ 2 มาทั้งรูป') : 'มีสองอย่างที่เปลี่ยน เปลี่ยนแค่อย่างเดียวแล้วหยุดจะได้ตัวเลือกลวงพอดี',
  }, key, wrong, ways, sides);
}

const TRIES = 2000;
/** The method is drawn once, then worked at until a clean question comes out, so that every method has its share. */
function until(make: () => Draft | null): Draft | null {
  for (let i = 0; i < TRIES; i++) { const d = make(); if (d !== null) return d; }
  return null;
}
const names = (list: readonly (readonly Attribute[])[]): string[] => list.map((a) => `figure.${[...a].sort().join('-')}`);

/** The methods a level asks for. */
const methods = (rng: Rng, level: Level): readonly Attribute[] => (level === 1 ? [rng.pick(ORDER)] : rng.pick(level === 4 ? TRIPLES : PAIRS));
const ROWS = { skill: 'figure', levels: [1, 2, 3, 4], patterns: [...names(ORDER.map((a) => [a])), ...names(PAIRS), ...names(TRIPLES)] } as const;

export const figureNextTemplates: Template[] = [
  // Answered questions are rebuilt from it. On level 4 the look of the choices gave the key away too often, and slanted Ls came in twos.
  { ...ROWS, id: 'figure-2', retired: true, draw: (rng, level) => { const active = methods(rng, level), layout = level === 4 && rng.chance(LURED) ? 'chain' : 'each'; return until(() => tryRow(rng, level, active, layout, true)); } },
  { ...ROWS, id: 'figure-3', draw: (rng, level) => { const active = methods(rng, level), layout = level === 4 ? rng.pick(LAYOUTS) : 'each'; return until(() => tryRow(rng, level, active, layout, false)); } },
  { id: 'figure-pair', skill: 'figure', levels: [2], patterns: ['figure.pair-one', 'figure.pair-two'], draw: (rng) => { const active = rng.chance(0.5) ? [rng.pick(['count', 'turn', 'fill'] as const)] : rng.pick([['count', 'fill'], ['count', 'turn'], ['fill', 'turn']] as const); return until(() => tryPair(rng, active)); } },
];
