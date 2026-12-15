import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { library } from '@/content/library';
import { isSkillId, SKILLS, SUBJECTS } from '@/engine/taxonomy';
import { requireUser } from '@/server/current-user';
import { db } from '@/server/db';
import { getProfile, lessonsRead } from '@/server/study';
import { readLessonAction } from '../../actions';
import { Marked } from '@/ui/Question';
import { Shell } from '@/ui/Shell';

interface Props { params: Promise<{ skill: string }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { skill } = await params;
  return { title: isSkillId(skill) ? SKILLS[skill].nameTh : 'ไม่พบบทเรียน' };
}

export default async function Page({ params }: Props): Promise<ReactNode> {
  const { skill } = await params, user = await requireUser();
  if (!isSkillId(skill)) notFound();
  if ((await getProfile(db(), user.id)) === null) redirect('/setup');
  const lesson = library().lessons.get(skill), read = (await lessonsRead(db(), user.id)).has(skill);
  const practise = <form action={readLessonAction}><input type="hidden" name="skill" value={skill} /><input type="hidden" name="kind" value="practice" /><input type="hidden" name="count" value="10" /><button className="btn btn-main">ฝึก 10 ข้อ</button></form>;
  return (
    <Shell active="/learn">
      <article className="mx-auto max-w-3xl">
        <p className="text-soft">{SUBJECTS[SKILLS[skill].subject].nameTh}</p>
        <h1>{lesson?.title ?? SKILLS[skill].nameTh}</h1>
        {lesson === undefined ? <p className="my-5">บทเรียนเรื่องนี้ยังไม่พร้อม ฝึกทำข้อสอบได้ก่อน</p> : (
          <>
            <p className="mt-2 text-lg">{lesson.goal}</p>
            <div className="mt-4 flex items-center gap-4">{read && practise}<span className="text-sm text-soft">อ่านราว {lesson.minutes} นาที ในห้องสอบควรใช้ไม่เกิน {SKILLS[skill].paceSeconds} วินาทีต่อข้อ</span></div>
            {lesson.sections.map((x) => (
              <section key={x.heading} className="mt-8">
                <h2 className="mb-2">{x.heading}</h2>
                <div className="space-y-3">
                  {x.paragraphs?.map((p, i) => <p key={i} className="read"><Marked text={p} /></p>)}
                  {x.list !== undefined && <ul className="list-disc space-y-2 pl-5 marker:text-print">{x.list.map((l, i) => <li key={i} className="read"><Marked text={l} /></li>)}</ul>}
                  {x.table !== undefined && <div className="overflow-x-auto rounded-lg border border-rule bg-sheet"><table className="w-full min-w-[30rem] text-left"><thead><tr>{x.table.head.map((h, i) => <th key={i} scope="col" className="border-b-2 border-rule px-3 py-2 font-semibold">{h}</th>)}</tr></thead><tbody>{x.table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="border-b border-rule px-3 py-2 align-top">{c}</td>)}</tr>)}</tbody></table></div>}
                </div>
              </section>
            ))}
            <section className="sheet mt-8 p-5 sm:p-6">
              <h2 className="mb-2">ลองดูหนึ่งข้อ</h2>
              <p className="read"><Marked text={lesson.example.question} /></p>
              <p className="mb-2 mt-4 text-soft">คิดเองก่อน แล้วค่อยเปิดดูวิธีทำ</p>
              <details><summary className="link w-fit py-1">ดูวิธีทำ</summary><ol className="mt-2 list-decimal space-y-2 pl-5">{lesson.example.steps.map((t, i) => <li key={i} className="read !text-base"><Marked text={t} /></li>)}</ol><p className="read mt-3"><strong>คำตอบ </strong>{lesson.example.answer}</p></details>
            </section>
            <section className="mt-8"><h2 className="mb-2">ตอนอยู่ในห้องสอบ</h2><ul className="list-disc space-y-1.5 pl-5 marker:text-print">{lesson.examTips.map((t, i) => <li key={i}>{t}</li>)}</ul></section>
          </>
        )}
        <div className="mt-9 border-t border-rule pt-6">{practise}</div>
      </article>
    </Shell>
  );
}
