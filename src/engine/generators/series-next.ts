import type { Draft, Level, Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { ask, at, climb, count, even, from, gap, gapsOf, joined, list, loseCarry, move, say, tens, times, type Slip } from './series-more.ts';

/** "63 + 26 = 89" */
const added = (a: number, b: number): string => `${move(a, b)} = ${say(a + b)}`;
/** "41 × 2 = 82" */
const product = (a: number, k: number): string => `${say(a)} × ${say(k)} = ${say(a * k)}`;
const layer = (row: readonly number[]): string => joined(row.map(gap));
const sign = (c: number): string => (c > 0 ? 'บวก' : 'ลบ');
const anySign = (rng: Rng, size: number): number => (rng.chance(0.5) ? size : -size);

/** The gaps grow by the same amount. */
function secondOrder(rng: Rng): Draft | null {
  const a = rng.int(1, 12), b = rng.int(2, 9), terms = from(rng.int(1, 30), count(5).map((i) => a + b * i));
  const shown = terms.slice(0, -1), gaps = gapsOf(shown), last = at(shown, -1), g = at(gaps, -1), before = at(gaps, -2), next = g + b;
  return ask(rng, {
    pattern: 'series.second-order', terms,
    steps: [
      `ผลต่างชั้นที่ 1: ${layer(gaps)}`,
      `ผลต่างชั้นที่ 2: ${layer(gapsOf(gaps))} เท่ากันแล้ว`,
      `${added(g, b)} จึงได้ ${added(last, next)}`,
    ],
    trap: 'ผลต่างชั้นแรกไม่เท่ากัน ไม่ได้แปลว่าไม่มีกฎ ให้หาผลต่างอีกชั้น',
    slips: [
      { value: last + g, why: `ใช้ผลต่างเดิม ${say(g)} ซ้ำ ได้ ${say(last + g)} แต่ผลต่างโตขึ้นทีละ ${say(b)}` },
      { value: last + b, why: `เอา ${say(b)} ของชั้นที่ 2 ไปบวกกับ ${say(last)} เลย ได้ ${say(last + b)} ต้องบวกเข้ากับผลต่าง ${say(g)} ก่อน` },
      { value: last + g - b, why: `คิดว่าผลต่างเล็กลงเป็น ${say(g - b)} แต่ผลต่างโตขึ้นทีละ ${say(b)} ต้องเป็น ${say(next)}` },
      { value: last + g + 1, why: `คิดว่าผลต่างโตทีละ 1 จึงบวก ${say(g + 1)} แต่ ${say(g)} − ${say(before)} = ${say(b)} ผลต่างโตทีละ ${say(b)}` },
      { value: last + next + b, why: `ใช้ผลต่าง ${say(next + b)} ซึ่งเป็นของช่วงถัดไปอีกช่วง ช่วงนี้ต้องบวก ${say(next)}` },
      { value: last + 2 * g, why: `คิดว่าผลต่างเป็น 2 เท่า จึงบวก ${say(2 * g)} แต่ผลต่างโตแบบบวกทีละ ${say(b)}` },
      { value: last + next + 1, why: `นับ ${say(before)} ถึง ${say(g)} พลาดเป็น ${say(b + 1)} จึงบวก ${say(next + 1)} ที่ถูกคือ ${say(g)} − ${say(before)} = ${say(b)}` },
      ...tens(last, next),
    ],
  });
}

/** Each gap is the one before × k. */
function gapTimes(rng: Rng): Draft | null {
  const k = rng.pick([2, 2, 2, 3, 3, 4, 5]), d = rng.int(1, { 2: 12, 3: 6, 4: 3, 5: 2 }[k] ?? 1), start = rng.int(1, 40);
  // Then every number, not only every gap, is k times the one before: that is another lesson.
  if (start * (k - 1) === d) return null;
  const terms = from(start, count(5).map((i) => d * k ** i));
  const shown = terms.slice(0, -1), gaps = gapsOf(shown), last = at(shown, -1), g = at(gaps, -1), before = at(gaps, -2), next = g * k;
  return ask(rng, {
    pattern: 'series.difference-geometric', terms,
    steps: [
      `ผลต่างชั้นที่ 1: ${layer(gaps)}`,
      `ผลต่างโตเร็ว ลองหารตัวที่ติดกัน: ${gaps.slice(1).map((v, i) => `${say(v)} ÷ ${say(at(gaps, i))} = ${say(k)}`).join(', ')} เป็น ${say(k)} เท่าทุกช่วง`,
      `ช่วงต่อไปคือ ${product(g, k)} จึงได้ ${added(last, next)}`,
    ],
    trap: `ผลต่างโตแบบคูณ ${say(k)} ไม่ใช่แบบบวก ให้ลองหารผลต่างที่ติดกันดู`,
    slips: [
      { value: last + g, why: `ใช้ผลต่างเดิม ${say(g)} ซ้ำ ได้ ${say(last + g)} แต่ผลต่างเป็น ${say(k)} เท่าทุกช่วง ต้องเป็น ${say(next)}` },
      { value: last + 2 * g - before, why: `เห็น ${say(before)} ไป ${say(g)} เพิ่ม ${say(g - before)} จึงบวก ${say(2 * g - before)} แต่ผลต่างโตแบบคูณ ${say(k)}` },
      { value: last + g + k, why: `เอา ${say(k)} ไปบวกกับผลต่าง ได้ ${added(g, k)} แต่ต้องคูณ ${product(g, k)}` },
      ...(k > 2 ? [{ value: last + g * (k - 1), why: `คูณผลต่างด้วย ${say(k - 1)} ได้ ${say(g * (k - 1))} แต่ ${say(g)} ÷ ${say(before)} = ${say(k)} ต้องคูณ ${say(k)}` }] : []),
      ...(next > last ? [{ value: next, why: `${say(next)} คือผลต่างช่วงต่อไป ยังไม่ได้เอาไปบวกกับ ${say(last)}` }] : []),
      { value: last + g * (k + 1), why: `คูณผลต่างด้วย ${say(k + 1)} ได้ ${say(g * (k + 1))} แต่ ${say(g)} ÷ ${say(before)} = ${say(k)} ต้องคูณ ${say(k)}` },
      ...(k < 4 ? [{ value: last + next * k, why: `คูณ ${say(k)} สองครั้ง ได้ผลต่าง ${say(next * k)} ช่วงนี้คูณครั้งเดียว ได้ ${say(next)}` }] : []),
      { value: last * k, why: `เอา ${say(last)} ในแถวไปคูณ ${say(k)} แต่ตัวที่เป็น ${say(k)} เท่าคือผลต่าง ${say(g)}` },
      { value: last + next + g, why: `เอาผลต่าง ${say(g)} กับ ${say(next)} มาบวกทั้งคู่ แต่ ${say(g)} ใช้ไปแล้ว ช่วงนี้บวกแค่ ${say(next)}` },
      ...tens(last, next),
    ],
  });
}

/** The gaps of the gaps grow by the same amount. */
function thirdOrder(rng: Rng): Draft | null {
  const c = rng.int(1, 4), twos = from(rng.int(1, 6), count(4).map(() => c)), ones = from(rng.int(1, 8), twos), terms = from(rng.int(1, 20), ones);
  const shown = terms.slice(0, -1), gaps = gapsOf(shown), second = gapsOf(gaps), last = at(shown, -1), g = at(gaps, -1), s = at(second, -1);
  const up = s + c, next = g + up;
  return ask(rng, {
    pattern: 'series.third-order', terms,
    steps: [
      `ผลต่างชั้นที่ 1: ${layer(gaps)}`,
      `ผลต่างชั้นที่ 2: ${layer(second)} ยังไม่เท่ากัน`,
      `ผลต่างชั้นที่ 3: ${layer(gapsOf(second))} เท่ากันแล้ว`,
      `ชั้นที่ 2 ได้ ${added(s, c)} ชั้นที่ 1 ได้ ${added(g, up)} ตัวถัดไปคือ ${added(last, next)}`,
    ],
    trap: 'หาผลต่างสองชั้นแล้วยังไม่เท่ากัน ให้หาต่อชั้นที่ 3 แล้วบวกกลับขึ้นมาให้ครบทุกชั้น',
    slips: [
      { value: last + g, why: `ใช้ผลต่างชั้นที่ 1 ตัวเดิมคือ ${say(g)} ซ้ำ แต่ชั้นที่ 1 ยังโตขึ้นอีก ${say(up)} ต้องเป็น ${say(next)}` },
      { value: last + up, why: `เอา ${say(up)} ของชั้นที่ 2 ไปบวกกับ ${say(last)} เลย ข้ามชั้นที่ 1 ไป ต้องทำ ${added(g, up)} ก่อน` },
      { value: last + g + s, why: `ใช้ชั้นที่ 2 ตัวเดิมคือ ${say(s)} ซ้ำ ได้ผลต่าง ${say(g + s)} แต่ชั้นที่ 2 ต้องโตเป็น ${added(s, c)} ก่อน` },
      { value: last + g + c, why: `เอา ${say(c)} ของชั้นที่ 3 ไปบวกกับ ${say(g)} เลย ข้ามชั้นที่ 2 ไป ต้องทำ ${added(s, c)} ก่อน` },
      { value: last + next + c, why: `บวก ${say(c)} ในชั้นที่ 2 สองครั้ง ได้ ${say(up + c)} แทน ${say(up)}` },
      { value: last + next + up + c, why: `ใช้ผลต่าง ${say(next + up + c)} ซึ่งเป็นของช่วงถัดไปอีกช่วง ช่วงนี้ต้องบวก ${say(next)}` },
      { value: last + 2 * g, why: `คิดว่าผลต่างชั้นที่ 1 เป็น 2 เท่า จึงบวก ${say(2 * g)} แต่ ${say(g)} ต้องโตขึ้น ${say(up)} เป็น ${say(next)}` },
      { value: last + next + up, why: `บวก ${say(up)} ของชั้นที่ 2 สองครั้ง ได้ผลต่าง ${say(next + up)} ที่ถูกคือ ${added(g, up)}` },
      ...tens(last, next),
    ],
  });
}

/** Cubes in order or every other cube, plus a constant, upwards or downwards. */
function cubes(rng: Rng): Draft | null {
  const m = rng.chance(0.25) ? 2 : 1, down = rng.chance(0.4), c = rng.chance(0.15) ? 0 : anySign(rng, rng.int(1, 9));
  const n = m === 2 ? 5 : rng.int(5, 6), s = rng.int(1, 10 - (n - 1) * m), roots = count(n).map((i) => s + m * i);
  if (down) roots.reverse();
  const way = down ? -m : m, terms = roots.map((r) => r ** 3 + c), shown = terms.slice(0, -1);
  if (terms.some((v) => v <= 0)) return null;
  const root = at(roots, -1), before = at(roots, -2), cube = root ** 3, last = at(shown, -1), gaps = gapsOf(shown), g = at(gaps, -1), turn = g - at(gaps, -2);
  const extra = c === 0 ? '' : ` ${c > 0 ? '+' : '−'} ${say(Math.abs(c))}`, size = say(Math.abs(c)), key = cube + c;
  const made = (v: number): string => (c === 0 ? say(v) : `${say(v)} แล้ว ${added(v, c)}`);
  return ask(rng, {
    pattern: 'series.cubes', terms,
    steps: [
      `เทียบกับเลขยกกำลังสาม: ${joined(shown.map((v, i) => `${say(v)} = ${say(at(roots, i))}³${extra}`))}`,
      `ฐานคือ ${list(roots.slice(0, -1))} ${down ? 'ลดลง' : 'เพิ่มขึ้น'}ทีละ ${say(m)} ฐานถัดไปคือ ${say(root)}`,
      `${say(root)}³ = ${say(root)} × ${say(root)} × ${say(root)} = ${made(cube)}`,
    ],
    trap: c === 0 ? 'จำเลขยกกำลังสามของ 1 ถึง 10 ไว้ จะเห็นแถวแบบนี้เร็วกว่าหาผลต่างหลายชั้น' : `ทุกตัวห่างจากเลขยกกำลังสามอยู่ ${size} เท่ากัน อย่าลืม${sign(c)} ${size} ตอนจบ`,
    slips: [
      ...(c === 0 ? [] : [
        { value: cube, why: `${say(root)}³ = ${say(cube)} ถูกแล้ว แต่ลืม${sign(c)} ${size}` },
        { value: cube - c, why: `${say(root)}³ = ${say(cube)} ถูกแล้ว แต่เอา ${size} ไป${sign(-c)} แถวนี้ต้อง${sign(c)}` },
      ]),
      { value: last + g, why: `ใช้ผลต่างเดิม ${gap(g)} ซ้ำ ได้ ${say(last + g)} แต่ผลต่างเปลี่ยนทุกช่วง` },
      { value: last + g + turn, why: `คิดว่าผลต่างเปลี่ยนอีก ${say(Math.abs(turn))} เท่าเดิม ได้ ${say(last + g + turn)} แต่ผลต่างชั้นที่ 2 ยังไม่เท่ากัน` },
      ...(root + way > 0 ? [{ value: (root + way) ** 3 + c, why: `ข้ามไปใช้ฐาน ${say(root + way)} ฐานถัดจาก ${say(before)} คือ ${say(root)}` }] : []),
      ...(m === 2 ? [{ value: (before + way / 2) ** 3 + c, why: `ใช้ฐาน ${say(before + way / 2)} แต่ฐานของแถวนี้ข้ามทีละ 2 ต้องเป็น ${say(root)}` }] : []),
      ...(root > 1 ? [
        { value: root * root * before + c, why: `คูณ ${say(root)} × ${say(root)} × ${say(before)} แต่ยกกำลังสามต้องใช้ ${say(root)} ทั้งสามตัว` },
        { value: root * root * (root + 1) + c, why: `คูณ ${say(root)} × ${say(root)} × ${say(root + 1)} แต่ยกกำลังสามต้องใช้ ${say(root)} ทั้งสามตัว` },
        { value: root * root * (root - 1) + c, why: `คูณ ${say(root)} × ${say(root)} × ${say(root - 1)} แต่ยกกำลังสามต้องใช้ ${say(root)} ทั้งสามตัว` },
      ] : []),
      ...(down ? [{ value: root * root + c, why: `ยกกำลังสองได้ ${product(root, root)} แต่แถวนี้ยกกำลังสาม ต้องคูณ ${say(root)} อีกครั้ง` }, { value: 3 * root + c, why: `เอา ${say(root)} คูณ 3 แต่ ${say(root)}³ คือ ${say(root)} × ${say(root)} × ${say(root)}` }] : []),
      { value: key + 10, why: `หลักสิบเกินมา 1 ลองคูณใหม่ ${product(root * root, root)}${extra === '' ? '' : ` แล้ว ${added(cube, c)}`}` },
    ].filter((x) => !shown.includes(x.value)),
    fits: (v) => v > 0 && (down ? v < last : v > last),
  });
}

/** × k, then the same small number added or taken away every time. */
function timesThenAdd(rng: Rng): Draft | null {
  const k = rng.pick([2, 2, 2, 3, 3, 3, 4, 5]), c = anySign(rng, rng.int(1, 9)), shownCount = k === 2 ? 5 : k === 3 ? rng.int(4, 5) : 4;
  const terms = [rng.int(2, { 2: 30, 3: 15, 4: 12, 5: 8 }[k] ?? 2)];
  while (terms.length <= shownCount) terms.push(at(terms, -1) * k + c);
  const shown = terms.slice(0, -1), last = at(shown, -1), before = at(shown, -2), key = at(terms, -1), whole = last * k, g = last - before, lost = loseCarry(last, k), size = say(Math.abs(c));
  // Rising all the way, and the last pair has to show the multiplier by itself: the nearest whole number is k.
  if (gapsOf(terms).some((v) => v <= 0) || 2 * Math.abs(c) >= before) return null;
  const pair = (i: number): string => `${product(at(shown, i), k)} ตัวจริงคือ ${say(at(shown, i + 1))} ${c > 0 ? 'ขาดไป' : 'เกินไป'} ${size}`;
  return ask(rng, {
    pattern: 'series.multiply-add', terms,
    steps: [
      `ตัวเลขโตเร็ว ลองคูณ ${say(k)} เริ่มจากคู่ท้าย: ${joined([2, 3, 4].map((back) => shown.length - back).filter((i) => i >= 0).map(pair))}`,
      `${c > 0 ? 'ขาดไป' : 'เกินไป'} ${size} ทุกครั้ง กฎคือคูณ ${say(k)} แล้ว${sign(c)} ${size}`,
      `${product(last, k)} แล้ว ${added(whole, c)}`,
    ],
    trap: 'หารแล้วเกือบลงตัว แปลว่าคูณแล้วยังต้องบวกหรือลบอีกนิด และต้องคูณก่อนเสมอ',
    slips: [
      { value: whole, why: `${product(last, k)} ถูกแล้ว แต่ลืม${sign(c)} ${size} ต่อ` },
      { value: whole - c, why: `${product(last, k)} ถูกแล้ว แต่เอา ${size} ไป${sign(-c)} แถวนี้ต้อง${sign(c)}` },
      { value: (last + c) * k, why: `${sign(c)}ก่อนคูณ คือ ${added(last, c)} แล้ว ${product(last + c, k)} ต้องคูณก่อน แล้วค่อย${sign(c)}` },
      { value: last + g, why: `ใช้ผลต่างเดิม ${say(g)} ซ้ำ ได้ ${say(last + g)} แต่ผลต่างโตขึ้นทุกช่วง แถวนี้คูณ ${say(k)}` },
      { value: last * (k + 1) + c, why: `คูณ ${say(k + 1)} แทน ${say(k)} แต่ ${product(before, k + 1)} ห่างจาก ${say(last)} มากกว่า ${product(before, k)}` },
      ...(k > 2 ? [{ value: last * (k - 1) + c, why: `คูณ ${say(k - 1)} แทน ${say(k)} แต่ ${product(before, k - 1)} ห่างจาก ${say(last)} มากกว่า ${product(before, k)}` }] : []),
      ...(c > 0 && c < 4 ? [{ value: last * (k + c), why: `รวม ${added(k, c)} ก่อน แล้วเอาไปคูณ ${say(last)} ต้องคูณ ${say(k)} ให้เสร็จก่อน แล้วค่อยบวก ${size}` }] : []),
      ...(lost > last ? [{ value: lost + c, why: `คูณ ${say(last)} × ${say(k)} แล้วลืมตัวทด ได้ ${say(lost)} แล้ว ${added(lost, c)} แต่ ${say(last)} × ${say(k)} = ${say(whole)}` }] : []),
      ...(k === 2 ? [{ value: key * k + c, why: `ทำกฎซ้ำสองรอบ คือทำกับ ${say(key)} อีกครั้ง จึงเลยไปหนึ่งตัว คำตอบคือ ${say(key)}` }] : []),
      { value: key + 10, why: `หลักสิบเกินมา 1 ลองคูณใหม่ ${product(last, k)} แล้ว ${added(whole, c)}` },
    ].filter((x) => x.value > last),
  });
}

/** Two operations taking turns: + a, then × k. Either one may come first, and either one may be next. */
function alternating(rng: Rng): Draft | null {
  const k = rng.pick([2, 2, 2, 3, 3, 4]), a = rng.int(3, 15), plusFirst = rng.chance(0.5), shownCount = k === 2 ? rng.pick([6, 6, 7]) : 6;
  const terms = [rng.int(2, 15)], isPlus = (i: number): boolean => (i % 2 === 0) === plusFirst;
  while (terms.length <= shownCount) terms.push(isPlus(terms.length - 1) ? at(terms, -1) + a : at(terms, -1) * k);
  const shown = terms.slice(0, -1), gaps = gapsOf(shown), last = at(shown, -1), before = at(shown, -2), key = at(terms, -1), g = last - before, plusNext = isPlus(shownCount - 1), lost = loseCarry(last, k);
  if (key > 2500) return null;
  const turns = (plus: boolean): number[] => count(gaps.length).filter((i) => isPlus(i) === plus), places = (plus: boolean): string => turns(plus).map((i) => say(i + 1)).join(', ');
  return ask(rng, {
    pattern: 'series.alternating', terms,
    steps: [
      `ผลต่างคือ ${layer(gaps)} ช่วงที่ ${places(true)} บวก ${say(a)} เท่ากัน`,
      `ช่วงที่ ${places(false)} ลองหารดู: ${joined(turns(false).map((i) => `${say(at(shown, i + 1))} ÷ ${say(at(shown, i))} = ${say(k)}`))} คือคูณ ${say(k)} ทุกครั้ง`,
      `ช่วงล่าสุดเพิ่ง${plusNext ? `คูณ ${say(k)} ไป ต่อไปถึงคิวบวก ${say(a)} ได้ ${added(last, a)}` : `บวก ${say(a)} ไป ต่อไปถึงคิวคูณ ${say(k)} ได้ ${product(last, k)}`}`,
    ],
    trap: 'แถวนี้มีสองกฎสลับกัน ก่อนตอบให้ดูว่าช่วงล่าสุดทำอะไรไป ช่วงต่อไปต้องทำอีกอย่าง',
    slips: (plusNext
      ? [
        { value: last * k, why: `คูณ ${say(k)} ซ้ำ ได้ ${product(last, k)} แต่ช่วงล่าสุด ${say(before)} ไป ${say(last)} เพิ่งคูณไป คราวนี้ถึงคิวบวก ${say(a)}` },
        { value: last + g, why: `ใช้ผลต่างเดิม ${say(g)} ซ้ำ ได้ ${say(last + g)} แต่ช่วงล่าสุดคือคูณ ${say(k)} คราวนี้ถึงคิวบวก ${say(a)}` },
        { value: last * k + a, why: `คูณ ${say(k)} แล้วบวก ${say(a)} ในช่วงเดียว คราวนี้ทำแค่บวก ${say(a)}` },
        { value: (last + a) * k, why: `${added(last, a)} ถูกแล้ว แต่คูณ ${say(k)} ต่ออีก จึงเลยไปหนึ่งตัว` },
        { value: last + k, why: `เอา ${say(k)} ซึ่งเป็นตัวคูณมาบวก ตัวที่ต้องบวกคือ ${say(a)} เช่น ${added(at(shown, turns(true)[0] ?? 0), a)}` },
        { value: before + a, why: `หยิบผิดตัว เอา ${say(before)} มาบวก ${say(a)} ต้องใช้ตัวสุดท้ายของแถวคือ ${say(last)}` },
        ...[1, -1].map((off) => ({ value: last + a + off, why: `นับผลต่างพลาดเป็น ${say(a + off)} แต่ช่วงที่ ${places(true)} ห่างกัน ${say(a)}` })),
        ...tens(last, a),
      ]
      : [
        { value: last + a, why: `บวก ${say(a)} ซ้ำ ได้ ${added(last, a)} แต่ช่วงล่าสุด ${say(before)} ไป ${say(last)} เพิ่งบวกไป คราวนี้ถึงคิวคูณ ${say(k)}` },
        { value: last + at(gaps, -2), why: `เอาผลต่าง ${say(at(gaps, -2))} ของช่วงที่ ${say(gaps.length - 1)} มาบวก แต่ช่วงนั้นคือคูณ ${say(k)} ไม่ใช่บวก` },
        { value: before * k, why: `หยิบผิดตัว เอา ${say(before)} มาคูณ ${say(k)} ต้องใช้ตัวสุดท้ายของแถวคือ ${say(last)}` },
        { value: last + k, why: `เอา ${say(k)} ไปบวก ได้ ${say(last + k)} แต่ช่วงที่ ${places(false)} คือคูณ ${say(k)}` },
        ...(k > 2 ? [{ value: last * (k - 1), why: `คูณ ${say(k - 1)} ได้ ${say(last * (k - 1))} แต่แถวนี้คูณ ${say(k)} เช่น ${product(at(shown, turns(false)[0] ?? 0), k)}` }] : []),
        ...(lost > last ? [{ value: lost, why: `คูณ ${say(last)} × ${say(k)} แล้วลืมตัวทด ได้ ${say(lost)} ที่ถูกคือ ${say(key)}` }] : []),
        { value: last * (k + 1), why: `คูณ ${say(k + 1)} ได้ ${say(last * (k + 1))} แต่แถวนี้คูณ ${say(k)} เช่น ${product(at(shown, turns(false)[0] ?? 0), k)}` },
        { value: key + a, why: `${product(last, k)} ถูกแล้ว แต่บวก ${say(a)} ต่ออีก จึงเลยไปหนึ่งตัว` },
        { value: (last + a) * k, why: `บวก ${say(a)} อีกครั้งก่อนคูณ คือ ${added(last, a)} แล้ว ${product(last + a, k)} แต่ช่วงล่าสุดบวกไปแล้ว คราวนี้คูณได้เลย` },
      ]).filter((x) => !shown.includes(x.value)),
  });
}

/** Each number is the sum of the two before it, with the same small number added or taken away. */
function additive(rng: Rng): Draft | null {
  const c = rng.chance(0.3) ? 0 : anySign(rng, rng.int(1, 6)), terms = [rng.int(1, 15), rng.int(1, 15)];
  while (terms.length < 7) terms.push(at(terms, -1) + at(terms, -2) + c);
  // The first numbers may swing, but from the third on the row rises: one that keeps swinging looks like two woven rows.
  if (terms.some((v, i) => v <= 0 || (i > 2 && v <= at(terms, i - 1)))) return null;
  const shown = terms.slice(0, -1), [w, x, y] = [at(shown, -3), at(shown, -2), at(shown, -1)], sum = x + y, g = y - x, size = say(Math.abs(c)), short = c > 0 ? 'ขาดไป' : 'เกินไป';
  const line = (i: number): string => `${added(at(shown, i), at(shown, i + 1))}${c === 0 ? '' : ` ตัวจริงคือ ${say(at(shown, i + 2))} ${short} ${size}`}`;
  const then = (v: number): string => (c === 0 ? '' : ` แล้ว ${added(v, c)}`);
  return ask(rng, {
    pattern: 'series.additive', terms,
    steps: [
      'ผลต่างไม่เป็นระเบียบ ลองบวกสองตัวที่อยู่ติดกัน แล้วเทียบกับตัวถัดไป',
      `${[0, 1, 2].map(line).join(', ')} ${c === 0 ? 'ตรงทุกครั้ง' : `จึง${sign(c)}อีก ${size} ทุกครั้ง`}`,
      `สองตัวท้ายคือ ${say(x)} กับ ${say(y)} ได้ ${added(x, y)}${then(sum)}`,
    ],
    trap: c === 0 ? 'ถ้าตัวเลขในโจทย์โผล่มาในแถวผลต่าง ให้ลองบวกสองตัวหน้า' : `บวกสองตัวหน้าแล้ว${short} ${size} เท่ากันทุกครั้ง อย่าลืม${sign(c)} ${size} ตอนจบ`,
    slips: [
      ...(c === 0 ? [] : [
        { value: sum, why: `${added(x, y)} ถูกแล้ว แต่ลืม${sign(c)} ${size}` },
        { value: sum - c, why: `${added(x, y)} ถูกแล้ว แต่เอา ${size} ไป${sign(-c)} แถวนี้บวกแล้ว${short} ${size} ต้อง${sign(c)}` },
      ]),
      { value: y + g, why: `ใช้ผลต่างเดิม ${say(g)} ซ้ำ ได้ ${say(y + g)} แต่ผลต่างของแถวนี้เปลี่ยนทุกช่วง` },
      { value: w + y + c, why: `เอา ${say(w)} กับ ${say(y)} มาบวก ข้าม ${say(x)} ไป ต้องใช้สองตัวท้ายที่อยู่ติดกัน` },
      ...(g > x - w && x > w ? [{ value: y + 2 * g - (x - w), why: `เห็นผลต่าง ${say(x - w)} ไป ${say(g)} เพิ่ม ${say(g - x + w)} จึงบวก ${say(2 * g - x + w)} แต่ผลต่างของแถวนี้ไม่ได้เพิ่มทีละเท่ากัน` }] : []),
      ...(y === 2 * x ? [] : [{ value: 2 * y, why: `เอา ${say(y)} คูณ 2 แต่ ${say(x)} ไป ${say(y)} ไม่ใช่ 2 เท่า` }]),
      { value: w + sum + c, why: `บวกสามตัวท้าย เอา ${say(w)} มารวมด้วย แถวนี้ใช้แค่ ${say(x)} กับ ${say(y)}` },
      { value: 2 * y + c, why: `เอา ${say(y)} บวกตัวเอง คือ ${added(y, y)}${then(2 * y)} แต่ต้องบวก ${say(x)} กับ ${say(y)}` },
      ...tens(x, y).map((s) => ({ value: s.value + c, why: `${s.why}${then(s.value)}` })),
    ].filter((s) => s.value > y),
  });
}

interface Strand { row: number[]; /** "เพิ่มทีละ 4" */ rule: string; next: (v: number) => number; /** "45 − 5 = 40" */ work: (v: number) => string }
const stepping = (start: number, d: number, n: number): Strand => ({ row: from(start, count(n - 1).map(() => d)), rule: `${d > 0 ? 'เพิ่ม' : 'ลด'}ทีละ ${say(Math.abs(d))}`, next: (v) => v + d, work: (v) => added(v, d) });
const growing = (start: number, k: number, n: number): Strand => ({ row: count(n).map((i) => start * k ** i), rule: `คูณ ${say(k)} ทุกครั้ง`, next: (v) => v * k, work: (v) => product(v, k) });

/** Two rows printed in turn. With 8 numbers shown the blank belongs to the first row, with 7 to the second. */
function weave(rng: Rng, pattern: string, first: Strand, second: Strand, shownCount: 7 | 8, trap: string, slips: (own: Strand, other: Strand, last: number, otherLast: number) => Slip[]): Draft | null {
  const rows = [first, second], terms = count(shownCount + 1).map((i) => at((rows[i % 2] as Strand).row, Math.floor(i / 2))), shown = terms.slice(0, -1);
  if (terms.some((v) => v <= 0 || v > 1500) || new Set(terms).size < terms.length || gapsOf(shown).every((v) => v > 0)) return null;
  const which = shownCount % 2, own = rows[which] as Strand, other = rows[1 - which] as Strand, last = at(shown, -2), otherLast = at(shown, -1);
  // Three numbers of one row, such as 10, 20, 40, also fit gaps that grow evenly, so the number that reading gives is never offered.
  const mine = shown.filter((_, j) => j % 2 === which).slice(-3), evenly = 3 * at(mine, 2) - 3 * at(mine, 1) + at(mine, 0);
  const told = (s: Strand, i: number): string => `ชุดที่ ${say(i + 1)} คือ ${list(shown.filter((_, j) => j % 2 === i))} ${s.rule}`;
  return ask(rng, {
    pattern, terms, trap,
    steps: [
      'ตัวเลขไม่ได้เพิ่มหรือลดไปทางเดียว ลองแยกเป็น 2 ชุด ตัวเว้นตัว',
      told(first, 0), told(second, 1),
      `ช่องว่างอยู่ต่อจาก ${say(otherLast)} ของชุดที่ ${say(2 - which)} จึงเป็นคิวของชุดที่ ${say(which + 1)} ได้ ${own.work(last)}`,
    ],
    slips: [
      { value: other.next(otherLast), why: `ต่อผิดชุด ${other.work(otherLast)} เป็นตัวถัดไปของชุดที่ ${say(2 - which)} แต่ช่องว่างเป็นของชุดที่ ${say(which + 1)}` },
      { value: own.next(otherLast), why: `ใช้กฎ${own.rule} กับ ${say(otherLast)} ซึ่งอยู่คนละชุด ต้องใช้กับ ${say(last)} ได้ ${own.work(last)}` },
      { value: other.next(last), why: `เอากฎของอีกชุดมาใช้ คือ${other.rule} แต่ชุดของ ${say(last)} ${own.rule}` },
      { value: own.next(own.next(last)), why: `ทำกฎของชุดที่ ${say(which + 1)} สองครั้ง จึงเลยไปหนึ่งตัว ทำครั้งเดียวได้ ${say(own.next(last))}` },
      ...slips(own, other, last, otherLast),
    ].filter((s) => !shown.includes(s.value) && (s.value !== evenly || evenly === own.next(last))),
  });
}
/** Counting the step of a row one too many or one too few, and slips with the tens. */
const misCounted = (last: number, d: number): Slip[] => [
  ...[1, -1].map((off) => { const size = Math.abs(d) + off; return { value: last + Math.sign(d) * size, why: `นับผลต่างพลาดเป็น ${say(size)} แต่ชุดนี้ห่างกัน ${say(Math.abs(d))} ต้องเป็น ${added(last, d)}` }; }),
  ...tens(last, d),
];

/** Two rows in turn, each going up or down by its own amount. */
function interleaved(rng: Rng): Draft | null {
  const shownCount = rng.pick([7, 8] as const), low = stepping(rng.int(1, 45), anySign(rng, rng.int(2, 9)), 5), high = stepping(rng.int(40, 99), anySign(rng, rng.int(2, 9)), 5);
  // One row stays above the other, so the numbers really go up and down in turn.
  if (low.rule === high.rule || Math.min(...high.row) <= Math.max(...low.row) + 4 || Math.min(...low.row) <= 0) return null;
  const [first, second] = rng.chance(0.5) ? [low, high] : [high, low];
  return weave(rng, 'series.interleaved', first, second, shownCount, 'ตัวเลขขึ้นลงสลับกัน มักเป็น 2 ชุดซ้อนกัน ดูก่อนว่าช่องว่างเป็นคิวของชุดไหน', (own, _, last) => misCounted(last, own.next(last) - last));
}

/** One row multiplies, the other goes up or down by the same amount. */
function interleavedMixed(rng: Rng): Draft | null {
  const shownCount = rng.pick([7, 8] as const), k = rng.pick([2, 2, 3]), start = rng.int(2, k === 2 ? 12 : 7), d = anySign(rng, rng.int(3, 12));
  const fast = growing(start, k, 5), slow = stepping(rng.int(15, 90), d, 5), fastFirst = rng.chance(0.5), [first, second] = fastFirst ? [fast, slow] : [slow, fast];
  return weave(rng, 'series.interleaved-mixed', first, second, shownCount, 'สองชุดที่ซ้อนกันไม่จำเป็นต้องใช้กฎแบบเดียวกัน ให้หากฎทีละชุด', (own, _, last) => {
    if (own === slow) return misCounted(last, d);
    const jump = last - last / k, lost = loseCarry(last, k), next = last * k;
    return [
      { value: last + jump, why: `ใช้ผลต่างเดิม ${say(jump)} ของชุดนี้ซ้ำ ได้ ${say(last + jump)} แต่ชุดนี้โตแบบคูณ ${say(k)}` },
      { value: last + k, why: `เอา ${say(k)} ไปบวก ได้ ${say(last + k)} แต่ต้องคูณ ${product(last, k)}` },
      { value: last * (k + 1), why: `คูณ ${say(k + 1)} แทน ${say(k)} แต่ ${say(last)} ÷ ${say(last / k)} = ${say(k)}` },
      ...(k > 2 ? [{ value: last * (k - 1), why: `คูณ ${say(k - 1)} แทน ${say(k)} แต่ ${say(last)} ÷ ${say(last / k)} = ${say(k)}` }] : []),
      ...(lost > last ? [{ value: lost, why: `คูณ ${say(last)} × ${say(k)} แล้วลืมตัวทด ได้ ${say(lost)} ที่ถูกคือ ${say(next)}` }] : []),
      ...(next > 40 ? [10, -10].map((by) => ({ value: next + by, why: `หลักสิบ${by > 0 ? 'เกินมา' : 'ขาดไป'} 1 ลองคูณใหม่ ${product(last, k)}` })) : []),
    ];
  });
}

type Maker = (rng: Rng) => Draft | null;
const TRIES = 300;
/** The method is settled first and kept while its numbers are redrawn, so that none is asked less often because its rows are refused more often. */
const template = (id: string, makers: Partial<Record<Level, Record<string, Maker>>>): Template => ({
  id, skill: 'series', levels: (Object.keys(makers).map(Number) as Level[]), patterns: [...new Set(Object.values(makers).flatMap((m) => Object.keys(m)))],
  draw(rng, level): Draft | null {
    const make = rng.pick(Object.values(makers[level] ?? {}));
    for (let i = 0; i < TRIES; i++) { const d = make(rng); if (d !== null) return d; }
    return null;
  },
});

/** They replace `series`, whose key was always the second smallest choice. */
export const seriesNextTemplates: Template[] = [
  template('series-plain', { 1: { 'series.arithmetic': even, 'series.geometric': times } }),
  template('series-gaps', { 2: { 'series.second-order': secondOrder }, 3: { 'series.difference-geometric': gapTimes }, 4: { 'series.cubes': cubes }, 5: { 'series.third-order': thirdOrder } }),
  template('series-steps', { 2: { 'series.multiply-add': timesThenAdd }, 3: { 'series.alternating': alternating }, 4: { 'series.rising-multiplier': climb } }),
  template('series-pairs', { 3: { 'series.additive': additive } }),
  template('series-woven', { 2: { 'series.interleaved': interleaved }, 5: { 'series.interleaved-mixed': interleavedMixed } }),
];
