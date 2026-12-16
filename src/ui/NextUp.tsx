import Link from 'next/link';
import type { ReactNode } from 'react';
import { unitById, unitPlace } from '@/content/library';
import type { SkillId } from '@/engine/taxonomy';
import { GATE_SIZE, ROUND_SIZE } from '@/engine/units';
import type { HomeView } from '@/server/study';
import { ContinueButton } from './ContinueButton';
import { LinkPending } from './LinkPending';
import { describeStep, StepButton, StepTile, subjectOf, unitTitle } from './plan';
import { IconTile, SkillTile } from './SkillTile';
import { StartButton } from './StartButton';
import { backLabel, waysOn, withFrom, type Ended, type Way } from './ways';

interface Props {
  home: HomeView; ended: Omit<Ended, 'plan' | 'more'>;
  /** Where the set was opened from. */
  from: string | null;
  /** Topics for another round. */
  skills?: readonly SkillId[];
}
const skillOf = (unit: string): SkillId | undefined => unitPlace(unit)?.skill;
const tile = (skill: SkillId | undefined): ReactNode => (skill === undefined ? <IconTile icon="mix" /> : <SkillTile skill={skill} />);

/** After a set ends: one clear next step, the other ways on beside it, and the way back to where the learner came from. */
export function NextUp({ home, ended, from, skills = [] }: Props): ReactNode {
  const plan = home.plan.find((p) => !p.done && !p.waits)?.step ?? null;
  const [first, ...rest] = waysOn({ ...ended, plan, more: home.more.length > 0 });
  // Back from a unit's own questions means its topic: the unit itself is already behind the learner.
  const own = ended.unit === null ? undefined : skillOf(ended.unit.id), back = from === null || from.startsWith('/unit/') ? (own === undefined ? '/home' : `/lesson/${own}`) : from;
  const done = home.plan.filter((p) => p.done).length, total = home.plan.length;
  const unitLink = (id: string): string => withFrom(`/unit/${id}`, from === '/home' || from === '/learn' ? from : null);

  const about = (w: Way): { title: string; why: string; picture: ReactNode } => {
    switch (w.to) {
      case 'plan': return { title: describeStep(w.step).title, why: `${describeStep(w.step).why} ราว ${String(w.step.minutes)} นาที`, picture: <StepTile s={w.step} /> };
      case 'more': return { title: 'แผนวันนี้ครบแล้ว เก่งมาก', why: 'พักได้เลย หรือถ้ายังมีแรงก็เรียนต่อได้', picture: <IconTile icon="done" /> };
      case 'next-unit': return { title: unitTitle(w.unit), why: `บทถัดไปของเรื่องเดียวกัน ราว ${String(unitById(w.unit)?.unit.minutes ?? 15)} นาที`, picture: tile(skillOf(w.unit)) };
      case 'another-example': return { title: 'ดูวิธีทำอีกแบบก่อน', why: 'ตัวอย่างใหม่ 1 ข้อ ทำให้ดูทีละขั้น แล้วค่อยลองทดสอบอีกครั้ง', picture: tile(skillOf(w.unit)) };
      case 'test': return { title: 'พร้อมแล้ว ลองทดสอบท้ายบท', why: `ข้อใหม่ ${String(GATE_SIZE)} ข้อ ถ้ายังไม่มั่นใจ ฝึกเพิ่มก่อนก็ได้`, picture: tile(skillOf(w.unit)) };
      case 'drill': return { title: 'ฝึกบทนี้เพิ่ม', why: `ข้อที่ยังไม่เคยเจอ ${String(ROUND_SIZE)} ข้อ`, picture: tile(skillOf(w.unit)) };
      case 'again': return { title: 'ฝึกเรื่องนี้อีก 10 ข้อ', why: 'ถามเฉพาะที่เรียนแล้ว', picture: tile(skills.length === 1 ? skills[0] : undefined) };
    }
  };
  const button = (w: Way, plain: boolean): ReactNode => {
    const look = `btn ${plain ? 'btn-plain' : 'btn-main'}`;
    switch (w.to) {
      case 'plan': return <StepButton s={w.step} plain={plain}>{plain ? 'ทำแผนวันนี้ต่อ' : undefined}</StepButton>;
      case 'more': return <ContinueButton plain={plain} />;
      case 'next-unit': return <Link href={unitLink(w.unit)} className={look}>{plain ? 'บทถัดไปของเรื่องนี้' : 'เรียนบทถัดไป'}<LinkPending /></Link>;
      case 'another-example': return <Link href={unitLink(w.unit)} className={look}>ดูวิธีทำอีกแบบ<LinkPending /></Link>;
      case 'test': return <StartButton kind="unit" unit={w.unit} plain={plain} from={from ?? `/unit/${w.unit}`}>เริ่มทดสอบ</StartButton>;
      case 'drill': return <StartButton kind="unit-practice" unit={w.unit} plain={plain} from={from ?? `/unit/${w.unit}`}>{plain ? 'ฝึกบทนี้เพิ่ม' : 'เริ่มฝึก'}</StartButton>;
      case 'again': return <StartButton kind="practice" skills={[...skills]} taughtOnly plain={plain} from={back}>{plain ? 'ฝึกเรื่องนี้อีก 10 ข้อ' : 'ฝึกต่อ'}</StartButton>;
    }
  };
  const main = first === undefined ? null : about(first);
  return (
    <section aria-label="ทำอะไรต่อดี" className="mt-5">
      {first !== undefined && main !== null && (
        <div data-subject={first.to === 'plan' ? subjectOf(first.step) : undefined} className="sheet p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-4 sm:flex-nowrap">
            <span className="self-start">{main.picture}</span>
            <div className="min-w-0 flex-1 basis-40">{first.to !== 'more' && <p className="text-sm font-semibold text-print">ต่อไป</p>}<h2 className="!text-lg !leading-snug">{main.title}</h2><p className="text-soft">{main.why}</p></div>
            <div className="w-full shrink-0 sm:w-auto [&_.btn]:w-full sm:[&_.btn]:min-w-36">{button(first, false)}</div>
          </div>
          {total > 0 && <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-rule pt-3 text-sm text-soft"><span aria-hidden="true" className="flex gap-1.5">{home.plan.map((p, i) => <i key={i} className={`size-3 rounded-full border-2 border-pencil ${p.done ? 'bg-pencil' : ''}`} />)}</span>แผนวันนี้เสร็จแล้ว {done} จาก {total} อย่าง</p>}
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-3">
        {rest.map((w) => <div key={w.to}>{button(w, true)}</div>)}
        <Link href={back} className={`btn max-w-full !whitespace-normal text-center ${first === undefined ? 'btn-main' : 'btn-plain'}`}>{backLabel(back)}<LinkPending /></Link>
      </div>
    </section>
  );
}
