import type { Draft, Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { close, get } from './problem.ts';
import { amount, drop3, f, keep3, makeSheet, near, pairs, plus, Sheet, sum, threeDigits, tidy, TITLE, type Look } from './table-kit.ts';

/** One sentence about the table, in a form that holds and a form that does not. */
export interface Claim {
  kind: string;
  /** How much work it takes to check, so that a worked answer starts with the cheap ones. */
  cost: number;
  right: string;
  wrong: string;
  /** Works out from the table whether the sentence holds, with the numbers read through `q`. Null means too close to call. */
  test: (q: Look, stated: 'right' | 'wrong') => boolean | null;
  /** The same facts by a second route. A claim that fails it is never printed. */
  check: boolean;
  /** The sum that settles it. */
  proof: string;
  /** What settles the wrong form, when that takes other cells. */
  denial?: string;
  /** The mistake that makes the wrong form look right. */
  lure: string;
}

/** A statement with "ประมาณ" that counts as wrong misses the true value by a quarter of it, and a percentage by six points as well: nobody can argue that it is about right. */
const MISS = 0.25, POINTS = 6;
/** A stated number is right within 2%, wrong from 9% off; between the two nobody can tell. */
const nearBy = (v: number, said: number): boolean | null => { const off = Math.abs(v / said - 1); return off <= 0.02 ? true : off >= 0.09 ? false : null; };
/** A change in percent is judged in points: cutting the numbers moves it by less than one, a mistake by three or more. */
const inPoints = (v: number, said: number): boolean | null => { const off = Math.abs(v - said); return off <= 0.95 ? true : off >= 2.2 ? false : null; };
const clearly = (a: number, b: number, margin = 0.04): boolean | null => (a > b * (1 + margin) ? true : b > a * (1 + margin) ? false : null);

function claims(rng: Rng, s: Sheet): (Claim | null)[] {
  const { rs, cs, last } = s, unit = s.scene.unit, all = s.scene.all, three = (): [number, number, number] => rng.shuffle(rs).slice(0, 3) as [number, number, number], two = (): [number, number] => rng.pick(pairs(s.years.length));
  const v = (x: number, y: number): number => s.v(x, y), tot = (q: Look, y: number): number => sum(s.col(y).map(q));
  /** A claim that states a number: the wrong form states the result of a mistake. */
  const number = (kind: string, cost: number, value: (q: Look) => number, again: number, show: (x: number) => string, step: (x: number) => number, say: (x: string) => string, proof: string, mistakes: { value: number; lure: string }[], judge = nearBy, apart = 0): Claim | null => {
    const grid = (x: number): number => Number((Math.round(x / step(x)) * step(x)).toFixed(3)), exact = value((x) => x), told = grid(exact);
    const slip = rng.shuffle(mistakes).find((m) => m.value > 0 && m.value / exact < 4 && m.value / exact > 0.25 && Math.min(Math.abs(grid(m.value) / exact - 1), Math.abs(grid(m.value) / told - 1)) >= MISS && Math.min(Math.abs(grid(m.value) - exact), Math.abs(grid(m.value) - told)) >= apart);
    if (slip === undefined || told === 0 || !close(exact, again) || Math.abs(exact - told) > 0.44 * step(exact)) return null;
    const off = grid(slip.value);
    return { kind, cost, right: say(show(told)), wrong: say(show(off)), proof, check: true, lure: slip.lure, test: (q, stated) => judge(value(q), stated === 'right' ? told : off) };
  };
  const amounts = (x: number): string => `${f(x)} ${unit}`, percents = (x: number): string => `ร้อยละ ${f(x)}`;

  const totals = (): Claim => {
    const [a, b] = two(), up = s.total(b) > s.total(a), say = (more: boolean): string => `${all} ${s.y(b)} ${more ? 'มาก' : 'น้อย'}กว่า${s.y(a)}`;
    return { kind: 'total', cost: 2, right: say(up), wrong: say(!up), test: (q, stated) => { const t = clearly(tot(q, b), tot(q, a)); return t === null ? null : t === (stated === 'right' ? up : !up); },
      proof: `ช่อง${s.y(a)} รวมได้ ${f(s.total(a))} ช่อง${s.y(b)} รวมได้ ${f(s.total(b))} จึง${up ? 'มากขึ้น' : 'น้อยลง'}`, check: up === sum(rs.map((x) => v(x, b) - v(x, a))) > 0, lure: 'ต้องรวมครบทุกแถวทั้งสองปีก่อนเทียบ' };
  };
  const change = (): Claim | null => {
    const r = rng.pick(rs), [a, b] = two(), x = v(r, a), y = v(r, b), up = y > x, word = up ? 'เพิ่มขึ้น' : 'ลดลง', d = Math.abs(y - x);
    if (d / x < 0.1) return null;
    return number('change', 3, (q) => (100 * Math.abs(q(y) - q(x))) / q(x), 100 * Math.abs(y / x - 1), percents, () => 1, (t) => `${s.of(r)} ${s.y(b)} ${word}จาก${s.y(a)} ประมาณ${t}`, `${s.line(r)} จาก ${f(x)} เป็น ${f(y)} ${word} ${f(d)} คิดเป็น ${f(d)} ÷ ${f(x)} ได้ ${near((100 * d) / x)}%`, [
      { value: (100 * d) / y, lure: `ถ้าหารด้วย ${f(y)} ของ${s.y(b)} จะได้ตัวเลขผิดนี้ ต้องหารด้วย ${f(x)} ของ${s.y(a)}` }, ...rs.filter((z) => z !== r && v(z, b) > v(z, a) === up).map((z) => ({ value: (100 * Math.abs(v(z, b) - v(z, a))) / v(z, a), lure: `ตัวเลขผิดนี้เป็นของ${s.line(z)} จาก ${f(v(z, a))} เป็น ${f(v(z, b))}` })),
      { value: (200 * d) / x, lure: `ตัวเลขผิดนี้มาจากคิดส่วนต่าง ${f(d)} ซ้ำสองครั้ง` },
    ], inPoints, POINTS);
  };
  const share = (): Claim | null => {
    const r = rng.pick(rs), c = rng.pick(cs), x = v(r, c), t = s.total(c);
    return number('share', 3, (q) => (100 * q(x)) / tot(q, c), 100 - (100 * sum(rs.filter((z) => z !== r).map((z) => v(z, c)))) / t, percents, () => 1, (z) => `${s.y(c)} ${s.of(r)} คิดเป็นประมาณ${z} ของ${all}`, `ช่อง${s.y(c)} รวมได้ ${f(t)} ${s.line(r)} ${f(x)} คิดเป็น ${near((100 * x) / t)}%`, [
      { value: (100 * x) / (t - x), lure: `ถ้าหารด้วยแถวอื่นรวมกัน ${f(t - x)} จะได้ตัวเลขผิดนี้ ต้องหารด้วย ${f(t)}` }, { value: (100 * x) / sum(s.row(r)), lure: `ถ้าหารด้วย ${f(sum(s.row(r)))} ที่รวมทุกปีของ${s.line(r)} จะได้ตัวเลขผิดนี้` },
      ...rs.filter((z) => z !== r).map((z) => ({ value: (100 * v(z, c)) / t, lure: `ตัวเลขผิดนี้เป็นของ${s.line(z)} ${f(v(z, c))}` })),
    ], nearBy, POINTS);
  };
  const mean = (): Claim | null => {
    const r = rng.pick(rs), t = sum(s.row(r)), n = last + 1;
    return number('average', 3, (q) => sum(s.row(r).map(q)) / n, sum(s.row(r).map((x) => x / n)), amounts, threeDigits, (z) => `${s.of(r)} ตั้งแต่${s.y(0)} ถึง${s.y(last)} เฉลี่ยปีละประมาณ ${z}`, `${s.line(r)} รวม ${plus(s.row(r))} = ${f(t)} หาร ${f(n)} ปี ได้ ${amount(t / n)}`, [
      { value: t / (n + 1), lure: `ถ้าหารด้วย ${f(n + 1)} จะได้ตัวเลขผิดนี้ แต่ตารางมี ${f(n)} ปี` }, { value: t / (n - 1), lure: `ถ้าหารด้วย ${f(n - 1)} จะได้ตัวเลขผิดนี้ แต่ตารางมี ${f(n)} ปี` },
      ...rs.filter((z) => z !== r).map((z) => ({ value: sum(s.row(z)) / n, lure: `ตัวเลขผิดนี้เป็นค่าเฉลี่ยของ${s.line(z)}` })),
    ]);
  };
  const monthly = (): Claim | null => { const r = rng.pick(rs), c = rng.pick(cs); return number('month', 2, (q) => q(v(r, c)) / 12, v(r, c) / 3 / 4, amounts, threeDigits, (z) => `${s.y(c)} ${s.of(r)} เฉลี่ยเดือนละประมาณ ${z}`, `${s.cell(r, c)} มี ${f(v(r, c))} หาร 12 เดือน ได้ ${amount(v(r, c) / 12)}`, [
    { value: v(r, c) / 10, lure: 'ถ้าหารด้วย 10 จะได้ตัวเลขผิดนี้ แต่หนึ่งปีมี 12 เดือน' }, ...cs.filter((z) => z !== c).map((z) => ({ value: v(r, z) / 12, lure: `ตัวเลขผิดนี้คิดจาก ${s.read(r, z)}` })), ...rs.filter((z) => z !== r).map((z) => ({ value: v(z, c) / 12, lure: `ตัวเลขผิดนี้คิดจาก ${s.read(z, c)}` })),
  ]); };
  const times = (): Claim | null => {
    const c = rng.pick(cs), [r1, r2] = three(), [x, y] = v(r1, c) > v(r2, c) ? [r1, r2] : [r2, r1], p = v(x, c), q0 = v(y, c);
    // "About 1 time as many" is not something a person would write.
    return p / q0 < 1.4 ? null : number('times', 2, (q) => q(p) / q(q0), 1 + (p - q0) / q0, (z) => `${f(z)} เท่า`, () => 0.1, (z) => `${s.y(c)} ${s.of(x)} เป็นประมาณ ${z}ของ${s.short(y)}`, `ช่อง${s.y(c)} คือ ${f(p)} ÷ ${f(q0)} ได้ ${near(p / q0, 2)} เท่า`, [
      { value: p / q0 - 1, lure: `${f(p)} − ${f(q0)} แล้วหารด้วย ${f(q0)} บอกว่ามากกว่ากันกี่เท่า ไม่ใช่เป็นกี่เท่า` }, { value: p / q0 + 1, lure: `${f(p)} ÷ ${f(q0)} ก็ได้คำตอบแล้ว ไม่ต้องบวกหนึ่งเท่า` }, ...rs.filter((z) => z !== x && z !== y).map((z) => ({ value: p / v(z, c), lure: `ตัวเลขผิดนี้เทียบกับ${s.line(z)} ${f(v(z, c))}` })),
    ].filter((w) => Math.abs(w.value - 1) >= 0.05));
  };
  const gap = (): Claim | null => {
    const c = rng.pick(cs), [r1, r2, r3] = three(), [x, y] = v(r1, c) > v(r2, c) ? [r1, r2] : [r2, r1], d = v(x, c) - v(y, c);
    return number('gap', 1, (q) => q(v(x, c)) - q(v(y, c)), -(v(y, c) - v(x, c)), amounts, threeDigits, (z) => `${s.y(c)} ${s.of(x)} มากกว่า${s.short(y)}ประมาณ ${z}`, `ช่อง${s.y(c)} คือ ${f(v(x, c))} − ${f(v(y, c))} = ${f(d)}`, [
      ...cs.filter((z) => z !== c && v(x, z) > v(y, z)).map((z) => ({ value: v(x, z) - v(y, z), lure: `ตัวเลขผิดนี้เป็นของ${s.y(z)} คือ ${f(v(x, z))} − ${f(v(y, z))}` })), { value: v(x, c) - v(r3, c), lure: `ตัวเลขผิดนี้เทียบกับ${s.line(r3)} ${f(v(r3, c))}` },
    ]);
  };
  const steady = (): Claim | null => {
    const rises = (x: number): boolean => cs.slice(1).every((y) => v(x, y) > v(x, y - 1) * 1.015), up = rs.filter(rises), not = rs.filter((x) => cs.slice(1).some((y) => v(x, y) < v(x, y - 1) * 0.985) && v(x, last) > v(x, 0) * 0.8);
    if (up.length === 0 || not.length === 0) return null;
    const x = rng.pick(up), z = rng.pick(not), dip = get(cs.slice(1).filter((y) => v(z, y) < v(z, y - 1)), 0), say = (w: number): string => `${s.of(w)} เพิ่มขึ้นทุกปีตั้งแต่${s.y(0)} ถึง${s.y(last)}`;
    return { kind: 'steady', cost: 1, right: say(x), wrong: say(z), check: Math.min(...cs.slice(1).map((y) => v(x, y) - v(x, y - 1))) > 0 && v(z, dip) < v(z, dip - 1), lure: '',
      proof: `${s.line(x)} คือ ${s.row(x).map(f).join(' < ')} เพิ่มทุกปี`, denial: `${s.line(z)} ${s.y(dip - 1)} มี ${f(v(z, dip - 1))} แต่${s.y(dip)} เหลือ ${f(v(z, dip))} จึงไม่ได้เพิ่มทุกปี`,
      test: (q, stated) => { const w = stated === 'right' ? x : z, moves = cs.slice(1).map((y) => clearly(q(v(w, y)), q(v(w, y - 1)), 0.003)); return moves.every((m) => m === true) ? true : moves.some((m) => m === false) ? false : null; } };
  };
  const fastest = (): Claim | null => {
    const [a, b] = two();
    const g = (x: number, q: Look = (z) => z): number => (q(v(x, b)) - q(v(x, a))) / q(v(x, a)), order = rs.toSorted((x, y) => g(y) - g(x)), top = get(order, 0), big = rs.toSorted((x, y) => v(y, b) - v(y, a) - v(x, b) + v(x, a)), lure = big[0] === top ? get(order, 1) : get(big, 0);
    if (g(top) < 0.05 || g(lure) < 0.02) return null;
    const say = (x: number): string => `จาก${s.y(a)} ถึง${s.y(b)} ${s.of(x)} เพิ่มขึ้นในอัตราสูงที่สุด`, rate = (x: number): string => `${near(100 * g(x))}%`;
    return { kind: 'fastest', cost: 4, right: say(top), wrong: say(lure), proof: `${s.line(top)} จาก ${f(v(top, a))} เป็น ${f(v(top, b))} เพิ่ม ${rate(top)} สูงกว่าทุกแถว รองลงมาคือ${s.line(get(order, 1))} ${rate(get(order, 1))}`, lure: '', check: rs.every((x) => x === top || v(top, b) * v(x, a) > v(x, b) * v(top, a)), denial: `${s.line(lure)} เพิ่ม ${f(v(lure, b) - v(lure, a))} จาก ${f(v(lure, a))} คิดเป็น ${rate(lure)} แต่${s.line(top)} เพิ่ม ${f(v(top, b) - v(top, a))} จาก ${f(v(top, a))} คิดเป็น ${rate(top)} สูงกว่า`,
      test: (q, stated) => { const w = stated === 'right' ? top : lure, lead = Math.min(...rs.filter((x) => x !== w).map((x) => g(w, q) - g(x, q))); return lead > 0.03 ? true : lead < -0.03 ? false : null; } };
  };
  const half = (): Claim | null => {
    const c = rng.pick(cs), [r1, r2] = three(), x = v(r1, c) + v(r2, c), t = s.total(c), over = x > t / 2, say = (more: boolean): string => `${s.y(c)} ${s.both(r1, r2)} ${more ? 'มากกว่า' : 'ไม่ถึง'}ครึ่งหนึ่งของ${all}`;
    return { kind: 'half', cost: 2, right: say(over), wrong: say(!over), proof: `ช่อง${s.y(c)} สองแถวนี้รวมได้ ${f(v(r1, c))} + ${f(v(r2, c))} = ${f(x)} ซึ่ง${over ? 'มากกว่า' : 'ไม่ถึง'} ${amount(t / 2)} ที่เป็นครึ่งหนึ่งของ ${f(t)}`, lure: 'ต้องรวมยอดทุกแถวก่อน แล้วแบ่งครึ่ง', check: over === x > t - x,
      test: (q, stated) => { const m = clearly(2 * (q(v(r1, c)) + q(v(r2, c))), tot(q, c)); return m === null ? null : m === (stated === 'right' ? over : !over); } };
  };
  const place = (): Claim => {
    const c = rng.pick(cs), order = rs.toSorted((x, y) => v(y, c) - v(x, c)), n = rng.int(1, 2), x = get(order, n), z = get(order, n + 1 < order.length && rng.chance(0.5) ? n + 1 : n - 1), say = (w: number): string => `${s.y(c)} ${s.of(w)} มากเป็นอันดับ ${f(n + 1)}`;
    return { kind: 'place', cost: 1, right: say(x), wrong: say(z), proof: `ช่อง${s.y(c)} เรียงจากมากไปน้อย ${order.map((w) => `${s.name(w)} ${f(v(w, c))}`).join(' > ')}`, lure: `อันดับ ${f(n + 1)} คือ${s.name(x)} ไม่ใช่${s.name(z)}`, check: s.col(c).filter((o) => o > v(x, c)).length === n,
      test: (q, stated) => { const w = stated === 'right' ? x : z, sides = rs.filter((o) => o !== w).map((o) => clearly(q(v(o, c)), q(v(w, c)), 0.02)); return sides.includes(null) ? null : sides.filter((o) => o === true).length === n; } };
  };
  return [totals, change, share, mean, monthly, times, gap, steady, fastest, half, place].map((make) => make());
}

const LOOKS: Look[] = [(v) => v, keep3, drop3];
/** Four sentences about one table. Either one of them fails, or one of them holds. */
function draw(rng: Rng): Draft[] | null {
  const s = makeSheet(rng, { place: rng.pick([1, 2]), rows: rng.int(4, 5), cols: rng.int(3, 4) }), out: Draft[] = [], stimulus = { id: '', title: TITLE, table: s.table() };
  for (const odd of rng.shuffle(['wrong', 'right'] as const)) {
    const rest = odd === 'wrong' ? 'right' : 'wrong', met = new Set(out.flatMap((d) => [d.correct, ...d.wrong]));
    // Each sentence is proved in the form it is printed, in full and with shortened numbers.
    const proved = rng.shuffle(claims(rng, s)).filter((x): x is Claim => x !== null && x.check && !met.has(x.right) && !met.has(x.wrong) && LOOKS.every((q) => x.test(q, 'right') === true && x.test(q, 'wrong') === false));
    const key = proved[0], others = proved.slice(1, 4);
    if (key === undefined || others.length < 3) return null;
    const holds = (x: Claim): boolean => (x === key ? odd : rest) === 'right', text = (x: Claim): string => tidy(holds(x) ? x.right : x.wrong);
    const proof = (x: Claim): string => (holds(x) ? x.proof : x.denial ?? x.proof), verdict = (x: Claim): string => (holds(x) ? 'ถูก' : 'ผิด');
    const order = [key, ...others].toSorted((x, y) => x.cost - y.cost), asked = odd === 'wrong' ? 'ไม่ถูกต้อง' : 'ถูกต้อง';
    out.push({
      pattern: `table.statement-${odd}`, stem: `จากตาราง ข้อใดกล่าว${asked}`, correct: text(key), wrong: others.map(text), stimulus,
      steps: [...order.map((x) => tidy(`"${text(x)}" ${verdict(x)} เพราะ${proof(x)}`)), tidy(`ข้อที่กล่าว${asked}คือ "${text(key)}"${holds(key) || key.lure === '' ? '' : ` ${key.lure}`}`)],
      trap: `โจทย์ถามข้อที่กล่าว${asked} ตรวจข้อที่คิดเร็วก่อน แล้วค่อยตรวจข้อที่ต้องหาร`,
      why: others.map((x) => tidy(`ข้อความนี้${verdict(x)} ${proof(x)}${holds(x) || x.lure === '' ? '' : ` ${x.lure}`}`)),
    });
  }
  return out;
}

export const tableStatementTemplates: Template[] = [{ id: 'table-statement', skill: 'table', levels: [4], patterns: ['table.statement-wrong', 'table.statement-right'], draw }];
