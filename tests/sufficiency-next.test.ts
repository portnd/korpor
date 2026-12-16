import { describe, expect, it } from 'vitest';
import { generateSet, questionKey, rebuild, TEMPLATES } from '../src/engine/generate.ts';
import { derive } from '../src/engine/generators/linear-reason.ts';
import type { Item, Level } from '../src/engine/item.ts';

const SEEDS = Array.from({ length: 150 }, (_, i) => i * 4973 + 7), LEVELS: readonly Level[] = [2, 3];
const PATTERNS: Partial<Record<Level, string[]>> = { 2: ['person', 'total', 'parts', 'yes-limit', 'yes-divides'], 3: ['parts', 'price', 'gap', 'distance', 'yes-limit', 'yes-ahead', 'yes-divides'] };
/** The five answers as a learner reads them. */
const SAYS = {
  one: 'ใช้ข้อมูล (1) อย่างเดียวก็พอ แต่ข้อมูล (2) อย่างเดียวไม่พอ', two: 'ใช้ข้อมูล (2) อย่างเดียวก็พอ แต่ข้อมูล (1) อย่างเดียวไม่พอ', both: 'ต้องใช้ข้อมูล (1) และ (2) ร่วมกันจึงจะพอ',
  either: 'ใช้ข้อมูลข้อใดข้อหนึ่งก็พอ จะเป็น (1) หรือ (2) ก็ได้', never: 'แม้ใช้ข้อมูล (1) และ (2) ร่วมกันก็ยังไม่พอ',
} as const;

// ---------- a second solver: reads the Thai, lists its own worlds, and knows nothing of how the question was made ----------

type Amounts = Readonly<Record<string, number>>;
type Test = (v: Amounts) => boolean;
interface Read { given: Test; facts: [Test, Test]; worlds: () => Iterable<Amounts>; asked: (v: Amounts) => number | boolean }
const of = (v: Amounts, name: string | undefined): number => { const x = v[name ?? '']; if (x === undefined) throw new Error(`nobody called ${String(name)}`); return x; };
const always: Test = () => true;
const span = (lo: number, hi: number, step = 1): number[] => Array.from({ length: Math.floor((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
type Reader = [RegExp, (m: (i: number) => string, n: (i: number) => number) => Test];
function read(line: string, readers: readonly Reader[]): Test {
  for (const [re, make] of readers) { const m = re.exec(line); if (m !== null) return make((i) => m[i] ?? '', (i) => Number((m[i] ?? '').replaceAll(',', ''))); }
  throw new Error(`cannot read "${line}"`);
}
const ONE = '(นิด|แดง|เมย์|ก้อย|เอก|มาลี|เจน|ฝน|แก้ว|บอย)', re = (s: string): RegExp => new RegExp(`^${s.replaceAll('P', ONE).replaceAll('#', '([\\d,]+)')}$`);
const PEOPLE: readonly Reader[] = [
  [re('(?:อายุของ|คะแนนของ|ส่วนสูงของ)?PกับP(?:มีหนังสือ|มีเงิน)?รวมกัน # \\S+'), (m, n) => (v) => of(v, m(1)) + of(v, m(2)) === n(3)],
  [re('(?:อายุของ)?P(?:มีเงิน|มีหนังสือ)?เป็น # เท่าของ(?:อายุ)?P'), (m, n) => (v) => of(v, m(1)) === n(2) * of(v, m(3))],
  [re('ถ้าP\\D+ # \\S+ Pจะยัง\\S*?(?:น้อยกว่า|เตี้ยกว่า)Pอยู่ # \\S+'), (m, n) => (v) => m(1) === m(3) && of(v, m(1)) + n(2) + n(5) === of(v, m(4))],
  [re('อีก # ปี Pจะอายุมากกว่าP # ปี'), (m, n) => (v) => of(v, m(2)) + n(1) === of(v, m(3)) + n(1) + n(4)],
  [re('อีก # ปี Pจะอายุ(เกิน)? ?# ปี'), (m, n) => (v) => (m(3) === '' ? of(v, m(2)) + n(1) === n(4) : of(v, m(2)) + n(1) > n(4))],
  [re('เมื่อ # ปีก่อน Pอายุ(ไม่เกิน)? ?# ปี'), (m, n) => (v) => (m(3) === '' ? of(v, m(2)) - n(1) === n(4) : of(v, m(2)) - n(1) <= n(4))],
  [re('ถ้าP\\D+ # \\S+ Pจะเหลือ(?:เงิน|หนังสือ)?(ไม่เกิน)? ?# \\S+'), (m, n) => (v) => m(1) === m(3) && (m(4) === '' ? of(v, m(1)) - n(2) === n(5) : of(v, m(1)) - n(2) <= n(5))],
  [re('ถ้าP\\D+ # \\S+ Pจะ(?:มีเงิน|มีหนังสือ|ได้|สูง)(เกิน)? ?# \\S+'), (m, n) => (v) => m(1) === m(3) && (m(4) === '' ? of(v, m(1)) + n(2) === n(5) : of(v, m(1)) + n(2) > n(5))],
  [re('P\\S*?(?:มากกว่า|สูงกว่า)P(?: # \\S+)?'), (m, n) => (v) => (m(3) === '' ? of(v, m(1)) > of(v, m(2)) : of(v, m(1)) - of(v, m(2)) === n(3))],
  [re('P\\S*?(?:น้อยกว่า|เตี้ยกว่า)P(?: # \\S+)?'), (m, n) => (v) => (m(3) === '' ? of(v, m(1)) < of(v, m(2)) : of(v, m(2)) - of(v, m(1)) === n(3))],
  [re('P\\S*?ไม่เกิน # \\S+'), (m, n) => (v) => of(v, m(1)) <= n(2)], [re('P\\S*?เกิน # \\S+'), (m, n) => (v) => of(v, m(1)) > n(2)], [re('P(?:มีหนังสือ|มีเงิน|สอบได้|สูง|อายุ) # \\S+'), (m, n) => (v) => of(v, m(1)) === n(2)],
];
const NUMBER: readonly Reader[] = [
  [/^n หารด้วย (\d+) ลงตัว$/, (_, n) => (v) => of(v, 'n') % n(1) === 0], [/^(\d+) เป็นตัวหารของ n$/, (_, n) => (v) => of(v, 'n') % n(1) === 0], [/^n หารด้วย (\d+) เหลือเศษ (\d+)$/, (_, n) => (v) => of(v, 'n') % n(1) === n(2)],
  [/^n \+ (\d+) หารด้วย (\d+) ลงตัว$/, (_, n) => (v) => (of(v, 'n') + n(1)) % n(2) === 0], [/^n \+ (\d+) เป็นจำนวน(คู่|คี่)$/, (m, n) => (v) => (of(v, 'n') + n(1)) % 2 === (m(2) === 'คี่' ? 1 : 0)],
  [/^(\d+) × n เป็นจำนวน(คู่|คี่)$/, (m, n) => (v) => (of(v, 'n') * n(1)) % 2 === (m(2) === 'คี่' ? 1 : 0)], [/^n มากกว่า (\d+) แต่น้อยกว่า (\d+)$/, (_, n) => (v) => of(v, 'n') > n(1) && of(v, 'n') < n(2)],
];
const made = (v: Amounts): number => of(v, 'each') * of(v, 'many');
const PRODUCT: readonly Reader[] = [
  [/^(?:\S+ละ|รถวิ่งเร็ว|รถคันหนึ่งวิ่งด้วยความเร็วคงที่) ([\d,]+) (?:บาท|แผ่น|แผ่นเท่ากันทุกวัน|กิโลเมตรต่อชั่วโมง)$/, (_, n) => (v) => of(v, 'each') === n(1)], [/^ถ้า\D+อีก 1 \S+ \D+ ([\d,]+) \S+$/, (_, n) => (v) => of(v, 'each') === n(1)],
  [/^ถ้า\D+อีก (\d+) \S+ จะ\D*(?:ทั้งหมด|ได้รวม) ([\d,]+) \S+$/, (_, n) => (v) => of(v, 'each') * (of(v, 'many') + n(1)) === n(2)], [/^ครึ่งหนึ่งของ\D+คือ ([\d,]+) \S+$/, (_, n) => (v) => made(v) === 2 * n(1)],
  [/^จ่ายค่า\D+ด้วยเงิน ([\d,]+) บาท ได้เงินทอน ([\d,]+) บาท$/, (_, n) => (v) => made(v) === n(1) - n(2)], [/^เดิมมีกระเบื้อง ([\d,]+) แผ่น ตอนนี้ยังไม่ได้ปู ([\d,]+) แผ่น$/, (_, n) => (v) => made(v) === n(1) - n(2)], [/^อีก ([\d,]+) กิโลเมตร จะวิ่งครบ ([\d,]+) กิโลเมตร$/, (_, n) => (v) => made(v) === n(2) - n(1)],
  [/^\D+(?:มากกว่า|นานกว่า) (\d+) \S+$/, (_, n) => (v) => of(v, 'many') > n(1)], [/^(?:\D+ซื้อ\D+|รถ\D*วิ่ง\D*มาแล้ว|ช่าง\D*ปูกระเบื้องมาแล้ว) (\d+) \S+$/, (_, n) => (v) => of(v, 'many') === n(1)],
];
const PRICE: readonly Reader[] = [
  [/^(\D+) (\d+) \D+?กับ(\D+) (\d+) \S+ ราคารวม ([\d,]+) บาท$/, (m, n) => (v) => n(2) * of(v, m(1)) + n(4) * of(v, m(3)) === n(5)],
  [/^จ่ายธนบัตร ([\d,]+) บาท ซื้อ(\D+) (\d+) \S+ ได้เงินทอน ([\d,]+) บาท$/, (m, n) => (v) => n(1) - n(3) * of(v, m(2)) === n(4)], [/^ซื้อ(\D+) (\d+) \S+ จ่าย ([\d,]+) บาท$/, (m, n) => (v) => n(2) * of(v, m(1)) === n(3)],
];
/** Names come from the opening line, the longest first so that none is read as part of another. */
const among = (names: readonly string[]): string => `(${[...names].sort((a, b) => b.length - a.length).join('|')})`;
const partsOf = (names: readonly string[]): Reader[] => {
  const X = among(names), at = (s: string): RegExp => new RegExp(`^${s.replaceAll('X', `(?:ลูกบอล|เสื้อ)?${X}`).replaceAll('#', '(\\d+)')}$`);
  return [
    [at('ถ้า(?:เอา)?Xออก(?:จากห้อง)?ไป # \\S+ จะเหลือX # \\S+'), (m, n) => (v) => of(v, m(1)) - n(2) === n(4)], [at('ถ้าแบ่งทั้งหมดเป็น # ส่วนเท่ากัน Xจะเท่ากับ 1 ส่วนพอดี'), (m, n) => (v) => of(v, m(2)) * n(1) === names.reduce((s, x) => s + of(v, x), 0)],
    [at('ที่ไม่ใช่Xมีทั้งหมด # \\S+'), (m, n) => (v) => names.reduce((s, x) => s + (x === m(1) ? 0 : of(v, x)), 0) === n(2)], [at('XกับXรวมกัน # \\S+'), (m, n) => (v) => of(v, m(1)) + of(v, m(2)) === n(3)], [at('จำนวนXเป็น # เท่าของX'), (m, n) => (v) => of(v, m(1)) === n(2) * of(v, m(3))],
    [at('มีXมากกว่าX(?: # \\S+)?'), (m, n) => (v) => (m(3) === '' ? of(v, m(1)) > of(v, m(2)) : of(v, m(1)) - of(v, m(2)) === n(3))], [at('มีXน้อยกว่าX(?: # \\S+)?'), (m, n) => (v) => (m(3) === '' ? of(v, m(1)) < of(v, m(2)) : of(v, m(2)) - of(v, m(1)) === n(3))],
    [at('มีXไม่ต่ำกว่า # \\S+'), (m, n) => (v) => of(v, m(1)) >= n(2)], [at('มีX # \\S+'), (m, n) => (v) => of(v, m(1)) === n(2)],
  ];
};
const roadOf = (names: readonly string[]): Reader[] => {
  const X = among(names), at = (s: string): RegExp => new RegExp(`^${s.replaceAll('X', X).replaceAll('#', '(\\d+)')}$`), far = (v: Amounts, a: string, b: string): number => Math.abs(of(v, a) - of(v, b)), mid = (v: Amounts, b: string, a: string, c: string): boolean => (of(v, b) - of(v, a)) * (of(v, b) - of(v, c)) < 0;
  return [
    [at('Xอยู่กึ่งกลางระหว่างXกับXพอดี'), (m) => (v) => 2 * of(v, m(1)) === of(v, m(2)) + of(v, m(3))], [at('Xอยู่ระหว่างXกับX'), (m) => (v) => mid(v, m(1), m(2), m(3))], [at('Xอยู่ห่างจากXไม่ถึง # กิโลเมตร'), (m, n) => (v) => far(v, m(1), m(2)) < n(3)], [at('Xอยู่ห่างจากX # กิโลเมตร'), (m, n) => (v) => far(v, m(1), m(2)) === n(3)],
    [at('ไปกลับระหว่างXกับX 1 รอบเป็นระยะ # กิโลเมตร'), (m, n) => (v) => 2 * far(v, m(1), m(2)) === n(3)], [at('ขับรถจากXแวะXแล้วไปต่อถึงX รวม # กิโลเมตร'), (m, n) => (v) => far(v, m(1), m(2)) + far(v, m(2), m(3)) === n(4)], [at('Xอยู่ใกล้Xมากกว่าใกล้X'), (m) => (v) => far(v, m(1), m(2)) < far(v, m(1), m(3))],
  ];
};
/** One after another, so that a search can stop early. */
function* product(names: readonly string[], lists: readonly (readonly number[])[]): Generator<Amounts> {
  const v: Record<string, number> = {}, [a = '', b = '', c] = names;
  for (const x of lists[0] ?? []) { v[a] = x; for (const y of lists[1] ?? []) { v[b] = y; if (c === undefined) yield v; else for (const z of lists[2] ?? []) { v[c] = z; yield v; } } }
}
const CERTAIN = ' (ถ้าตอบได้แน่ชัดว่าใช่หรือไม่ใช่ ถือว่าข้อมูลพอ)';
/** Says that every one costs or brings the same. What is left of the opening line may hold a number. */
const EQUAL = /(?:^\S+| )ทุก\S+ราคาเท่ากัน$|^รถคันหนึ่งวิ่งด้วยความเร็วคงที่$|^ช่างคนหนึ่งปูกระเบื้องได้จำนวนแผ่นเท่ากันทุกวัน$| ได้จำนวนแผ่นเท่ากันทุกวัน$/;
function parse(stem: string): Read {
  const lines = stem.split('\n'), tail = lines.slice(-3).map((l) => l.replace(/^(?:คำถาม|ข้อมูล \([12]\)) {3}/, '').replace(CERTAIN, '')), [question = '', f1 = '', f2 = ''] = tail, given = (lines.length === 4 ? lines[0] ?? '' : '').replace(/ ?\([^)]*\)$/, '');
  const build = (readers: readonly Reader[], opening: Test, worlds: Read['worlds'], asked: Read['asked']): Read => ({ given: opening, facts: [read(f1, readers), read(f2, readers)], worlds, asked });
  const n = /^n หารด้วย (\d+) ลงตัวใช่หรือไม่$/.exec(question);
  if (n !== null) { expect(given).toBe('n เป็นจำนวนเต็มบวก'); return build(NUMBER, always, () => span(1, 1440).map((k) => ({ n: k })), (v) => of(v, 'n') % Number(n[1]) === 0); }
  const road = /^(\S+) (\S+) และ(\S+)อยู่บนถนนตรงเส้นเดียวกัน(?: (.+))?$/.exec(given);
  if (road !== null) {
    const names = road.slice(1, 4), ask = new RegExp(`^${among(names)}อยู่ห่างจาก${among(names)}กี่กิโลเมตร$`).exec(question) ?? [], readers = roadOf(names), first = [0], steps = span(-60, 60, 0.5), opening = road[4] === undefined ? always : read(road[4], readers);
    return build(readers, (v) => new Set(Object.values(v)).size === 3 && opening(v), () => product(names, [first, span(0.5, 40, 0.5), steps]), (v) => Math.abs(of(v, ask[1]) - of(v, ask[2])));
  }
  if (/จ่ายค่า\D+ทั้งหมดกี่บาท|^รถคันนี้วิ่งไปแล้ว|^ช่างปูกระเบื้องไปแล้วทั้งหมด/.test(question)) {
    // Equal prices, speed or days must be stated: by a rate, or in so many words.
    const rest = given.replace(EQUAL, ''); expect(rest !== given || /ละ [\d,]+|ความเร็วคงที่/.test(given), stem).toBe(true);
    return build(PRODUCT, rest === '' ? always : read(rest, PRODUCT), () => product(['each', 'many'], [span(1, 250), span(1, 30)]), made);
  }
  const shop = /^ร้านหนึ่งขาย(\S+?)ทุก(\S+)ราคาเดียวกัน และ(\S+?)ทุก(\S+)ราคาเดียวกัน \(ราคาเป็นจำนวนเต็มบาท\) ?(.*)$/.exec(lines[0] ?? '');
  if (shop !== null) {
    // Names of the two wares are the words the facts put a count or a unit after.
    const pair = WARES.find(([x, y]) => question.startsWith(x[0]) || question.startsWith(y[0])) ?? [['', ''], ['', '']], [a, b] = pair, names = [a[0], b[0]], U = (w: readonly string[]): string => `(${w[0] ?? ''})${w[1] ?? ''}หนึ่ง`;
    const dear: Reader[] = [[new RegExp(`^(?:${U(a)}|${U(b)})(แพง|ถูก)กว่า(?:${U(a)}|${U(b)})(?: (\\d+) บาท)?$`), (m, k) => { const p = m(1) + m(2), q = m(4) + m(5), up = m(3) === 'แพง' ? 1 : -1; return (v) => { const d = up * (of(v, p) - of(v, q)); return m(6) === '' ? d > 0 : d === k(6); }; }]];
    return build([...PRICE, ...dear], shop[5] === '' ? always : read(shop[5] ?? '', PRICE), () => product(names, [span(1, 220), span(1, 220)]), (v) => of(v, names.find((x) => question.startsWith(x))));
  }
  const whole = /^\S+มี(?:ลูกบอล|เสื้อ)?(.+) รวม (\d+) \S+$/.exec(given);
  if (whole !== null && !given.startsWith('อายุ')) {
    const names = (whole[1] ?? '').split(/ และ| |กับ/), total = Number(whole[2]), ask = new RegExp(`^มี(?:ลูกบอล|เสื้อ)?${among(names)}กี่\\S+$`).exec(question)?.[1];
    return build(partsOf(names), (v) => names.reduce((s, x) => s + of(v, x), 0) === total, function* () { for (const x of span(1, total)) for (const y of span(1, total)) { const z = total - x - y; if (names.length === 2 ? z === 0 : z >= 1) yield Object.fromEntries([x, y, z].slice(0, names.length).map((k, i) => [names[i] ?? '', k])); } }, (v) => of(v, ask));
  }
  const apart = new RegExp(`(?:^| )${ONE}กับ${ONE}\\S*ไม่เท่ากัน$`).exec(given), base = (apart === null ? given : given.slice(0, apart.index)).trim(), open = /^$|^(?:อายุนับ|ส่วนสูงเป็น|เงินเป็น|คะแนนเป็น)/.test(base) ? always : read(base, PEOPLE);
  const names = [...new Set([...stem.matchAll(new RegExp(`(?<![ก-๙])(?:ถ้า|อายุของ|คะแนนของ|ส่วนสูงของ|อายุ)?${ONE}|(?:กับ|กว่า|ของ|ของอายุ)${ONE}`, 'g'))].map((m) => m[1] ?? m[2] ?? ''))];
  const gap = re('P\\S*(?:มากกว่า|สูงกว่า)Pกี่\\S+').exec(question), order = re('P\\S*(?:มากกว่า|สูงกว่า)P ใช่หรือไม่').exec(question), over = re('P\\S*เกิน # \\S+ ใช่หรือไม่').exec(question), own = re('P\\S*กี่\\S+').exec(question);
  // With three people the search stays near the sizes printed; with two it covers everything.
  const sizes = [base, f1, f2].flatMap((l) => { const k = (l.match(/\d+/g) ?? []).map(Number), [x = 0, y = 0] = k; return l.includes('รวมกัน') ? [x / 2] : k.length === 2 && /จะ(?:อายุ|มีเงิน|มีหนังสือ|ได้|สูง) /.test(l) ? [y - x] : k.length === 2 && /จะเหลือ|ปีก่อน/.test(l) ? [l.startsWith('เมื่อ') || l.includes('เหลือ') ? x + y : y] : re('P(?:มีหนังสือ|มีเงิน|สอบได้|สูง|อายุ) # \\S+').test(l) ? [x] : []; }), middle = Math.round(sizes.length === 0 ? 30 : sizes.reduce((s, x) => s + x, 0) / sizes.length);
  const list = names.length === 3 ? span(Math.max(1, middle - 24), middle + 24) : span(1, 260);
  return build(PEOPLE, (v) => open(v) && (apart === null || of(v, apart[1]) !== of(v, apart[2])) && (gap === null || of(v, gap[1]) > of(v, gap[2])), () => product(names.length === 1 ? [...names, '-'] : names, names.length === 1 ? [list, [0]] : names.map(() => list)),
    (v) => (gap !== null ? of(v, gap[1]) - of(v, gap[2]) : order !== null ? of(v, order[1]) > of(v, order[2]) : over !== null ? of(v, over[1]) > Number(over[2]) : of(v, own?.[1])));
}
const WARES = [[['ปากกา', 'ด้าม'], ['สมุด', 'เล่ม']], [['ส้ม', 'กิโลกรัม'], ['เงาะ', 'กิโลกรัม']], [['กาแฟ', 'แก้ว'], ['ขนมปัง', 'ชิ้น']], [['สบู่', 'ก้อน'], ['ยาสีฟัน', 'หลอด']], [['ไข่เจียว', 'จาน'], ['ต้มยำ', 'ถ้วย']], [['ตั๋วเด็ก', 'ใบ'], ['ตั๋วผู้ใหญ่', 'ใบ']]] as const;
/** One answer in every world that fits: enough. Two answers: not enough. */
function enough(q: Read, facts: readonly Test[], where: string): boolean {
  let first: number | boolean | undefined;
  for (const v of q.worlds()) if (q.given(v) && facts.every((f) => f(v))) { const a = q.asked(v); first ??= a; if (a !== first) return false; }
  expect(first, `${where}: no world fits`).toBeDefined();
  return true;
}
function solve(item: Item): string {
  const q = parse(item.stem), [a, b] = q.facts, one = enough(q, [a], item.stem), two = enough(q, [b], item.stem);
  return one && two ? SAYS.either : one ? SAYS.one : two ? SAYS.two : enough(q, [a, b], item.stem) ? SAYS.both : SAYS.never;
}
const items = (level: Level): Item[] => SEEDS.flatMap((s) => generateSet('sufficiency-2', level, s));

describe('sufficiency-2', () => {
  it.each(LEVELS)('has the key that a search from the printed words finds, level %i', (level) => {
    for (const item of items(level)) expect(item.choices[item.answer], `${item.ref}\n${item.stem}`).toBe(solve(item));
  }, 300_000);

  it('counts facts about who is ahead as enough only when that holds however large the third amount is', () => {
    let asked = 0;
    for (let s = 1; s <= 2400; s++) for (const item of generateSet('sufficiency-2', 3, s * 97 + 11)) {
      if (item.pattern !== 'sufficiency.yes-ahead') continue;
      asked += 1;
      const q = parse(item.stem), names = [...new Set([...item.stem.replace(CERTAIN, '').matchAll(new RegExp(ONE, 'g'))].map((m) => m[1] ?? ''))], said = (item.stem.match(/\d+/g) ?? []).map(Number);
      expect(names.length, item.stem).toBeLessThanOrEqual(3);
      // Any person may be the far one: amounts near each other, and the printed ones, at every height from 1 to 220.
      const worlds = function* (): Generator<Amounts> {
        for (let r = 1; r <= 220; r += 1) { const near = [...new Set([...said, r - 13, r - 5, r - 1, r - 0.5, r, r + 0.5, r + 1, r + 5, r + 13, ...said.flatMap((d) => [r - d, r + d])])].filter((v) => v > 0); for (const x of near) for (const y of near) for (const [i, j, k] of [[0, 1, 2], [0, 2, 1], [1, 2, 0]] as const) yield { [names[i] ?? '']: x, [names[j] ?? '']: y, [names[k] ?? '-']: r }; }
      };
      const wide: Read = { ...q, worlds }, [a, b] = q.facts, one = enough(wide, [a], item.stem), two = enough(wide, [b], item.stem);
      expect(item.choices[item.answer], `${item.ref}\n${item.stem}`).toBe(one && two ? SAYS.either : one ? SAYS.one : two ? SAYS.two : enough(wide, [a, b], item.stem) ? SAYS.both : SAYS.never);
    }
    expect(asked).toBeGreaterThan(150);
  }, 300_000);

  it('offers four of the five answers in one order, and each is the key about as often as the others', () => {
    for (const level of LEVELS) {
      const keys = new Map<string, number>(), left = new Map<string, number>(), all = Object.values(SAYS), order = [SAYS.one, SAYS.two, SAYS.both, SAYS.either, SAYS.never];
      for (let s = 1; s <= 900; s++) for (const i of generateSet('sufficiency-2', level, s * 31)) {
        expect(i.choices).toEqual(order.filter((c) => i.choices.includes(c))); expect(i.choices).toHaveLength(4);
        const key = i.choices[i.answer] ?? ''; keys.set(key, (keys.get(key) ?? 0) + 1);
        const out = all.find((c) => !i.choices.includes(c)) ?? ''; left.set(out, (left.get(out) ?? 0) + 1);
      }
      for (const c of all) { expect((keys.get(c) ?? 0) / 900, c).toBeGreaterThan(0.14); expect((keys.get(c) ?? 0) / 900, c).toBeLessThan(0.27); expect((left.get(c) ?? 0) / 900, c).toBeGreaterThan(0.14); expect((left.get(c) ?? 0) / 900, c).toBeLessThan(0.27); }
    }
  }, 120_000);

  it('keeps every pattern on its levels, with many different questions and no answer above 40% in any of them', () => {
    for (const level of LEVELS) {
      const seen = new Map<string, { n: number; keys: Set<string>; hits: Map<string, number> }>(), wanted = PATTERNS[level] ?? [];
      for (let s = 1; s <= 9000 && !(seen.size >= wanted.length && [...seen.values()].every((r) => r.n === 300)); s++) for (const i of generateSet('sufficiency-2', level, s * 17 + 3)) {
        const r = seen.get(i.pattern) ?? { n: 0, keys: new Set<string>(), hits: new Map<string, number>() }; seen.set(i.pattern, r);
        if (r.n === 300) continue;
        r.n += 1; r.keys.add(questionKey(i)); const key = i.choices[i.answer] ?? ''; r.hits.set(key, (r.hits.get(key) ?? 0) + 1);
      }
      expect([...seen.keys()].sort()).toEqual(wanted.map((p) => `sufficiency.${p}`).sort());
      for (const [p, r] of seen) { expect(r.n, p).toBe(300); expect(r.keys.size, p).toBeGreaterThan(200); expect(r.hits.size, p).toBe(5); expect(Math.max(...r.hits.values()) / r.n, p).toBeLessThan(0.4); }
    }
  }, 120_000);

  it('gives every wrong choice its own reason with the numbers of the question, and steps to redo', () => {
    for (const level of LEVELS) for (const i of items(level)) {
      const why = (i.why ?? []).filter((_, n) => n !== i.answer);
      expect(why).toHaveLength(3); expect(new Set(why).size, i.ref).toBe(3);
      for (const w of why) expect(/\d|[ก-๙] > [ก-๙]/.test(w), `${i.ref} ${w}`).toBe(true);
      expect(i.steps.length).toBeGreaterThanOrEqual(3); expect(i.steps.length).toBeLessThanOrEqual(4); expect(new Set(i.steps).size).toBe(i.steps.length);
      const text = [i.stem, ...why, ...i.steps, i.trap ?? ''].join('\n');
      expect(text, i.ref).not.toMatch(/undefined|NaN|[–—]|ทำการ|\d\.\d{3}| {2}(?! )(?<! {3})/); expect(i.stem).not.toMatch(/ก{3}/);
    }
  });

  it('asks nothing that rests on an unsaid word', () => {
    for (const level of LEVELS) for (const i of items(level)) {
      const q = parse(i.stem), lines = i.stem.split('\n');
      // A fact that holds in every world of the opening line would only repeat it.
      for (const [k, f] of q.facts.entries()) { let news = false; for (const v of q.worlds()) if (q.given(v) && !f(v)) { news = true; break; } expect(news, `${i.ref} (${String(k + 1)}) repeats\n${i.stem}`).toBe(true); }
      expect(i.stem.includes(CERTAIN), i.ref).toBe(i.pattern.startsWith('sufficiency.yes-'));
      // Whoever gives or gets is named again: "ถ้านิดให้หนังสือคนอื่นไป 2 เล่ม นิดจะเหลือ".
      if (/person|gap|yes-/.test(i.pattern)) expect(lines.slice(-2).join('\n'), i.ref).not.toMatch(/ถ้า.* จะ/);
      expect(i.stem, i.ref).not.toMatch(/โต|หน่อย|ขายเสื้อ/);
    }
  }, 120_000);

  it('never states the asked amount outright', () => {
    for (const level of LEVELS) for (const i of items(level)) {
      const asked = new RegExp(`คำถาม   ${ONE}(มีหนังสือ|มีเงิน|สอบได้|สูง|อายุ)กี่`).exec(i.stem);
      if (asked !== null) expect(i.stem, i.ref).not.toMatch(new RegExp(`\\) {3}${asked[1] ?? ''}${asked[2] ?? ''} \\d`));
    }
  });

  it('is the same question for the same seed, and stands in for the old template', () => {
    for (const level of LEVELS) for (const i of items(level).slice(0, 20)) expect(rebuild(i.ref)).toEqual(i);
    expect(TEMPLATES.find((t) => t.id === 'sufficiency')?.retired).toBe(true);
  });
});

describe('the steps from facts to the asked amount', () => {
  const names = ['นิด', 'แดง', 'โต'], eq = (row: number[], value: number, how?: string) => ({ row, value, how }), go = (facts: ReturnType<typeof eq>[], asked: number[]) => derive(facts, asked, names);
  it('takes away, adds, multiplies and shares', () => {
    expect(go([eq([1, 1, 0], 50), eq([0, 1, 0], 20)], [1, 0, 0])).toEqual({ value: 30, trail: ['แดง = 20', 'นิด = 50 − 20 = 30'] });
    expect(go([eq([1, -1, 0], 5), eq([0, 1, 0], 20, '27 − 7 = 20')], [1, 0, 0])).toEqual({ value: 25, trail: ['แดง = 27 − 7 = 20', 'นิด = 20 + 5 = 25'] });
    expect(go([eq([1, 1, 0], 48), eq([1, -3, 0], 0)], [1, 0, 0])?.value).toBe(36);
    expect(go([eq([1, 1, 0], 50), eq([1, -1, 0], 10)], [1, 0, 0])).toEqual({ value: 30, trail: ['นิด = (50 + 10) ÷ 2 = 30'] });
  });
  it('finds a difference without finding the amounts', () => {
    expect(go([eq([1, 1, 0], 94), eq([0, 1, 1], 78)], [1, 0, -1])?.trail).toEqual(['เอาสองยอดลบกัน นิด − โต = 94 − 78 = 16']);
    expect(go([eq([1, -1, 0], 4), eq([0, 1, -1], 3)], [1, 0, -1])?.value).toBe(7);
  });
  it('says so when the facts do not reach it', () => {
    expect(go([eq([1, 1, 0], 50)], [1, 0, 0])).toBeNull(); expect(go([eq([1, 1, 1], 90), eq([0, 1, 0], 20)], [1, 0, 0])).toBeNull(); expect(go([eq([1, 1, 0], 50), eq([2, 2, 0], 100)], [1, 0, 0])).toBeNull();
  });
});
