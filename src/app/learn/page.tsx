import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { library } from '@/content/library';
import { masteryOf, type Mastery } from '@/engine/learner';
import { SKILL_IDS, skillsOf, SKILLS, SUBJECT_IDS, SUBJECTS } from '@/engine/taxonomy';
import { requireUser } from '@/server/current-user';
import { db } from '@/server/db';
import { currentForecast, getProfile, lessonsRead, loadLearner, unitProgress, unitToResume } from '@/server/study';
import { LinkPending } from '@/ui/LinkPending';
import { unitTitle } from '@/ui/plan';
import { Hero } from '@/ui/Scene';
import { Shell } from '@/ui/Shell';
import { TakeNext, topicProgress, UnitTopics } from '@/ui/UnitList';

export const metadata: Metadata = { title: 'บทเรียน' };
const MASTERY: Record<Mastery, [string, number]> = { new: ['ยังไม่เริ่ม', 0], building: ['กำลังฝึก', 1], close: ['ใกล้แม่น', 2], strong: ['แม่นแล้ว', 3] };

export default async function Page(): Promise<ReactNode> {
  const user = await requireUser(), [profile, learner, read, progress] = await Promise.all([getProfile(db(), user.id), loadLearner(db(), user.id), lessonsRead(db(), user.id), unitProgress(db(), user.id)]);
  if (profile === null) redirect('/setup');
  const left = await unitToResume(db(), user.id), forecast = currentForecast(), passed = SKILL_IDS.reduce((n, k) => n + topicProgress(k, progress).passed, 0);
  return (
    <Shell active="/learn">
      <Hero done={Math.round((7 * passed) / library().units.length)}>
        <h1>บทเรียน</h1>
        <p className="mt-2">{passed === 0 ? `มี ${String(library().units.length)} บท เลือกเรื่องที่อยากเรียนได้เลย` : <>คุณผ่านแล้ว <strong>{passed}</strong> จาก {library().units.length} บท</>}</p>
      </Hero>
      {left !== null && <div className="mt-5"><TakeNext id={left} title={unitTitle(left)} started from="/learn" /></div>}
      <section className="mt-8" aria-labelledby="units">
        <h2 id="units" className="!text-2xl">เรียนทีละวิธี</h2>
        <p className="mb-6 mt-1 max-w-2xl text-soft">อ่านวิธีทำข้อยากพร้อมเฉลย แล้วทำข้อสอบระดับจริง 5 ข้อ บทละราว 10 ถึง 15 นาที แตะชื่อเรื่องเพื่อดูบทข้างใน</p>
        <div className="space-y-10">{SUBJECT_IDS.map((s) => <section key={s} data-subject={s} aria-labelledby={`units-${s}`}><h3 id={`units-${s}`} className="mb-3 !text-xl text-print">{SUBJECTS[s].nameTh}</h3><UnitTopics subject={s} progress={progress} /></section>)}</div>
      </section>
      <h2 className="mt-14 !text-2xl">สรุปครบทุกหัวข้อ</h2>
      <p className="mt-1 max-w-3xl text-soft">อ่านวิธีทำแล้วฝึกต่อได้ทันที “แม่นแล้ว” ต้องตอบอย่างน้อย 12 ข้อและทำได้สม่ำเสมอ ไม่ใช่ถูกติดกันครั้งเดียว</p>
      <div className="mt-7 space-y-9">
        {SUBJECT_IDS.map((s) => (
          <section key={s} data-subject={s} aria-labelledby={s}>
            <h3 id={s} className="mb-3 !text-xl text-print">{SUBJECTS[s].nameTh}</h3>
            <ul className="sheet divide-y divide-rule overflow-hidden">
              {skillsOf(s).map((k) => {
                const [label, dots] = MASTERY[masteryOf(learner[s], k).label], topic = forecast[s].find((t) => t.topic === SKILLS[k].topic);
                const shared = skillsOf(s).filter((x) => SKILLS[x].topic === SKILLS[k].topic).length > 1;
                return (
                  <li key={k}><Link href={`/lesson/${k}`} className="grid min-h-14 grid-cols-[1fr_auto] items-center gap-x-4 px-4 py-2.5 hover:bg-tint sm:grid-cols-[1fr_11rem_8rem] sm:px-6">
                    <span><span className="font-semibold">{SKILLS[k].nameTh}</span>{read.has(k) && <span className="ml-2 text-sm text-soft">อ่านแล้ว</span>}</span>
                    <span className="order-last col-span-2 text-sm text-soft sm:order-none sm:col-span-1">{topic !== undefined && (topic.mean < 0.75 ? 'ออกน้อย' : `${shared ? 'ทั้งกลุ่ม' : 'คาดว่าออก'} ราว ${String(Math.round(topic.mean))} ข้อ`)}</span>
                    <span className="flex items-center justify-end gap-2 text-sm"><span aria-hidden="true" className="flex gap-1">{[1, 2, 3].map((i) => <i key={i} className={`size-2.5 rounded-full border-[1.5px] border-pop ${i <= dots ? 'bg-pop' : ''}`} />)}</span>{label}</span><LinkPending />
                  </Link></li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </Shell>
  );
}
