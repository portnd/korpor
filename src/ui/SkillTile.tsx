import type { ReactNode } from 'react';
import { SKILLS, type SkillId } from '@/engine/taxonomy';

/** What each topic looks like on paper, short enough for a small tile. */
const GLYPH: Record<SkillId, string> = {
  series: '2 4 8', 'math-percent': '%', 'math-ratio': '3:5', 'math-rate': 'กม./ชม.', 'math-number': '1 2 3', 'math-equation': 'x =', operator: '3★5', table: 'ตาราง', symbolic: 'A ≥ B',
  puzzle: 'ก ข ค', logic: 'ถ้า…', quantity: 'ก ? ข', sufficiency: '(1) (2)', figure: '▲ ●', analogy: 'ก : ข', ordering: 'ก→ข', usage: 'คำไทย', reading: 'อ่าน',
  'en-conversation': '“Hi!”', 'en-grammar': 'is/are', 'en-vocabulary': 'Aa', 'en-reading': 'Read',
  'admin-org': 'กรม', 'good-gov': 'ก.พ.ร.', 'admin-procedure': 'คำสั่ง', tort: 'ชดใช้', criminal: 'ม.157', ethics: 'ซื่อตรง',
};
const BOX = 'grid shrink-0 place-items-center rounded-2xl font-display font-medium leading-none';

/** A coloured label for a topic. Its name always stands beside it as text. */
export function SkillTile({ skill, big = false }: { skill: SkillId; big?: boolean }): ReactNode {
  const glyph = GLYPH[skill], wide = glyph.replace(/\p{M}/gu, '').length;
  return <span aria-hidden="true" data-subject={SKILLS[skill].subject} className={`${BOX} bg-tint text-print ${big ? `size-18 ${wide > 5 ? 'text-base' : 'text-xl'}` : `size-12 ${wide > 5 ? 'text-[0.7rem]' : wide > 4 ? 'text-xs' : 'text-sm'}`}`}>{glyph}</span>;
}

const ICONS = {
  done: 'M6 12.5l4 4L18.500 8',
  review: 'M19 12a7 7 0 1 1-2.200-5.100M19 4v4h-4',
  level: 'M6 18v-4M12 18V10M18 18V6',
  mix: 'M5 7h4l6 10h4M5 17h4l1.500-2.500M13.500 9.500L15 7h4',
  exam: 'M12 7.500V12l3 2M12 5a7.500 7.500 0 1 1 0 15 7.500 7.500 0 0 1 0-15ZM10 2.500h4',
} as const;
/** The same tile for steps that are not about one topic, and for a step that is done. */
export function IconTile({ icon }: { icon: keyof typeof ICONS }): ReactNode {
  return <span aria-hidden="true" className={`${BOX} size-12 ${icon === 'done' ? 'bg-good text-print-ink' : 'bg-tint text-print'}`}><svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[icon]} /></svg></span>;
}
