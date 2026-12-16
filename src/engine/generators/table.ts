import { formatNumber as f, type Draft, type Level, type Template } from '../item.ts';
import type { Rng } from '../rng.ts';

interface Scene { caption: string; unit: string; rowHead: string; rows: string[]; years: string[]; min: number; max: number; step: number }
const SCENES: Omit<Scene, 'years'>[] = [
  { caption: 'จำนวนผู้ใช้บริการศูนย์ราชการ (ข้อมูลสมมุติ)', unit: 'พันคน', rowHead: 'ศูนย์', rows: ['ศูนย์ ก', 'ศูนย์ ข', 'ศูนย์ ค', 'ศูนย์ ง'], min: 40, max: 400, step: 10 },
  { caption: 'งบประมาณโครงการ (ข้อมูลสมมุติ)', unit: 'ล้านบาท', rowHead: 'โครงการ', rows: ['แหล่งน้ำ', 'ถนน', 'สาธารณสุข', 'การศึกษา'], min: 100, max: 900, step: 20 },
  { caption: 'ปริมาณขยะรีไซเคิลที่เก็บได้ (ข้อมูลสมมุติ)', unit: 'ตัน', rowHead: 'ประเภท', rows: ['กระดาษ', 'พลาสติก', 'แก้ว', 'โลหะ'], min: 50, max: 600, step: 10 },
  { caption: 'จำนวนนักท่องเที่ยว (ข้อมูลสมมุติ)', unit: 'พันคน', rowHead: 'ภาค', rows: ['เหนือ', 'อีสาน', 'กลาง', 'ใต้'], min: 200, max: 1200, step: 20 },
];

const cell = (data: number[][], r: number, c: number): number => {
  const v = data[r]?.[c];
  if (v === undefined) throw new RangeError('outside table');
  return v;
};
const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0);
const clean = (v: number): boolean => Math.abs(v * 10 - Math.round(v * 10)) < 1e-9;

type Question = Omit<Draft, 'stimulus'> | null;

function choices(value: number, mistakes: number[], show: (v: number) => string): { correct: string; wrong: string[] } | null {
  const gap = Math.max(Number.isInteger(value) ? 1 : 0.5, Math.round(Math.abs(value) * 0.12));
  const correct = show(value);
  const wrong = [...new Set([...mistakes.map((m) => Math.round(m * 10) / 10), value + gap, value - gap, value + 2 * gap].filter((v) => v > 0).map(show))]
    .filter((t) => t !== correct).slice(0, 3);
  return wrong.length === 3 ? { correct, wrong } : null;
}

function questions(rng: Rng, s: Scene, data: number[][], level: Level): Question[] {
  const cols = s.years.length, last = cols - 1;
  const [r1, r2] = rng.shuffle(s.rows.map((_, i) => i)) as [number, number];
  const name = (r: number): string => s.rows[r] ?? '';
  const year = (c: number): string => s.years[c] ?? '';
  const column = (c: number): number[] => data.map((row) => row[c] ?? 0);
  const withUnit = (v: number): string => `${f(v)} ${s.unit}`;
  const pct = (v: number): string => `${f(v)}%`;

  const change = (): Question => {
    const a = cell(data, r1, last - 1), b = cell(data, r1, last);
    const v = (Math.abs(b - a) / a) * 100;
    if (a === b || !clean(v)) return null;
    const c = choices(Math.round(v * 10) / 10, [(Math.abs(b - a) / b) * 100, Math.abs(b - a), (Math.min(a, b) / Math.max(a, b)) * 100], pct);
    return c && { pattern: 'table.percent-change', ...c, stem: `${name(r1)} ปี ${year(last)} ${b > a ? 'เพิ่มขึ้น' : 'ลดลง'}จากปี ${year(last - 1)} ร้อยละเท่าใด`,
      steps: [`ผลต่าง ${f(Math.max(a, b))} − ${f(Math.min(a, b))} = ${f(Math.abs(b - a))}`, `หารด้วยปีฐาน (${year(last - 1)}): ${f(Math.abs(b - a))}/${f(a)} × 100 = ${pct(v)}`], trap: 'ตัวหารคือปีก่อนหน้า ไม่ใช่ปีล่าสุด' };
  };
  const share = (): Question => {
    const total = sum(column(last)), v = (cell(data, r2, last) / total) * 100;
    if (!clean(v)) return null;
    const c = choices(Math.round(v * 10) / 10, [(cell(data, r2, last) / sum(data[r2] ?? [])) * 100, (cell(data, r1, last) / total) * 100], pct);
    return c && { pattern: 'table.share', ...c, stem: `ปี ${year(last)} ${name(r2)}คิดเป็นร้อยละเท่าใดของยอดรวมทั้งปี`,
      steps: [`ยอดรวมปี ${year(last)} = ${column(last).map(f).join(' + ')} = ${f(total)}`, `${f(cell(data, r2, last))}/${f(total)} × 100 = ${pct(v)}`], trap: 'รวมตามแนวตั้งของปีนั้น ไม่ใช่รวมทุกปีของแถว' };
  };
  const average = (): Question => {
    const row = data[r1] ?? [], v = sum(row) / cols;
    if (!clean(v)) return null;
    const c = choices(v, [sum(row) / (cols + 1), (Math.max(...row) + Math.min(...row)) / 2], withUnit);
    return c && { pattern: 'table.average', ...c, stem: `${name(r1)}มีค่าเฉลี่ยต่อปีเท่าใดตลอดช่วงที่แสดง`,
      steps: [`รวม ${row.map(f).join(' + ')} = ${f(sum(row))}`, `หาร ${String(cols)} ปี = ${withUnit(v)}`], trap: 'นับจำนวนปีจากหัวตารางให้ครบ' };
  };
  const difference = (): Question => {
    const a = sum(column(0)), b = sum(column(last));
    if (a === b) return null;
    const c = choices(Math.abs(a - b), [Math.abs(cell(data, r1, 0) - cell(data, r1, last)), Math.abs(a - sum(column(1)))], withUnit);
    return c && { pattern: 'table.total-difference', ...c, stem: `ยอดรวมปี ${year(last)} ต่างจากปี ${year(0)} เท่าใด`,
      steps: [`รวมปี ${year(0)} = ${f(a)}`, `รวมปี ${year(last)} = ${f(b)}`, `ต่างกัน ${withUnit(Math.abs(a - b))}`], trap: 'โจทย์ถามยอดรวมทุกแถว ไม่ใช่แถวเดียว' };
  };
  const fastest = (): Question => {
    const growth = data.map((row) => ((row[last] ?? 0) - (row[0] ?? 0)) / (row[0] ?? 1));
    const ranked = growth.map((g, i) => ({ g, i })).sort((x, y) => y.g - x.g);
    const [first, second] = ranked;
    if (!first || !second || first.g <= 0 || first.g - second.g < 0.05) return null;
    return { pattern: 'table.fastest-growth', stem: `ระหว่างปี ${year(0)} ถึง ${year(last)} ${s.rowHead}ใดมีอัตราการเพิ่มสูงที่สุด`,
      correct: name(first.i), wrong: s.rows.filter((_, i) => i !== first.i),
      steps: growth.map((g, i) => `${name(i)}: (${f(cell(data, i, last))} − ${f(cell(data, i, 0))})/${f(cell(data, i, 0))} = ${f(Math.round(g * 1000) / 10)}%`),
      trap: 'อัตราการเพิ่มดูเป็นร้อยละ แถวที่เพิ่มเยอะที่สุดเป็นจำนวนอาจไม่ใช่คำตอบ' };
  };
  const projection = (): Question => {
    const a = cell(data, r2, last), p = rng.pick([10, 20, 25]), v = (a * (100 + p)) / 100;
    if (!clean(v)) return null;
    const c = choices(v, [a + p, (a * p) / 100, (a * (100 - p)) / 100], withUnit);
    return c && { pattern: 'table.projection', ...c, stem: `ถ้าปีถัดไป${name(r2)}เพิ่มขึ้นร้อยละ ${String(p)} จากปี ${year(last)} จะเป็นเท่าใด`,
      steps: [`เพิ่ม ${String(p)}% คือ ${f((a * p) / 100)}`, `${f(a)} + ${f((a * p) / 100)} = ${withUnit(v)}`], trap: 'บวกส่วนที่เพิ่มกลับเข้ากับค่าเดิมด้วย' };
  };
  return level <= 2 ? [average(), difference(), projection(), change(), share()] : [change(), share(), fastest(), difference(), projection()];
}

function draw(rng: Rng, level: Level): Draft[] | null {
  const base = rng.pick(SCENES), cols = level <= 2 ? 3 : 4, start = rng.int(2561, 2565);
  const scene: Scene = { ...base, years: Array.from({ length: cols }, (_, i) => String(start + i)) };
  // Each year moves by at most about a third, as real series do.
  const data = scene.rows.map(() => {
    let v = rng.int(scene.min / scene.step, scene.max / scene.step) * scene.step;
    return scene.years.map((_, i) => {
      if (i > 0) v = Math.max(scene.step, Math.round((v * (1 + (rng.next() * 0.65 - 0.25))) / scene.step) * scene.step);
      return v;
    });
  });
  const found = rng.shuffle(questions(rng, scene, data, level)).filter((q): q is Omit<Draft, 'stimulus'> => q !== null);
  if (found.length < 3) return null;
  const stimulus = {
    id: '', title: 'ใช้ตารางนี้ตอบคำถาม',
    table: { caption: scene.caption, unit: scene.unit, head: [scene.rowHead, ...scene.years], rows: scene.rows.map((r, i) => [r, ...(data[i] ?? []).map(f)]) },
  };
  return found.slice(0, 4).map((q) => ({ ...q, stimulus }));
}

export const tableTemplates: Template[] = [{ id: 'table', skill: 'table', levels: [1, 2, 3, 4], draw, retired: true }];
