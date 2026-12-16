import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { generateSet, questionKey, TEMPLATES } from '../src/engine/generate.ts';
import type { Item, Level } from '../src/engine/item.ts';
import { at, keyOf, numbersIn, valueOf } from './word-problems.ts';

/** What the founder must be able to believe in the ratio and rate questions, over many seeds. Everything is read from the print. */
const draw = (id: string, level: Level, pattern?: string, count = 300): Item[] => {
  const found: Item[] = [];
  for (let s = 1; found.length < count && s < count * 20; s += 1) for (const i of generateSet(id, level, s * 4099 + 17)) if (pattern === undefined || i.pattern === pattern) found.push(i);
  expect(found, `${id} ${pattern ?? ''}`).toHaveLength(count);
  return found;
};
const num = (s: string | undefined): number => Number((s ?? 'none').replaceAll(',', ''));
const one = (s: string, re: RegExp): number => { const m = re.exec(s); expect(m, `${String(re)} ${s}`).not.toBeNull(); return num(m?.[1]); };
const wrong = (i: Item): { value: number; text: string; why: string }[] => i.choices.flatMap((text, k) => (k === i.answer ? [] : [{ value: valueOf(text), text, why: i.why?.[k] ?? '' }]));
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b)), lcm = (a: number, b: number): number => (a / gcd(a, b)) * b;
const different = (items: readonly Item[]): number => new Set(items.map(questionKey)).size;
/** Amounts printed after a word: "ความเร็ว 60" gives 60. */
const after = (s: string, re: RegExp): number[] => [...s.matchAll(re)].map((m) => num(m[1]));

const RATIO: readonly (readonly [string, readonly Level[]])[] = [['math.ratio-part', [2]], ['math.ratio-join', [3]], ['math.ratio-change', [3, 4]], ['math.average-change', [3]], ['math.group-size', [4]], ['math.blend', [4]], ['math.statistics', [2, 3]], ['math.average-member-3', [2, 3]], ['math.weighted-average-3', [3, 4]], ['math.mixture-3', [3, 4, 5]]];
const RATE: readonly (readonly [string, readonly Level[]])[] = [['math.distance', [1, 2]], ['math.meet', [2, 3]], ['math.head-start', [3]], ['math.speed-legs', [3]], ['math.proportion', [1, 2]], ['math.pipes', [3]], ['math.work-part', [4]], ['math.meeting-3', [2, 3]], ['math.average-speed-3', [3, 4]], ['math.work-together-3', [2, 3, 4]], ['math.workers-days-3', [1, 2, 3]]];
const rows = (list: typeof RATIO): (readonly [string, Level])[] => list.flatMap(([id, levels]) => levels.map((l) => [id, l] as const));

describe('1 and 2: a ratio that changes', () => {
  /** The start, the end and the change, worked out from the print. */
  const moved = (i: Item): { was: number; by: number } => {
    const [a, b] = numbersIn(/\d+ : \d+/.exec(i.stem)?.[0] ?? '') as [number, number], steps = i.steps[0] ?? '', was = one(steps, /กับ\S+ ([\d,]+) \S+$/);
    expect(a / b, i.stem).toBeGreaterThan(0); return { was, by: keyOf(i) };
  };
  it('at most doubles what there is, and mostly adds far less', () => {
    const list = draw('math.ratio-change', 4, 'math.ratio-change-need').map(moved);
    for (const { was, by } of list) expect(by / was).toBeLessThanOrEqual(1);
    expect(list.filter(({ was, by }) => by <= 0.6 * was).length / list.length).toBeGreaterThan(0.7);
  });
  it('raises pay by no more than about a third', () => { for (const i of draw('math.ratio-change', 4, 'math.ratio-change-need', 400).filter((x) => x.stem.includes('ขึ้นเงินเดือน'))) { const { was, by } = moved(i); expect(by / was, i.stem).toBeLessThanOrEqual(0.36); } });
  it('asks how many must go, and never takes more than half', () => {
    for (const i of draw('math.ratio-change', 4, 'math.ratio-change-leave')) {
      expect(i.stem).toMatch(/ต้อง(?:ย้าย|ถอน|หยิบ|ขาย)\S* ?\S*กี่\S+ อัตราส่วนจึงจะเป็น/); expect(i.stem).not.toContain('เพิ่ม');
      const { was, by } = moved(i); expect(by / was, i.stem).toBeLessThanOrEqual(0.5);
    }
  });
  it('says when the new ratio holds: after the change', () => {
    for (const i of draw('math.ratio-change', 3)) { expect(i.stem).toMatch(/ (?:หลัง|อีก \d+ ปีข้างหน้า).* อัตราส่วน\S+(?: \S+)*จะเป็นเท่าไร$/); expect(i.stem).not.toMatch(/แล้ว อัตราส่วน/); }
  });
  it('never warns that a part is not itself', () => { for (const i of draw('math.ratio-change', 4)) { const m = /1 ส่วนใหม่คือ ([\d,]+) ไม่ใช่ ([\d,]+)/.exec(i.trap ?? ''); if (m) expect(m[1], i.trap).not.toBe(m[2]); } });
});

describe('3: two ratios joined', () => {
  const ratios = (s: string): number[][] => (s.match(/\d+ : \d+/g) ?? []).map(numbersIn);
  it('gives no part of 1 and no choice of 1 when an amount is asked', () => {
    for (const i of draw('math.ratio-join', 3, 'math.ratio-join-amount')) { for (const r of ratios(i.stem)) expect(Math.min(...r), i.stem).toBeGreaterThan(1); for (const c of i.choices) expect(valueOf(c), i.choices.join(' | ')).toBeGreaterThan(1); }
  });
  it('puts the shared name in the middle, first in both, and last in both', () => {
    const steps = draw('math.ratio-join', 3).map((i) => i.steps[0] ?? ''), turned = steps.filter((s) => s.includes('สลับเป็น')).length;
    expect(turned / steps.length).toBeGreaterThan(0.25); expect(turned / steps.length).toBeLessThan(0.75);
  });
});

describe('4: one or two that join an average', () => {
  // How far from the old average a new one may be, by what the story is about.
  const NEAR: readonly (readonly [RegExp, number])[] = [[/คะแนน/, 22], [/อายุเฉลี่ย/, 14], [/ชาม/, 40], [/กิโลกรัม/, 12], [/หน่วย/, 70], [/ลูก/, 35]];
  it('keeps the newcomer near the others', () => {
    for (const level of [2, 3] as const) for (const i of draw('math.average-member-3', level)) {
      const [, mean = 0, , x = 0] = numbersIn(i.stem), each = /จะเป็น\S*กี่/.test(i.stem) ? x : keyOf(i), near = NEAR.find(([re]) => re.test(i.stem))?.[1] ?? 0;
      expect(Math.abs(each - mean), `${i.stem} ${each}`).toBeLessThanOrEqual(near);
    }
  });
  it('gives nobody a mark under 35 or over 100', () => { for (const i of draw('math.average-member-3', 3).filter((x) => x.stem.includes('คะแนน'))) { expect(keyOf(i), i.stem).toBeGreaterThanOrEqual(35); expect(keyOf(i), i.stem).toBeLessThanOrEqual(100); } });
});

describe('5: an average that changes', () => {
  it('offers nothing far too small or too large', () => {
    for (const i of draw('math.average-change', 3)) { const mean = at(numbersIn(i.stem), 1), key = keyOf(i); for (const w of wrong(i)) { expect(w.value, `${i.stem} ${w.text}`).toBeGreaterThanOrEqual(0.44 * Math.min(mean, key)); expect(w.value, `${i.stem} ${w.text}`).toBeLessThanOrEqual(2.01 * Math.max(mean, key)); } }
  });
  it('lets only a believable day, box or person leave', () => { for (const i of draw('math.average-change', 3, 'math.average-change-leaves').filter((x) => /(?:วันแรก|ใบที่ยกออก|คนที่ลาออก)\S*กี่/.test(x.stem))) { const mean = at(numbersIn(i.stem), 1); expect(keyOf(i), i.stem).toBeGreaterThanOrEqual(0.4 * mean); expect(keyOf(i), i.stem).toBeLessThanOrEqual(2 * mean); } });
  it('corrects a copied number one operation at a time', () => { for (const i of draw('math.average-change', 3, 'math.average-change-copied')) { expect(i.steps).toHaveLength(4); for (const s of i.steps) expect(s.match(/ [+−×÷] /g), s).toHaveLength(1); } });
});

describe('6: mixtures and groups', () => {
  it('thins vinegar for cooking to 8% at most', () => {
    const list = ([3, 4, 5] as const).flatMap((l) => draw('math.mixture-3', l, undefined, 400)).filter((i) => i.stem.includes('น้ำส้มสายชู')); expect(list.length).toBeGreaterThan(50);
    for (const i of list) { const end = i.pattern === 'math.mixture' ? keyOf(i) : at(after(i.stem, /(\d+)%/g), 1); expect(end, i.stem).toBeLessThanOrEqual(8); }
  });
  it('mixes strong and weak vinegar nowhere else', () => { for (const i of draw('math.blend', 4, undefined, 600)) expect(i.stem).not.toContain('น้ำส้มสายชู'); });
  it.each([...rows(RATIO), ...rows(RATE)].filter(([id]) => id !== 'math.ratio-part'))('%s level %i quotes a number in every reason', (id, level) => { for (const i of draw(id, level)) for (const w of wrong(i)) { expect(w.why, i.stem).toMatch(/\d/); expect(w.why, i.stem).not.toMatch(/^นี่คือ/); } });
});

describe('7 and 8: kinds with a name of their own', () => {
  const ASKS: readonly (readonly [string, Level, string, RegExp])[] = [
    ['math.blend', 4, 'math.blend-price', /ต้นทุนของที่ผสมแล้วกิโลกรัมละกี่บาท$/], ['math.blend', 4, 'math.blend-price-add', /ต้องผสม\S+กิโลกรัมละ [\d,]+ บาท กี่กิโลกรัม/],
    ['math.mixture-3', 3, 'math.mixture', /ความเข้มข้นกี่เปอร์เซ็นต์$/], ['math.mixture-3', 4, 'math.mixture-add', /ต้อง(?:เติม|เท)น้ำเปล่า\S*กี่/], ['math.mixture-3', 4, 'math.mixture-total', /ทั้งหมดกี่/], ['math.mixture-3', 5, 'math.mixture-more', /ไปแล้ว .*ต้องเติมอีกกี่/],
    ['math.workers-days-3', 3, 'math.workers-days-midway', /แต่พอทำไปได้ .*ต้องทำต่ออีกกี่/],
  ];
  it.each(ASKS)('%s level %i: %s', (id, level, pattern, ask) => {
    for (const i of draw(id, level, pattern)) expect(i.stem).toMatch(ask);
    for (const i of draw(id, level).filter((x) => x.pattern !== pattern)) expect(i.stem, i.pattern).not.toMatch(ask);
  });
});

describe('the templates that were replaced', () => {
  // Taken from the generators as they were before the third versions, so a question already answered is rebuilt as it was.
  const PRINTS: Readonly<Record<string, string>> = {
    'math.average-member-2': '52ad7f974003fafc', 'math.weighted-average-2': 'fb88a02a38eeb8a3', 'math.mixture-2': '8e83a57fce969490', 'math.meeting-2': '472d1de4f1ecc328',
    'math.average-speed-2': '7130237ae2e386ff', 'math.work-together-2': '991d949706457035', 'math.workers-days-2': '93927eaf3d1a1950',
  };
  it.each(Object.entries(PRINTS))('%s still draws what it drew', (id, print) => {
    const t = TEMPLATES.find((x) => x.id === id); expect(t?.retired).toBe(true);
    const hash = createHash('sha256'); for (const l of t?.levels ?? []) for (let s = 1; s <= 200; s += 1) hash.update(JSON.stringify(generateSet(id, l, s * 613 + 7)));
    expect(hash.digest('hex').slice(0, 16)).toBe(print);
  });
});

describe('9: wrong choices are mistakes, not the key moved by one', () => {
  it.each([...rows(RATE), ['math.weighted-average-3', 4] as const])('%s level %i', (id, level) => {
    for (const i of draw(id, level)) for (const w of wrong(i)) {
      // A bare "one too many" names no operation. What is counted once too often must be said.
      expect(w.why, i.stem).not.toMatch(/^(?:นับ(?:เกิน|ขาด)ไป 1 \S+|นับเกินไป \d+ นาที|คำตอบ(?:บวก|ลบ) \d|คิดเลขผิด)/);
    }
    const close = draw(id, level).filter((i) => wrong(i).filter((w) => Math.abs(w.value - keyOf(i)) <= 2 && !numbersIn(i.stem).includes(w.value)).length === 3 && keyOf(i) > 12);
    expect(close.map((i) => `${i.stem} ${i.choices.join(' | ')}`)).toEqual([]);
  });
});

describe('10: many different questions', () => {
  it.each([['math.speed-legs', 3, 'math.speed-legs-back'], ['math.distance', 2, 'math.distance-speed'], ['math.distance', 2, 'math.distance-far']] as const)('%s level %i: %s', (id, level, pattern) => { expect(different(draw(id, level, pattern, 600))).toBeGreaterThanOrEqual(400); });
});

describe('11: believable times', () => {
  /** Shortest and longest for one alone, and the longest for any time in the question. */
  const TANKS: readonly (readonly [string, 'ชั่วโมง' | 'นาที', number, number, number])[] = [['ถังเก็บน้ำ', 'ชั่วโมง', 2, 18, 24], ['บ่อปลา', 'ชั่วโมง', 3, 30, 48], ['สระว่ายน้ำ', 'ชั่วโมง', 6, 36, 60], ['อ่างอาบน้ำ', 'นาที', 6, 40, 60], ['ตู้ปลา', 'นาที', 5, 45, 60], ['ถังลม', 'นาที', 4, 40, 60], ['ไซโล', 'ชั่วโมง', 4, 30, 48], ['ถังนม', 'นาที', 12, 72, 90], ['ถังน้ำรถดับเพลิง', 'นาที', 6, 45, 60]];
  it('fills and empties each tank in a time that suits it', () => {
    for (const i of draw('math.pipes', 3, undefined, 900)) {
      const row = TANKS.find(([name]) => i.stem.includes(name)); expect(row, i.stem).toBeDefined(); if (row === undefined) continue;
      const [, unit, least, longest, total] = row, printed = after(i.stem, /(?:ใน|ไปก่อน) ?([\d,]+) (?:ชั่วโมง|นาที)/g);
      expect(i.stem).toContain(unit);
      for (const t of after(i.stem, /อย่างเดียว \S+(?: \S+)?(?:เต็ม|หมด)\S*ใน ([\d,]+)/g)) { expect(t, i.stem).toBeGreaterThanOrEqual(least); expect(t, i.stem).toBeLessThanOrEqual(longest); }
      for (const t of [...printed, keyOf(i)]) expect(t, i.stem).toBeLessThanOrEqual(total);
    }
  });
  it('lets nobody chase or ride towards another for more than 6 hours', () => {
    for (const [id, level] of [['math.meet', 2], ['math.meet', 3], ['math.meeting-3', 2], ['math.meeting-3', 3]] as const) for (const i of draw(id, level)) {
      if (/กี่ชั่วโมง$/.test(i.stem)) expect(keyOf(i), i.stem).toBeLessThanOrEqual(6);
      for (const t of after(i.stem, /ผ่านไป (\d+) ชั่วโมง/g)) expect(t, i.stem).toBeLessThanOrEqual(6);
    }
  });
  it('lets a chase that starts late end within 7 hours or three quarters of an hour', () => {
    for (const i of draw('math.head-start', 3, 'math.head-start-time')) expect(keyOf(i) + (i.stem.includes('จึงถูกตามทัน') ? 0 : one(i.stem, /อีก (\d+) (?:ชั่วโมง|นาที)ต่อมา/)), i.stem).toBeLessThanOrEqual(i.stem.includes('ชั่วโมงละ') ? 7 : 54);
  });
});

describe('12: one set of names', () => {
  it.each(rows(RATE))('%s level %i', (id, level) => {
    for (const i of draw(id, level)) { const read = [...i.steps, i.trap ?? '', ...(i.why ?? [])].join(' '); expect(read).not.toMatch(/\d ชิ้น|ชิ้นงาน|ใกล้กันขึ้น|ใกล้เข้ามา|ห่างลดลง(?<!ระยะห่างลดลง)/); }
  });
  it('a share of work is ส่วน, and a closing gap is ระยะห่างลดลง', () => {
    for (const [id, level] of [['math.pipes', 3], ['math.work-part', 4], ['math.work-together-3', 3]] as const) for (const i of draw(id, level)) expect(i.steps[0], i.stem).toMatch(/เป็น \d+ ส่วน/);
    for (const i of [...draw('math.meeting-3', 3), ...draw('math.meet', 3, 'math.meet-chase'), ...draw('math.head-start', 3)]) if (!i.stem.includes('ทาสี')) expect(i.steps.join(' '), i.stem).toContain('ระยะห่างลดลง');
  });
});

describe('13: a distance that is not given', () => {
  it('is found within five times the faster speed', () => {
    const untold = [...draw('math.average-speed-3', 4, undefined, 600), ...draw('math.average-speed-3', 3, undefined, 600)].filter((i) => /^สมมติ/.test(i.steps[0] ?? '')); expect(untold.length).toBeGreaterThan(150);
    for (const i of untold) {
      const speeds = after(i.stem, /ความเร็ว (\d+) กิโลเมตรต่อ/g), both = speeds.length === 2 ? speeds : [at(speeds, 0), keyOf(i)], [a = 1, b = 1] = both;
      expect(lcm(a, b), i.stem).toBeLessThanOrEqual(5 * Math.max(a, b)); expect(one(i.steps[0] ?? '', /([\d,]+) กิโลเมตร/), i.stem).toBeLessThanOrEqual(5 * Math.max(a, b));
    }
    const bare = draw('math.speed-legs', 3, 'math.speed-legs-back', 600).filter((i) => /^สมมติ/.test(i.steps[0] ?? '')); expect(bare.length).toBeGreaterThan(20);
    for (const i of bare) expect(one(i.steps[0] ?? '', /ทางยาว ([\d,]+)/), i.stem).toBeLessThanOrEqual(5 * Math.max(...after(i.stem, /ความเร็ว (\d+) กิโลเมตรต่อ/g)));
  });
});

describe('14: what one pair of hands can do', () => {
  /** Most that one person, or one machine, does in a day or an hour. */
  const MOST: readonly (readonly [string, number])[] = [['ปูพื้น', 12], ['เย็บเสื้อ', 10], ['น้ำดื่ม', 500], ['ลำไย', 100], ['พิมพ์เอกสาร', 10], ['สร้างรั้ว', 6]];
  it('stays modest', () => { for (const i of draw('math.proportion', 2, 'math.proportion-three', 400)) { const [w = 1, d = 1, q = 0] = numbersIn(i.stem); expect(q / (w * d), i.stem).toBeLessThanOrEqual(MOST.find(([k]) => i.stem.includes(k))?.[1] ?? 0); expect(i.stem).not.toContain('เกี่ยวข้าว'); } });
});

describe('15: a number of parts that is found soon', () => {
  it.each([['math.pipes', 3], ['math.work-part', 4], ['math.work-together-3', 2], ['math.work-together-3', 3], ['math.work-together-3', 4]] as const)('%s level %i: at most 120, within four tries', (id, level) => {
    for (const i of draw(id, level, undefined, 600)) {
      const all = one(i.steps[0] ?? '', /เป็น ([\d,]+) ส่วน/), times = after(i.stem, /(?:ใน|เสร็จใน) ([\d,]+) (?:ชั่วโมง|นาที|วัน)/g);
      expect(all, i.stem).toBeLessThanOrEqual(120); expect(all / Math.max(...times), i.stem).toBeLessThanOrEqual(4);
    }
  });
});

describe('trips there and back', () => {
  it('ends a trip by boat, motorcycle or bicycle within eight hours in all', () => {
    const list = draw('math.speed-legs', 3, 'math.speed-legs-back', 900).filter((i) => /^เรือ|ขี่/.test(i.stem) && !(i.steps[0] ?? '').startsWith('สมมติ')); expect(list.length).toBeGreaterThan(100);
    for (const i of list) { const told = i.steps.find((s) => s.includes('เวลารวม')) ?? '', hours = after(told, /([\d.]+) ชั่วโมง$/g)[0]; expect(hours, i.stem).toBeLessThanOrEqual(8); expect(hours).toBeGreaterThan(0); }
  });
});
