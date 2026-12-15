import type { Draft, Level, Template } from '../item.ts';
import { findExample, isConsistent, judge, negate, type Expr, type Relation, type Statement, type Verdict } from '../linear.ts';
import type { Rng } from '../rng.ts';
import { targetVerdicts, VERDICT_CHOICES, VERDICT_TH, verdictChoice } from './verdicts.ts';

/** The solver wants whole numbers, so questions with fractions count in `unit`-ths: with unit 6, A is 6, A/2 is 3 and 2A is 12. */
export const showExpr = (e: Expr, unit = 1): string =>
  Object.entries(e).map(([v, c]) => (c === unit ? v : c % unit === 0 ? `${String(c / unit)}${v}` : `${v}/${String(unit / c)}`)).join(' + ');
export const showStatement = (s: Statement, unit = 1): string => `${showExpr(s.left, unit)} ${s.relation} ${showExpr(s.right, unit)}`;

type Edge = { to: string; strict: boolean };
const keyOf = (e: Expr): string => Object.entries(e).sort(([a], [b]) => a.localeCompare(b)).map(([v, c]) => `${String(c)}${v}`).join('+');
const PLAIN: Partial<Record<Relation, Relation>> = { '≯': '≤', '≮': '≥' };
const plain = (r: Relation): Relation => PLAIN[r] ?? r;

/** Shortest "larger to smaller" chain between two expressions, used to explain a proof. */
function chain(conditions: readonly Statement[], from: Expr, to: Expr, unit = 1): { text: string; strict: boolean } | null {
  const nodes = new Map<string, Expr>();
  for (const e of [...conditions.flatMap((s) => [s.left, s.right]), from, to]) nodes.set(keyOf(e), e);
  const edges = new Map<string, Edge[]>();
  const add = (a: Expr, b: Expr, strict: boolean): void => {
    edges.set(keyOf(a), [...(edges.get(keyOf(a)) ?? []), { to: keyOf(b), strict }]);
  };
  for (const { left, relation, right } of conditions) {
    const r = plain(relation);
    if (r === '>' || r === '≥') add(left, right, r === '>');
    if (r === '<' || r === '≤') add(right, left, r === '<');
    if (r === '=') { add(left, right, false); add(right, left, false); }
  }
  // Every variable is positive, so an expression exceeds any part of itself.
  for (const a of nodes.values())
    for (const b of nodes.values())
      if (keyOf(a) !== keyOf(b) && Object.entries(b).every(([v, c]) => (a[v] ?? 0) >= c)) add(a, b, true);
  const equal = new Set(conditions.filter((s) => s.relation === '=').flatMap((s) => [`${keyOf(s.left)}|${keyOf(s.right)}`, `${keyOf(s.right)}|${keyOf(s.left)}`]));

  const start = keyOf(from), goal = keyOf(to);
  type State = { node: string; strict: boolean; text: string };
  const queue: State[] = [{ node: start, strict: false, text: showExpr(from, unit) }];
  const seen = new Set([`${start}|false`]);
  let weak: State | null = null;
  for (let s = queue.shift(); s !== undefined; s = queue.shift()) {
    if (s.node === goal && s.text !== showExpr(from, unit)) {
      if (s.strict) return s;
      weak ??= s;
    }
    for (const e of edges.get(s.node) ?? []) {
      const strict = s.strict || e.strict, id = `${e.to}|${String(strict)}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const sign = equal.has(`${s.node}|${e.to}`) ? '=' : e.strict ? '>' : '≥';
      queue.push({ node: e.to, strict, text: `${s.text} ${sign} ${showExpr(nodes.get(e.to) ?? {}, unit)}` });
    }
  }
  return weak;
}

/** Two sums compared part by part: each part of one side against a different part of the other, all facing the same way. */
function pairwise(conditions: readonly Statement[], big: Expr, small: Expr): { text: string; strict: boolean } | null {
  const [a, b] = Object.keys(big), [x, y] = Object.keys(small);
  if (a === undefined || b === undefined || x === undefined || y === undefined) return null;
  // A part standing on both sides cancels, so that pairing is the one to show.
  for (const [p, q] of a === y || b === x ? ([[y, x], [x, y]] as const) : ([[x, y], [y, x]] as const)) {
    const step = (from: string, to: string): { text: string; strict: boolean } | null => (from === to ? { text: `${from} มีอยู่ทั้งสองข้าง`, strict: false } : chain(conditions, { [from]: 1 }, { [to]: 1 }));
    const one = step(a, p), two = step(b, q);
    if (one !== null && two !== null) return { text: `${one.text} และ ${two.text}`, strict: one.strict || two.strict };
  }
  return null;
}

/** Why a comparison of two sums holds or fails, when pairing the parts settles it. */
function explainSums(conditions: readonly Statement[], c: Statement, verdict: Verdict): string | null {
  const plainSum = (e: Expr): boolean => Object.keys(e).length === 2 && Object.values(e).every((k) => k === 1);
  if (!plainSum(c.left) || !plainSum(c.right)) return null;
  for (const [big, small] of [[c.left, c.right], [c.right, c.left]] as const) {
    const found = pairwise(conditions, big, small);
    if (found === null) continue;
    const relation: Relation = found.strict ? '>' : '≥';
    if (judge([{ left: big, relation, right: small }], c) === verdict) return `เพราะ ${found.text} บวกกันแล้วได้ ${showExpr(big)} ${relation} ${showExpr(small)}`;
  }
  return null;
}

function explain(conditions: readonly Statement[], c: Statement, verdict: Verdict, n: number, unit = 1): string | null {
  const head = `ข้อสรุปที่ ${String(n)} (${showStatement(c, unit)}) ${VERDICT_TH[verdict]}: `;
  const [k, m] = [Object.values(c.left), Object.values(c.right)];
  if (verdict !== 'uncertain' && k.length === 1 && m.length === 1 && k[0] === m[0] && (k[0] ?? unit) !== unit) {
    const size = k[0] ?? unit, single: Statement = { left: { [Object.keys(c.left)[0] ?? '']: unit }, relation: c.relation, right: { [Object.keys(c.right)[0] ?? '']: unit } };
    const why = explain(conditions, single, verdict, n, unit);
    return why === null ? null : `${head}${size > unit ? `หารทั้งสองข้างด้วย ${String(size / unit)}` : `คูณทั้งสองข้างด้วย ${String(unit / size)}`} เหลือ ${showStatement(single, unit)} ${why.slice(why.indexOf('เพราะ'))}`;
  }
  if (verdict === 'uncertain') {
    const yes = findExample([...conditions, c]), no = findExample([...conditions, negate(c)]);
    if (yes === null || no === null) return null;
    const used = [...new Set([...Object.keys(c.left), ...Object.keys(c.right)])];
    const show = (v: Record<string, number>): string => used.map((k) => `${k}=${String(v[k])}`).join(', ');
    return `${head}ถ้า ${show(yes)} เป็นจริง แต่ถ้า ${show(no)} เป็นเท็จ และทั้งสองกรณีไม่ขัดเงื่อนไข`;
  }
  const down = chain(conditions, c.left, c.right, unit), up = chain(conditions, c.right, c.left, unit);
  const path = down?.strict ? down : up?.strict ? up : (down ?? up);
  if (path === null) { const sums = explainSums(conditions, c, verdict); return sums === null ? null : head + sums; }
  // The printed chain must by itself settle the verdict; otherwise the explanation would mislead.
  const fact: Statement = path === down
    ? { left: c.left, relation: path.strict ? '>' : '≥', right: c.right }
    : { left: c.right, relation: path.strict ? '>' : '≥', right: c.left };
  if (judge(conditions, fact) !== 'true' || judge([fact], c) !== verdict) return null;
  return `${head}เพราะ ${path.text}`;
}

const TITLE = 'เงื่อนไข (ทุกตัวอักษรแทนจำนวนที่มากกว่าศูนย์)';
const VARS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

function conditionsFor(rng: Rng, level: Level): Statement[][] {
  const count = level <= 2 ? 5 : level === 3 ? 6 : 7;
  const names = rng.shuffle(VARS.slice(0, count));
  const signs: Relation[] = level === 1 ? ['>', '<', '='] : level === 2 ? ['>', '<', '≥', '≤', '='] : ['>', '<', '≥', '≤', '=', '≯', '≮'];
  const term = (name: string): Expr => {
    if (level >= 4 && rng.chance(0.25)) return { [name]: rng.int(2, 3) };
    if (level === 5 && rng.chance(0.2)) return { [name]: 1, [rng.pick(names.filter((x) => x !== name))]: 1 };
    return { [name]: 1 };
  };
  const cut = Math.ceil(count / 2);
  const groups = [names.slice(0, cut + 1), [rng.pick(names.slice(0, cut + 1)), ...names.slice(cut + 1)]];
  return groups.map((g) => {
    const terms = g.map(term);
    return terms.slice(1).map((right, i) => ({ left: terms[i] as Expr, relation: rng.pick(signs), right }));
  });
}

const showChain = (line: Statement[]): string =>
  line.reduce((text, s, i) => (i === 0 ? showStatement(s) : `${text} ${s.relation} ${showExpr(s.right)}`), '');

function draw(rng: Rng, level: Level): Draft[] | null {
  const lines = conditionsFor(rng, level);
  const conditions = lines.flat();
  if (!isConsistent(conditions)) return null;
  const names = [...new Set(conditions.flatMap((s) => [...Object.keys(s.left), ...Object.keys(s.right)]))];
  const adjacent = new Set(conditions.flatMap((s) => [`${keyOf(s.left)}|${keyOf(s.right)}`, `${keyOf(s.right)}|${keyOf(s.left)}`]));
  const pool: Record<Verdict, Statement[]> = { true: [], false: [], uncertain: [] };
  const relations: Relation[] = level === 1 ? ['>', '<', '='] : ['>', '<', '≥', '≤', '=', '≠'];
  for (const a of rng.shuffle(names))
    for (const b of rng.shuffle(names)) {
      if (a === b) continue;
      const s: Statement = { left: { [a]: level >= 4 && rng.chance(0.3) ? 2 : 1 }, relation: rng.pick(relations), right: { [b]: 1 } };
      // A conclusion that only restates a printed condition tests nothing.
      if (adjacent.has(`${keyOf(s.left)}|${keyOf(s.right)}`)) continue;
      const verdict = judge(conditions, s);
      pool[verdict].push(s);
    }
  const drafts: Draft[] = [];
  for (let n = 0; n < 2; n++) {
    const [va, vb] = targetVerdicts(rng);
    const first = pool[va].shift(), second = pool[vb].shift();
    if (first === undefined || second === undefined) return null;
    const e1 = explain(conditions, first, va, 1), e2 = explain(conditions, second, vb, 2);
    if (e1 === null || e2 === null) return null;
    const key = verdictChoice(va, vb);
    drafts.push({
      pattern: `symbolic.${va === vb ? va : 'mixed'}`,
      stimulus: {
        id: '', title: TITLE,
        text: lines.map((l, i) => `${String(i + 1)}.  ${showChain(l)}`).join('\n'),
      },
      stem: `ข้อสรุปที่ 1   ${showStatement(first)}\nข้อสรุปที่ 2   ${showStatement(second)}`,
      correct: VERDICT_CHOICES[key] ?? '',
      wrong: VERDICT_CHOICES.filter((_, i) => i !== key),
      steps: [...(level >= 3 ? ['แปลงเครื่องหมายก่อน: ≯ (ไม่มากกว่า) คือ ≤ และ ≮ (ไม่น้อยกว่า) คือ ≥'] : []), e1, e2],
      trap: 'ไล่เส้นทางได้เมื่อเครื่องหมายหันทางเดียวกัน ถ้าหันคนละทางและไม่มีเส้นทางอื่น จึงตอบว่าไม่แน่ชัด',
    });
  }
  return drafts;
}

/** What one lesson adds, and questions that always use it. */
interface Focus {
  vars: number;
  signs: Relation[];
  claims: Relation[];
  /** See `showExpr`. */
  unit?: number;
  /** One term of a condition line; a sum stays at the ends, where it is clear which sign it belongs to. */
  term?: (rng: Rng, name: string, other: () => string, atEnd: boolean) => Expr;
  side?: (rng: Rng, name: string, other: () => string) => Expr;
  onTopic: (conditions: readonly Statement[], claims: readonly Statement[]) => boolean;
  first?: string;
  trap: string;
}
/** One side holds every letter of the other, as in A + B > A: true whatever the conditions say. */
const overlaps = ({ left, right }: Pick<Statement, 'left' | 'right'>): boolean => { const [l, r] = [Object.keys(left), Object.keys(right)]; return l.every((v) => r.includes(v)) || r.every((v) => l.includes(v)); };
const isSum = (e: Expr): boolean => Object.keys(e).length > 1;
const SIXTHS = 6;
const scaled = (e: Expr): boolean => Object.values(e).some((c) => c !== SIXTHS);
const anySide = (list: readonly Statement[], test: (e: Expr) => boolean): boolean => list.some((s) => test(s.left) || test(s.right));
const parts = (chance: number) => (rng: Rng, name: string, other: () => string): Expr => (rng.chance(chance) ? { [name]: 1, [other()]: 1 } : { [name]: 1 });
/** 2A, 3A, A/2 and A/3 in sixths. */
const multiple = (chance: number) => (rng: Rng, name: string): Expr => ({ [name]: rng.chance(chance) ? rng.pick([12, 12, 18, 18, 3, 2]) : SIXTHS });

const OR_EQUAL: Focus = {
  vars: 5, signs: ['>', '<', '≥', '≥', '≤', '≤', '=', '≠'], claims: ['>', '<', '≥', '≤', '=', '≠'],
  onTopic: (cs, qs) => cs.some((s) => s.relation === '≥' || s.relation === '≤') && qs.some((s) => ['≥', '≤', '≠'].includes(s.relation)),
  trap: 'เส้นทางที่มีแต่ ≥ กับ = บอกได้แค่ ≥ ยังไม่พอจะสรุปว่ามากกว่า',
};
const STRUCK: Focus = {
  vars: 6, signs: ['>', '<', '≥', '≤', '=', '≯', '≯', '≮', '≮'], claims: ['>', '<', '≥', '≤', '≯', '≮', '='],
  onTopic: (cs) => cs.filter((s) => s.relation === '≯' || s.relation === '≮').length >= 2,
  first: 'แปลงเครื่องหมายก่อน: ≯ (ไม่มากกว่า) คือ ≤ และ ≮ (ไม่น้อยกว่า) คือ ≥', trap: '≯ แปลว่าไม่มากกว่า จึงเป็น ≤ ไม่ใช่ <',
};
const PART: Focus = {
  vars: 6, signs: ['>', '<', '≥', '≤', '='], claims: ['>', '<', '=', '≥', '≤'],
  side: parts(0.5),
  onTopic: (_, qs) => qs.some((s) => isSum(s.left) !== isSum(s.right)) && !qs.some((s) => isSum(s.left) && isSum(s.right)),
  trap: 'ผลบวกมากกว่าตัวที่อยู่ในนั้นเสมอ แต่ถ้าไม่มีตัวไหนในผลบวกถึงอีกข้างแน่ ยังสรุปไม่ได้',
};
const TIMES: Focus = {
  vars: 5, signs: ['>', '<', '≥', '≤', '='], claims: ['>', '<', '≥', '≤', '='], unit: SIXTHS,
  term: multiple(0.4), side: multiple(0.5),
  onTopic: (cs, qs) => anySide(cs, scaled) && anySide(qs, scaled),
  trap: 'รู้ว่า 3A > B ยังบอกไม่ได้ว่า A > B',
};
const bothSides = (s: Statement): boolean => isSum(s.left) && isSum(s.right);
/** A sum inside the conditions, and conclusions with a sum on one side at most. */
const SUM: Focus = {
  vars: 6, signs: ['>', '<', '≥', '≤', '='], claims: ['>', '<', '≥', '≤'],
  term: (rng, name, other, atEnd) => parts(atEnd ? 0.45 : 0)(rng, name, other), side: parts(0.4),
  onTopic: (cs, qs) => anySide(cs, isSum) && anySide(qs, isSum) && !qs.some(bothSides),
  trap: 'A > B + C ทำให้รู้ว่า A > B แต่ A + B > C ยังบอกไม่ได้ว่า A > C',
};
/** A conclusion that compares two sums. */
const PAIR: Focus = {
  vars: 6, signs: ['>', '<', '≥', '≤', '='], claims: ['>', '<', '≥', '≤'],
  term: (rng, name, other, atEnd) => parts(atEnd ? 0.15 : 0)(rng, name, other), side: parts(0.65),
  onTopic: (_, qs) => qs.some(bothSides),
  trap: 'บวกสองคู่เข้าด้วยกันได้เมื่อหันทางเดียวกันเท่านั้น',
};

/** `draw` stays as it was, so questions already answered rebuild unchanged. */
const drawFocus = ({ vars, signs, claims, unit = 1, term, side, onTopic, first: opening, trap }: Focus) => (rng: Rng): Draft[] | null => {
  // The verdicts are fixed first and the conditions searched for, or the easy "not certain" pairs would crowd out the rest.
  const targets = [targetVerdicts(rng), targetVerdicts(rng)] as const;
  for (let attempt = 0; attempt < 80; attempt++) {
    const names = rng.shuffle(VARS.slice(0, vars)), cut = Math.ceil(vars / 2);
    const groups = [names.slice(0, cut + 1), [rng.pick(names.slice(0, cut + 1)), ...names.slice(cut + 1)]];
    const otherThan = (name: string) => (): string => rng.pick(names.filter((x) => x !== name));
    const lines = groups.map((g) => {
      const terms = g.map((x, i): Expr => term?.(rng, x, otherThan(x), i === 0 || i === g.length - 1) ?? { [x]: unit });
      return terms.slice(1).map((right, i): Statement => ({ left: terms[i] as Expr, relation: rng.pick(signs), right }));
    });
    const conditions = lines.flat();
    if (conditions.filter((s) => s.relation === '≠').length > 1 || conditions.some(overlaps) || !isConsistent(conditions)) continue;
    const one = (): Expr => { const name = rng.pick(names); return side?.(rng, name, otherThan(name)) ?? { [name]: unit }; };
    const printed = new Set(conditions.flatMap((s) => [`${keyOf(s.left)}|${keyOf(s.right)}`, `${keyOf(s.right)}|${keyOf(s.left)}`]));
    const pool: Record<Verdict, Statement[]> = { true: [], false: [], uncertain: [] }, used = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const left = one(), right = one(), pair = `${keyOf(left)}|${keyOf(right)}`;
      if (overlaps({ left, right }) || printed.has(pair) || used.has(pair)) continue;
      used.add(pair).add(`${keyOf(right)}|${keyOf(left)}`);
      // Each pair serves one verdict only, the rarest it can give.
      const judged = rng.shuffle(claims).map((relation): Statement => ({ left, relation, right })).map((s) => ({ s, v: judge(conditions, s) }));
      const chosen = judged.sort((x, y) => pool[x.v].length - pool[y.v].length)[0];
      if (chosen !== undefined) pool[chosen.v].push(chosen.s);
    }
    const drafts = targets.map(([va, vb]): Draft | null => {
      const a = pool[va].shift(), b = pool[vb].shift();
      if (a === undefined || b === undefined || !onTopic(conditions, [a, b])) return null;
      const why = [explain(conditions, a, va, 1, unit), explain(conditions, b, vb, 2, unit)].filter((x) => x !== null), key = verdictChoice(va, vb);
      return why.length < 2 ? null : {
        pattern: `symbolic.${va === vb ? va : 'mixed'}`,
        stimulus: { id: '', title: TITLE, text: lines.map((l, i) => `${String(i + 1)}.  ${l.map((s, k) => (k === 0 ? showStatement(s, unit) : `${s.relation} ${showExpr(s.right, unit)}`)).join(' ')}`).join('\n') },
        stem: `ข้อสรุปที่ 1   ${showStatement(a, unit)}\nข้อสรุปที่ 2   ${showStatement(b, unit)}`,
        correct: VERDICT_CHOICES[key] ?? '', wrong: VERDICT_CHOICES.filter((_, i) => i !== key),
        steps: [...(opening === undefined ? [] : [opening]), ...why],
        trap,
      };
    }).filter((d) => d !== null);
    if (drafts.length === 2) return drafts;
  }
  return null;
};

export const symbolicTemplates: Template[] = [
  { id: 'symbolic', skill: 'symbolic', levels: [1, 2, 3, 4, 5], draw, fixedOrder: VERDICT_CHOICES },
  ...([['or-equal', 2, OR_EQUAL], ['struck', 3, STRUCK], ['part', 3, PART], ['times', 4, TIMES], ['sum', 5, SUM], ['pair', 5, PAIR]] as const).map(([id, level, focus]): Template =>
    ({ id: `symbolic-${id}`, skill: 'symbolic', levels: [level], draw: drawFocus(focus), fixedOrder: VERDICT_CHOICES })),
];
