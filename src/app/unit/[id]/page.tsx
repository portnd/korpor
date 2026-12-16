import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { COMPLETE_TOPICS } from '@/content/complete';
import { unitById, unitPlace } from '@/content/library';
import { SKILLS } from '@/engine/taxonomy';
import { NEW_UNIT, unitOpen } from '@/engine/units';
import { requireUser } from '@/server/current-user';
import { db } from '@/server/db';
import { endOfDay, getProfile, unitPracticeLeft, unitProgress } from '@/server/study';
import { thaiDate } from '@/ui/format';
import { UnitRunner } from '@/ui/UnitRunner';

interface Props { params: Promise<{ id: string }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: unitById((await params).id)?.unit.title ?? 'ไม่พบบทเรียน' };
}

export default async function Page({ params }: Props): Promise<ReactNode> {
  const { id } = await params, user = await requireUser(), found = unitById(id);
  if (found === null) notFound();
  if ((await getProfile(db(), user.id)) === null) redirect('/setup');
  const p = (await unitProgress(db(), user.id)).get(id) ?? NEW_UNIT;
  const { skill, title, goal, minutes, steps, again, stimuli, source } = found.unit;
  const date = p.dueAt === null ? '' : thaiDate(p.dueAt.toISOString());
  const waiting = unitOpen(p, endOfDay(new Date())) ? null
    : p.stage === 3 ? 'คุณยังทำได้แม้เว้นไปหลายวัน' : p.stage > 0 ? `ระบบจะพากลับมาทำข้อใหม่ในวันที่ ${date}` : `เมื่อกี้ยังไม่ผ่านสองรอบ พักก่อนแล้วกลับมาวันที่ ${date} จะจำได้ดีกว่า`;
  // A passed unit opens on its status; a failed test opens on another worked example.
  const at = p.stage > 0 ? steps.length : p.tries > 0 ? 'again' : Math.min(p.step, steps.length);
  const place = unitPlace(id);
  return <UnitRunner topic={place === null ? '' : `${SKILLS[skill].nameTh} บทที่ ${String(place.n)}${COMPLETE_TOPICS.includes(skill) ? ` จาก ${String(place.total)}` : ''}`} unit={{ id, skill, title, goal, minutes, steps, again, stimuli, source }} at={at} stage={p.stage} waiting={waiting} left={await unitPracticeLeft(db(), user.id, id)} />;
}
