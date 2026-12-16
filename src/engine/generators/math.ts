import { formatNumber as f, type Draft, type Level, type Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import type { SkillId } from '../taxonomy.ts';

interface Problem {
  stem: string;
  value: number;
  unit: string;
  /** Results of typical wrong methods, most tempting first. */
  mistakes: number[];
  steps: string[];
  trap: string;
  /** Re-derives the result from the stated facts by another route. */
  check: boolean;
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
const lcm = (a: number, b: number): number => (a / gcd(a, b)) * b;
const close = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;

function template(
  id: string,
  skill: SkillId,
  levels: Level[],
  make: (rng: Rng, level: Level) => Problem | null,
): Template {
  return {
    id,
    skill,
    levels,
    draw(rng, level): Draft | null {
      const p = make(rng, level);
      if (p === null || !p.check || p.value <= 0 || !Number.isInteger(p.value * 100)) return null;
      const size = Math.max(1, Number.isInteger(p.value) ? Math.round(p.value * 0.1) : p.value * 0.1);
      const pool = [...p.mistakes, p.value + size, p.value - size, p.value + 2 * size, p.value + 3 * size];
      const wrong = [...new Set(pool.map((v) => Math.round(v * 100) / 100))]
        // A fractional option beside whole numbers gives the key away.
        .filter((v) => v > 0 && !close(v, p.value) && (!Number.isInteger(p.value) || Number.isInteger(v)))
        .slice(0, 3);
      if (wrong.length < 3) return null;
      const show = (v: number): string => (p.unit === '%' ? `${f(v)}%` : p.unit === '' ? f(v) : `${f(v)} ${p.unit}`);
      return { pattern: id, stem: p.stem, correct: show(p.value), wrong: wrong.map(show), steps: p.steps, trap: p.trap };
    },
  };
}

const PEOPLE = ['สมชาย', 'วิภา', 'นที', 'อรทัย', 'ปกรณ์', 'มานี', 'ธนา', 'กานดา'];
const GOODS = ['เครื่องพิมพ์', 'โต๊ะทำงาน', 'พัดลม', 'กระเป๋าเดินทาง', 'ตู้เก็บเอกสาร', 'เก้าอี้'];

const percent: Template[] = [
  template('math.discount', 'math-percent', [1, 2], (r, level) => {
    const price = r.int(4, 40) * 100;
    const d1 = r.pick([10, 15, 20, 25, 30]);
    const d2 = level === 1 ? 0 : r.pick([5, 10, 20]);
    const value = (price * (100 - d1) * (100 - d2)) / 10000;
    const mid = (price * (100 - d1)) / 100;
    return {
      stem: `${r.pick(GOODS)}ราคา ${f(price)} บาท ลดราคา ${String(d1)}%${d2 ? ` แล้วสมาชิกลดเพิ่มอีก ${String(d2)}% จากราคาที่ลดแล้ว` : ''} ต้องจ่ายกี่บาท`,
      value, unit: 'บาท',
      mistakes: d2 ? [(price * (100 - d1 - d2)) / 100, mid] : [(price * d1) / 100, price - d1],
      steps: [`ลด ${String(d1)}% เหลือจ่าย ${String(100 - d1)}%: ${f(price)} × ${String(100 - d1)}/100 = ${f(mid)} บาท`,
        ...(d2 ? [`ลดต่ออีก ${String(d2)}% จากราคาใหม่: ${f(mid)} × ${String(100 - d2)}/100 = ${f(value)} บาท`] : [])],
      trap: d2 ? 'ลดสองครั้งเอาเปอร์เซ็นต์มาบวกกันไม่ได้ เพราะครั้งที่สองคิดจากราคาที่ลดแล้ว' : 'โจทย์ถามราคาที่จ่าย ไม่ใช่ส่วนที่ลด',
      check: close(price - (price * d1) / 100 - (mid * d2) / 100, value),
    };
  }),
  template('math.cost-price', 'math-percent', [2, 3], (r) => {
    const cost = r.int(4, 40) * 50, p = r.pick([10, 15, 20, 25, 30, 40]);
    const gain = r.chance(0.6);
    const sell = (cost * (gain ? 100 + p : 100 - p)) / 100;
    return {
      stem: `ขาย${r.pick(GOODS)}ไปในราคา ${f(sell)} บาท ${gain ? 'ได้กำไร' : 'ขาดทุน'} ${String(p)}% ต้นทุนคือกี่บาท`,
      value: cost, unit: 'บาท',
      mistakes: [(sell * (gain ? 100 - p : 100 + p)) / 100, (sell * p) / 100],
      steps: [`กำไรหรือขาดทุนคิดจากต้นทุน ให้ต้นทุนเป็น 100 ส่วน`, `ราคาขายคือ ${String(gain ? 100 + p : 100 - p)} ส่วน = ${f(sell)} บาท`, `ต้นทุน = ${f(sell)} × 100/${String(gain ? 100 + p : 100 - p)} = ${f(cost)} บาท`],
      trap: 'อย่าคิดเปอร์เซ็นต์จากราคาขาย เพราะกำไรและขาดทุนคิดจากต้นทุน',
      check: close(gain ? cost + (cost * p) / 100 : cost - (cost * p) / 100, sell),
    };
  }),
  template('math.percent-chain', 'math-percent', [3, 4], (r) => {
    const up = r.pick([10, 20, 25, 50]), down = r.pick([10, 20, 25, 50]);
    const base = r.int(2, 12) * 400;
    const end = (base * (100 + up) * (100 - down)) / 10000;
    return {
      stem: `ปีแรกหน่วยงานได้งบเพิ่ม ${String(up)}% ปีต่อมาถูกลดลง ${String(down)}% เหลืองบ ${f(end)} ล้านบาท เดิมมีงบกี่ล้านบาท`,
      value: base, unit: 'ล้านบาท',
      mistakes: [(end * 100) / (100 + up - down), (end * 100) / (100 + up)],
      steps: [`ให้งบเดิมเป็น 100 ปีแรกเป็น ${String(100 + up)}`, `ปีต่อมาเหลือ ${String(100 + up)} × ${String(100 - down)}/100 = ${f(((100 + up) * (100 - down)) / 100)}`, `งบเดิม = ${f(end)} × 100/${f(((100 + up) * (100 - down)) / 100)} = ${f(base)} ล้านบาท`],
      trap: 'เพิ่มแล้วลดด้วยเปอร์เซ็นต์เท่ากันไม่กลับมาที่เดิม เพราะฐานเปลี่ยน',
      check: close((base + (base * up) / 100) * (1 - down / 100), end),
    };
  }),
  template('math.interest', 'math-percent', [2, 3, 4], (r, level) => {
    const principal = r.int(2, 20) * 10000, rate = r.pick([2, 3, 4, 5]), years = level === 4 ? 2 : r.int(2, 5);
    const compound = level === 4;
    const simple = (principal * rate * years) / 100;
    const value = compound ? principal * ((1 + rate / 100) ** 2 - 1) : simple;
    const rounded = Math.round(value * 100) / 100;
    return {
      stem: `ฝากเงิน ${f(principal)} บาท ดอกเบี้ย${compound ? 'ทบต้นปีละครั้ง' : 'คงต้น'} ร้อยละ ${String(rate)} ต่อปี ครบ ${String(years)} ปี ได้ดอกเบี้ยรวมกี่บาท`,
      value: rounded, unit: 'บาท',
      mistakes: compound ? [simple, simple / 2] : [(principal * rate) / 100, simple + (principal * rate) / 100],
      steps: compound
        ? [`ปีที่ 1: ${f(principal)} × ${String(rate)}% = ${f((principal * rate) / 100)} บาท`, `ปีที่ 2 คิดจาก ${f(principal * (1 + rate / 100))} บาท: ได้ ${f(principal * (1 + rate / 100) * (rate / 100))} บาท`, `รวม ${f(rounded)} บาท`]
        : [`ดอกเบี้ยปีละ ${f(principal)} × ${String(rate)}/100 = ${f((principal * rate) / 100)} บาท`, `${String(years)} ปี ได้ ${f(simple)} บาท`],
      trap: compound ? 'ดอกเบี้ยทบต้น ปีที่สองต้องรวมดอกเบี้ยปีแรกเป็นเงินต้น' : 'อย่าลืมคูณจำนวนปี',
      check: compound ? close(rounded, simple + (principal * rate * rate) / 10000) : true,
    };
  }),
];

const ratio: Template[] = [
  template('math.share-ratio', 'math-ratio', [1, 2], (r, level) => {
    const [a, b, c] = [r.int(2, 7), r.int(2, 7), level === 1 ? 0 : r.int(2, 7)];
    if (a === b || gcd(gcd(a, b), c) !== 1) return null;
    const part = r.int(3, 40) * 100;
    const names = r.shuffle(PEOPLE).slice(0, 3);
    const total = part * (a + b + c);
    const labels = c ? names : names.slice(0, 2);
    return {
      stem: `แบ่งเงิน ${f(total)} บาท ให้${labels.join(' ')} ตามอัตราส่วน ${[a, b, ...(c ? [c] : [])].join(' : ')} ${String(names[0])}ได้กี่บาท`,
      value: part * a, unit: 'บาท',
      mistakes: [part * b, part, total / a],
      steps: [`รวมทั้งหมด ${String(a + b + c)} ส่วน ส่วนละ ${f(total)} ÷ ${String(a + b + c)} = ${f(part)} บาท`, `${String(names[0])}ได้ ${String(a)} ส่วน = ${f(part * a)} บาท`],
      trap: 'ต้องหารด้วยผลรวมของอัตราส่วน ไม่ใช่หารด้วยตัวเลขของคนนั้น',
      check: part * a + part * b + part * c === total,
    };
  }),
  template('math.average-member', 'math-ratio', [2, 3], (r, level) => {
    const n = r.int(4, 12), avg = r.int(40, 75), shift = r.int(1, 4) * (level === 3 && r.chance(0.5) ? -1 : 1);
    const joined = (avg + shift) * (n + 1) - avg * n;
    if (joined < 15 || joined > 100) return null;
    return {
      stem: `คะแนนเฉลี่ยของผู้เข้าอบรม ${String(n)} คนเท่ากับ ${String(avg)} เมื่อมีคนเพิ่มอีก 1 คน คะแนนเฉลี่ยเป็น ${String(avg + shift)} คนที่เพิ่มมาได้กี่คะแนน`,
      value: joined, unit: 'คะแนน',
      mistakes: [avg + shift, avg + 2 * shift, (avg + shift) * 2 - avg],
      steps: [`คะแนนรวมเดิม ${String(n)} × ${String(avg)} = ${f(n * avg)}`, `คะแนนรวมใหม่ ${String(n + 1)} × ${String(avg + shift)} = ${f((n + 1) * (avg + shift))}`, `คนใหม่ได้ ${f((n + 1) * (avg + shift))} − ${f(n * avg)} = ${f(joined)} คะแนน`],
      trap: 'แปลงค่าเฉลี่ยเป็นผลรวมก่อนเสมอ อย่าเอาค่าเฉลี่ยมาลบกันตรง ๆ',
      check: close((avg * n + joined) / (n + 1), avg + shift),
    };
  }),
  template('math.weighted-average', 'math-ratio', [3, 4], (r) => {
    const m = r.int(2, 6) * 10, w = r.int(2, 6) * 10;
    if (m === w) return null;
    const am = r.int(50, 80), aw = r.int(50, 80);
    const value = (m * am + w * aw) / (m + w);
    if (!Number.isInteger(value) || am === aw) return null;
    return {
      stem: `ห้องสอบมีชาย ${String(m)} คน ได้คะแนนเฉลี่ย ${String(am)} และหญิง ${String(w)} คน ได้คะแนนเฉลี่ย ${String(aw)} คะแนนเฉลี่ยทั้งห้องเท่ากับเท่าใด`,
      value, unit: 'คะแนน', mistakes: [(am + aw) / 2, (m * aw + w * am) / (m + w)],
      steps: [`คะแนนรวมชาย ${f(m * am)} หญิง ${f(w * aw)}`, `รวม ${f(m * am + w * aw)} หารด้วย ${String(m + w)} คน`, `ได้ ${f(value)} คะแนน`],
      trap: 'จำนวนคนสองกลุ่มไม่เท่ากัน เอาค่าเฉลี่ยมาหารสองไม่ได้',
      check: close((value - am) * m, (aw - value) * w),
    };
  }),
  template('math.mixture', 'math-ratio', [3, 4, 5], (r) => {
    const litres = r.int(2, 20) * 10, from = r.pick([20, 25, 30, 40, 50, 60]), to = r.pick([5, 10, 15, 20, 25, 30]);
    if (to >= from) return null;
    const salt = (litres * from) / 100, total = (salt * 100) / to, add = total - litres;
    if (!Number.isInteger(add) || !Number.isInteger(salt)) return null;
    return {
      stem: `มีน้ำยาเข้มข้น ${String(from)}% อยู่ ${String(litres)} ลิตร ต้องเติมน้ำเปล่ากี่ลิตรจึงจะเหลือความเข้มข้น ${String(to)}%`,
      value: add, unit: 'ลิตร', mistakes: [total, (litres * (from - to)) / 100, (litres * to) / from],
      steps: [`เนื้อน้ำยามี ${String(litres)} × ${String(from)}/100 = ${f(salt)} ลิตร และไม่เปลี่ยน`, `ให้ ${f(salt)} ลิตรเป็น ${String(to)}% ปริมาณรวมต้องเป็น ${f(salt)} × 100/${String(to)} = ${f(total)} ลิตร`, `เติมน้ำ ${f(total)} − ${String(litres)} = ${f(add)} ลิตร`],
      trap: 'โจทย์ถามน้ำที่เติม ไม่ใช่ปริมาณรวมหลังเติม', check: close((salt / (litres + add)) * 100, to),
    };
  }),
];

const rate: Template[] = [
  template('math.meeting', 'math-rate', [2, 3], (r, level) => {
    const v1 = r.int(8, 18) * 5, v2 = r.int(8, 18) * 5, hours = r.int(2, 6);
    const chase = level === 3 && v1 !== v2;
    const [fast, slow] = [Math.max(v1, v2), Math.min(v1, v2)];
    const distance = (chase ? fast - slow : v1 + v2) * hours;
    return {
      stem: chase
        ? `รถคันหน้าวิ่ง ${String(slow)} กม./ชม. อยู่ห่างรถคันหลัง ${f(distance)} กม. รถคันหลังวิ่งทางเดียวกันด้วยความเร็ว ${String(fast)} กม./ชม. จะทันในกี่ชั่วโมง`
        : `เมืองสองเมืองห่างกัน ${f(distance)} กม. รถสองคันออกจากคนละเมืองพร้อมกันเข้าหากัน ด้วยความเร็ว ${String(v1)} และ ${String(v2)} กม./ชม. จะพบกันในกี่ชั่วโมง`,
      value: hours, unit: 'ชั่วโมง',
      mistakes: [hours + 1, hours + 2, hours / 2],
      steps: chase
        ? [`วิ่งทางเดียวกัน ระยะห่างลดลงชั่วโมงละ ${String(fast)} − ${String(slow)} = ${String(fast - slow)} กม.`, `ใช้เวลา ${f(distance)} ÷ ${String(fast - slow)} = ${String(hours)} ชั่วโมง`]
        : [`วิ่งเข้าหากัน ระยะห่างลดลงชั่วโมงละ ${String(v1)} + ${String(v2)} = ${String(v1 + v2)} กม.`, `ใช้เวลา ${f(distance)} ÷ ${String(v1 + v2)} = ${String(hours)} ชั่วโมง`],
      trap: 'เข้าหากันให้บวกความเร็ว ไปทางเดียวกันให้ลบความเร็ว',
      check: chase ? fast * hours === slow * hours + distance : v1 * hours + v2 * hours === distance,
    };
  }),
  template('math.average-speed', 'math-rate', [3, 4], (r) => {
    const a = r.int(4, 12) * 10, b = r.int(4, 12) * 10, value = (2 * a * b) / (a + b);
    if (a === b || !Number.isInteger(value)) return null;
    const d = lcm(a, b);
    return {
      stem: `ขับรถไปต่างจังหวัดด้วยความเร็ว ${String(a)} กม./ชม. ขากลับใช้ทางเดิมด้วยความเร็ว ${String(b)} กม./ชม. ความเร็วเฉลี่ยไปกลับเท่ากับเท่าใด`,
      value, unit: 'กม./ชม.', mistakes: [(a + b) / 2, value + 2, value - 4],
      steps: [`สมมุติระยะทางเที่ยวละ ${f(d)} กม. (ค.ร.น. ของความเร็วทั้งสอง)`, `ไปใช้ ${String(d / a)} ชม. กลับใช้ ${String(d / b)} ชม. รวม ${String(d / a + d / b)} ชม.`, `ความเร็วเฉลี่ย ${f(2 * d)} ÷ ${String(d / a + d / b)} = ${f(value)} กม./ชม.`],
      trap: 'ความเร็วเฉลี่ยคือระยะทางรวมหารเวลารวม ไม่ใช่เอาความเร็วมาเฉลี่ยกัน', check: close((2 * d) / (d / a + d / b), value),
    };
  }),
  template('math.work-together', 'math-rate', [2, 3, 4], (r) => {
    const a = r.int(3, 30), b = r.int(3, 30), value = (a * b) / (a + b);
    if (a === b || !Number.isInteger(value)) return null;
    const [x, y] = r.shuffle(PEOPLE), l = lcm(a, b);
    return {
      stem: `${String(x)}ทำรายงานเสร็จคนเดียวใน ${String(a)} วัน ${String(y)}ทำงานเดียวกันเสร็จใน ${String(b)} วัน ถ้าช่วยกันทำจะเสร็จในกี่วัน`,
      value, unit: 'วัน', mistakes: [(a + b) / 2, Math.abs(a - b), value + 1],
      steps: [`ให้งานทั้งหมดเป็น ${String(l)} หน่วย (ค.ร.น. ของ ${String(a)} และ ${String(b)})`, `วันหนึ่งทำได้ ${String(l / a)} + ${String(l / b)} = ${String(l / a + l / b)} หน่วย`, `ใช้เวลา ${String(l)} ÷ ${String(l / a + l / b)} = ${f(value)} วัน`],
      trap: 'ช่วยกันทำต้องเร็วกว่าคนที่เร็วที่สุด ถ้าได้คำตอบมากกว่านั้นแปลว่าผิด', check: close(value / a + value / b, 1),
    };
  }),
  template('math.workers-days', 'math-rate', [1, 2, 3], (r) => {
    const w = r.int(4, 20), d = r.int(4, 20), w2 = r.int(4, 24), value = (w * d) / w2;
    if (w === w2 || !Number.isInteger(value)) return null;
    return {
      stem: `คนงาน ${String(w)} คน ปูพื้นอาคารเสร็จใน ${String(d)} วัน ถ้าใช้คนงาน ${String(w2)} คนที่ทำงานเร็วเท่ากัน จะเสร็จในกี่วัน`,
      value, unit: 'วัน', mistakes: [(w2 * d) / w, Math.abs(d + w - w2), d],
      steps: [`งานทั้งหมดเท่ากับ ${String(w)} × ${String(d)} = ${f(w * d)} แรงงานวัน`, `ใช้ ${String(w2)} คน: ${f(w * d)} ÷ ${String(w2)} = ${f(value)} วัน`],
      trap: 'คนมากขึ้น วันต้องน้อยลง เป็นสัดส่วนผกผัน อย่าเทียบบัญญัติไตรยางศ์ตรง ๆ', check: w2 * value === w * d,
    };
  }),
];

const choose2 = (n: number): number => (n * (n - 1)) / 2;
const numberSense: Template[] = [
  template('math.lcm-bells', 'math-number', [2, 3], (r) => {
    const s = r.shuffle([6, 8, 9, 10, 12, 15, 18, 20, 24]).slice(0, 3) as [number, number, number];
    const value = s.reduce(lcm);
    if (value > 360 || value === Math.max(...s)) return null;
    return {
      stem: `สัญญาณไฟสามดวงกะพริบทุก ${s.join(', ')} วินาที ถ้าเริ่มกะพริบพร้อมกัน อีกกี่วินาทีจะกะพริบพร้อมกันอีกครั้ง`,
      value, unit: 'วินาที', mistakes: [s.reduce(gcd), s[0] + s[1] + s[2], value * 2, value / 2],
      steps: [`ต้องหาเวลาน้อยที่สุดที่หารด้วย ${s.join(', ')} ลงตัว คือ ค.ร.น.`, `ค.ร.น. = ${f(value)} วินาที`],
      trap: 'เกิดพร้อมกันอีกครั้งใช้ ค.ร.น. แบ่งกลุ่มให้ใหญ่ที่สุดใช้ ห.ร.ม.',
      check: s.every((x) => value % x === 0) && !Array.from({ length: value - 1 }, (_, i) => i + 1).some((t) => s.every((x) => t % x === 0)),
    };
  }),
  template('math.two-sets', 'math-number', [2, 3], (r) => {
    const both = r.int(5, 25), onlyA = r.int(10, 50), onlyB = r.int(10, 50), none = r.int(3, 20);
    const total = both + onlyA + onlyB + none;
    return {
      stem: `สำรวจเจ้าหน้าที่ ${String(total)} คน ใช้รถไฟฟ้า ${String(onlyA + both)} คน ใช้รถเมล์ ${String(onlyB + both)} คน ไม่ใช้ทั้งสองอย่าง ${String(none)} คน มีกี่คนที่ใช้ทั้งสองอย่าง`,
      value: both, unit: 'คน', mistakes: [both + none, onlyA + onlyB, onlyA],
      steps: [`คนที่ใช้อย่างน้อยหนึ่งอย่าง ${String(total)} − ${String(none)} = ${String(total - none)} คน`, `บวกสองกลุ่มได้ ${String(onlyA + both)} + ${String(onlyB + both)} = ${String(onlyA + onlyB + 2 * both)} คน ซึ่งนับคนที่ใช้ทั้งสองซ้ำ`, `ส่วนที่นับซ้ำ ${String(onlyA + onlyB + 2 * both)} − ${String(total - none)} = ${String(both)} คน`],
      trap: 'หักคนที่ไม่ใช้เลยออกก่อน แล้วจึงหาส่วนที่นับซ้ำ', check: onlyA + both + (onlyB + both) - both + none === total,
    };
  }),
  template('math.handshakes', 'math-number', [2, 3], (r, level) => {
    const n = r.int(6, 20);
    const league = level === 3;
    const value = choose2(n) * (league ? 2 : 1);
    return {
      stem: league
        ? `การแข่งขันฟุตบอลมี ${String(n)} ทีม ทุกทีมพบกันหมดแบบเหย้าและเยือน ต้องแข่งทั้งหมดกี่นัด`
        : `ผู้เข้าประชุม ${String(n)} คน จับมือกันทุกคู่ คู่ละหนึ่งครั้ง มีการจับมือทั้งหมดกี่ครั้ง`,
      value, unit: league ? 'นัด' : 'ครั้ง', mistakes: [league ? choose2(n) : n * (n - 1), n * n, choose2(n + 1)],
      steps: [`แต่ละ${league ? 'ทีม' : 'คน'}พบอีก ${String(n - 1)} ${league ? 'ทีม' : 'คน'}: ${String(n)} × ${String(n - 1)} = ${f(n * (n - 1))}`, league ? 'แข่งสองนัดต่อคู่ จึงไม่ต้องหารสอง' : `แต่ละคู่ถูกนับสองครั้ง จึงหาร 2 ได้ ${f(value)}`],
      trap: 'ดูให้ชัดว่าคู่เดียวกันนับหนึ่งครั้งหรือสองครั้ง',
      check: Array.from({ length: n }, (_, i) => i).reduce((a, b) => a + b, 0) * (league ? 2 : 1) === value,
    };
  }),
  template('math.posts', 'math-number', [1, 2], (r, level) => {
    const gap = r.int(3, 12), k = r.int(12, 60), circle = level === 2;
    return {
      stem: circle
        ? `ปลูกต้นไม้รอบสระวงกลมยาวรอบสระ ${f(gap * k)} เมตร ห่างกันต้นละ ${String(gap)} เมตร ต้องใช้ต้นไม้กี่ต้น`
        : `ปักเสาไฟริมถนนยาว ${f(gap * k)} เมตร ห่างกันต้นละ ${String(gap)} เมตร โดยปักทั้งหัวและท้ายถนน ต้องใช้เสากี่ต้น`,
      value: circle ? k : k + 1, unit: 'ต้น', mistakes: circle ? [k + 1, k - 1] : [k, k - 1],
      steps: [`จำนวนช่วง ${f(gap * k)} ÷ ${String(gap)} = ${String(k)} ช่วง`, circle ? 'แนววงปิด จำนวนต้นเท่ากับจำนวนช่วง' : `แนวตรงที่ปักหัวท้าย จำนวนต้นมากกว่าช่วง 1 ได้ ${String(k + 1)} ต้น`],
      trap: 'แนวตรงหัวท้ายบวก 1 แนววงกลมไม่ต้องบวก', check: gap * k === (circle ? k : k + 1 - 1) * gap,
    };
  }),
  template('math.draw-balls', 'math-number', [3, 4], (r) => {
    const red = r.int(3, 10), blue = r.int(1, 10), total = red + blue;
    const favourable = choose2(red), all = choose2(total), percentValue = (favourable / all) * 100;
    if (!Number.isInteger(percentValue * 10)) return null;
    return {
      stem: `ในกล่องมีสลากสีแดง ${String(red)} ใบ สีน้ำเงิน ${String(blue)} ใบ หยิบพร้อมกัน 2 ใบ โอกาสได้สีแดงทั้งคู่คิดเป็นร้อยละเท่าใด`,
      value: percentValue, unit: '%', mistakes: [(red / total) * 100, (red / total) ** 2 * 100, (2 / total) * 100],
      steps: [`หยิบ 2 ใบจาก ${String(total)} ใบได้ ${f(all)} วิธี`, `ได้แดงทั้งคู่ ${f(favourable)} วิธี`, `โอกาส ${f(favourable)}/${f(all)} = ${f(percentValue)}%`],
      trap: 'หยิบพร้อมกันคือไม่ใส่คืน ใบที่สองมีตัวเลือกน้อยลง', check: close((red / total) * ((red - 1) / (total - 1)) * 100, percentValue),
    };
  }),
];

const equation: Template[] = [
  template('math.heads-legs', 'math-equation', [2, 3], (r) => {
    const cars = r.int(5, 40), bikes = r.int(5, 40);
    if (cars === bikes) return null;
    const n = cars + bikes, wheels = 4 * cars + 2 * bikes;
    return {
      stem: `ลานจอดมีรถยนต์สี่ล้อและจักรยานยนต์สองล้อรวม ${String(n)} คัน นับล้อได้ ${f(wheels)} ล้อ มีรถยนต์กี่คัน`,
      value: cars, unit: 'คัน', mistakes: [bikes, Math.round(wheels / 4), Math.round(n / 2)],
      steps: [`ถ้าเป็นจักรยานยนต์ทั้งหมดจะมี ${f(2 * n)} ล้อ`, `ล้อเกินมา ${f(wheels - 2 * n)} ล้อ รถยนต์หนึ่งคันทำให้ล้อเพิ่ม 2`, `มีรถยนต์ ${f(wheels - 2 * n)} ÷ 2 = ${String(cars)} คัน`],
      trap: 'อ่านให้ชัดว่าถามรถชนิดไหน ตัวเลือกมักมีจำนวนของอีกชนิดไว้หลอก', check: 4 * cars + 2 * (n - cars) === wheels,
    };
  }),
  template('math.ages', 'math-equation', [2, 3, 4], (r, level) => {
    const child = r.int(6, 16), k = r.int(2, 4), parent = child * k, after = r.int(3, 12);
    if (parent < child + 18 || parent > 70) return null;
    const [a, b] = r.shuffle(PEOPLE), sum = parent + child + 2 * after;
    const past = level === 4;
    const sumPast = parent + child - 2 * 3;
    return {
      stem: past
        ? `ปัจจุบัน${String(a)}อายุเป็น ${String(k)} เท่าของ${String(b)} เมื่อ 3 ปีก่อนอายุรวมกันได้ ${String(sumPast)} ปี ปัจจุบัน${String(b)}อายุกี่ปี`
        : `ปัจจุบัน${String(a)}อายุเป็น ${String(k)} เท่าของ${String(b)} อีก ${String(after)} ปีอายุรวมกันจะได้ ${String(sum)} ปี ปัจจุบัน${String(b)}อายุกี่ปี`,
      value: child, unit: 'ปี', mistakes: [child + (past ? -3 : after), Math.round((past ? sumPast : sum) / (k + 1)), parent],
      steps: [`ให้${String(b)}อายุ ก ปี ${String(a)}อายุ ${String(k)}ก ปี`, past ? `อายุรวมปัจจุบัน = ${String(sumPast)} + 3 + 3 = ${String(parent + child)} ปี` : `อายุรวมปัจจุบัน = ${String(sum)} − ${String(after)} − ${String(after)} = ${String(parent + child)} ปี`, `${String(k + 1)}ก = ${String(parent + child)} ดังนั้น ก = ${String(child)} ปี`],
      trap: 'เวลาผ่านไป ทุกคนอายุเปลี่ยนเท่ากัน ต้องปรับให้ครบทั้งสองคน',
      check: past ? parent - 3 + (child - 3) === sumPast : parent + after + (child + after) === sum,
    };
  }),
  template('math.two-prices', 'math-equation', [2, 3], (r) => {
    const pen = r.int(5, 20), book = r.int(15, 60), [a, b, c, d] = [r.int(2, 5), r.int(1, 4), r.int(2, 5), r.int(1, 4)];
    const det = a * d - b * c;
    if (det === 0 || pen === book) return null;
    const t1 = a * pen + b * book, t2 = c * pen + d * book;
    return {
      stem: `ปากกา ${String(a)} ด้ามกับสมุด ${String(b)} เล่ม ราคา ${f(t1)} บาท ปากกา ${String(c)} ด้ามกับสมุด ${String(d)} เล่ม ราคา ${f(t2)} บาท สมุดราคาเล่มละกี่บาท`,
      value: book, unit: 'บาท', mistakes: [pen, book + pen, Math.round(t1 / (a + b))],
      steps: [`ให้ปากการาคา ก สมุดราคา ส: ${String(a)}ก + ${String(b)}ส = ${f(t1)} และ ${String(c)}ก + ${String(d)}ส = ${f(t2)}`, `คูณสมการแรกด้วย ${String(c)} สมการที่สองด้วย ${String(a)} แล้วลบกัน ตัด ก ออก`, `ได้ ${String(Math.abs(det))}ส = ${f(Math.abs(a * t2 - c * t1))} ดังนั้น ส = ${String(book)} บาท`],
      trap: 'แก้ได้ค่าแล้วเช็กว่าเป็นของชิ้นที่โจทย์ถามหรือไม่', check: close((a * t2 - c * t1) / det, book),
    };
  }),
  template('math.consecutive', 'math-equation', [1, 2], (r, level) => {
    const step = level === 1 ? 1 : 2, first = r.int(5, 60) * 2 - 1, n = 3;
    const sum = n * first + step * 3, value = first + 2 * step;
    return {
      stem: `จำนวน${step === 2 ? 'คี่' : 'เต็ม'}สามจำนวนที่เรียงติดกันรวมกันได้ ${f(sum)} จำนวนที่มากที่สุดคือเท่าใด`,
      value, unit: '', mistakes: [sum / 3, first, value + step],
      steps: [`จำนวนกลางเท่ากับค่าเฉลี่ย ${f(sum)} ÷ 3 = ${f(sum / 3)}`, `จำนวนที่มากที่สุดคือ ${f(sum / 3)} + ${String(step)} = ${f(value)}`],
      trap: 'หาร 3 ได้ตัวกลาง ยังไม่ใช่ตัวที่โจทย์ถาม', check: first + (first + step) + (first + 2 * step) === sum,
    };
  }),
];

/** Replaced by the templates in math-classic.ts. They stay as they are, so that questions already answered still open. */
export const mathTemplates: Template[] = [...percent, ...ratio, ...rate, ...numberSense, ...equation].map((t): Template => ({ ...t, retired: true }));
