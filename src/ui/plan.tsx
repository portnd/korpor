import Link from 'next/link';
import type { ReactNode } from 'react';
import { unitById, unitPlace } from '@/content/library';
import type { PlanStep, PracticeWhy } from '@/engine/daily';
import { SKILLS, type SubjectId } from '@/engine/taxonomy';
import { LinkPending } from './LinkPending';
import { IconTile, SkillTile } from './SkillTile';
import { StartButton } from './StartButton';

const PRACTICE_WHY: Record<PracticeWhy, string> = {
  today: 'ถามเฉพาะสิ่งที่เรียนแล้วในเรื่องนี้',
  mix: 'เรื่องที่เรียนแล้ว สลับกันเพื่อฝึกดูว่าข้อไหนใช้วิธีไหน',
  'raises-pass': 'ฝึกเรื่องนี้ตอนนี้เพิ่มโอกาสผ่านได้มากที่สุดต่อนาที',
  'find-level': 'ยังมีคำตอบจากคุณน้อย ฝึกแล้วจะรู้ระดับจริง',
};
/** A unit by topic, place and name. */
export function unitTitle(id: string): string {
  const place = unitPlace(id), own = unitById(id)?.unit.title ?? 'บทเรียน';
  return place === null ? own : `${SKILLS[place.skill].nameTh} บทที่ ${String(place.n)} ${own}`;
}
export function describeStep(s: PlanStep): { title: string; why: string } {
  switch (s.kind) {
    case 'diagnostic': return { title: 'วัดระดับ', why: `${String(s.count)} ข้อ ครบสามวิชา เพื่อรู้ว่าควรเริ่มตรงไหน` };
    case 'review': return { title: `ทบทวน ${String(s.count)} ข้อ`, why: 'ข้อที่คุณกำลังจะลืม ทบทวนตอนนี้จำได้นานที่สุด' };
    case 'lesson': return { title: `อ่านสรุป: ${SKILLS[s.skill].nameTh}`, why: 'อ่านวิธีทำก่อน แล้วค่อยฝึก' };
    case 'unit': return s.why === 'learn' ? { title: `เรียน: ${unitTitle(s.unit)}`, why: 'อ่านวิธีทำพร้อมเฉลย แล้วทำข้อสอบระดับจริง' } : { title: `เช็กอีกรอบ: ${unitTitle(s.unit)}`, why: 'ข้อใหม่ 5 ข้อ ดูว่าเว้นไปแล้วยังทำได้ไหม' };
    case 'practice': return { title: `ฝึก ${String(s.count)} ข้อ: ${s.skills.map((k) => SKILLS[k].nameTh).join(', ')}`, why: PRACTICE_WHY[s.why] };
    case 'mock': return { title: 'สอบเสมือนจริง', why: '100 ข้อ 3 ชั่วโมง หาช่วงว่างยาว ๆ แล้วทำรวดเดียว' };
  }
}
/** The one subject a step belongs to, if there is one: it colours the step. */
export function subjectOf(s: PlanStep): SubjectId | undefined {
  const skills = s.kind === 'practice' ? s.skills : s.kind === 'lesson' ? [s.skill] : s.kind === 'unit' ? [unitPlace(s.unit)?.skill].filter((k) => k !== undefined) : [];
  const found = new Set(skills.map((k) => SKILLS[k].subject));
  return found.size === 1 ? [...found][0] : undefined;
}
export function StepTile({ s, done = false }: { s: PlanStep; done?: boolean }): ReactNode {
  if (done) return <IconTile icon="done" />;
  const skill = s.kind === 'lesson' ? s.skill : s.kind === 'unit' ? unitPlace(s.unit)?.skill : s.kind === 'practice' && s.skills.length === 1 ? s.skills[0] : undefined;
  return skill !== undefined ? <SkillTile skill={skill} /> : <IconTile icon={s.kind === 'review' ? 'review' : s.kind === 'diagnostic' ? 'level' : s.kind === 'mock' ? 'exam' : 'mix'} />;
}
/** What the button of a step says: what pressing it begins, never a bare "เริ่ม". */
const STARTS: Record<Exclude<PlanStep['kind'], 'lesson'>, string> = { diagnostic: 'เริ่มวัดระดับ', review: 'เริ่มทบทวน', unit: 'เริ่มเช็กบทนี้', practice: 'เริ่มฝึก', mock: 'เริ่มสอบเสมือนจริง' };
/** Opens a step. Whatever it opens leads back to today's page. */
export function StepButton({ s, plain, children }: { s: PlanStep; plain: boolean; children?: ReactNode }): ReactNode {
  const look = `btn ${plain ? 'btn-plain' : 'btn-main'}`;
  if (s.kind === 'lesson') return <Link className={look} href={`/lesson/${s.skill}`}>{children ?? 'อ่านสรุป ›'}<LinkPending /></Link>;
  if (s.kind === 'unit' && s.why === 'learn') return <Link className={look} href={`/unit/${s.unit}?from=/home`}>{children ?? 'เริ่มเรียนบทนี้ ›'}<LinkPending /></Link>;
  return <StartButton kind={s.kind} plain={plain} from="/home" label={`เริ่ม ${describeStep(s).title}`} {...('count' in s ? { count: s.count } : {})} {...(s.kind === 'practice' ? { skills: s.skills, ...(s.why === 'today' || s.why === 'mix' ? { taughtOnly: true } : {}) } : s.kind === 'unit' ? { unit: s.unit } : {})}>{children ?? `${STARTS[s.kind]} ›`}</StartButton>;
}
