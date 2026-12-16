import { describe, expect, it } from 'vitest';
import { generateSet } from '../src/engine/generate.ts';
import { classicPercent } from '../src/engine/generators/math-classic-percent.ts';
import { mathEquationMoreTemplates } from '../src/engine/generators/math-equation-more.ts';
import { mathNumberMoreTemplates } from '../src/engine/generators/math-number-more.ts';
import { mathPercentMoreTemplates } from '../src/engine/generators/math-percent-more.ts';
import { mathRateMoreTemplates } from '../src/engine/generators/math-rate-more.ts';
import { mathRatioMoreTemplates } from '../src/engine/generators/math-ratio-more.ts';
import { at, numbersIn } from './word-problems.ts';

/** What a learner reads must have one reading, one way to write percent, and amounts met in real life. */
const items = [mathPercentMoreTemplates, mathRatioMoreTemplates, mathRateMoreTemplates, mathNumberMoreTemplates, mathEquationMoreTemplates].flat()
  .flatMap((t) => t.levels.flatMap((level) => Array.from({ length: 90 }, (_, i) => i).flatMap((i) => generateSet(t.id, level, 8800000 + i * 41 + level))));
const read = (i: (typeof items)[number]): string[] => [i.stem, ...i.choices, ...(i.why ?? []), ...i.steps, i.trap].filter((s) => s !== undefined);
const stems = items.map((i) => i.stem), all = items.flatMap(read), num = (s: string | undefined): number => Number((s ?? '').replace(/,/g, ''));
/** Every match in the stems. A rule that meets no question says nothing, so one at least must be there. */
const found = (re: RegExp): RegExpMatchArray[] => { const list = stems.flatMap((s) => [...s.matchAll(re)]); expect(list.length, String(re)).toBeGreaterThan(0); return list; };
const none = (re: RegExp, texts = all): void => { expect(texts.filter((s) => re.test(s)).slice(0, 3), String(re)).toEqual([]); };
const within = (re: RegExp, low: number, high: number): void => { for (const m of found(re)) { const v = num(m[1]); expect(v >= low && v <= high, m[0]).toBe(true); } };

describe('one reading', () => {
  it('names the price that is left, the discount, and the speed', () => {
    none(/ลดราคาขาย|เสื้อลดราคาตัวละ/); found(/ลดเหลือ\S*ละ [\d,]+ บาท จนขายหมด/g); found(/เสื้อลดราคาให้ตัวละ/g);
    none(/(?:ช้าลง|เร็วขึ้น|แพงขึ้น|ถูกลง) ?(?:ร้อยละ )?\d+%?/, stems); found(/ความเร็ว\S*ลดลง/g);
  });
  it('a borrower pays the interest and does not get it', () => { none(/(?:กู้เงิน(?!ให้)\S* .*จะได้ดอกเบี้ย)/, stems.filter((s) => !/ให้\S*กู้/.test(s))); });
});

describe('one voice', () => {
  it('a question writes % or ร้อยละ, never both', () => {
    for (const i of items) { const text = read(i).join(' '); expect(/\d%|เปอร์เซ็นต์/.test(text) && text.includes('ร้อยละ'), i.stem).toBe(false); }
  });
  it('no reason says only that 2 was one too many', () => { none(/^(?:คูณ 2 เกินมา|หารสองเกินมา|คูณ 2 ซ้ำอีกครั้ง|นับ(?:เกิน|ขาด)ไป 1 \S+|เอาสองค่ามาเฉลี่ยกัน|นับเกินไป 1 ส่วน|คิดจากคนละฐาน)$/); });
});

describe('the classic percent templates', () => {
  it('put a word and a space before a percent, and work with parts and not with a bare percent', () => {
    const texts = classicPercent.flatMap((t) => t.levels.flatMap((level) => Array.from({ length: 60 }, (_, i) => i).flatMap((i) => generateSet(t.id, level, 8900000 + i * 37 + level).flatMap(read))));
    expect(texts.length).toBeGreaterThan(1000); none(/ดอกเบี้ยรวม|หนึ่งตัวร้อยละ|= ร้อยละ 80$|100 − \d+ = ร้อยละ/, texts);
  });
});

describe('amounts met in real life', () => {
  it('things cost what they cost', () => {
    within(/หม้อหุงข้าว(?:มา)?ราคา ([\d,]+)/g, 300, 2500); within(/พัดลม(?:มา)?ราคา ([\d,]+)/g, 300, 2000); within(/โทรทัศน์(?:มา)?ราคา ([\d,]+)/g, 4000, 20000);
  });
  it('a repair, a delivery and a deposit are small next to the price', () => {
    for (const m of found(/จักรยานยนต์เก่ามา ([\d,]+) บาท จ่ายค่าซ่อมอีก ([\d,]+)/g)) expect(num(m[2]), m[0]).toBeLessThanOrEqual(0.35 * num(m[1]));
    for (const m of found(/ราคา ([\d,]+) บาท ค่าส่ง ([\d,]+)/g)) expect(num(m[2]), m[0]).toBeLessThanOrEqual(0.15 * num(m[1]));
    for (const s of stems.filter((t) => t.includes('ฝากประจำ'))) for (const m of s.matchAll(/(?:ร้อยละ )?(\d+(?:\.\d+)?)(?:% ต่อปี| ต่อปี)/g)) expect(num(m[1]), s).toBeLessThanOrEqual(3);
  });
  it('rent takes at most 35% of a salary', () => {
    for (const s of stems) for (const m of s.matchAll(/ค่าเช่าบ้าน (\d+)\/(\d+) ของเงินเดือน/g)) expect(num(m[1]) / num(m[2]), s).toBeLessThanOrEqual(0.35);
    for (const s of stems) for (const m of s.matchAll(/ค่าเช่าบ้าน(?:ร้อยละ)? ?(\d+)%? ของเงินเดือน/g)) expect(num(m[1]), s).toBeLessThanOrEqual(35);
  });
  it('the road to work takes at most an hour and a half, and nobody cycles for two hours to the market', () => {
    for (const s of stems.filter((t) => /ไปที่ทำงาน|ถึงที่ทำงานยาว/.test(t))) { const speed = /ความเร็ว ([\d.,]+)/.exec(s), far = /(?:ยาว|ห่างออกไป) ([\d.,]+) กิโล/.exec(s); if (speed && far) expect(num(far[1]) / num(speed[1]), s).toBeLessThanOrEqual(1.5); }
    for (const s of stems.filter((t) => /ขี่จักรยาน.*ความเร็ว.*(?:ตลาด|วัด|สวนสาธารณะ|โรงเรียน)ซึ่งอยู่ห่าง/.test(t))) expect(num(/ห่างออกไป ([\d.,]+)/.exec(s)?.[1]) / num(/ความเร็ว ([\d.,]+)/.exec(s)?.[1]), s).toBeLessThanOrEqual(1);
  });
  it('a ride there and back stays within a day', () => {
    const rides = stems.filter((s) => /ขาไปใช้ความเร็ว/.test(s) && !s.includes('ถึงในเวลา')); expect(rides.length).toBeGreaterThan(0);
    for (const s of rides) { const back = numbersIn(s), [a, b] = back.slice(-2) as [number, number]; expect(Math.max(a, b) <= 3 * Math.min(a, b), s).toBe(true); if (/มอเตอร์ไซค์/.test(s)) expect(Math.max(a, b), s).toBeLessThanOrEqual(64); if (back.length === 3) expect(at(back, 0) / a + at(back, 0) / b, s).toBeLessThanOrEqual(16); }
  });
  it('a mix keeps its sense', () => {
    for (const s of stems.filter((t) => /ใช้\S+เป็น \d เท่าของ/.test(t) && t.includes('น้ำเชื่อม'))) expect(s, s).not.toMatch(/ใช้น้ำเชื่อมเป็น \d เท่า/);
    for (const s of stems.filter((t) => /^ในกล่องมีสลาก รางวัล|^ในกล่องมีสลาก ใบ/.test(t) && !t.includes('ต้องเพิ่ม'))) {
      const of = (name: string): number => num(new RegExp(`${name} (\\d+) ใบ`).exec(s)?.[1] ?? 'x'), [big, small, blank] = [of('รางวัลใหญ่'), of('รางวัลเล็ก'), of('ใบเปล่า')];
      expect(big >= small || small >= blank || big >= blank, s).toBe(false);
    }
    for (const m of found(/หลอดดี (\d+) หลอด หลอดเสีย (\d+) หลอด (?!ต้องเพิ่ม)/g)) expect(num(m[1]), m[0]).toBeGreaterThan(num(m[2]));
  });
  it('people, sheets and walls have a believable size', () => {
    none(/ในงานแต่งงาน.*เป็น [3-9] เท่า|งานแต่งงาน.*(?:เป็น|กว่า) [3-9] เท่า|นักเรียนห้องหนึ่งมี/, stems);
    for (const s of stems.filter((t) => t.includes('ผ้ารองแก้ว'))) { const [a, b] = numbersIn(s) as [number, number], g = ((x: number, y: number): number => { while (y > 0) [x, y] = [y, x % y]; return x; })(a, b); expect(g >= 8 && g <= 15, s).toBe(true); }
    within(/ลังทรงสี่เหลี่ยมกว้าง \d+ เซนติเมตร ยาว (\d+)/g, 10, 120);
    for (const s of stems.filter((t) => t.startsWith('ผู้อบรม') && t.includes('คันละ'))) expect(Math.ceil((at(numbersIn(s), 0) - at(numbersIn(s), 1)) / at(numbersIn(s), 2)), s).toBeLessThanOrEqual(12);
    within(/เมล็ดพันธุ์ชนิดแรกงอก (\d+)/g, 50, 90);
  });
});
