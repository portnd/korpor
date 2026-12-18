import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { COMPLETE_TOPICS } from '@/content/complete';
import { isTaught } from '@/content/taught';
import { library, unitsOf } from '@/content/library';
import { methodsOf } from '@/content/methods';
import { isShownSkill, SKILLS, SUBJECTS } from '@/engine/taxonomy';
import { requireUser } from '@/server/current-user';
import { db } from '@/server/db';
import { endOfDay, getProfile, lessonsRead, loadTaught, unitProgress } from '@/server/study';
import { readLessonAction } from '../../actions';
import { Examples } from '@/ui/Examples';
import { LessonTable } from '@/ui/LessonTable';
import { Marked } from '@/ui/Question';
import { Shell } from '@/ui/Shell';
import { unitTitle } from '@/ui/plan';
import { SkillTile } from '@/ui/SkillTile';
import { StartButton } from '@/ui/StartButton';
import { TakeNext, topicProgress, UnitList, unitToTake } from '@/ui/UnitList';

interface Props { params: Promise<{ skill: string }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { skill } = await params;
  return { title: isShownSkill(skill) ? SKILLS[skill].nameTh : 'ไม่พบบทเรียน' };
}

export default async function Page({ params }: Props): Promise<ReactNode> {
  const { skill } = await params, user = await requireUser();
  if (!isShownSkill(skill)) notFound();
  if ((await getProfile(db(), user.id)) === null) redirect('/setup');
  const lesson = library().lessons.get(skill), read = (await lessonsRead(db(), user.id)).has(skill);
  const units = unitsOf(skill), methods = methodsOf(skill);
  const progress = await unitProgress(db(), user.id), done = topicProgress(skill, progress), take = unitToTake(skill, progress, endOfDay(new Date()));
  // Where units teach the topic, practice opens with the first unit taken and asks only what those units taught.
  const byUnits = COMPLETE_TOPICS.includes(skill), ready = !byUnits || isTaught(skill, await loadTaught(db(), user.id));
  const practise = <form action={readLessonAction}><input type="hidden" name="skill" value={skill} /><input type="hidden" name="kind" value="practice" /><input type="hidden" name="count" value="10" /><button className={`btn ${take === null ? 'btn-main' : 'btn-plain'} w-full sm:w-auto`}>{byUnits ? 'ฝึก 10 ข้อจากบทที่เรียนแล้ว' : 'ฝึก 10 ข้อ'}</button></form>;
  return (
    <Shell active="/learn" subject={SKILLS[skill].subject}>
      <article className="mx-auto max-w-3xl">
        <Link href="/learn" className="btn btn-plain -mt-2 mb-3 !min-h-11 !px-3.5">‹ บทเรียนทั้งหมด</Link>
        <div className="flex items-center gap-4 sm:gap-5"><SkillTile skill={skill} big /><div><p className="text-print">{SUBJECTS[SKILLS[skill].subject].nameTh}</p><h1 className="!leading-snug">{lesson?.title ?? SKILLS[skill].nameTh}</h1></div></div>
        {lesson === undefined ? <p className="my-5">บทเรียนเรื่องนี้ยังไม่พร้อม ฝึกทำข้อสอบได้ก่อน</p> : (
          <>
            <p className="mt-4 text-lg">{lesson.goal}</p>
            {take !== null && <div className="mt-5"><TakeNext id={take.id} title={unitTitle(take.id)} started={(progress.get(take.id)?.step ?? 0) > 0} /></div>}
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">{read && ready && practise}<span className="text-sm text-soft">อ่านราว {lesson.minutes} นาที ในห้องสอบควรใช้ไม่เกิน {SKILLS[skill].paceSeconds} วินาทีต่อข้อ</span></div>
            {units.length > 0 && <section className="mt-8"><h2>เรียนทีละวิธี</h2><p className="mb-3 mt-1 text-soft">อ่านวิธีทำข้อยากพร้อมเฉลย แล้วทำข้อสอบระดับจริงท้ายบท{done.passed > 0 && <> ตอนนี้คุณ{done.text}</>}{!done.complete && <> เรื่องนี้ยังเขียนไม่ครบ จะมีบทเพิ่ม</>}</p><UnitList units={units} progress={progress} /><p className="mt-8 text-soft">ด้านล่างคือสรุปทั้งหัวข้อ ไว้อ่านทบทวน</p></section>}
            <nav aria-label="ในหัวข้อนี้" className="mt-8"><h2 className="mb-1 !text-lg">ในหัวข้อนี้</h2><ol className="sm:columns-2 sm:gap-x-8">{lesson.sections.map((x, i) => <li key={x.heading} className="break-inside-avoid"><a href={`#s${String(i + 1)}`} className="link flex min-h-11 items-center py-1.5">{x.heading}</a></li>)}</ol></nav>
            {lesson.sections.map((x, i) => (
              <section key={x.heading} id={`s${String(i + 1)}`} className="mt-10 scroll-mt-20">
                <h2 className="mb-3 !leading-relaxed"><span className="marked">{x.heading}</span></h2>
                <div className="space-y-3">
                  {x.paragraphs?.map((p, i) => <p key={i} className="read"><Marked text={p} /></p>)}
                  {x.list !== undefined && <ul className="list-disc space-y-2 pl-5 marker:text-print">{x.list.map((l, i) => <li key={i} className="read"><Marked text={l} /></li>)}</ul>}
                  {x.table !== undefined && <LessonTable head={x.table.head} rows={x.table.rows} />}
                  <Examples list={x.examples} first={2} />
                </div>
              </section>
            ))}
            <section className="sheet mt-8 p-5 sm:p-6">
              <h2 className="mb-2">ลองดูหนึ่งข้อ</h2>
              <p className="read"><Marked text={lesson.example.question} /></p>
              <p className="mb-2 mt-4 text-soft">คิดเองก่อน แล้วค่อยเปิดดูวิธีทำ</p>
              <details><summary className="link flex min-h-11 w-fit items-center">ดูวิธีทำ</summary><ol className="mt-2 list-decimal space-y-2 pl-5">{lesson.example.steps.map((t, i) => <li key={i} className="read !text-base"><Marked text={t} /></li>)}</ol><p className="read mt-3"><strong>คำตอบ </strong>{lesson.example.answer}</p></details>
            </section>
            <section className="mt-8"><h2 className="mb-2">ตอนอยู่ในห้องสอบ</h2><ul className="list-disc space-y-1.5 pl-5 marker:text-print">{lesson.examTips.map((t, i) => <li key={i}>{t}</li>)}</ul></section>
          </>
        )}
        {methods.length > 0 && !byUnits && (
          <section className="mt-8"><h2>ฝึกทีละแบบ</h2><p className="mb-3 mt-1 text-soft">ติดแบบไหน เลือกฝึกแบบนั้นอย่างเดียว ครั้งละไม่เกิน 10 ข้อ</p>
            <ul className="sheet divide-y divide-rule">{methods.map((m) => <li key={m.id} className="flex items-center justify-between gap-4 px-4 py-2.5 sm:px-6"><span>{m.nameTh}</span><StartButton kind="practice" skills={[skill]} pattern={m.id} plain label={`ฝึกแบบ ${m.nameTh}`}>ฝึก</StartButton></li>)}</ul>
          </section>
        )}
        {ready && <div className="mt-9 border-t border-rule pt-6">{practise}</div>}
      </article>
    </Shell>
  );
}
