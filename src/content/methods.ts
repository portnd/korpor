import type { SkillId } from '../engine/taxonomy.ts';

/**
 * Methods a learner can practise on their own. Only generated topics are listed: their questions never run out.
 * A written topic has a handful per method, so it is practised one method at a time through its units.
 */
export const METHODS: Readonly<Record<string, { skill: SkillId; nameTh: string }>> = {
  'series.arithmetic': { skill: 'series', nameTh: 'บวกหรือลบเท่ากันทุกครั้ง' },
  'series.geometric': { skill: 'series', nameTh: 'คูณหรือหารเท่ากันทุกครั้ง' },
  'series.second-order': { skill: 'series', nameTh: 'ผลต่างเพิ่มทีละเท่ากัน' },
  'series.multiply-add': { skill: 'series', nameTh: 'คูณแล้วบวก' },
  'series.interleaved': { skill: 'series', nameTh: 'สองชุดสลับกัน' },
  'series.additive': { skill: 'series', nameTh: 'เอาตัวหน้ามาบวกกัน' },
  'series.difference-geometric': { skill: 'series', nameTh: 'ผลต่างคูณเท่ากัน' },
  'series.alternating': { skill: 'series', nameTh: 'ทำสลับสองแบบ' },
  'series.cubes': { skill: 'series', nameTh: 'เลขยกกำลังสาม' },
  'series.rising-multiplier': { skill: 'series', nameTh: 'ตัวคูณเพิ่มขึ้นเรื่อย ๆ' },
  'series.interleaved-mixed': { skill: 'series', nameTh: 'สองชุดสลับกัน คนละแบบ' },
  'series.third-order': { skill: 'series', nameTh: 'ผลต่างซ้อนสามชั้น' },
  'math.discount': { skill: 'math-percent', nameTh: 'ลดราคา' },
  'math.cost-price': { skill: 'math-percent', nameTh: 'ต้นทุน กำไร ขาดทุน' },
  'math.percent-chain': { skill: 'math-percent', nameTh: 'เพิ่มหรือลดหลายครั้ง' },
  'math.interest': { skill: 'math-percent', nameTh: 'ดอกเบี้ย' },
  'math.share-ratio': { skill: 'math-ratio', nameTh: 'แบ่งตามอัตราส่วน' },
  'math.average-member': { skill: 'math-ratio', nameTh: 'ค่าเฉลี่ยเปลี่ยนเมื่อมีคนเพิ่ม' },
  'math.weighted-average': { skill: 'math-ratio', nameTh: 'ค่าเฉลี่ยของสองกลุ่ม' },
  'math.mixture': { skill: 'math-ratio', nameTh: 'ส่วนผสม' },
  'math.meeting': { skill: 'math-rate', nameTh: 'รถสองคันเจอกัน' },
  'math.average-speed': { skill: 'math-rate', nameTh: 'ความเร็วเฉลี่ยไปกลับ' },
  'math.work-together': { skill: 'math-rate', nameTh: 'ช่วยกันทำงาน' },
  'math.workers-days': { skill: 'math-rate', nameTh: 'จำนวนคนกับจำนวนวัน' },
  'math.lcm-bells': { skill: 'math-number', nameTh: 'ค.ร.น.' },
  'math.two-sets': { skill: 'math-number', nameTh: 'เซตสองวง' },
  'math.handshakes': { skill: 'math-number', nameTh: 'นับคู่' },
  'math.posts': { skill: 'math-number', nameTh: 'ปักเสา' },
  'math.draw-balls': { skill: 'math-number', nameTh: 'ความน่าจะเป็น' },
  'math.heads-legs': { skill: 'math-equation', nameTh: 'นับหัวนับขา' },
  'math.ages': { skill: 'math-equation', nameTh: 'อายุ' },
  'math.two-prices': { skill: 'math-equation', nameTh: 'ของสองอย่าง ราคาสองบิล' },
  'math.consecutive': { skill: 'math-equation', nameTh: 'จำนวนเรียงติดกัน' },
  'table.average': { skill: 'table', nameTh: 'หาค่าเฉลี่ย' },
  'table.total-difference': { skill: 'table', nameTh: 'หาผลต่างของยอดรวม' },
  'table.share': { skill: 'table', nameTh: 'คิดเป็นร้อยละของทั้งหมด' },
  'table.percent-change': { skill: 'table', nameTh: 'เพิ่มหรือลดกี่เปอร์เซ็นต์' },
  'table.projection': { skill: 'table', nameTh: 'คาดการณ์ปีถัดไป' },
  'table.fastest-growth': { skill: 'table', nameTh: 'ใครเพิ่มเร็วที่สุด' },
};
export const methodsOf = (skill: SkillId): { id: string; nameTh: string }[] =>
  Object.entries(METHODS).filter(([, m]) => m.skill === skill).map(([id, m]) => ({ id, nameTh: m.nameTh }));
