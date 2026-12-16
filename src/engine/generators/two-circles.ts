import type { Rng } from '../rng.ts';
import { n, need } from './problem.ts';

/** Two things the members of a group may each do: how the question names the group, the four parts, and how large such a group can be. */
export interface Circle {
  open: (total: string) => string;
  /** The same group when its size is what is asked. */
  start: string; ask: string; group: string; unit: string; who: string;
  a: string; b: string; onlyA: string; onlyB: string;
  /** Short names for the boxes of the lesson's table. */
  boxA: string; boxB: string;
  one: string; justOne: string; both: string; none: string; least: string; every: string;
  /** Smallest and largest believable number of members. */
  size: readonly [number, number];
}
type Setting = Pick<Circle, 'open' | 'start' | 'ask' | 'group' | 'size' | 'boxA' | 'boxB'> & Partial<Circle>;
const doing = (verb: string, a: string, b: string, sort: string, s: Setting): Circle => {
  const unit = s.unit ?? 'คน', alone = sort === 'ที่' ? 'ที่เดียว' : sort === 'วิชา' ? 'วิชาเดียว' : 'อย่างเดียว';
  return {
    unit, who: 'คน', a, b, onlyA: `${a}${alone}`, onlyB: `${b}${alone}`, one: `${verb}เพียง${sort}ใด${sort}หนึ่ง`, justOne: `${verb}เพียง${sort}เดียวจากสอง${sort}นี้`,
    both: `${verb}ทั้งสอง${sort}`, none: `ไม่${verb}เลยสัก${sort}`, least: `${verb}อย่างน้อยหนึ่ง${sort}`, every: `ทุก${unit}${verb}อย่างน้อยหนึ่ง${sort}`, ...s,
  };
};
export const CIRCLES: readonly Circle[] = [
  doing('ดื่ม', 'ดื่มกาแฟ', 'ดื่มชา', 'อย่าง', { open: (v) => `สำรวจเจ้าหน้าที่ ${v} คน`, start: 'สำรวจเจ้าหน้าที่กลุ่มหนึ่ง', ask: 'สำรวจทั้งหมดกี่คน', group: 'เจ้าหน้าที่ที่สำรวจ', boxA: 'แค่กาแฟ', boxB: 'แค่ชา', size: [30, 250] }),
  doing('เล่น', 'เล่นดนตรี', 'เล่นกีฬา', 'อย่าง', { open: (v) => `โรงเรียนเล็ก ๆ แห่งหนึ่งมีนักเรียน ${v} คน`, start: 'ในโรงเรียนเล็ก ๆ แห่งหนึ่ง', ask: 'โรงเรียนนี้มีนักเรียนกี่คน', group: 'นักเรียนโรงเรียนนี้', boxA: 'แค่ดนตรี', boxB: 'แค่กีฬา', size: [50, 180] }),
  doing('ทำได้', 'ขับรถได้', 'พูดภาษาอังกฤษได้', 'อย่าง', { open: (v) => `มีผู้สมัครงาน ${v} คน`, start: 'ในกลุ่มผู้สมัครงาน', ask: 'มีผู้สมัครงานทั้งหมดกี่คน', group: 'ผู้สมัครงาน', boxA: 'แค่ขับรถ', boxB: 'แค่ภาษาอังกฤษ', none: 'ทำไม่ได้เลยสักอย่าง', size: [25, 200] }),
  doing('ทำ', 'ปลูกผัก', 'เลี้ยงไก่', 'อย่าง', { open: (v) => `หมู่บ้านหนึ่งมี ${v} ครัวเรือน`, start: 'ในหมู่บ้านหนึ่ง', ask: 'หมู่บ้านนี้มีกี่ครัวเรือน', group: 'ครัวเรือนในหมู่บ้าน', unit: 'ครัวเรือน', who: 'ครัวเรือน', boxA: 'แค่ผัก', boxB: 'แค่ไก่', size: [50, 250] }),
  doing('ผ่าน', 'ผ่านวิชาคณิตศาสตร์', 'ผ่านวิชาภาษาไทย', 'วิชา', { open: (v) => `มีผู้เข้าสอบ ${v} คน`, start: 'ในการสอบครั้งหนึ่ง', ask: 'มีผู้เข้าสอบทั้งหมดกี่คน', group: 'ผู้เข้าสอบ', boxA: 'แค่คณิต', boxB: 'แค่ไทย', size: [30, 400] }),
  doing('ยืม', 'ยืมนิยาย', 'ยืมนิตยสาร', 'อย่าง', { open: (v) => `วันนี้มีคนมาห้องสมุด ${v} คน`, start: 'วันนี้ในกลุ่มคนที่มาห้องสมุด', ask: 'วันนี้มีคนมาห้องสมุดกี่คน', group: 'คนที่มาห้องสมุด', boxA: 'แค่นิยาย', boxB: 'แค่นิตยสาร', size: [30, 250] }),
  doing('ไป', 'ไปไหว้พระ', 'ไปตลาดน้ำ', 'ที่', { open: (v) => `คณะทัวร์มี ${v} คน`, start: 'ในคณะทัวร์คณะหนึ่ง', ask: 'คณะทัวร์นี้มีกี่คน', group: 'คนในคณะทัวร์', boxA: 'แค่ไหว้พระ', boxB: 'แค่ตลาดน้ำ', size: [25, 80] }),
  doing('เปลี่ยน', 'เปลี่ยนยาง', 'เปลี่ยนน้ำมันเครื่อง', 'อย่าง', { open: (v) => `เดือนนี้มีรถเข้าอู่แห่งหนึ่ง ${v} คัน`, start: 'ในกลุ่มรถที่เข้าอู่แห่งหนึ่งเดือนนี้', ask: 'เดือนนี้มีรถเข้าอู่กี่คัน', group: 'รถที่เข้าอู่เดือนนี้', unit: 'คัน', who: 'รถ', boxA: 'แค่ยาง', boxB: 'แค่น้ำมันเครื่อง', size: [40, 200] }),
  doing('ใช้', 'ใช้รถไฟฟ้า', 'ใช้รถเมล์', 'อย่าง', { open: (v) => `สำนักงานแห่งหนึ่งมีพนักงาน ${v} คน`, start: 'ในสำนักงานแห่งหนึ่ง', ask: 'สำนักงานนี้มีพนักงานกี่คน', group: 'พนักงานในสำนักงาน', boxA: 'แค่รถไฟฟ้า', boxB: 'แค่รถเมล์', size: [30, 300] }),
  doing('สั่ง', 'สั่งแกงเขียวหวาน', 'สั่งผัดกะเพรา', 'อย่าง', { open: (v) => `ร้านข้าวแกงมีลูกค้า ${v} คน`, start: 'ในกลุ่มลูกค้าร้านข้าวแกง', ask: 'มีลูกค้าทั้งหมดกี่คน', group: 'ลูกค้าร้านข้าวแกง', boxA: 'แค่แกงเขียวหวาน', boxB: 'แค่ผัดกะเพรา', size: [40, 250] }),
  doing('ติด', 'ติดเครื่องกรองน้ำ', 'ติดแผงโซลาร์', 'อย่าง', { open: (v) => `หมู่บ้านจัดสรรแห่งหนึ่งมีบ้าน ${v} หลัง`, start: 'ในหมู่บ้านจัดสรรแห่งหนึ่ง', ask: 'หมู่บ้านนี้มีบ้านกี่หลัง', group: 'บ้านในหมู่บ้านจัดสรร', unit: 'หลัง', who: 'บ้าน', boxA: 'แค่เครื่องกรองน้ำ', boxB: 'แค่แผงโซลาร์', size: [50, 400] }),
  doing('ลงเรียน', 'ลงเรียนภาษาอังกฤษ', 'ลงเรียนคอมพิวเตอร์', 'วิชา', { open: (v) => `ศูนย์ฝึกอบรมมีผู้เข้าอบรม ${v} คน`, start: 'ในศูนย์ฝึกอบรมแห่งหนึ่ง', ask: 'มีผู้เข้าอบรมทั้งหมดกี่คน', group: 'ผู้เข้าอบรม', boxA: 'แค่ภาษาอังกฤษ', boxB: 'แค่คอมพิวเตอร์', size: [30, 250] }),
  doing('ซื้อ', 'ซื้อผ้าไหม', 'ซื้อเครื่องเงิน', 'อย่าง', { open: (v) => `ร้านของฝากมีลูกค้า ${v} คน`, start: 'ในกลุ่มลูกค้าร้านของฝาก', ask: 'ร้านนี้มีลูกค้าทั้งหมดกี่คน', group: 'ลูกค้าร้านของฝาก', boxA: 'แค่ผ้าไหม', boxB: 'แค่เครื่องเงิน', size: [30, 300] }),
  doing('แนบ', 'แนบสำเนาบัตร', 'แนบรูปถ่าย', 'อย่าง', { open: (v) => `มีใบสมัครส่งมา ${v} ชุด`, start: 'ในใบสมัครที่ส่งมา', ask: 'มีใบสมัครทั้งหมดกี่ชุด', group: 'ใบสมัครที่ส่งมา', unit: 'ชุด', who: 'ใบสมัคร', boxA: 'แค่สำเนาบัตร', boxB: 'แค่รูปถ่าย', size: [30, 400] }),
];
/** A setting with its two things in either order. */
export const circle = (r: Rng): Circle => {
  const s = r.pick(CIRCLES);
  return r.chance(0.5) ? s : { ...s, a: s.b, b: s.a, onlyA: s.onlyB, onlyB: s.onlyA, boxA: s.boxB, boxB: s.boxA };
};
export interface Parts { onlyA: number; onlyB: number; both: number; none: number }
/** Four different numbers of members that together fit the setting; `all` leaves nobody outside both circles. */
export const parts = (r: Rng, s: Circle, most: number, all = false): Parts => {
  const top = Math.min(most, Math.floor(s.size[1] * 0.4)), p = { onlyA: r.int(5, top), onlyB: r.int(5, top), both: r.int(4, Math.ceil(top * 0.7)), none: all ? 0 : r.int(3, Math.min(30, Math.ceil(top * 0.6)) ) }, total = p.onlyA + p.onlyB + p.both + p.none;
  need(total >= s.size[0] && total <= s.size[1] && new Set(Object.values(p)).size === 4);
  return p;
};
/** The lesson's last line: the four boxes written out and added up to everybody. */
export const boxes = (s: Circle, p: Parts, sign = ''): string => {
  const v = [p.onlyA, p.both, p.onlyB, p.none].map((x) => n(x));
  return `ตรวจด้วยสี่ช่อง ${s.boxA} ${v[0] ?? ''} ทั้งคู่ ${v[1] ?? ''} ${s.boxB} ${v[2] ?? ''} ไม่เลย ${v[3] ?? ''} รวม ${v.join(' + ')} = ${n(p.onlyA + p.both + p.onlyB + p.none)}${sign}`;
};
/** A percent of a whole, worked out from ร้อยละ 10 as the lesson does. */
export const percentOf = (q: number, whole: number, unit: string): string => {
  const ten = whole / 10, head = `ร้อยละ 10 ของ ${n(whole)} คือ ${n(whole)} ÷ 10 = ${n(ten)}`, value = (whole * q) / 100;
  if (q === 10) return `${head} ${unit}`;
  if (q === 25) return `ร้อยละ 25 ของ ${n(whole)} คือ ${n(whole)} ÷ 4 = ${n(value)} ${unit}`;
  if (q === 5) return `${head} ร้อยละ 5 คือครึ่งหนึ่ง ได้ ${n(value)} ${unit}`;
  if (q % 10 === 0) return `${head} ร้อยละ ${n(q)} จึงเป็น ${n(ten)} × ${n(q / 10)} = ${n(value)} ${unit}`;
  const tens = Math.floor(q / 10) * ten;
  return `${head} ร้อยละ ${n(q - 5)} เป็น ${n(tens)} ร้อยละ 5 เป็น ${n(ten / 2)} รวม ${n(tens)} + ${n(ten / 2)} = ${n(value)} ${unit}`;
};
