import type { Draft, Level, Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { get, type Slip } from './problem.ts';
import { balance } from './table-balance.ts';
import { fill, MARK, type Link, type Place, type Sheetful } from './table-fill.ts';
import { amount, drop3, f, firstOf, keep3, near, percent, plus, span, sum, threeDigits, TITLE, trend, type Ask, type Kind } from './table-kit.ts';
import { INSIDE } from './table-nest.ts';
import { NESTED } from './table-scenes.ts';

type Text = Omit<Ask, 'step' | 'show'>;
const but = (did: string, wanted: string): string => `${did} แต่${wanted}`;

const flat = (a: number, b: number): boolean => Math.abs(a / b - 1) < 0.08;

function nested(rng: Rng, level: Level): Sheetful | null {
  const scene = rng.pick(NESTED), [where, base] = get(scene.places, level === 3 ? 0 : rng.int(0, 1)), years = level === 3 ? 2 : 3, first = rng.int(2569 - years - 4, 2569 - years);
  const size = base * (0.8 + rng.next() * 0.5), jump = rng.pick(scene.groups.flatMap(([, own]) => own.map(([name]) => name))), hop = rng.chance(0.6) ? 1.22 + rng.next() * 0.07 : 0.79 - rng.next() * 0.06, names: string[] = [], groups: { main: number; subs: number[] }[] = [], data: number[][] = [];
  for (const [main, subs] of rng.shuffle(scene.groups)) {
    const at = names.length, rows = rng.shuffle(subs).map(([name, weight]) => {
      const row = trend(rng, size * weight * (0.91 + rng.next() * 0.18), years, scene.move, name === jump ? 0 : -0.7 + rng.next() * 1.6);
      // One row alone has an unusual last year, large enough to show why the percentage must be undone by division.
      return { name, row: name === jump ? [...row.slice(0, -1), Math.round(get(row, years - 2) * hop)] : row };
    });
    names.push(main, ...rows.map((r) => r.name));
    data.push(span(years).map((c) => sum(rows.map((r) => get(r.row, c)))), ...rows.map((r) => r.row));
    groups.push({ main: at, subs: rows.map((_, i) => at + 1 + i) });
  }
  const total = names.length, unit = scene.unit;
  names.push('รวมทั้งหมด'); data.push(span(years).map((c) => sum(groups.map((g) => get(get(data, g.main), c)))));
  const last = years - 1, prev = last - 1, rateAt = years, y = (c: number): string => `ปี ${String(first + c)}`, v = (r: number, c: number): number => get(get(data, r), c);
  const rate = (r: number): number => Math.round((v(r, last) / v(r, prev) - 1) * 1000) / 10;
  const full = data.map((row, r) => [...row, rate(r)]), rs = span(total), subs = groups.flatMap((g) => g.subs), groupOf = (r: number): { main: number; subs: number[] } => get(groups.filter((g) => g.main === r || g.subs.includes(r)), 0);
  const links: Link[] = [
    ...span(years).flatMap((c): Link[] => [{ whole: [total, c], parts: groups.map((g): Place => [g.main, c]) }, ...groups.map((g): Link => ({ whole: [g.main, c], parts: g.subs.map((r): Place => [r, c]) }))]),
    ...span(total + 1).map((r): Link => ({ old: [r, prev], now: [r, last], rate: [r, rateAt] })),
  ];
  // One row to work forward, one to work back, one part to find from its main row; the rest of the gaps are for looks, and all are forced.
  const ahead = rng.shuffle(rs.filter((r) => Math.abs(rate(r)) >= 8))[0], behind = rng.shuffle(rs.filter((r) => r !== ahead && Math.abs(rate(r)) >= 20 && Math.abs(rate(r)) <= 48))[0];
  const part = rng.shuffle(subs.filter((r) => r !== ahead && r !== behind))[0], partCol = rng.pick([prev, last]);
  if (ahead === undefined || behind === undefined || part === undefined) return null;
  const gone: Place[] = [[ahead, last], [behind, prev], [part, partCol], [part, rateAt], ...rng.shuffle<Place>([[total, last], [total, rateAt], [total, prev]]).slice(0, rng.int(0, 2))];
  const g = groupOf(part), mates = g.subs.filter((r) => r !== part), hidden = (r: number, c: number): boolean => gone.some(([a, b]) => a === r && b === c);
  if ([g.main, ...mates].some((r) => hidden(r, partCol))) return null;
  const printed = full.map((row, r) => row.map((x, c) => (hidden(r, c) ? null : x))), filled = fill(printed, links);
  if (filled === null || filled.some((row, r) => row.some((x, c) => (c === rateAt ? Math.abs(x - rate(r)) > 0.3 : Math.abs(x / v(r, c) - 1) > 0.004)))) return null;
  const won = (r: number, c: number): number => get(get(filled, r), c);

  const line = (r: number): string => `แถว${get(names, r)}`, short = (r: number): string => `${scene.tag}${get(names, r)}`, of = (r: number): string => `${scene.what}${short(r)}`, both = (a: number, b: number): string => `${of(a)}กับ${get(names, b)}รวมกัน`;
  const read = (r: number, c: number): string => `${f(v(r, c))} (${line(r)} ช่อง${y(c)})`, rateRef = `ช่องเปลี่ยนจาก${y(prev)}`;
  const ask = (a: Text): Ask => ({ show: (x) => `${f(x)} ${unit}`, step: threeDigits(a.again), ...a });
  const word = (p: number): string => (p > 0 ? 'เพิ่มขึ้น' : 'ลดลง'), shown = (r: number, c: number): boolean => !hidden(r, c);
  const times = (p: number): string => `${f(Math.round((100 + p) * 10) / 10)}/100`;
  /** A missing number can also be had by adding or taking away inside its group; shortened numbers must lead to the key that way too. */
  const aside = (r: number, c: number): number[] => {
    const g = groupOf(r), mates = g.subs.filter((x) => x !== r), others = groups.filter((x) => x.main !== r).map((x) => x.main);
    const ways: [number[], number[]][] = r === g.main ? [[g.subs, []], [[total], others]] : [[[g.main], mates]];
    return ways.filter(([add, take]) => [...add, ...take].every((x) => shown(x, c))).flatMap(([add, take]) => [keep3, drop3].map((q) => sum(add.map((x) => q(v(x, c)))) - sum(take.map((x) => q(v(x, c))))));
  };
  const lookalikes = (r: number, c: number): number[] => rs.filter((x) => x !== r && shown(x, c));

  /** New = old × (100 + rate)/100. */
  const forward = (want: 'value' | 'step' | 'with', mate = 0): Ask => {
    const r = ahead, old = v(r, prev), p = rate(r), now = (old * (100 + p)) / 100, up = p > 0, k = Math.abs(p), extra = want === 'with' ? v(mate, last) : 0, w = (x: number): number => (want === 'step' ? Math.abs(x - old) : x + extra);
    return ask({
      pattern: 'table.forward', also: [v(r, last), won(r, last), ...aside(r, last)].map(w),
      stem: (ab) => (want === 'value' ? `${of(r)} ${y(last)} ที่ตารางไม่ได้บอก คือ${ab}กี่${unit}` : want === 'step' ? `${of(r)} ${y(last)} ${word(p)}จาก${y(prev)} ${ab}กี่${unit}` : `${y(last)} ${both(r, mate)} เป็น${ab}กี่${unit}`),
      calc: (q) => (want === 'step' ? (q(old) * k) / 100 : (q(old) * (100 + p)) / 100 + (want === 'with' ? q(extra) : 0)), again: want === 'step' ? Math.abs(now - old) : old + (old * p) / 100 + extra,
      slips: [
        ...(want === 'step' ? [{ value: now, why: `เป็นค่าของ${y(last)} ที่เติมแล้ว แต่โจทย์ถามเฉพาะส่วนที่${word(p)}` }] : [
          { value: w(old * (1 - p / 100)), why: `คิด ${f(k)}% ของ ${f(old)} แล้วเอาไป${up ? 'ลบ' : 'บวก'} แต่${rateRef}${up ? 'ไม่มีเครื่องหมายลบ แปลว่าเพิ่มขึ้น' : 'มีเครื่องหมายลบ แปลว่าลดลง'}` },
          { value: w(old + p), why: `เอา ${f(k)} ไป${up ? 'บวกกับ' : 'ลบออกจาก'} ${f(old)} ตรง ๆ แต่ ${f(k)} เป็นร้อยละ ไม่ใช่ ${f(k)} ${unit}` },
          { value: w(old / (1 + p / 100)), why: `เอา ${f(old)} ไปหาร แต่ ${f(old)} เป็นค่าของ${y(prev)} อยู่แล้ว หา${y(last)} ต้องคูณ ${times(p)}` },
          { value: w((old * k) / 100), why: `${f(k)}% ของ ${f(old)} เป็นเฉพาะส่วนที่${word(p)} ยังไม่ได้${up ? 'บวกกับ' : 'หักจาก'}ของเดิม` },
          { value: w(old * (1 + (2 * p) / 100)), why: `คิด ${f(k)}% ซ้ำสองครั้ง แต่จาก${y(prev)} ถึง${y(last)} ผ่านไปปีเดียว` },
        ]),
        ...(want === 'with' ? [{ value: now, why: `เป็นค่าของ${line(r)}แถวเดียว ยังไม่ได้บวก ${read(mate, last)}` }, { value: old + extra, why: `ใช้ ${read(r, prev)} แทนค่าของ${y(last)} ต้องคิด ${f(k)}% ก่อน` }] : []),
        ...rs.filter((x) => x !== r && shown(x, rateAt) && rate(x) > 0 === up).map((x) => ({ value: w(old * (1 + rate(x) / 100)), why: but(`ใช้ร้อยละ ${f(Math.abs(rate(x)))} ของ${line(x)}`, `${line(r)}${word(p)}ร้อยละ ${f(k)}`) })),
        ...lookalikes(r, prev).map((x) => ({ value: want === 'step' ? (v(x, prev) * k) / 100 : w((v(x, prev) * (100 + p)) / 100), why: but(`คิดจาก ${read(x, prev)}`, `โจทย์ถาม${line(r)} คือ ${f(old)}`) })),
        ...(want === 'step' ? [{ value: (old * 2 * k) / 100, why: `คิด ${f(k)}% ซ้ำสองครั้ง แต่จาก${y(prev)} ถึง${y(last)} ผ่านไปปีเดียว` }, { value: (old * k) / 200, why: `คิดแค่ครึ่งเดียวของ ${f(k)}% จาก ${f(old)}` }] : []),
      ],
      steps: [`อ่าน${line(r)} ช่อง${y(prev)} ได้ ${f(old)} และ${rateRef} ได้ ${f(p)}% แปลว่า${word(p)}`,
        ...(want === 'step' ? [`ส่วนที่${word(p)}คือ ${f(k)}% ของ ${f(old)}`, `${f(old)} × ${f(k)}/100 ได้ ${amount((old * k) / 100)} ${unit}`] : [`${f(k)}% ของ ${f(old)} คือ ${f(old)} × ${f(k)}/100 ได้ ${amount(Math.abs(now - old))}`, `${up ? 'เพิ่มขึ้น ต้องบวก' : 'ลดลง ต้องลบ'}: ${f(old)} ${up ? '+' : '−'} ${f(Math.round(Math.abs(now - old)))} ได้ประมาณ ${f(old + Math.sign(p) * Math.round(Math.abs(now - old)))} ${unit}`]),
        ...(want === 'with' ? [`บวก ${read(mate, last)} ได้ ${amount(now + extra)} ${unit}`] : [])],
      trap: `ตัวเลข ${f(p)} ใน${rateRef}เป็นร้อยละของ${y(prev)} ไม่ใช่ ${f(k)} ${unit}`,
    });
  };
  /** Old = new ÷ (100 + rate)/100. */
  const back = (want: 'value' | 'step' | 'with', mate = 0): Ask => {
    const r = behind, now = v(r, last), p = rate(r), old = now / ((100 + p) / 100), up = p > 0, k = Math.abs(p), extra = want === 'with' ? v(mate, prev) : 0, w = (x: number): number => (want === 'step' ? Math.abs(now - x) : x + extra);
    const wrongWay = now * (1 - p / 100);
    return ask({
      pattern: 'table.back', rel: want === 'step' ? 0.08 : 0.045, also: [v(r, prev), won(r, prev), ...aside(r, prev)].map(w),
      stem: (ab) => (want === 'value' ? `${of(r)} ${y(prev)} ที่ตารางไม่ได้บอก คือ${ab}กี่${unit}` : want === 'step' ? `${of(r)} ${y(last)} ${word(p)}จาก${y(prev)} ${ab}กี่${unit}` : `${y(prev)} ${both(r, mate)} เป็น${ab}กี่${unit}`),
      calc: (q) => (want === 'step' ? Math.abs(q(now) - (q(now) * 100) / (100 + p)) : (q(now) * 100) / (100 + p) + (want === 'with' ? q(extra) : 0)), again: want === 'step' ? (old * k) / 100 : old + extra,
      slips: [
        { value: w(wrongWay), why: `คิด ${f(k)}% ของ ${f(now)} แล้ว${up ? 'ลบออก' : 'บวกเพิ่ม'} แต่ ${f(k)}% นี้คิดจาก${y(prev)} ที่ยังไม่รู้ ไม่ใช่คิดจาก ${f(now)}` },
        { value: w(now * (1 + p / 100)), why: `เอา ${f(now)} × ${times(p)} ได้ค่าของปีหลัง${y(last)} แต่โจทย์ถอยกลับไป${y(prev)} ต้องหาร` },
        ...(want === 'step' ? [{ value: old, why: `เป็นค่าของ${y(prev)} ที่เติมแล้ว แต่โจทย์ถามส่วนที่${word(p)}` }] : [
          { value: w(now - p), why: `เอา ${f(k)} ไป${up ? 'ลบออกจาก' : 'บวกกับ'} ${f(now)} ตรง ๆ แต่ ${f(k)} เป็นร้อยละ ไม่ใช่ ${f(k)} ${unit}` },
          { value: w(now / (1 - p / 100)), why: `หารด้วย ${f(Math.round((100 - p) * 10) / 10)}/100 แต่${line(r)}${word(p)} ${y(last)} จึงเป็น ${f(Math.round((100 + p) * 10) / 10)}% ของ${y(prev)}` },
          { value: w((now * k) / 100), why: `เป็นแค่ ${f(k)}% ของ ${f(now)} ไม่ใช่ค่าทั้งหมดของ${y(prev)}` },
        ]),
        ...(want === 'with' ? [{ value: old, why: `เป็นค่าของ${line(r)}แถวเดียว ยังไม่ได้บวก ${read(mate, prev)}` }] : []),
        ...rs.filter((x) => x !== r && shown(x, rateAt) && rate(x) > 0 === up).map((x) => ({ value: w(now / (1 + rate(x) / 100)), why: but(`ใช้ร้อยละ ${f(Math.abs(rate(x)))} ของ${line(x)}`, `${line(r)}${word(p)}ร้อยละ ${f(k)}`) })),
        ...lookalikes(r, last).map((x) => ({ value: want === 'step' ? (v(x, last) * k) / (100 + p) : w((v(x, last) * 100) / (100 + p)), why: but(`คิดจาก ${read(x, last)}`, `โจทย์ถาม${line(r)} คือ ${f(now)}`) })),
      ],
      steps: [`อ่าน${line(r)} ช่อง${y(last)} ได้ ${f(now)} และ${rateRef} ได้ ${f(p)}% แปลว่า${word(p)}`, `ให้${y(prev)} เป็น 100 ส่วน ${y(last)} ก็เป็น ${f(Math.round((100 + p) * 10) / 10)} ส่วน`, ...(want === 'step' ? [`หารหา 1 ส่วน แล้วคูณ ${f(k)} ส่วนที่${word(p)}: ${f(now)} ÷ ${f(Math.round((100 + p) * 10) / 10)} × ${f(k)} ได้ ${amount((old * k) / 100)} ${unit}`] : [`ย้อนกลับต้องหารหา 1 ส่วน แล้วคูณ 100: ${f(now)} ÷ ${f(Math.round((100 + p) * 10) / 10)} × 100 ได้ ${amount(old)} ${unit}`]),
        ...(want === 'with' ? [`บวก ${read(mate, prev)} ได้ ${amount(old + extra)} ${unit}`] : [])],
      trap: `${f(k)}% คิดจาก${y(prev)} จึง${up ? 'หักออกจาก' : 'บวกกับ'} ${f(now)} ตรง ๆ ไม่ได้`,
    });
  };
  /** A part = its main row − the other parts. */
  const subTotal = (want: 'value' | 'share' | 'rate'): Ask | null => {
    const c = partCol, whole = v(g.main, c), rest = mates.map((r) => v(r, c)), x = whole - sum(rest), known = partCol === last ? prev : last, other = v(part, known), old = known === prev ? other : x, now = known === prev ? x : other;
    const k = want === 'value' ? x : want === 'share' ? (100 * x) / whole : (100 * Math.abs(now - old)) / old, find = `${line(part)} ช่อง${y(c)} = ${f(whole)} − ${rest.map(f).join(' − ')} = ${f(x)}`;
    const as = (z: number): number => (want === 'value' ? z : want === 'share' ? (100 * z) / whole : known === prev ? 100 * Math.abs(z / other - 1) : 100 * Math.abs(other / z - 1));
    const common: Slip[] = [
      ...(mates.length > 1 ? mates.map((r) => ({ value: as(whole - v(r, c)), why: `หัก ${read(r, c)} ออกแค่แถวเดียว ใต้${line(g.main)}ยังมี${mates.filter((m) => m !== r).map(line).join(' กับ ')}ด้วย` })) : []),
      ...(shown(total, c) ? [{ value: as(v(total, c) - sum(rest)), why: but(`หักออกจาก ${read(total, c)}`, `${line(part)}เป็นส่วนหนึ่งของ${line(g.main)} คือ ${f(whole)}`) }] : []),
      ...mates.map((r) => ({ value: as(v(r, c)), why: but(`ตอบจาก ${read(r, c)}`, `โจทย์ถาม${line(part)}`) })),
      { value: as(sum(rest)), why: `${plus(rest)} เป็นของแถวอื่นใต้${line(g.main)} ยังไม่ได้เอาไปหักออกจาก ${f(whole)}` },
      ...mates.map((r) => ({ value: as(x - v(r, c)), why: `หัก ${read(r, c)} ซ้ำสองครั้ง หักครั้งเดียวก็พอ` })),
      { value: as(whole / g.subs.length), why: `แบ่ง ${f(whole)} เท่ากัน ${f(g.subs.length)} แถว แต่ตารางบอกแถวย่อยอื่นไว้แล้วว่า ${rest.map(f).join(' กับ ')}` },
      ...groups.filter((o) => o !== g && shown(o.main, c)).map((o) => ({ value: as(v(o.main, c) - sum(rest)), why: but(`หักออกจาก ${read(o.main, c)}`, `${line(part)}อยู่ใต้${line(g.main)} คือ ${f(whole)}`) })),
    ];
    if (want === 'rate' && flat(now, old)) return null;
    const a = { pattern: 'table.sub-total', trap: `${line(g.main)} รวมแถวย่อยที่อยู่ข้างใต้ไว้แล้ว ${line(part)} จึงเป็นส่วนที่เหลือหลังหักแถวย่อยอื่น` };
    if (want === 'value') return ask({ ...a, again: x, calc: (q) => q(whole) - sum(rest.map(q)), stem: (ab) => `${of(part)} ${y(c)} ที่ตารางไม่ได้บอก คือ${ab}กี่${unit}`,
      slips: [...common, { value: v(part, known), why: `${read(part, known)} เป็นค่าของอีกปี โจทย์ถาม${y(c)}` }, ...mates.map((r) => ({ value: whole - sum(rest) + v(r, c) - v(r, known), why: `หัก${line(r)}ผิดช่อง ใช้ ${f(v(r, known))} ของ${y(known)} แทน ${f(v(r, c))} ของ${y(c)}` })), ...(shown(g.main, known) ? [{ value: v(g.main, known) - sum(rest), why: but(`เริ่มจาก ${read(g.main, known)}`, `โจทย์ถาม${y(c)} คือ ${f(whole)}`) }] : [])],
      steps: [`${line(part)} อยู่ใต้${line(g.main)} ซึ่งช่อง${y(c)} บอกยอดรวม ${f(whole)}`, `แถวย่อยที่บอกไว้: ${rest.map((z, i) => `${f(z)} (${line(get(mates, i))})`).join(' และ ')}`, `ส่วนที่เหลือคือ ${f(whole)} − ${rest.map(f).join(' − ')} = ${f(x)} ${unit}`] });
    if (want === 'share') return { ...a, show: percent, step: 1, low: 2, max: 97, again: 100 - (100 * sum(rest)) / whole, calc: (q) => (100 * (q(whole) - sum(rest.map(q)))) / q(whole), stem: (ab) => `${y(c)} ${of(part)} คิดเป็น${ab}ร้อยละเท่าใดของ${of(g.main)}`,
      slips: [...common, ...(shown(total, c) ? [{ value: (100 * x) / v(total, c), why: but(`หารด้วย ${read(total, c)}`, `โจทย์ถามเทียบกับ${line(g.main)} คือ ${f(whole)}`) }] : []), { value: (100 * x) / sum(rest), why: `หารด้วย ${f(sum(rest))} ซึ่งเป็นของแถวย่อยอื่น แต่ยอดรวมของ${line(g.main)} คือ ${f(whole)}` }, ...(shown(part, known) && shown(g.main, known) ? [{ value: (100 * v(part, known)) / v(g.main, known), why: `คิดจากช่อง${y(known)} คือ ${f(v(part, known))} จาก ${f(v(g.main, known))} แต่โจทย์ถาม${y(c)}` }] : [])],
      steps: [`เติมช่อง ? ก่อน ${find}`, `ตัวหารคือ ${read(g.main, c)}`, `${f(x)} ÷ ${f(whole)} × 100 ได้ ${near(k)} จาก 100 ส่วน`] };
    const up = now > old, turn = word(now - old);
    return { ...a, show: percent, step: 1, low: 2, max: 150, again: k, calc: (q) => { const z = q(whole) - sum(rest.map(q)), o = q(other); return 100 * Math.abs((known === prev ? z / o : o / z) - 1); }, stem: (ab) => `${of(part)} ${y(last)} ${turn}จาก${y(prev)} ${ab}ร้อยละเท่าใด`,
      slips: [{ value: (100 * Math.abs(now - old)) / now, why: `หารส่วนต่าง ${f(Math.abs(now - old))} ด้วย ${f(now)} ของ${y(last)} แต่ต้องหารด้วยปีที่เริ่มเทียบ คือ ${f(old)} ของ${y(prev)}` }, ...rs.filter((r) => r !== part && shown(r, rateAt) && rate(r) > 0 === up).map((r) => ({ value: Math.abs(rate(r)), why: but(`ตอบจาก${rateRef}ของ${line(r)} คือ ${f(rate(r))}%`, `โจทย์ถาม${line(part)}`) })), { value: (100 * Math.abs(now - old)) / (now + old), why: `หารส่วนต่าง ${f(Math.abs(now - old))} ด้วยผลรวมสองปี ${f(now + old)} แต่ต้องหารด้วย ${f(old)} ปีเดียว` }, { value: (200 * Math.abs(now - old)) / old, why: `คิดส่วนต่าง ${f(Math.abs(now - old))} ซ้ำสองครั้ง` }, { value: (100 * Math.min(old, now)) / Math.max(old, now), why: `${f(Math.min(old, now))} ÷ ${f(Math.max(old, now))} บอกว่าปีหนึ่งเป็นกี่ส่วนของอีกปี ไม่ใช่ส่วนที่${turn}` }],
      steps: [`เติมช่อง ? ก่อน ${find}`, `อ่าน${line(part)} ช่อง${y(known)} ได้ ${f(other)}`, `ส่วนที่${turn}: ${f(Math.max(old, now))} − ${f(Math.min(old, now))} = ${f(Math.abs(now - old))}`, `หารด้วย${y(prev)}: ${f(Math.abs(now - old))} ÷ ${f(old)} × 100 ได้ ${near(k)} จาก 100 ส่วน`], trap: `เติมช่อง ? ให้ได้ก่อน แล้วหารด้วย${y(prev)} ซึ่งเป็นปีที่เริ่มเทียบ` };
  };
  const together = (r: number, c: number): number[] => rs.filter((m) => m !== r && shown(m, c) && (groupOf(m).main === groupOf(r).main ? m !== groupOf(r).main && r !== groupOf(r).main : m === groupOf(m).main === (r === groupOf(r).main))
    // Two rows that make up a whole main row need no working out: their sum is already printed.
    && !span(total + 1).some((x) => shown(x, c) && Math.abs(v(x, c) / (v(r, c) + v(m, c)) - 1) < 0.02));
  const asks: Kind[][] = level === 3
    ? [[[() => forward('value')]], [[() => back('value')]], [[() => subTotal('value')]]]
    : [[[() => forward('step')], together(ahead, last).map((m) => () => forward('with', m))], [[() => back('step')], together(behind, prev).map((m) => () => back('with', m))], [[() => subTotal('share')], [() => subTotal('rate')]]];
  const body = printed.map((row, r) => [get(names, r), ...row.map((x, c) => (x === null ? '?' : c === rateAt ? x.toFixed(1).replace('-', '−') : f(x)))]);
  return {
    text: `${MARK}\n${INSIDE}`,
    table: { caption: `${scene.title}${where} (ตัวเลขสมมติ)`, unit, head: [scene.head, ...span(years).map((c) => String(first + c)), `เปลี่ยนจากปี ${String(first + prev)} (%)`], rows: body, sub: subs, total },
    asks,
  };
}

/** Questions about a table with gaps. Every gap is forced by the cells that are printed. */
function draw(rng: Rng, level: Level): Draft[] | null {
  const made = rng.chance(0.5) ? nested(rng, level) : balance(rng, level);
  if (made === null) return null;
  const out: Draft[] = [], stimulus = { id: '', title: TITLE, text: made.text, table: made.table };
  for (const kinds of made.asks) { const d = firstOf(rng, kinds); if (d === null) return null; out.push({ ...d, stimulus }); }
  return rng.shuffle(out);
}

export const tableMissingTemplates: Template[] = [{ id: 'table-missing', skill: 'table', levels: [3, 4], patterns: ['table.forward', 'table.back', 'table.sub-total', 'table.balance'], draw }];
