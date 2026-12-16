import { formatNumber, type Draft, type Level, type Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { nextFractions, nextValues, sameValue, type Fraction } from './series-rules.ts';

/** A wrong answer, with the mistake that leads to it. */
export interface Slip { value: number; why: string }

/** A printed number: commas, and a real minus sign. */
export const say = (v: number): string => (v < 0 ? `−${formatNumber(-v)}` : formatNumber(v));
export const gap = (v: number): string => (v < 0 ? `−${formatNumber(-v)}` : `+${formatNumber(v)}`);
/** A comma also splits thousands, so parts that hold such numbers are kept apart more clearly. */
export const joined = (parts: readonly string[], wide = ' และ '): string => parts.join(parts.some((p) => /\d,\d/.test(p)) ? wide : ', ');
export const list = (row: readonly number[]): string => joined(row.map(say), ' , ');
/** "64 − 13" or "64 + 13" */
export const move = (from: number, by: number): string => `${say(from)} ${by < 0 ? '−' : '+'} ${formatNumber(Math.abs(by))}`;
export const at = (row: readonly number[], i: number): number => {
  const v = row[i < 0 ? row.length + i : i];
  if (v === undefined) throw new RangeError(`index ${String(i)} outside row`);
  return v;
};
export const gapsOf = (row: readonly number[]): number[] => row.slice(1).map((v, i) => v - at(row, i));
export const count = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/** Three different slips, spread on both sides of the key so that its rank among the choices says nothing. */
export function pickSlips(rng: Rng, key: number, slips: readonly Slip[], fits: (v: number) => boolean = (v) => v > 0): Slip[] | null {
  const seen = new Set([key]), good: Slip[] = [];
  for (const s of slips) if (Number.isInteger(s.value) && fits(s.value) && !seen.has(s.value)) { seen.add(s.value); good.push(s); }
  if (good.length < 3) return null;
  const low = rng.shuffle(good.filter((s) => s.value < key)), high = rng.shuffle(good.filter((s) => s.value > key));
  const below = Math.max(3 - high.length, Math.min(rng.int(0, 3), low.length));
  return [...low.slice(0, below), ...high.slice(0, 3 - below)];
}

/** What happens to a + b, or a − b, when the tens are not kept right: a carry forgotten, or one that was not due. */
export function tens(a: number, b: number): Slip[] {
  const x = a % 10, y = Math.abs(b) % 10, small = Math.abs(b) <= 10;
  if (b > 0) {
    const units = `${move(a, b)} หลักหน่วย ${say(x)} + ${say(y)} = ${say(x + y)}`;
    if (x + y < 10) return [{ value: a + b + 10, why: `${units} ไม่ต้องทด แต่เผลอทด 1 จึงได้ ${say(a + b + 10)}` }];
    return small ? [] : [{ value: a + b - 10, why: `${units} ต้องทด 1 แต่ลืมทด จึงได้ ${say(a + b - 10)}` }];
  }
  if (x >= y) return [{ value: a + b - 10, why: `${move(a, b)} หลักหน่วย ${say(x)} − ${say(y)} = ${say(x - y)} ไม่ต้องยืม แต่เผลอลดหลักสิบลง 1 จึงได้ ${say(a + b - 10)}` }];
  return small ? [] : [{ value: a + b + 10, why: `${move(a, b)} หลักหน่วย ${say(x)} ลบ ${say(y)} ไม่พอ ต้องยืมหลักสิบ แต่ลืมลดหลักสิบลง 1 จึงได้ ${say(a + b + 10)}` }];
}

export interface Row { pattern: string; terms: number[]; steps: string[]; trap: string; slips: Slip[]; fits?: (v: number) => boolean }

/** Turns a row whose last number is the key into a question, unless another simple rule gives another number. */
export function ask(rng: Rng, row: Row): Draft | null {
  const shown = row.terms.slice(0, -1), key = at(row.terms, -1);
  if (row.terms.some((v) => !Number.isInteger(v) || Math.abs(v) > 9999)) return null;
  const readings = nextValues(shown);
  if (readings.size !== 1 || !readings.has(key)) return null;
  const wrong = pickSlips(rng, key, row.slips, row.fits);
  if (wrong === null) return null;
  return {
    pattern: row.pattern,
    stem: `จำนวนถัดไปคือข้อใด\n${shown.map(say).join('   ')}   …`,
    correct: say(key), wrong: wrong.map((s) => say(s.value)), why: wrong.map((s) => s.why),
    steps: row.steps, trap: row.trap,
  };
}
export const from = (start: number, gaps: readonly number[]): number[] => gaps.reduce((t, g) => [...t, at(t, -1) + g], [start]);

/** Gaps that change by the same amount while the row falls, or rises more and more slowly; and rows that go below zero. */
function fall(rng: Rng): Draft | null {
  const kind = rng.pick(['faster', 'slower', 'rise', 'zero', 'zero'] as const);
  const small = rng.int(2, 15), by = kind === 'zero' && rng.chance(0.4) ? 0 : rng.int(1, 4);
  // Sizes of the five gaps, the last one leading to the key.
  const sizes = count(5).map((i) => small + by * (kind === 'faster' || kind === 'zero' ? i : 4 - i));
  const terms = from(kind === 'zero' ? rng.int(8, 60) : kind === 'rise' ? rng.int(2, 60) : rng.int(60, 200), sizes.map((g) => (kind === 'rise' ? g : -g)));
  const shown = terms.slice(0, -1), key = at(terms, -1), last = at(shown, -1), gaps = gapsOf(shown), next = key - last, turn = next - at(gaps, -1);
  if (kind === 'zero' ? key >= 0 || at(shown, 2) <= 0 : key <= 0) return null;
  const down = next < 0, verb = down ? 'ลดลง' : 'เพิ่มขึ้น', size = Math.abs(next), before = Math.abs(at(gaps, -1));
  const word = down ? 'ลบ' : 'บวก', grows = size > before, after = next + turn, back = at(gaps, -1) - turn;
  const slips: Slip[] = [{ value: key + next, why: `${word} ${say(size)} สองครั้ง ต้องทำครั้งเดียว` }];
  if (turn !== 0) slips.push(
      { value: last + at(gaps, -1), why: `ใช้ผลต่างเดิม ${gap(at(gaps, -1))} ซ้ำ แต่ผลต่างเปลี่ยนทุกช่วง ช่วงนี้ต้องเป็น ${gap(next)}` },
      { value: last + at(gaps, 0), why: `ใช้ผลต่างช่วงแรก ${gap(at(gaps, 0))} ทั้งที่ผลต่างเปลี่ยนมาหลายช่วงแล้ว` },
      // A gap of 0, or one that turns a falling row upwards, is nobody's mistake.
      ...(after * next > 0 ? [{ value: last + after, why: `ใช้ผลต่าง ${gap(after)} ซึ่งเป็นของช่วงถัดไปอีกช่วง` }] : []),
      ...(back * next > 0 ? [{ value: last + back, why: `คิดว่าผลต่าง${grows ? 'เล็กลง' : 'ใหญ่ขึ้น'}เป็น ${gap(back)} แต่แถวนี้${grows ? 'ใหญ่ขึ้น' : 'เล็กลง'} ต้องเป็น ${gap(next)}` }] : []),
      ...[1, -1].filter((off) => size + off > 0 && size + off !== before).map((off) => ({ value: last + (down ? -1 : 1) * (size + off), why: `คิด ${move(before, size - before)} = ${say(size)} พลาดเป็น ${say(size + off)} จึง${word} ${say(size + off)}` })),
  );
  if (kind !== 'zero') slips.push({ value: last - next, why: `ผลต่างขนาด ${say(size)} ถูกแล้ว แต่เอาไป${down ? 'บวก แถวนี้ลดลงต้องลบ' : 'ลบ แถวนี้เพิ่มขึ้นต้องบวก'}` });
  if (kind !== 'zero') slips.push(...tens(last, next));
  if (kind === 'zero') {
    slips.push({ value: -key, why: `ขนาดถูกแล้ว แต่ลืมเครื่องหมายลบ ผลลัพธ์ต่ำกว่า 0` });
    if (last > 0) for (const off of [1, -1]) slips.push({ value: key + off, why: `นับผ่าน 0 พลาดไป 1 จาก ${say(last)} ลบ ${say(last)} เหลือ 0 แล้วลบอีก ${say(size - last)} ได้ ${say(key)}` });
    if (last < 0) slips.push(
      { value: size + last, why: `คิด ${say(size)} − ${say(-last)} = ${say(size + last)} แต่ ${say(last)} อยู่ต่ำกว่า 0 แล้ว ลบอีกต้องต่ำลงไปอีก` },
      { value: -size - last, why: `เอา ${say(-last)} กับ ${say(size)} มาหักกันแล้วใส่เครื่องหมายลบ ทั้งที่ต้องรวมกัน ${say(-last)} + ${say(size)} = ${say(size - last)} แล้วใส่เครื่องหมายลบ` },
    );
  }
  const steps = [
    kind === 'zero'
      ? `ดูว่าลดไปช่วงละเท่าไร: ${gaps.map((g, i) => `จาก ${say(at(shown, i))} ไป ${say(at(shown, i + 1))} ลด ${say(-g)}${at(shown, i) > 0 && at(shown, i + 1) < 0 ? ` (ลด ${say(at(shown, i))} ถึง 0 แล้วลดอีก ${say(-at(shown, i + 1))})` : ''}`).join(', ')}`
      : `เอาตัวหลังลบตัวหน้าทีละคู่: ${gaps.map((g, i) => `${say(at(shown, i + 1))} − ${say(at(shown, i))} = ${say(g)}`).join(', ')}`,
    turn === 0 ? `ลดครั้งละ ${say(size)} เท่ากันทุกช่วง` : `แต่ละช่วง${verb} ${list(gaps.map(Math.abs))} คือ${down ? 'ลด' : 'เพิ่ม'}${grows ? 'มากขึ้น' : 'น้อยลง'}ช่วงละ ${say(Math.abs(turn))} ช่วงถัดไปจึง${verb} ${say(size)}`,
    `${move(last, next)} = ${say(key)}${last > 0 && key < 0 ? ` ลบไป ${say(last)} ก็เหลือ 0 แล้ว ยังต้องลบอีก ${say(-key)}` : last <= 0 && kind === 'zero' ? ' อยู่ต่ำกว่า 0 แล้วลดลงอีก ตัวเลขหลังเครื่องหมายลบจึงใหญ่ขึ้น' : ''}`,
  ];
  return ask(rng, {
    pattern: { faster: 'series.fall-faster', slower: 'series.fall-slower', rise: 'series.rise-slower', zero: 'series.below-zero' }[kind], terms, steps, slips,
    trap: { faster: 'แถวที่ลดลงก็ต้องหาผลต่างให้ครบทุกช่วง อย่าลบด้วยผลต่างตัวสุดท้ายซ้ำ', slower: 'ลดน้อยลงเรื่อย ๆ ไม่ได้แปลว่าลดเท่าเดิม ให้ดูว่าผลต่างหายไปช่วงละเท่าไร', rise: 'ตัวเลขยังเพิ่มอยู่ แต่เพิ่มน้อยลงทุกช่วง อย่าบวกผลต่างตัวสุดท้ายซ้ำ', zero: 'ลบจนต่ำกว่า 0 ได้ อย่าลืมเครื่องหมายลบ และอย่าหยุดที่ 0' }[kind],
    fits: kind === 'zero' ? () => true : (v) => v > 0,
  });
}

/** Gaps divided by the same number each time, so the row settles down. */
function shrink(rng: Rng): Draft | null {
  const k = rng.pick([2, 2, 3, 3, 4, 5]), d = rng.int(1, { 2: 12, 3: 6, 4: 4, 5: 3 }[k] ?? 1), rises = rng.chance(0.4), sign = rises ? 1 : -1;
  const sizes = count(5).map((i) => d * k ** (4 - i));
  const total = sizes.reduce((a, b) => a + b, 0);
  const terms = from(rises ? rng.int(3, 90) : total + rng.int(4, 180), sizes.map((g) => g * sign));
  const shown = terms.slice(0, -1), last = at(shown, -1), key = at(terms, -1), seen = sizes.slice(0, -1), verb = rises ? 'เพิ่มขึ้น' : 'ลดลง';
  const slip = (size: number, why: string): Slip => ({ value: last + sign * size, why });
  return ask(rng, {
    pattern: rises ? 'series.shrink-rise' : 'series.shrink-fall', terms,
    steps: [
      `หาผลต่างทุกช่วง: ${list(seen.map((g) => g * sign))}`,
      `ผลต่างเล็กลงเร็ว ลองหารดู${rises ? '' : ' (ยังไม่ดูเครื่องหมายลบ)'}: ${joined(seen.slice(1).map((g, i) => `${say(at(seen, i))} ÷ ${say(k)} = ${say(g)}`))}`,
      `ช่วงถัดไป${verb} ${say(d * k)} ÷ ${say(k)} = ${say(d)}`,
      `${move(last, sign * d)} = ${say(key)}`,
    ],
    trap: `ผลต่างเล็กลงแบบหารด้วย ${say(k)} ทุกช่วง อย่าใช้ผลต่างตัวสุดท้ายซ้ำ`,
    slips: [
      slip(d * k, `ใช้ผลต่างเดิม ${say(d * k)} ซ้ำ ทั้งที่ต้องหารด้วย ${say(k)} ก่อน`),
      slip(d / k, `หารผลต่างด้วย ${say(k)} เกินไปหนึ่งครั้ง ได้ ${say(d / k)}`),
      slip(d * k - k, `ใช้ ${say(d * k)} − ${say(k)} = ${say(d * k - k)} แต่ต้องหาร ${say(d * k)} ÷ ${say(k)} = ${say(d)}`),
      slip(-d, `ผลต่างถัดไปคือ ${say(d)} ถูกแล้ว แต่เอาไป${rises ? 'ลบ แถวนี้เพิ่มขึ้นต้องบวก' : 'บวก แถวนี้ลดลงต้องลบ'}`),
      ...[1, -1].filter((off) => d + off > 0).map((off) => slip(d + off, `หาร ${say(d * k)} ÷ ${say(k)} พลาดเป็น ${say(d + off)} ลองคูณกลับ ${say(d + off)} × ${say(k)} = ${say((d + off) * k)} ไม่ใช่ ${say(d * k)}`)),
      ...(k === 2 ? [] : [slip((d * k) / 2, `หารผลต่าง ${say(d * k)} ด้วย 2 ทั้งที่แถวนี้หารด้วย ${say(k)}`)]),
      slip(k, `เอาตัวหาร ${say(k)} ไป${rises ? 'บวก' : 'ลบ'}เลย ต้องเอา ${say(d * k)} ÷ ${say(k)} = ${say(d)}`),
      slip(d * k + d * k * k, `เอาผลต่างสองช่วงท้าย ${say(d * k * k)} กับ ${say(d * k)} มารวมกัน`),
    ].filter((s) => s.value !== last && s.value !== at(shown, -2)),
  });
}

/** Division that drops what is left over at every digit: 96 ÷ 2 read as 43. */
const dropCarry = (v: number, k: number): number => Number(String(v).replace(/\d/g, (d) => String(Math.floor(Number(d) / k))));

/** The same number divides every time, sometimes with a small amount added or taken away after. */
function divide(rng: Rng): Draft | null {
  const k = rng.pick([2, 2, 3, 3, 4, 5]), c = rng.chance(0.7) ? 0 : rng.pick([-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6]);
  const back = [rng.int(1, { 2: 90, 3: 40, 4: 15, 5: 9 }[k] ?? 1)], length = k <= 3 ? rng.int(5, 7) : 5;
  while (back.length < length) back.push(k * (at(back, -1) - c));
  const terms = back.reverse(), shown = terms.slice(0, -1), key = at(terms, -1), last = at(shown, -1);
  if (terms.some((v, i) => v <= 0 || v > 3500 || (i > 0 && v >= at(terms, i - 1)))) return null;
  const after = c === 0 ? '' : ` ${gap(c)[0] ?? ''} ${say(Math.abs(c))}`;
  const line = (v: number): string => `${say(v)} ÷ ${say(k)} = ${say(v / k)}`;
  return ask(rng, {
    pattern: c === 0 ? 'series.divide' : 'series.divide-add', terms,
    steps: c === 0
      ? [`ตัวเลขลดเร็ว ลองหารตัวที่ติดกัน: ${joined(shown.slice(-3).map((v, i) => `${say(at(shown, shown.length - 4 + i))} ÷ ${say(v)} = ${say(k)}`))}`, `หารด้วย ${say(k)} ทุกช่วง ตัวถัดไปคือ ${line(last)}`]
      : [`ตัวเลขลดเร็ว ราว ${say(k)} เท่า ลองหารด้วย ${say(k)} แล้วเทียบกับตัวถัดไป`,
        joined(shown.slice(-3).map((v, i) => `${line(at(shown, shown.length - 4 + i))} แต่ตัวถัดไปคือ ${say(v)}`)),
        `หารแล้ว${c > 0 ? 'ขาด' : 'เกิน'} ${say(Math.abs(c))} ทุกครั้ง กฎคือหาร ${say(k)} แล้ว${c > 0 ? 'บวก' : 'ลบ'} ${say(Math.abs(c))}`,
        `${line(last)} แล้ว ${say(last / k)}${after} = ${say(key)}`],
    trap: c === 0 ? 'เมื่อตัวเลขลดเร็ว ให้ลองหารตัวที่ติดกันก่อนหาผลต่าง' : 'หารแล้วเกือบตรง แปลว่าหารแล้วต้องบวกหรือลบอีกนิด',
    slips: [
      { value: last / k, why: `หารด้วย ${say(k)} ถูกแล้ว แต่ลืม${c > 0 ? 'บวก' : 'ลบ'} ${say(Math.abs(c))} ต่อ` },
      { value: last / k - c, why: `หารถูก แต่${c > 0 ? 'ลบ' : 'บวก'} ${say(Math.abs(c))} แทนที่จะ${c > 0 ? 'บวก' : 'ลบ'}` },
      ...(c === 0 ? [] : [{ value: (last + c) / k, why: `${c > 0 ? 'บวก' : 'ลบ'} ${say(Math.abs(c))} ก่อนหาร ลำดับที่ถูกคือหารก่อน` }]),
      { value: last + at(gapsOf(shown), -1), why: `ใช้ผลต่างเดิม ${gap(at(gapsOf(shown), -1))} ซ้ำ ทั้งที่ผลต่างไม่เท่ากัน` },
      { value: key / k + c, why: `ทำกฎซ้ำสองรอบ จึงเลยไปหนึ่งตัว` },
      { value: last - k, why: `เอา ${say(k)} ไปลบ ทั้งที่ต้องหาร` },
      ...(c === 0 ? [{ value: last - key + key / k, why: `ลบไป ${say(key - key / k)} ซึ่งเป็นผลต่างของช่วงถัดไปอีกช่วง ช่วงนี้ต้องลบ ${say(last - key)}` }] : []),
      ...(c === 0 && key > 5 ? [10, -10].filter((by) => by > 0 || key > 20).map((by) => ({ value: key + by, why: `หลักสิบ${by > 0 ? 'เกินมา' : 'ขาดไป'} 1 ลองคูณกลับ ${say(key + by)} × ${say(k)} = ${say((key + by) * k)} ไม่ใช่ ${say(last)}` })) : []),
      ...(c === 0 ? [1, -1].map((off) => ({ value: key + off, why: `หารพลาดไป 1 ลองคูณกลับ ${say(key + off)} × ${say(k)} = ${say((key + off) * k)} ไม่ใช่ ${say(last)}` })) : []),
      { value: last / (k + 1) + c, why: `หารด้วย ${say(k + 1)} แทน ${say(k)}` },
      ...(k === 2 ? [] : [{ value: last / (k - 1) + c, why: `หารด้วย ${say(k - 1)} แทน ${say(k)}` }]),
      ...(dropCarry(last, k) * 3 > key ? [{ value: dropCarry(last, k) + c, why: `ตั้งหาร ${say(last)} ÷ ${say(k)} แล้วลืมทดเศษไปหลักถัดไป ได้ ${say(dropCarry(last, k))}${after === '' ? '' : ` แล้ว ${say(dropCarry(last, k))}${after} = ${say(dropCarry(last, k) + c)}`}` }] : []),
    ],
  });
}

/** Each number is the sum of the three before it. */
function sumThree(rng: Rng): Draft | null {
  const terms = [rng.int(1, 9), rng.int(1, 9), rng.int(1, 9)];
  while (terms.length < 8) terms.push(at(terms, -1) + at(terms, -2) + at(terms, -3));
  const shown = terms.slice(0, -1), [a, b, c] = [at(shown, -3), at(shown, -2), at(shown, -1)], key = at(terms, -1);
  const line = (i: number): string => `${say(at(shown, i))} + ${say(at(shown, i + 1))} + ${say(at(shown, i + 2))} = ${say(at(shown, i + 3))}`;
  return ask(rng, {
    pattern: 'series.sum-three', terms,
    steps: [`ลองบวกสองตัวหน้าก่อน: ${say(at(shown, 1))} + ${say(at(shown, 2))} = ${say(at(shown, 1) + at(shown, 2))} แต่ตัวถัดไปคือ ${say(at(shown, 3))} ขาดไป ${say(at(shown, 0))} ซึ่งก็คือตัวแรก`, `จึงลองบวกสามตัวหน้า: ${line(0)}, ${line(1)}, ${line(2)} ตรงทุกครั้ง`, `สามตัวท้ายคือ ${list([a, b, c])} บวกกันได้ ${say(a)} + ${say(b)} + ${say(c)} = ${say(key)}`],
    trap: 'บวกสองตัวหน้าแล้วขาดไป ให้ลองบวกตัวที่สามเข้าไปก่อนทิ้งกฎนี้',
    slips: [
      { value: b + c, why: `บวกแค่สองตัวท้าย ${say(b)} + ${say(c)} ลืมบวก ${say(a)}` },
      { value: 2 * c, why: `เอา ${say(c)} คูณ 2 ทั้งที่แถวนี้ไม่ได้เพิ่มเป็น 2 เท่า` },
      { value: 2 * c - b, why: `ใช้ผลต่างเดิม ${gap(c - b)} ซ้ำ` },
      { value: key + at(shown, -4), why: `บวกเกินไปหนึ่งตัว เอา ${say(at(shown, -4))} มารวมด้วย` },
      { value: a + c, why: `บวก ${say(a)} กับ ${say(c)} แต่ข้าม ${say(b)} ไป` },
      { value: 2 * c + b, why: `บวก ${say(c)} สองครั้ง แทนที่จะบวก ${say(a)}` },
      { value: 2 * c + a, why: `บวก ${say(c)} สองครั้ง แทนที่จะบวก ${say(b)}` },
    ],
  });
}

/** Squares in order or every other square, plus a constant, upwards or downwards. */
function squares(rng: Rng): Draft | null {
  const m = rng.chance(0.4) ? 2 : 1, c = rng.chance(0.3) ? 0 : rng.pick([-3, -2, -1, 1, 2, 3, 4, 5, 6]), down = rng.chance(0.3);
  const n = m === 1 && c === 0 ? rng.pick([5, 6, 7]) : rng.pick([5, 6, 6]), s = rng.int(1, (m === 1 && c === 0 ? 20 : 15) - (n - 1) * m), roots = count(n).map((i) => s + m * i);
  if (down) roots.reverse();
  const terms = roots.map((r) => r * r + c), shown = terms.slice(0, -1), root = at(roots, -1), before = at(roots, -2), last = at(shown, -1), g = last - at(shown, -2);
  if (terms.some((v) => v <= 0)) return null;
  const extra = c === 0 ? '' : ` ${c > 0 ? '+' : '−'} ${say(Math.abs(c))}`, way = down ? -1 : 1, between = before + way;
  return ask(rng, {
    pattern: m === 2 ? 'series.squares-step' : c === 0 ? 'series.squares' : 'series.squares-shift', terms,
    steps: [
      `เทียบกับเลขยกกำลังสอง: ${shown.map((v, i) => `${say(v)} = ${say(at(roots, i))}²${extra}`).join(', ')}`,
      `ฐานคือ ${list(roots.slice(0, -1))} ${down ? 'ลดลง' : 'เพิ่มขึ้น'}ทีละ ${say(m)} ฐานถัดไปคือ ${say(root)}`,
      `${say(root)} × ${say(root)} = ${say(root * root)}${c === 0 ? '' : ` แล้ว ${say(root * root)}${extra} = ${say(root * root + c)}`}`,
    ],
    trap: m === 2 ? 'ดูให้ดีว่าฐานเพิ่มหรือลดทีละ 1 หรือทีละ 2' : c === 0 ? (Math.max(...roots) > 15 ? 'จำกำลังสองของเลขเกิน 15 ไม่ได้ก็ไม่เป็นไร ผลต่างของแถวแบบนี้เปลี่ยนช่วงละ 2 เสมอ ใช้ตรวจได้' : 'จำกำลังสองของ 1 ถึง 15 ไว้ จะเห็นแถวแบบนี้ทันที') : `ทุกตัวห่างจากเลขยกกำลังสองอยู่ ${say(Math.abs(c))} เท่ากัน อย่าลืม${c > 0 ? 'บวก' : 'ลบ'}ตอนจบ`,
    slips: [
      { value: root * root, why: `${say(root)}² = ${say(root * root)} ถูกแล้ว แต่ลืม${c > 0 ? 'บวก' : 'ลบ'} ${say(Math.abs(c))}` },
      { value: root * root - c, why: `${c > 0 ? 'ลบ' : 'บวก'} ${say(Math.abs(c))} แทนที่จะ${c > 0 ? 'บวก' : 'ลบ'}` },
      { value: last + g, why: `ใช้ผลต่างเดิม ${gap(g)} ซ้ำ ทั้งที่ผลต่างเปลี่ยนทุกช่วง` },
      { value: last + g + way, why: `ผลต่างเปลี่ยนช่วงละ ${say(2 * m * m)} ไม่ใช่ช่วงละ 1` },
      ...(m === 2 ? [{ value: between * between + c, why: `ใช้ฐาน ${say(between)} แต่ฐานของแถวนี้ข้ามทีละ 2 ต้องเป็น ${say(root)}` }, { value: last + g + 2, why: `ผลต่างเพิ่มช่วงละ 8 เพราะฐานข้ามทีละ 2 ไม่ใช่เพิ่มช่วงละ 2` }] : []),
      ...(root + way * m > 0 ? [{ value: (root + way * m) ** 2 + c, why: `ข้ามไปใช้ฐาน ${say(root + way * m)} ฐานถัดไปคือ ${say(root)}` }] : []),
      { value: last + g + 4 * m * m * way, why: `ผลต่างต้องเปลี่ยนอีก ${say(2 * m * m)} แต่เปลี่ยนไปสองรอบ` },
      ...(root > 3 ? [{ value: root * (root + 1) + c, why: `เอา ${say(root)} × ${say(root + 1)} ทั้งที่ยกกำลังสองต้องคูณตัวเอง ${say(root)} × ${say(root)}` }] : []),
      { value: root * before + c, why: `เอา ${say(before)} × ${say(root)} ทั้งที่ยกกำลังสองต้องคูณตัวเอง ${say(root)} × ${say(root)}` },
    ],
  });
}

/** A long row that is read three numbers at a time. */
function groups(rng: Rng, place: 0 | 1 | 2): Draft | null {
  const across = rng.chance(0.5), step = rng.int(1, 2), r0 = rng.int(across ? 2 : 1, 8), square = (j: number): number => (r0 + step * j) ** 2;
  const x0 = rng.int(across ? 11 : 3, 40), dx = rng.pick(across ? [1, 2, 3, 4, 5, -1, -2] : [2, 2, 3, 4, 5]);
  const pair = rng.chance(0.6), y0 = pair ? x0 + 1 : rng.int(5, 60), dy = pair ? dx : rng.pick([-3, -2, -1, 1, 2, 3, 4, 5]);
  const x = (j: number): number => x0 + dx * j, y = (j: number): number => y0 + dy * j, root = (j: number): number => r0 + step * j;
  type Column = { kind: 'square' | 'root' | 'plain'; by: number; value: (j: number) => number };
  const columns: Column[] = across
    ? rng.pick([['x', 's', 'r'], ['x', 'r', 's'], ['r', 's', 'x'], ['s', 'r', 'x']] as const).map((c): Column => (c === 'x' ? { kind: 'plain', by: dx, value: x } : c === 's' ? { kind: 'square', by: step, value: square } : { kind: 'root', by: step, value: root }))
    : (() => { const two: Column[] = [{ kind: 'plain', by: dx, value: x }, { kind: 'plain', by: dy, value: y }]; two.splice(rng.int(0, 2), 0, { kind: 'square', by: step, value: square }); return two; })();
  // Eight numbers are two groups and a half: enough only when the last place is the square or the root of the number beside it.
  const short = across && place === 2 && columns[2]?.kind !== 'plain' && rng.chance(0.5);
  const full = short ? 2 : rng.chance(across ? 0.5 : 0.2) ? 4 : 3, length = 3 * full + place;
  const cell = (i: number): number => columns[i % 3]?.value(Math.floor(i / 3)) ?? NaN;
  const terms = count(length + 1).map(cell), shown = terms.slice(0, -1), own = columns[place] as Column, key = at(terms, -1);
  if (terms.some((v) => v <= 0)) return null;
  const line = count(full + 1).map((j) => `(${shown.slice(3 * j, 3 * j + 3).map(say).join('  ')}${j === full ? `${place === 0 ? '' : '  '}…` : ''})`).join(' ');
  const down = count(full).map((j) => at(shown, 3 * j + place)), prev = at(down, -1), jump = prev - at(down, -2), base = root(full), twoBack = 2 * at(shown, -2) - at(shown, -4);
  const others = [0, 1, 2].filter((q) => q !== place);
  return ask(rng, {
    pattern: across ? 'series.groups-row' : 'series.groups-column', terms,
    steps: [
      `แถวยาวและตัวเลขกระโดด ลองจับกลุ่มละ 3 ตัว: ${line}`,
      ...(across ? [`อ่านในกลุ่ม เช่น กลุ่มแรก มี ${say(root(0))} กับ ${say(square(0))} ซึ่งก็คือ ${say(root(0))}² กลุ่มถัดไปก็มี ${say(root(1))} กับ ${say(root(1))}² = ${say(square(1))}`] : []),
      `ตัวที่หายไปอยู่ตำแหน่งที่ ${say(place + 1)} ของกลุ่ม ตำแหน่งนี้คือ ${list(down)}`,
      own.kind === 'square' ? `${down.map((v, j) => `${say(v)} = ${say(root(j))}²`).join(', ')} ฐานเพิ่มขึ้นทีละ ${say(step)} จำนวนถัดไปคือ ${say(base)}² = ${say(base)} × ${say(base)} = ${say(key)}` : `${own.by > 0 ? 'เพิ่มขึ้น' : 'ลดลง'}ทีละ ${say(Math.abs(own.by))} จำนวนถัดไปคือ ${move(prev, own.by)} = ${say(key)}`,
    ],
    trap: 'แถวยาวไม่ได้มีแค่สองชุดสลับกัน ถ้าแยกตัวเว้นตัวแล้วไม่เป็นระเบียบ ให้ลองกลุ่มละ 3 ตัว',
    slips: [
      ...(own.kind === 'square'
        ? [{ value: base, why: `${say(base)} คือฐาน ต้องยกกำลังสองก่อน ได้ ${say(base)} × ${say(base)}` },
          { value: 2 * base, why: `เอา ${say(base)} คูณ 2 แต่ ${say(base)}² คือ ${say(base)} × ${say(base)}` },
          { value: prev + jump, why: `ใช้ผลต่าง ${gap(jump)} ซ้ำ แต่ตำแหน่งนี้เป็นเลขยกกำลังสอง ผลต่างไม่เท่ากัน` },
          { value: (base + step) ** 2, why: `ข้ามไปใช้ฐาน ${say(base + step)} ฐานถัดไปคือ ${say(base)}` },
          ...(step === 2 ? [{ value: (base - 1) ** 2, why: `ใช้ฐาน ${say(base - 1)} แต่ฐานของแถวนี้ข้ามทีละ 2` }] : [])]
        : [{ value: key + own.by, why: `เลยไปหนึ่งกลุ่ม ตัวที่ถามคือ ${move(prev, own.by)}` },
          { value: key + 2 * own.by, why: `เลยไปสองกลุ่ม ตัวที่ถามคือ ${move(prev, own.by)}` },
          { value: at(shown, -1) + 1, why: `นับต่อจากตัวสุดท้าย ${say(at(shown, -1))} ทั้งที่ต้องดูตำแหน่งเดียวกันของกลุ่มก่อน` }]),
      ...others.map((q) => ({ value: columns[q]?.value(full) ?? NaN, why: `เป็นตัวของตำแหน่งที่ ${say(q + 1)} ในกลุ่ม แต่ช่องว่างอยู่ตำแหน่งที่ ${say(place + 1)}` })),
      ...(own.kind === 'root' ? [{ value: at(shown, -1) === key * key ? 2 * key : NaN, why: `${say(key * key)} มาจากเลขคูณตัวเอง ไม่ใช่มาจากการคูณ 2` }] : []),
      ...(twoBack <= 3 * key + 30 ? [{ value: twoBack, why: `แยกเป็นสองชุดตัวเว้นตัว ทั้งที่แถวนี้จับกลุ่มละ 3 ตัว` }] : []),
    ].filter((s) => !shown.slice(-3).includes(s.value)),
  });
}

/** Every second number is made from the number beside it, × 2, × 3, × 4. */
function neighbour(rng: Rng, askMade: boolean): Draft | null {
  const doubles = rng.chance(0.5), add = doubles ? rng.pick([1, 1, -1, 2]) : rng.int(2, 9), start = rng.int(doubles ? 3 : 2, 12);
  const own = [start];
  while (own.length < 6) own.push(doubles ? 2 * at(own, -1) + add : at(own, -1) + add);
  const follows = rng.chance(0.65), m0 = rng.pick([1, 2, 2, 3]), times = (j: number): number => m0 + j;
  const source = (j: number): number => at(own, follows ? j + 1 : j);
  const made = (j: number): number => times(j) * source(j);
  const terms = count(askMade ? 8 : 9).map((i) => (i % 2 === 0 ? at(own, i / 2) : made((i - 1) / 2)));
  const shown = terms.slice(0, -1), key = at(terms, -1), next = at(own, 4);
  const line = (j: number): string => `${say(made(j))} = ${say(source(j))} × ${say(times(j))}`;
  const seen = own.slice(0, 4), grow = doubles ? `× 2 แล้ว ${gap(add)[0] ?? ''} ${say(Math.abs(add))}` : `บวก ${say(add)}`;
  const onward = doubles ? `${say(at(own, 3))} × 2 ${gap(add)[0] ?? ''} ${say(Math.abs(add))} = ${say(next)}` : `${say(at(own, 3))} + ${say(add)} = ${say(next)}`;
  const side = follows ? 'ถัดไป' : 'ก่อนหน้า', lastMade = made(2);
  return ask(rng, {
    pattern: 'series.neighbour', terms,
    steps: askMade
      ? [`ดูตัวเว้นตัว ชุดแรก ${list(seen)} มีกฎคือ ${grow}`, `ชุดที่สอง ${list([0, 1, 2].map(made))} ไม่ได้บวกหรือคูณเท่าเดิม ลองหารด้วยตัวที่อยู่ติดกัน จะเห็นว่าทำมาจากตัว${side}: ${[0, 1, 2].map(line).join(', ')}`, follows ? `หาตัวที่อยู่ถัดจากช่องว่างก่อน: ${onward}` : `ตัวที่อยู่ก่อนช่องว่างคือ ${say(at(own, 3))}`, `ตัวคูณถัดไปคือ ${say(times(3))} จึงได้ ${say(source(3))} × ${say(times(3))} = ${say(key)}`]
      : [`ดูตัวเว้นตัว ช่องว่างอยู่ชุดแรก คือ ${list(seen)}`, `อีกชุดทำมาจากตัว${side} เช่น ${line(1)}, ${line(2)} ${follows ? 'เก็บไว้เช็กคำตอบ' : 'ข้อนี้จึงไม่ต้องใช้'}`, `ชุดแรกมีกฎคือ ${grow} จึงได้ ${onward}${follows ? ` เช็กได้จาก ${line(3)}` : ''}`],
    trap: askMade ? 'ถ้าชุดหนึ่งไม่ได้บวกหรือคูณเท่าเดิม ให้ลองหารด้วยตัวที่อยู่ติดกัน' : 'ก่อนคิดเลข ให้นับก่อนว่าช่องว่างอยู่ชุดไหน',
    slips: askMade
      ? [{ value: times(2) * source(3), why: `ใช้ตัวคูณเดิม ${say(times(2))} ซ้ำ ตัวคูณต้องเพิ่มเป็น ${say(times(3))}` },
        { value: times(4) * source(3), why: `ตัวคูณข้ามไปเป็น ${say(times(4))} ตัวคูณถัดไปคือ ${say(times(3))}` },
        { value: times(3) * (follows ? at(own, 3) : next), why: `คูณ ${say(times(3))} ถูกแล้ว แต่เอา ${say(follows ? at(own, 3) : next)} มาคูณ แถวนี้ใช้ตัว${side} คือ ${say(source(3))}` },
        { value: next, why: `${say(next)} เป็นตัวที่อยู่ถัดจากช่องว่าง ไม่ใช่ตัวในช่องว่าง` },
        { value: 2 * lastMade - made(1), why: `เอาผลต่างของชุดที่สอง ${gap(lastMade - made(1))} มาบวกซ้ำ` }]
      : [{ value: times(4) * next, why: `คูณ ${say(times(4))} ต่อ ทั้งที่ช่องว่างอยู่ชุดแรกซึ่งไม่ต้องคูณ` },
        { value: doubles ? 2 * next + add : next + add, why: `ทำกฎซ้ำสองรอบ จึงเลยไปหนึ่งตัว` },
        ...(doubles ? [{ value: 2 * at(own, 3), why: `คูณ 2 ถูกแล้ว แต่ลืม${add > 0 ? 'บวก' : 'ลบ'} ${say(Math.abs(add))}` }, { value: 2 * at(own, 3) - at(own, 2), why: `ใช้ผลต่างเดิม ${gap(at(own, 3) - at(own, 2))} ซ้ำ ทั้งที่ชุดนี้โตแบบคูณ` }, { value: 2 * at(own, 3) - add, why: `${add > 0 ? 'ลบ' : 'บวก'} ${say(Math.abs(add))} แทนที่จะ${add > 0 ? 'บวก' : 'ลบ'}` }]
          : [{ value: at(own, 3) + 2, why: `นับเพิ่มแค่ 2 ทั้งที่ชุดแรกเพิ่มทีละ ${say(add)}` }, { value: at(own, 3) + times(3), why: `เอาตัวคูณ ${say(times(3))} มาบวกกับ ${say(at(own, 3))} ชุดแรกเพิ่มทีละ ${say(add)}` }, { value: at(shown, -1) + add, why: `บวก ${say(add)} กับตัวสุดท้าย ${say(at(shown, -1))} ซึ่งอยู่คนละชุด` }])],
  });
}

const write = (f: Fraction): string => `${say(f.top)}/${say(f.bottom)}`;
interface Fractions { pattern: string; row: Fraction[]; steps: string[]; trap: string; tops: Slip[]; bottoms: Slip[] }

/**
 * One wrong top and one wrong bottom make the choices: right and right, right and wrong, wrong and right, wrong and wrong.
 * So no number stands out, and both halves have to be worked out.
 */
function askFraction(rng: Rng, q: Fractions): Draft | null {
  const shown = q.row.slice(0, -1), key = q.row.at(-1) as Fraction;
  if (q.row.some((f) => f.top < 1 || f.bottom < 2 || f.top > 600 || f.bottom > 600)) return null;
  const next = nextFractions(shown);
  if (next.tops.size !== 1 || next.bottoms.size !== 1 || !next.tops.has(key.top) || !next.bottoms.has(key.bottom) || !next.values.every((v) => sameValue(v, key))) return null;
  const usable = (list: Slip[], least: number): Slip[] => rng.shuffle(list.filter((s) => Number.isInteger(s.value) && s.value >= least));
  const pairs = usable(q.tops, 1).flatMap((t) => usable(q.bottoms, 2).map((b) => ({ t, b, wrong: [{ top: t.value, bottom: key.bottom }, { top: key.top, bottom: b.value }, { top: t.value, bottom: b.value }] })))
    .filter(({ wrong }) => ![key, ...wrong].some((f, i, all) => all.some((g, j) => i < j && sameValue(f, g))));
  // The place of the key among the sorted choices is drawn first, then the pair of slips that comes nearest to it.
  const target = rng.int(0, 3), miss = (wrong: Fraction[]): number => Math.abs(wrong.filter((f) => f.top * key.bottom < key.top * f.bottom).length - target);
  const [best] = pairs.sort((a, b) => miss(a.wrong) - miss(b.wrong));
  if (best === undefined) return null;
  const { t, b, wrong } = best;
  return {
    pattern: q.pattern, stem: `เศษส่วนถัดไปคือข้อใด\n${shown.map(write).join('   ')}   …`,
    correct: write(key), wrong: wrong.map(write), steps: q.steps, trap: q.trap,
    why: [`ตัวล่างถูกแล้ว แต่ตัวบน${t.why} ต้องเป็น ${say(key.top)}`, `ตัวบนถูกแล้ว แต่ตัวล่าง${b.why} ต้องเป็น ${say(key.bottom)}`, `ผิดทั้งคู่ ตัวบน${t.why} ส่วนตัวล่าง${b.why}`],
  };
}

interface Strand { row: number[]; text: string; last: string; slips: Slip[]; simple: { onto: (v: number) => number; name: string } | null }
/** A short row of tops or bottoms with a rule that fits in the head. */
function strand(rng: Rng, n: number): Strand {
  const kind = rng.pick(['add', 'add', 'less', 'times', 'squares'] as const);
  const repeated = (row: number[]): Slip => ({ value: 2 * at(row, -2) - at(row, -3), why: `ใช้ผลต่างเดิม ${gap(at(row, -2) - at(row, -3))} ซ้ำ` });
  const still = (row: number[]): Slip => ({ value: at(row, -2), why: `ยังเป็น ${say(at(row, -2))} เท่าเดิม` });
  if (kind === 'times') {
    const k = rng.int(2, 3), start = rng.int(1, k === 2 ? 7 : 4), row = count(n).map((i) => start * k ** i), last = at(row, -2);
    return { row, text: `คูณ ${say(k)} ทุกครั้ง`, last: `${say(last)} × ${say(k)} = ${say(at(row, -1))}`, simple: { onto: (v) => v * k, name: `คูณ ${say(k)}` },
      slips: [repeated(row), still(row), { value: last + k, why: `เอา ${say(k)} มาบวกแทนที่จะคูณ` }, { value: at(row, -1) * k, why: `คูณ ${say(k)} สองครั้ง` }] };
  }
  if (kind === 'squares') {
    const s = rng.int(1, 6), row = count(n).map((i) => (s + i) ** 2), r = s + n - 1;
    return { row, text: `คือ ${row.slice(0, -1).map((_, i) => `${say(s + i)}²`).join(', ')}`, last: `${say(r)}² = ${say(r * r)}`, simple: null,
      slips: [repeated(row), { value: 2 * r, why: `เอา ${say(r)} คูณ 2 แทน ${say(r)} × ${say(r)}` }, { value: (r + 1) ** 2, why: `ข้ามไปเป็น ${say(r + 1)}²` }, { value: r * (r - 1), why: `เอา ${say(r - 1)} × ${say(r)} แทน ${say(r)} × ${say(r)}` }] };
  }
  const d = rng.int(1, 9) * (kind === 'less' ? -1 : 1), row = from(kind === 'less' ? rng.int(30, 70) : rng.int(1, 12), count(n - 1).map(() => d));
  const name = `${d > 0 ? 'บวก' : 'ลบ'} ${say(Math.abs(d))}`;
  return { row, text: `${name} ทุกครั้ง`, last: `${move(at(row, -2), d)} = ${say(at(row, -1))}`, simple: { onto: (v) => v + d, name },
    slips: [still(row), { value: at(row, -1) + d, why: `${name} สองครั้ง` }, { value: at(row, -2) - d, why: `${d > 0 ? 'ลบ' : 'บวก'} ${say(Math.abs(d))} กลับทาง` }] };
}

/** Tops and bottoms follow two rules of their own. */
function separate(rng: Rng): Draft | null {
  const n = rng.int(5, 6), t = strand(rng, n), b = strand(rng, n);
  if (t.text === b.text) return null;
  const row = count(n).map((i): Fraction => ({ top: at(t.row, i), bottom: at(b.row, i) })), key = row.at(-1) as Fraction, last = row.at(-2) as Fraction;
  const cut = row.slice(0, -1).find((f) => { for (let k = 2; k < f.bottom; k++) if (f.top !== f.bottom && f.top % k === 0 && f.bottom % k === 0) return true; return false; });
  const borrowed = (rule: Strand, value: number, of: string): Slip[] => (rule.simple === null ? [] : [{ value: rule.simple.onto(value), why: `เอากฎของ${of}มาใช้ คือ${rule.simple.name}` }]);
  return askFraction(rng, {
    pattern: 'series.fraction-separate', row,
    steps: [`อ่านแยกสองแถว ยังไม่ต้องตัดทอน ตัวบนคือ ${list(t.row.slice(0, -1))} ตัวล่างคือ ${list(b.row.slice(0, -1))}`, `ตัวบน ${t.text}`, `ตัวล่าง ${b.text}`, `ตัวบนถัดไป ${t.last} ตัวล่างถัดไป ${b.last} จึงได้ ${write(key)}`],
    trap: cut === undefined ? 'กฎของตัวบนกับตัวล่างเป็นคนละกฎได้ อย่าเอากฎเดียวไปใช้ทั้งคู่' : `อย่ารีบตัดทอน ${write(cut)} ให้เป็นเศษส่วนอย่างต่ำ เพราะจะมองไม่เห็นกฎ`,
    tops: [...t.slips, ...borrowed(b, last.top, 'ตัวล่าง')], bottoms: [...b.slips, ...borrowed(t, last.bottom, 'ตัวบน')],
  });
}

/** The next fraction is made from the last one: its top and bottom are used to build both new numbers. */
function linked(rng: Rng): Draft | null {
  const way = rng.pick(['sum-times', 'sum-times', 'down', 'up'] as const), k = rng.int(2, 4), c = way === 'up' ? rng.int(1, 5) : rng.int(0, 3);
  const add = c === 0 ? '' : ` + ${say(c)}`;
  const top = (f: Fraction): number => (way === 'sum-times' ? f.top + f.bottom + c : way === 'down' ? f.bottom : f.bottom + c);
  const bottom = (f: Fraction): number => (way === 'down' ? f.top + f.bottom + c : f.top * k);
  const topWork = (f: Fraction): string => (way === 'sum-times' ? `${say(f.top)} + ${say(f.bottom)}${add} = ${say(top(f))}` : way === 'down' ? say(f.bottom) : `${say(f.bottom)}${add} = ${say(top(f))}`);
  const bottomWork = (f: Fraction): string => `${way === 'down' ? `${say(f.top)} + ${say(f.bottom)}${add}` : `${say(f.top)} × ${say(k)}`} = ${say(bottom(f))}`;
  const row: Fraction[] = [{ top: rng.int(1, 5), bottom: rng.int(2, 7) }];
  if (row[0]?.top === row[0]?.bottom) return null;
  while (row.length < 6) { const f = row.at(-1) as Fraction; row.push({ top: top(f), bottom: bottom(f) }); }
  const key = row.at(-1) as Fraction, last = row.at(-2) as Fraction, prev = row.at(-3) as Fraction, first = row.slice(0, 3);
  const forgot: Slip[] = c === 0 ? [] : [{ value: last.top + last.bottom, why: `ลืมบวก ${say(c)}` }];
  const repeated = (part: 'top' | 'bottom'): Slip => ({ value: 2 * last[part] - prev[part], why: `ใช้ผลต่างเดิม ${gap(last[part] - prev[part])} ซ้ำ` });
  return askFraction(rng, {
    pattern: 'series.fraction-linked', row,
    steps: [
      'ตัวบนกับตัวล่างทำมาจากเศษส่วนตัวก่อน ให้ดูทีละคู่ที่ติดกัน',
      way === 'down' ? `ตัวล่างเดิมย้ายขึ้นไปเป็นตัวบนใหม่: ${list(first.map((f) => f.bottom))}` : `ตัวล่างใหม่คือ ตัวบนเดิม × ${say(k)}: ${first.map(bottomWork).join(', ')}`,
      way === 'down' ? `ตัวล่างใหม่คือ ตัวบนเดิม + ตัวล่างเดิม${add}: ${first.map(bottomWork).join(', ')}` : `ตัวบนใหม่คือ ${way === 'sum-times' ? 'ตัวบนเดิม + ตัวล่างเดิม' : 'ตัวล่างเดิม'}${add}: ${first.map(topWork).join(', ')}`,
      `ต่อจาก ${write(last)} ตัวบน${way === 'down' ? 'คือ' : ''} ${topWork(last)} ตัวล่าง ${bottomWork(last)} จึงได้ ${write(key)}`,
    ],
    trap: 'ถ้าตัดทอนระหว่างทาง ตัวเลขที่ใช้สร้างเศษส่วนตัวถัดไปจะหายไป',
    tops: way === 'sum-times'
      ? [...forgot, { value: last.top + key.bottom + c, why: `เอาตัวล่างใหม่ ${say(key.bottom)} มาบวก แทนตัวล่างเดิม ${say(last.bottom)}` }, { value: 2 * last.top + c, why: `เอาตัวบนเดิม ${say(last.top)} บวกตัวเอง ลืมใช้ตัวล่าง ${say(last.bottom)}` }, repeated('top')]
      : way === 'down' ? [repeated('top'), { value: last.top, why: `ยังเป็นตัวบนเดิม ${say(last.top)}` }, { value: 2 * last.bottom, why: `เอาตัวล่างเดิม ${say(last.bottom)} ไปคูณ 2` }]
        : [{ value: last.bottom, why: `ลืมบวก ${say(c)}` }, { value: last.top + c, why: `เอาตัวบนเดิม ${say(last.top)} มาบวก แทนตัวล่างเดิม ${say(last.bottom)}` }, { value: last.bottom + last.top, why: `บวกตัวบนเดิม ${say(last.top)} แทนที่จะบวก ${say(c)}` }],
    bottoms: way === 'down'
      ? [...forgot, { value: 2 * last.bottom + c, why: `เอาตัวล่างเดิม ${say(last.bottom)} บวกตัวเอง ลืมใช้ตัวบน ${say(last.top)}` }, repeated('bottom')]
      : [{ value: last.bottom * k, why: `เอาตัวล่างเดิม ${say(last.bottom)} ไปคูณ ${say(k)} แทนตัวบนเดิม ${say(last.top)}` }, { value: key.top * k, why: `เอาตัวบนใหม่ ${say(key.top)} ไปคูณ ${say(k)} แทนตัวบนเดิม ${say(last.top)}` }, { value: last.top * (k + 1), why: `คูณ ${say(k + 1)} แทน ${say(k)}` }],
  });
}

const one = (id: string, level: Level, patterns: string[], draw: (rng: Rng) => Draft | null): Template => ({ id, skill: 'series', levels: [level], patterns: patterns.map((p) => `series.${p}`), draw });

/** 65 − 48 with the smaller digit always taken from the larger one: 23. */
export const digitsApart = (a: number, b: number): number => Number(String(a).split('').map((d, i) => Math.abs(Number(d) - Number(String(b).padStart(String(a).length, '0')[i]))).join(''));

/** The same number added or taken away every time; every wrong answer comes from a slip in counting, carrying or stopping. */
export function even(rng: Rng): Draft | null {
  const size = rng.int(3, 19), down = rng.chance(0.35), d = down ? -size : size;
  const terms = from(down ? rng.int(5 * size + 3, 5 * size + 120) : rng.int(2, 90), count(5).map(() => d));
  const shown = terms.slice(0, -1), last = at(shown, -1), key = at(terms, -1), verb = down ? 'ลบ' : 'บวก', way = down ? -1 : 1;
  const [large, less] = shown.slice(1).map((v, i): [number, number] => (down ? [at(shown, i), v] : [v, at(shown, i)])).findLast(([a, b]) => a % 10 < b % 10 && digitsApart(a, b) < 100) ?? [0, 0];
  return ask(rng, {
    pattern: 'series.arithmetic', terms,
    steps: [`เอาตัวหลังลบตัวหน้าทีละคู่: ${gapsOf(shown).map((g, i) => `${say(at(shown, i + 1))} − ${say(at(shown, i))} = ${say(g)}`).join(', ')}`, `ผลต่างเป็น ${gap(d)} เท่ากันทุกช่วง ตัวถัดไปคือ ${move(last, d)} = ${say(key)}`],
    trap: 'ดูผลต่างแค่คู่แรกแล้วรีบตอบ ให้ดูอย่างน้อย 3 ช่วง',
    slips: [
      { value: key + d, why: `${verb} ${say(size)} สองครั้ง ได้ ${say(key + d)} แต่ตัวถัดไป${verb}ครั้งเดียว ได้ ${say(key)}` },
      ...[1, -1].map((off) => ({ value: key + off, why: `นับผลต่างพลาดไป 1 เอา ${say(size + (down ? -off : off))} ไป${verb} แต่ทุกช่วงห่างกัน ${say(size)}` })),
      ...(size > 10 ? [{ value: last + way * (size % 10), why: `${verb}แค่ ${say(size % 10)} ซึ่งเป็นหลักหน่วยของ ${say(size)} ลืมหลักสิบ ต้อง${verb} ${say(size)}` }] : [{ value: last + way, why: `นับต่อจาก ${say(last)} ไปแค่ 1 แต่ทุกช่วงห่างกัน ${say(size)}` }]),
      ...(size > 3 ? [{ value: last + 2 * way, why: `${verb}แค่ 2 เหมือนนับเลขข้ามทีละ 2 แต่ทุกช่วงห่างกัน ${say(size)}` }] : []),
      ...(large > 0 ? [{ value: last + way * digitsApart(large, less), why: `ลบ ${say(large)} − ${say(less)} พลาดเป็น ${say(digitsApart(large, less))} เพราะหลักหน่วยเอา ${say(less % 10)} ลบ ${say(large % 10)} กลับกัน ผลต่างที่ถูกคือ ${say(size)}` }] : []),
      ...tens(last, d),
    ],
  });
}

/** 84 × 3 with nothing carried: 8 × 3 = 24 in front, then only the 2 of 12, so 242. */
export const loseCarry = (v: number, k: number): number => Number(String(v).replace(/\d/g, (d, i) => String(i === 0 ? Number(d) * k : (Number(d) * k) % 10)));

/** The same number multiplies every time. */
export function times(rng: Rng): Draft | null {
  const k = rng.pick([2, 2, 3, 3, 4, 5]), length = k <= 3 ? rng.int(4, 5) : 4;
  const start = rng.int(1, { 2: 90, 3: 41, 4: 39, 5: 15 }[k] ?? 1), terms = count(length + 1).map((i) => start * k ** i);
  const shown = terms.slice(0, -1), last = at(shown, -1), key = at(terms, -1), jump = last - at(shown, -2), lost = loseCarry(last, k);
  // The first level: the product has to come out by hand in a few seconds.
  if (key > 2500) return null;
  return ask(rng, {
    pattern: 'series.geometric', terms,
    steps: [`ตัวเลขโตเร็ว ลองหารตัวที่ติดกัน: ${joined(shown.slice(1).map((v, i) => `${say(v)} ÷ ${say(at(shown, i))} = ${say(k)}`))}`, `คูณ ${say(k)} ทุกช่วง ตัวถัดไปคือ ${say(last)} × ${say(k)} = ${say(key)}`],
    trap: 'เมื่อตัวเลขโตเร็ว ให้ลองหารตัวที่ติดกันก่อนหาผลต่าง',
    slips: [
      { value: last + jump, why: `ใช้ผลต่างเดิม ${say(jump)} ซ้ำ ได้ ${say(last + jump)} แต่ผลต่างโตขึ้นทุกช่วง` },
      { value: key * k, why: `คูณ ${say(k)} สองครั้ง ช่วงนี้คูณครั้งเดียว ได้ ${say(key)}` },
      { value: last * (k + 1), why: `คูณ ${say(k + 1)} ได้ ${say(last * (k + 1))} แต่ ${say(last)} ÷ ${say(last / k)} = ${say(k)} ต้องคูณ ${say(k)}` },
      ...(k > 2 ? [{ value: last * (k - 1), why: `คูณ ${say(k - 1)} ได้ ${say(last * (k - 1))} แต่ ${say(last)} ÷ ${say(last / k)} = ${say(k)} ต้องคูณ ${say(k)}` }] : []),
      { value: last + k, why: `เอา ${say(k)} ไปบวก ได้ ${say(last + k)} แต่ต้องคูณ ${say(last)} × ${say(k)} = ${say(key)}` },
      ...(lost > last ? [{ value: lost, why: `คูณ ${say(last)} × ${say(k)} แล้วลืมตัวทด ได้ ${say(lost)} ที่ถูกคือ ${say(key)}` }] : []),
      ...(key > 100 ? [10, -10].map((by) => ({ value: key + by, why: `หลักสิบ${by > 0 ? 'เกินมา' : 'ขาดไป'} 1 ลองคูณใหม่ ${say(last)} × ${say(k)} = ${say(key)}` })) : []),
    ],
  });
}

/** × 2, × 3, × 4 … with the same small number added or taken away each time. */
export function climb(rng: Rng): Draft | null {
  const k = rng.int(1, 2), c = rng.chance(0.15) ? 0 : rng.int(1, 9) * (rng.chance(0.5) ? 1 : -1), terms = [rng.int(2, k === 1 ? 25 : 13)];
  while (terms.length < 6) terms.push(at(terms, -1) * (k + terms.length - 1) + c);
  if (terms.some((v) => v <= 0)) return null;
  const shown = terms.slice(0, -1), last = at(shown, -1), before = at(shown, -2), key = at(terms, -1), m = k + 4, jump = last - before, lost = loseCarry(last, m);
  // The lesson starts from the last pair and the nearest whole multiplier, so that one must be the right one.
  if (2 * Math.abs(c) >= before) return null;
  const word = c > 0 ? 'บวก' : 'ลบ', opposite = c > 0 ? 'ลบ' : 'บวก', size = say(Math.abs(c)), then = c === 0 ? '' : ` แล้ว${word} ${size}`;
  const pair = (i: number): string => {
    const by = k + i, x = at(shown, i), made = x * by;
    return c === 0 ? `${say(at(shown, i + 1))} ÷ ${say(x)} = ${say(by)}` : `${say(x)} × ${say(by)} = ${say(made)} ตัวจริงคือ ${say(at(shown, i + 1))} ${c > 0 ? 'ขาดไป' : 'เกินไป'} ${size}`;
  };
  return ask(rng, {
    pattern: 'series.rising-multiplier', terms,
    steps: [
      `ตัวเลขโตเร็ว เริ่มดูจากคู่ท้าย: ${joined([3, 2, 1].map(pair))}`,
      `ตัวคูณไล่ขึ้น ${count(4).map((i) => say(k + i)).join(', ')}${c === 0 ? '' : ` และ${word} ${size} ทุกครั้ง`} ช่วงถัดไปจึงคูณ ${say(m)}${then}`,
      c === 0 ? `${say(last)} × ${say(m)} = ${say(key)}` : `${say(last)} × ${say(m)} = ${say(last * m)} แล้ว ${move(last * m, c)} = ${say(key)}`,
    ],
    trap: 'ตัวคูณเองก็เปลี่ยนได้ หารดูอย่างน้อยสองคู่ก่อนสรุปว่าคูณเลขเดิม',
    slips: [
      { value: last * (m - 1) + c, why: `ใช้ตัวคูณ ${say(m - 1)} ซ้ำ แต่ตัวคูณไล่ขึ้น ${count(4).map((i) => say(k + i)).join(', ')} ช่วงนี้ต้องคูณ ${say(m)}` },
      { value: last * (m + 1) + c, why: `ข้ามไปคูณ ${say(m + 1)} แต่ตัวคูณถัดจาก ${say(m - 1)} คือ ${say(m)}` },
      ...(c === 0 ? [{ value: last + m, why: `เอา ${say(m)} ไปบวก ได้ ${say(last + m)} แต่ต้องคูณ ${say(last)} × ${say(m)} = ${say(key)}` }] : [
        { value: last * m, why: `${say(last)} × ${say(m)} = ${say(last * m)} ถูกแล้ว แต่ลืม${word} ${size}` },
        { value: last * m - c, why: `${say(last)} × ${say(m)} = ${say(last * m)} ถูกแล้ว แต่เอา ${size} ไป${opposite} แถวนี้ต้อง${word}` },
        { value: (last + c) * m, why: `${word}ก่อนคูณ คือ ${move(last, c)} = ${say(last + c)} แล้ว ${say(last + c)} × ${say(m)} = ${say((last + c) * m)} ต้องคูณก่อน แล้วค่อย${word}` },
      ]),
      { value: last + jump, why: `ใช้ผลต่างเดิม ${say(jump)} ซ้ำ ได้ ${say(last + jump)} แต่ผลต่างโตขึ้นมากทุกช่วง` },
      ...(lost > last * 2 ? [{ value: lost + c, why: `คูณ ${say(last)} × ${say(m)} แล้วลืมตัวทด ได้ ${say(lost)}${c === 0 ? '' : ` แล้ว ${move(lost, c)} = ${say(lost + c)}`} แต่ ${say(last)} × ${say(m)} = ${say(last * m)}` }] : []),
      { value: key + 10, why: `หลักสิบเกินมา 1 ลองคูณใหม่ ${say(last)} × ${say(m)} = ${say(last * m)}${c === 0 ? '' : ` แล้ว ${move(last * m, c)} = ${say(key)}`}` },
    ],
  });
}

export const seriesMoreTemplates: Template[] = [
  one('series-even', 1, ['arithmetic'], even),
  one('series-times', 1, ['geometric'], times),
  one('series-climb', 4, ['rising-multiplier'], climb),
  one('series-fall', 2, ['fall-faster', 'fall-slower', 'rise-slower', 'below-zero'], fall),
  one('series-divide', 2, ['divide', 'divide-add'], divide),
  one('series-shrink', 3, ['shrink-fall', 'shrink-rise'], shrink),
  one('series-squares', 3, ['squares', 'squares-shift', 'squares-step'], squares),
  one('series-sum3', 4, ['sum-three'], sumThree),
  one('series-fraction', 4, ['fraction-separate', 'fraction-linked'], (rng) => (rng.chance(0.5) ? separate(rng) : linked(rng))),
  one('series-groups', 5, ['groups-row', 'groups-column', 'neighbour'], (rng) => (rng.chance(0.65) ? groups(rng, rng.pick([0, 1, 2])) : neighbour(rng, rng.chance(0.5)))),
];
