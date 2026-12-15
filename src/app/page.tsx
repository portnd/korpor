import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { itemByRef } from '@/content/library';
import { ROUNDS } from '@/content/rounds';
import { PASS_SHARE, QUESTIONS, questionsNeeded } from '@/engine/blueprint';
import { SKILL_IDS, skillsOf, SKILLS, SUBJECT_IDS, SUBJECTS } from '@/engine/taxonomy';
import { currentUser } from '@/server/current-user';
import { DemoQuestion } from '@/ui/DemoQuestion';
import { Disclaimer, Mark } from '@/ui/Shell';
import { Strip } from '@/ui/Strip';

const DEMO = 'bank:an-020';
const STEPS = [
  ['วัดระดับ 25 ข้อ', 'ข้อสอบยากขึ้นหรือง่ายลงตามคำตอบ ครบทั้งสามวิชา'],
  ['เรียนวิธีทำ', `มีบทเรียนครบ ${String(SKILL_IDS.length)} หัวข้อ ทำข้อไหนผิด กดไปเรียนเรื่องนั้นต่อได้ทันที`],
  ['ทำตามแผนรายวัน', 'ระบบเลือกเรื่องที่เพิ่มโอกาสผ่านได้มากที่สุด ตามเวลาที่คุณมี'],
  ['ทบทวนก่อนลืม', 'ตัวบทกฎหมายและคำศัพท์จะกลับมาถามในวันที่คุณใกล้ลืม'],
  ['ซ้อมเต็มชุด', '100 ข้อ 3 ชั่วโมง ตัดสินแยกวิชาตามเกณฑ์จริง แล้วบอกว่าต้องแก้ตรงไหน'],
] as const;

export default async function Page(): Promise<ReactNode> {
  if ((await currentUser()) !== null) redirect('/home');
  const demo = itemByRef(DEMO);
  return (
    <>
      <header className="edge mx-auto flex max-w-6xl items-center justify-between py-3"><Mark /><Link className="link inline-flex min-h-11 items-center" href="/login">เข้าสู่ระบบ</Link></header>
      <main className="edge mx-auto max-w-6xl space-y-16 pb-14">
        <section className="grid items-start gap-9 pt-5 split:grid-cols-2 lg:grid-cols-2 lg:gap-14 lg:pt-12">
          <div>
            <h1 className="!text-[clamp(2rem,1.4rem+2.6vw,3.2rem)]"><span className="whitespace-nowrap">สอบ ก.พ. ภาค ก</span> ต้องผ่านให้<span className="whitespace-nowrap">ครบทั้งสามวิชา</span></h1>
            <p className="mt-5 max-w-xl text-lg">เก่งสองวิชาแต่ตกหนึ่งวิชาก็ไม่ผ่าน Korpor วัดว่าคุณขาดตรงไหน สอนวิธีทำเรื่องนั้น แล้วจัดแผนฝึกแต่ละวันให้จนถึงวันสอบ</p>
            <div className="mt-7 grid gap-3 min-[26rem]:flex min-[26rem]:flex-wrap"><Link href="/signup" className="btn btn-main">เริ่มวัดระดับ</Link><Link href="/forecast" className="btn btn-plain">ดูแนวข้อสอบปี 2570</Link></div>
          </div>
          {demo !== null && <DemoQuestion solution={{ answer: demo.answer, steps: demo.steps, trap: demo.trap ?? null, source: demo.source ?? null, why: null, learn: null }}
            item={{ position: 0, skill: demo.skill, stem: demo.stem, choices: demo.choices, stimulus: demo.stimulus, choice: null, guessed: false, flagged: false, seconds: 0, feedback: null }} />}
        </section>
        <section aria-labelledby="rule">
          <h2 id="rule" className="!text-2xl">ต้องได้กี่ข้อถึงจะผ่าน</h2>
          <p className="mb-6 mt-1 text-soft">วุฒิปริญญาตรีและต่ำกว่า วงสีเหลืองคือข้อที่ต้องไปให้ถึง</p>
          <div className="grid gap-7 md:grid-cols-3">
            {SUBJECT_IDS.map((s) => { const need = questionsNeeded('bachelor', s); return (
              <div key={s}><h3 className="mb-2">{SUBJECTS[s].nameTh}</h3><Strip total={QUESTIONS[s]} filled={need} need={need} label={`ต้องได้ ${String(need)} จาก ${String(QUESTIONS[s])} ข้อ`} /><p className="mt-2 tabular-nums"><strong>{need}</strong> จาก {QUESTIONS[s]} ข้อ ({PASS_SHARE.bachelor[s] * 100}%)</p></div>
            ); })}
          </div>
          <p className="mt-5 max-w-3xl text-sm text-soft">เกณฑ์ร้อยละมาจากประกาศสำนักงาน ก.พ. ปี 2570 วุฒิปริญญาโทต้องได้วิชาคิดวิเคราะห์ {PASS_SHARE.master.analytical * 100}% ส่วนจำนวนข้อ 50/25/25 มาจากผู้เข้าสอบและสำนักติว ประกาศไม่ได้ระบุไว้</p>
        </section>
        <section aria-labelledby="how">
          <h2 id="how" className="mb-5 !text-2xl">เรียนและฝึกอย่างไร</h2>
          <ol className="grid gap-x-10 gap-y-6 sm:grid-cols-2">{STEPS.map(([t, d], i) => <li key={t} className="flex gap-4"><span className="bubble" aria-hidden="true">{i + 1}</span><div><h3>{t}</h3><p className="text-soft">{d}</p></div></li>)}</ol>
        </section>
        <section aria-labelledby="cover">
          <h2 id="cover" className="mb-5 !text-2xl">มีบทเรียนและแบบฝึกครบทุกหัวข้อ</h2>
          <div className="grid gap-8 md:grid-cols-[2fr_1fr_1fr]">{SUBJECT_IDS.map((s) => <div key={s}><h3 className="mb-2 text-print">{SUBJECTS[s].nameTh}</h3><ul className={s === 'analytical' ? 'gap-x-8 sm:columns-2' : ''}>{skillsOf(s).map((k) => <li key={k} className="py-0.5">{SKILLS[k].nameTh}</li>)}</ul></div>)}</div>
        </section>
        <section aria-labelledby="dates">
          <h2 id="dates" className="mb-4 !text-2xl">รอบสอบปี 2570</h2>
          <ul className="sheet divide-y divide-rule">{ROUNDS.map((r) => <li key={r.id} className="flex flex-wrap items-baseline gap-x-5 px-4 py-3 sm:px-6"><strong className="sm:w-56">{r.label}</strong><span className="grow">{r.detail}</span><span className="text-soft">{r.apply}</span>{!r.below && <span className="w-full text-sm text-soft">เฉพาะวุฒิปริญญาตรีขึ้นไป</span>}</li>)}</ul>
        </section>
        <section className="rounded-xl bg-tint p-6 sm:p-9"><h2 className="!text-2xl">เริ่มจากรู้ว่าตอนนี้อยู่ตรงไหน</h2><p className="mb-5 mt-1">ใช้เวลาราว 25 นาที เสร็จแล้วได้แผนฝึกของวันแรกทันที</p><Link href="/signup" className="btn btn-main">เริ่มวัดระดับ</Link></section>
      </main>
      <footer className="border-t border-rule bg-sheet"><div className="edge mx-auto max-w-6xl py-6"><Disclaimer /></div></footer>
    </>
  );
}
