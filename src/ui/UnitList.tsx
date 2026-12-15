import Link from 'next/link';
import type { ReactNode } from 'react';
import { COMPLETE_TOPICS } from '@/content/complete';
import { unitsOf, type LoadedUnit } from '@/content/library';
import { SKILLS, skillsOf, type SkillId, type SubjectId } from '@/engine/taxonomy';
import { NEW_UNIT, unitStatus, type UnitProgress, type UnitStatus } from '@/engine/units';
import { LinkPending } from './LinkPending';

type Progress = ReadonlyMap<string, UnitProgress>;
const STATUS: Record<UnitStatus, string> = { new: '', learning: 'เรียนค้างไว้', passed: 'ผ่านบทนี้แล้ว', kept: 'แม่นแล้ว' };
const statusOf = (u: LoadedUnit, progress: Progress): UnitStatus => unitStatus(progress.get(u.unit.id) ?? NEW_UNIT);

/** How many units of a topic are passed. One passed unit must never read as a finished topic. */
export function topicProgress(skill: SkillId, progress: Progress): { passed: number; total: number; text: string; complete: boolean } {
  const units = unitsOf(skill);
  const passed = units.filter((u) => ['passed', 'kept'].includes(statusOf(u, progress))).length, total = units.length, complete = COMPLETE_TOPICS.includes(skill);
  return { passed, total, complete, text: passed === 0 ? `${String(total)} บท` : complete ? `ผ่าน ${String(passed)} จาก ${String(total)} บท` : `ผ่าน ${String(passed)} บท` };
}

/** The units of one topic in teaching order, with where the learner stands in each. */
export function UnitList({ units, progress }: { units: readonly LoadedUnit[]; progress: Progress }): ReactNode {
  return (
    <ol className="sheet divide-y divide-rule">
      {units.map((u, i) => {
        const { unit } = u, status = STATUS[statusOf(u, progress)];
        return (
          <li key={unit.id}><Link href={`/unit/${unit.id}`} className="flex min-h-14 items-center justify-between gap-4 px-4 py-3 hover:bg-tint active:bg-tint sm:px-6">
            <span><span className="font-semibold"><span className="tabular-nums text-soft">{i + 1}.</span> {unit.title}</span><span className="block text-sm text-soft">{unit.goal}</span></span>
            <span className={`shrink-0 text-sm ${status === '' ? 'text-soft' : 'font-semibold text-print'}`}>{status === '' ? `${String(unit.minutes)} นาที` : status}</span><LinkPending />
          </Link></li>
        );
      })}
    </ol>
  );
}

/** Topics of a subject that have units, each folded until it is wanted. The one in progress stays open. */
export function UnitTopics({ subject, progress }: { subject: SubjectId; progress: Progress }): ReactNode {
  return (
    <div className="space-y-3">
      {skillsOf(subject).filter((k) => unitsOf(k).length > 0).map((k) => {
        const { passed, total, text, complete } = topicProgress(k, progress), started = unitsOf(k).some((u) => statusOf(u, progress) !== 'new');
        return (
          <details key={k} className="group" open={started && passed < total}>
            <summary className="flex min-h-14 items-center justify-between gap-4 rounded-lg border border-rule bg-sheet px-4 py-3 hover:bg-tint sm:px-6">
              <span><span className="font-semibold">{SKILLS[k].nameTh}</span>{!complete && <span className="block text-sm text-soft">ยังเขียนไม่ครบเรื่อง จะมีบทเพิ่ม</span>}</span>
              <span className={`flex shrink-0 items-center gap-2 text-sm tabular-nums ${passed > 0 ? 'font-semibold text-print' : 'text-soft'}`}>{text}<svg aria-hidden="true" viewBox="0 0 12 12" className="size-3 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 4l4 4 4-4" /></svg></span>
            </summary>
            <div className="mt-2"><UnitList units={unitsOf(k)} progress={progress} /></div>
          </details>
        );
      })}
    </div>
  );
}
