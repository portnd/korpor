import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { generateSet, questionKey, rebuild, TEMPLATES, allTemplatesFor } from '../src/engine/generate.ts';
import { CHAINS, FAR, mustHold, NEEDS_FIRST, NEEDS_LAST, PLACES, SOME, WAYS } from '../src/engine/generators/logic-next.ts';
import type { Item, Level } from '../src/engine/item.ts';

const seeds = (n: number): number[] => Array.from({ length: n }, (_, i) => i * 7919 + 3);
const draw = (id: string, level: Level, n: number): Item[] => seeds(n).flatMap((s) => generateSet(id, level, s));
const IF: Level[] = [1, 2, 3, 4], GROUPS: Level[] = [1, 2, 3, 4];
/** Levels that the first lesson of the topic does not teach have their own template, which waits for its unit. */
const ifAt = (level: Level): string => (level < 3 ? 'logic-if' : 'logic-if-more'), groupsAt = (level: Level): string => (level === 4 ? 'logic-groups-more' : 'logic-groups');
const isNone = (c: string): boolean => c.startsWith('ยังสรุป');
const linesOf = (i: Item): string[] => i.stem.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2));

/** Re-solves "if, or, only if" from print by listing every combination of events. Returns which choices must be true under one reading. */
function solveIf(i: Item, exactly: boolean): { must: boolean[]; never: boolean[]; cases: number } {
  const bare = (t: string): string => t.replace(/จะ|ไม่|ได้/g, ''), events: string[] = [];
  const at = (t: string): number => { const b = bare(t); if (!events.includes(b)) events.push(b); return events.indexOf(b); };
  const fact = (t: string) => { const e = at(t), no = t.includes('ไม่'); return (c: readonly boolean[]): boolean => c[e] !== no; };
  const rules = linesOf(i).map((l) => {
    const cond = /^ถ้า(.+) แล้ว(.+)$/.exec(l), or = /^(.+) หรือ(.+) อย่างน้อยหนึ่งอย่าง$/.exec(l), only = /^(.+) ก็ต่อเมื่อ(.+)$/.exec(l), m = cond ?? or ?? only;
    if (m === null) return fact(l);
    const a = fact(m[1] ?? ''), b = fact(m[2] ?? '');
    return (c: readonly boolean[]): boolean => (cond !== null ? !a(c) || b(c) : or !== null ? a(c) || b(c) : exactly ? a(c) === b(c) : !a(c) || b(c));
  });
  const said = i.choices.filter((c) => !isNone(c)).map(fact);
  const cases = Array.from({ length: 2 ** events.length }, (_, bits) => events.map((_, e) => Math.floor(bits / 2 ** e) % 2 === 1)).filter((c) => rules.every((r) => r(c)));
  let k = 0;
  const judge = (want: boolean) => (c: string): boolean => { if (isNone(c)) return false; const t = said[k++ % said.length]; return t !== undefined && cases.every((x) => t(x) === want); };
  return { must: i.choices.map(judge(true)), never: i.choices.map(judge(false)), cases: cases.length };
}

/** Re-solves "all, none, some" from print by trying every possible mix of people: which kinds of person exist at all. */
function solveGroups(i: Item, noEmpty: boolean, someNotAll = false): boolean[] {
  const traits: string[] = [];
  const bare = (t: string): string => t.replace(/ไม่ได้(?=คูปอง|ใบรับ|ที่จอด|เบี้ย|อาหาร|เสื้อ|เหรียญ)/, 'ได้').replace(/ไม่ได้$/, 'ได้').replace(/ไม่ได้|ไม่(?!มีใคร)/, '').replace(/^คนที่/, '').replace(/^เป็น/, '').trim();
  const at = (t: string): number => { const b = bare(t); if (!traits.includes(b)) traits.push(b); return traits.indexOf(b); };
  const read = (l: string): { q: string; s: number; p: number } => {
    const m = /^(.+?)(ทุกคน|ไม่มีใคร|บางคน)(.+)$/.exec(l);
    if (m === null) throw new Error(`cannot read: ${l}`);
    const [, s = '', word = '', p = ''] = m;
    return { q: word === 'บางคน' && p.includes('ไม่') ? 'some-not' : word, s: at(s), p: at(p) };
  };
  const plain = linesOf(i).map(read), given = someNotAll ? plain.flatMap((c) => (c.q === 'บางคน' ? [c, { ...c, q: 'some-not' }] : c.q === 'some-not' ? [c, { ...c, q: 'บางคน' }] : [c])) : plain, asked = i.choices.filter((c) => !isNone(c)).map(read), n = traits.length;
  const size = 2 ** n, mask = (f: (kind: number) => boolean): bigint => { let b = 0n; for (let k = 0; k < size; k++) if (f(k)) b |= 1n << BigInt(k); return b; };
  const is = (k: number, t: number): boolean => Math.floor(k / 2 ** t) % 2 === 1;
  // A mix is a set of kinds of person, so every sentence is a test on bits.
  const tests = [...given, ...asked].map(({ q, s, p }) => { const hit = mask((k) => is(k, s) && is(k, p) === (q === 'ไม่มีใคร' || q === 'บางคน')), some = q === 'บางคน' || q === 'some-not'; const b = Number(hit); return (mix: number): boolean => (Number(BigInt(mix) & BigInt(b)) !== 0) === some; });
  const filled = traits.map((_, t) => Number(mask((k) => is(k, t)))), ok = asked.map(() => true);
  for (let mix = 0; mix < 2 ** size; mix++) {
    if (noEmpty && !filled.every((f) => (mix & f) !== 0)) continue;
    if (!tests.slice(0, given.length).every((t) => t(mix))) continue;
    asked.forEach((_, k) => { if (tests[given.length + k]?.(mix) === false) ok[k] = false; });
  }
  let k = 0;
  return i.choices.map((c) => (isNone(c) ? false : ok[k++] ?? false));
}

describe.each(IF)('logic-if level %i', (level) => {
  it('has the one choice that every possible case supports, whichever way ก็ต่อเมื่อ is read', () => {
    for (const i of draw(ifAt(level), level, 300)) for (const exactly of [false, true]) {
      const { must, cases } = solveIf(i, exactly), key = i.choices[i.answer] ?? '';
      expect(cases, i.stem).toBeGreaterThan(0);
      expect(must.filter(Boolean).length, `${i.stem}\n${i.choices.join('\n')}`).toBe(isNone(key) ? 0 : 1);
      expect(must[i.answer], i.stem).toBe(!isNone(key));
    }
  });
});
describe.each(GROUPS)('logic-groups level %i', (level) => {
  it('has the one choice that no mix of people can break, with or without empty groups', () => {
    for (const i of draw(groupsAt(level), level, level === 4 ? 40 : 300)) for (const noEmpty of [false, true]) {
      const ok = solveGroups(i, noEmpty), key = i.choices[i.answer] ?? '';
      expect(ok.filter(Boolean).length, `${i.stem}\n${i.choices.join('\n')}`).toBe(isNone(key) ? 0 : 1);
      expect(ok[i.answer], i.stem).toBe(!isNone(key));
    }
  }, 120_000);
  it('says what บางคน means wherever it is printed, and no second choice follows even when it is heard as "some, but not all"', () => {
    let some = 0;
    for (const i of draw(groupsAt(level), level, level === 4 ? 40 : 300)) {
      const used = [...linesOf(i), ...i.choices].some((l) => l.includes('บางคน'));
      expect(i.stem.split('\n').includes(SOME), i.stem).toBe(used);
      if (!used) continue;
      some++;
      for (const noEmpty of [false, true]) solveGroups(i, noEmpty, true).forEach((ok, k) => { if (k !== i.answer) expect(ok, `${i.stem}\n${i.choices[k] ?? ''}`).toBe(false); });
    }
    // The first two levels are about everyone, and print no "บางคน" at all.
    if (level < 3) expect(some).toBe(0); else expect(some).toBeGreaterThan(20);
  }, 120_000);
  it('prints only facts that the place makes easy to believe', () => {
    const said = (t: string): string => t.replace(/^คนที่/, '').replace(/^เป็น/, '');
    for (const i of draw(groupsAt(level), level, 300)) {
      const place = PLACES.find((p) => i.stem.startsWith(p.where)), at = (t: string): number => place?.traits.findIndex((x) => x.replace('=', '') === said(t)) ?? -1;
      for (const l of linesOf(i)) {
        const [, s = '', word = '', p = ''] = /^(.+?)(ทุกคน|ไม่มีใคร|บางคน)(.+)$/.exec(l) ?? [], a = at(s), b = at(p), pair = [a, b].sort().join('-');
        expect(a, l).toBeGreaterThanOrEqual(0);
        if (word === 'ทุกคน') expect(place?.every, l).toContain(`${String(a)}>${String(b)}`);
        else if (word === 'ไม่มีใคร') expect(place?.never, l).toContain(pair);
        else if (b >= 0) { expect(place?.never, l).not.toContain(pair); expect(place?.every, l).not.toContain(`${String(a)}>${String(b)}`); }
      }
    }
  });
});

describe.each([...IF.map((l): [string, Level] => [ifAt(l), l]), ...GROUPS.map((l): [string, Level] => [groupsAt(l), l])])('%s level %i', (id, level) => {
  const all = draw(id, level, 600);
  it('quotes what it uses and gives a reason for every choice', () => {
    for (const i of all) {
      const told = i.steps.join('\n');
      expect(i.steps.length, i.stem).toBeGreaterThanOrEqual(2);
      if (!isNone(i.choices[i.answer] ?? '')) expect(linesOf(i).some((l) => told.includes(`“${l}”`)), `${i.stem}\n${told}`).toBe(true);
      else expect(told).toMatch(/แบบที่ 1[\s\S]*แบบที่ 2/);
      expect(i.why).toHaveLength(4);
      expect(i.why?.every((w) => w.length > 5)).toBe(true);
      expect(i.trap?.length).toBeGreaterThan(10);
      expect(told + i.stem + (i.why?.join('') ?? '')).not.toMatch(/undefined|NaN|ไม่ได้ได้|\[|!|—/);
    }
  });
  it('gives nothing away by place, length or the words of a choice', () => {
    const place = [0, 0, 0, 0], long = [0, 0, 0, 0];
    let none = 0;
    for (const i of all) {
      const key = i.choices[i.answer] ?? '', rank = i.choices.filter((c) => c.length < key.length).length;
      place[i.answer] = (place[i.answer] ?? 0) + 1; long[rank] = (long[rank] ?? 0) + 1; none += isNone(key) ? 1 : 0;
    }
    for (const p of place) { expect(p / all.length).toBeGreaterThan(0.18); expect(p / all.length).toBeLessThan(0.32); }
    for (const l of long) expect(l / all.length).toBeLessThan(0.5);
    expect(none / all.length).toBeGreaterThan(0.2); expect(none / all.length).toBeLessThan(id === 'logic-if' ? 0.45 : 0.36);
    const look = (c: string): string => (isNone(c) ? 'none' : /ทุกคน|ไม่มีใคร|บางคน/.exec(c)?.[0] ?? 'event') + (c.replace('ไม่มีใคร', '').includes('ไม่') ? '-' : '+'), learnt = new Map<string, [number, number]>();
    all.forEach((i, k) => { if (k % 2 === 0) i.choices.forEach((c, n) => { const v = learnt.get(look(c)) ?? [0, 0]; learnt.set(look(c), [v[0] + (n === i.answer ? 1 : 0), v[1] + 1]); }); });
    let right = 0, tried = 0;
    all.forEach((i, k) => { if (k % 2 === 0) return; const odds = i.choices.map((c) => { const [a, b] = learnt.get(look(c)) ?? [0, 1]; return a / b; }), top = Math.max(...odds); tried++; if (odds[i.answer] === top) right += 1 / odds.filter((o) => o === top).length; });
    expect(right / tried).toBeLessThan(0.42);
  });
  it('keeps the answer open inside every pattern, as one pattern can be practised by itself', () => {
    const want = id.startsWith('logic-groups') ? [level < 3 ? 'logic.groups-all' : level === 3 ? 'logic.groups-some' : 'logic.groups-four'] : level < 3 ? ['logic.if'] : level === 3 ? ['logic.if-chain'] : ['logic.only-if', 'logic.or'];
    expect([...new Set(all.map((i) => i.pattern))].sort()).toEqual(want);
    for (const pattern of want) {
      const mine = all.filter((i) => i.pattern === pattern), long = [0, 0, 0, 0];
      for (const i of mine) { const rank = i.choices.filter((c) => c.length < (i.choices[i.answer] ?? '').length).length; long[rank] = (long[rank] ?? 0) + 1; }
      for (const l of long) expect(l / mine.length, `${pattern} ${long.join()}`).toBeLessThan(0.55);
      const none = mine.filter((i) => isNone(i.choices[i.answer] ?? '')).length / mine.length;
      expect(none, pattern).toBeGreaterThan(0.15); expect(none, pattern).toBeLessThan(0.45);
      expect(new Set(mine.map(questionKey)).size, pattern).toBeGreaterThanOrEqual(150);
    }
  });
  it('makes many different questions and rebuilds each one', () => {
    // Two sentences about two or three groups leave a smaller pool, so there the pool itself is counted.
    if (level < 3) expect(new Set(draw(id, level, 3000).map(questionKey)).size).toBeGreaterThanOrEqual(id === 'logic-if' ? 300 : 500);
    else expect(new Set(all.map(questionKey)).size).toBeGreaterThanOrEqual(400);
    for (const i of all.slice(0, 20)) expect(rebuild(i.ref)).toEqual(i);
    const listed = TEMPLATES.find((t) => t.id === id)?.patterns ?? [];
    for (const i of all) expect(listed).toContain(i.pattern);
  });
});

describe('the parts', () => {
  const all = (s: number, p: number) => ({ q: 'all' as const, s, p });
  it('knows which conclusions must hold', () => {
    expect(mustHold([all(0, 1), all(1, 2)], all(0, 2), 3, false)).toBe(true);
    expect(mustHold([all(0, 1), all(1, 2)], all(2, 0), 3, true)).toBe(false);
    // "บางคน" follows from "ทุกคน" only when the group has somebody in it.
    expect(mustHold([all(0, 1)], { q: 'some', s: 0, p: 1 }, 2, false)).toBe(false);
    expect(mustHold([all(0, 1)], { q: 'some', s: 0, p: 1 }, 2, true)).toBe(true);
    expect(mustHold([{ q: 'some', s: 0, p: 1 }, { q: 'none', s: 1, p: 2 }], { q: 'some-not', s: 0, p: 2 }, 3, false)).toBe(true);
  });
  it('has one bracket per event, so the negative sentence is the only other form', () => {
    const EVENTS = [CHAINS, WAYS, NEEDS_FIRST, NEEDS_LAST].flat(2).filter((e) => e !== '');
    for (const e of EVENTS) { expect(e.match(/\[(ไม่|ไม่ได้)\]/g), e).toHaveLength(1); expect(e.replace(/\[.*\]/, ''), e).not.toMatch(/ไม่|\d|แล้ว|หรือ|จะ/); }
    // A question takes its events from one of the lists. There no two are the same, nor look the same without the small words the solver of this file drops.
    for (const list of [CHAINS, WAYS, NEEDS_FIRST, NEEDS_LAST]) { const mine = list.flat().filter((e) => e !== ''); expect(new Set(mine.map((e) => e.replace(/\[.*\]|ได้|!/g, ''))).size).toBe(mine.length); }
  });
  it('speaks of what follows as still to come, and of the "ถ้า" part as only supposed', () => {
    for (const level of IF) for (const i of draw(ifAt(level), level, 400)) for (const l of linesOf(i)) {
      const m = /^ถ้า(.+) แล้ว(.+)$/.exec(l), only = /^(.+) ก็ต่อเมื่อ(.+)$/.exec(l), supposed = m?.[1] ?? only?.[2], next = m?.[2] ?? only?.[1];
      if (supposed === undefined || next === undefined) { expect(l).not.toContain('จะ'); continue; }
      expect(next, l).toMatch(/จะ/); expect(next, l).not.toMatch(/ไม่ได้(?!บัตร|เงินกู้|ส่วนลด|ยืม|เข้า|ไป|ของ|คะแนน|ค่าล่วงเวลา|ตั๋ว)/);
      expect(supposed, l).not.toMatch(/จะ|ไม่ได้(?!ทุน|เงินกู้|ส่วนลด|เข้า|ยิน|น้ำ|แดด)/);
    }
  });
  it('joins only halves of one story with "หรือ" and with "ถ้า"', () => {
    const text = (e: string): string => e.replace('!', '').replace(/\[.*\]|ได้/g, ''), bare = (t: string): string => t.replace(/จะ|ไม่|ได้/g, '');
    for (const level of IF) for (const i of draw(ifAt(level), level, 400)) for (const l of linesOf(i)) {
      const or = /^(.+) หรือ(.+) อย่างน้อยหนึ่งอย่าง$/.exec(l), cond = /^ถ้า(.+) แล้ว(.+)$/.exec(l), only = /^(.+) ก็ต่อเมื่อ(.+)$/.exec(l);
      if (or !== null) expect(WAYS.some((c) => [[or[1], or[2]], [or[2], or[1]]].some(([x = '', y = '']) => text(c[0]) === bare(x) && text(c[1]) === bare(y))), l).toBe(true);
      if (cond !== null) {
        // A cause and what comes of it, in that order: first to second, second to third, first to third, or the other cause of the second.
        const told = (x: string, y: string): boolean => text(x) === bare(cond[1] ?? '') && text(y) === bare(cond[2] ?? '');
        expect(CHAINS.some(([a, b, c, d]) => told(a, b) || told(b, c) || (d !== '' && told(d, b)) || (told(a, c) && !FAR.some((x) => cond[1]?.startsWith(x)))) || [...WAYS, ...NEEDS_FIRST].some(([, b, c]) => told(b, c)) || NEEDS_LAST.some(([a, b]) => told(a, b)), l).toBe(true);
      }
      if (only !== null) {
        // What cannot do without something, and then that something: never one cause among several.
        const needs = (x: string, y: string): boolean => text(x) === bare(only[2] ?? '') && text(y) === bare(only[1] ?? '');
        expect(NEEDS_FIRST.some(([a, b]) => needs(a, b)) || NEEDS_LAST.some(([, b, c]) => needs(b, c)), l).toBe(true);
      }
    }
  });
  it('lists for each place only pairs that exist, and never both "ทุกคน" and "ไม่มีใคร" for one pair', () => {
    for (const p of PLACES) {
      expect(new Set(p.traits).size).toBe(p.traits.length);
      for (const e of p.every) { const [a = '', b = ''] = e.split('>'); expect(p.traits[Number(a)] !== undefined && p.traits[Number(b)] !== undefined && a !== b, `${p.where} ${e}`).toBe(true); expect(p.never).not.toContain([a, b].sort().join('-')); }
      for (const e of p.never) { const [a = '', b = ''] = e.split('-'); expect(Number(a) < Number(b) && p.traits[Number(b)] !== undefined, `${p.where} ${e}`).toBe(true); }
    }
  });
  it('tells at least 300 different single "ถ้า" questions on each level, with a "ไม่" in the sentence only on the second', () => {
    for (const level of [1, 2] as const) {
      const all = draw('logic-if', level, 3000);
      expect(new Set(all.map(questionKey)).size).toBeGreaterThanOrEqual(300);
      for (const i of all) expect(linesOf(i).slice(0, -1).some((l) => l.includes('ไม่')), i.stem).toBe(level === 2);
    }
  });
});

describe('the look of the choices', () => {
  const bare = (t: string): string => t.replace(/จะ|ไม่|ได้/g, ''), minus = (t: string): boolean => t.includes('ไม่'), share = (n: number, of: number): number => n / Math.max(1, of);
  const kinds = IF.flatMap((level) => (level === 4 ? ['logic.or', 'logic.only-if'] : level === 3 ? ['logic.if-chain'] : ['logic.if']).map((p): [Level, string] => [level, p]));
  const of = (level: Level, pattern: string): Item[] => draw(ifAt(level), level, 2500).filter((i) => i.pattern === pattern);
  /** The choice about an event that no other choice speaks of, or nothing when all three do. */
  const odd = (i: Item): string | undefined => { const said = i.choices.filter((c) => !isNone(c)), single = said.filter((c) => said.filter((x) => bare(x) === bare(c)).length === 1); return single.length === 1 ? single[0] : undefined; };
  it.each(kinds)('level %i %s: the odd choice, its opposite number and the pair are right in fair shares', (level, pattern) => {
    const all = of(level, pattern), keyed = all.filter((i) => !isNone(i.choices[i.answer] ?? '')), key = (i: Item): string => i.choices[i.answer] ?? '';
    for (const i of all) expect(odd(i), i.choices.join()).toBeDefined();
    const right = share(all.filter((i) => key(i) === odd(i)).length, all.length);
    expect(right).toBeGreaterThan(0.17); expect(right).toBeLessThan(0.35);
    const pair = keyed.filter((i) => key(i) !== odd(i)), opposite = share(pair.filter((i) => minus(key(i)) !== minus(odd(i) ?? '')).length, pair.length);
    expect(opposite).toBeGreaterThan(0.33); expect(opposite).toBeLessThan(0.67);
  });
  it.each(kinds)('level %i %s: no guess from the mix of choices, even beside the known fact, is right 45%% of the time', (level, pattern) => {
    const all = of(level, pattern);
    const known = (i: Item): string => linesOf(i).find((l) => !/^ถ้า| หรือ|ก็ต่อเมื่อ/.test(l)) ?? '';
    const looks: Record<string, (i: Item, c: string) => string> = {
      words: (_, c) => (minus(c) ? '-' : '+'), pair: (i, c) => (c === odd(i) ? 'odd' : 'pair'), both: (i, c) => (c === odd(i) ? 'odd' : 'pair') + (minus(c) ? '-' : '+'),
      fact: (i, c) => (minus(known(i)) ? 'f-' : 'f+') + (minus(c) ? '-' : '+'), length: (i, c) => String(i.choices.filter((x) => x.length < c.length).length),
    };
    for (const [name, look] of Object.entries(looks)) {
      const type = (i: Item, c: string): string => (isNone(c) ? 'none' : look(i, c)), mix = (i: Item): string => i.choices.map((c) => type(i, c)).sort().join(' '), learnt = new Map<string, Map<string, number>>();
      all.forEach((i, k) => { if (k % 2 === 1) return; const m = learnt.get(mix(i)) ?? new Map<string, number>(), t = type(i, i.choices[i.answer] ?? ''); m.set(t, (m.get(t) ?? 0) + 1); learnt.set(mix(i), m); });
      let right = 0, tried = 0;
      all.forEach((i, k) => {
        if (k % 2 === 0) return;
        const types = i.choices.map((c) => type(i, c)), m = learnt.get(mix(i)), odds = types.map((t) => (m?.get(t) ?? 0) / types.filter((x) => x === t).length), top = Math.max(...odds);
        tried++;
        if (odds[i.answer] === top) right += 1 / odds.filter((o) => o === top).length;
      });
      expect(right / tried, name).toBeLessThan(0.45);
    }
  });
  it.each(kinds)('level %i %s: no choice repeats or denies a printed line', (level, pattern) => {
    for (const i of of(level, pattern)) { const lines = linesOf(i).map(bare); for (const c of i.choices) expect(lines, `${i.stem}\n${c}`).not.toContain(bare(c)); }
  });
  it.each([['logic.only-if', /ก็ต่อเมื่อ/], ['logic.or', / หรือ/]] as const)('%s: in most questions the answer cannot be had without that line', (pattern, word) => {
    const all = of(4, pattern), needs = all.filter((i) => {
      if (isNone(i.choices[i.answer] ?? '')) return false;
      const rest = { ...i, stem: i.stem.split('\n').filter((l) => !word.test(l)).join('\n') };
      return solveIf(rest, true).must[i.answer] === false;
    });
    expect(share(needs.length, all.length)).toBeGreaterThan(0.5);
  });
  it.each(GROUPS)('groups level %i: "ยังสรุปแน่ชัดไม่ได้" is right in 15 to 30%%, and nothing else in the choices tells', (level) => {
    const all = draw(groupsAt(level), level, 1500), none = share(all.filter((i) => isNone(i.choices[i.answer] ?? '')).length, all.length);
    expect(none).toBeGreaterThan(0.15); expect(none).toBeLessThan(0.31);
  });
  it('keeps to words that fit the story', () => {
    const text = [CHAINS, WAYS, NEEDS_FIRST, NEEDS_LAST].flat(2).join('\n');
    expect(text).not.toMatch(/ครูใหญ่|เปิดแผงสาย|คืนนี้|พรุ่งนี้|วันนี้|เมื่อวาน/);
  });
});

describe('the old logic templates', () => {
  const PRINTS: Record<string, string> = {
    'logic-syllogism:1': '546a3ce6d5e29e4a81e7b40c', 'logic-syllogism:2': '05df87c921dd95a7dc6c0986', 'logic-syllogism:3': '8674118d5e285173fca660f7', 'logic-syllogism:4': '5ca1fa6809f988c8a15a1e64',
    'logic-conditional:1': 'b5fc45fa3819e5bac3f163f9', 'logic-conditional:2': '2a5c3f231236c26977b7e87b', 'logic-conditional:3': 'ba724d5761a51278e0f5bae0',
  };
  it('are retired, and an answered question still opens exactly as it was', () => {
    for (const [key, print] of Object.entries(PRINTS)) {
      const [id = '', level] = key.split(':'), h = createHash('sha256');
      expect(TEMPLATES.find((t) => t.id === id)?.retired).toBe(true);
      for (const s of seeds(120)) h.update(JSON.stringify(generateSet(id, Number(level) as Level, s)));
      expect(h.digest('hex').slice(0, 24), key).toBe(print);
    }
  });
  it('have live templates for every level the lessons teach', () => {
    expect(allTemplatesFor('logic').map((t) => [t.id, t.levels])).toEqual([['logic-groups', [1, 2, 3]], ['logic-if', [1, 2]], ['logic-groups-more', [4]], ['logic-if-more', [3, 4]]]);
  });
});

describe('why a choice cannot be concluded', () => {
  const made = (['logic-if-more', 'logic-groups-more', 'logic-groups', 'logic-if'] as const).flatMap((id) => {
    const t = TEMPLATES.find((x) => x.id === id);
    return t === undefined ? [] : t.levels.flatMap((l) => Array.from({ length: 40 }, (_, s) => generateSet(id, l, s + 1)).flat());
  });
  it('says so first, then a case that fits every line, without "ข้อมูลยังจริงครบ แต่ข้อนี้ไม่จริง"', () => {
    expect(made.length).toBeGreaterThan(100);
    for (const i of made) for (const [k, w] of (i.why ?? []).entries()) {
      expect(w, i.ref).not.toMatch(/จริงครบ|ข้อนี้ไม่จริง/);
      if (k !== i.answer && w.includes('ตรงกับข้อมูลทุกบรรทัด')) expect(w, i.ref).toMatch(/^สรุปไม่ได้/);
    }
  });
  it('walks through every wrong choice when nothing can be concluded', () => {
    const none = made.filter((i) => i.choices[i.answer] === 'ยังสรุปแน่ชัดไม่ได้จากข้อมูลนี้' && i.pattern.startsWith('logic.') && i.steps[0]?.includes('กี่แบบ'));
    expect(none.length).toBeGreaterThan(5);
    for (const i of none) for (const c of i.choices.filter((_, k) => k !== i.answer)) expect(i.steps.join('\n'), `${i.ref} ${c}`).toContain(`“${c}” สรุปไม่ได้`);
  });
});
