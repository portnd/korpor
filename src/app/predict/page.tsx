import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { skillsOf, SKILLS, SUBJECT_IDS, SUBJECTS } from '@/engine/taxonomy';
import { requireUser } from '@/server/current-user';
import { db } from '@/server/db';
import { currentForecast, getProfile, TARGET_YEAR } from '@/server/study';
import { countText } from '@/ui/forecast-chart';
import { Disclaimer, Shell } from '@/ui/Shell';
import { SkillTile } from '@/ui/SkillTile';

export const metadata: Metadata = { title: 'เก็งข้อสอบ' };

export default async function Page(): Promise<ReactNode> {
  const user = await requireUser();
  if ((await getProfile(db(), user.id)) === null) redirect('/setup');
  const forecast = currentForecast();
  return (
    <Shell active="/predict">
      <div className="mx-auto max-w-3xl space-y-8">
        <div>
          <h1>เก็งข้อสอบปี {TARGET_YEAR}</h1>
          <p className="mt-3 text-lg">เลือกเรื่อง แล้วดูข้อยากแบบที่ข้อสอบช่วงหลังออก พร้อมวิธีทำทีละขั้น และกับดักของตัวเลือกที่ผิด</p>
          <p className="mt-2 text-soft">ข้อเหล่านี้เราแต่งขึ้นเองตามแนวที่ผู้สอบเล่าไว้ ไม่ใช่ข้อสอบจริง <Link href="/forecast" className="link">ดูว่าเราเก็งจำนวนข้ออย่างไร</Link></p>
        </div>
        {SUBJECT_IDS.map((s) => (
          <section key={s} data-subject={s} className="sheet p-5 sm:p-7">
            <h2 className="mb-3 text-print">{SUBJECTS[s].nameTh}</h2>
            <ul className="divide-y divide-rule">
              {skillsOf(s).map((k) => {
                const topic = forecast[s].find((t) => t.topic === SKILLS[k].topic), shared = skillsOf(s).filter((x) => SKILLS[x].topic === SKILLS[k].topic).length > 1;
                return (
                  <li key={k}>
                    <Link href={`/predict/${k}`} className="flex min-h-16 items-center gap-4 py-2 hover:bg-tint">
                      <SkillTile skill={k} />
                      <span className="grow"><span className="font-semibold">{SKILLS[k].nameTh}</span>
                        {topic !== undefined && <span className="block text-sm text-soft">{shared ? 'คณิตทั้งกลุ่ม' : 'คาดว่าออก'} {countText(topic.mean)}</span>}</span>
                      <span className="shrink-0 font-semibold text-print">ดูข้อเก็ง ›</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <Disclaimer />
      </div>
    </Shell>
  );
}
