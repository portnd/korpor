import Link from 'next/link';
import type { ReactNode } from 'react';
import { COMPLETE_TOPICS } from '@/content/complete';
import { unitsOf, type LoadedUnit } from '@/content/library';
import { SKILLS, skillsOf, type SkillId, type SubjectId } from '@/engine/taxonomy';
import { NEW_UNIT, unitOpen, unitStatus, type UnitProgress, type UnitStatus } from '@/engine/units';
import { LinkPending } from './LinkPending';
import { SkillTile } from './SkillTile';

type Progress = ReadonlyMap<string, UnitProgress>;
const STATUS: Record<UnitStatus, string> = { new: '', learning: 'เรียนค้างไว้', passed: 'ผ่านบทนี้แล้ว', kept: 'แม่นแล้ว' };
const statusOf = (u: LoadedUnit, progress: Progress): UnitStatus => unitStatus(progress.get(u.unit.id) ?? NEW_UNIT);

/** How many units of a topic are passed. One passed unit must never read as a finished topic. */
export function topicProgress(skill: SkillId, progress: Progress): { passed: number; total: number; text: string; complete: boolean } {
  const units = unitsOf(skill);
  const passed = units.filter((u) => ['passed', 'kept'].includes(statusOf(u, progress))).length, total = units.length, complete = COMPLETE_TOPICS.includes(skill);
  return { passed, total, complete, text: passed === 0 ? `${String(total)} บท` : complete ? `ผ่าน ${String(passed)} จาก ${String(total)} บท` : `ผ่าน ${String(passed)} บท` };
}

/** The unit to take next in a topic: the first not passed that is not resting until another day. */
export const unitToTake = (skill: SkillId, progress: Progress, endOfDay: Date): LoadedUnit['unit'] | null =>
  unitsOf(skill).find((u) => { const p = progress.get(u.unit.id) ?? NEW_UNIT; return p.stage === 0 && unitOpen(p, endOfDay); })?.unit ?? null;

/** One clear way into the lessons, above the long list. */
export function TakeNext({ id, title, started, from }: { id: string; title: string; started: boolean; from?: string }): ReactNode {
  return (
    <Link href={`/unit/${id}${from === undefined ? (started ? '?open=resume' : '') : `?from=${from}${started ? '&open=resume' : ''}`}`} className="sheet flex flex-wrap items-center justify-between gap-x-5 gap-y-3 p-4 hover:border-pop active:bg-tint sm:px-5">
      <span className="min-w-0 flex-1 basis-56"><span className="block text-sm font-semibold text-print">{started ? 'เรียนค้างไว้' : 'บทต่อไปของคุณ'}</span><span className="font-semibold">{title}</span></span>
      <span className="btn btn-main w-full sm:w-auto">{started ? 'เรียนต่อจากหน้าที่ค้างไว้ ›' : 'เริ่มเรียนบทนี้ ›'}</span><LinkPending />
    </Link>
  );
}

/** The units of one topic in teaching order, with where the learner stands in each. */
export function UnitList({ units, progress }: { units: readonly LoadedUnit[]; progress: Progress }): ReactNode {
  return (
    <ol className="sheet divide-y divide-rule overflow-hidden">
      {units.map((u, i) => {
        const { unit } = u, state = statusOf(u, progress), status = STATUS[state], finished = state === 'passed' || state === 'kept';
        return (
          <li key={unit.id}><Link href={`/unit/${unit.id}`} className="flex min-h-14 items-center gap-3.5 px-3.5 py-3 hover:bg-tint active:bg-tint sm:px-5">
            <span className={`bubble ${finished ? 'bubble-good' : state === 'learning' ? 'bubble-on' : ''}`}>{i + 1}</span>
            <span className="grow"><span className="font-semibold">{unit.title}</span><span className="block text-sm text-soft">{unit.goal}</span></span>
            <span className={`shrink-0 text-sm ${status === '' ? 'text-soft' : `font-semibold ${finished ? 'text-good' : 'text-print'}`}`}>{status === '' ? `${String(unit.minutes)} นาที` : status}</span><LinkPending />
          </Link></li>
        );
      })}
    </ol>
  );
}

/** Topics of a subject that have units, each folded until it is wanted. The one in progress stays open. */
export function UnitTopics({ subject, progress }: { subject: SubjectId; progress: Progress }): ReactNode {
  return (
    <div className="grid items-start gap-3 lg:grid-cols-2">
      {skillsOf(subject).filter((k) => unitsOf(k).length > 0).map((k) => {
        const { passed, total, text, complete } = topicProgress(k, progress), started = unitsOf(k).some((u) => statusOf(u, progress) !== 'new');
        return (
          <details key={k} className="group open:lg:col-span-2" open={started && passed < total}>
            <summary className="sheet relative flex min-h-19 items-center gap-3.5 overflow-hidden px-3.5 py-3 transition-colors hover:border-pop group-open:border-pop sm:px-4">
              <SkillTile skill={k} />
              <span className="grow"><span className="font-semibold">{SKILLS[k].nameTh}</span>{!complete && <span className="block text-sm text-soft">ยังเขียนไม่ครบเรื่อง จะมีบทเพิ่ม</span>}</span>
              <span className={`flex shrink-0 items-center gap-2 text-sm tabular-nums ${passed > 0 ? 'font-semibold text-print' : 'text-soft'}`}>{text}<svg aria-hidden="true" viewBox="0 0 12 12" className="size-3 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 4l4 4 4-4" /></svg></span>
              {passed > 0 && <i aria-hidden="true" className="absolute bottom-0 left-0 h-1 bg-pop" style={{ width: `${String((100 * passed) / total)}%` }} />}
            </summary>
            <div className="mt-2"><UnitList units={unitsOf(k)} progress={progress} /></div>
          </details>
        );
      })}
    </div>
  );
}
