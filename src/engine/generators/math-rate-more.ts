import type { Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { about, addSlips, close, inUnit, lcm, n, NAMES, need, subSlips, twoNames, weight, whole as wholes, type Problem, type Slip } from './problem.ts';
import { quotedTemplate } from './quote.ts';

const KM = 'กิโลเมตร', KMH = 'กิโลเมตรต่อชั่วโมง';
/** 80 minutes as "1 ชั่วโมง 20 นาที". */
export const span = (m: number): string => {
  need(Number.isInteger(m) && m > 0);
  const h = Math.floor(m / 60), rest = m % 60;
  return h === 0 ? `${n(rest)} นาที` : rest === 0 ? `${n(h)} ชั่วโมง` : `${n(h)} ชั่วโมง ${n(rest)} นาที`;
};
/** Minutes after midnight as "08.30 น.". */
export const clock = (m: number): string => {
  need(Number.isInteger(m) && m >= 0 && m < 24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}.${String(m % 60).padStart(2, '0')} น.`;
};
/** Minutes as a part of an hour: 20 is "1/3 ชั่วโมง", 80 is "80/60 ชั่วโมง". */
const hoursOf = (m: number): string => {
  if (m % 60 === 0) return `${n(m / 60)} ชั่วโมง`;
  const d = [2, 3, 4, 5, 6, 10, 12].find((k) => Number.isInteger((m * k) / 60)) ?? 60;
  return m < 60 ? `${n((m * d) / 60)}/${n(d)} ชั่วโมง` : `${n(m)}/60 ชั่วโมง`;
};
const onDial = (m: number): boolean => m >= 4 * 60 && m < 24 * 60;

// ---------------------------------------------------------------- distance, speed, time

interface Mover { who: string; go: string; speed: readonly [number, number, number]; from: string; to: string; road: string; most: number }
/** Whole hours need a far place, minutes a near one. */
const movers = (r: Rng, far: boolean): Mover[] => ([
  { who: r.pick(NAMES), go: 'ขับรถ', speed: far ? [8, 18, 5] : [30, 100, 1], from: 'บ้าน', to: r.pick(far ? ['บ้านญาติ', 'ทะเล', 'ที่พัก'] : ['ที่ทำงาน', 'บ้านญาติ', 'สนามบิน', 'ทะเล']), road: 'ทาง', most: 600 },
  { who: r.pick(NAMES), go: 'ขี่จักรยาน', speed: [10, far ? 24 : 28, 1], from: 'บ้าน', to: r.pick(far ? ['น้ำตก', 'อำเภอข้างเคียง', 'เขื่อน'] : ['ตลาด', 'วัด', 'สวนสาธารณะ', 'โรงเรียน']), road: 'ทาง', most: 100 },
  { who: 'รถโดยสารคันหนึ่ง', go: 'วิ่ง', speed: far ? [8, 16, 5] : [30, 90, 1], from: 'สถานีขนส่ง', to: far ? 'สถานีปลายทาง' : r.pick(['ตัวอำเภอ', 'สนามบิน']), road: 'ทาง', most: 700 },
  { who: 'รถไฟขบวนหนึ่ง', go: 'วิ่ง', speed: far ? [8, 18, 5] : [40, 110, 1], from: 'สถานีต้นทาง', to: 'สถานีปลายทาง', road: 'ทางรถไฟ', most: 800 },
  { who: 'เรือโดยสารลำหนึ่ง', go: 'แล่น', speed: far ? [4, 10, 4] : [15, 42, 1], from: 'ท่าเรือ', to: r.pick(['เกาะ', 'ท่าเรืออีกฝั่ง']), road: 'เส้นทาง', most: 160 },
  { who: 'รถบรรทุกคันหนึ่ง', go: 'วิ่ง', speed: far ? [6, 14, 5] : [30, 80, 1], from: 'โรงงาน', to: r.pick(['คลังสินค้า', 'ท่าเรือ', 'ตลาดกลาง']), road: 'ทาง', most: 500 },
  { who: r.pick(NAMES), go: 'ขี่มอเตอร์ไซค์', speed: far ? [6, 12, 5] : [25, 70, 1], from: 'บ้าน', to: r.pick(far ? ['ตัวจังหวัด', 'น้ำตก'] : ['ตลาด', 'ที่ทำงาน', 'ตัวอำเภอ']), road: 'ทาง', most: 240 },
  { who: 'รถส่งของคันหนึ่ง', go: 'วิ่ง', speed: far ? [8, 16, 5] : [30, 90, 1], from: 'ร้าน', to: r.pick(['บ้านลูกค้า', 'โกดัง']), road: 'ทาง', most: 450 },
] satisfies Mover[]);
const MINUTES = [5, 6, 10, 12, 15, 18, 20, 24, 25, 30, 35, 36, 40, 42, 45, 48, 50, 54, 55] as const;

const distance = quotedTemplate('math.distance', 'math-rate', [1, 2], (level) => (level === 1 ? (['far', 'left', 'still', 'trip', 'rest-speed'] as const) : (['far', 'time', 'speed', 'arrive', 'leave'] as const)), (r, level, kind): Problem => {
  const m = r.pick(movers(r, level === 1)), v = r.int(m.speed[0], m.speed[1]) * m.speed[2], S = `${m.who}${m.go}`, at = `ด้วยความเร็ว ${n(v)} ${KMH}`, road = `${m.road}จาก${m.from}ถึง${m.to}ยาว`;
  if (level === 1) {
    const t = r.int(2, 7), d = v * t, more = r.int(2, 6), whole = d + v * more;
    need((kind === 'far' || kind === 'trip' ? d : whole) <= m.most);
    if (kind === 'far') return {
      pattern: 'math.distance-far', value: d, show: inUnit(KM), stem: r.pick([`${S}${at} นาน ${n(t)} ชั่วโมง ได้ระยะทางกี่${KM}`, `${S}จาก${m.from}ถึง${m.to}${at} ใช้เวลา ${n(t)} ชั่วโมง ${m.from}กับ${m.to}ห่างกันกี่${KM}`]),
      slips: [
        { value: v + t, why: `เอา ${n(v)} บวก ${n(t)} แต่ต้องคูณ เพราะวิ่งได้ ${n(v)} ${KM}ทุกชั่วโมง` },
        { value: v / t, why: `เอา ${n(v)} หาร ${n(t)} แต่ยิ่งไปนาน ยิ่งต้องไกลกว่า ${n(v)}` },
        { value: v, why: `นี่คือระยะทางใน 1 ชั่วโมงเท่านั้น` },
        { value: v * (t - 1), why: `นับเวลาแค่ ${n(t - 1)} ชั่วโมง` }, { value: v * (t + 1), why: `นับเวลาเกินเป็น ${n(t + 1)} ชั่วโมง` },
      ],
      steps: [`ความเร็ว ${n(v)} แปลว่า 1 ชั่วโมงไปได้ ${n(v)} ${KM}`, `${n(t)} ชั่วโมงไปได้ ${n(v)} × ${n(t)} = ${n(d)} ${KM}`], trap: 'ระยะทางเท่ากับความเร็วคูณเวลา ไม่ใช่หาร', check: Array.from({ length: t }, () => v).reduce((a, b) => a + b, 0) === d,
    };
    if (kind === 'left') return {
      pattern: 'math.distance-far', value: whole - d, show: inUnit(KM), stem: `${road} ${n(whole)} ${KM} ${S}${at} ไปแล้ว ${n(t)} ชั่วโมง ยังเหลืออีกกี่${KM}`,
      slips: [
        { value: d, why: `นี่คือระยะทางที่ไปแล้ว โจทย์ถามที่เหลือ` }, { value: whole - v, why: `หักแค่ระยะทางของ 1 ชั่วโมง แต่ไปแล้ว ${n(t)} ชั่วโมง` },
        { value: whole - v - t, why: `เอา ${n(v)} กับ ${n(t)} ไปลบตรง ๆ ต้องคูณกันก่อน` }, { value: whole - v * (t - 1), why: `นับเวลาแค่ ${n(t - 1)} ชั่วโมง` }, { value: whole - v * (t + 1), why: `นับเวลาเกินเป็น ${n(t + 1)} ชั่วโมง` },
      ],
      steps: [`ไปแล้ว ${n(v)} × ${n(t)} = ${n(d)} ${KM}`, `เหลือ ${n(whole)} − ${n(d)} = ${n(whole - d)} ${KM}`], trap: 'หาระยะทางที่ไปแล้วก่อน แล้วลบออกจากทั้งหมด', check: close((whole - d) / v, more),
    };
    if (kind === 'still') { need(t !== more); return {
      pattern: 'math.distance-time', value: more, show: inUnit('ชั่วโมง'), stem: `${road} ${n(whole)} ${KM} ${S}ไปแล้ว ${n(d)} ${KM} ถ้าไปต่อ${at} จะถึงในอีกกี่ชั่วโมง`,
      slips: [
        { value: whole / v, why: `นี่คือเวลาของทั้งทาง ${n(whole)} ${KM} แต่ไปแล้ว ${n(d)}` }, { value: t, why: `นี่คือเวลาของ ${n(d)} ${KM}ที่ไปแล้ว` },
        { value: (whole + d) / v, why: `เอา ${n(d)} ไปบวก ต้องลบออก เพราะไปแล้ว` }, ...subSlips(whole, d, (w) => w / v), { value: t + whole / v, why: `เอาเวลาที่ไปแล้ว ${n(t)} ชั่วโมง ไปบวกกับเวลาของทั้งทาง ${n(whole)} ${KM}` },
        { value: Math.abs(t - more), why: `เอาเวลาที่ไปแล้ว ${n(t)} กับเวลาที่เหลือ ${n(more)} ชั่วโมงมาลบกัน` },
      ],
      steps: [`เหลือทาง ${n(whole)} − ${n(d)} = ${n(whole - d)} ${KM}`, `ใช้เวลา ${n(whole - d)} ÷ ${n(v)} = ${n(more)} ชั่วโมง`], trap: 'เวลาเท่ากับระยะทางหารความเร็ว และใช้เฉพาะระยะทางที่เหลือ', check: v * more + d === whole,
    }; }
    if (kind === 'trip') { const start = r.int(6, 12); enoughBelow(r, v, [d / (t + 1), d / start, d / (start + t)], 2, 0.35); return {
      pattern: 'math.distance-speed', value: v, show: inUnit(KMH), stem: `${S}ออกจาก${m.from}เวลา ${clock(start * 60)} ถึง${m.to}เวลา ${clock((start + t) * 60)} ได้ระยะทาง ${n(d)} ${KM} ความเร็วเฉลี่ยกี่${KMH}`,
      slips: [
        { value: d / (t + 1), why: `นับเวลาเป็น ${n(t + 1)} ชั่วโมง แต่จาก ${clock(start * 60)} ถึง ${clock((start + t) * 60)} คือ ${n(t)} ชั่วโมง` }, { value: d / start, why: `หารด้วย ${n(start)} ซึ่งเป็นเวลาออก ไม่ใช่เวลาที่ใช้` },
        { value: d / (start + t), why: `หารด้วย ${n(start + t)} ซึ่งเป็นเวลาที่ถึง ไม่ใช่เวลาที่ใช้` }, { value: d / (t - 1), why: `นับเวลาแค่ ${n(t - 1)} ชั่วโมง` }, { value: d, why: `นี่คือระยะทางทั้งหมด ยังไม่ได้หารเวลา` },
      ],
      steps: [`เวลาที่ใช้ ${n(start + t)} − ${n(start)} = ${n(t)} ชั่วโมง`, `ความเร็ว ${n(d)} ÷ ${n(t)} = ${n(v)} ${KMH}`], trap: 'ต้องหารด้วยจำนวนชั่วโมงที่ใช้ ไม่ใช่เวลาบนนาฬิกา', check: v * t === d,
    }; }
    const gone = v * t + r.int(-2, 2) * 10; need(gone > 0 && t !== more);
    enoughBelow(r, v, [gone / more, (v * more) / (more + 1)], 2, 0.35);
    return {
      pattern: 'math.distance-speed', value: v, show: inUnit(KMH), stem: `${road} ${n(gone + v * more)} ${KM} ${S}ไปแล้ว ${n(gone)} ${KM} ถ้าต้องถึงในอีก ${n(more)} ชั่วโมง ต้องใช้ความเร็วกี่${KMH}`,
      slips: [
        { value: gone / more, why: `เอาระยะทางที่ไปแล้ว ${n(gone)} มาหาร ต้องใช้ที่เหลือ ${n(v * more)} ${KM}` }, { value: (gone + v * more) / more, why: `ใช้ระยะทางทั้งหมด แต่ไปแล้ว ${n(gone)} ${KM}` },
        { value: (v * more) / (more + 1), why: `หารด้วย ${n(more + 1)} แต่มีเวลา ${n(more)} ชั่วโมง` }, { value: (v * more) / (more - 1), why: `หารด้วย ${n(more - 1)} แต่มีเวลา ${n(more)} ชั่วโมง` }, { value: v * more, why: `นี่คือระยะทางที่เหลือ ยังไม่ได้หารเวลา` },
      ],
      steps: [`เหลือทาง ${n(gone + v * more)} − ${n(gone)} = ${n(v * more)} ${KM}`, `ความเร็ว ${n(v * more)} ÷ ${n(more)} = ${n(v)} ${KMH}`], trap: 'คิดเฉพาะระยะทางที่เหลือกับเวลาที่เหลือ', check: close((v * more) / v, more),
    };
  }
  const h = r.pick([0, 1, 1, 2, 2, 3]), mm = r.pick(MINUTES), T = h * 60 + mm, d = (v * T) / 60;
  need(Number.isInteger(d) && d <= m.most && (h < 2 || mm % 5 === 0));
  // Nobody cycles three hours to the market or drives three hours to work.
  need(T <= (m.go === 'ขี่จักรยาน' ? 60 : m.to === 'ที่ทำงาน' || m.to === 'ตลาด' || m.to === 'บ้านลูกค้า' ? 75 : m.to === 'สนามบิน' || m.go === 'ขี่มอเตอร์ไซค์' ? 120 : 225));
  /** 1 hour 20 minutes taken as 1.20 hours. */
  const asDecimal = h + mm / 100;
  if (kind === 'far') return {
    pattern: 'math.distance-far', value: d, show: inUnit(KM), stem: r.pick([`${S}${at} นาน ${span(T)} ได้ระยะทางกี่${KM}`, `${S}จาก${m.from}ถึง${m.to}${at} ใช้เวลา ${span(T)} ${m.from}กับ${m.to}ห่างกันกี่${KM}`]),
    slips: [
      { value: v * asDecimal, why: `คิด ${span(T)}เป็น ${n(asDecimal)} ชั่วโมง แต่ 1 ชั่วโมงมี 60 นาที ไม่ใช่ 100` },
      ...(h > 0 ? [{ value: v * h, why: `ลืมคิด ${n(mm)} นาที` }, { value: v * (h + 1), why: `ปัด ${span(T)}เป็น ${n(h + 1)} ชั่วโมง` }] : [{ value: v, why: `นี่คือระยะทางใน 1 ชั่วโมง แต่ไปแค่ ${n(mm)} นาที` }]),
      ...(mm === 30 ? [] : [{ value: v * (h + 0.5), why: `คิด ${n(mm)} นาทีเป็นครึ่งชั่วโมง` }]), { value: (v * mm) / 60, why: `คิดแค่ ${n(mm)} นาที ลืม ${n(h)} ชั่วโมง` }, { value: v + mm, why: `เอา ${n(v)} บวก ${n(mm)} นาที ต้องเปลี่ยนนาทีเป็นชั่วโมงแล้วคูณ` },
      { value: v / (T / 60), why: `เอา ${n(v)} หารด้วยเวลา แต่ระยะทางคือ ${n(v)} คูณเวลา` },
    ].filter((s) => h > 0 || !s.why.startsWith('คิดแค่')),
    steps: [`${span(T)} = ${hoursOf(T)}`, `ระยะทาง ${n(v)} × ${hoursOf(T).replace(' ชั่วโมง', '')} = ${n(d)} ${KM}`], trap: 'เปลี่ยนนาทีเป็นชั่วโมงก่อน โดยหาร 60 ไม่ใช่ 100', check: close((v / 60) * T, d),
  };
  if (kind === 'time') {
    const dec = d / v, wrong = (x: number): boolean => Number.isInteger(x) && x % 60 !== 0 && x > 0;
    need(T % 60 !== 0);
    const slip = (value: number, why: string): Slip[] => (wrong(value) ? [{ value, why }] : []);
    return {
      pattern: 'math.distance-time', value: T, show: span, apart: 1, stem: r.pick([`${road} ${n(d)} ${KM} ${S}${at} จะใช้เวลาเท่าไร`, `${S}${at} ไป${m.to}ซึ่งอยู่ห่างออกไป ${n(d)} ${KM} จะใช้เวลาเท่าไร`]),
      slips: [
        ...slip((dec - h) * 100 < 60 ? h * 60 + Math.round((dec - h) * 100) : 0, `หารได้ ${about(dec)} ชั่วโมง แล้วอ่านเลขหลังจุดเป็นนาที ต้องคูณ 60 ก่อน`),
        ...slip(close((dec - h) * 10, Math.round((dec - h) * 10)) ? h * 60 + Math.round((dec - h) * 10) : 0, `หารได้ ${about(dec)} ชั่วโมง เลขหลังจุดไม่ใช่นาที ต้องคูณ 60 ก่อน`),
        ...slip(d, `คิดว่า 1 ${KM}ใช้ 1 นาที ซึ่งจริงเฉพาะตอนความเร็ว 60`),
        ...slip(Math.round((v / d) * 60), `หารกลับด้าน เอา ${n(v)} หาร ${n(d)}`),
        ...slip(h * 60 + 60 - mm, `นี่คือเวลาที่ขาดไปจนครบ ${n(h + 1)} ชั่วโมง ไม่ใช่เวลาที่ใช้`), ...slip(h > 0 ? mm : 0, `ได้แค่เศษ ${n(mm)} นาที ลืม ${n(h)} ชั่วโมงเต็ม`),
        ...slip(h > 0 && Number.isInteger(dec * 100) ? dec * 100 : 0, `คูณ ${n(dec)} ด้วย 100 แต่ 1 ชั่วโมงมี 60 นาที`), ...slip(T / 2, `คิดเวลาแค่ครึ่งทาง ${n(d / 2)} ${KM}`), ...slip(2 * T, `คิดเวลาทั้งไปและกลับ โจทย์ถามเที่ยวเดียว ${n(d)} ${KM}`),
        ...slip(v, `เอาความเร็ว ${n(v)} มาเป็นนาที`),
      ],
      steps: [`เวลา ${n(d)} ÷ ${n(v)} = ${h === 0 ? hoursOf(T) : `${n(d)}/${n(v)} ชั่วโมง`}`, `คูณ 60 เป็นนาที: ${n(d)}/${n(v)} × 60 = ${n(T)} นาที${h > 0 ? ` = ${span(T)}` : ''}`], trap: 'ผลหารเป็นชั่วโมง ต้องคูณ 60 จึงเป็นนาที', check: close((v / 60) * T, d),
    };
  }
  if (kind === 'speed') return {
    pattern: 'math.distance-speed', value: v, show: inUnit(KMH), stem: r.pick([`${S}ได้ระยะทาง ${n(d)} ${KM} ใน ${span(T)} ความเร็วเฉลี่ยกี่${KMH}`, `${road} ${n(d)} ${KM} ถ้า${S}ให้ถึงใน ${span(T)} ต้องใช้ความเร็วกี่${KMH}`]),
    slips: [
      { value: d / asDecimal, why: `คิด ${span(T)}เป็น ${n(asDecimal)} ชั่วโมง แต่ 1 ชั่วโมงมี 60 นาที ไม่ใช่ 100` }, { value: (d * T) / 60, why: `เอาระยะทาง ${n(d)} คูณ ${n(T)}/60 แต่ความเร็วต้องหาร` },
      { value: d, why: `นี่คือระยะทางใน ${span(T)} ไม่ใช่ใน 1 ชั่วโมง` }, ...(h > 0 ? [{ value: d / h, why: `ลืมคิด ${n(mm)} นาที` }, { value: d / (h + 1), why: `ปัดเวลาเป็น ${n(h + 1)} ชั่วโมง` }, { value: (d * 60) / mm, why: `หารด้วย ${n(mm)} นาที ลืม ${n(h)} ชั่วโมง` }, { value: (d * 60) / (T + 60), why: `นับเวลาเกินไป 1 ชั่วโมง เวลาที่ใช้คือ ${span(T)}` }] : []), ...(mm === 30 ? [] : [{ value: d / (h + 0.5), why: `คิด ${n(mm)} นาทีเป็นครึ่งชั่วโมง` }]),
      { value: d + mm, why: `เอา ${n(d)} ${KM}บวก ${n(mm)} นาที คนละหน่วยกัน` }, ...(T < 60 ? [{ value: 2 * d, why: `คิดว่า ${n(T)} นาทีเป็นครึ่งชั่วโมง จึงคูณ 2` }] : []),
    ],
    steps: [`${T > 60 ? `${span(T)} = ${n(T)} นาที ` : ''}ไปได้ ${n(d)} ${KM}ใน ${n(T)} นาที`, `1 ชั่วโมงมี 60 นาที จึงไปได้ ${n(d)} × 60 ÷ ${n(T)} = ${n(v)} ${KM}`], trap: 'ความเร็วคือระยะทางใน 1 ชั่วโมง ไม่ใช่ใน ' + span(T), check: close((d / T) * 60, v),
  };
  const before = kind === 'leave', base = r.int(7 * 4, 16 * 4) * 15, start = before ? base - T : base, end = start + T, dec = Math.round((d / v - h) * 100), bad = h * 60 + dec, from = before ? end : start, dir = before ? -1 : 1, value = from + dir * T;
  return {
    pattern: 'math.distance-clock', value, show: clock, apart: 5,
    stem: before ? `${S}ไป${m.to}ซึ่งอยู่ห่างออกไป ${n(d)} ${KM} ${at} ถ้าต้องถึงเวลา ${clock(end)} ต้องออกเดินทางกี่โมง` : `${S}ออกจาก${m.from}เวลา ${clock(start)} ${at} ไป${m.to}ซึ่งอยู่ห่างออกไป ${n(d)} ${KM} จะถึงกี่โมง`,
    slips: [
      { value: from + dir * bad, why: `หารได้ ${about(d / v)} ชั่วโมง แล้วคิดเลขหลังจุดเป็น ${n(dec)} นาที ที่จริงคือ ${n(mm)} นาที` }, { value: from - dir * T, why: before ? `เอา ${span(T)} ไปบวก ต้องลบ เพราะต้องออกก่อนถึง` : `เอา ${span(T)} ไปลบ ต้องบวก เพราะถึงหลังออก` },
      ...(h > 0 ? [{ value: from + dir * h * 60, why: `ลืมคิด ${n(mm)} นาที` }, { value: from + dir * (h + 1) * 60, why: `ปัดเวลาเป็น ${n(h + 1)} ชั่วโมง` }] : [{ value: from + dir * 60, why: `คิดเป็น 1 ชั่วโมงเต็ม แต่ใช้แค่ ${n(mm)} นาที` }]),
      { value: value + dir * 60, why: `นับเวลาเดินทางเกินไป 1 ชั่วโมง ที่จริงใช้ ${span(T)}` }, { value: value - dir * 60, why: `นับเวลาเดินทางขาดไป 1 ชั่วโมง ที่จริงใช้ ${span(T)}` }, { value: from + dir * d, why: `คิดว่า 1 ${KM}ใช้ 1 นาที ซึ่งจริงเฉพาะตอนความเร็ว 60` },
    ].filter((s) => onDial(s.value) && Number.isInteger(s.value)),
    steps: [`เวลาเดินทาง ${n(d)}/${n(v)} ชั่วโมง = ${n(d)}/${n(v)} × 60 = ${n(T)} นาที${T > 60 ? ` = ${span(T)}` : ''}`, before ? `ต้องออกก่อนถึง ${span(T)}: ${clock(end)} ย้อนไปเป็น ${clock(start)}` : `${clock(start)} บวกอีก ${span(T)} เป็น ${clock(end)}`], trap: 'เปลี่ยนเวลาเป็นนาทีก่อน แล้วจึงบวกหรือลบกับนาฬิกา', check: onDial(value) && close(((before ? end - value : value - start) * v) / 60, d),
  };
}, ['distance-far', 'distance-time', 'distance-speed', 'distance-clock']);

// ---------------------------------------------------------------- towards each other, or one behind the other

interface Pair { /** The longest they can believably keep going, in hours. */ hours: number; a: string; b: string; go: string; speed: readonly [number, number, number]; ends: string; behind: string; /** The longest way in kilometres. */ most: number }
const pairs = (r: Rng): Pair[] => {
  const [a, b] = twoNames(r);
  return [
    { hours: 6, a: 'รถคันแรก', b: 'รถคันที่สอง', go: 'วิ่ง', speed: [8, 20, 5], ends: 'เมืองสองเมือง', behind: 'บนถนนเส้นเดียวกัน', most: 800 },
    { hours: 4, a, b, go: 'ขี่จักรยาน', speed: [10, 24, 1], ends: 'บ้านสองหลัง', behind: 'บนทางจักรยาน', most: 130 },
    { hours: 5, a: 'เรือลำแรก', b: 'เรือลำที่สอง', go: 'แล่น', speed: [4, 12, 4], ends: 'ท่าเรือสองแห่ง', behind: 'ในแม่น้ำ', most: 300 },
    { hours: 6, a: 'รถไฟขบวนแรก', b: 'รถไฟขบวนที่สอง', go: 'วิ่ง', speed: [8, 20, 5], ends: 'สถานีสองแห่ง', behind: 'บนรางคู่ขนาน', most: 800 },
    { hours: 6, a, b, go: 'ขับรถ', speed: [8, 18, 5], ends: 'จังหวัดสองแห่ง', behind: 'บนทางหลวง', most: 800 },
    { hours: 4, a, b, go: 'ขี่มอเตอร์ไซค์', speed: [6, 12, 5], ends: 'อำเภอสองแห่ง', behind: 'บนถนนสายเดียวกัน', most: 300 },
  ];
};

type Mistake = readonly [value: number, why: () => string];
/** What goes wrong in finding the time until two meet, or until `b`, who is behind and goes `v`, catches `a` up. */
export const closingTimes = ({ chase, u, v, a, b, gap, unit }: { chase: boolean; u: number; v: number; a: string; b: string; gap: number; unit: string }): Mistake[] => {
  const both = u + v, apart = Math.abs(u - v), change = chase ? apart : both, t = gap / change, slipped = chase ? subSlips(v, u) : addSlips(u, v);
  return [
    chase ? [gap / both, () => `เอาความเร็วมาบวกกันเป็น ${n(both)} แต่ไปทางเดียวกันต้องลบ`] : [gap / apart, () => `เอาความเร็วมาลบกันเป็น ${n(apart)} แต่เข้าหากันต้องบวก`],
    chase ? [gap / v, () => `หารด้วย ${n(v)} ของ${b}อย่างเดียว เหมือน${a}หยุดรอ`] : [gap / u, () => `หารด้วย ${n(u)} ของ${a}อย่างเดียว แต่${b}ก็เคลื่อนที่เข้ามาด้วย`],
    chase ? [gap / u, () => `หารด้วย ${n(u)} ของ${a}อย่างเดียว ต้องหารด้วยผลต่าง ${n(apart)}`] : [gap / v, () => `หารด้วย ${n(v)} ของ${b}อย่างเดียว แต่${a}ก็เคลื่อนที่เข้ามาด้วย`],
    ...slipped.filter((s) => s.value > 0).map((s): Mistake => [gap / s.value, () => `${s.why} แล้วเอาไปหาร ${n(gap)}`]),
    [(gap / u + gap / v) / 2, () => `หาเวลาที่แต่ละฝ่ายไปทั้งทางคนเดียว ได้ ${n(gap / u)} กับ ${n(gap / v)} ${unit} แล้วเฉลี่ยกัน`],
    ...(chase ? [[t + gap / u, () => `นับรวม ${n(gap / u)} ${unit}ที่${a}ไปมาก่อนแล้วด้วย โจทย์นับจากตอนนี้`] as Mistake] : [[gap / (2 * Math.max(u, v)), () => `คิดว่าทั้งสองฝ่ายเร็ว ${n(Math.max(u, v))} เท่ากัน`] as Mistake, [gap / (2 * Math.min(u, v)), () => `คิดว่าทั้งสองฝ่ายเร็ว ${n(Math.min(u, v))} เท่ากัน`] as Mistake, [Math.abs(gap / u - gap / v), () => `หาเวลาที่แต่ละฝ่ายไปทั้งทางคนเดียว ได้ ${n(gap / u)} กับ ${n(gap / v)} ${unit} แล้วลบกัน`] as Mistake]),
    [2 * t, () => chase ? `หารด้วย ${n(change / 2)} ซึ่งเป็นครึ่งหนึ่งของ ${n(change)} แต่ระยะห่างลดลง${unit}ละ ${n(change)} เต็ม ๆ` : `หารด้วยความเร็วเฉลี่ย ${n(both / 2)} แต่ระยะห่างลดลงจากทั้งสองฝ่าย ต้องใช้ ${n(both)}`],
    [t / 2, () => `ได้ ${n(t)} แล้วหารสองอีกครั้ง ทั้งที่ ${n(change)} คิดครบสองฝ่ายแล้ว`],
  ];
};

/** Two speeds, often in a simple ratio such as 2 : 3, so that more of the wrong ways also give whole hours. */
export const twoSpeeds = (r: Rng, [from, to, step]: readonly [number, number, number]): [number, number] => {
  if (r.chance(0.35)) return [r.int(from, to) * step, r.int(from, to) * step];
  const [p, q] = r.shuffle(r.pick([[1, 2], [1, 2], [2, 3], [2, 3], [3, 4], [3, 5], [4, 5], [5, 6]] as const)) as [number, number], k = r.int(1, to);
  need(Math.min(p, q) * k >= from && Math.max(p, q) * k <= to);
  return [p * k * step, q * k * step];
};
/** In some of the draws at least `least` mistakes must fall below the key, or the key is nearly always the smallest choice. */
export const enoughBelow = (r: Rng, key: number, list: readonly number[], least: number, share: number): void => {
  need(!r.chance(share) || new Set(list.filter((v) => Number.isInteger(v) && v > 0 && v < key)).size >= least);
};

const meet = quotedTemplate('math.meet', 'math-rate', [2, 3], (level) => (level === 2 ? (['toward', 'toward', 'gap', 'away'] as const) : (['chase', 'chase', 'chase-gap', 'other', 'toward'] as const)), (r, level, kind): Problem => {
  const p = r.pick(pairs(r)), [u, v] = twoSpeeds(r, p.speed), t = r.int(2, p.hours), both = u + v, apart = Math.abs(u - v);
  need(u !== v && apart >= 2 && (kind.startsWith('chase') ? Math.max(u, v) : both) * t <= p.most);
  const say = `${p.a}${p.go} ${n(u)} ${KMH} ${p.b}${p.go} ${n(v)} ${KMH}`, closing = `ทุก 1 ชั่วโมง ระยะห่างลดลง ${n(u)} + ${n(v)} = ${n(both)} ${KM}`;
  const ABOUT = 'เข้าหากันให้บวกความเร็ว ไปทางเดียวกันให้ลบความเร็ว';
  if (kind === 'toward') { const d = both * t, made = closingTimes({ chase: false, u, v, a: p.a, b: p.b, gap: d, unit: 'ชั่วโมง' }); enoughBelow(r, t, made.map(([x]) => x), 2, level === 3 ? 0.75 : 0.4); return {
    pattern: 'math.meet-toward', value: t, show: inUnit('ชั่วโมง'), stem: `${p.ends}ห่างกัน ${n(d)} ${KM} ${p.a}กับ${p.b}ออกจากคนละฝั่งพร้อมกัน มุ่งเข้าหากัน ${say} จะพบกันในกี่ชั่วโมง`,
    slips: [
      ...wholes(...made),
    ],
    steps: [closing, `ใช้เวลา ${n(d)} ÷ ${n(both)} = ${n(t)} ชั่วโมง`, `ตรวจ: ${n(u)} × ${n(t)} + ${n(v)} × ${n(t)} = ${n(u * t)} + ${n(v * t)} = ${n(d)} ${KM}`], trap: ABOUT, check: u * t + v * t === d,
  }; }
  if (kind === 'gap' || kind === 'away') { const away = kind === 'away', d = both * t; return {
    pattern: away ? 'math.meet-away' : 'math.meet-toward', value: d, show: inUnit(KM),
    stem: away ? `${p.a}กับ${p.b}ออกจากที่เดียวกันพร้อมกัน ไปในทิศตรงข้ามกัน ${say} เมื่อผ่านไป ${n(t)} ชั่วโมงจะอยู่ห่างกันกี่${KM}` : `${p.a}กับ${p.b}อยู่คนละฝั่ง ออกพร้อมกันและมุ่งเข้าหากัน ${say} พบกันเมื่อผ่านไป ${n(t)} ชั่วโมง ตอนแรกอยู่ห่างกันกี่${KM}`,
    slips: [
      { value: apart * t, why: `เอาความเร็วมาลบกันเป็น ${n(apart)} แต่${away ? 'ไปทิศตรงข้ามกัน' : 'เข้าหากัน'}ต้องบวก` }, { value: (both / 2) * t, why: `ใช้ความเร็วเฉลี่ย ${n(both / 2)} ต้องใช้ผลรวม ${n(both)} เพราะเคลื่อนที่ทั้งสองฝั่ง` }, { value: both, why: `นี่คือระยะทางใน 1 ชั่วโมง ยังไม่ได้คูณ ${n(t)}` },
      { value: u * t, why: `คิดแค่ระยะทางของ${p.a} ${n(u)} × ${n(t)} ลืมของ${p.b}` }, { value: v * t, why: `คิดแค่ระยะทางของ${p.b} ${n(v)} × ${n(t)} ลืมของ${p.a}` },
      { value: 2 * Math.max(u, v) * t, why: `คิดว่าทั้งสองเร็ว ${n(Math.max(u, v))} ${KMH}เท่ากัน` }, { value: 2 * d, why: `คูณ 2 เพราะมีสองฝั่ง แต่ ${n(both)} รวมความเร็วของสองฝั่งไว้แล้ว` }, { value: both * (t + 1), why: `คูณ ${n(t + 1)} แต่ผ่านไปแค่ ${n(t)} ชั่วโมง` },
      { value: d + Math.max(u, v), why: `บวก ${n(Math.max(u, v))} เกินมา นั่นคือทางอีก 1 ชั่วโมงของฝั่งที่เร็วกว่า` }, { value: 2 * Math.min(u, v) * t, why: `คิดว่าทั้งสองเร็ว ${n(Math.min(u, v))} ${KMH}เท่ากัน` }, { value: both * (t - 1), why: `คูณ ${n(t - 1)} แต่ผ่านไป ${n(t)} ชั่วโมง` },
    ],
    steps: [`${p.a}ไปได้ ${n(u)} × ${n(t)} = ${n(u * t)} ${KM}`, `${p.b}ไปได้ ${n(v)} × ${n(t)} = ${n(v * t)} ${KM}`, `รวม ${n(u * t)} + ${n(v * t)} = ${n(d)} ${KM}`], trap: away ? 'ไปทิศตรงข้ามกัน ระยะห่างคือระยะทางของสองฝั่งรวมกัน' : ABOUT, check: close(d / both, t),
  }; }
  if (kind === 'other') { const d = both * t; return {
    pattern: 'math.meet-speed', value: v, show: inUnit(KMH), stem: `${p.ends}ห่างกัน ${n(d)} ${KM} ${p.a}กับ${p.b}ออกจากคนละฝั่งพร้อมกันและมุ่งเข้าหากัน พบกันเมื่อผ่านไป ${n(t)} ชั่วโมง ถ้า${p.a}${p.go} ${n(u)} ${KMH} ${p.b}มีความเร็วกี่${KMH}`,
    slips: [
      { value: both, why: `นี่คือความเร็วสองฝั่งรวมกัน ต้องลบ ${n(u)} ของ${p.a}ออก` }, { value: both / 2, why: `แบ่ง ${n(both)} ครึ่งหนึ่งเหมือนเร็วเท่ากัน แต่${p.a}เร็ว ${n(u)}` }, { value: u, why: `นี่คือความเร็วของ${p.a}ที่โจทย์บอกมาแล้ว` },
      { value: both + u, why: `บวก ${n(u)} เข้าไปอีก ต้องลบออก` }, { value: apart, why: `นี่คือผลต่างของความเร็วสองฝั่ง ${n(Math.max(u, v))} − ${n(Math.min(u, v))}` }, { value: d / (t + 1) - u, why: `หารด้วย ${n(t + 1)} แต่พบกันเมื่อผ่านไป ${n(t)} ชั่วโมง` },
    ],
    steps: [`ความเร็วรวม ${n(d)} ÷ ${n(t)} = ${n(both)} ${KMH}`, `${p.b} ${n(both)} − ${n(u)} = ${n(v)} ${KMH}`], trap: 'ระยะทางหารเวลาได้ความเร็วของสองฝั่งรวมกัน ยังไม่ใช่ของฝั่งเดียว', check: (d - u * t) / t === v,
  }; }
  const fast = Math.max(u, v), slow = Math.min(u, v), gap = apart * t, told = `${p.a}อยู่ข้างหน้า ${p.b}อยู่ข้างหลัง ไปทางเดียวกัน${p.behind} ${p.a}${p.go} ${n(slow)} ${KMH} ${p.b}${p.go} ${n(fast)} ${KMH}`;
  const step = `ไปทางเดียวกัน ทุก 1 ชั่วโมง ระยะห่างลดลง ${n(fast)} − ${n(slow)} = ${n(apart)} ${KM}`;
  const made = closingTimes({ chase: true, u: slow, v: fast, a: p.a, b: p.b, gap, unit: 'ชั่วโมง' });
  if (kind === 'chase') enoughBelow(r, t, made.map(([x]) => x), 2, 0.3);
  if (kind === 'chase') return {
    pattern: 'math.meet-chase', value: t, show: inUnit('ชั่วโมง'), stem: `${told} ตอนนี้อยู่ห่างกัน ${n(gap)} ${KM} ${p.b}จะตามทันในกี่ชั่วโมง`,
    slips: [
      ...wholes(...made),
    ],
    steps: [step, `ใช้เวลา ${n(gap)} ÷ ${n(apart)} = ${n(t)} ชั่วโมง`, `ตรวจ: ${p.b}ไปได้ ${n(fast * t)} ${p.a}ไปได้ ${n(slow * t)} ต่างกัน ${n(gap)} ${KM}`], trap: ABOUT, check: fast * t === slow * t + gap,
  };
  return {
    pattern: 'math.meet-chase', value: gap, show: inUnit(KM), stem: `${told} และตามทันเมื่อผ่านไป ${n(t)} ชั่วโมง ตอนแรกอยู่ห่างกันกี่${KM}`,
    slips: [
      { value: both * t, why: `เอาความเร็วมาบวกกันเป็น ${n(both)} แต่ไปทางเดียวกันต้องลบ` }, { value: apart, why: `นี่คือระยะที่ลดลงใน 1 ชั่วโมง ยังไม่ได้คูณ ${n(t)}` }, { value: fast * t, why: `นี่คือระยะทางที่${p.b}ไปทั้งหมด` }, { value: slow * t, why: `นี่คือระยะทางที่${p.a}ไปทั้งหมด` }, { value: apart * (t + 1), why: `คูณ ${n(t + 1)} แต่ใช้เวลา ${n(t)} ชั่วโมง` }, { value: apart * (t - 1), why: `คูณแค่ ${n(t - 1)} แต่ใช้เวลา ${n(t)} ชั่วโมง` },
    ],
    steps: [step, `${n(t)} ชั่วโมงลดลง ${n(apart)} × ${n(t)} = ${n(gap)} ${KM} ตอนแรกจึงห่างกัน ${n(gap)} ${KM}`], trap: ABOUT, check: fast * t - slow * t === gap,
  };
}, ['meet-toward', 'meet-away', 'meet-chase', 'meet-speed']);

// ---------------------------------------------------------------- one leaves earlier

interface Chase { first: string; second: string; slow: string; fast: string; place: string; hour: boolean; u: readonly [number, number, number]; v: readonly [number, number, number] }
const chases = (r: Rng): Chase[] => {
  const [a, b] = twoNames(r);
  return [
    { first: 'รถบรรทุก', second: 'รถตู้', slow: 'วิ่ง', fast: 'วิ่ง', place: 'โรงงาน', hour: true, u: [8, 14, 5], v: [12, 22, 5] },
    { first: a, second: b, slow: 'ขี่จักรยาน', fast: 'ขี่มอเตอร์ไซค์', place: 'หมู่บ้าน', hour: true, u: [10, 20, 1], v: [6, 12, 5] },
    { first: 'เรือขนของ', second: 'เรือเร็ว', slow: 'แล่น', fast: 'แล่น', place: 'ท่าเรือ', hour: true, u: [10, 24, 1], v: [20, 40, 1] },
    { first: 'รถโดยสาร', second: a, slow: 'วิ่ง', fast: 'ขับรถ', place: 'สถานีขนส่ง', hour: true, u: [8, 14, 5], v: [12, 22, 5] },
    { first: 'น้อง', second: 'พี่', slow: 'เดิน', fast: 'ขี่จักรยาน', place: 'บ้าน', hour: false, u: [8, 16, 5], v: [20, 48, 5] },
    { first: a, second: b, slow: 'เดิน', fast: 'วิ่ง', place: 'สวนสาธารณะ', hour: false, u: [8, 16, 5], v: [18, 36, 5] },
    { first: 'ลูก', second: 'แม่', slow: 'เดิน', fast: 'ขี่มอเตอร์ไซค์', place: 'บ้าน', hour: false, u: [8, 16, 5], v: [40, 80, 5] },
  ];
};

const headStart = quotedTemplate('math.head-start', 'math-rate', [3], () => ['time', 'time', 'place', 'clock'] as const, (r, _level, kind): Problem => {
  const c = r.pick(chases(r)), u = r.int(c.u[0], c.u[1]) * c.u[2], v = r.int(c.v[0], c.v[1]) * c.v[2], h = c.hour ? r.int(1, 3) : r.int(2, 12) * 2, gap = u * h, closer = v - u, t = gap / closer;
  const unit = c.hour ? 'ชั่วโมง' : 'นาที', far = c.hour ? KM : 'เมตร';
  need(closer > 0 && Number.isInteger(t) && t >= 2 && t <= (c.hour ? 5 : 30) && t !== h && (!c.hour || t + h <= 7));
  const pace = (go: string, x: number): string => `${go}${unit}ละ ${n(x)} ${far}`, start = r.int(c.hour ? 5 : 6, c.hour ? 10 : 16) * 60 + (c.hour ? 0 : r.pick([0, 10, 30])), second = start + h * (c.hour ? 60 : 1);
  const open = `${c.first}ออกจาก${c.place}${kind === 'clock' ? ` เวลา ${clock(start)}` : 'ไปก่อน'} ${pace(c.slow, u)}`, steps = [`ก่อน${c.second}ออก ${c.first}ไปได้แล้ว ${n(u)} × ${n(h)} = ${n(gap)} ${far}`, `ทุก 1 ${unit} ระยะห่างลดลง ${n(v)} − ${n(u)} = ${n(closer)} ${far}`, `ตามทันใน ${n(gap)} ÷ ${n(closer)} = ${n(t)} ${unit}หลัง${c.second}ออก`];
  const trap = `ต้องเปลี่ยน ${n(h)} ${unit}ที่ออกก่อนเป็นระยะห่าง ${n(gap)} ${far}ก่อน แล้วหารด้วยผลต่างของความเร็ว`, check = u * (t + h) === v * t, sumTime = gap / (u + v);
  if (kind === 'clock') {
    const per = c.hour ? 60 : 1, value = second + t * per; need(onDial(value));
    return {
      pattern: 'math.head-start-clock', value, show: clock, stem: `${open} ต่อมา${c.second}ออกจากที่เดียวกันเวลา ${clock(second)} ${pace(c.fast, v)} ไปทางเดียวกัน จะตามทันกี่โมง`,
      slips: [
        { value: start + t * per, why: `นับ ${n(t)} ${unit}จากเวลาที่${c.first}ออก ต้องนับจากเวลาที่${c.second}ออก` }, { value: value + h * per, why: `บวก ${n(h)} ${unit}ที่ออกก่อนซ้ำอีกครั้ง` },
        { value: second + sumTime * per, why: `หารด้วยผลรวมของความเร็ว ${n(u + v)} แต่ไปทางเดียวกันต้องลบ` }, { value: second + h * per, why: `คิดว่าใช้เวลาเท่ากับที่ออกก่อนคือ ${n(h)} ${unit}` }, { value: second + (gap / v) * per, why: `หารด้วย ${n(v)} เหมือน${c.first}หยุดรอ` },
        { value: second + 2 * t * per, why: `คิดว่าระยะห่างลดลง${unit}ละ ${n(closer / 2)} ซึ่งเป็นครึ่งหนึ่งของ ${n(closer)}` }, { value: second + (t * per) / 2, why: `ได้ ${n(t)} ${unit}แล้วหารสองอีกครั้ง ทั้งที่ ${n(closer)} คิดครบสองฝ่ายแล้ว` }, { value: second + (gap / u) * per, why: `หารด้วย ${n(u)} ของ${c.first} ต้องหารด้วยผลต่าง ${n(closer)}` },
        ...subSlips(v, u).map((s) => ({ value: second + (gap / s.value) * per, why: `${s.why} แล้วเอาไปหาร ${n(gap)}` })),
      ].filter((s) => Number.isInteger(s.value) && (!c.hour || s.value % 5 === 0) && onDial(s.value) && s.value > second),
      steps: [...steps, `${clock(second)} บวก ${n(t)} ${unit} เป็น ${clock(value)}`], trap, check,
    };
  }
  const told = `${open} อีก ${n(h)} ${unit}ต่อมา ${c.second}ออกจากที่เดียวกัน ${pace(c.fast, v)} ไปทางเดียวกัน`;
  if (kind === 'place') return {
    pattern: 'math.head-start-place', value: v * t, show: inUnit(far), stem: `${told} จะตามทันตรงที่ห่างจาก${c.place}กี่${far}`,
    slips: [
      { value: gap, why: `นี่คือระยะที่${c.first}ไปได้ก่อน${c.second}ออก หลังจากนั้น${c.first}ยังไปต่อ` }, { value: u * t, why: `นี่คือระยะที่${c.first}ไปหลัง${c.second}ออก ลืมระยะ ${n(gap)} ที่ไปก่อน` }, { value: v * (t + h), why: `${c.second}ใช้เวลาแค่ ${n(t)} ${unit} ไม่ใช่ ${n(t + h)}` },
      { value: v * t + gap, why: `บวกระยะ ${n(gap)} ${far}ที่ไปก่อนเข้าไปอีก ทั้งที่รวมอยู่แล้ว` }, { value: v * sumTime, why: `หารด้วยผลรวมของความเร็ว ${n(u + v)} แต่ไปทางเดียวกันต้องลบ` }, { value: v * h, why: `คูณด้วย ${n(h)} ${unit}ซึ่งเป็นเวลาที่${c.first}ออกก่อน` },
    ],
    steps: [...steps, `${c.second}ไปได้ ${n(v)} × ${n(t)} = ${n(v * t)} ${far}`], trap, check,
  };
  const late = r.chance(0.3);
  return {
    pattern: 'math.head-start-time', value: late ? t + h : t, show: inUnit(unit), stem: `${told} ${late ? `${c.first}ออกไปแล้วกี่${unit}จึงถูกตามทัน` : `${c.second}ใช้เวลากี่${unit}จึงตามทัน`}`,
    slips: [
      { value: late ? t : t + h, why: late ? `นี่คือเวลาที่${c.second}ใช้ แต่${c.first}ออกก่อน ${n(h)} ${unit}` : `นับจากตอน${c.first}ออก ${n(h)} + ${n(t)} ต้องนับจากตอน${c.second}ออก` }, { value: sumTime + (late ? h : 0), why: `หารด้วยผลรวมของความเร็ว ${n(u + v)} แต่ไปทางเดียวกันต้องลบ` },
      { value: h, why: `นี่คือเวลาที่${c.first}ออกก่อน ยังไม่ใช่เวลาที่ตามทัน` }, { value: gap / v + (late ? h : 0), why: `หารด้วย ${n(v)} เหมือน${c.first}หยุดรอ` }, { value: t + 2 * h, why: `บวก ${n(h)} ${unit}ที่ออกก่อนซ้ำสองครั้ง` }, { value: Math.abs(t - h), why: `เอา ${n(h)} ไปลบ ${n(t)} ต้องใช้แค่หาระยะห่าง` },
    ],
    steps: late ? [...steps, `นับจากตอน${c.first}ออก ${n(t)} + ${n(h)} = ${n(t + h)} ${unit}`] : steps, trap, check,
  };
}, ['head-start-time', 'head-start-place', 'head-start-clock']);

// ---------------------------------------------------------------- a trip in stretches

interface Trip { who: string; go: readonly [string, string]; speeds: readonly [readonly [number, number, number], readonly [number, number, number]]; rest: string; there: string; most: number }
const trips = (r: Rng): Trip[] => [
  { who: r.pick(NAMES), go: ['ขับรถ', 'ขับรถ'], speeds: [[4, 10, 10], [4, 10, 10]], rest: 'แวะกินข้าว', there: 'ไปต่างจังหวัด', most: 600 },
  { who: r.pick(NAMES), go: ['วิ่ง', 'เดิน'], speeds: [[8, 12, 1], [3, 6, 1]], rest: 'นั่งพัก', there: 'ไปตามทางเลียบคลอง', most: 30 },
  { who: 'รถโดยสารคันหนึ่ง', go: ['วิ่ง', 'วิ่ง'], speeds: [[6, 10, 10], [3, 8, 10]], rest: 'จอดพัก', there: 'ไปต่างจังหวัด', most: 500 },
  { who: r.pick(NAMES), go: ['ขี่จักรยาน', 'ขี่จักรยาน'], speeds: [[6, 12, 2], [4, 10, 2]], rest: 'แวะพัก', there: 'ไปน้ำตก', most: 90 },
  { who: 'รถส่งของคันหนึ่ง', go: ['วิ่ง', 'วิ่ง'], speeds: [[4, 9, 10], [3, 8, 10]], rest: 'จอดลงของ', there: 'ไปส่งของ', most: 500 },
  { who: 'เรือท่องเที่ยวลำหนึ่ง', go: ['แล่น', 'แล่น'], speeds: [[4, 10, 4], [3, 8, 4]], rest: 'จอดให้ดำน้ำ', there: 'ไปเกาะ', most: 200 },
];

/** Trips there and back by one road. The speeds are many, since few pairs give a whole average. */
const RETURNS: readonly { who?: string; go: string; there: string; /** The least and the greatest speed. */ speeds: readonly [number, number]; /** How many times as fast one way can be as the other. */ steep: number; /** Farthest one way, in kilometres, and longest in all, in hours. */ most: number; hours: number }[] = [
  { go: 'ขับรถ', there: 'ไปต่างจังหวัด', speeds: [40, 110], steep: 2, most: 600, hours: 14 }, { who: 'รถโดยสารคันหนึ่ง', go: 'วิ่ง', there: 'ไปต่างจังหวัด', speeds: [40, 100], steep: 1.8, most: 500, hours: 14 }, { go: 'ขี่จักรยาน', there: 'ไปน้ำตก', speeds: [8, 30], steep: 2.5, most: 60, hours: 7 },
  { who: 'รถส่งของคันหนึ่ง', go: 'วิ่ง', there: 'ไปส่งของ', speeds: [30, 90], steep: 2, most: 450, hours: 12 }, { who: 'เรือท่องเที่ยวลำหนึ่ง', go: 'แล่น', there: 'ไปเกาะ', speeds: [15, 48], steep: 2, most: 160, hours: 8 }, { go: 'ขี่มอเตอร์ไซค์', there: 'ไปต่างอำเภอ', speeds: [24, 64], steep: 2.5, most: 200, hours: 8 },
  { who: 'รถไฟขบวนหนึ่ง', go: 'วิ่ง', there: 'ไปอีกจังหวัดหนึ่ง', speeds: [40, 120], steep: 2, most: 600, hours: 14 }, { go: 'เดิน', there: 'ไปตลาด', speeds: [3, 6], steep: 2, most: 8, hours: 4 }, { who: 'รถบรรทุกคันหนึ่ง', go: 'วิ่ง', there: 'ไปท่าเรือ', speeds: [30, 90], steep: 2, most: 400, hours: 14 },
];
const upTo = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);
/** For each of them, the trips whose average is whole: both speeds and the distance, or one speed and the hours of both ways. */
const ROUND = RETURNS.map((w) => {
  const pairs = upTo(...w.speeds).flatMap((a) => upTo(...w.speeds).filter((b) => b !== a && Math.max(a, b) <= w.steep * Math.min(a, b) && Number.isInteger((2 * a * b) / (a + b))).map((b) => ({ a, b, L: lcm(a, b) })));
  const told = pairs.flatMap(({ a, b, L }) => upTo(1, 16).map((k) => ({ a, b, d: (L * k) / 2 })).filter(({ d }) => Number.isInteger(d) && d <= w.most && d / a + d / b <= w.hours));
  const bare = pairs.filter(({ a, b, L }) => L <= 5 * Math.max(a, b)).map(({ a, b, L }) => ({ a, b, d: L }));
  const hours = upTo(...w.speeds).flatMap((a) => upTo(2, 16).flatMap((x) => upTo(2, 16).map((y) => ({ a, b: (a * x) / y, d: (a * x) / 2, sum: (x + y) / 2 })))).filter(({ a, b, d, sum }) => a !== b && Number.isInteger(b) && b >= w.speeds[0] && b <= w.speeds[1] && Math.max(a, b) <= w.steep * Math.min(a, b) && Number.isInteger(d) && d <= w.most && sum <= w.hours && Number.isInteger((2 * d) / sum));
  return { w, told, bare, hours };
});

const speedLegs = quotedTemplate('math.speed-legs', 'math-rate', [3], () => ['two', 'two', 'rest', 'rest', 'back', 'missing'] as const, (r, _level, kind): Problem => {
  const t = r.pick(trips(r)), pace = (i: 0 | 1): number => { const s = t.speeds[i]; return r.int(s[0], s[1]) * s[2]; }, show = inUnit(KMH), trap = 'ความเร็วเฉลี่ยคือระยะทางทั้งหมดหารเวลาทั้งหมด ไม่ใช่เอาความเร็วมาเฉลี่ยกัน';
  if (kind === 'back') {
    const form = r.pick(['bare', 'told', 'told', 'told', 'told', 'hours', 'hours', 'hours', 'hours', 'hours'] as const), { w, [form]: trips } = r.pick(ROUND.filter((s) => s[form].length >= 40 || (form === 'bare' && s.bare.length >= 12))), { a, b, d } = r.pick(trips), told = form === 'told', x = d / a, y = d / b, v = b, mean = (2 * d) / (x + y); need(Number.isInteger(2 * x) && Number.isInteger(2 * y));
    if (form === 'hours') return {
      pattern: 'math.speed-legs-back', value: mean, show, stem: `${w.who ?? r.pick(NAMES)}${w.go}${w.there} ขาไปใช้ความเร็ว ${n(a)} ${KMH} ถึงในเวลา ${span(x * 60)} ขากลับใช้ทางเดิม แต่ใช้เวลา ${span(y * 60)} ความเร็วเฉลี่ยทั้งไปและกลับกี่${KMH}`,
      slips: [
        { value: (a + v) / 2, why: `หาขากลับได้ ${n(v)} แล้วเอา ${n(a)} กับ ${n(v)} มาหารสอง แต่สองขาใช้เวลาไม่เท่ากัน` }, { value: v, why: `นี่คือความเร็วของขากลับ ${n(d)} ÷ ${n(y)} เท่านั้น` }, { value: a, why: `นี่คือความเร็วของขาไปที่โจทย์บอกมาแล้ว` },
        { value: mean / 2, why: `ใช้ระยะทางขาเดียว ${n(d)} ${KM} แต่ไปกลับต้องเป็น ${n(2 * d)} ${KM}` }, { value: (2 * d) / Math.max(x, y), why: `หารด้วย ${n(Math.max(x, y))} ชั่วโมงของขาเดียว ต้องหารด้วย ${n(x + y)} ชั่วโมง` }, { value: a * x / 2, why: `เอา ${n(d)} ${KM}หาร 2 ขา ต้องหารด้วยเวลารวม ${n(x + y)} ชั่วโมง` }, { value: Math.abs(a - v), why: `เอา ${n(Math.max(a, v))} ลบ ${n(Math.min(a, v))} ได้แค่ส่วนต่าง` },
      ],
      steps: [`ขาไปได้ ${n(a)} × ${n(x)} = ${n(d)} ${KM} ขากลับก็ ${n(d)} ${KM}`, `ระยะทางรวม ${n(2 * d)} ${KM} เวลารวม ${n(x)} + ${n(y)} = ${n(x + y)} ชั่วโมง`, `เฉลี่ย ${n(2 * d)} ÷ ${n(x + y)} = ${n(mean)} ${KMH}`], trap, check: close(mean * x + mean * y, 2 * a * x),
    };
    return {
      pattern: 'math.speed-legs-back', value: mean, show, stem: `${w.who ?? r.pick(NAMES)}${w.go}${w.there}${told ? ` ระยะทางเที่ยวละ ${n(d)} ${KM}` : ''} ขาไปใช้ความเร็ว ${n(a)} ${KMH} ขากลับใช้ทางเดิมด้วยความเร็ว ${n(b)} ${KMH} ความเร็วเฉลี่ยทั้งไปและกลับกี่${KMH}`,
      slips: [
        { value: (a + b) / 2, why: `เอา ${n(a)} กับ ${n(b)} มาหารสอง แต่ขาที่ช้ากว่าใช้เวลานานกว่า` }, { value: mean / 2, why: `ใช้ระยะทางขาเดียว ${n(d)} ${KM} แต่ไปกลับต้องเป็น ${n(2 * d)} ${KM}` }, { value: Math.min(a, b), why: 'นี่คือความเร็วของขาที่ช้ากว่าเท่านั้น' }, { value: Math.max(a, b), why: 'นี่คือความเร็วของขาที่เร็วกว่าเท่านั้น' },
        { value: a + b, why: `เอา ${n(a)} บวก ${n(b)} ความเร็วเฉลี่ยต้องอยู่ระหว่างสองค่านี้` }, { value: Math.abs(a - b), why: `เอา ${n(Math.max(a, b))} ลบ ${n(Math.min(a, b))} ได้แค่ส่วนต่าง` }, { value: mean * 2 - Math.min(a, b), why: `คิดว่า ${n(mean)} อยู่ตรงกลางระหว่าง ${n(Math.min(a, b))} กับอีกขา แต่สองขาใช้เวลาไม่เท่ากัน` }, { value: (2 * d) / (x + y + 1), why: `นับเวลารวมเป็น ${n(x + y + 1)} ชั่วโมง แต่ ${n(x)} + ${n(y)} = ${n(x + y)}` },
      ],
      steps: [told ? `ไปใช้ ${n(d)} ÷ ${n(a)} = ${n(x)} ชั่วโมง กลับใช้ ${n(d)} ÷ ${n(b)} = ${n(y)} ชั่วโมง` : `สมมติทางยาว ${n(d)} ${KM} เพราะทั้ง ${n(a)} และ ${n(b)} หารลงตัว ไปใช้ ${n(x)} ชั่วโมง กลับใช้ ${n(y)} ชั่วโมง`, `ระยะทางรวม ${n(2 * d)} ${KM} เวลารวม ${n(x + y)} ชั่วโมง`, `เฉลี่ย ${n(2 * d)} ÷ ${n(x + y)} = ${n(mean)} ${KMH}`], trap, check: close((2 * a * b) / (a + b), mean),
    };
  }
  const a = pace(0), b = pace(1);
  need(a !== b);
  const x = r.int(1, 4), y = r.int(1, 4), p = a * x, q = b * y, total = p + q, hours = x + y;
  need(total <= t.most);
  // Each stretch gives two of distance, speed and hours; its step finds the third.
  const leg = (i: 0 | 1, name: string, v: number, h: number): { text: string; step: string } => r.pick([
    { text: `${t.go[i]} ${n(v * h)} ${KM}ใน ${n(h)} ชั่วโมง`, step: `${name}ได้ ${n(v * h)} ${KM} ใช้ ${n(h)} ชั่วโมง` },
    { text: `${t.go[i]}ด้วยความเร็ว ${n(v)} ${KMH} นาน ${n(h)} ชั่วโมง`, step: `${name}ใช้ ${n(h)} ชั่วโมง ได้ ${n(v)} × ${n(h)} = ${n(v * h)} ${KM}` },
    { text: `${t.go[i]}ด้วยความเร็ว ${n(v)} ${KMH} เป็นระยะทาง ${n(v * h)} ${KM}`, step: `${name}ได้ ${n(v * h)} ${KM} ใช้ ${n(v * h)} ÷ ${n(v)} = ${n(h)} ชั่วโมง` },
  ]);
  const one = leg(0, 'ช่วงแรก', a, x), two = leg(1, 'ช่วงหลัง', b, y);
  const middle = (a + b) / 2;
  if (kind === 'two') { const mean = total / hours; need(Number.isInteger(mean)); return {
    pattern: 'math.speed-legs-average', value: mean, show, stem: `${t.who}${t.there}สองช่วง ช่วงแรก${one.text} ช่วงหลัง${two.text} ความเร็วเฉลี่ยตลอดทางกี่${KMH}`,
    slips: [
      { value: middle, why: `เอาความเร็ว ${n(a)} กับ ${n(b)} มาหารสอง แต่สองช่วงใช้เวลาไม่เท่ากัน` },
      ...(x === y ? [{ value: (2 * a * b) / (a + b), why: `คิดเหมือนสองช่วงยาวเท่ากัน แต่ที่เท่ากันคือเวลา ช่วงละ ${n(x)} ชั่วโมง` }] : []),
      { value: total / 2, why: `หารด้วยจำนวนช่วง 2 ต้องหารด้วยเวลารวม ${n(hours)} ชั่วโมง` }, { value: (a * y + b * x) / hours, why: `สลับเวลา เอา ${n(a)} ไปคูณ ${n(y)} และ ${n(b)} ไปคูณ ${n(x)} ชั่วโมง` }, { value: a + b, why: `เอา ${n(a)} บวก ${n(b)} ความเร็วเฉลี่ยต้องอยู่ระหว่างสองค่านี้` }, { value: total / Math.max(x, y), why: `หารด้วยเวลาของช่วงเดียว เวลารวมคือ ${n(hours)} ชั่วโมง` }, { value: Math.min(a, b), why: 'นี่คือความเร็วของช่วงที่ช้ากว่าเท่านั้น' }, { value: Math.max(a, b), why: 'นี่คือความเร็วของช่วงที่เร็วกว่าเท่านั้น' },
      { value: Math.abs(a - b), why: `เอา ${n(a)} กับ ${n(b)} มาลบกัน ได้แค่ส่วนต่าง` }, { value: total / (hours + 1), why: `หารด้วย ${n(hours + 1)} แต่เวลารวมคือ ${n(hours)} ชั่วโมง` }, { value: total / (hours - 1), why: `หารด้วย ${n(hours - 1)} แต่เวลารวมคือ ${n(hours)} ชั่วโมง` },
    ],
    steps: [one.step, two.step, `รวม ${n(p)} + ${n(q)} = ${n(total)} ${KM} ใน ${n(hours)} ชั่วโมง`, `เฉลี่ย ${n(total)} ÷ ${n(hours)} = ${n(mean)} ${KMH}`], trap, check: close((a - mean) * x, (mean - b) * y),
  }; }
  if (kind === 'rest') {
    const rest = r.pick(t.rest === 'แวะกินข้าว' ? [30, 60, 60] : [30, 60, 60, 120]), all = hours + rest / 60, mean = total / all; need(Number.isInteger(mean) && mean < Math.max(a, b) && rest < hours * 60);
    return {
      pattern: 'math.speed-legs-rest', value: mean, show, stem: `${t.who}${t.there} ช่วงแรก${one.text} แล้ว${t.rest} ${span(rest)} จากนั้น${two.text} ถ้านับเวลาพักด้วย ความเร็วเฉลี่ยตลอดทางกี่${KMH}`,
      slips: [
        { value: total / hours, why: `ลืมนับเวลาพัก ${span(rest)} โจทย์บอกให้นับด้วย` }, { value: middle, why: `เอาความเร็ว ${n(a)} กับ ${n(b)} มาหารสอง` }, { value: (a + b) / 3, why: `เอา ${n(a)} กับ ${n(b)} มาบวกแล้วหาร 3 ต้องใช้ระยะทางรวมหารเวลารวม` }, { value: total / (all + rest / 60), why: `นับเวลาพัก ${span(rest)} สองครั้ง` }, { value: Math.min(a, b), why: 'นี่คือความเร็วของช่วงที่ช้ากว่าเท่านั้น' }, { value: total / 2, why: `หารด้วยจำนวนช่วง 2 ต้องหารด้วยเวลารวม ${n(all)} ชั่วโมง` }, { value: Math.max(a, b), why: 'นี่คือความเร็วของช่วงที่เร็วกว่าเท่านั้น' }, { value: a + b, why: `เอา ${n(a)} กับ ${n(b)} มาบวกกัน ความเร็วเฉลี่ยต้องไม่เกินช่วงที่เร็วที่สุด` }, { value: p / all, why: `ใช้ระยะทางช่วงแรก ${n(p)} ${KM}อย่างเดียว ต้องรวม ${n(total)} ${KM}` }, { value: q / all, why: `ใช้ระยะทางช่วงหลัง ${n(q)} ${KM}อย่างเดียว ต้องรวม ${n(total)} ${KM}` }, { value: total / (all + 1), why: `หารด้วย ${n(all + 1)} แต่เวลารวมคือ ${n(all)} ชั่วโมง` },
      ],
      steps: [one.step, two.step, `เวลารวม ${n(x)} + ${n(rest / 60)} + ${n(y)} = ${n(all)} ชั่วโมง ระยะทางรวม ${n(total)} ${KM}`, `เฉลี่ย ${n(total)} ÷ ${n(all)} = ${n(mean)} ${KMH}`], trap: 'โจทย์ให้นับเวลาพัก เวลารวมจึงต้องบวกเวลาพักด้วย', check: close(mean * all, a * x + b * y),
    };
  }
  const mean = total / hours; need(Number.isInteger(mean) && x + y >= 3);
  return {
    pattern: 'math.speed-legs-missing', value: b, show, stem: `${t.who}ต้อง${t.there}เป็นระยะทาง ${n(total)} ${KM} ให้ได้ความเร็วเฉลี่ยตลอดทาง ${n(mean)} ${KMH} ช่วงแรก${one.text} ช่วงที่เหลือต้องใช้ความเร็วกี่${KMH}`,
    slips: [
      { value: 2 * mean - a, why: `คิดเหมือนสองช่วงใช้เวลาเท่ากัน แต่ช่วงแรก ${n(x)} ชั่วโมง ช่วงหลัง ${n(y)} ชั่วโมง` }, { value: mean, why: `นี่คือความเร็วเฉลี่ยทั้งทาง แต่ช่วงแรกไม่ได้ไป ${n(mean)}` }, { value: q / hours, why: `หารด้วยเวลาทั้งหมด ${n(hours)} ชั่วโมง แต่เหลือเวลาแค่ ${n(y)} ชั่วโมง` }, { value: total / y, why: `ใช้ระยะทางทั้งหมด แต่เหลือแค่ ${n(q)} ${KM}` }, { value: a, why: 'นี่คือความเร็วของช่วงแรก' }, { value: q / x, why: `หารด้วยเวลาของช่วงแรก ${n(x)} ชั่วโมง` },
    ],
    steps: [`ต้องใช้เวลาทั้งหมด ${n(total)} ÷ ${n(mean)} = ${n(hours)} ชั่วโมง`, one.step, `เหลือทาง ${n(q)} ${KM} เหลือเวลา ${n(hours)} − ${n(x)} = ${n(y)} ชั่วโมง`, `ต้องใช้ความเร็ว ${n(q)} ÷ ${n(y)} = ${n(b)} ${KMH}`], trap: 'คิดระยะทางที่เหลือกับเวลาที่เหลือ ไม่ใช่เอาความเร็วมาเฉลี่ยกลับ', check: close((p + b * y) / (x + y), mean),
  };
}, ['speed-legs-average', 'speed-legs-rest', 'speed-legs-back', 'speed-legs-missing']);

// ---------------------------------------------------------------- more means more, or more means less

interface Scale { a: readonly [number, number, number]; per: readonly [number, number, number]; ua: string; ub: string; what: string; then: string; say: (a: string, b: string, c: string) => string; extra?: (a: string, b: string, c: string) => string }
const directs: readonly Scale[] = [
  { a: [2, 9, 1], per: [7, 20, 5], ua: 'กิโลกรัม', ub: 'บาท', what: 'น้ำหนัก', then: 'ราคา', say: (a, b, c) => `ซื้อข้าวสาร ${a} กิโลกรัม จ่าย ${b} บาท ถ้าซื้อ ${c} กิโลกรัมต้องจ่ายกี่บาท`, extra: (a, b, c) => `ซื้อข้าวสาร ${a} กิโลกรัม จ่าย ${b} บาท ถ้าซื้อ ${c} กิโลกรัมต้องจ่ายเพิ่มจากเดิมกี่บาท` },
  { a: [2, 12, 1], per: [8, 20, 1], ua: 'ลิตร', ub: 'กิโลเมตร', what: 'น้ำมัน', then: 'ระยะทาง', say: (a, b, c) => `รถคันหนึ่งใช้น้ำมัน ${a} ลิตร วิ่งได้ ${b} กิโลเมตร ถ้ามีน้ำมัน ${c} ลิตรจะวิ่งได้กี่กิโลเมตร`, extra: (a, b, c) => `รถคันหนึ่งใช้น้ำมัน ${a} ลิตร วิ่งได้ ${b} กิโลเมตร ถ้ามีน้ำมัน ${c} ลิตรจะวิ่งได้ไกลกว่าเดิมกี่กิโลเมตร` },
  { a: [2, 9, 1], per: [3, 15, 1], ua: 'นาที', ub: 'แผ่น', what: 'เวลา', then: 'จำนวนแผ่น', say: (a, b, c) => `เครื่องพิมพ์พิมพ์เอกสารได้ ${b} แผ่นใน ${a} นาที ถ้าพิมพ์ ${c} นาทีจะได้กี่แผ่น` },
  { a: [2, 10, 1], per: [3, 12, 10], ua: 'ก้อน', ub: 'กรัม', what: 'จำนวนก้อน', then: 'แป้งที่ใช้', say: (a, b, c) => `ทำขนมปัง ${a} ก้อนใช้แป้ง ${b} กรัม ถ้าทำ ${c} ก้อนต้องใช้แป้งกี่กรัม`, extra: (a, b, c) => `ทำขนมปัง ${a} ก้อนใช้แป้ง ${b} กรัม ถ้าทำ ${c} ก้อนต้องใช้แป้งเพิ่มจากเดิมกี่กรัม` },
  { a: [2, 8, 1], per: [35, 60, 10], ua: 'วัน', ub: 'บาท', what: 'จำนวนวัน', then: 'ค่าจ้าง', say: (a, b, c) => `ทำงาน ${a} วัน ได้ค่าจ้างรวม ${b} บาท ถ้าทำงาน ${c} วันจะได้ค่าจ้างรวมกี่บาท`, extra: (a, b, c) => `ทำงาน ${a} วัน ได้ค่าจ้างรวม ${b} บาท ถ้าทำงาน ${c} วันจะได้ค่าจ้างรวมมากกว่าเดิมกี่บาท` },
  { a: [2, 9, 1], per: [4, 25, 1], ua: 'เซนติเมตร', ub: 'กิโลเมตร', what: 'ระยะในแผนที่', then: 'ระยะทางจริง', say: (a, b, c) => `ในแผนที่ ระยะ ${a} เซนติเมตรแทนระยะทางจริง ${b} กิโลเมตร ถ้าวัดได้ ${c} เซนติเมตร ระยะทางจริงกี่กิโลเมตร` },
  { a: [2, 12, 1], per: [3, 9, 1], ua: 'ถุง', ub: 'ตารางเมตร', what: 'จำนวนถุง', then: 'พื้นที่', say: (a, b, c) => `ปูน ${a} ถุงปูพื้นได้ ${b} ตารางเมตร ถ้ามีปูน ${c} ถุงจะปูพื้นได้กี่ตารางเมตร`, extra: (a, b, c) => `ปูน ${a} ถุงปูพื้นได้ ${b} ตารางเมตร ถ้ามีปูน ${c} ถุงจะปูพื้นได้มากกว่าเดิมกี่ตารางเมตร` },
];
const inverses: readonly Scale[] = [
  { a: [4, 30, 1], per: [4, 30, 1], ua: 'คน', ub: 'วัน', what: 'จำนวนคน', then: 'จำนวนวัน', say: (a, b, c) => `อาหารแห้งที่เตรียมไว้พอสำหรับ ${a} คนกินได้ ${b} วัน ถ้ามี ${c} คนจะกินได้กี่วัน`, extra: (a, b, c) => `อาหารแห้งที่เตรียมไว้พอสำหรับ ${a} คนกินได้ ${b} วัน ถ้ามี ${c} คนอาหารจะหมดเร็วขึ้นกี่วัน` },
  { a: [2, 12, 1], per: [2, 24, 1], ua: 'ก๊อก', ub: 'ชั่วโมง', what: 'จำนวนก๊อก', then: 'เวลา', say: (a, b, c) => `เปิดน้ำ ${a} ก๊อกเต็มบ่อใน ${b} ชั่วโมง ถ้าเปิด ${c} ก๊อกที่น้ำไหลแรงเท่ากันจะเต็มในกี่ชั่วโมง`, extra: (a, b, c) => `เปิดน้ำ ${a} ก๊อกเต็มบ่อใน ${b} ชั่วโมง ถ้าเปิด ${c} ก๊อกที่น้ำไหลแรงเท่ากันจะเต็มเร็วขึ้นกี่ชั่วโมง` },
  { a: [8, 24, 5], per: [2, 9, 1], ua: 'กิโลเมตรต่อชั่วโมง', ub: 'ชั่วโมง', what: 'ความเร็ว', then: 'เวลา', say: (a, b, c) => `ขับรถด้วยความเร็ว ${a} กิโลเมตรต่อชั่วโมง ถึงที่หมายใน ${b} ชั่วโมง ถ้าใช้ความเร็ว ${c} กิโลเมตรต่อชั่วโมงจะถึงในกี่ชั่วโมง` },
  { a: [2, 12, 1], per: [4, 30, 1], ua: 'ตัน', ub: 'เที่ยว', what: 'น้ำหนักต่อเที่ยว', then: 'จำนวนเที่ยว', say: (a, b, c) => `รถที่บรรทุกเที่ยวละ ${a} ตันต้องขนทรายกองหนึ่ง ${b} เที่ยว ถ้าใช้รถที่บรรทุกเที่ยวละ ${c} ตันต้องขนกี่เที่ยว`, extra: (a, b, c) => `รถที่บรรทุกเที่ยวละ ${a} ตันต้องขนทรายกองหนึ่ง ${b} เที่ยว ถ้าใช้รถที่บรรทุกเที่ยวละ ${c} ตันจะขนน้อยลงกี่เที่ยว` },
  { a: [5, 40, 1], per: [4, 30, 1], ua: 'หน้า', ub: 'วัน', what: 'จำนวนหน้าต่อวัน', then: 'จำนวนวัน', say: (a, b, c) => `อ่านหนังสือวันละ ${a} หน้าจะจบใน ${b} วัน ถ้าอ่านวันละ ${c} หน้าจะจบในกี่วัน`, extra: (a, b, c) => `อ่านหนังสือวันละ ${a} หน้าจะจบใน ${b} วัน ถ้าอ่านวันละ ${c} หน้าจะจบเร็วขึ้นกี่วัน` },
  { a: [2, 12, 1], per: [3, 24, 1], ua: 'เครื่อง', ub: 'ชั่วโมง', what: 'จำนวนเครื่อง', then: 'เวลา', say: (a, b, c) => `เครื่องจักร ${a} เครื่องผลิตของครบตามสั่งใน ${b} ชั่วโมง ถ้าใช้ ${c} เครื่องจะครบในกี่ชั่วโมง`, extra: (a, b, c) => `เครื่องจักร ${a} เครื่องผลิตของครบตามสั่งใน ${b} ชั่วโมง ถ้าใช้ ${c} เครื่องจะครบเร็วขึ้นกี่ชั่วโมง` },
  { a: [5, 40, 1], per: [5, 40, 1], ua: 'ต้น', ub: 'แถว', what: 'จำนวนต้นต่อแถว', then: 'จำนวนแถว', say: (a, b, c) => `ปลูกต้นไม้แถวละ ${a} ต้นได้ ${b} แถวพอดี ถ้าปลูกแถวละ ${c} ต้นจะได้กี่แถว`, extra: (a, b, c) => `ปลูกต้นไม้แถวละ ${a} ต้นได้ ${b} แถวพอดี ถ้าปลูกแถวละ ${c} ต้นจะได้น้อยลงกี่แถว` },
];
interface Triple { w: string; d: string; q: string; /** What one does in one day or hour. */ rates: readonly number[]; say: (w: string, d: string, q: string) => string; if: (w: string, d: string) => string; askQ: string; need: (w: string, q: string) => string; askD: string }
const triples: readonly Triple[] = [
  { w: 'คน', d: 'วัน', q: 'ตารางเมตร', rates: [4, 5, 6, 8, 10, 12], say: (w, d, q) => `คนงาน ${w} คนทำงาน ${d} วัน ปูพื้นได้รวม ${q} ตารางเมตร`, if: (w, d) => `คนงาน ${w} คนทำงาน ${d} วัน`, askQ: 'จะปูพื้นได้รวมกี่ตารางเมตร', need: (w, q) => `คนงาน ${w} คนจะปูพื้น ${q} ตารางเมตร`, askD: 'ต้องใช้กี่วัน' },
  { w: 'คน', d: 'วัน', q: 'ตัว', rates: [3, 4, 5, 6, 8, 10], say: (w, d, q) => `ช่างเย็บผ้า ${w} คนทำงาน ${d} วัน เย็บเสื้อได้รวม ${q} ตัว`, if: (w, d) => `ช่าง ${w} คนทำงาน ${d} วัน`, askQ: 'จะเย็บเสื้อได้รวมกี่ตัว', need: (w, q) => `ช่าง ${w} คนจะเย็บเสื้อ ${q} ตัว`, askD: 'ต้องใช้กี่วัน' },
  { w: 'เครื่อง', d: 'ชั่วโมง', q: 'ขวด', rates: [100, 150, 200, 250, 300, 400, 500], say: (w, d, q) => `เครื่องบรรจุ ${w} เครื่องทำงาน ${d} ชั่วโมง ได้น้ำดื่มรวม ${q} ขวด`, if: (w, d) => `เครื่องบรรจุ ${w} เครื่องทำงาน ${d} ชั่วโมง`, askQ: 'จะได้น้ำดื่มรวมกี่ขวด', need: (w, q) => `เครื่องบรรจุ ${w} เครื่องจะผลิตน้ำดื่ม ${q} ขวด`, askD: 'ต้องใช้กี่ชั่วโมง' },
  { w: 'คน', d: 'วัน', q: 'กิโลกรัม', rates: [40, 50, 60, 70, 80, 100], say: (w, d, q) => `ชาวสวน ${w} คนทำงาน ${d} วัน เก็บลำไยได้รวม ${q} กิโลกรัม`, if: (w, d) => `ชาวสวน ${w} คนทำงาน ${d} วัน`, askQ: 'จะเก็บลำไยได้รวมกี่กิโลกรัม', need: (w, q) => `ชาวสวน ${w} คนจะเก็บลำไย ${q} กิโลกรัม`, askD: 'ต้องใช้กี่วัน' },
  { w: 'คน', d: 'ชั่วโมง', q: 'หน้า', rates: [4, 5, 6, 8, 10], say: (w, d, q) => `พนักงาน ${w} คนทำงาน ${d} ชั่วโมง พิมพ์เอกสารได้รวม ${q} หน้า`, if: (w, d) => `พนักงาน ${w} คนทำงาน ${d} ชั่วโมง`, askQ: 'จะพิมพ์เอกสารได้รวมกี่หน้า', need: (w, q) => `พนักงาน ${w} คนจะพิมพ์เอกสาร ${q} หน้า`, askD: 'ต้องใช้กี่ชั่วโมง' },
  { w: 'คน', d: 'วัน', q: 'เมตร', rates: [2, 3, 4, 5, 6], say: (w, d, q) => `คนงาน ${w} คนทำงาน ${d} วัน สร้างรั้วได้รวม ${q} เมตร`, if: (w, d) => `คนงาน ${w} คนทำงาน ${d} วัน`, askQ: 'จะสร้างรั้วได้รวมกี่เมตร', need: (w, q) => `คนงาน ${w} คนจะสร้างรั้ว ${q} เมตร`, askD: 'ต้องใช้กี่วัน' },
];

const proportion = quotedTemplate('math.proportion', 'math-rate', [1, 2], (level) => (level === 1 ? (['direct', 'inverse'] as const) : (['direct', 'inverse', 'three', 'three'] as const)), (r, level, kind): Problem => {
  if (kind === 'three') {
    const s = r.pick(triples), w = r.int(2, 9), d = r.int(2, 9), rate = r.pick(s.rates), w2 = r.int(2, 12), d2 = r.int(2, 12), q = rate * w * d, q2 = rate * w2 * d2;
    need(w !== w2 && d !== d2 && Number.isInteger(q) && Number.isInteger(q2) && q !== q2 && q <= 20_000 && q2 <= 20_000 && weight(q) <= 3 && weight(q2) <= 3);
    const told = s.say(n(w), n(d), n(q)), one = `${n(w)} ${s.w} ${n(d)} ${s.d}ได้ ${n(q)} ${s.q} ดังนั้น 1 ${s.w} 1 ${s.d}ได้ ${n(q)} ÷ ${n(w * d)} = ${n(rate)} ${s.q}`;
    if (r.chance(0.5)) return {
      pattern: 'math.proportion-three', value: q2, show: inUnit(s.q), stem: `${told} ถ้า${s.if(n(w2), n(d2))} ${s.askQ}`,
      slips: [
        { value: (q * w2) / w, why: `เทียบแค่จำนวน${s.w} ลืมว่าจำนวน${s.d}เปลี่ยนจาก ${n(d)} เป็น ${n(d2)}` }, { value: (q * d2) / d, why: `เทียบแค่จำนวน${s.d} ลืมว่าจำนวน${s.w}เปลี่ยนจาก ${n(w)} เป็น ${n(w2)}` }, { value: (q * w * d2) / (w2 * d), why: `กลับด้านจำนวน${s.w} เอา ${n(w)}/${n(w2)} ไปคูณ ต้องเป็น ${n(w2)}/${n(w)}` },
        { value: (q * w2 * d) / (w * d2), why: `กลับด้านจำนวน${s.d} เอา ${n(d)}/${n(d2)} ไปคูณ ต้องเป็น ${n(d2)}/${n(d)}` }, { value: q, why: `คิดว่าได้ ${n(q)} ${s.q}เท่าเดิม แต่จำนวน${s.w}และ${s.d}เปลี่ยนไปแล้ว` },
      ],
      steps: [one, `${n(w2)} ${s.w} ${n(d2)} ${s.d}ได้ ${n(rate)} × ${n(w2)} × ${n(d2)} = ${n(q2)} ${s.q}`], trap: `เปลี่ยนทั้งจำนวน${s.w}และจำนวน${s.d} ต้องใช้ทั้งสองอย่าง`, check: close((q2 / q) * ((w * d) / (w2 * d2)), 1),
    };
    return {
      pattern: 'math.proportion-three', value: d2, show: inUnit(s.d), stem: `${told} ถ้า${s.need(n(w2), n(q2))} ${s.askD}`,
      slips: [
        { value: (d * q2) / q, why: `เทียบแค่ปริมาณงาน ลืมว่าจำนวน${s.w}เปลี่ยนจาก ${n(w)} เป็น ${n(w2)}` }, { value: (d * w) / w2, why: `เทียบแค่จำนวน${s.w} ลืมว่างานเปลี่ยนจาก ${n(q)} เป็น ${n(q2)} ${s.q}` }, { value: (d * q2 * w2) / (q * w), why: `กลับด้านจำนวน${s.w} จาก ${n(w)} เป็น ${n(w2)} ${s.w} ${w2 > w ? 'มากขึ้นต้องใช้เวลาน้อยลง' : 'น้อยลงต้องใช้เวลามากขึ้น'}` },
        { value: (d * q * w) / (q2 * w2), why: `กลับด้านปริมาณงาน จาก ${n(q)} เป็น ${n(q2)} ${s.q} งาน${q2 > q ? 'มากขึ้นต้องใช้เวลามากขึ้น' : 'น้อยลงต้องใช้เวลาน้อยลง'}` }, { value: d, why: `คิดว่าใช้ ${n(d)} ${s.d}เท่าเดิม แต่งานเปลี่ยนเป็น ${n(q2)} ${s.q}แล้ว` },
      ],
      steps: [one, `${n(w2)} ${s.w}ได้${s.d}ละ ${n(rate)} × ${n(w2)} = ${n(rate * w2)} ${s.q}`, `ต้องใช้ ${n(q2)} ÷ ${n(rate * w2)} = ${n(d2)} ${s.d}`], trap: `ดูทีละอย่าง งานมากขึ้นใช้เวลามากขึ้น แต่${s.w}มากขึ้นใช้เวลาน้อยลง`, check: close(w2 * d2 * rate, q2),
    };
  }
  const s = r.pick(kind === 'direct' ? directs : inverses), draw = (x: readonly [number, number, number]): number => r.int(x[0], x[1]) * x[2], a = draw(s.a), c = draw(s.a) * (kind === 'direct' && level === 2 ? r.pick([1, 2]) : 1), show = inUnit(s.ub);
  need(a !== c);
  if (kind === 'direct') {
    const per = draw(s.per), b = a * per, whole = c * per, extra = level === 2 && c > a && r.chance(0.5) ? s.extra : undefined, value = extra ? whole - b : whole;
    need(level === 2 || c % a !== 0 || r.chance(0.5));
    return {
      pattern: 'math.proportion-direct', value, show, stem: (extra ?? s.say)(n(a), n(b), n(c)),
      slips: [
        { value: (a * b) / c, why: `กลับด้าน ${s.what}${c > a ? 'เพิ่ม' : 'ลด'}จาก ${n(a)} เป็น ${n(c)} ${s.then}ต้อง${c > a ? 'มากขึ้น' : 'น้อยลง'}ตาม` }, ...(extra ? [{ value: whole, why: `นี่คือจำนวนทั้งหมด ยังไม่ได้ลบของเดิม ${n(b)} ${s.ub}` }] : [{ value: Math.abs(whole - b), why: `นี่คือส่วนที่ต่างจากเดิม ยังไม่ใช่ทั้งหมดของ ${n(c)} ${s.ua}` }]),
        { value: Math.abs(c - a) >= whole / 20 ? b + c - a : 0, why: `เอา ${n(b)} ${c > a ? 'บวก' : 'ลบ'} ${n(Math.abs(c - a))} ตรง ๆ แต่ 1 ${s.ua}คือ ${n(per)} ${s.ub}` }, { value: b, why: `นี่คือจำนวนเดิมของ ${n(a)} ${s.ua}` }, { value: value + per, why: `คิดของ ${n(c + 1)} ${s.ua} แต่โจทย์ถาม ${n(c)} ${s.ua}` }, { value: value - per, why: `คิดของ ${n(c - 1)} ${s.ua} แต่โจทย์ถาม ${n(c)} ${s.ua}` },
      ],
      steps: [`1 ${s.ua}คือ ${n(b)} ÷ ${n(a)} = ${n(per)} ${s.ub}`, `${n(c)} ${s.ua}คือ ${n(per)} × ${n(c)} = ${n(whole)} ${s.ub}`, ...(extra ? [`ต่างจากเดิม ${n(whole)} − ${n(b)} = ${n(value)} ${s.ub}`] : [])], trap: `${s.what}${c > a ? 'มากขึ้น' : 'น้อยลง'} ${s.then}ก็${c > a ? 'มากขึ้น' : 'น้อยลง'}ตาม หา 1 ${s.ua}ก่อนแล้วจึงคูณ`, check: close(value + (extra ? b : 0), (b * c) / a),
    };
  }
  const b = draw(s.per), all = a * b, then = all / c, extra = level === 2 && c > a && r.chance(0.5) ? s.extra : undefined, value = extra ? b - then : then;
  need(Number.isInteger(then) && then !== b && b !== c && then >= 2 && Math.max(a, c) <= 4 * Math.min(a, c));
  return {
    pattern: 'math.proportion-inverse', value, show, stem: (extra ?? s.say)(n(a), n(b), n(c)),
    slips: [
      { value: Math.abs((b * c) / a - (extra ? b : 0)), why: `คิดว่า${s.what}${c > a ? 'เพิ่ม' : 'ลด'}จาก ${n(a)} เป็น ${n(c)} แล้ว${s.then}${c > a ? 'มากขึ้น' : 'น้อยลง'}ตาม แต่เรื่องนี้กลับกัน` }, ...(extra ? [{ value: then, why: `นี่คือ${s.then}ใหม่ โจทย์ถามว่าต่างจากเดิมเท่าไร` }, { value: b, why: `นี่คือ${s.then}เดิม` }] : [{ value: Math.abs(b - then), why: `นี่คือส่วนที่ต่างจากเดิม โจทย์ถาม${s.then}ทั้งหมด` }]),
      { value: b - (c - a) <= 2 * b ? b - (c - a) : 0, why: `เอาจำนวนที่เปลี่ยน ${n(Math.abs(c - a))} ไปบวกลบกับ${s.then}ตรง ๆ` }, { value: extra ? c - a : b, why: extra ? `นี่คือส่วนที่เพิ่มของ${s.what} ${n(c)} − ${n(a)} ไม่ใช่${s.then}` : `คิดว่า${s.then}ยังเป็น ${n(b)} เท่าเดิม แต่${s.what}เปลี่ยนเป็น ${n(c)} แล้ว` }, ...(c > a ? [{ value: b / 2, why: `ลด ${n(b)} ลงครึ่งหนึ่ง แต่${s.what} ${n(c)} ไม่ใช่ 2 เท่าของ ${n(a)}` }] : [{ value: 2 * b, why: `เพิ่ม ${n(b)} เป็น 2 เท่า แต่${s.what} ${n(c)} ไม่ใช่ครึ่งหนึ่งของ ${n(a)}` }]),
      ...[c + 1, c - 1].filter((k) => k > 0).map((k) => ({ value: extra ? b - all / k : all / k, why: `หารด้วย ${n(k)} แต่โจทย์เปลี่ยนเป็น ${n(c)} ${s.ua}` })),
    ].filter((x) => c !== 2 * a && a !== 2 * c || !/^(?:ลด|เพิ่ม) \d/.test(x.why)),
    steps: [`ของทั้งหมดเท่าเดิม คือ ${n(a)} × ${n(b)} = ${n(all)}`, `แบ่งด้วย ${n(c)} ได้ ${n(all)} ÷ ${n(c)} = ${n(then)} ${s.ub}`, ...(extra ? [`ต่างจากเดิม ${n(b)} − ${n(then)} = ${n(value)} ${s.ub}`] : [])], trap: `${s.what}${c > a ? 'มากขึ้น' : 'น้อยลง'}แต่${s.then}${c > a ? 'น้อยลง' : 'มากขึ้น'} ต้องคูณกันก่อนแล้วจึงหาร`, check: close((extra ? b - value : value) / b, a / c),
  };
}, ['proportion-direct', 'proportion-inverse', 'proportion-three']);

// ---------------------------------------------------------------- one fills, one empties

/** `alone`: the least and the greatest believable time for one pipe alone. `longest`: the longest believable time for all that are open together. */
const tanks: readonly { tank: string; thing: string; fill: string; drain: string; unit: 'ชั่วโมง' | 'นาที'; alone: readonly [number, number]; longest: number }[] = [
  { tank: 'ถังเก็บน้ำ', thing: 'น้ำ', fill: 'เครื่องสูบน้ำ', drain: 'ท่อระบายน้ำ', unit: 'ชั่วโมง', alone: [2, 18], longest: 24 }, { tank: 'บ่อปลา', thing: 'น้ำ', fill: 'ท่อน้ำเข้า', drain: 'ท่อน้ำทิ้ง', unit: 'ชั่วโมง', alone: [3, 30], longest: 48 }, { tank: 'สระว่ายน้ำ', thing: 'น้ำ', fill: 'ปั๊มน้ำเข้า', drain: 'ปั๊มน้ำออก', unit: 'ชั่วโมง', alone: [6, 36], longest: 60 },
  { tank: 'อ่างอาบน้ำ', thing: 'น้ำ', fill: 'ก๊อกน้ำ', drain: 'รูระบายน้ำ', unit: 'นาที', alone: [6, 40], longest: 60 }, { tank: 'ตู้ปลา', thing: 'น้ำ', fill: 'สายยาง', drain: 'สายดูดน้ำทิ้ง', unit: 'นาที', alone: [5, 45], longest: 60 }, { tank: 'ถังลม', thing: 'ลม', fill: 'ปั๊มลม', drain: 'วาล์วปล่อยลม', unit: 'นาที', alone: [4, 40], longest: 60 },
  { tank: 'ไซโล', thing: 'ข้าวเปลือก', fill: 'สายพานขาเข้า', drain: 'สายพานขาออก', unit: 'ชั่วโมง', alone: [4, 30], longest: 48 }, { tank: 'ถังนม', thing: 'นม', fill: 'ท่อเติม', drain: 'ท่อบรรจุขวด', unit: 'นาที', alone: [12, 72], longest: 90 }, { tank: 'ถังน้ำรถดับเพลิง', thing: 'น้ำ', fill: 'หัวจ่ายน้ำ', drain: 'สายฉีดน้ำ', unit: 'นาที', alone: [6, 45], longest: 60 },
];

/** Hours to fill and to empty for which both together take whole hours. */
const PIPES: readonly (readonly [number, number])[] = Array.from({ length: 70 }, (_, i) => i + 2).flatMap((a) => Array.from({ length: 70 }, (_, i) => a + i + 1).map((b) => [a, b] as const))
  .filter(([a, b]) => b <= 72 && (a * b) % (b - a) === 0 && (a * b) / (b - a) <= 90 && (a * b) / (b - a) !== b);
/** A number of parts that is found soon: at most 120, and among the first four multiples of the longest time. */
export const soon = (list: readonly number[]): boolean => { const all = list.reduce(lcm); return all <= 120 && all / Math.max(...list) <= 4; };
const FRACTIONS = [[1, 2], [1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5]] as const;

const pipes = quotedTemplate('math.pipes', 'math-rate', [3], () => ['fill', 'fill-part', 'fill-two', 'fill-late', 'empty', 'empty-part', 'empty-late', 'leak', 'leak-part', 'leak-normal'] as const, (r, _level, kind): Problem => {
  const t = r.pick(tanks), [a, b] = r.pick(PIPES), show = inUnit(t.unit), U = t.unit, [least, high] = t.alone, most = t.longest;
  need(a >= least && b <= high);
  const [what, form = 'whole'] = kind.split('-') as ['fill' | 'empty' | 'leak', string?];
  const perUnit = `ต้องเทียบเป็นส่วนของ${t.thing}ใน 1 ${U}`;
  const times = (x: number, y: number): Slip[] => [
    { value: Math.abs(y - x), why: `เอา ${n(Math.max(x, y))} กับ ${n(Math.min(x, y))} มาลบกันตรง ๆ ${perUnit}` }, { value: x + y, why: `เอา ${n(x)} กับ ${n(y)} มาบวกกันตรง ๆ ${perUnit}` }, { value: (x + y) / 2, why: `เอา ${n(x)} กับ ${n(y)} มาเฉลี่ยกัน ${perUnit}` },
  ];
  const parts = (all: number, list: readonly number[]): string => `คิด${t.thing}เต็ม${t.tank}เป็น ${n(all)} ส่วน เพราะ ${n(all)} หารด้วย ${list.length === 2 ? list.map(n).join(' และ ') : `${list.slice(0, -1).map(n).join(', ')} และ ${n(list.at(-1) ?? 0)}`} ลงตัว`;
  const net = (a * b) / (b - a), [p, q] = r.pick(FRACTIONS), share = form === 'part' ? p / q : 0, amount = p === 1 && q === 2 ? 'ครึ่งหนึ่ง' : ` ${n(p)}/${n(q)} `;
  /** The parts still to move, taken for the time. */
  const early = (goal: number, speed: number): Slip[] => (speed === 1 ? [] : [{ value: goal, why: `${n(goal)} คือจำนวนส่วน ไม่ใช่เวลา ต้องหารด้วย${U}ละ ${n(speed)} ส่วนก่อน` }]);
  if (what === 'leak') {
    const all = lcm(a, net), good = all / a, bad = all / net, lost = good - bad, left = form === 'part' ? share : 1, value = form === 'normal' ? a : b * left;
    need(net <= most && Number.isInteger(value) && value >= 2 && soon(form === 'normal' ? [b, net] : [a, net]) && (form === 'part' || value >= least) && (r.chance(0.5) || [net, a, net - a, a + net].filter((v) => v < value).length >= 2));
    const dry = `ปกติเปิด${t.fill} ${t.thing}จะเต็ม${t.tank}ใน ${n(a)} ${U} วันนี้${t.tank}รั่ว จึงเต็มใน ${n(net)} ${U}`, trap = `ต้องบวกลบกันเป็นส่วนของ${t.thing}ใน 1 ${U} ไม่ใช่บวกลบเวลา`;
    if (form === 'normal') { const whole = lcm(b, net), speed = whole / a; return {
      pattern: 'math.pipes-leak', value, show, stem: `${t.tank}มีรอยรั่ว ถ้า${t.thing}เต็มแล้วไม่เติม ${t.thing}จะรั่วหมดใน ${n(b)} ${U} ถ้าเปิด${t.fill}ทั้งที่รั่ว ${t.thing}จะเต็มใน ${n(net)} ${U} ถ้าไม่รั่ว เปิด${t.fill}แล้ว${t.thing}จะเต็มในกี่${U}`,
      slips: [
        ...times(b, net), { value: net, why: `นี่คือเวลาเต็มทั้งที่รั่ว ถ้าไม่รั่วต้องเร็วกว่า ${n(net)} ${U}` }, { value: net / 2, why: `คิดว่ารั่วไปครึ่งหนึ่งของที่เติม แต่รั่ว${U}ละ ${n(whole / b)} ส่วน ไม่ใช่ครึ่งหนึ่ง` }, { value: b, why: `นี่คือเวลาที่รั่วหมด ไม่ใช่เวลาที่เติมเต็ม` }, ...(b > net ? [{ value: (b * net) / (b - net), why: `เอาส่วนที่รั่วไปลบจากส่วนที่เพิ่มจริง แต่ส่วนที่เติม = เพิ่มจริง ${n(whole / net)} + รั่ว ${n(whole / b)}` }] : []), ...early(whole, speed),
      ],
      steps: [parts(whole, [b, net]), `รั่ว${U}ละ ${n(whole / b)} ส่วน ได้เพิ่มจริง${U}ละ ${n(whole / net)} ส่วน`, `${t.fill}เติม${U}ละ ${n(whole / net)} + ${n(whole / b)} = ${n(speed)} ส่วน`, `ถ้าไม่รั่วเต็มใน ${n(whole)} ÷ ${n(speed)} = ${n(a)} ${U}`], trap, check: close(1 / value - 1 / b, 1 / net),
    }; }
    return {
      pattern: 'math.pipes-leak', value, show, stem: `${dry} ${form === 'part' ? `ถ้ามี${t.thing}อยู่${amount}ของ${t.tank}แล้วปิด${t.fill}` : `ถ้า${t.thing}เต็มแล้วปิด${t.fill}`} ${t.thing}จะรั่วหมดในกี่${U}`,
      slips: [
        ...(form === 'part' ? [{ value: b, why: `นี่คือเวลาที่รั่วจากเต็มจนหมด แต่ตอนนี้มีแค่${amount}ของ${t.tank}` }, { value: b - value, why: `คิดจากส่วนที่ว่าง ${n(all - all * left)} ส่วน ต้องคิดจาก${t.thing}ที่มี ${n(all * left)} ส่วน` }] : []),
        ...times(a, net), { value: (a * net) / (a + net), why: `เอา ${n(good)} บวก ${n(bad)} ส่วน แต่ส่วนที่รั่วคือส่วนที่หายไป ต้องลบ` }, { value: net, why: `นี่คือเวลาที่เติมจนเต็มทั้งที่รั่ว ไม่ใช่เวลาที่รั่วหมด` }, { value: a, why: 'นี่คือเวลาเติมตอนไม่รั่ว' }, { value: 2 * net - a, why: `เอาเวลาที่ช้าลง ${n(net - a)} ${U}ไปบวกกับ ${n(net)} ตรง ๆ` }, ...early(all * left, lost), ...(form === 'part' ? [{ value: net * left, why: `หารด้วย ${n(bad)} ส่วนที่เพิ่มตอนรั่ว ต้องหารด้วยส่วนที่รั่ว ${n(lost)}` }, { value: a * left, why: `หารด้วย ${n(good)} ส่วนที่${t.fill}เติม ต้องหารด้วยส่วนที่รั่ว ${n(lost)}` }] : []),
      ],
      steps: [parts(all, [a, net]), `ตอนไม่รั่วได้${U}ละ ${n(good)} ส่วน ตอนรั่วได้${U}ละ ${n(bad)} ส่วน`, `รั่ว${U}ละ ${n(good)} − ${n(bad)} = ${n(lost)} ส่วน`, form === 'part' ? `มี${t.thing}อยู่ ${n(all * left)} ส่วน รั่วหมดใน ${n(all * left)} ÷ ${n(lost)} = ${n(value)} ${U}` : `รั่วหมดใน ${n(all)} ÷ ${n(lost)} = ${n(value)} ${U}`], trap, check: close(1 / a - left / value, 1 / net),
    };
  }
  // In both remaining kinds a is the time of the stronger one, the one that wins.
  const fills = what === 'fill', strong = fills ? t.fill : t.drain, weak = fills ? t.drain : t.fill, done = fills ? 'เต็ม' : 'หมด';
  const alone = (name: string, time: number, into: boolean): string => (into ? `เปิด${name}อย่างเดียว ${t.thing}จะเต็ม${t.tank}ใน ${n(time)} ${U}` : `เปิด${name}อย่างเดียว ${t.thing}ที่เต็ม${t.tank}จะหมดใน ${n(time)} ${U}`);
  const trap = 'อย่างหนึ่งเติมเข้า อีกอย่างเอาออก ต้องลบกัน ไม่ใช่บวก', start = fills ? `ตอนนี้${t.tank}ว่าง` : `ตอนนี้${t.thing}เต็ม${t.tank}`;
  if (form === 'two') {
    const [c, d] = [r.int(least, high), r.int(least, high)], [x, y, z] = [Math.min(c, d), Math.max(c, d), r.int(least, high)], all = lcm(lcm(x, y), z), [px, py, pz] = [all / x, all / y, all / z], speed = px + py - pz, value = all / speed;
    need(x !== y && speed > 0 && Number.isInteger(value) && value >= 2 && value <= most && soon([x, y, z]) && y <= 4 * x && z !== x && z !== y && Math.min(x, z) >= least && Math.max(y, z) <= high);
    return {
      pattern: 'math.pipes-fill', value, show, stem: `${alone(`${t.fill}อันแรก`, x, true)} ${alone(`${t.fill}อันที่สอง`, y, true)} ${alone(t.drain, z, false)} ${start} ถ้าเปิดพร้อมกันทั้งสามอย่าง ${t.thing}จะเต็มในกี่${U}`,
      slips: [
        { value: all / (px + py), why: `ลืม${t.drain}ที่เอาออก${U}ละ ${n(pz)} ส่วน` }, { value: all / (px + py + pz), why: `บวกทั้งสามอย่าง ${n(px)} + ${n(py)} + ${n(pz)} แต่${t.drain}เอาออก ต้องลบ` }, ...(px > pz ? [{ value: all / (px - pz), why: `ลืม${t.fill}อันที่สองที่เติมเข้า${U}ละ ${n(py)} ส่วน` }] : []), ...(py > pz ? [{ value: all / (py - pz), why: `ลืม${t.fill}อันแรกที่เติมเข้า${U}ละ ${n(px)} ส่วน` }] : []),
        { value: Math.abs(x + y - z), why: `เอาเวลา ${n(x)}, ${n(y)} และ ${n(z)} มาบวกลบกันตรง ๆ ${perUnit}` }, { value: x, why: `นี่คือเวลาตอนเปิด${t.fill}อันแรกอย่างเดียว` }, { value: y, why: `นี่คือเวลาตอนเปิด${t.fill}อันที่สองอย่างเดียว` }, ...early(all, speed), { value: (x + y + z) / 3, why: `เอาเวลา ${n(x)}, ${n(y)} และ ${n(z)} มาเฉลี่ยกัน ${perUnit}` },
      ],
      steps: [parts(all, [x, y, z]), `${U}หนึ่งเข้า ${n(px)} + ${n(py)} = ${n(px + py)} ส่วน ออก ${n(pz)} ส่วน`, `${t.thing}เพิ่มจริง${U}ละ ${n(px + py)} − ${n(pz)} = ${n(speed)} ส่วน`, `เต็มใน ${n(all)} ÷ ${n(speed)} = ${n(value)} ${U}`], trap: 'สองอย่างเติมเข้า อีกอย่างเอาออก บวกส่วนที่เข้าก่อนแล้วลบส่วนที่ออก', check: close(value / x + value / y - value / z, 1),
    };
  }
  const all = lcm(a, b), win = all / a, lose = all / b, speed = win - lose, d = form === 'late' ? r.int(1, a - 1) : 0;
  need(soon([a, b]));
  /** Parts of the tank still to be moved once both are open. */
  const goal = form === 'part' ? (fills ? all * (1 - share) : all * share) : all - d * win, value = goal / speed, sum = all / (win + lose);
  need(Number.isInteger(goal) && goal > 0 && Number.isInteger(value) && value >= 2 && value <= most);
  const state = form === 'part' ? `ตอนนี้มี${t.thing}อยู่${amount}ของ${t.tank}` : start;
  const ending = form === 'late' ? `${state} เปิด${strong}อย่างเดียวไปก่อน ${n(d)} ${U} แล้วจึงเปิด${weak}ด้วย ต้องรออีกกี่${U}${t.thing}จึงจะ${done}` : `${state} ถ้าเปิดพร้อมกันทั้งสองอย่าง ${t.thing}จะ${done}ในกี่${U}`;
  return {
    pattern: fills ? 'math.pipes-fill' : 'math.pipes-empty', value, show, stem: `${alone(strong, a, fills)} ${alone(weak, b, !fills)} ${ending}`,
    slips: [
      { value: goal / (win + lose), why: `เอา ${n(win)} บวก ${n(lose)} ส่วน แต่อย่างหนึ่งเติมเข้า อีกอย่างเอาออก ต้องลบ` },
      ...(form === 'part' ? [{ value: net, why: fills ? `นี่คือเวลาเติมจากว่างจนเต็ม แต่มีอยู่แล้ว${amount.trimEnd()}` : `นี่คือเวลาจากเต็มจนหมด แต่ตอนนี้มีแค่${amount.trimEnd()}` }, { value: net - value, why: fills ? `คิดจาก${t.thing}ที่มีอยู่แล้ว ${n(all - goal)} ส่วน ต้องคิดที่ยังขาด ${n(goal)} ส่วน` : `คิดจากส่วนที่ว่าง ${n(all - goal)} ส่วน ต้องคิดจาก${t.thing}ที่มี ${n(goal)} ส่วน` }] : []),
      ...(form === 'late' ? [{ value: net, why: `คิดเหมือนเปิดพร้อมกันตั้งแต่แรก แต่${strong}ทำไปแล้ว ${n(d)} ${U}` }, { value: a - d, why: `คิดเหมือน${weak}ปิดอยู่ตลอด จึงเอา ${n(a)} ลบ ${n(d)}` }, { value: net - d, why: `เอา ${n(net)} ลบ ${n(d)} ตรง ๆ แต่ช่วงแรกเปิด${strong}อย่างเดียวจึงเร็วกว่า` }, { value: value + d, why: `นี่คือเวลาตั้งแต่เริ่ม โจทย์ถามว่าต้องรออีกเท่าไร` }] : []),
      ...times(a, b), { value: a, why: `นี่คือเวลาตอน${weak}ปิดอยู่ แต่ตอนนี้เปิดทั้งสองอย่าง` }, { value: b, why: `นี่คือเวลาของ${weak}อย่างเดียว` }, { value: sum, why: `เอา ${n(win)} บวก ${n(lose)} ส่วน แต่อย่างหนึ่งเติมเข้า อีกอย่างเอาออก ต้องลบ` }, ...early(goal, speed), ...(form === 'part' ? [{ value: goal / win, why: `หารด้วย ${n(win)} ส่วนของ${strong}อย่างเดียว ต้องหัก${weak} ${n(lose)} ส่วนออกก่อน` }] : []),
    ],
    steps: [parts(all, [a, b]), fills ? `${U}หนึ่งเข้า ${n(win)} ส่วน ออก ${n(lose)} ส่วน เพิ่มจริง ${n(win)} − ${n(lose)} = ${n(speed)} ส่วน` : `${U}หนึ่งออก ${n(win)} ส่วน เข้า ${n(lose)} ส่วน ลดลงจริง ${n(win)} − ${n(lose)} = ${n(speed)} ส่วน`,
      ...(form === 'part' ? [fills ? `มีอยู่แล้ว ${n(all - goal)} ส่วน ต้องเติมอีก ${n(all)} − ${n(all - goal)} = ${n(goal)} ส่วน` : `ตอนนี้มีอยู่ ${n(goal)} ส่วน`] : form === 'late' ? [`${n(d)} ${U}แรก${strong}${fills ? 'เติม' : 'เอาออก'}ได้ ${n(d)} × ${n(win)} = ${n(d * win)} ส่วน เหลืออีก ${n(all)} − ${n(d * win)} = ${n(goal)} ส่วน`] : []), `${done}ใน ${n(goal)} ÷ ${n(speed)} = ${n(value)} ${U}`],
    trap, check: close(d / a + value / a - value / b, form === 'part' ? (fills ? 1 - share : share) : 1),
  };
}, ['pipes-fill', 'pipes-empty', 'pipes-leak']);

// ---------------------------------------------------------------- the team changes half way

/** A job, its unit of time, and the least and the greatest believable time for one person alone. */
const JOBS = [['ทาสีอาคาร', 'วัน', 6, 48], ['เกี่ยวข้าวนาแปลงหนึ่ง', 'วัน', 4, 24], ['จัดเอกสารทั้งห้อง', 'วัน', 4, 30], ['ปูกระเบื้องบ้านหลังหนึ่ง', 'วัน', 8, 48], ['เย็บชุดนักเรียนชุดใหญ่', 'วัน', 6, 45], ['แพ็กของตามคำสั่งซื้อ', 'ชั่วโมง', 4, 36], ['คีย์ข้อมูลแฟ้มหนึ่ง', 'ชั่วโมง', 4, 40], ['ทำความสะอาดโกดัง', 'ชั่วโมง', 4, 24], ['ล้างจานหลังงานเลี้ยง', 'นาที', 30, 120], ['รดน้ำต้นไม้ทั้งสวน', 'นาที', 24, 100], ['พับแผ่นพับงานประชุม', 'นาที', 30, 120]] as const;

const workPart = quotedTemplate('math.work-part', 'math-rate', [4], () => ['leaves', 'leaves', 'joins', 'joins'] as const, (r, _level, kind): Problem => {
  const [job, unit, least, most] = r.pick(JOBS), [A, B] = twoNames(r), a = r.int(least, most), b = r.int(least, most), all = lcm(a, b), p = all / a, q = all / b, d = r.int(1, Math.max(2, Math.floor(Math.min(a, b) * 0.7))), show = inUnit(unit), asksAll = r.chance(0.35);
  need(a !== b && soon([a, b]) && Math.max(a, b) <= 4 * Math.min(a, b));
  const open = `${A}${job}คนเดียวเสร็จใน ${n(a)} ${unit} ${B}ทำคนเดียวเสร็จใน ${n(b)} ${unit}`, pieces = `คิดงานเป็น ${n(all)} ส่วน ${A}ทำ${unit}ละ ${n(p)} ส่วน ${B}ทำ${unit}ละ ${n(q)} ส่วน`, together = (a * b) / (a + b);
  const trap = `หลัง ${n(d)} ${unit}แรก งานเหลือไม่เต็มแล้ว ต้องคิดเฉพาะส่วนที่เหลือ`;
  const solve = (done: number, left: number, speed: number, doneStep: string, endStep: string, slips: Slip[], stem: string, pattern: string): Problem => {
    const more = left / speed, value = asksAll ? d + more : more;
    need(left > 0 && Number.isInteger(more) && more >= 2);
    return {
      pattern, value, show, stem,
      slips: [...slips, { value: asksAll ? more : d + more, why: asksAll ? `นี่คือเวลาหลังจาก ${n(d)} ${unit}แรก โจทย์ถามตั้งแต่เริ่มงาน` : `นี่คือเวลาตั้งแต่เริ่มงาน โจทย์ถามหลังจาก ${n(d)} ${unit}แรก` }],
      steps: [pieces, doneStep, endStep, ...(asksAll ? [`รวมตั้งแต่เริ่ม ${n(d)} + ${n(more)} = ${n(value)} ${unit}`] : [])], trap, check: close(done + left, all) && close((kind === 'leaves' ? d / a + (d + more) / b : (d + more) / a + more / b), 1),
    };
  };
  if (kind === 'leaves') {
    const done = d * (p + q), left = all - done;
    return solve(done, left, q, `ช่วยกัน ${n(d)} ${unit} ได้ ${n(d)} × ${n(p + q)} = ${n(done)} ส่วน เหลือ ${n(all)} − ${n(done)} = ${n(left)} ส่วน`, `${B}ทำต่อคนเดียว ${n(left)} ÷ ${n(q)} = ${n(left / q)} ${unit}`, [
      { value: b - d, why: `เอา ${n(b)} ลบ ${n(d)} เหมือน${B}ทำคนเดียวมาตลอด แต่${A}ช่วยไปแล้วด้วย` }, { value: b, why: `นี่คือเวลาที่${B}ทำงานทั้งหมดคนเดียว แต่งานเหลือแค่ ${n(left)} จาก ${n(all)} ส่วน` },
      { value: left / p, why: `หารด้วย ${n(p)} ส่วนของ${A} แต่คนที่ทำต่อคือ${B} ${unit}ละ ${n(q)} ส่วน` }, { value: left / (p + q), why: `หารด้วย ${n(p + q)} เหมือนยังช่วยกันสองคน แต่${A}ไม่ได้ทำแล้ว` }, { value: together, why: `นี่คือเวลาที่ช่วยกันตั้งแต่ต้นจนเสร็จ แต่${A}หยุดหลัง ${n(d)} ${unit}` },
      { value: (all - d * p) / q, why: `หักแต่งานของ${A} ${n(d * p)} ส่วน ลืมหักของ${B} ${n(d * q)} ส่วน` }, { value: left, why: `${n(left)} คือจำนวนส่วนที่เหลือ ยังไม่ได้หารด้วย${unit}ละ ${n(q)} ส่วน` }, { value: together - d, why: `เอา ${n(together)} ซึ่งเป็นเวลาที่ช่วยกันทั้งงาน ลบ ${n(d)} ตรง ๆ ต้องคิดเป็นส่วนของงาน` },
    ], `${open} ทั้งสองคนช่วยกันทำ ${n(d)} ${unit} แล้ว${A}หยุดไป ${B}ทำต่อคนเดียว ${asksAll ? `งานเสร็จในกี่${unit}นับตั้งแต่เริ่ม` : `ต้องทำอีกกี่${unit}จึงเสร็จ`}`, 'math.work-part-leaves');
  }
  const done = d * p, left = all - done;
  if (!asksAll) enoughBelow(r, left / (p + q), [together - d, done / (p + q), Math.abs(b - d), (a + b) / 2 - d], 1, 0.7);
  return solve(done, left, p + q, `${A}ทำคนเดียว ${n(d)} ${unit} ได้ ${n(d)} × ${n(p)} = ${n(done)} ส่วน เหลือ ${n(all)} − ${n(done)} = ${n(left)} ส่วน`, `ช่วยกัน${unit}ละ ${n(p)} + ${n(q)} = ${n(p + q)} ส่วน ใช้ ${n(left)} ÷ ${n(p + q)} = ${n(left / (p + q))} ${unit}`, [
    { value: together, why: `คิดเหมือนช่วยกันทำทั้งงาน แต่${A}ทำไปแล้ว ${n(done)} ส่วน` }, { value: left / p, why: `หารด้วย ${n(p)} เหมือน${A}ทำต่อคนเดียว แต่${B}มาช่วยแล้ว` }, { value: left / q, why: `หารด้วย ${n(q)} เหมือน${B}ทำต่อคนเดียว แต่ช่วยกันสองคน` },
    { value: (a + b) / 2 - d, why: `เอา ${n(a)} กับ ${n(b)} มาหารสองแล้วลบ ${n(d)} ต้องคิดเป็นส่วนของงาน` }, { value: Math.abs(b - d), why: `เอา ${n(b)} กับ ${n(d)} มาลบกันตรง ๆ ต้องคิดเป็นส่วนของงาน` },
    { value: done / (p + q) + (asksAll ? d : 0), why: `เอา ${n(done)} ส่วนที่ทำไปแล้วมาหาร ต้องใช้ ${n(left)} ส่วนที่เหลือ` },
    { value: left, why: `${n(left)} คือจำนวนส่วนที่เหลือ ยังไม่ได้หารด้วย${unit}ละ ${n(p + q)} ส่วน` }, { value: together - d, why: `เอา ${n(together)} ซึ่งเป็นเวลาที่ช่วยกันทั้งงาน ลบ ${n(d)} ตรง ๆ ต้องคิดเป็นส่วนของงาน` },
  ], `${open} ${A}เริ่มทำไปก่อน ${n(d)} ${unit} แล้ว${B}มาช่วย ${asksAll ? `งานเสร็จในกี่${unit}นับตั้งแต่${A}เริ่มทำ` : `ต้องช่วยกันอีกกี่${unit}จึงเสร็จ`}`, 'math.work-part-joins');
}, ['work-part-leaves', 'work-part-joins']);

export const mathRateMoreTemplates: Template[] = [distance, meet, headStart, speedLegs, proportion, pipes, workPart];
