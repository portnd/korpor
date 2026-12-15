import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { roundById } from '@/content/rounds';
import type { PlanStep } from '@/engine/daily';
import { masteryOf } from '@/engine/learner';
import { SKILLS } from '@/engine/taxonomy';
import { requireUser } from '@/server/current-user';
import { db } from '@/server/db';
import { getHome } from '@/server/study';
import { thaiDate } from '@/ui/format';
import { ReadinessPanel } from '@/ui/ReadinessPanel';
import { Disclaimer, Shell } from '@/ui/Shell';
import { StartButton } from '@/ui/StartButton';

export const metadata: Metadata = { title: 'วันนี้' };

function describe(s: PlanStep): { title: string; why: string } {
  switch (s.kind) {
    case 'diagnostic': return { title: 'วัดระดับ', why: `${String(s.count)} ข้อ ครบสามวิชา เพื่อรู้ว่าควรเริ่มตรงไหน` };
    case 'review': return { title: `ทบทวน ${String(s.count)} ข้อ`, why: 'ข้อที่คุณกำลังจะลืม ทบทวนตอนนี้จำได้นานที่สุด' };
    case 'lesson': return { title: `บทเรียน: ${SKILLS[s.skill].nameTh}`, why: 'อ่านวิธีทำก่อน แล้วค่อยฝึก' };
    case 'practice': return { title: `ฝึก ${String(s.count)} ข้อ: ${s.skills.map((k) => SKILLS[k].nameTh).join(', ')}`, why: s.why === 'raises-pass' ? 'ฝึกเรื่องนี้ตอนนี้เพิ่มโอกาสผ่านได้มากที่สุดต่อนาที' : 'ยังมีคำตอบจากคุณน้อย ฝึกแล้วจะรู้ระดับจริง' };
    case 'mock': return { title: 'สอบเสมือนจริง', why: '100 ข้อ 3 ชั่วโมง หาช่วงว่างยาว ๆ แล้วทำรวดเดียว' };
  }
}
function Go({ s, plain }: { s: PlanStep; plain: boolean }): ReactNode {
  if (s.kind === 'lesson') return <Link className={`btn ${plain ? 'btn-plain' : 'btn-main'}`} href={`/lesson/${s.skill}`}>อ่าน</Link>;
  return <StartButton kind={s.kind} plain={plain} label={`เริ่ม ${describe(s).title}`} {...('count' in s ? { count: s.count } : {})} {...(s.kind === 'practice' ? { skills: s.skills } : {})}>เริ่ม</StartButton>;
}

export default async function Page(): Promise<ReactNode> {
  const user = await requireUser(), home = await getHome(db(), user.id, new Date());
  if (home === null) redirect('/setup');
  const { profile, plan, ranked, learner, recent } = home, round = roundById(profile.round);
  const next = plan.findIndex((p) => !p.done);
  return (
    <Shell active="/home">
      <p className="text-soft">{round === undefined ? 'ยังไม่ได้เลือกรอบสอบ' : home.daysToExam !== null && home.daysToExam > 0 ? <>{round.label} <strong className="text-ink">อีก {home.daysToExam} วัน</strong></> : <>สอบ {round.label} แล้ว <Link className="link" href="/setup">แจ้งผลสอบ</Link></>}</p>
      <h1 className="mt-1">{next < 0 ? `วันนี้ครบแล้ว คุณ${user.name}` : `สวัสดีคุณ${user.name} วันนี้ทำตามนี้`}</h1>
      {home.openMock !== null && <p className="mt-4 rounded-lg border-2 border-pencil bg-sheet p-4">มีข้อสอบเสมือนจริงที่ยังไม่ส่ง เวลายังเดินอยู่ <Link className="link font-semibold" href={`/session/${home.openMock}`}>กลับไปทำต่อ</Link></p>}
      {home.unfinished !== null && <p className="mt-4 rounded-lg border border-rule bg-sheet p-4">ทำค้างไว้: {home.unfinished.title} <Link className="link font-semibold" href={`/session/${home.unfinished.id}`}>ทำต่อ</Link></p>}
      <ol className="sheet mt-5 divide-y divide-rule">
        {plan.map(({ step, done }, i) => {
          const d = describe(step);
          return (
            <li key={i} className={`flex items-center gap-4 p-4 sm:px-6 sm:py-5 ${done ? 'text-soft' : ''}`}>
              <span className={`bubble ${done ? 'bubble-on' : ''}`} aria-hidden="true">{i + 1}</span>
              <div className="grow"><h2 className="!text-lg">{d.title}</h2><p className="text-soft">{d.why}</p><p className="text-sm text-soft">ราว {step.minutes} นาที</p></div>
              {done ? <strong className="shrink-0 text-print">เสร็จแล้ว</strong> : <div className="shrink-0"><Go s={step} plain={i !== next} /></div>}
            </li>
          );
        })}
      </ol>
      {next < 0 && <div className="mt-4 flex flex-wrap items-center gap-3"><StartButton kind="practice" skills={ranked.slice(0, 2).map((r) => r.skill)} count={10} plain>ฝึกต่ออีก 10 ข้อ</StartButton><span className="text-soft">หรือพักก่อน พรุ่งนี้มีแผนใหม่ให้</span></div>}
      {profile.diagnosed && (
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
          <ReadinessPanel r={home.readiness} />
          <div className="space-y-6">
            <section className="sheet p-5 sm:p-6">
              <h2>ฝึกเรื่องไหนคุ้มที่สุดตอนนี้</h2>
              <ul className="mt-3 divide-y divide-rule">
                {ranked.slice(0, 5).map((v) => <li key={v.skill} className="flex min-h-11 items-center justify-between gap-3 py-2"><Link className="link" href={`/lesson/${v.skill}`}>{SKILLS[v.skill].nameTh}</Link><span className="shrink-0 text-sm tabular-nums text-soft">ทำได้ราว {Math.round(masteryOf(learner[SKILLS[v.skill].subject], v.skill).expected * 10) * 10}%</span></li>)}
              </ul>
              <p className="mt-2 text-sm text-soft">เรียงจากคะแนนที่น่าจะเพิ่ม น้ำหนักในข้อสอบ และเวลาที่ต้องใช้</p>
            </section>
            {plan.every((p) => p.step.kind !== 'mock') && home.openMock === null && <section className="sheet p-5 sm:p-6"><h2>สอบเสมือนจริง</h2><p className="mb-3 mt-1 text-soft">100 ข้อ 3 ชั่วโมง ตัดสินตามเกณฑ์ผ่านของวุฒิคุณ</p><StartButton kind="mock" plain>เริ่มสอบ</StartButton></section>}
          </div>
        </div>
      )}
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
