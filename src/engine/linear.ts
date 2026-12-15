/**
 * Exact reasoning over small systems of linear inequalities on positive variables.
 * Fourier–Motzkin elimination decides whether a system has any solution, so a conclusion can be
 * proved true, proved false, or shown to be undetermined. Coefficients stay whole numbers.
 */
export type Expr = Readonly<Record<string, number>>;
export type Relation = '>' | '<' | '≥' | '≤' | '=' | '≠' | '≯' | '≮';
export interface Statement { left: Expr; relation: Relation; right: Expr }
export type Verdict = 'true' | 'false' | 'uncertain';

/** Σ coef·var > 0 when strict, ≥ 0 otherwise. */
interface Row { coef: Map<string, number>; strict: boolean }

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));

function row(left: Expr, right: Expr, strict: boolean): Row {
  const coef = new Map<string, number>();
  for (const [v, c] of Object.entries(left)) coef.set(v, (coef.get(v) ?? 0) + c);
  for (const [v, c] of Object.entries(right)) coef.set(v, (coef.get(v) ?? 0) - c);
  return { coef, strict };
}

/** A statement becomes one or more alternative row sets (only ≠ needs two alternatives). */
function alternatives({ left, relation, right }: Statement): Row[][] {
  switch (relation) {
    case '>': return [[row(left, right, true)]];
    case '<': return [[row(right, left, true)]];
    case '≥': case '≮': return [[row(left, right, false)]];
    case '≤': case '≯': return [[row(right, left, false)]];
    case '=': return [[row(left, right, false), row(right, left, false)]];
    case '≠': return [[row(left, right, true)], [row(right, left, true)]];
  }
}

const NEGATION: Record<Relation, Relation> = {
  '>': '≤', '<': '≥', '≥': '<', '≤': '>', '=': '≠', '≠': '=', '≯': '>', '≮': '<',
};
export const negate = (s: Statement): Statement => ({ ...s, relation: NEGATION[s.relation] });

function normalise(r: Row): Row {
  const entries = [...r.coef].filter(([, c]) => c !== 0);
  const d = entries.reduce((g, [, c]) => gcd(g, c), 0) || 1;
  return { coef: new Map(entries.map(([v, c]) => [v, c / d])), strict: r.strict };
}

function rowsFeasible(input: Row[]): boolean {
  let rows = input.map(normalise);
  const variables = new Set(rows.flatMap((r) => [...r.coef.keys()]));
  for (const v of variables) {
    const positive: Row[] = [], negative: Row[] = [], rest: Row[] = [];
    for (const r of rows) {
      const c = r.coef.get(v) ?? 0;
      (c > 0 ? positive : c < 0 ? negative : rest).push(r);
    }
    const seen = new Set<string>();
    const combined: Row[] = [];
    for (const p of positive)
      for (const n of negative) {
        const a = -(n.coef.get(v) ?? 0), b = p.coef.get(v) ?? 0;
        const coef = new Map<string, number>();
        for (const [k, c] of p.coef) coef.set(k, c * a);
        for (const [k, c] of n.coef) coef.set(k, (coef.get(k) ?? 0) + c * b);
        const next = normalise({ coef, strict: p.strict || n.strict });
        const key = `${[...next.coef].sort(([x], [y]) => x.localeCompare(y)).join(';')}|${String(next.strict)}`;
        if (!seen.has(key)) { seen.add(key); combined.push(next); }
      }
    rows = [...rest, ...combined];
    if (rows.some((r) => r.coef.size === 0 && r.strict)) return false;
  }
  return !rows.some((r) => r.coef.size === 0 && r.strict);
}

export function isConsistent(statements: readonly Statement[]): boolean {
  const variables = new Set(statements.flatMap((s) => [...Object.keys(s.left), ...Object.keys(s.right)]));
  const positivity = [...variables].map((v): Row => ({ coef: new Map([[v, 1]]), strict: true }));
  const expand = (i: number, rows: Row[]): boolean => {
    const s = statements[i];
    if (s === undefined) return rowsFeasible(rows);
    return alternatives(s).some((alt) => expand(i + 1, [...rows, ...alt]));
  };
  return expand(0, positivity);
}

export function judge(conditions: readonly Statement[], conclusion: Statement): Verdict {
  if (!isConsistent([...conditions, negate(conclusion)])) return 'true';
  if (!isConsistent([...conditions, conclusion])) return 'false';
  return 'uncertain';
}

export const evaluate = (e: Expr, values: Readonly<Record<string, number>>): number =>
  Object.entries(e).reduce((sum, [v, c]) => sum + c * (values[v] ?? 0), 0);

export function holds(s: Statement, values: Readonly<Record<string, number>>): boolean {
  const l = evaluate(s.left, values), r = evaluate(s.right, values);
  switch (s.relation) {
    case '>': return l > r;
    case '<': return l < r;
    case '≥': case '≮': return l >= r;
    case '≤': case '≯': return l <= r;
    case '=': return l === r;
    case '≠': return l !== r;
  }
}

/** Small whole-number example that satisfies every statement, for use in an explanation. */
export function findExample(statements: readonly Statement[], max = 9): Record<string, number> | null {
  const variables = [...new Set(statements.flatMap((s) => [...Object.keys(s.left), ...Object.keys(s.right)]))];
  const values: Record<string, number> = {};
  const assign = (i: number): boolean => {
    const v = variables[i];
    if (v === undefined) return true;
    for (let n = 1; n <= max; n++) {
      values[v] = n;
      const ready = statements.filter((s) => [...Object.keys(s.left), ...Object.keys(s.right)].every((k) => k in values));
      if (ready.every((s) => holds(s, values)) && assign(i + 1)) return true;
    }
    Reflect.deleteProperty(values, v);
    return false;
  };
  return assign(0) ? { ...values } : null;
}
