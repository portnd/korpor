import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { generateSet, rebuild, TEMPLATES, allTemplatesFor } from '../src/engine/generate.ts';
import { ATTRIBUTES } from '../src/engine/generators/puzzle-table.ts';
import { CHOICES } from '../src/engine/generators/puzzle-pick.ts';
import { bitsOf, allNeeded, judgeClaim, listed, NAMES, oneFact, openRange, permutations, planSet } from '../src/engine/generators/puzzle-kit.ts';
import { VERDICT_CHOICES } from '../src/engine/generators/verdicts.ts';
import { createRng } from '../src/engine/rng.ts';
import type { Item, Level } from '../src/engine/item.ts';
import { solvePrinted, type Solved } from './puzzle-reader.ts';

const NEW = ['puzzle-grid', 'puzzle-pair', 'puzzle-pick', 'puzzle-order'];
const cases = NEW.flatMap((id) => (TEMPLATES.find((t) => t.id === id)?.levels ?? []).map((l): [string, Level] => [id, l]));
const seeds = (n: number): number[] => Array.from({ length: n }, (_, i) => i * 7919 + 3);
const drawn = new Map<string, Item[]>();
/** The same draws serve every check, as the five-people tables take a moment. */
const items = (id: string, level: Level, n: number): Item[] => { const key = `${id}:${String(level)}:${String(n)}`, known = drawn.get(key) ?? seeds(n).flatMap((s) => generateSet(id, level, s)); drawn.set(key, known); return known; };
/** The slowest two kinds get fewer sets, still over 300 questions each. */
const setsOf = (id: string, level: Level): number => (`${id}:${String(level)}` === 'puzzle-pair:5' || `${id}:${String(level)}` === 'puzzle-pick:3' ? 150 : 250);
const read = new Map<string, Solved>();
const solved = (i: Item): Solved => { const known = read.get(i.ref) ?? solvePrinted(i); read.set(i.ref, known); return known; };
const keyOf = (v: readonly string[]): number => (v[0] !== v[1] ? 3 : v[0] === 'true' ? 0 : v[0] === 'false' ? 1 : 2);
/** People, kinds of thing, clues and fillings promised per level. */
const PROMISE: Record<string, { people: readonly number[]; clues: readonly [number, number]; fillings: number; pattern: RegExp }> = {
  'puzzle-grid:1': { people: [4], clues: [3, 3], fillings: 3, pattern: /^puzzle\.grid$/ }, 'puzzle-grid:2': { people: [4], clues: [3, 4], fillings: 3, pattern: /^puzzle\.grid$/ },
  'puzzle-pair:1': { people: [3], clues: [3, 4], fillings: 3, pattern: /^puzzle\.3-people$/ }, 'puzzle-pair:2': { people: [3], clues: [3, 4], fillings: 3, pattern: /^puzzle\.3-people$/ },
  'puzzle-pair:3': { people: [4], clues: [4, 5], fillings: 3, pattern: /^puzzle\.4-people$/ }, 'puzzle-pair:4': { people: [4], clues: [5, 5], fillings: 3, pattern: /^puzzle\.4-people$/ }, 'puzzle-pair:5': { people: [5], clues: [6, 7], fillings: 4, pattern: /^puzzle\.5-people$/ },
  'puzzle-pick:2': { people: [3], clues: [3, 4], fillings: 3, pattern: /^puzzle\.pick$/ }, 'puzzle-pick:3': { people: [3], clues: [4, 5], fillings: 3, pattern: /^puzzle\.pick$/ }, 'puzzle-pick:4': { people: [3], clues: [4, 5], fillings: 4, pattern: /^puzzle\.pick-joined$/ },
  'puzzle-order:2': { people: [4], clues: [2, 3], fillings: 3, pattern: /^puzzle\.order$/ }, 'puzzle-order:3': { people: [5], clues: [3, 4], fillings: 3, pattern: /^puzzle\.order$/ }, 'puzzle-order:4': { people: [5, 6], clues: [4, 5], fillings: 4, pattern: /^puzzle\.order$/ },
};

/** The questions of one set, by the first one's reference. */
function setsIn(id: string, level: Level): Map<string, Item[]> {
  const sets = new Map<string, Item[]>();
  for (const i of items(id, level, setsOf(id, level)).slice(0, 450)) sets.set(i.stimulus?.id ?? '', [...(sets.get(i.stimulus?.id ?? '') ?? []), i]);
  // The cut at 450 questions may fall inside a set.
  return sets;
}

/** A question without its setting: names and things become numbers, and of the other words only those that carry the logic stay. */
function skeleton(i: Item): string {
  const s = solved(i), things = [...(i.stimulus?.text ?? '').matchAll(/ คือ (.+?)(?= บาง|\n)/g)].flatMap((m) => (m[1] ?? '').split(' ').map((w) => w.replace(/^และ/, '')));
  const LOGIC = /ไม่ได้|ไม่ใช่|ไม่มี|ไม่|หรือ|ถ้า|แต่|คนเดียว|เท่านั้น|ทั้งสองคน|ทั้งสามคน|ติด|ก่อน|หลัง|ซ้าย|ขวา|กว่า|ที่สุด|สุด|@\d+|\d/g;
  const masked = (t: string): string => [...s.names, ...things].reduce((x, w) => x.replaceAll(w, '@'), t);
  const order = [...s.clues].sort((a, b) => (masked(a) < masked(b) ? -1 : 1)), text = [...order, ...s.claims].join(' ; ');
  const words = [...s.names, ...things].filter((w) => text.includes(w)).sort((a, b) => text.indexOf(a) - text.indexOf(b));
  const named = words.map((w, k) => [w, `@${String(k)}`] as const).sort((a, b) => b[0].length - a[0].length).reduce((t, [w, k]) => t.replaceAll(w, k), text);
  return named.split(' ; ').map((t) => (t.match(LOGIC) ?? []).join(' ')).join(' ; ');
}

describe.each(cases)('%s level %i', (id, level) => {
  const promise = PROMISE[`${id}:${String(level)}`];
  it('has the key that a second solver finds in the printed text', () => {
    for (const i of items(id, level, setsOf(id, level)).slice(0, 450)) {
      const s = solved(i), key = keyOf(s.verdicts);
      expect(i.choices[i.answer], `${i.ref}\n${i.stimulus?.text ?? ''}\n${i.stem}`).toBe(VERDICT_CHOICES[key]);
      expect(i.choices).toEqual([...VERDICT_CHOICES]);
      expect(promise?.people).toContain(s.names.length);
      expect(s.clues.length).toBeGreaterThanOrEqual(promise?.clues[0] ?? 0);
      expect(s.clues.length).toBeLessThanOrEqual(promise?.clues[1] ?? 0);
      expect(s.worlds.length).toBeGreaterThan(0);
      expect(s.worlds.length).toBeLessThanOrEqual(promise?.fillings ?? 0);
      expect(i.pattern).toMatch(promise?.pattern ?? /x/);
      // A conclusion is never a condition printed again, and the two differ.
      expect(new Set([...s.clues, ...s.claims]).size).toBe(s.clues.length + 2);
    }
  }, 300_000);
  it('explains with the conditions it prints, and every line of the working is true', () => {
    for (const i of items(id, level, setsOf(id, level)).slice(0, 450)) {
      const s = solved(i), told = i.steps.join('\n');
      // Every condition is quoted word for word under its own number.
      s.clues.forEach((c, k) => { expect(told, i.ref).toContain(`เงื่อนไข ${String(k + 1)} “${c}”`); });
      // "แบบที่ n" lines: one per arrangement, all different, each a real one.
      const shown = i.steps.flatMap((x) => x.split('\n')).filter((l) => /^แบบที่ \d/.test(l));
      if (s.worlds.length > 1) { expect(shown, i.ref).toHaveLength(s.worlds.length); expect(new Set(shown.map((l) => l.replace(/^แบบที่ \d/, ''))).size).toBe(s.worlds.length); }
      // A row of the table never strikes out something that can still be true.
      for (const line of told.split('\n')) for (const row of id === 'puzzle-grid' ? line.split(' | ') : [line]) {
        const m = /^(\S+): (.+)$/.exec(row), p = s.names.indexOf(m?.[1] ?? '');
        if (p < 0 || id === 'puzzle-order') continue;
        if (id === 'puzzle-pick') {
          for (const cell of (m?.[2] ?? '').split(' | ')) {
            const thing = cell.slice(0, -2), mark = cell.slice(-1), hits = s.worlds.filter((w) => s.show(w, p).includes(thing)).length;
            expect(mark === '✓' ? hits === s.worlds.length : mark === '✗' ? hits === 0 : mark === '?', `${i.ref} ${row}`).toBe(true);
          }
        } else (m?.[2] ?? '').split(' / ').forEach((cell, a) => { if (cell !== '?') for (const w of s.worlds) expect(cell.split(' หรือ '), `${i.ref} ${row}`).toContain(s.show(w, p)[a]); });
      }
      // "Not sure" names one arrangement that agrees and one that does not.
      s.verdicts.forEach((v, k) => { if (v === 'uncertain') { const line = i.steps.find((x) => x.startsWith(`ข้อสรุปที่ ${String(k + 1)} ไม่แน่ชัด`)) ?? ''; expect(line, i.ref).toMatch(/แบบที่ \d .*\((ตรง|ไม่ตรง)\) แต่แบบที่ \d .*\((ตรง|ไม่ตรง)\)/); expect(line).toContain('(ตรง)'); expect(line).toContain('(ไม่ตรง)'); } });
      expect(i.why).toHaveLength(4);
      expect(i.why?.every((w) => w.length > 5)).toBe(true);
      expect(i.trap?.length).toBeGreaterThan(10);
      // One condition never leads to more than a reader can follow, and several things are told one line at a time.
      for (const step of i.steps) expect(step.split('\n').filter((l) => l.startsWith('• ')).length, step).toBeLessThanOrEqual(6);
      expect(i.steps.length).toBeGreaterThanOrEqual(3);
      expect(told + i.stem).not.toMatch(/undefined|NaN|ทำการ|—| {2}\|/);
    }
  }, 300_000);
  it('never reads a condition back, and never asks one fact twice on one set of conditions', () => {
    const sets = new Map<string, Item[]>();
    for (const i of items(id, level, setsOf(id, level)).slice(0, 450)) sets.set(i.stimulus?.id ?? '', [...(sets.get(i.stimulus?.id ?? '') ?? []), i]);
    // The same every time, or the opposite every time.
    const one = (ws: Solved['all'], a: Solved['says'][number], b: Solved['says'][number]): boolean => { const agree = ws.map((w) => a(w) === b(w)); return new Set(agree).size === 1; };
    const settled = (ws: Solved['all'], a: Solved['says'][number]): boolean => new Set(ws.map(a)).size === 1;
    for (const set of sets.values()) {
      const all = set.map(solved), first = all[0], says = all.flatMap((s) => s.says.map((test, k) => ({ test, text: s.claims[k] ?? '', of: s })));
      if (first === undefined) throw new Error('empty set');
      const told = `${set[0]?.ref ?? ''}\n${first.clues.join('\n')}\n${says.map((x) => x.text).join('\n')}`;
      // A condition that gives one fact outright: whatever it settles by itself is only read back.
      const outright = first.tests.filter((_, k) => { const c = first.names.reduce((t, name) => t.replaceAll(name, '@'), first.clues[k] ?? ''); return !/ไม่|หรือ|กว่า|ก่อน|หลัง(?!ที่)|ทางซ้าย|ทางขวา|ติด|พอดี|เพียง|เท่านั้น|เหมือนกัน|ทั้งสามคน/.test(c); });
      const filled = first.all.filter((w) => outright.every((t) => t(w)));
      let again = 0;
      says.forEach((a, n) => {
        for (const t of first.tests) expect(one(first.all, t, a.test), `${told}\n> ${a.text}`).toBe(false);
        for (const t of outright) expect(settled(first.all.filter(t), a.test), `${told}\n> ${a.text}`).toBe(false);
        says.slice(n + 1).forEach((b) => {
          expect(one(first.all, a.test, b.test), `${told}\n> ${a.text}\n> ${b.text}`).toBe(false);
          if (!settled(filled, a.test)) expect(one(filled, a.test, b.test), `${told}\n> ${a.text}\n> ${b.text}`).toBe(false);
          // Once one of the two is known, the other still has to be worked out.
          if (settled(first.worlds, a.test) && settled(first.worlds, b.test)) for (const [x, y] of [[a, b], [b, a]] as const) {
            const w0 = first.worlds[0], known = w0 === undefined ? [] : filled.filter((w) => x.test(w) === x.test(w0));
            if (!settled(filled, y.test) && settled(known, y.test)) { again++; break; }
          }
          if (!settled(first.worlds, a.test)) expect(one(first.worlds, a.test, b.test), `${told}\n> ${a.text}\n> ${b.text}`).toBe(false);
        });
      });
      expect(again, told).toBeLessThanOrEqual(level === 1 ? 1 : 0);
    }
  }, 300_000);
  it('rests no conclusion on one condition alone above level 1, and at most one per set there', () => {
    for (const [ref, set] of setsIn(id, level)) {
      const all = set.map(solved), first = all[0];
      if (first === undefined) throw new Error(ref);
      const settled = (ws: Solved['all'], a: Solved['says'][number]): boolean => new Set(ws.map(a)).size === 1;
      const simple = all.flatMap((s) => s.says).filter((c) => first.tests.some((t) => settled(first.all.filter(t), c))).length;
      expect(simple, `${ref}\n${first.clues.join('\n')}\n${set.map((i) => i.stem).join('\n')}`).toBeLessThanOrEqual(level === 1 ? 1 : 0);
    }
  }, 300_000);
  it('leaves more than one arrangement in over half of the sets, and never gives three questions one answer', () => {
    const sets = [...setsIn(id, level).values()], open = sets.filter((s) => s[0] !== undefined && solved(s[0]).worlds.length > 1).length / sets.length;
    expect(open).toBeGreaterThan(level === 1 ? 0.5 : 0.6);
    for (const s of sets) if (s.length > 2) expect(new Set(s.map((i) => i.answer)).size, s[0]?.ref).toBeGreaterThan(1);
  }, 300_000);
  it('has no two conditions that only add up to one word, one verb for both sides of "หรือ", and no compound that is half true', () => {
    for (const i of items(id, level, setsOf(id, level)).slice(0, 450)) {
      const s = solved(i), told = `${i.ref}\n${s.clues.join('\n')}\n${i.stem}`;
      // Grid and pair only: both about one person and one kind of thing. What the two leave open there is more than one thing.
      if (id === 'puzzle-grid' || id === 'puzzle-pair') s.clues.forEach((c, k) => { s.clues.slice(k + 1).forEach((d, m) => {
        if (c.startsWith('คนที่') || d.startsWith('คนที่')) return;
        const p = s.names.findIndex((n) => c.startsWith(n)), q = s.names.findIndex((n) => d.startsWith(n));
        if (p !== q) return;
        const both = s.all.filter((w) => s.tests[k]?.(w) === true && s.tests[k + 1 + m]?.(w) === true);
        (s.all[0] ?? []).forEach((_, a) => {
          const open = (ws: Solved['all']): number => new Set(ws.map((w) => w[a]?.[p])).size, n = s.names.length;
          if ([k, k + 1 + m].every((x) => { const left = open(s.all.filter((w) => s.tests[x]?.(w) === true)); return left > 1 && left < n; })) expect(open(both), told).toBeGreaterThan(1);
        });
      }); });
      for (const l of [...s.clues, ...s.claims]) {
        const or = /^(.+)หรือ(.+)$/.exec(l), verb = [...ATTRIBUTES, ...CHOICES].map((x) => x.is.replace(/(จังหวัด|สี|วัน|วิชา|ฝ่าย|ภาษา)$/, '')).find((v) => v.length > 1 && (or?.[1] ?? '').includes(v) && (or?.[2] ?? '').startsWith(v));
        if (or !== null && id !== 'puzzle-pick') expect(verb, l).toBeUndefined();
        const half = /^(.+) (?:แต่|และ)(.+)$/.exec(l);
        if (id === 'puzzle-pick' && half !== null && s.claims.includes(l) && s.verdicts[s.claims.indexOf(l)] === 'false' && s.names.filter((n) => l.includes(n)).length === 2) {
          const part = solvePrinted({ ...i, stem: `ข้อสรุปที่ 1   ${half[1] ?? ''}\nข้อสรุปที่ 2   ${half[2] ?? ''}` });
          if (!l.endsWith('ทั้งสองคน')) expect(part.verdicts, told).not.toContain('true');
        }
      }
      const intro = i.stimulus?.text ?? '';
      expect(intro.includes('เรียนภาษา') && intro.includes('ภาษาไทย'), told).toBe(false);
      if (id === 'puzzle-order') {
        const unsaid = /ลำดับชื่อที่พิมพ์ไว้ไม่ได้บอกว่า(.+)/.exec(intro)?.[1] ?? '';
        expect(unsaid, intro).not.toBe('');
        expect(unsaid === 'ใครอยู่ตรงไหน', intro).toBe(/เก้าอี้|ถ่ายรูป|จอดรถ/.test(intro));
        if (intro.includes('อายุ')) expect(unsaid).toBe('ใครอายุมากกว่าใคร');
        if (intro.includes('มาถึงที่ทำงาน')) expect(unsaid).toBe('ใครมาก่อนใคร');
      }
    }
  }, 300_000);
  it('says plainly who may share, which places it means, and over whom it counts', () => {
    for (const i of items(id, level, setsOf(id, level))) {
      const text = i.stimulus?.text ?? '', shown = `${text}\n${i.stem}\n${i.steps.join('\n')}`;
      expect(shown, i.ref).not.toMatch(/ริมสุด|คนแรกหรือ|คนละ 2 \S+ไม่ซ้ำกัน|หมู่บ้านนี้มี|รับหน้าที่|เล่นกีฬามวยไทย|คนละ 1 ฝ่าย|อย่างน้อยหนึ่งคน|ยืมชีวประวัติ|อ่านชีวประวัติ/);
      expect(shown.split('\n').filter((l) => /(^|[ “])มีคน/.test(l) && !l.includes('ในสามคนนี้ มีคน')), i.ref).toEqual([]);
      if (id === 'puzzle-pick') {
        expect(text).toMatch(/คนละ 2 (\S+)\nสอง\1ของคนเดียวกันต้องต่างกัน แต่หลายคน\S+\1เดียวกันได้\nมี\S* \d \S+ คือ .+ บาง\1อาจไม่มีใครในสามคนนี้/);
      }
    }
  });
  it('asks each of the four answers about equally, and neither the count of conditions nor the words give it away', () => {
    const all = items(id, level, setsOf(id, level)), hits = [0, 0, 0, 0];
    for (const i of all) hits[i.answer] = (hits[i.answer] ?? 0) + 1;
    for (const h of hits) { expect(h / all.length, hits.join()).toBeGreaterThan(0.18); expect(h / all.length, hits.join()).toBeLessThan(0.32); }
    // Guess from the look alone: learn the commonest answer per look on one half, try it on the other.
    const shape = (i: Item): string[] => { const names = (i.stimulus?.text ?? '').split('\n')[0]?.split(' ').map((w) => w.replace(/^และ/, '')) ?? []; return i.stem.split('\n').map((c) => ['ไม่ได้', 'ไม่ใช่', 'หรือ', 'ถ้า', 'และ', 'แต่', 'เพียงคนเดียว', 'เท่านั้น', 'เลย', 'ทั้งสองคน', 'ติด', 'ที่สุด', 'พอดี', 'คนที่', ' คือ '].filter((w) => names.reduce((t, n) => t.replaceAll(n, ''), c).includes(w)).join('+')); };
    const looks: Record<string, (i: Item) => string> = { clues: (i) => String((i.stimulus?.text ?? '').split(/\n\d+\. /).length), words: (i) => shape(i).join('/'), first: (i) => shape(i)[0] ?? '', length: (i) => String(Math.round(i.stem.length / 8)) };
    for (const [name, look] of Object.entries(looks)) {
      const learnt = new Map<string, number[]>();
      let right = 0, tried = 0;
      all.forEach((i, k) => { if (k % 12 < 6) { const c = learnt.get(look(i)) ?? [0, 0, 0, 0]; c[i.answer] = (c[i.answer] ?? 0) + 1; learnt.set(look(i), c); } });
      all.forEach((i, k) => { if (k % 12 >= 6) { tried++; const c = learnt.get(look(i)); if (c !== undefined && c.indexOf(Math.max(...c)) === i.answer) right++; } });
      // Measured on 3,000 questions no look is right more than 35% of the time. This sample is far smaller, so it is allowed its chance error.
      expect(right / tried, name).toBeLessThan(0.36 + 2.5 * Math.sqrt((0.36 * 0.64) / tried));
    }
    // And no wording of a single conclusion is nearly always true, or nearly never.
    const said = new Map<string, number[]>();
    for (const i of all) i.steps.slice(-2).forEach((x, k) => { const v = x.includes('เป็นจริง:') ? 0 : x.includes('เป็นเท็จ:') ? 1 : 2, c = said.get(shape(i)[k] ?? '') ?? [0, 0, 0]; c[v] = (c[v] ?? 0) + 1; said.set(shape(i)[k] ?? '', c); });
    for (const [words, c] of said) { const n = c.reduce((a, b) => a + b, 0); if (n >= 60) for (const x of c) { expect(x / n, `${words} ${c.join()}`).toBeGreaterThan(0.1); expect(x / n, `${words} ${c.join()}`).toBeLessThan(0.62); } }
  }, 300_000);
  it('makes at least 300 questions that differ in more than their names and things', () => {
    const all = items(id, level, setsOf(id, level)), bare = new Set(all.map(skeleton));
    expect(bare.size, `${String(bare.size)} of ${String(all.length)}`).toBeGreaterThanOrEqual(300);
  }, 300_000);
  it('rebuilds the same set from its reference', () => {
    for (const i of items(id, level, setsOf(id, level)).slice(0, 15)) expect(rebuild(i.ref)).toEqual(i);
  });
});

describe('the time a set takes on paper', () => {
  /**
   * Seconds for the first question: reading and using the conditions, then listing the arrangements. Set by what a blind solver
   * reported: 5 conditions with 4 arrangements for four people took 2.5 to 3 minutes, 7 conditions for five people 2 to 3.
   */
  const seconds = (s: Solved): number => 12 * s.clues.length * (s.names.length / 4) + 25 * s.worlds.length;
  it('stays near two minutes below the top level', () => {
    expect(12 * 5 + 25 * 4).toBeGreaterThanOrEqual(150);
    for (const [id, level] of cases) {
      const top = Math.max(...(TEMPLATES.find((t) => t.id === id)?.levels ?? []));
      if (level === top) continue;
      for (const i of items(id, level, setsOf(id, level)).slice(0, 450)) expect(seconds(solved(i)), i.ref).toBeLessThanOrEqual(135);
    }
  });
});

describe('the words of the puzzles', () => {
  it('hide no name inside a sentence of a setting', () => {
    const phrases = [...ATTRIBUTES.flatMap((x) => [x.rule, x.have(3), x.is, x.not, ...x.values.map((v) => x.is + v)]), ...CHOICES.flatMap((x) => [x.does, x.verb, x.noun, ...x.values.map((v) => x.is + v)])];
    for (const n of NAMES) for (const p of phrases) expect(p.includes(n), `${n} in ${p}`).toBe(false);
  });
  it('never hide one name or thing inside another', () => {
    for (const a of NAMES) for (const b of NAMES) if (a !== b) expect(a.includes(b), `${a} ${b}`).toBe(false);
    for (const list of [...ATTRIBUTES, ...CHOICES]) {
      expect(new Set(list.values).size).toBe(list.values.length);
      for (const a of list.values) { for (const b of list.values) if (a !== b) expect(a.includes(b), `${a} ${b}`).toBe(false); for (const n of NAMES) expect(a.includes(n) || n.includes(a), `${a} ${n}`).toBe(false); }
    }
  });
});

describe('the parts', () => {
  it('lists every order once', () => { expect(new Set(permutations(5).map(String)).size).toBe(120); });
  it('joins names the Thai way', () => { expect(listed(['กมล', 'มาลี', 'สุดา'])).toBe('กมล มาลี และสุดา'); });
  it('judges a claim on all arrangements', () => {
    expect(judgeClaim([1, 2, 3], { test: (x) => x > 0 })).toBe('true');
    expect(judgeClaim([1, 2, 3], { test: (x) => x > 3 })).toBe('false');
    expect(judgeClaim([1, 2, 3], { test: (x) => x > 1 })).toBe('uncertain');
  });
  it('knows one fact in two wordings', () => {
    const all = [1, 2, 3, 4];
    const bits = (test: (x: number) => boolean): ReturnType<typeof bitsOf> => bitsOf(all, test);
    expect(oneFact(bits(() => true), bits((x) => x > 2), bits((x) => x >= 3))).toBe(true);
    expect(oneFact(bits(() => true), bits((x) => x > 2), bits((x) => x < 3))).toBe(true);
    expect(oneFact(bits(() => true), bits((x) => x > 2), bits((x) => x > 3))).toBe(false);
    expect(oneFact(bits(() => false), bits(() => true), bits(() => true))).toBe(false);
    expect(oneFact(bits((x) => x > 3), bits((x) => x > 2), bits((x) => x > 3))).toBe(true);
  });
  it('asks for enough arrangements to tell all "not sure" conclusions of a set apart', () => {
    expect(openRange({ solved: false, pairs: [['true', 'true'], ['uncertain', 'uncertain']] }, [2, 4])).toEqual([3, 4]);
    expect(openRange({ solved: false, pairs: [['true', 'uncertain']] }, [2, 4])).toEqual([2, 4]);
    expect(openRange({ solved: false, pairs: [['uncertain', 'uncertain'], ['uncertain', 'uncertain']] }, [2, 4])).toEqual([4, 4]);
    expect(openRange({ solved: true, pairs: [['true', 'true']] }, [2, 4])).toEqual([1, 1]);
  });
  it('sees a useless clue, and a useless half of one', () => {
    const all = [1, 2, 3, 4, 5, 6], big = { text: 'big', test: (x: number) => x > 4 }, some = { text: 'some', test: (x: number) => x > 2 }, even = { text: 'even', test: (x: number) => x % 2 === 0 };
    expect(allNeeded(all, [big, even])).toBe(true);
    expect(allNeeded(all, [big, even, some])).toBe(false);
    expect(allNeeded(all, [{ text: 'both', test: (x) => x > 4 && x > 2, halves: [big.test, some.test] }, even])).toBe(false);
  });
  it('plans no "not sure" for a set with one arrangement', () => {
    const rng = createRng(3);
    for (let i = 0; i < 400; i++) { const p = planSet(rng, 3, 0.4, 3), unsure = p.pairs.flat().filter((v) => v === 'uncertain').length; expect(unsure).toBeLessThanOrEqual(p.solved ? 0 : 3); expect(new Set(p.pairs.map((x) => (x[0] === x[1] ? x[0] : 'mixed'))).size).toBeGreaterThan(1); }
  });
});

describe('the old puzzle', () => {
  const PRINTS: Record<string, string> = {
    'puzzle:1': '61796b764c95dbc24bb7c1fd', 'puzzle:2': '3f00569693f6202adf5227f4', 'puzzle:3': '1a88e453ad200eb31c780d67', 'puzzle:4': 'b26ec5f75f15656a10b282c8', 'puzzle:5': '28f8410420f1bf3bd79aebf2',
  };
  it('is retired, and an answered question still opens exactly as it was', () => {
    expect(TEMPLATES.find((t) => t.id === 'puzzle')?.retired).toBe(true);
    for (const [key, print] of Object.entries(PRINTS)) {
      const [id = '', level] = key.split(':'), h = createHash('sha256');
      for (const s of seeds(120)) h.update(JSON.stringify(generateSet(id, Number(level) as Level, s)));
      expect(h.digest('hex').slice(0, 24), key).toBe(print);
    }
  }, 120_000);
  it('has live templates for every kind the lessons teach, on the same levels and more', () => {
    expect(allTemplatesFor('puzzle').map((t) => t.id).sort()).toEqual([...NEW].sort());
    expect(allTemplatesFor('puzzle').find((t) => t.id === 'puzzle-pair')?.levels).toEqual([1, 2, 3, 4, 5]);
  });
});
