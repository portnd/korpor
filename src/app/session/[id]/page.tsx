import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { unitPlace } from '@/content/library';
import { SKILLS, SUBJECT_IDS, SUBJECTS } from '@/engine/taxonomy';
import { NEW_UNIT, unitOpen } from '@/engine/units';
import { requireUser } from '@/server/current-user';
import { db } from '@/server/db';
import { endOfDay, getHome, getSession, StudyError, unitProgress, type SessionView } from '@/server/study';
import { minutesText } from '@/ui/format';
import { NextUp } from '@/ui/NextUp';
import { MockRunner } from '@/ui/MockRunner';
import { PracticeRunner } from '@/ui/PracticeRunner';
import { ReadinessPanel } from '@/ui/ReadinessPanel';
import { ReviewList } from '@/ui/ReviewList';
import { Hero } from '@/ui/Scene';
import { Shell } from '@/ui/Shell';
import { Strip } from '@/ui/Strip';
import { UnitResult } from '@/ui/UnitResult';
import { backLabel, safeFrom } from '@/ui/ways';

export const metadata: Metadata = { title: 'ชุดข้อสอบ' };

async function Result({ view, userId, from }: { view: SessionView; userId: string; from: string | null }): Promise<ReactNode> {
  const r = view.result;
  if (r === null) return null;
  const mock = view.kind === 'mock', now = new Date(), today = await getHome(db(), userId, now), home = view.kind === 'diagnostic' ? today : null;
  const drilled = view.practised, progress = drilled === null ? undefined : (await unitProgress(db(), userId)).get(drilled);
  const inPlan = from === null || from === '/home';
  const next = today === null || home !== null ? null : (
    <NextUp home={today} from={from} skills={view.again} ended={{
      planned: inPlan, again: !mock && view.again.length > 0,
      unit: drilled === null ? null : { id: drilled, set: 'drill', passed: (progress?.stage ?? 0) > 0, rest: !unitOpen({ ...(progress ?? NEW_UNIT), stage: 0 }, endOfDay(now)) && (progress?.stage ?? 0) === 0, next: unitPlace(drilled)?.next?.id ?? null },
    }} />
  );
  const right = SUBJECT_IDS.reduce((n, s) => n + r.subjects[s].correct, 0);
  const failed = SUBJECT_IDS.filter((s) => r.subjects[s].total > 0 && !r.subjects[s].passed);
  const weak = r.skills.filter((s) => s.lost > 0).slice(0, 3);
  return (
    <Shell active="/home">
      <Hero done={view.total === 0 ? 0 : Math.round((7 * right) / view.total)} party={(mock && r.passed) || (!mock && home === null && right === view.total)}>
      <p>{view.title}</p>
      <h1>{mock ? (r.passed ? 'ผ่านครบสามวิชาในชุดนี้' : <>ชุดนี้ยังไม่ผ่าน <span className="inline-block">{failed.length === SUBJECT_IDS.length ? 'ทั้งสามวิชา' : `ติดที่วิชา${failed.map((s) => SUBJECTS[s].shortTh).join('และวิชา')}`}</span></>) : view.kind === 'diagnostic' ? 'รู้จุดเริ่มต้นแล้ว' : `ถูก ${String(right)} จาก ${String(view.total)} ข้อ`}</h1>
      </Hero>
      {!mock && next}
      <div className="mt-8 space-y-8">
        {mock && (
          <section className="sheet space-y-5 p-5 sm:p-7" aria-label="คะแนนรายวิชา">
            {SUBJECT_IDS.map((s) => { const x = r.subjects[s]; return (
              <div key={s} data-subject={s}>
                <div className="mb-1.5 flex flex-wrap justify-between gap-x-4"><h2 className="!text-lg">{SUBJECTS[s].nameTh}</h2><strong className={x.passed ? 'text-good' : 'text-wrong'}>{x.passed ? 'ผ่าน' : `ขาดอีก ${String(x.need - x.correct)} ข้อ`}</strong></div>
                <Strip total={x.total} filled={x.correct} need={x.need} label={`ถูก ${String(x.correct)} จาก ${String(x.total)} ต้องได้ ${String(x.need)}`} />
                <p className="mt-1.5 text-sm tabular-nums">ได้ <strong>{x.correct}</strong> จาก {x.total} ({Math.round(x.percent)}%) เกณฑ์ {x.needPercent}% คือ {x.need} ข้อ</p>
              </div>
            ); })}
            {(r.unanswered > 0 || r.luckyGuesses > 0) && <p className="text-soft">{r.unanswered > 0 && `ไม่ได้ตอบ ${String(r.unanswered)} ข้อ `}{r.luckyGuesses > 0 && `เดาแล้วถูก ${String(r.luckyGuesses)} ข้อ อย่าเพิ่งนับว่าทำได้`}</p>}
          </section>
        )}
        {home !== null && <><ReadinessPanel r={home.readiness} /><div><Link href="/home" className="btn btn-main">ดูแผนวันนี้</Link><p className="mt-2 text-sm text-soft">25 ข้อยังบอกได้คร่าว ๆ ยิ่งฝึก ตัวเลขยิ่งแม่น</p></div></>}
        {mock && weak.length > 0 && (
          <section className="sheet p-5 sm:p-7">
            <h2>แก้ตรงไหนก่อน</h2>
            <p className="mb-4 mt-1 text-soft">หัวข้อที่เสียคะแนนมากที่สุด</p>
            <ul className="divide-y divide-rule">{weak.map((s) => <li key={s.skill}><Link className="link flex min-h-12 items-center font-semibold" href={`/lesson/${s.skill}`}>เรียนเรื่อง{SKILLS[s.skill].nameTh}</Link></li>)}</ul>
          </section>
        )}
        {mock && next}
        {view.kind !== 'review' && r.skills.length > 1 && (
          <section>
            <h2 className="mb-3">แยกตามหัวข้อ</h2>
            <div className="sheet overflow-x-auto"><table className="w-full text-left tabular-nums"><thead><tr className="text-sm text-soft"><th scope="col" className="px-4 py-2 font-normal sm:px-6">หัวข้อ</th><th scope="col" className="px-2 py-2 text-right font-normal">ถูก</th><th scope="col" className="px-4 py-2 text-right font-normal sm:px-6">เวลา</th></tr></thead>
              <tbody>{r.skills.map((s) => <tr key={s.skill} className="border-t border-rule"><th scope="row" className="px-4 font-normal sm:px-6"><Link className="link flex min-h-12 items-center" href={`/lesson/${s.skill}`}>{SKILLS[s.skill].nameTh}</Link></th><td className="px-2 py-2.5 text-right">{s.correct}/{s.total}</td><td className="whitespace-nowrap px-4 py-2.5 text-right sm:px-6">{minutesText(s.seconds)}{s.overPace > 30 && <span className="block text-sm text-wrong">เกิน {minutesText(s.overPace)}</span>}</td></tr>)}</tbody></table></div>
          </section>
        )}
        <ReviewList sessionId={view.id} items={view.items} />
      </div>
    </Shell>
  );
}

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string | string[] }> }): Promise<ReactNode> {
  const { id } = await params, user = await requireUser(), from = safeFrom((await searchParams).from);
  let view: SessionView;
  try { view = await getSession(db(), user.id, id, new Date()); } catch (e) { if (e instanceof StudyError) notFound(); throw e; }
  if (view.finished && view.unit !== null) {
    const now = new Date(), [progress, home] = await Promise.all([unitProgress(db(), user.id), getHome(db(), user.id, now)]);
    return <UnitResult view={view} unitId={view.unit} progress={progress} now={now} home={home} from={from} />;
  }
  if (view.finished) return <Result view={view} userId={user.id} from={from} />;
  const out = from ?? (view.unit === null ? '/home' : `/unit/${view.unit}`);
  return view.kind === 'mock' ? <MockRunner session={view} /> : <PracticeRunner session={view} exit={{ href: out, label: backLabel(out) }} />;
}
