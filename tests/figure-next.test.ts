import { createHash } from 'node:crypto';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { generateSet, questionKey, rebuild, TEMPLATES } from '../src/engine/generate.ts';
import { changes, codeOf, nexts, together } from '../src/engine/generators/figure-next.ts';
import { tellFigure, tellFigures } from '../src/engine/generators/figure-words.ts';
import type { Figure, Item, Level } from '../src/engine/item.ts';
import { createRng } from '../src/engine/rng.ts';
import { drawGenerated, drawRound } from '../src/engine/units.ts';
import { StimulusView } from '../src/ui/Question.tsx';

const SEEDS = Array.from({ length: 400 }, (_, i) => i * 5501 + 19);
const TWO = ['count-fill', 'count-shape', 'count-turn', 'fill-turn', 'fill-shape'];
const rows = (id: string): { id: string; level: Level; patterns: string[] }[] => [{ id, level: 1, patterns: ['count', 'shape', 'fill', 'turn'] }, { id, level: 2, patterns: TWO }, { id, level: 3, patterns: TWO }, { id, level: 4, patterns: ['count-fill-shape', 'count-fill-turn'] }];
const PLAN = [...rows('figure-2'), ...rows('figure-3'), { id: 'figure-pair', level: 2 as Level, patterns: ['pair-one', 'pair-two'] }];
const items = (id: string, level: Level): Item[] => SEEDS.flatMap((s) => generateSet(id, level, s));
const rowOf = (i: Item): Figure[] => i.stimulus?.figures ?? [], choicesOf = (i: Item): Figure[] => i.choiceFigures ?? [];

// ---------- a second solver: writes out every row that a simple rule makes and sees which ones match the pictures ----------

/** What the eye gets: turning a full circle changes nothing, a full square looks the same every 90 degrees. */
interface Look { shape: string; count: number; fill: string; way: number }
const look = (g: Figure): Look => ({ shape: g.shape, count: g.count, fill: g.fill, way: g.fill !== 'half' && g.shape === 'circle' ? 0 : g.fill !== 'half' && g.shape === 'square' ? g.turn % 90 : g.turn });
/** Where the dark half lies belongs to the filling when the row mixes full, empty and half-dark shapes. */
const joined = (l: Look): Look => ({ ...l, fill: l.fill === 'half' ? `half ${String(l.way)}` : l.fill, way: 0 });
type Quality = keyof Look;
const QUALITIES: readonly Quality[] = ['shape', 'count', 'fill', 'way'];
function follow<T extends string | number>(row: readonly T[], quality: Quality): Set<T> {
  const out = new Set<T>(), n = row.length, first = row[0];
  for (let p = 1; p < n; p++) { const block = row.slice(0, p), made = Array.from({ length: n + 1 }, (_, i) => block[i % p] as T); if (String(made.slice(0, n)) === String(row)) out.add(made[n] as T); }
  if (typeof first !== 'number') return out;
  const wrap = (v: number): number => (quality === 'way' ? ((v % 360) + 360) % 360 : v), steps = quality === 'way' ? [0, 45, 90, 135, 180, -135, -90, -45] : [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5], change = (made: number[]): void => { if (String(made.slice(0, n)) === String(row)) out.add(made[n] as T); };
  for (const a of steps) for (const b of steps) {
    // One step and the other in turn; with a = b the same step every time.
    const by: number[] = [first], grow: number[] = [first];
    for (let i = 0; i < n; i++) { by.push(wrap((by[i] ?? 0) + (i % 2 === 0 ? a : b))); grow.push(wrap((grow[i] ?? 0) + a + b * i)); }
    if (a === b || n >= 4) change(by);
    if (n >= 4) change(grow);
    // Turned over along one line and then along another, in turn.
    if (quality === 'way' && n >= 4) { const over: number[] = [first]; for (let i = 0; i < n; i++) over.push(wrap((i % 2 === 0 ? a : b) - (over[i] ?? 0))); change(over); }
    if (n >= 5) for (const c of steps) { const three: number[] = [first]; for (let i = 0; i < n; i++) three.push(wrap((three[i] ?? 0) + ([a, b, c][i % 3] ?? 0))); change(three); }
  }
  return out;
}
/** The same for a pair: what the third picture may become. */
function become(a: Look, b: Look, c: Look, quality: Quality): Set<string | number> {
  const [x, y, z] = [a[quality], b[quality], c[quality]];
  if (x === y) return new Set([z]);
  const out = new Set<string | number>([y]);
  if (typeof x === 'number' && typeof y === 'number' && typeof z === 'number') {
    if (quality === 'count') { out.add(z + y - x); if ((z * y) % x === 0) out.add((z * y) / x); }
    else {
      out.add((z + y - x + 720) % 360);
      // Turned over along each of the lines through the middle that takes the first to the second, and half round when the two look opposite.
      const over = (line: number, v: number): number => (2 * line - v + 1440) % 360;
      for (let line = 0; line < 180; line += 22.5) if (over(line, x) === y) out.add(over(line, z));
      if (over(0, x) === y || over(90, x) === y || (x + 180) % 360 === y) out.add((z + 180) % 360);
    }
  }
  return out;
}
/** Where a drawn shape faces, in degrees from straight up: the tip of an arrow at the top, the corner of an L at the bottom left, the dark half on the left. */
const FACE: Readonly<Record<string, number>> = { arrow: 0, ell: 225 }, facing = (g: Figure): Look => { const l = look(g); return { ...l, way: (l.way + (FACE[g.shape] ?? 270)) % 360 }; };
/** Would this picture, put at the end, finish a pattern of two qualities read together that the key breaks? */
function pairs(row: readonly Look[], next: Look, p: Quality, q: Quality): boolean {
  const all = [...row, next], size = (k: Quality): number => new Set(row.map((l) => l[k])).size, both = new Set(all.map((l) => `${String(l[p])} ${String(l[q])}`)).size;
  if (size(p) < 2 || size(q) < 2) return false;
  // Every value of one with every value of the other, none twice; at most one place is left open after this picture.
  if (new Set(all.map((l) => l[p])).size === size(p) && new Set(all.map((l) => l[q])).size === size(q) && both === all.length && size(p) * size(q) - both <= 1) return true;
  // The same value of one always comes with the same value of the other.
  return [p, q].some((k) => size(k) < row.length && row.some((l) => l[k] === next[k]) && new Set(all.map((l) => l[k])).size === both);
}
function solve(item: Item): number[] {
  const sides = item.pattern === 'figure.fill' || (item.pattern === 'figure.pair-one' && new Set(rowOf(item).map((g) => g.fill)).size > 1 && rowOf(item).every((g) => ['circle', 'square'].includes(g.shape)));
  const pair = item.stimulus?.pair === true, see = (g: Figure): Look => (sides ? joined(look(g)) : pair ? facing(g) : look(g)), row = rowOf(item).map(see), [a, b, c] = row;
  if (a === undefined || b === undefined || c === undefined) throw new Error('no row');
  const ways = QUALITIES.map((q): [Quality, Set<string | number>] => [q, pair ? become(a, b, c, q) : follow(row.map((l) => l[q]), q)]);
  // Copied as it lies on the paper, whatever way that makes the third shape face.
  if (pair && !sides) for (const g of choicesOf(item)) if (g.turn === rowOf(item)[1]?.turn && a.way !== b.way) ways.find(([q]) => q === 'way')?.[1].add(see(g).way);
  const looks = choicesOf(item).map(see), fits = (l: Look, but: readonly Quality[]): boolean => ways.every(([q, set]) => but.includes(q) || set.has(l[q]));
  const alone = looks.flatMap((l, i) => (fits(l, []) ? [i] : [])), [k] = alone, right = looks[k ?? 0];
  if (pair || sides || alone.length !== 1 || right === undefined) return alone;
  // Then two qualities read together, the others still by their own rules.
  const rival = looks.flatMap((l, i) => (i !== k && QUALITIES.some((p, x) => QUALITIES.slice(x + 1).some((q) => (l[p] !== right[p] || l[q] !== right[q]) && fits(l, [p, q]) && pairs(row, l, p, q))) ? [i] : []));
  return [...alone, ...rival];
}

/** The quality whose printed rule takes the most work; of two alike the turn, then the count, then the filling. */
function hardest(i: Item): Quality {
  const work = (step: string): number => (/สลับกัน รูปต่อไป|ทีละ 4/.test(step) ? 3 : /ทีละ 3|ซ้ำกัน 2 รูป/.test(step) ? 2 : 1), NAMES: readonly (readonly [string, Quality])[] = [['ดูการหมุน', 'way'], ['ดูจำนวน', 'count'], ['ดูการระบาย', 'fill'], ['ดูรูปทรง', 'shape']];
  return NAMES.flatMap(([name, q]) => { const step = i.steps.find((s) => s.startsWith(name)); return step === undefined ? [] : [{ q, work: work(step) }]; }).reduce((x, y) => (y.work > x.work ? y : x)).q;
}
/** How often a trick finds the key when it leaves these choices open and one of them is taken blindly. */
const luck = (open: readonly boolean[], answer: number): number => (open[answer] === true ? 1 / open.filter(Boolean).length : 0);

describe.each(PLAN)('$id level $level', ({ id, level, patterns }) => {
  it('has one picture that a rule can give, and it is the key', () => {
    for (const i of items(id, level)) {
      expect(solve(i), `${i.ref} ${rowOf(i).map(tellFigure).join(' | ')} => ${i.choices.join(' | ')}`).toEqual([i.answer]);
      expect(rowOf(i).length).toBeGreaterThanOrEqual(id === 'figure-pair' ? 3 : 4); expect(rowOf(i).length).toBeLessThanOrEqual(6);
    }
  });

  it('shows four pictures that look different, and turns only what shows a turn', () => {
    for (const i of items(id, level)) {
      expect(new Set(choicesOf(i).map((g) => JSON.stringify(look(g)))).size, i.ref).toBe(4); expect(tellFigures(choicesOf(i), rowOf(i))).toEqual(i.choices);
      for (const g of [...rowOf(i), ...choicesOf(i)]) {
        expect(g.count).toBeGreaterThanOrEqual(1); expect(g.count).toBeLessThanOrEqual(6); expect(g.turn % 45).toBe(0); expect(g.turn).toBeGreaterThanOrEqual(0); expect(g.turn).toBeLessThan(360);
        if (g.turn !== 0) expect(g.shape === 'arrow' || g.shape === 'ell' || (g.fill === 'half' && (g.shape === 'circle' || g.shape === 'square')), `${i.ref} ${JSON.stringify(g)}`).toBe(true);
      }
    }
  });

  it('needs every rule, or on level 4 at least the hardest: without it two choices are left', () => {
    for (const i of items(id, level)) {
      const sides = i.pattern === 'figure.fill' || i.pattern === 'figure.pair-one', all = choicesOf(i).map(look), key = all[i.answer], moving = QUALITIES.filter((q) => new Set(rowOf(i).map((g) => look(g)[q])).size > 1);
      if (key === undefined) throw new Error('no key');
      if (sides || moving.length < 2 || i.stimulus?.pair === true) continue;
      // Two qualities that always change together would be one rule.
      const row = rowOf(i).map(look), kinds = (...of: Quality[]): number => new Set(row.map((l) => of.map((o) => String(l[o])).join(' '))).size;
      for (const [x, q] of moving.entries()) for (const o of moving.slice(x + 1)) expect(kinds(q, o) < row.length && kinds(q) === kinds(q, o) && kinds(o) === kinds(q, o), `${i.ref} ${q} ${o}`).toBe(false);
      if (level > 2) for (let p = 1; p < row.length; p++) expect(row.every((l, x) => x < p || JSON.stringify(l) === JSON.stringify(row[x - p])), `${i.ref} comes round after ${String(p)}`).toBe(false);
      const needed = moving.filter((q) => all.filter((l) => QUALITIES.every((o) => o === q || l[o] === key[o])).length >= 2);
      if (level < 4) expect(needed, i.ref).toEqual(moving); else { expect([1, 3], i.ref).toContain(needed.length); expect(needed, i.ref).toContain(hardest(i)); }
    }
  });

  it('draws only what can be told apart on a phone and worked out in a minute', () => {
    for (const i of items(id, level)) {
      for (const g of [...rowOf(i), ...choicesOf(i)]) expect(g.turn % 90 === 0 || g.shape === 'arrow' || g.count <= (g.shape === 'ell' && id !== 'figure-2' ? 1 : 2), `${i.ref} ${tellFigure(g)}`).toBe(true);
      const steps = i.steps.join('\n'); if (/หมุน\S+ \d+ องศา แล้ว.*สลับกัน/.test(steps)) expect(steps, i.ref).not.toMatch(/วนซ้ำทีละ [34]/);
      expect((steps.match(/วนซ้ำทีละ [34]|แล้ว(?:เพิ่ม|ลด) \d+ สลับกัน|องศา แล้ว.*สลับกัน/g) ?? []).length, i.ref).toBeLessThanOrEqual(2);
    }
  });

  it('makes every pattern in many different questions and gives nothing away', () => {
    const seen = new Map<string, { n: number; keys: Set<string>; ranks: number[]; common: number; places: number[] }>();
    for (let s = 1; s <= patterns.length * 460; s++) for (const i of generateSet(id, level, s * 29 + 2)) {
      const r = seen.get(i.pattern) ?? { n: 0, keys: new Set<string>(), ranks: [0, 0, 0, 0], common: 0, places: [0, 0, 0, 0] }; seen.set(i.pattern, r);
      if (r.n === 300) continue;
      r.n += 1; r.keys.add(questionKey(i)); r.places[i.answer] = (r.places[i.answer] ?? 0) + 1;
      const all = choicesOf(i).map(look), key = all[i.answer], counts = all.map((l) => l.count);
      if (key === undefined) throw new Error('no key');
      if (new Set(counts).size === 4) { const k = counts.filter((c) => c < key.count).length; r.ranks[k] = (r.ranks[k] ?? 0) + 1; }
      // Somebody who picks the picture most like the others, without looking at the row.
      const like = all.map((l) => QUALITIES.reduce((sum, q) => sum + all.filter((o) => o[q] === l[q]).length, 0)), best = Math.max(...like);
      if (like[i.answer] === best) r.common += 1 / like.filter((x) => x === best).length;
    }
    expect([...seen.keys()].sort()).toEqual(patterns.map((p) => `figure.${p}`).sort());
    for (const [p, r] of seen) {
      expect(r.n, p).toBe(300); expect(r.keys.size, p).toBeGreaterThan(200); if (level < 4) expect(r.common / r.n, `${p} most alike`).toBeLessThan(0.4); expect(Math.max(...r.places) / r.n, p).toBeLessThan(0.4);
      const ranked = r.ranks.reduce((a, b) => a + b, 0); if (ranked > 60) expect(Math.max(...r.ranks) / ranked, `${p} ${r.ranks.join('/')}`).toBeLessThan(0.4);
    }
  });

  it('says for each wrong picture what it needs and what it has, and gives steps to redo', () => {
    for (const i of items(id, level)) {
      const why = (i.why ?? []).filter((_, n) => n !== i.answer), text = [i.stem, ...i.choices, ...why, ...i.steps, i.trap ?? ''].join('\n');
      expect(why).toHaveLength(3); expect(new Set(why).size, `${i.ref} ${why.join(' | ')}`).toBe(3);
      for (const w of why) { expect(w, i.ref).toMatch(/ต้อง.+ ข้อนี้/); expect(w.length, w).toBeLessThan(330); }
      expect(i.steps.length).toBeGreaterThanOrEqual(3); expect(i.steps.length).toBeLessThanOrEqual(5); expect(i.steps.at(-1)).toContain(i.choices[i.answer] ?? '-');
      expect(text, i.ref).not.toMatch(/undefined|NaN|[–—°]|ทำการ| {2}/);
    }
  });

  it('calls the turning line by one name and one half-filling by one name', () => {
    for (const i of items(id, level)) {
      const text = [...i.choices, ...i.steps, ...(i.why ?? []), i.trap ?? ''].join('\n'), all = [...rowOf(i), ...choicesOf(i)];
      expect(text, i.ref).not.toContain('ทิศทาง');
      if (all.some((g) => g.fill === 'half' && (g.shape === 'arrow' || g.shape === 'ell'))) expect(text, i.ref).not.toMatch(/ทึบครึ่ง(?:ซ้าย|ขวา|บน|ล่าง)/);
      else if (i.pattern === 'figure.fill') for (const g of choicesOf(i)) if (g.fill === 'half') expect(tellFigure(g)).toMatch(/ทึบครึ่ง(?:ซ้าย|ขวา|บน|ล่าง)/);
    }
  });

  it('is the same question for the same seed', () => { for (const i of items(id, level).slice(0, 20)) expect(rebuild(i.ref)).toEqual(i); });
});

const fig = (shape: Figure['shape'], count = 1, fill: Figure['fill'] = 'solid', turn = 0): Figure => ({ shape, count, fill, turn });
/** How far each choice is from the other three: all that can be seen without looking at the row. */
const places = (all: readonly Look[]): string[] => all.map((l) => all.map((o) => QUALITIES.filter((q) => l[q] !== o[q]).length).sort().join(''));
describe('level 4 does not reward a trick', () => {
  it.each(['figure.count-fill-shape', 'figure.count-fill-turn'])('%s: no way of judging by looks finds the key more than 40 times in 100, and leaving out the hardest rule at most 60', (pattern) => {
    let n = 0, alike = 0, apart = 0, votes = 0, skipped = 0;
    const layouts = new Map<string, { size: Map<string, number>; key: Map<string, number> }>();
    for (let s = 1; n < 600; s++) for (const i of generateSet('figure-3', 4, s * 53 + 11)) {
      if (i.pattern !== pattern) continue;
      n += 1; const all = choicesOf(i).map(look), key = all[i.answer], hard = hardest(i), same = (l: Look, q: Quality): number => all.filter((o) => o[q] === l[q]).length;
      if (key === undefined) throw new Error('no key');
      // Most, or least, like the others: the values shared, over all qualities.
      const like = all.map((l) => QUALITIES.reduce((sum, q) => sum + same(l, q), 0)); alike += luck(like.map((x) => x === Math.max(...like)), i.answer); apart += luck(like.map((x) => x === Math.min(...like)), i.answer);
      // The commonest value of each quality: the choice that has it most often.
      const won = all.map((l) => QUALITIES.filter((q) => same(l, q) === Math.max(...all.map((o) => same(o, q)))).length); votes += luck(won.map((x) => x === Math.max(...won)), i.answer);
      skipped += luck(all.map((l) => QUALITIES.every((q) => q === hard || l[q] === key[q])), i.answer);
      // The best that can be done by somebody who has learnt where the key lies in each kind of layout.
      const at = places(all), kind = [...at].sort().join(' '), seen = layouts.get(kind) ?? { size: new Map<string, number>(), key: new Map<string, number>() }, mine = at[i.answer] ?? ''; layouts.set(kind, seen);
      for (const p of at) seen.size.set(p, at.filter((x) => x === p).length);
      seen.key.set(mine, (seen.key.get(mine) ?? 0) + 1);
    }
    const best = [...layouts.values()].reduce((sum, l) => sum + Math.max(...[...l.key].map(([p, k]) => k / (l.size.get(p) ?? 1))), 0);
    // One choice in the middle of three others, or two against two.
    expect([...layouts.keys()].sort()).toEqual(['0111 0122 0122 0122', '0123 0123 0123 0123']); for (const rate of [alike, apart, votes, best]) expect(rate / n).toBeLessThanOrEqual(0.4); expect(skipped / n).toBeLessThanOrEqual(0.6);
  });
});

describe('a template that is already live', () => {
  it('is drawn no more, while figure-3 takes its place', () => {
    const at = (id: string): (typeof TEMPLATES)[number] | undefined => TEMPLATES.find((t) => t.id === id);
    expect(at('figure-2')?.retired).toBe(true); expect(at('figure-3')?.retired).toBeUndefined(); expect(at('figure-3')?.patterns).toEqual(at('figure-2')?.patterns);
    for (let s = 1; s <= 20; s++) for (const i of drawGenerated({ skill: 'figure', count: 10, seen: new Map(), rng: createRng(s) })) expect(i.ref).toMatch(/^gen:figure-(?:3|pair):/);
  });
  it.each([[1, 'eb02738a6c932539'], [2, '45ceaf84cc847864'], [3, '8693eb4f294da22f'], [4, '0d692520cb09352b']] as const)('draws on level %i exactly the pictures, choices and keys that learners answered', (level, print) => {
    const h = createHash('sha256');
    for (let s = 1; s <= 2000; s++) for (const i of generateSet('figure-2', level, s * 13 + 5)) h.update(JSON.stringify([i.ref, i.pattern, i.stimulus?.figures, i.choiceFigures, i.answer, i.stem]));
    expect(h.digest('hex').slice(0, 16)).toBe(print);
  });
});

describe('one method of level 1', () => {
  it.each(['figure.count', 'figure.shape', 'figure.fill', 'figure.turn'])('%s: a draw of 10 on levels [1] gives 10 different questions', (pattern) => {
    for (let s = 1; s <= 25; s++) for (const difficulty of [undefined, -2, 0, 2]) {
      const got = drawGenerated({ skill: 'figure', template: 'figure-3', pattern, levels: [1], count: 10, ...(difficulty === undefined ? {} : { difficulty }), seen: new Map(), rng: createRng(s) });
      expect(got).toHaveLength(10); expect(new Set(got.map(questionKey)).size).toBe(10); expect(new Set(got.map((i) => `${i.pattern} ${String(i.level)}`))).toEqual(new Set([`${pattern} 1`]));
    }
  });
  it('fills a round of a unit that names one method', () => {
    for (let s = 1; s <= 25; s++) { const got = drawRound({ skill: 'figure', count: 10, draws: [{ template: 'figure-3', levels: [1], patterns: ['figure.count'] }], seen: new Map(), rng: createRng(s) }); expect(new Set(got.map(questionKey)).size).toBe(10); }
  });
});

describe('the tip on a row of counts', () => {
  const counts = SEEDS.flatMap((s) => generateSet('figure-3', 1, s)).filter((i) => i.pattern === 'figure.count');
  it('speaks of the round when the counts come round, and of the steps only when they grow or shrink', () => {
    const kinds = { round: 0, steps: 0 };
    for (const i of counts) {
      const n = rowOf(i).map((g) => g.count), even = n.every((v, k) => k === 0 || v - (n[k - 1] ?? 0) === (n[1] ?? 0) - (n[0] ?? 0));
      kinds[even ? 'steps' : 'round'] += 1;
      expect(i.trap, i.ref).toContain(even ? 'ต่างกันทีละเท่าไร' : 'เริ่มวนซ้ำที่รูปไหน');
    }
    expect(Math.min(kinds.round, kinds.steps)).toBeGreaterThan(5);
  });
  it('does so on the question that was reported', () => { const [i] = generateSet('figure-2', 1, 983814530); expect(i && rowOf(i).map((g) => g.count)).toEqual([5, 1, 4, 5, 1]); expect(i?.trap).toContain('เริ่มวนซ้ำ'); });
});

describe('a pair that can be read as adding or as doubling', () => {
  it('never offers the doubled answer beside the added one: both would be right', () => {
    let both = 0;
    for (const i of items('figure-pair', 2)) {
      const [a, b, c] = rowOf(i).map((g) => g.count); if (a === undefined || b === undefined || c === undefined || a === b || (c * b) % a !== 0) continue;
      const added = c + b - a, times = (c * b) / a; if (added === times) continue;
      both += 1; expect(choicesOf(i)[i.answer]?.count).toBe(added); expect(choicesOf(i).map((g) => g.count), i.ref).not.toContain(times);
    }
    expect(both).toBeGreaterThan(10);
  });
});

describe('one row, one question', () => {
  it.each(['figure-2', 'figure-3'])('%s never shows a row of one level on another level, and knows the same row by its pictures alone', (id) => {
    const where = new Map<string, Level>();
    for (const level of [1, 2, 3, 4] as const) for (let s = 1; s <= 2500; s++) for (const i of generateSet(id, level, s * 37)) {
      const row = JSON.stringify(rowOf(i)); expect(where.get(row) ?? level, `${i.ref} ${rowOf(i).map(tellFigure).join(' | ')}`).toBe(level); where.set(row, level);
      expect(questionKey({ ...i, choices: [...i.choices].reverse(), choiceFigures: choicesOf(i).slice(1) })).toBe(questionKey(i));
    }
  });
  it('never gives a learner the same row twice in one sitting', () => {
    for (let s = 1; s <= 40; s++) { const got = drawGenerated({ skill: 'figure', count: 20, difficulty: (s % 5) - 2, seen: new Map(), rng: createRng(s) }); expect(got.length).toBe(20); expect(new Set(got.map((i) => JSON.stringify(rowOf(i)))).size).toBe(20); }
  });
});

describe('helpers', () => {
  it('knows that an arrow turned from lower right to upper right may also have been turned over', () => {
    // The L at 180 has its corner at the upper right. Turned back it goes to the upper left (90), turned over to the lower right (270).
    const ways = changes(3, 1, 4, 'turn', 0, 5); expect(ways.has(2)).toBe(true); expect(ways.has(6)).toBe(true);
  });
  it('reads two qualities together', () => {
    // Pentagon 2, arrow 2, arrow 3, pentagon 3, arrow 4: each count once with each shape leaves 4 pentagons.
    expect(together([0, 1, 1, 0, 1], [2, 2, 3, 3, 4])).toEqual([[0, 4]]);
    expect(together([0, 1, 0, 1], [5, 6, 5, 6])).toContainEqual([0, 5]); expect(together([0, 0, 0], [1, 2, 3])).toEqual([]);
  });
  it('finds every value a row can go on to', () => {
    expect([...nexts([1, 2, 3, 4], 'count')]).toEqual([5]); expect([...nexts([1, 3, 2, 4, 3], 'count')]).toEqual([5]); expect([...nexts([2, 5, 1, 2, 5], 'count')]).toEqual([1]);
    expect([...nexts([0, 2, 4, 6], 'turn')]).toEqual([0]); expect([...nexts([0, 1, 0, 1], 'fill')]).toEqual([0]);
    // Empty, empty, half, empty, empty: half by threes, empty by fours. Such a row is refused.
    expect([...nexts([0, 0, 1, 0, 0], 'fill')].sort()).toEqual([0, 1]);
  });
  it('finds every reading of a pair', () => {
    expect([...changes(1, 3, 1, 'count')]).toEqual([3]); expect([...changes(1, 2, 3, 'count')].sort()).toEqual([2, 4, 6]); expect([...changes(0, 2, 4, 'turn')].sort()).toEqual([2, 6]); expect([...changes(1, 1, 5, 'count')]).toEqual([5]);
  });
  it('tells a half-dark circle apart from its turned copy only when asked to', () => { expect(codeOf('fill', fig('circle', 1, 'half', 90), true)).not.toBe(codeOf('fill', fig('circle', 1, 'half', 0), true)); expect(codeOf('fill', fig('circle', 1, 'half', 90), false)).toBe(codeOf('fill', fig('circle', 1, 'half', 0), false)); });
  it('puts a picture into words as it is drawn', () => {
    expect(tellFigure(fig('arrow', 2, 'solid', 90))).toBe('ลูกศรทึบ ชี้ขวา 2 รูป'); expect(tellFigure(fig('arrow', 1, 'half', 315))).toBe('ลูกศรทึบครึ่ง ชี้เฉียงขึ้นซ้าย 1 รูป');
    // The L stands with its corner at the bottom left; a quarter turn clockwise takes the corner to the top left.
    expect(tellFigure(fig('ell', 1, 'empty', 0))).toBe('ตัวแอลโปร่ง มุมหักอยู่ล่างซ้าย 1 รูป'); expect(tellFigure(fig('ell', 1, 'empty', 90))).toBe('ตัวแอลโปร่ง มุมหักอยู่บนซ้าย 1 รูป');
    // The left half is dark; a quarter turn clockwise takes the dark side to the top.
    expect(tellFigure(fig('circle', 3, 'half', 90))).toBe('วงกลมทึบครึ่งบน 3 รูป'); expect(tellFigure(fig('square', 3, 'half', 270))).toBe('สี่เหลี่ยมทึบครึ่งล่าง 3 รูป'); expect(tellFigure(fig('pentagon', 5, 'empty'))).toBe('ห้าเหลี่ยมโปร่ง 5 รูป');
  });
  it('shows a pair as two changes and a row as a row', () => {
    const figures = [fig('circle'), fig('circle', 2), fig('square')], shown = (pair: boolean): string => renderToStaticMarkup(createElement(StimulusView, { s: { id: '', title: 'ดูรูป', figures, ...(pair ? { pair } : {}) } }));
    expect(shown(true).split('→')).toHaveLength(3); expect(shown(true)).toContain('วงกลมทึบ 2 รูป'); expect(shown(false)).not.toContain('→'); expect(shown(false).match(/<svg/g)).toHaveLength(3);
  });
  it('stands in for the old template', () => { expect(TEMPLATES.find((t) => t.id === 'figure')?.retired).toBe(true); });
});
