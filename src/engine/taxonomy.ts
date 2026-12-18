export const SUBJECT_IDS = ['analytical', 'english', 'civics'] as const;
export type SubjectId = (typeof SUBJECT_IDS)[number];

export const SUBJECTS: Record<SubjectId, { nameTh: string; shortTh: string }> = {
  analytical: { nameTh: 'ความสามารถในการคิดวิเคราะห์', shortTh: 'คิดวิเคราะห์' },
  english: { nameTh: 'ภาษาอังกฤษ', shortTh: 'อังกฤษ' },
  civics: { nameTh: 'ความรู้และลักษณะการเป็นข้าราชการที่ดี', shortTh: 'ข้าราชการที่ดี' },
};

interface SkillDef {
  subject: SubjectId;
  /** Exam topic the skill counts toward; the forecast works at topic level. */
  topic: string;
  nameTh: string;
  /** Seconds a prepared candidate should need per question. */
  paceSeconds: number;
}

const defineSkills = <T extends Record<string, SkillDef>>(skills: T): T => skills;

export const SKILLS = defineSkills({
  series: { subject: 'analytical', topic: 'series', nameTh: 'อนุกรม', paceSeconds: 75 },
  'math-percent': { subject: 'analytical', topic: 'math', nameTh: 'ร้อยละ กำไร ขาดทุน', paceSeconds: 90 },
  'math-ratio': { subject: 'analytical', topic: 'math', nameTh: 'อัตราส่วน ส่วนผสม ค่าเฉลี่ย', paceSeconds: 90 },
  'math-rate': { subject: 'analytical', topic: 'math', nameTh: 'ระยะทาง ความเร็ว งาน', paceSeconds: 100 },
  'math-number': { subject: 'analytical', topic: 'math', nameTh: 'จำนวน เซต การนับ ความน่าจะเป็น', paceSeconds: 90 },
  'math-equation': { subject: 'analytical', topic: 'math', nameTh: 'โจทย์สมการ อายุ', paceSeconds: 90 },
  operator: { subject: 'analytical', topic: 'operator', nameTh: 'โอเปอเรเตอร์', paceSeconds: 75 },
  table: { subject: 'analytical', topic: 'table', nameTh: 'ตารางข้อมูล', paceSeconds: 80 },
  symbolic: { subject: 'analytical', topic: 'symbolic', nameTh: 'เงื่อนไขสัญลักษณ์', paceSeconds: 50 },
  puzzle: { subject: 'analytical', topic: 'puzzle', nameTh: 'เงื่อนไขภาษา', paceSeconds: 80 },
  logic: { subject: 'analytical', topic: 'logic', nameTh: 'การสรุปเหตุผล', paceSeconds: 60 },
  quantity: { subject: 'analytical', topic: 'quantity', nameTh: 'เปรียบเทียบเชิงปริมาณ', paceSeconds: 60 },
  sufficiency: { subject: 'analytical', topic: 'sufficiency', nameTh: 'ความเพียงพอของข้อมูล', paceSeconds: 75 },
  figure: { subject: 'analytical', topic: 'figure', nameTh: 'ความสัมพันธ์ของรูปภาพ', paceSeconds: 50 },
  analogy: { subject: 'analytical', topic: 'analogy', nameTh: 'อุปมาอุปไมย', paceSeconds: 35 },
  ordering: { subject: 'analytical', topic: 'ordering', nameTh: 'เรียงประโยค', paceSeconds: 75 },
  usage: { subject: 'analytical', topic: 'usage', nameTh: 'การใช้ภาษาไทย', paceSeconds: 45 },
  reading: { subject: 'analytical', topic: 'reading', nameTh: 'บทความและสรุปความ', paceSeconds: 90 },
  'en-conversation': { subject: 'english', topic: 'en-conversation', nameTh: 'บทสนทนา', paceSeconds: 50 },
  'en-grammar': { subject: 'english', topic: 'en-grammar', nameTh: 'ไวยากรณ์', paceSeconds: 50 },
  'en-vocabulary': { subject: 'english', topic: 'en-vocabulary', nameTh: 'คำศัพท์', paceSeconds: 40 },
  'en-reading': { subject: 'english', topic: 'en-reading', nameTh: 'การอ่าน', paceSeconds: 90 },
  'admin-org': { subject: 'civics', topic: 'admin-org', nameTh: 'ระเบียบบริหารราชการแผ่นดิน', paceSeconds: 45 },
  'good-gov': { subject: 'civics', topic: 'good-gov', nameTh: 'การบริหารกิจการบ้านเมืองที่ดี', paceSeconds: 45 },
  'admin-procedure': { subject: 'civics', topic: 'admin-procedure', nameTh: 'วิธีปฏิบัติราชการทางปกครอง', paceSeconds: 50 },
  tort: { subject: 'civics', topic: 'tort', nameTh: 'ความรับผิดทางละเมิดของเจ้าหน้าที่', paceSeconds: 45 },
  criminal: { subject: 'civics', topic: 'criminal', nameTh: 'ความผิดต่อตำแหน่งหน้าที่ราชการ', paceSeconds: 50 },
  ethics: { subject: 'civics', topic: 'ethics', nameTh: 'มาตรฐานทางจริยธรรม', paceSeconds: 40 },
});

export type SkillId = keyof typeof SKILLS;
/**
 * Topics no recall of the 2567-2569 papers names (docs/research/07-recent-papers-2567-2569.md).
 * Lessons, practice, plans and mock papers leave them out. Their content stays, so taking a topic off this list brings it back.
 */
export const HIDDEN_SKILLS: ReadonlySet<SkillId> = new Set<SkillId>(['figure', 'sufficiency', 'quantity', 'usage']);
/** Every topic, for content files and for what learners answered before a topic was hidden. */
export const ALL_SKILL_IDS = Object.keys(SKILLS) as SkillId[];
/** The topics learners see. */
export const SKILL_IDS = ALL_SKILL_IDS.filter((id) => !HIDDEN_SKILLS.has(id));
export const isSkillId = (value: string): value is SkillId => Object.hasOwn(SKILLS, value);
export const isShownSkill = (value: string): value is SkillId => isSkillId(value) && !HIDDEN_SKILLS.has(value);
export const skillsOf = (subject: SubjectId): SkillId[] =>
  SKILL_IDS.filter((id) => SKILLS[id].subject === subject);
