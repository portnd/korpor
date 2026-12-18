import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { COMPLETE_TOPICS } from '@/content/complete';
import { unitById, unitPlace } from '@/content/library';
import { SKILLS } from '@/engine/taxonomy';
import { NEW_UNIT, opensAt, unitOpen } from '@/engine/units';
import { requireUser } from '@/server/current-user';
import { db } from '@/server/db';
import { endOfDay, gateWaiting, getProfile, unitPracticeLeft, unitProgress } from '@/server/study';
import { thaiDate } from '@/ui/format';
import { UnitRunner } from '@/ui/UnitRunner';
import { backLabel, safeFrom, withFrom } from '@/ui/ways';

interface Props { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string | string[]; open?: string | string[] }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: unitById((await params).id)?.unit.title ?? 'ไม่พบบทเรียน' };
}

export default async function Page({ params, searchParams }: Props): Promise<ReactNode> {
  const { id } = await params, user = await requireUser(), found = unitById(id);
  if (found === null) notFound();
  if ((await getProfile(db(), user.id)) === null) redirect('/setup');
  const p = (await unitProgress(db(), user.id)).get(id) ?? NEW_UNIT;
  const { skill, title, goal, minutes, steps, again, stimuli, source } = found.unit;
  const date = p.dueAt === null ? '' : thaiDate(p.dueAt.toISOString());
  const waiting = unitOpen(p, endOfDay(new Date())) ? null
    : p.stage === 3 ? 'คุณยังทำได้แม้เว้นไปหลายวัน' : p.stage > 0 ? `ระบบจะพากลับมาทำข้อใหม่ในวันที่ ${date}` : `เมื่อกี้ยังไม่ผ่านสองรอบ พักก่อนแล้วกลับมาวันที่ ${date} จะจำได้ดีกว่า`;
  // A unit opens on its front page. Only "carry on" from a page in the middle goes straight back to that page.
  const resume = opensAt(p, steps.length);
  const place = unitPlace(id), next = p.stage > 0 ? place?.next ?? null : null;
  // Out leads to where the learner came from: today's plan, the list of lessons, or else this unit's topic.
  const query = await searchParams, from = safeFrom(query.from), out = from === null || from.startsWith('/unit/') ? `/lesson/${skill}` : from;
  return <UnitRunner topic={place === null ? '' : `${SKILLS[skill].nameTh} บทที่ ${String(place.n)}${COMPLETE_TOPICS.includes(skill) ? ` จาก ${String(place.total)}` : ''}`} unit={{ id, skill, title, goal, minutes, steps, again, stimuli, source }} at={query.open === 'resume' && typeof resume === 'number' && resume > 0 && resume < steps.length ? resume : 'cover'} resume={resume} stage={p.stage} waiting={waiting} exit={{ href: out, label: backLabel(out) }} next={next === null ? null : { href: withFrom(`/unit/${next.id}`, from), title: next.title }}
    around={{ before: place?.previous == null ? null : { href: withFrom(`/unit/${place.previous.id}`, from), title: place.previous.title }, after: place?.next == null ? null : { href: withFrom(`/unit/${place.next.id}`, from), title: place.next.title } }} testWaiting={await gateWaiting(db(), user.id, id)} left={await unitPracticeLeft(db(), user.id, id)} />;
}
