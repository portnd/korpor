/** Re-solves the symbol conditions printed in a unit with the exact solver, reading only the text a learner sees. */
import { isConsistent, judge, type Expr, type Relation, type Statement, type Verdict } from '../src/engine/linear.ts';
import type { Unit } from '../src/content/schema.ts';

const SIGN = /\s*([><≥≤=≠≯≮])\s*/;
const VERDICT: Record<string, Verdict> = { จริง: 'true', เท็จ: 'false', ไม่แน่ชัด: 'uncertain' };

/** Counted in sixths, so that A/2 and A/3 stay whole numbers for the solver. Reads `2A`, `A/3`, `A + B` and `2(A + B)`. */
function parseExpr(s: string): Expr | null {
  const group = /^\s*(\d*)\(([^()]+)\)\s*$/.exec(s), out: Record<string, number> = {};
  for (const part of (group?.[2] ?? s).split('+')) {
    const m = /^\s*(\d*)([A-Z])(?:\/([236]))?\s*$/.exec(part);
    if (m === null) return null;
    out[m[2] ?? ''] = (out[m[2] ?? ''] ?? 0) + (6 * Number(m[1] === '' ? 1 : m[1]) * Number(group?.[1] === undefined || group[1] === '' ? 1 : group[1])) / Number(m[3] ?? 1);
  }
  return out;
}
/** `A > B = C` becomes two statements; anything that is not a pure chain gives null. */
export function parseChain(s: string): Statement[] | null {
  const bits = s.trim().split(SIGN);
  if (bits.length < 3) return null;
  const out: Statement[] = [];
  for (let i = 1; i < bits.length; i += 2) {
    const left = parseExpr(bits[i - 1] ?? ''), right = parseExpr(bits[i + 1] ?? '');
    if (left === null || right === null) return null;
    out.push({ left, relation: bits[i] as Relation, right });
  }
  return out;
}
const conditionsOf = (text: string): Statement[] => text.split('\n').flatMap((l) => parseChain(l.replace(/^\s*(เงื่อนไข:?)?\s*(\d+\.)?\s*/, '')) ?? []);
/** Conclusions written as `ข้อสรุปที่ 1   A > B`, `ข้อสรุปที่ 2 คือ B > A …` or `ข้อสรุป: A > C`. */
const claimsOf = (text: string): Statement[] => [...text.matchAll(/ข้อสรุป(?:ที่ \d)?(?: คือ|:)?\s+([\dA-Z+()/><≥≤=≠≯≮ ]+)/g)].map((m) => parseChain(m[1] ?? '')).filter((c) => c?.length === 1).map((c) => (c as Statement[])[0] as Statement);
const pair = (v: readonly Verdict[]): string => (v.length === 2 && v[0] !== v[1] ? 'ผลไม่เหมือนกัน' : { true: 'จริง', false: 'เท็จ', uncertain: 'ไม่แน่ชัด' }[v[0] ?? 'true'] + (v.length === 2 ? 'ทั้งคู่' : ''));

/** `errors` are wrong keys; `unproved` are tasks the text does not let the solver read, so a person must check them. */
export function proveSymbolic(unit: Unit): { errors: string[]; unproved: string[]; proved: number } {
  const errors: string[] = [], unproved: string[] = [];
  let proved = 0;
  const passages = new Map(unit.stimuli.map((s) => [s.id, conditionsOf(s.text ?? '')]));
  for (const [id, c] of passages) if (c.length === 0 || !isConsistent(c)) errors.push(`passage ${id}: no readable conditions, or they contradict each other`);
  const same = (where: string, claims: readonly Statement[], conditions: readonly Statement[], said: string): void => {
    const want = pair(claims.map((c) => judge(conditions, c)));
    if (said.startsWith(want)) proved++; else errors.push(`${where}: the solver says "${want}", the text says "${said}"`);
  };
  unit.steps.forEach((s, i) => {
    const where = `step ${String(i + 1)}`, conditions = 'passage' in s && s.passage !== undefined ? passages.get(s.passage) ?? [] : [];
    if (s.kind === 'rule') for (const [n, e] of s.examples.entries()) {
      const show = e.show ?? '', at = show.indexOf('ข้อสรุป'), given = conditionsOf(show.slice(0, Math.max(at, 0))), claims = claimsOf(show);
      if (at > 0 && given.length > 0 && claims.length > 0 && !isConsistent(given)) errors.push(`${where} example ${String(n + 1)}: the conditions contradict each other`);
      else if (at > 0 && given.length > 0 && claims.length > 0 && /^(จริง|เท็จ|ไม่แน่ชัด|ผลไม่เหมือนกัน)/.test(e.answer)) same(`${where} example ${String(n + 1)}`, claims, given, e.answer);
      else unproved.push(`${where} example ${String(n + 1)}`);
    }
    if (!('task' in s)) return;
    const { task } = s;
    if (task.type === 'sort' && task.groups.every((g) => g in VERDICT) && conditions.length > 0)
      for (const x of task.items) { const c = parseChain(x.text ?? ''); if (c?.length === 1) same(`${where} "${x.text ?? ''}"`, [c[0] as Statement], conditions, task.groups[x.group] ?? ''); else unproved.push(`${where} "${x.text ?? ''}"`); }
    else if (task.type === 'choose' && conditions.length > 0 && claimsOf(task.prompt).length > 0) same(where, claimsOf(task.prompt), conditions, task.options[task.answer]?.text ?? '');
    else unproved.push(where);
  });
  return { errors, unproved, proved };
}
