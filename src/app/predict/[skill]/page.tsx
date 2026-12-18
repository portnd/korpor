import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { isShownSkill, SKILLS, SUBJECTS } from '@/engine/taxonomy';
import { requireUser } from '@/server/current-user';
import { db } from '@/server/db';
import { currentForecast, getProfile, predicted } from '@/server/study';
import { countText } from '@/ui/forecast-chart';
import { PredictList } from '@/ui/PredictList';
import { setOf } from '@/ui/ways';
import { Disclaimer, Shell } from '@/ui/Shell';
import { SkillTile } from '@/ui/SkillTile';

interface Props { params: Promise<{ skill: string }>; searchParams: Promise<{ set?: string | string[] }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { skill } = await params;
  return { title: isShownSkill(skill) ? `เก็งข้อสอบ ${SKILLS[skill].nameTh}` : 'ไม่พบเรื่องนี้' };
}

export default async function Page({ params, searchParams }: Props): Promise<ReactNode> {
  const { skill } = await params, user = await requireUser();
  if (!isShownSkill(skill)) notFound();
  if ((await getProfile(db(), user.id)) === null) redirect('/setup');
  const set = setOf((await searchParams).set), items = predicted(skill, set);
  const { subject, topic } = SKILLS[skill], expected = currentForecast()[subject].find((t) => t.topic === topic);
  return (
    <Shell active="/predict" subject={subject}>
      <article className="mx-auto max-w-3xl">
        <Link href="/predict" className="btn btn-plain -mt-2 mb-3 !min-h-11 !px-3.5">‹ เลือกเรื่องอื่น</Link>
        <div className="flex items-center gap-4 sm:gap-5"><SkillTile skill={skill} big /><div><p className="text-print">{SUBJECTS[subject].nameTh}</p><h1 className="!leading-snug">เก็งข้อสอบ {SKILLS[skill].nameTh}</h1></div></div>
        <p className="mt-4 text-lg">{expected === undefined ? '' : `ปีหน้าคาดว่าออก${topic === 'math' ? 'ทั้งกลุ่มคณิต' : ''} ${countText(expected.mean)} `}นี่คือข้อยากชุดที่ {set} ลองตอบก่อน หรือกดดูวิธีทำเลยก็ได้ ไม่มีการเก็บคะแนน</p>
        <div className="mt-8">{items.length === 0 ? <p>เรื่องนี้ยังไม่มีข้อยากพอ</p> : <PredictList items={items} skill={skill} set={set} />}</div>
        <div className="mt-10"><Disclaimer /></div>
      </article>
    </Shell>
  );
}
