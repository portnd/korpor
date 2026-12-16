import { describe, expect, it } from 'vitest';
import { clock, mathRateMoreTemplates, span } from '../src/engine/generators/math-rate-more.ts';
import { at, checkTemplates, numbersIn, type Solver } from './word-problems.ts';

const num = (s: string | undefined): number => Number((s ?? '').replaceAll(',', ''));
const all = (s: string, re: RegExp): number[] => [...s.matchAll(re)].map((m) => num(m[1]));
/** Speeds, distances, clock times and stretches of time, each in the order printed. Times are in minutes. */
const speeds = (s: string): number[] => all(s, /([\d,.]+) กิโลเมตรต่อชั่วโมง/g);
const roads = (s: string): number[] => all(s, /([\d,.]+) กิโลเมตร(?!ต่อ)/g);
const clocks = (s: string): number[] => [...s.matchAll(/(\d\d)\.(\d\d) น\./g)].map((m) => Number(m[1]) * 60 + Number(m[2]));
const times = (s: string): number[] => [...s.matchAll(/(\d+) ชั่วโมง(?: (\d+) นาที)?|(\d+) นาที/g)].map((m) => (m[3] === undefined ? Number(m[1]) * 60 + Number(m[2] ?? 0) : Number(m[3])));
/** One stretch: two of speed, distance and hours are printed. */
const leg = (s: string): { far: number; hours: number } => {
  const v = speeds(s)[0], d = roads(s)[0], t = times(s)[0], hours = t === undefined ? NaN : t / 60;
  if (v === undefined) return { far: d ?? NaN, hours };
  return d === undefined ? { far: v * hours, hours } : { far: d, hours: d / v };
};
const ends = (s: string, word: RegExp): boolean => word.test(s.slice(s.search(/[^\d]*$/)));

const solvers: Record<string, Solver> = {
  'math.distance': (s, item) => {
    const v = speeds(s)[0], d = roads(s), t = times(s)[0], c = clocks(s);
    if (s.includes('ต้องออกเดินทางกี่โมง')) return at(c, 0) - (at(d, 0) / (v ?? NaN)) * 60;
    if (s.includes('จะถึงกี่โมง')) return at(c, 0) + (at(d, 0) / (v ?? NaN)) * 60;
    if (s.includes('จะใช้เวลาเท่าไร')) return (at(d, 0) / (v ?? NaN)) * 60;
    if (ends(s, /ความเร็ว.*กี่กิโลเมตรต่อชั่วโมง/)) return s.includes('ไปแล้ว') ? ((at(d, 0) - at(d, 1)) * 60) / (t ?? NaN) : (at(d, 0) * 60) / (c.length === 2 ? at(c, 1) - at(c, 0) : t ?? NaN);
    if (s.includes('อีกกี่ชั่วโมง')) return (at(d, 0) - at(d, 1)) / (v ?? NaN);
    const gone = ((v ?? NaN) * (t ?? NaN)) / 60;
    expect(item.choices[0]).toMatch(/กิโลเมตร$/);
    return s.includes('ยังเหลือ') ? at(d, 0) - gone : gone;
  },
  'math.meet': (s) => {
    const v = speeds(s), d = roads(s)[0], t = times(s)[0], same = s.includes('ไปทางเดียวกัน');
    if (v.length === 1) return (d ?? NaN) / ((t ?? NaN) / 60) - at(v, 0);
    const change = same ? Math.abs(at(v, 0) - at(v, 1)) : at(v, 0) + at(v, 1);
    return d === undefined ? (change * (t ?? NaN)) / 60 : d / change;
  },
  // Walks the two of them minute by minute, or hour by hour, until the second has caught up.
  'math.head-start': (s) => {
    const x = all(s, /(?:ชั่วโมง|นาที)ละ ([\d,]+)/g), c = clocks(s), hourly = s.includes('ชั่วโมงละ'), per = hourly ? 60 : 1, ahead = (c.length === 2 ? at(c, 1) - at(c, 0) : at(times(s), 0)) / per;
    let first = at(x, 0) * ahead, second = 0, passed = 0;
    while (second < first) { first += at(x, 0); second += at(x, 1); passed += 1; }
    if (second !== first) return NaN;
    if (c.length === 2) return at(c, 1) + passed * per;
    if (s.includes('ตรงที่ห่างจาก')) return second;
    return s.includes('จึงถูกตามทัน') ? passed + ahead : passed;
  },
  'math.speed-legs': (s) => {
    if (s.includes('ขากลับ')) { const v = speeds(s), t = times(s), d = roads(s)[0] ?? 1; if (v.length === 1) return (2 * at(v, 0) * at(t, 0)) / (at(t, 0) + at(t, 1)); return (2 * d) / (d / at(v, 0) + d / at(v, 1)); }
    const [intro = '', ...parts] = s.split(/ช่วงแรก|ช่วงหลัง|จากนั้น|ช่วงที่เหลือ/), one = leg(parts[0] ?? '');
    if (s.includes('ช่วงที่เหลือ')) return (at(roads(intro), 0) - one.far) / (at(roads(intro), 0) / at(speeds(intro), 0) - one.hours);
    const two = leg(parts[1] ?? ''), rest = s.includes('นับเวลาพักด้วย') ? at(times(/(?:แวะ|พัก|จอด)\S* [^จ]*$/.exec(parts[0] ?? '')?.[0] ?? ''), 0) / 60 : 0;
    return (one.far + two.far) / (one.hours + two.hours + rest);
  },
  'math.proportion': (s) => {
    const x = numbersIn(s);
    if (x.length === 5) { const each = at(x, 2) / (at(x, 0) * at(x, 1)); return /ต้องใช้กี่(วัน|ชั่วโมง)/.test(s) ? at(x, 4) / (at(x, 3) * each) : at(x, 3) * at(x, 4) * each; }
    const pages = s.includes('เครื่องพิมพ์'), a = at(x, pages ? 1 : 0), b = at(x, pages ? 0 : 1), c = at(x, 2);
    const less = /พอสำหรับ|ก๊อก|ถึงที่หมาย|เที่ยวละ|อ่านหนังสือ|เครื่องจักร|แถวละ/.test(s), now = less ? (a * b) / c : (b / a) * c;
    return /เพิ่มจากเดิม|กว่าเดิม|เร็วขึ้น|น้อยลง/.test(s) ? Math.abs(now - b) : now;
  },
  'math.pipes': (s) => {
    // Hours alone, in the order printed: those that fill count up, those that empty count down.
    const rates = [...s.matchAll(/(เต็ม|หมด)(?:(?!เต็ม|หมด)\S)*ใน (\d+) (?:ชั่วโมง|นาที)/g)].map((m) => (m[1] === 'เต็ม' ? 1 : -1) / Number(m[2]));
    const now = /ตอนนี้(?:มี\S*อยู่|ถ้ามี)/.test(s) || /ถ้ามี\S*อยู่/.test(s) ? (s.includes('ครึ่งหนึ่ง') ? 0.5 : at(numbersIn(/(\d+)\/(\d+)/.exec(s)?.[0] ?? ''), 0) / at(numbersIn(/(\d+)\/(\d+)/.exec(s)?.[0] ?? ''), 1)) : null;
    if (s.includes('รั่ว')) {
      if (s.includes('ถ้าไม่รั่ว')) return 1 / (at(rates, 1) - at(rates, 0));
      return (now ?? 1) / (at(rates, 0) - at(rates, 1));
    }
    const up = s.slice(s.lastIndexOf('จะ')).startsWith('จะเต็ม'), all = rates.reduce((x, y) => x + y, 0), early = /ไปก่อน (\d+)/.exec(s);
    const level = (now ?? (s.includes('ว่าง') ? 0 : 1)) + (early ? Number(early[1]) * at(rates, 0) : 0);
    return ((up ? 1 : 0) - level) / all;
  },
  'math.work-part': (s) => {
    const x = numbersIn(s), [a, b, d] = [at(x, 0), at(x, 1), at(x, 2)], joined = s.includes('มาช่วย');
    const left = 1 - d / a - (joined ? 0 : d / b), more = left / (joined ? 1 / a + 1 / b : 1 / b);
    return s.includes('นับตั้งแต่') ? d + more : more;
  },
};

describe('distance, meeting, proportion and shared work: the added templates', () => {
  checkTemplates(mathRateMoreTemplates, solvers, {
    'math.distance': { 1: ['math.distance-far', 'math.distance-time', 'math.distance-speed'], 2: ['math.distance-far', 'math.distance-time', 'math.distance-speed', 'math.distance-clock'] },
    'math.meet': { 2: ['math.meet-toward', 'math.meet-away'], 3: ['math.meet-toward', 'math.meet-chase', 'math.meet-speed'] },
    'math.head-start': { 3: ['math.head-start-time', 'math.head-start-place', 'math.head-start-clock'] },
    'math.speed-legs': { 3: ['math.speed-legs-average', 'math.speed-legs-rest', 'math.speed-legs-back', 'math.speed-legs-missing'] },
    'math.proportion': { 1: ['math.proportion-direct', 'math.proportion-inverse'], 2: ['math.proportion-direct', 'math.proportion-inverse', 'math.proportion-three'] },
    'math.pipes': { 3: ['math.pipes-fill', 'math.pipes-empty', 'math.pipes-leak'] },
    'math.work-part': { 4: ['math.work-part-leaves', 'math.work-part-joins'] },
  });
});

describe('time in print', () => {
  it('prints stretches of time', () => {
    expect([20, 60, 80, 150].map(span)).toEqual(['20 นาที', '1 ชั่วโมง', '1 ชั่วโมง 20 นาที', '2 ชั่วโมง 30 นาที']);
    expect(() => span(0)).toThrow();
    expect(() => span(7.5)).toThrow();
  });
  it('prints the time of day', () => {
    expect([510, 600, 1439].map(clock)).toEqual(['08.30 น.', '10.00 น.', '23.59 น.']);
    expect(() => clock(-5)).toThrow();
    expect(() => clock(1440)).toThrow();
  });
});
