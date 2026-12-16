import type { Draft, Level, Template } from '../item.ts';
import type { Rng } from '../rng.ts';

type Quantifier = 'all' | 'none' | 'some' | 'some-not';
interface Claim { q: Quantifier; s: number; p: number }
/** A model lists which of the eight A/B/C regions contain somebody. */
type Model = number[];

const inSet = (region: number, set: number): boolean => ((region >> set) & 1) === 1;
function holdsIn(model: Model, { q, s, p }: Claim): boolean {
  const subject = model.filter((r) => inSet(r, s));
  if (q === 'all') return subject.every((r) => inSet(r, p));
  if (q === 'none') return subject.every((r) => !inSet(r, p));
  if (q === 'some') return subject.some((r) => inSet(r, p));
  return subject.some((r) => !inSet(r, p));
}
/** Every way to populate the regions with no group left empty, as everyday readers assume. */
const MODELS: Model[] = Array.from({ length: 256 }, (_, bits) =>
  Array.from({ length: 8 }, (_, r) => r).filter((r) => ((bits >> r) & 1) === 1),
).filter((m) => [0, 1, 2].every((set) => m.some((r) => inSet(r, set))));

export const entails = (premises: Claim[], c: Claim): boolean =>
  MODELS.filter((m) => premises.every((p) => holdsIn(m, p))).every((m) => holdsIn(m, c));
export const satisfiable = (claims: Claim[]): boolean => MODELS.some((m) => claims.every((c) => holdsIn(m, c)));

const GROUPS: [string, string, string][] = [
  ['ผู้เข้าอบรม', 'ผู้ผ่านการทดสอบ', 'ผู้ได้รับใบรับรอง'],
  ['ผู้ถือบัตรสมาชิก', 'ผู้ได้รับส่วนลด', 'ผู้ซื้อสินค้าออนไลน์'],
  ['นักวิ่งในชมรม', 'ผู้ตื่นเช้า', 'ผู้ดื่มกาแฟ'],
  ['พนักงานฝ่ายบัญชี', 'ผู้ใช้โปรแกรมใหม่', 'ผู้เข้าประชุมวันจันทร์'],
  ['อาสาสมัคร', 'ผู้บริจาคโลหิต', 'ผู้พักอยู่ในชุมชน'],
  ['นักศึกษาทุน', 'สมาชิกชมรมโต้วาที', 'ผู้พูดภาษาจีนได้'],
];
const say = (names: string[], { q, s, p }: Claim): string => {
  const [a, b] = [names[s] ?? '', names[p] ?? ''];
  if (q === 'all') return `${a}ทุกคนเป็น${b}`;
  if (q === 'none') return `ไม่มี${a}คนใดเป็น${b}`;
  if (q === 'some') return `${a}บางคนเป็น${b}`;
  return `${a}บางคนไม่เป็น${b}`;
};

const PREMISES: Record<1 | 2 | 3, [Quantifier, Quantifier][]> = {
  1: [['all', 'all'], ['all', 'none']],
  2: [['some', 'all'], ['none', 'all'], ['all', 'some']],
  3: [['some', 'none'], ['none', 'some'], ['all', 'all'], ['some-not', 'all']],
};

function syllogism(rng: Rng, level: Level): Draft | null {
  const tier = (level >= 3 ? 3 : level) as 1 | 2 | 3;
  const names = rng.shuffle(rng.pick(GROUPS));
  const [q1, q2] = rng.pick(PREMISES[tier]);
  const order = (a: number, b: number): [number, number] => (tier === 1 || rng.chance(0.5) ? [a, b] : [b, a]);
  const [s1, p1] = order(0, 1), [s2, p2] = order(1, 2);
  const premises: Claim[] = [{ q: q1, s: s1, p: p1 }, { q: q2, s: s2, p: p2 }];
  if (!satisfiable(premises)) return null;
  const conclusions: Claim[] = (['all', 'none', 'some', 'some-not'] as const).flatMap((q) => [{ q, s: 0, p: 2 }, { q, s: 2, p: 0 }]);
  const good = conclusions.filter((c) => entails(premises, c));
  const bad = rng.shuffle(conclusions.filter((c) => !entails(premises, c)));
  const stem = `กำหนดให้\n- ${say(names, premises[0] as Claim)}\n- ${say(names, premises[1] as Claim)}\nข้อใดสรุปได้ถูกต้อง`;
  const none = 'ยังสรุปความสัมพันธ์นี้แน่ชัดไม่ได้';
  if (good.length === 0) {
    if (level < 3) return null;
    return { pattern: 'logic.no-conclusion', stem, correct: none, wrong: bad.slice(0, 3).map((c) => say(names, c)),
      steps: ['วาดวงกลมแทนแต่ละกลุ่ม', `${String(names[0])}กับ${String(names[2])}วาดได้หลายแบบโดยไม่ขัดข้อมูล ทั้งแบบที่ซ้อนกันและไม่ซ้อนกัน`, 'จึงไม่มีข้อสรุปใดที่จริงเสมอ'],
      trap: 'ข้อความที่ "เป็นไปได้" ยังไม่ใช่ข้อความที่ "สรุปได้"' };
  }
  const key = rng.pick(good);
  return { pattern: `logic.${q1}-${q2}`, stem, correct: say(names, key), wrong: [...bad.slice(0, 2).map((c) => say(names, c)), none],
    steps: ['วาดวงกลมแทนแต่ละกลุ่มตามข้อมูลที่ให้', `ไม่ว่าจะวาดแบบใดโดยไม่ขัดข้อมูล ข้อความ "${say(names, key)}" จริงเสมอ`, 'ตัวเลือกอื่นวาดแบบที่ทำให้ไม่จริงได้ จึงสรุปไม่ได้'],
    trap: '"ทุกคนเป็น" กลับด้านไม่ได้ ก ทุกคนเป็น ข ไม่ได้แปลว่า ข ทุกคนเป็น ก' };
}

/** Cause, its negation, effect, its negation. */
const EVENTS: [string, string, string, string][] = [
  ['ฝนตกหนัก', 'ฝนไม่ได้ตกหนัก', 'ถนนหน้าสำนักงานน้ำท่วม', 'ถนนหน้าสำนักงานน้ำไม่ท่วม'],
  ['เอกสารครบ', 'เอกสารไม่ครบ', 'คำขอได้รับการพิจารณา', 'คำขอไม่ได้รับการพิจารณา'],
  ['ระบบล่ม', 'ระบบไม่ล่ม', 'เจ้าหน้าที่ต้องจดด้วยมือ', 'เจ้าหน้าที่ไม่ต้องจดด้วยมือ'],
  ['งบประมาณผ่าน', 'งบประมาณไม่ผ่าน', 'โครงการเริ่มในเดือนตุลาคม', 'โครงการไม่เริ่มในเดือนตุลาคม'],
  ['ไฟดับ', 'ไฟไม่ดับ', 'ลิฟต์หยุดทำงาน', 'ลิฟต์ทำงานตามปกติ'],
  ['หัวหน้าลงนาม', 'หัวหน้าไม่ได้ลงนาม', 'หนังสือถูกส่งออก', 'หนังสือไม่ถูกส่งออก'],
  ['วิทยากรมาถึง', 'วิทยากรมาไม่ถึง', 'การอบรมเริ่ม', 'การอบรมไม่เริ่ม'],
  ['ครบกำหนดชำระ', 'ยังไม่ครบกำหนดชำระ', 'ระบบส่งใบแจ้งเตือน', 'ระบบไม่ส่งใบแจ้งเตือน'],
];
function conditional(rng: Rng): Draft {
  const [p, notP, q, notQ] = rng.pick(EVENTS);
  const form = rng.pick(['ponens', 'tollens', 'converse', 'inverse'] as const);
  const fact = { ponens: p, tollens: notQ, converse: q, inverse: notP }[form];
  const none = 'ยังสรุปแน่ชัดไม่ได้';
  const correct = { ponens: q, tollens: notP, converse: none, inverse: none }[form];
  const wrong = { ponens: [notQ, notP, none], tollens: [p, q, none], converse: [p, notP, notQ], inverse: [q, notQ, p] }[form];
  return {
    pattern: `logic.${form}`,
    stem: `กำหนดให้\n- ถ้า${p} แล้ว${q}\n- ${fact}\nข้อใดสรุปได้ถูกต้อง`,
    correct, wrong,
    steps: {
      ponens: ['รู้ว่าเหตุเกิดแล้ว ผลจึงต้องเกิดตาม'],
      tollens: ['ผลไม่เกิด แปลว่าเหตุต้องไม่เกิด เพราะถ้าเหตุเกิด ผลต้องเกิดแล้ว'],
      converse: ['รู้แค่ว่าผลเกิด แต่ผลอาจมาจากเหตุอื่นก็ได้', 'จึงย้อนไปสรุปเหตุไม่ได้'],
      inverse: ['รู้แค่ว่าเหตุนี้ไม่เกิด แต่ผลอาจเกิดจากเหตุอื่นก็ได้', 'จึงสรุปผลไม่ได้'],
    }[form],
    trap: 'จาก "ถ้า ก แล้ว ข" สรุปได้สองทางเท่านั้น คือ ก เกิด ข ต้องเกิด และ ข ไม่เกิด ก ต้องไม่เกิด',
  };
}

export const logicTemplates: Template[] = [
  { id: 'logic-syllogism', skill: 'logic', levels: [1, 2, 3, 4], draw: syllogism, retired: true },
  { id: 'logic-conditional', skill: 'logic', levels: [1, 2, 3], draw: (rng) => conditional(rng), retired: true },
];
