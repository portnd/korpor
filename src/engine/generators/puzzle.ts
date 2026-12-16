import type { Draft, Level, Template } from '../item.ts';
import type { Verdict } from '../linear.ts';
import type { Rng } from '../rng.ts';
import { targetVerdicts, VERDICT_CHOICES, VERDICT_TH, verdictChoice } from './verdicts.ts';

/** world[attribute][person] = index of that person's value */
type World = number[][];
interface Fact { text: string; test: (w: World) => boolean }

const NAMES = ['กิตติ', 'ขวัญ', 'จันทร์', 'ชัย', 'ดาว', 'ธีระ', 'นภา', 'พิมพ์', 'รัตน์', 'สุดา'];
interface Attribute { label: string; values: string[]; is: (v: string) => string; not: (v: string) => string; who: (v: string) => string }
const ATTRIBUTES: Attribute[] = [
  { label: 'อาชีพ', values: ['ครู', 'พยาบาล', 'วิศวกร', 'นักบัญชี', 'ตำรวจ', 'ทนายความ'], is: (v) => `เป็น${v}`, not: (v) => `ไม่ได้เป็น${v}`, who: (v) => `คนที่เป็น${v}` },
  { label: 'จังหวัดที่อยู่', values: ['เชียงใหม่', 'ขอนแก่น', 'ระยอง', 'สงขลา', 'ตราด', 'น่าน'], is: (v) => `อยู่จังหวัด${v}`, not: (v) => `ไม่ได้อยู่จังหวัด${v}`, who: (v) => `คนที่อยู่จังหวัด${v}` },
  { label: 'สีรถ', values: ['แดง', 'ขาว', 'ดำ', 'น้ำเงิน', 'เขียว', 'เทา'], is: (v) => `ขับรถสี${v}`, not: (v) => `ไม่ได้ขับรถสี${v}`, who: (v) => `คนที่ขับรถสี${v}` },
  { label: 'กีฬาที่เล่น', values: ['ว่ายน้ำ', 'แบดมินตัน', 'ฟุตบอล', 'เทนนิส', 'ปิงปอง', 'วิ่ง'], is: (v) => `เล่นกีฬา${v}`, not: (v) => `ไม่ได้เล่นกีฬา${v}`, who: (v) => `คนที่เล่นกีฬา${v}` },
];

function permutations(n: number): number[][] {
  if (n === 0) return [[]];
  return permutations(n - 1).flatMap((p) => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)]));
}
const PERMS = new Map([3, 4, 5].map((n) => [n, permutations(n)]));

const value = (w: World, a: number, p: number): number => w[a]?.[p] ?? -1;

function factPool(people: string[], attrs: Attribute[]): { direct: Fact[]; negative: Fact[]; link: Fact[]; unlink: Fact[] } {
  const direct: Fact[] = [], negative: Fact[] = [], link: Fact[] = [], unlink: Fact[] = [];
  const n = people.length;
  attrs.forEach((attr, a) => {
    people.forEach((name, p) => {
      for (let v = 0; v < n; v++) {
        const label = attr.values[v] ?? '';
        direct.push({ text: `${name}${attr.is(label)}`, test: (w) => value(w, a, p) === v });
        negative.push({ text: `${name}${attr.not(label)}`, test: (w) => value(w, a, p) !== v });
      }
    });
    attrs.forEach((other, b) => {
      if (b <= a) return;
      for (let v = 0; v < n; v++)
        for (let u = 0; u < n; u++) {
          const joined = (w: World): boolean => people.some((_, p) => value(w, a, p) === v && value(w, b, p) === u);
          const who = attr.who(attr.values[v] ?? ''), label = other.values[u] ?? '';
          link.push({ text: `${who}${other.is(label)}`, test: joined });
          unlink.push({ text: `${who}${other.not(label)}`, test: (w) => !joined(w) });
        }
    });
  });
  return { direct, negative, link, unlink };
}

function judgeFact(worlds: World[], f: Fact): Verdict {
  const hits = worlds.filter(f.test).length;
  return hits === worlds.length ? 'true' : hits === 0 ? 'false' : 'uncertain';
}

function draw(rng: Rng, level: Level): Draft[] | null {
  const n = level <= 2 ? 3 : level <= 4 ? 4 : 5;
  const people = rng.shuffle(NAMES).slice(0, n);
  const attrs = rng.shuffle(ATTRIBUTES).slice(0, 2).map((a) => ({ ...a, values: rng.shuffle(a.values).slice(0, n) }));
  const perms = PERMS.get(n) ?? [];
  const all: World[] = perms.flatMap((x) => perms.map((y) => [x, y]));
  const truth = rng.pick(all);
  const pool = factPool(people, attrs);
  const trueOf = (facts: Fact[]): Fact[] => rng.shuffle(facts.filter((f) => f.test(truth)));
  const sources = [trueOf(pool.link), trueOf(pool.negative), trueOf(pool.unlink), ...(level === 4 ? [] : [trueOf(pool.direct)])];

  // Add only clues that rule something out, and stop while a few arrangements are still possible.
  const maxWorlds = level === 1 ? 1 : level <= 3 ? 2 : 3;
  let worlds = all;
  const clues: Fact[] = [];
  for (let turn = 0; worlds.length > maxWorlds && turn < 60; turn++) {
    const clue = sources[turn % sources.length]?.shift();
    if (clue === undefined) continue;
    const left = worlds.filter(clue.test);
    if (left.length < worlds.length) { worlds = left; clues.push(clue); }
  }
  // Drop clues made redundant by later ones, so every printed line matters.
  for (const clue of [...clues]) {
    const without = clues.filter((c) => c !== clue);
    if (all.filter((w) => without.every((c) => c.test(w))).length === worlds.length) clues.splice(clues.indexOf(clue), 1);
  }
  if (worlds.length > maxWorlds || clues.length < 2 || clues.length > 9) return null;

  const stated = new Set(clues.map((c) => c.text));
  const conclusions: Record<Verdict, Fact[]> = { true: [], false: [], uncertain: [] };
  for (const f of rng.shuffle([...pool.direct, ...pool.link, ...pool.negative.filter(() => rng.chance(0.3))]))
    if (!stated.has(f.text)) conclusions[judgeFact(worlds, f)].push(f);

  const describe = (w: World): string => people.map((name, p) => `${name} ${attrs.map((a, i) => a.values[value(w, i, p)] ?? '').join('/')}`).join(' · ');
  const solved = worlds.length === 1
    ? [`จัดตารางแล้วได้แบบเดียว: ${worlds.map(describe).join('')}`]
    : [`จัดตารางแล้วเป็นไปได้ ${String(worlds.length)} แบบ`, ...worlds.map((w, i) => `แบบที่ ${String(i + 1)}: ${describe(w)}`)];
  const stimulus = {
    id: '', title: 'เงื่อนไข',
    text: [`${people.join(' ')} มี${attrs.map((a) => a.label).join('และ')}ไม่ซ้ำกัน`,
      ...attrs.map((a) => `${a.label}: ${rng.shuffle(a.values).join(' ')}`),
      ...rng.shuffle(clues).map((c) => `- ${c.text}`)].join('\n'),
  };
  const drafts: Draft[] = [];
  for (let q = 0; q < 3; q++) {
    let [va, vb] = targetVerdicts(rng);
    if (worlds.length === 1) { if (va === 'uncertain') va = 'true'; if (vb === 'uncertain') vb = 'false'; }
    const a = conclusions[va].shift(), b = conclusions[vb].shift();
    if (a === undefined || b === undefined) return null;
    const key = verdictChoice(va, vb);
    const why = (v: Verdict, i: number): string =>
      `ข้อสรุปที่ ${String(i)} ${VERDICT_TH[v]}: ${v === 'uncertain' ? 'จริงในบางแบบและเท็จในบางแบบ' : v === 'true' ? 'ตรงกับทุกแบบที่เป็นไปได้' : 'ไม่ตรงกับแบบใดเลย'}`;
    drafts.push({
      pattern: `puzzle.${String(n)}-people`, stimulus,
      stem: `ข้อสรุปที่ 1   ${a.text}\nข้อสรุปที่ 2   ${b.text}`,
      correct: VERDICT_CHOICES[key] ?? '', wrong: VERDICT_CHOICES.filter((_, i) => i !== key),
      steps: [...solved, why(va, 1), why(vb, 2)],
      trap: 'วาดตารางครั้งเดียวใช้ได้ทุกข้อในชุด และไล่ให้ครบทุกแบบก่อนตอบว่าไม่แน่ชัด',
    });
  }
  return drafts;
}

export const puzzleTemplates: Template[] = [
  { id: 'puzzle', skill: 'puzzle', levels: [1, 2, 3, 4, 5], draw, fixedOrder: VERDICT_CHOICES, retired: true },
];
