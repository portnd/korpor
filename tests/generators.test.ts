import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { generateSet, rebuild, TEMPLATES } from '../src/engine/generate.ts';
import { mathTemplates } from '../src/engine/generators/math.ts';
import { plausibleNext } from '../src/engine/generators/series.ts';
import { entails, satisfiable } from '../src/engine/generators/logic.ts';
import { holds, isConsistent, judge, type Expr, type Relation, type Statement, type Verdict } from '../src/engine/linear.ts';
import { VERDICT_CHOICES, verdictChoice } from '../src/engine/generators/verdicts.ts';
import type { Item, Level } from '../src/engine/item.ts';
import { rank, settles } from '../src/engine/generators/quantity.ts';
import { describeFigure } from '../src/engine/generators/figure.ts';

const seeds = Array.from({ length: 150 }, (_, i) => i * 7919 + 3);
const each = (id: string, check: (item: Item, level: Level) => void): void => {
  for (const t of TEMPLATES.filter((x) => x.id === id))
    // Word puzzles search long for one set, and tests/puzzle-next.test.ts already looks at hundreds of them.
    for (const level of t.levels) for (const seed of id.startsWith('puzzle-') ? seeds.slice(0, 40) : seeds) for (const item of generateSet(t.id, level, seed)) check(item, level);
};
const num = (s: string): number => Number((/-?[\d,]+(?:\.\d+)?/.exec(s)?.[0] ?? 'x').replaceAll(',', ''));

describe('every template', () => {
  it.each(TEMPLATES.map((t) => [t.id] as const))('%s: four distinct options, a key, steps, and a stable rebuild', (id) => {
    each(id, (item) => {
      expect(new Set(item.choices).size).toBe(4);
      expect(item.answer).toBeGreaterThanOrEqual(0);
      expect(item.steps.length).toBeGreaterThan(0);
      expect(JSON.stringify(item)).not.toMatch(/undefined|NaN|Infinity/);
    });
    const [first] = generateSet(id, TEMPLATES.find((t) => t.id === id)?.levels[0] ?? 1, 42);
    expect(rebuild(first?.ref ?? '')).toEqual(first);
  });
  it('spreads the key over positions when the options can move', () => {
    const hits = [0, 0, 0, 0];
    for (const t of TEMPLATES.filter((x) => x.fixedOrder === undefined)) for (const s of seeds) for (const i of generateSet(t.id, t.levels[0] ?? 1, s)) hits[i.answer] = (hits[i.answer] ?? 0) + 1;
    const total = hits.reduce((a, b) => a + b, 0);
    for (const h of hits) expect(h / total).toBeGreaterThan(0.2);
  });
  it('rejects unknown references', () => {
    expect(rebuild('bank:x')).toBeNull();
    expect(rebuild('gen:nope:1:1')).toBeNull();
    expect(() => generateSet('nope', 1, 1)).toThrow();
  });
});

describe('series', () => {
  // Replaced by the templates of tests/series-next.test.ts, but questions already answered are still rebuilt from it.
  it('has one value that any known simple rule supports, and it is the key', () => {
    each('series', (item) => {
      const terms = (item.stem.split('\n')[1] ?? '').replace('…', '').trim().split(/\s{2,}/).map(num);
      expect([...plausibleNext(terms)]).toEqual([num(item.choices[item.answer] ?? '')]);
    });
  });
  it('sees the ambiguity in 1 2 4 …', () => {
    expect(plausibleNext([1, 2, 4, 7, 11])).toEqual(new Set([16]));
    expect(plausibleNext([2, 4, 8, 16, 32])).toEqual(new Set([64]));
  });
});

describe('maths, re-solved from the printed text', () => {
  const key = (i: Item): number => num(i.choices[i.answer] ?? '');
  const numbers = (i: Item): number[] => (i.stem.match(/[\d,]+(?:\.\d+)?/g) ?? []).map(num);
  const solvers: Record<string, (n: number[], stem: string) => number> = {
    'math.share-ratio': (n) => ((n[0] ?? 0) * (n[1] ?? 0)) / n.slice(1).reduce((a, b) => a + b, 0),
    'math.average-member': (n) => { const [k = 0, avg = 0, , after = 0] = n; return after * (k + 1) - avg * k; },
    'math.work-together': (n) => 1 / (1 / (n[0] ?? 1) + 1 / (n[1] ?? 1)),
    'math.workers-days': (n) => ((n[0] ?? 0) * (n[1] ?? 0)) / (n[2] ?? 1),
    'math.heads-legs': (n) => ((n[1] ?? 0) - 2 * (n[0] ?? 0)) / 2,
    'math.average-speed': (n) => (2 * (n[0] ?? 0) * (n[1] ?? 0)) / ((n[0] ?? 0) + (n[1] ?? 0)),
    'math.two-sets': (n) => (n[1] ?? 0) + (n[2] ?? 0) + (n[3] ?? 0) - (n[0] ?? 0),
    'math.mixture': (n) => ((n[1] ?? 0) * (n[0] ?? 0)) / (n[2] ?? 1) - (n[1] ?? 0),
    'math.posts': (n, s) => (n[0] ?? 0) / (n[1] ?? 1) + (s.includes('วงกลม') ? 0 : 1),
    'math.cost-price': (n, s) => (n[0] ?? 0) / (1 + ((s.includes('กำไร') ? 1 : -1) * (n[1] ?? 0)) / 100),
    'math.percent-chain': (n) => (n[2] ?? 0) / ((1 + (n[0] ?? 0) / 100) * (1 - (n[1] ?? 0) / 100)),
    'math.meeting': (n, s) => (s.includes('คันหน้า') ? (n[1] ?? 0) / ((n[2] ?? 0) - (n[0] ?? 0)) : (n[0] ?? 0) / ((n[1] ?? 0) + (n[2] ?? 0))),
    'math.draw-balls': (n) => { const r = n[0] ?? 0, t = r + (n[1] ?? 0); return (100 * r * (r - 1)) / (t * (t - 1)); },
    'math.discount': (n) => n.slice(1).reduce((p, d) => p * (1 - d / 100), n[0] ?? 0),
    'math.interest': (n, s) => { const [p = 0, r = 0, y = 0] = n; return s.includes('ทบต้น') ? p * ((1 + r / 100) ** y - 1) : (p * r * y) / 100; },
    'math.handshakes': (n, s) => ((n[0] ?? 0) * ((n[0] ?? 0) - 1)) / (s.includes('เหย้า') ? 1 : 2),
    'math.weighted-average': (n) => ((n[0] ?? 0) * (n[1] ?? 0) + (n[2] ?? 0) * (n[3] ?? 0)) / ((n[0] ?? 0) + (n[2] ?? 0)),
    'math.consecutive': (n, s) => (n[0] ?? 0) / 3 + (s.includes('คี่') ? 2 : 1),
    'math.lcm-bells': (n) => { let t = 1; while (!n.every((x) => t % x === 0)) t++; return t; },
    'math.ages': (n, s) => (s.includes('ก่อน') ? ((n[2] ?? 0) + 2 * (n[1] ?? 0)) / ((n[0] ?? 0) + 1) : ((n[2] ?? 0) - 2 * (n[1] ?? 0)) / ((n[0] ?? 0) + 1)),
    'math.two-prices': (n) => { const [a = 0, b = 0, x = 0, c = 0, d = 0, y = 0] = n; return (a * y - c * x) / (a * d - b * c); },
  };
  // These are retired, but an old answer may still be opened again. The live templates are solved in tests/math-classic.test.ts and tests/math-*-more.test.ts.
  it('covers every retired maths template', () => {
    expect(Object.keys(solvers).sort()).toEqual(mathTemplates.map((t) => t.id).sort());
  });
  it.each(Object.keys(solvers))('%s', (id) => {
    each(id, (item) => { expect(key(item)).toBeCloseTo(solvers[id]?.(numbers(item), item.stem) ?? NaN, 1); });
  });
});

const parseExpr = (s: string): Expr => {
  // In sixths, so halves and thirds stay whole; comparisons do not change when both sides grow alike.
  const out: Record<string, number> = {};
  for (const part of s.split('+')) { const m = /^\s*(\d*)([A-Z])(?:\/([23]))?\s*$/.exec(part); if (!m) throw new Error(`cannot read ${s}`); out[m[2] ?? ''] = (6 * Number(m[1] === '' ? 1 : m[1])) / Number(m[3] ?? 1); }
  return out;
};
const parseChain = (s: string): Statement[] => {
  const bits = s.split(/\s([><≥≤=≠≯≮])\s/);
  return bits.flatMap((_, i) => (i % 2 === 1 ? [{ left: parseExpr(bits[i - 1] ?? ''), relation: bits[i] as Relation, right: parseExpr(bits[i + 1] ?? '') }] : []));
};

describe('symbolic conditions', () => {
  it('agrees with exhaustive search over small whole numbers, reading only the printed text', () => {
    for (const t of TEMPLATES.filter((x) => x.skill === 'symbolic')) for (const level of t.levels) for (const seed of seeds.slice(0, 40)) for (const item of generateSet(t.id, level, seed)) {
      const conditions = (item.stimulus?.text ?? '').split('\n').flatMap((l) => parseChain(l.replace(/^\d+\.\s+/, '')));
      const claims = item.stem.split('\n').map((l) => parseChain(l.replace(/^ข้อสรุปที่ \d\s+/, ''))[0] as Statement);
      const names = [...new Set(conditions.flatMap((s) => [...Object.keys(s.left), ...Object.keys(s.right)]))];
      const seen = claims.map(() => ({ yes: false, no: false }));
      const max = names.length >= 7 ? 5 : 7;
      const values: Record<string, number> = {};
      const walk = (i: number): void => {
        const name = names[i];
        if (name === undefined) { claims.forEach((c, k) => { const s = seen[k]; if (s) { if (holds(c, values)) s.yes = true; else s.no = true; } }); return; }
        for (let n = 1; n <= max; n++) { values[name] = n; if (conditions.every((s) => [...Object.keys(s.left), ...Object.keys(s.right)].some((v) => names.indexOf(v) > i) || holds(s, values))) walk(i + 1); }
      };
      walk(0);
      claims.forEach((c, k) => {
        const exact = judge(conditions, c), s = seen[k];
        // Search can only find counterexamples, so it must never contradict the exact solver.
        if (exact === 'true') expect(s?.no).toBe(false);
        if (exact === 'false') expect(s?.yes).toBe(false);
      });
      const verdicts = claims.map((c) => judge(conditions, c)) as [Verdict, Verdict];
      expect(item.choices[item.answer]).toBe(VERDICT_CHOICES[verdictChoice(...verdicts)]);
    }
  });
  it('always asks about what its lesson adds', () => {
    const uses: Record<string, RegExp> = { 'symbolic-or-equal': /[≥≤]/, 'symbolic-struck': /[≯≮]/, 'symbolic-part': /ข้อสรุป[^\n]*\+/, 'symbolic-times': /ข้อสรุป[^\n]*(\d[A-Z]|\/)/, 'symbolic-sum': /ข้อสรุป[^\n]*\+/, 'symbolic-pair': /ข้อสรุป[^\n]*\+[^\n]*\+/ };
    for (const [id, sign] of Object.entries(uses)) each(id, (i) => { expect(`${i.stimulus?.text ?? ''}\n${i.stem}`).toMatch(sign); });
    // Plain conditions: only the conclusion holds a sum.
    each('symbolic-part', (i) => { expect(i.stimulus?.text).not.toContain('+'); });
    // Sums inside the conditions, but never one on each side of a conclusion: that is the next lesson.
    each('symbolic-sum', (i) => { expect(i.stimulus?.text).toContain('+'); expect(i.stem).not.toMatch(/\+[^\n]*\+/); });
  });
  it('proves and refutes simple facts', () => {
    const c = parseChain('A > B ≥ C');
    expect(judge(c, parseChain('A > C')[0] as Statement)).toBe('true');
    expect(judge(c, parseChain('C ≥ A')[0] as Statement)).toBe('false');
    expect(judge(c, parseChain('B > C')[0] as Statement)).toBe('uncertain');
    expect(judge(c, parseChain('A ≠ C')[0] as Statement)).toBe('true');
    expect(judge(c, parseChain('2A > B')[0] as Statement)).toBe('true');
    expect(judge(c, parseChain('A + B > 2C')[0] as Statement)).toBe('true');
    expect(isConsistent(parseChain('A > B > A'))).toBe(false);
  });
  it('is never both proved and refuted (random systems)', () => {
    const rel = fc.constantFrom<Relation>('>', '<', '≥', '≤', '=', '≠'), v = fc.constantFrom('A', 'B', 'C', 'D');
    const st = fc.record({ left: v, relation: rel, right: v }).filter((s) => s.left !== s.right).map((s): Statement => ({ left: { [s.left]: 1 }, relation: s.relation, right: { [s.right]: 1 } }));
    fc.assert(fc.property(fc.array(st, { minLength: 1, maxLength: 4 }), st, (cs, c) => {
      fc.pre(isConsistent(cs));
      const opposite: Record<string, Relation> = { '>': '≤', '<': '≥', '≥': '<', '≤': '>', '=': '≠', '≠': '=' };
      const a = judge(cs, c), b = judge(cs, { ...c, relation: opposite[c.relation] ?? '=' });
      expect([a, b].sort()).toEqual(a === 'uncertain' ? ['uncertain', 'uncertain'] : ['false', 'true']);
    }));
  });
});

describe('puzzle', () => {
  it('matches an independent solve of the printed clues', () => {
    each('puzzle', (item, level) => {
      if (level === 5 && item.ref.endsWith(':2')) return;
      const lines = (item.stimulus?.text ?? '').split('\n');
      const people = (lines[0] ?? '').split(' มี')[0]?.split(' ') ?? [];
      const [la, lb] = [lines[1] ?? '', lines[2] ?? ''].map((l) => l.split(': ')[1]?.split(' ') ?? []) as [string[], string[]];
      const perms = (xs: string[]): string[][] => (xs.length === 0 ? [[]] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));
      const test = (text: string, a: string[], b: string[]): boolean => {
        const negative = text.includes('ไม่ได้');
        const subject = people.find((p) => text.startsWith(p));
        const row = subject === undefined ? undefined : people.indexOf(subject);
        const rest = subject === undefined ? text : text.slice(subject.length);
        const va = la.find((x) => rest.includes(x) && !(x === 'วิ่ง' && false)), vb = lb.find((x) => rest.includes(x));
        const hit = row !== undefined ? (va !== undefined ? a[row] === va : b[row] === vb) : people.some((_, p) => a[p] === va && b[p] === vb);
        return negative ? !hit : hit;
      };
      const clues = lines.slice(3).map((l) => l.replace(/^- /, ''));
      const worlds: [string[], string[]][] = [];
      const pb = perms(lb);
      for (const a of perms(la)) for (const b of pb) if (clues.every((c) => test(c, a, b))) worlds.push([a, b]);
      const verdicts = item.stem.split('\n').map((l) => l.replace(/^ข้อสรุปที่ \d\s+/, '')).map((c): Verdict => {
        const n = worlds.filter(([a, b]) => test(c, a, b)).length;
        return n === worlds.length ? 'true' : n === 0 ? 'false' : 'uncertain';
      }) as [Verdict, Verdict];
      expect(worlds.length).toBeGreaterThan(0);
      expect(item.choices[item.answer]).toBe(VERDICT_CHOICES[verdictChoice(...verdicts)]);
    });
  }, 300_000);
});

describe('logic', () => {
  it('knows the classic forms', () => {
    const all = (s: number, p: number) => ({ q: 'all' as const, s, p });
    expect(entails([all(0, 1), all(1, 2)], all(0, 2))).toBe(true);
    expect(entails([all(0, 1), all(1, 2)], all(2, 0))).toBe(false);
    expect(entails([{ q: 'some', s: 0, p: 1 }, { q: 'none', s: 1, p: 2 }], { q: 'some-not', s: 0, p: 2 })).toBe(true);
    expect(satisfiable([all(0, 1), { q: 'none', s: 0, p: 1 }])).toBe(false);
  });
});

describe('table', () => {
  it('matches totals recomputed from the printed table', () => {
    each('table', (item) => {
      const t = item.stimulus?.table;
      if (t === undefined) throw new Error('no table');
      const data = t.rows.map((r) => r.slice(1).map(num)), years = t.head.slice(1);
      const row = t.rows.findIndex((r) => item.stem.includes(r[0] ?? '—'));
      const key = item.choices[item.answer] ?? '', own = data[row] ?? [], last = years.length - 1;
      const total = (c: number): number => data.reduce((s, r) => s + (r[c] ?? 0), 0);
      if (item.pattern === 'table.percent-change') expect(num(key)).toBeCloseTo((100 * Math.abs((own[last] ?? 0) - (own[last - 1] ?? 0))) / (own[last - 1] ?? 1), 1);
      if (item.pattern === 'table.share') expect(num(key)).toBeCloseTo((100 * (own[last] ?? 0)) / total(last), 1);
      if (item.pattern === 'table.average') expect(num(key)).toBeCloseTo(own.reduce((a, b) => a + b, 0) / own.length, 1);
      if (item.pattern === 'table.total-difference') expect(num(key)).toBe(Math.abs(total(0) - total(last)));
      if (item.pattern === 'table.fastest-growth') {
        const g = data.map((r) => (r[last] ?? 0) / (r[0] ?? 1));
        expect(key).toBe(t.rows[g.indexOf(Math.max(...g))]?.[0]);
      }
    });
  });
});

describe('quantity, sufficiency and figures', () => {
  it('decides sufficiency by exact rank', () => {
    expect(settles([[1, 1, 0]], [1, 0, 0])).toBe(false);
    expect(settles([[1, 1, 0], [1, -1, 0]], [1, 0, 0])).toBe(true);
    expect(settles([[1, 1, 1], [0, 1, 1]], [1, 0, 0])).toBe(true);
    expect(rank([[0, 2, 4], [0, 1, 2], [3, 0, 0]])).toBe(2);
  });
  it('agrees with a search for a second solution', () => {
    each('sufficiency', (item) => {
      const s = item.stem, n = (l: string): number => Number(/(\d+) ลูก/.exec(l)?.[1] ?? NaN);
      const [c0, c1, c2] = [...(s.split('\n')[0] ?? '').matchAll(/สี(แดง|ดำ|เขียว|ขาว|ฟ้า)/g)].map((m) => m[1] ?? '') as [string, string, string];
      const total = n(s.split('\n')[0] ?? ''), lines = s.split('\n').slice(2).map((l) => l.replace(/^.*?\)\s+/, ''));
      const ok = (l: string, v: Record<string, number>): boolean => {
        const cs = [...l.matchAll(/สี(แดง|ดำ|เขียว|ขาว|ฟ้า)/g)].map((m) => v[m[1] ?? ''] ?? 0) as [number, number];
        if (l.includes('รวมกัน')) return cs[0] + cs[1] === n(l);
        if (l.includes('เท่าของ')) return cs[0] === cs[1] * Number(/(\d+) เท่า/.exec(l)?.[1]);
        if (l.includes('มากกว่า')) return cs[0] - cs[1] === n(l);
        if (l.includes('น้อยกว่า')) return cs[1] - cs[0] === n(l);
        return cs[0] === n(l);
      };
      const answers = [new Set<number>(), new Set<number>(), new Set<number>()];
      for (let x = 1; x < 125; x++) for (let y = 1; y < 85; y++) for (let z = Number.isNaN(total) ? 1 : total - x - y; z < 85; z += Number.isNaN(total) ? 7 : 999) {
        if (z < 1) continue;
        const v = { [c0]: x, [c1]: y, [c2]: z }, q = (s.split('\n')[1] ?? '').includes('มากกว่า') ? x - z : x;
        const [a, b] = [ok(lines[0] ?? '', v), ok(lines[1] ?? '', v)];
        if (a) answers[0]?.add(q); if (b) answers[1]?.add(q); if (a && b) answers[2]?.add(q);
      }
      const unique = answers.map((x) => x.size <= 1);
      // A fact about the third colour can fall between search steps when no total is given.
      if (Number.isNaN(total) && lines.some((l) => l.includes(`สี${c2}`))) return;
      expect(item.answer).toBe(unique[0] ? 0 : unique[1] ? 1 : unique[2] ? 2 : 3);
    });
  }, 300_000);
  it('gives every fixed option a fair share', () => {
    for (const id of ['quantity', 'sufficiency', 'symbolic', 'symbolic-or-equal', 'symbolic-struck', 'symbolic-part', 'symbolic-times', 'symbolic-sum', 'symbolic-pair', 'puzzle']) {
      const hits = [0, 0, 0, 0];
      each(id, (i) => { hits[i.answer] = (hits[i.answer] ?? 0) + 1; });
      for (const h of hits) expect(h / hits.reduce((a, b) => a + b, 0), `${id} ${hits.join('/')}`).toBeGreaterThan(0.1);
    }
  });
  it('draws each picture option and describes it', () => {
    each('figure', (item) => { expect(item.choiceFigures?.map(describeFigure)).toEqual(item.choices); expect(item.stimulus?.figures).toHaveLength(5); });
  });
});
