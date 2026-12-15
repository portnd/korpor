import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { masteryOf, type Mastery } from '@/engine/learner';
import { skillsOf, SKILLS, SUBJECT_IDS, SUBJECTS } from '@/engine/taxonomy';
import { requireUser } from '@/server/current-user';
import { db } from '@/server/db';
import { currentForecast, getProfile, lessonsRead, loadLearner } from '@/server/study';
import { Shell } from '@/ui/Shell';

export const metadata: Metadata = { title: 'บทเรียน' };
const MASTERY: Record<Mastery, [string, number]> = { new: ['ยังไม่เริ่ม', 0], building: ['กำลังฝึก', 1], close: ['ใกล้แม่น', 2], strong: ['แม่นแล้ว', 3] };

export default async function Page(): Promise<ReactNode> {
  const user = await requireUser(), [profile, learner, read] = await Promise.all([getProfile(db(), user.id), loadLearner(db(), user.id), lessonsRead(db(), user.id)]);
  if (profile === null) redirect('/setup');
  const forecast = currentForecast();
  return (
    <Shell active="/learn">
      <h1>บทเรียนทั้งหมด</h1>
      <p className="mt-1 max-w-2xl text-soft">ครบทุกหัวข้อในขอบเขตวิชา “แม่นแล้ว” ต้องตอบอย่างน้อย 12 ข้อและทำได้สม่ำเสมอ ไม่ใช่ถูกติดกันครั้งเดียว</p>
      <div className="mt-7 space-y-9">
        {SUBJECT_IDS.map((s) => (
          <section key={s} aria-labelledby={s}>
            <h2 id={s} className="mb-3">{SUBJECTS[s].nameTh}</h2>
            <ul className="sheet divide-y divide-rule">
              {skillsOf(s).map((k) => {
                const [label, dots] = MASTERY[masteryOf(learner[s], k).label], topic = forecast[s].find((t) => t.topic === SKILLS[k].topic);
                const shared = skillsOf(s).filter((x) => SKILLS[x].topic === SKILLS[k].topic).length > 1;
                return (
                  <li key={k}><Link href={`/lesson/${k}`} className="grid min-h-14 grid-cols-[1fr_auto] items-center gap-x-4 px-4 py-2.5 hover:bg-tint sm:grid-cols-[1fr_11rem_8rem] sm:px-6">
                    <span><span className="font-semibold">{SKILLS[k].nameTh}</span>{read.has(k) && <span className="ml-2 text-sm text-soft">อ่านแล้ว</span>}</span>
                    <span className="order-last col-span-2 text-sm text-soft sm:order-none sm:col-span-1">{topic !== undefined && (topic.mean < 0.75 ? 'ออกน้อย' : `${shared ? 'ทั้งกลุ่ม' : 'คาดว่าออก'} ราว ${String(Math.round(topic.mean))} ข้อ`)}</span>
                    <span className="flex items-center justify-end gap-2 text-sm"><span aria-hidden="true" className="flex gap-1">{[1, 2, 3].map((i) => <i key={i} className={`size-2.5 rounded-full border ${i <= dots ? 'border-lead bg-lead' : 'border-print'}`} />)}</span>{label}</span>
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
