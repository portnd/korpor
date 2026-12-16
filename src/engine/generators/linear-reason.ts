import { say } from './series-more.ts';

/** row · unknowns = value. `how` is the sum that gives a value told in disguise: "30 − 5 = 25". */
export interface Equation { row: readonly number[]; value: number; how?: string | undefined }
interface Found { value: number; trail: readonly string[] }
interface Known extends Equation { trail: readonly string[] }

const used = (row: readonly number[]): number[] => row.flatMap((c, i) => (c === 0 ? [] : [i]));
const merged = (...trails: (readonly string[])[]): string[] => [...new Set(trails.flat())];
const isSum = (e: Equation): boolean => used(e.row).every((i) => e.row[i] === 1);
const pair = (e: Equation): [number, number] | null => { const u = used(e.row); return u.length === 2 ? [u[0] ?? 0, u[1] ?? 0] : null; };
/** a is so much more than b, with a positive amount. */
const asLead = (e: Equation): { a: number; b: number; by: number } | null => {
  const p = pair(e);
  if (p === null || (e.row[p[0]] ?? 0) !== -(e.row[p[1]] ?? 0) || Math.abs(e.row[p[0]] ?? 0) !== 1 || e.value === 0) return null;
  const [up, down] = (e.row[p[0]] ?? 0) > 0 ? p : [p[1], p[0]];
  return e.value > 0 ? { a: up, b: down, by: e.value } : { a: down, b: up, by: -e.value };
};
/** a is so many times b. */
const asTimes = (e: Equation): { a: number; b: number; k: number } | null => {
  const p = pair(e);
  if (p === null || e.value !== 0) return null;
  const a = p.find((i) => Math.abs(e.row[i] ?? 0) === 1 && Math.abs(e.row[p[0] === i ? p[1] : p[0]] ?? 0) >= 1), b = p[0] === a ? p[1] : p[0];
  return a === undefined ? null : { a, b, k: Math.abs(e.row[b] ?? 0) };
};

/** The last unknown of an equation, worked out from the others. */
function last(e: Known, known: ReadonlyMap<number, Found>, names: readonly string[]): [number, Found] | null {
  const open = used(e.row).filter((i) => !known.has(i)), [j] = open;
  if (j === undefined || open.length > 1) return null;
  const c = e.row[j] ?? 1, rest = used(e.row).filter((i) => i !== j), get = (i: number): number => known.get(i)?.value ?? 0, value = (e.value - rest.reduce((s, i) => s + (e.row[i] ?? 0) * get(i), 0)) / c, trail = merged(...rest.map((i) => known.get(i)?.trail ?? []), e.trail), name = names[j] ?? '';
  const [i = 0] = rest, lead = asLead(e), times = asTimes(e);
  const sum = rest.length === 0 ? (e.how ?? (c === 1 ? say(value) : `${say(e.value)} ÷ ${say(c)} = ${say(value)}`))
    : lead !== null ? `${say(get(i))} ${lead.a === j ? '+' : '−'} ${say(lead.by)} = ${say(value)}`
      : times !== null ? (times.k === 1 ? say(value) : `${say(get(i))} ${times.a === j ? '×' : '÷'} ${say(times.k)} = ${say(value)}`)
        : isSum(e) ? `${say(e.value)} − ${rest.map((x) => say(get(x))).join(' − ')} = ${say(value)}`
          : `(${say(e.value)} − ${rest.map((x) => ((e.row[x] ?? 0) === 1 ? say(get(x)) : `${say(e.row[x] ?? 0)} × ${say(get(x))}`)).join(' − ')})${c === 1 ? '' : ` ÷ ${say(c)}`} = ${say(value)}`;
  return [j, { value, trail: [...trail, `${name} = ${sum}`] }];
}

/** One unknown out of two equations on the same two unknowns, or a third part out of a total and a pair. */
function together(e: Known, f: Known, names: readonly string[]): [number, Found] | null {
  const name = (i: number): string => names[i] ?? '', done = (j: number, value: number, line: string): [number, Found] => [j, { value, trail: [...merged(e.trail, f.trail), line] }];
  if (isSum(e) && isSum(f) && used(e.row).length === used(f.row).length + 1 && used(f.row).every((i) => e.row[i] === 1)) {
    const j = used(e.row).find((i) => f.row[i] === 0) ?? 0;
    return used(f.row).length < 2 ? null : done(j, e.value - f.value, `${name(j)} = ${say(e.value)} − ${say(f.value)} = ${say(e.value - f.value)}`);
  }
  if (String(pair(e)) !== String(pair(f)) || pair(e) === null) return null;
  const lead = asLead(f), times = asTimes(f);
  if (isSum(e) && lead !== null) return done(lead.a, (e.value + lead.by) / 2, `${name(lead.a)} = (${say(e.value)} + ${say(lead.by)}) ÷ 2 = ${say((e.value + lead.by) / 2)}`);
  if (isSum(e) && times !== null) { const one = e.value / (times.k + 1); return done(times.b, one, `${name(times.b)} 1 ส่วน ${name(times.a)} ${say(times.k)} ส่วน ส่วนละ ${say(e.value)} ÷ ${say(times.k + 1)} = ${say(one)}`); }
  const first = asLead(e);
  if (first !== null && times !== null && first.a === times.a && times.k > 1) { const one = first.by / (times.k - 1); return done(times.b, one, `${name(times.a)}มากกว่าอยู่ ${say(times.k - 1)} ส่วน คือ ${say(first.by)} ดังนั้น ${name(times.b)} = ${times.k === 2 ? say(one) : `${say(first.by)} ÷ ${say(times.k - 1)} = ${say(one)}`}`); }
  const [p, q] = pair(e) ?? [0, 0], [a, b, c, d] = [e.row[p] ?? 0, e.row[q] ?? 0, f.row[p] ?? 0, f.row[q] ?? 0];
  if ([a, b, c, d].every((x) => x > 0)) {
    const [j, more] = b === d && a > c ? [p, a - c] : a === c && b > d ? [q, b - d] : [-1, 0];
    if (j >= 0) { const gap = e.value - f.value; return done(j, gap / more, `เอาสองยอดลบกัน ${name(j)}${more === 1 ? ' =' : ` ${say(more)} ส่วน =`} ${say(e.value)} − ${say(f.value)} = ${say(gap)}${more === 1 ? '' : ` ดังนั้น ${name(j)} = ${say(gap / more)}`}`); }
  }
  if (lead !== null && a > 0 && b > 0) {
    const up = e.row[lead.a] ?? 0, all = a + b, left = e.value - up * lead.by;
    return done(lead.b, left / all, `แทน ${name(lead.a)} ด้วย ${name(lead.b)} + ${say(lead.by)} จะได้ ${name(lead.b)} = (${say(e.value)} − ${say(up * lead.by)}) ÷ ${say(all)} = ${say(left / all)}`);
  }
  return null;
}

/**
 * The steps a learner writes to reach the asked amount from the facts, or null when these steps do not reach it.
 * Asked is one unknown, or one unknown less another.
 */
export function derive(facts: readonly Equation[], asked: readonly number[], names: readonly string[]): Found | null {
  const known = new Map<number, Found>(), want = used(asked), pool: Known[] = facts.map((e) => ({ ...e, trail: [] }));
  const gap = (): Found | null => {
    const [p = 0, r = 0] = [want.find((i) => (asked[i] ?? 0) > 0), want.find((i) => (asked[i] ?? 0) < 0)], found: Found[] = [], same = (row: readonly number[]): boolean => row.every((v, i) => v === asked[i]), title = `${names[p] ?? ''} − ${names[r] ?? ''}`;
    for (const e of pool) for (const s of [1, -1]) {
      if (same(e.row.map((v) => v * s + 0))) found.push({ value: e.value * s, trail: [...e.trail, `${title} = ${e.how ?? say(e.value * s)}`] });
      for (const f of pool) for (const t of [1, -1]) if (e !== f && same(e.row.map((v, i) => v * s + (f.row[i] ?? 0) * t))) {
        const [x, y] = [e.value * s, f.value * t]; if (x > 0) found.push({ value: x + y, trail: [...merged(e.trail, f.trail), `${isSum(e) && isSum(f) ? 'เอาสองยอดลบกัน ' : ''}${title} = ${say(x)} ${y < 0 ? '−' : '+'} ${say(Math.abs(y))} = ${say(x + y)}`] });
      }
    }
    const [a, b] = [known.get(p), known.get(r)];
    if (a !== undefined && b !== undefined) found.push({ value: a.value - b.value, trail: [...merged(a.trail, b.trail), `${title} = ${say(a.value)} − ${say(b.value)} = ${say(a.value - b.value)}`] });
    return found.toSorted((x, y) => x.trail.length - y.trail.length)[0] ?? null;
  };
  for (let round = 0; round < 6; round++) {
    const done = want.length === 1 ? known.get(want[0] ?? 0) ?? null : gap();
    if (done !== null) return done;
    const learn = (got: [number, Found] | null): void => { if (got !== null && !known.has(got[0])) known.set(...got); };
    for (const e of [...pool]) learn(last(e, known, names));
    if (want.length === 1 && known.has(want[0] ?? 0)) continue;
    for (const e of [...pool]) {
      // A total with one part known leaves the sum of the other two.
      const open = used(e.row).filter((i) => !known.has(i)), shut = used(e.row).filter((i) => known.has(i));
      if (isSum(e) && open.length === 2 && shut.length > 0) {
        const value = e.value - shut.reduce((s, i) => s + (known.get(i)?.value ?? 0), 0), row = e.row.map((c, i) => (open.includes(i) ? c : 0));
        if (!pool.some((x) => String(x.row) === String(row))) pool.push({ row, value, trail: [...merged(...shut.map((i) => known.get(i)?.trail ?? [])), `${open.map((i) => names[i]).join(' + ')} = ${say(e.value)} − ${shut.map((i) => say(known.get(i)?.value ?? 0)).join(' − ')} = ${say(value)}`] });
      }
    }
    for (const e of [...pool]) for (const f of [...pool]) if (e !== f) learn(together(e, f, names));
  }
  return null;
}
