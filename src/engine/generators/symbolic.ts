import type { Draft, Level, Template } from '../item.ts';
import { findExample, isConsistent, judge, negate, type Expr, type Relation, type Statement, type Verdict } from '../linear.ts';
import type { Rng } from '../rng.ts';
import { targetVerdicts, VERDICT_CHOICES, VERDICT_TH, verdictChoice } from './verdicts.ts';

export const showExpr = (e: Expr): string =>
  Object.entries(e).map(([v, c]) => (c === 1 ? v : `${String(c)}${v}`)).join(' + ');
export const showStatement = (s: Statement): string => `${showExpr(s.left)} ${s.relation} ${showExpr(s.right)}`;

type Edge = { to: string; strict: boolean };
const keyOf = (e: Expr): string => Object.entries(e).sort(([a], [b]) => a.localeCompare(b)).map(([v, c]) => `${String(c)}${v}`).join('+');
const PLAIN: Partial<Record<Relation, Relation>> = { '≯': '≤', '≮': '≥' };
const plain = (r: Relation): Relation => PLAIN[r] ?? r;

/** Shortest "larger to smaller" chain between two expressions, used to explain a proof. */
function chain(conditions: readonly Statement[], from: Expr, to: Expr): { text: string; strict: boolean } | null {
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
  const queue: State[] = [{ node: start, strict: false, text: showExpr(from) }];
  const seen = new Set([`${start}|false`]);
  let weak: State | null = null;
  for (let s = queue.shift(); s !== undefined; s = queue.shift()) {
    if (s.node === goal && s.text !== showExpr(from)) {
      if (s.strict) return s;
      weak ??= s;
    }
    for (const e of edges.get(s.node) ?? []) {
      const strict = s.strict || e.strict, id = `${e.to}|${String(strict)}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const sign = equal.has(`${s.node}|${e.to}`) ? '=' : e.strict ? '>' : '≥';
      queue.push({ node: e.to, strict, text: `${s.text} ${sign} ${showExpr(nodes.get(e.to) ?? {})}` });
    }
  }
  return weak;
}

function explain(conditions: readonly Statement[], c: Statement, verdict: Verdict, n: number): string | null {
  const head = `ข้อสรุปที่ ${String(n)} (${showStatement(c)}) ${VERDICT_TH[verdict]}: `;
  if (verdict === 'uncertain') {
    const yes = findExample([...conditions, c]), no = findExample([...conditions, negate(c)]);
    if (yes === null || no === null) return null;
    const used = [...new Set([...Object.keys(c.left), ...Object.keys(c.right)])];
    const show = (v: Record<string, number>): string => used.map((k) => `${k}=${String(v[k])}`).join(', ');
    return `${head}ถ้า ${show(yes)} เป็นจริง แต่ถ้า ${show(no)} เป็นเท็จ และทั้งสองกรณีไม่ขัดเงื่อนไข`;
  }
  const down = chain(conditions, c.left, c.right), up = chain(conditions, c.right, c.left);
  const path = down?.strict ? down : up?.strict ? up : (down ?? up);
  if (path === null) return null;
  // The printed chain must by itself settle the verdict; otherwise the explanation would mislead.
  const fact: Statement = path === down
    ? { left: c.left, relation: path.strict ? '>' : '≥', right: c.right }
    : { left: c.right, relation: path.strict ? '>' : '≥', right: c.left };
  if (judge(conditions, fact) !== 'true' || judge([fact], c) !== verdict) return null;
  return `${head}เพราะ ${path.text}`;
}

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
        id: '', title: 'เงื่อนไข (ตัวแปรทุกตัวเป็นจำนวนบวก)',
        text: lines.map((l, i) => `${String(i + 1)}.  ${showChain(l)}`).join('\n'),
      },
      stem: `ข้อสรุปที่ 1   ${showStatement(first)}\nข้อสรุปที่ 2   ${showStatement(second)}`,
      correct: VERDICT_CHOICES[key] ?? '',
      wrong: VERDICT_CHOICES.filter((_, i) => i !== key),
      steps: [...(level >= 3 ? ['แปลงเครื่องหมายก่อน: ≯ (ไม่มากกว่า) คือ ≤ และ ≮ (ไม่น้อยกว่า) คือ ≥'] : []), e1, e2],
      trap: 'เดินเครื่องหมายได้เฉพาะทางเดียวกัน ถ้าเจอ > ชนกับ < ระหว่างทาง ให้ตอบว่าไม่แน่ชัด',
    });
  }
  return drafts;
}

export const symbolicTemplates: Template[] = [
  { id: 'symbolic', skill: 'symbolic', levels: [1, 2, 3, 4, 5], draw, fixedOrder: VERDICT_CHOICES },
];
