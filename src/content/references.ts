/**
 * A learner reading an explanation should never have to scroll back to understand it, so it says what it relies on
 * instead of pointing at it: "มาตรา 52 ให้กระทรวงมหาดไทยช่วย", never "ดูแถวแรกของตาราง" or "เหมือนตัวอย่างที่แล้ว".
 */
const POINTERS = [
  /ดูแถว|แถว(?:แรก|สุดท้าย|ที่\S+)\s?ของตาราง|(?:ตรงกับ|ดู|ไล่|ตาม|ใช้)\S*\s?(?:\S+\s)?ในตาราง|ตาราง(?:ข้างบน|ด้านบน)/,
  /ตัวอย่าง(?:ก่อน|ที่แล้ว|บน)/,
  /(?:เหมือน|คล้าย|เท่า|เท่ากับ|ต่างจาก|เดียวกับ)(?:ข้อ|เรื่อง)(?:ก่อน|ที่แล้ว)|สองตัวอย่างแรก/,
  /ในรายการ(?:นี้|ด้านบน|ของมาตรา|ที่มาตรา)?(?:\s|$)/,
];
export const pointsElsewhere = (text: string): boolean => POINTERS.some((p) => p.test(text));

/** Fields that explain an answer. Paragraphs are left out: they sit right beside the table they introduce. */
const EXPLAINS = new Set(['notes', 'answer', 'given', 'steps', 'why', 'again', 'trap']);
/** Every explanation inside a unit, lesson or question file that sends the reader somewhere else. */
export function pointersIn(content: unknown, explains = false): string[] {
  if (typeof content === 'string') return explains && pointsElsewhere(content) ? [content] : [];
  if (Array.isArray(content)) return content.flatMap((x) => pointersIn(x, explains));
  if (typeof content !== 'object' || content === null) return [];
  // A worked step that carries pictures keeps its words in `text`.
  return Object.entries(content).flatMap(([key, value]) => pointersIn(value, EXPLAINS.has(key) || (explains && key === 'text')));
}
