import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { itemByRef } from '@/content/library';
import { ROUNDS } from '@/content/rounds';
import { PASS_SHARE, QUESTIONS, questionsNeeded } from '@/engine/blueprint';
import { SKILL_IDS, skillsOf, SKILLS, SUBJECT_IDS, SUBJECTS } from '@/engine/taxonomy';
import { currentUser } from '@/server/current-user';
import { DemoQuestion } from '@/ui/DemoQuestion';
import { Hero, Scene } from '@/ui/Scene';
import { Disclaimer, Mark } from '@/ui/Shell';
import { SkillTile } from '@/ui/SkillTile';
import { Strip } from '@/ui/Strip';

const DEMO = 'bank:an-020';
const STEPS = [
  ['วัดระดับ 25 ข้อ', 'ข้อสอบยากขึ้นหรือง่ายลงตามคำตอบ ครบทั้งสามวิชา'],
  ['เก็งข้อสอบ', `ข้อยากแบบที่ข้อสอบช่วงหลังออก ${String(SKILL_IDS.length)} เรื่อง พร้อมวิธีทำทีละขั้นและกับดักของทุกตัวเลือก ไม่มีข้อง่ายให้เสียเวลา`],
  ['ทำตามแผนรายวัน', 'ระบบเลือกเรื่องที่เพิ่มโอกาสผ่านได้มากที่สุด ตามเวลาที่คุณมี'],
  ['ทบทวนก่อนลืม', 'ตัวบทกฎหมายและคำศัพท์จะกลับมาถามในวันที่คุณใกล้ลืม'],
  ['ซ้อมเต็มชุด', '100 ข้อ 3 ชั่วโมง ตัดสินแยกวิชาตามเกณฑ์จริง แล้วบอกว่าต้องแก้ตรงไหน'],
] as const;

export default async function Page(): Promise<ReactNode> {
  if ((await currentUser()) !== null) redirect('/home');
  const demo = itemByRef(DEMO);
  return (
    <>
      <div className="relative isolate overflow-hidden bg-sky">
        <header className="edge relative z-10 mx-auto flex max-w-6xl items-center justify-between py-3"><Mark /><Link className="inline-flex min-h-11 items-center rounded-full px-4 font-display font-medium hover:bg-sheet" href="/login">เข้าสู่ระบบ</Link></header>
        <section className="edge relative mx-auto grid max-w-6xl gap-6 pb-10 pt-5 split:grid-cols-2 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:pb-16 lg:pt-10">
          <div className="flex flex-col">
            <h1 className="relative z-10 !text-[clamp(2.1rem,1.3rem+3.2vw,3.7rem)] !leading-[1.3]"><span className="whitespace-nowrap">สอบ ก.พ. ภาค ก</span> ต้องผ่านให้<span className="whitespace-nowrap">ครบทั้งสามวิชา</span></h1>
            <p className="relative z-10 mt-4 max-w-xl text-lg">เก่งสองวิชาแต่ตกหนึ่งวิชาก็ไม่ผ่าน Korpor วัดว่าคุณขาดตรงไหน สอนวิธีทำเรื่องนั้น แล้วจัดแผนฝึกแต่ละวันให้จนถึงวันสอบ</p>
            <div className="relative z-10 mt-6 grid gap-3 min-[26rem]:flex min-[26rem]:flex-wrap"><Link href="/signup" className="btn btn-main">เริ่มวัดระดับ</Link><Link href="/forecast" className="btn btn-plain">ดูแนวข้อสอบปี 2570</Link></div>
            <div className="relative mt-2 min-h-48 grow sm:min-h-72"><Scene className="absolute inset-x-0 -bottom-10 -z-10 h-full w-full lg:-bottom-16" /></div>
          </div>
          {demo !== null && <div className="relative z-10 self-start"><DemoQuestion solution={{ answer: demo.answer, steps: demo.steps, trap: demo.trap ?? null, source: demo.source ?? null, why: null, learn: null }}
            item={{ position: 0, skill: demo.skill, stem: demo.stem, choices: demo.choices, stimulus: demo.stimulus, choice: null, guessed: false, flagged: false, seconds: 0, feedback: null }} /></div>}
        </section>
      </div>
      <main className="edge mx-auto max-w-6xl space-y-16 pb-16 pt-14 sm:space-y-24 sm:pt-20">
        <section aria-labelledby="rule">
          <h2 id="rule" className="!text-2xl sm:!text-3xl">ต้องได้กี่ข้อถึงจะผ่าน</h2>
          <p className="mb-6 mt-1 text-soft">วุฒิปริญญาตรีและต่ำกว่า วงสีทองคือข้อที่ต้องไปให้ถึง</p>
          <div className="grid gap-4 md:grid-cols-3">
            {SUBJECT_IDS.map((s) => { const need = questionsNeeded('bachelor', s); return (
              <div key={s} data-subject={s} className="rounded-3xl bg-tint p-5 sm:p-6"><h3 className="mb-3">{SUBJECTS[s].nameTh}</h3><p className="mb-4 leading-tight tabular-nums"><strong className="font-display text-5xl font-medium text-print">{need}</strong> จาก {QUESTIONS[s]} ข้อ ({PASS_SHARE.bachelor[s] * 100}%)</p><Strip total={QUESTIONS[s]} filled={need} need={need} label={`ต้องได้ ${String(need)} จาก ${String(QUESTIONS[s])} ข้อ`} /></div>
            ); })}
          </div>
          <p className="mt-5 max-w-3xl text-sm text-soft">เกณฑ์ร้อยละมาจากประกาศสำนักงาน ก.พ. ปี 2570 วุฒิปริญญาโทต้องได้วิชาคิดวิเคราะห์ {PASS_SHARE.master.analytical * 100}% ส่วนจำนวนข้อ 50/25/25 มาจากผู้เข้าสอบและสำนักติว ประกาศไม่ได้ระบุไว้</p>
        </section>
        <section aria-labelledby="how">
          <h2 id="how" className="mb-7 !text-2xl sm:!text-3xl">เรียนและฝึกอย่างไร</h2>
          <ol className="lg:grid lg:grid-cols-5">{STEPS.map(([t, d], i) => <li key={t} className="relative flex gap-5 pb-8 last:pb-0 lg:flex-col lg:gap-3 lg:pb-0 lg:pr-6">{i < STEPS.length - 1 && <i aria-hidden="true" className="absolute bottom-0 left-[1.4rem] top-12 border-l-4 border-dotted border-pop lg:bottom-auto lg:left-12 lg:right-0 lg:top-[1.4rem] lg:border-l-0 lg:border-t-4" />}<span className={`bubble !size-12 !text-lg ${i === STEPS.length - 1 ? '!border-pencil !bg-pencil !text-pencil-ink' : ''}`} aria-hidden="true">{i + 1}</span><div><h3 className="!text-lg">{t}</h3><p className="text-soft">{d}</p></div></li>)}</ol>
        </section>
        <section aria-labelledby="cover">
          <h2 id="cover" className="mb-2 !text-2xl sm:!text-3xl">เรียนเฉพาะเรื่องที่ข้อสอบช่วงหลังออก</h2>
          <p className="mb-6 text-soft">เราดูจากข้อสอบปี 2567 ถึง 2569 ที่ผู้สอบเล่าไว้ เรื่องที่ไม่มีใครเห็นออกแล้ว เราไม่ให้เสียเวลาเรียน</p>
          <div className="space-y-8">{SUBJECT_IDS.map((s) => <div key={s} data-subject={s}><h3 className="mb-3 text-print">{SUBJECTS[s].nameTh}</h3><ul className="grid gap-x-5 gap-y-3 min-[26rem]:grid-cols-2 lg:grid-cols-3">{skillsOf(s).map((k) => <li key={k} className="flex items-center gap-3"><SkillTile skill={k} />{SKILLS[k].nameTh}</li>)}</ul></div>)}</div>
        </section>
        <section aria-labelledby="dates">
          <h2 id="dates" className="mb-5 !text-2xl sm:!text-3xl">รอบสอบปี 2570</h2>
          <ul className="sheet divide-y divide-rule">{ROUNDS.map((r) => <li key={r.id} className="flex flex-wrap items-baseline gap-x-5 px-4 py-3 sm:px-6"><strong className="sm:w-56">{r.label}</strong><span className="grow">{r.detail}</span><span className="text-soft">{r.apply}</span>{!r.below && <span className="w-full text-sm text-soft">เฉพาะวุฒิปริญญาตรีขึ้นไป</span>}</li>)}</ul>
        </section>
        <Hero done={1}><h2 className="!text-2xl sm:!text-3xl">เริ่มจากรู้ว่าตอนนี้อยู่ตรงไหน</h2><p className="mb-5 mt-2">ใช้เวลาราว 25 นาที เสร็จแล้วได้แผนฝึกของวันแรกทันที</p><Link href="/signup" className="btn btn-main">เริ่มวัดระดับ</Link></Hero>
      </main>
      <footer className="border-t border-rule bg-sheet"><div className="edge mx-auto max-w-6xl py-6"><Disclaimer /></div></footer>
    </>
  );
}
