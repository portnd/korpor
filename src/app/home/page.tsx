import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { unitPlace, unitById } from '@/content/library';
import { roundById } from '@/content/rounds';
import type { PlanStep, PracticeWhy } from '@/engine/daily';
import { masteryOf } from '@/engine/learner';
import { SKILLS, type SubjectId } from '@/engine/taxonomy';
import { requireUser } from '@/server/current-user';
import { db } from '@/server/db';
import { getHome } from '@/server/study';
import { thaiDate } from '@/ui/format';
import { ContinueButton } from '@/ui/ContinueButton';
import { LinkPending } from '@/ui/LinkPending';
import { ReadinessPanel } from '@/ui/ReadinessPanel';
import { Hero } from '@/ui/Scene';
import { Disclaimer, Shell } from '@/ui/Shell';
import { IconTile, SkillTile } from '@/ui/SkillTile';
import { StartButton } from '@/ui/StartButton';

export const metadata: Metadata = { title: 'วันนี้' };

const PRACTICE_WHY: Record<PracticeWhy, string> = {
  today: 'ถามเฉพาะสิ่งที่เรียนแล้วในเรื่องนี้',
  mix: 'เรื่องที่เรียนแล้ว สลับกันเพื่อฝึกดูว่าข้อไหนใช้วิธีไหน',
  'raises-pass': 'ฝึกเรื่องนี้ตอนนี้เพิ่มโอกาสผ่านได้มากที่สุดต่อนาที',
  'find-level': 'ยังมีคำตอบจากคุณน้อย ฝึกแล้วจะรู้ระดับจริง',
};
function describe(s: PlanStep): { title: string; why: string } {
  switch (s.kind) {
    case 'diagnostic': return { title: 'วัดระดับ', why: `${String(s.count)} ข้อ ครบสามวิชา เพื่อรู้ว่าควรเริ่มตรงไหน` };
    case 'review': return { title: `ทบทวน ${String(s.count)} ข้อ`, why: 'ข้อที่คุณกำลังจะลืม ทบทวนตอนนี้จำได้นานที่สุด' };
    case 'lesson': return { title: `อ่านสรุป: ${SKILLS[s.skill].nameTh}`, why: 'อ่านวิธีทำก่อน แล้วค่อยฝึก' };
    case 'unit': {
      const place = unitPlace(s.unit), own = unitById(s.unit)?.unit.title ?? 'บทเรียน', title = place === null ? own : `${SKILLS[place.skill].nameTh} บทที่ ${String(place.n)} ${own}`;
      return s.why === 'learn' ? { title: `เรียน: ${title}`, why: 'ลองทำ ดูวิธี แล้วทดสอบท้ายบท' } : { title: `เช็กอีกรอบ: ${title}`, why: 'ข้อใหม่ 5 ข้อ ดูว่าเว้นไปแล้วยังทำได้ไหม' };
    }
    case 'practice': return { title: `ฝึก ${String(s.count)} ข้อ: ${s.skills.map((k) => SKILLS[k].nameTh).join(', ')}`, why: PRACTICE_WHY[s.why] };
    case 'mock': return { title: 'สอบเสมือนจริง', why: '100 ข้อ 3 ชั่วโมง หาช่วงว่างยาว ๆ แล้วทำรวดเดียว' };
  }
}
/** The one subject a step belongs to, if there is one: it colours the step. */
function subjectOf(s: PlanStep): SubjectId | undefined {
  const skills = s.kind === 'practice' ? s.skills : s.kind === 'lesson' ? [s.skill] : s.kind === 'unit' ? [unitPlace(s.unit)?.skill].filter((k) => k !== undefined) : [];
  const found = new Set(skills.map((k) => SKILLS[k].subject));
  return found.size === 1 ? [...found][0] : undefined;
}
function Tile({ s, done }: { s: PlanStep; done: boolean }): ReactNode {
  if (done) return <IconTile icon="done" />;
  const skill = s.kind === 'lesson' ? s.skill : s.kind === 'unit' ? unitPlace(s.unit)?.skill : s.kind === 'practice' && s.skills.length === 1 ? s.skills[0] : undefined;
  return skill !== undefined ? <SkillTile skill={skill} /> : <IconTile icon={s.kind === 'review' ? 'review' : s.kind === 'diagnostic' ? 'level' : s.kind === 'mock' ? 'exam' : 'mix'} />;
}
function Go({ s, plain }: { s: PlanStep; plain: boolean }): ReactNode {
  if (s.kind === 'lesson') return <Link className={`btn ${plain ? 'btn-plain' : 'btn-main'}`} href={`/lesson/${s.skill}`}>อ่าน<LinkPending /></Link>;
  if (s.kind === 'unit' && s.why === 'learn') return <Link className={`btn ${plain ? 'btn-plain' : 'btn-main'}`} href={`/unit/${s.unit}`}>เรียน<LinkPending /></Link>;
  return <StartButton kind={s.kind} plain={plain} label={`เริ่ม ${describe(s).title}`} {...('count' in s ? { count: s.count } : {})} {...(s.kind === 'practice' ? { skills: s.skills, ...(s.why === 'today' || s.why === 'mix' ? { taughtOnly: true } : {}) } : s.kind === 'unit' ? { unit: s.unit } : {})}>เริ่ม</StartButton>;
}

export default async function Page(): Promise<ReactNode> {
  const user = await requireUser(), home = await getHome(db(), user.id, new Date());
  if (home === null) redirect('/setup');
  const { profile, plan, ranked, learner, recent } = home, round = roundById(profile.round);
  const next = plan.findIndex((p) => !p.done);
  return (
    <Shell active="/home">
      <Hero done={plan.length === 0 ? 3 : Math.round((7 * plan.filter((p) => p.done).length) / plan.length)} party={plan.length > 0 && next < 0}>
        <p>{round === undefined ? 'ยังไม่ได้เลือกรอบสอบ' : home.daysToExam !== null && home.daysToExam > 0 ? <>{round.label} <strong className="whitespace-nowrap">อีก {home.daysToExam} วัน</strong></> : <>สอบ {round.label} แล้ว <Link className="link" href="/setup">แจ้งผลสอบ</Link></>}</p>
        <h1 className="mt-1">{next < 0 ? `วันนี้ครบแล้ว คุณ${user.name}` : <><span className="inline-block">สวัสดีคุณ{user.name}</span> <span className="inline-block">วันนี้ทำตามนี้</span></>}</h1>
      </Hero>
      {home.openMock !== null && <Link href={`/session/${home.openMock}`} className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl border-2 bg-sheet p-4 active:bg-tint sm:px-6 border-pencil"><span>มีข้อสอบเสมือนจริงที่ยังไม่ส่ง เวลายังเดินอยู่</span><span className="link font-semibold">กลับไปทำต่อ</span></Link>}
      {home.unfinished !== null && <Link href={`/session/${home.unfinished.id}`} className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl border-2 bg-sheet p-4 active:bg-tint sm:px-6 border-rule"><span>ทำค้างไว้: {home.unfinished.title}</span><span className="link font-semibold">ทำต่อ</span></Link>}
      <div className={`mt-5 grid items-start gap-5 ${profile.diagnosed ? 'lg:grid-cols-[1.5fr_1fr]' : ''}`}>
        <div className="space-y-5">
          {plan.length > 0 && <ol className="sheet p-2 sm:p-3">
            {plan.map(({ step, done, waits }, i) => {
              const d = describe(step), now = i === next;
              return (
                <li key={i} data-subject={subjectOf(step)} className={`relative flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl p-3 sm:flex-nowrap sm:p-4 ${now ? 'bg-tint' : ''}`}>
                  {i < plan.length - 1 && <i aria-hidden="true" className="absolute -bottom-3 left-[2.4rem] top-[4.7rem] z-[1] hidden border-l-3 border-dotted border-pop/60 sm:block" />}
                  <span className={`self-start rounded-2xl ${now ? 'bg-sheet [&>*]:bg-sheet' : ''}`}><Tile s={step} done={done} /></span>
                  <div className="min-w-0 flex-1"><h2 className={`!text-lg !leading-snug ${done ? 'text-soft' : ''}`}>{d.title}</h2><p className={now ? '' : 'text-soft'}>{d.why}</p><p className="text-sm text-soft">ราว {step.minutes} นาที</p></div>
                  {done ? <strong className="shrink-0 text-good">เสร็จแล้ว</strong> : waits ? <span className="shrink-0 text-sm text-soft">เรียนบทก่อนหน้านี้ก่อน</span> : <div className="w-full shrink-0 sm:w-auto [&_.btn]:w-full sm:[&_.btn]:min-w-24"><Go s={step} plain={!now} /></div>}
                </li>
              );
            })}
          </ol>}
          {!profile.diagnosed && (
            <div className="sheet flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-5 sm:px-7">
              <div className="flex-1 basis-60"><h2 className="!text-lg">หรือเริ่มเรียนก่อนก็ได้</h2><p className="text-soft">เลือกเรื่องที่อยากรู้ แล้วค่อยกลับมาวัดระดับทีหลัง</p></div>
              <Link href="/learn" className="btn btn-plain w-full sm:w-auto">เลือกบทเรียน</Link>
            </div>
          )}
          {home.more.length > 0 && (
            <section className="sheet flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-5 sm:px-7">
              <div className="flex-1 basis-60">
                <h2 className="!text-lg">ยังมีแรง เรียนต่อได้เลย</h2>
                <ul className="mt-1 text-soft">{home.more.map((s, i) => <li key={i}>{describe(s).title} <span className="whitespace-nowrap text-sm">ราว {s.minutes} นาที</span></li>)}</ul>
                <p className="mt-1 text-sm text-soft">หรือพักก่อนก็ได้ พรุ่งนี้มีแผนใหม่ให้</p>
              </div>
              <div className="w-full sm:w-auto"><ContinueButton /></div>
            </section>
          )}
          {profile.diagnosed && (
            <section className="sheet p-5 sm:p-7">
              <h2>ฝึกเรื่องไหนคุ้มที่สุดตอนนี้</h2>
              <ul className="mt-3">
                {ranked.slice(0, 5).map((v) => <li key={v.skill}><Link className="-mx-2 flex min-h-16 items-center gap-3 rounded-2xl px-2 py-1.5 hover:bg-paper active:bg-tint" href={`/lesson/${v.skill}`}><SkillTile skill={v.skill} /><span className="grow font-semibold">{SKILLS[v.skill].nameTh}</span><span className="shrink-0 text-sm tabular-nums text-soft">ทำได้ราว {Math.round(masteryOf(learner[SKILLS[v.skill].subject], v.skill).expected * 10) * 10}%</span></Link></li>)}
              </ul>
              <p className="mt-2 text-sm text-soft">เรียงจากคะแนนที่น่าจะเพิ่ม น้ำหนักในข้อสอบ และเวลาที่ต้องใช้</p>
            </section>
          )}
        </div>
        {profile.diagnosed && (
          <div className="grid items-start gap-5 md:grid-cols-2 lg:grid-cols-1">
            <ReadinessPanel r={home.readiness} />
            {plan.every((p) => p.step.kind !== 'mock') && home.openMock === null && <section className="sheet p-5 sm:p-7"><h2>สอบเสมือนจริง</h2><p className="mb-4 mt-1 text-soft">100 ข้อ 3 ชั่วโมง ตัดสินตามเกณฑ์ผ่านของวุฒิคุณ</p><StartButton kind="mock" plain>เริ่มสอบ</StartButton></section>}
          </div>
        )}
      </div>
      {recent.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3">ที่ทำไปแล้ว</h2>
          <ul className="sheet divide-y divide-rule">{recent.map((r) => <li key={r.id}><Link href={`/session/${r.id}`} className="flex min-h-12 flex-wrap items-center gap-x-4 px-4 py-2.5 hover:bg-tint sm:px-6"><span className="grow">{r.title}</span><span className="tabular-nums">{r.correct}/{r.total}</span><span className="text-sm text-soft">{thaiDate(r.finishedAt)}</span></Link></li>)}</ul>
        </section>
      )}
      <div className="mt-8"><Disclaimer /></div>
    </Shell>
  );
}
