import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { CLAIM_ROWS, CLAIM_SOURCES, CLAIMS } from '@/content/claims';
import type { TopicForecast } from '@/engine/blueprint';
import { backtest, redesignRisk } from '@/engine/forecast';
import { SKILL_IDS, SKILLS, SUBJECT_IDS, SUBJECTS } from '@/engine/taxonomy';
import { currentUser } from '@/server/current-user';
import { currentForecast, TARGET_YEAR } from '@/server/study';
import { Disclaimer, Mark, Shell } from '@/ui/Shell';

export const metadata: Metadata = { title: 'แนวข้อสอบปี 2570' };

const AXIS = 12;
const topicName = (topic: string): string => (topic === 'math' ? 'คณิตศาสตร์ทั่วไป' : SKILLS[SKILL_IDS.find((s) => SKILLS[s].topic === topic) ?? 'series'].nameTh);
const left = (n: number): string => `${String((100 * Math.min(n, AXIS)) / AXIS)}%`;

function Rows({ topics }: { topics: TopicForecast[] }): ReactNode {
  return [...topics].sort((a, b) => b.mean - a.mean).map((t) => (
    <tr key={t.topic} className="group border-t border-rule hover:bg-tint">
      <th scope="row" className="py-2 pr-2 text-left font-normal sm:pr-4">{topicName(t.topic)}</th>
      <td className="w-[34%] py-2 sm:w-[50%]" aria-hidden="true">
        <div className="relative h-5 border-l border-rule">
          <div className="absolute inset-y-[3px] left-0 rounded-r bg-print" style={{ width: left(t.mean) }} />
          <div className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-pencil outline-1 outline-sheet" style={{ left: left(t.low), width: `max(3px, calc(${left(t.high)} - ${left(t.low)}))` }} />
        </div>
      </td>
      <td className="whitespace-nowrap py-2 pl-3 text-right font-semibold">{t.mean < 0.5 ? '<1' : Math.round(t.mean)}</td>
      <td className="py-2 pl-3 whitespace-nowrap text-right text-soft">{t.low === t.high ? t.low : `${String(t.low)}-${String(t.high)}`}</td>
    </tr>
  ));
}

export default async function Page(): Promise<ReactNode> {
  const user = await currentUser(), forecast = currentForecast(), tests = backtest(CLAIMS), risk = redesignRisk(CLAIMS, TARGET_YEAR);
  const avg = (k: 'model' | 'lastPaper' | 'equal' | 'covered'): number => tests.reduce((s, r) => s + r[k] * r.topics, 0) / tests.reduce((s, r) => s + r.topics, 0);
  const body = (
    <div className="max-w-3xl space-y-12">
      <div>
        <h1>ปี {TARGET_YEAR} น่าจะออกเรื่องไหน กี่ข้อ</h1>
        <p className="mt-3 text-lg">คำนวณจากรายงานข้อสอบปีก่อน {CLAIM_ROWS} รายการ จาก {CLAIM_SOURCES.length} แหล่งที่เปิดเผยบนอินเทอร์เน็ต บอกได้ว่าหัวข้อไหนน่าจะออกกี่ข้อ แต่บอกไม่ได้ว่าโจทย์จะถามอะไร</p>
      </div>
      {SUBJECT_IDS.map((s) => (
        <section key={s}>
          <h2 className="mb-2">{SUBJECTS[s].nameTh}</h2>
          <table className="w-full tabular-nums">
            <thead><tr className="align-bottom text-sm text-soft"><th scope="col" className="pb-2 text-left font-normal">หัวข้อ</th><td /><th scope="col" className="pb-2 pl-3 text-right font-normal">คาดว่าออก (ข้อ)</th><th scope="col" className="pb-2 pl-3 text-right font-normal">ช่วงที่เป็นไปได้</th></tr></thead>
            <tbody><Rows topics={forecast[s]} /></tbody>
          </table>
        </section>
      ))}
      <p className="!mt-4 text-sm text-soft">แถบเขียวคือจำนวนที่คาด เส้นเหลืองคือช่วงที่แบบจำลองให้โอกาสราว 80% ว่าจำนวนจริงจะอยู่ในนั้น</p>
      <section className="space-y-4">
        <h2>เคยทายย้อนหลังแม่นแค่ไหน</h2>
        <p>เราให้ระบบทายข้อสอบแต่ละปีโดยใช้เฉพาะข้อมูลก่อนปีนั้น แล้วเทียบกับที่มีคนรายงานหลังสอบ ตัวเลขคือจำนวนข้อที่ทายพลาดเฉลี่ยต่อหัวข้อ ยิ่งน้อยยิ่งดี</p>
        <div className="sheet overflow-x-auto"><table className="w-full text-right tabular-nums"><thead><tr className="text-sm text-soft"><th scope="col" className="px-3 py-2 text-left font-normal sm:px-5">ปี</th><th scope="col" className="px-3 py-2 font-normal">ระบบนี้</th><th scope="col" className="px-3 py-2 font-normal">ใช้ปีก่อนหน้าตรง ๆ</th><th scope="col" className="px-3 py-2 font-normal">แบ่งเท่ากัน</th><th scope="col" className="px-3 py-2 font-normal sm:px-5">อยู่ในช่วง</th></tr></thead>
          <tbody>{tests.map((r) => <tr key={r.year} className="border-t border-rule"><th scope="row" className="px-3 py-2 text-left font-normal sm:px-5">{r.year}</th><td className="px-3 py-2">{r.model.toFixed(1)}</td><td className="px-3 py-2">{r.lastPaper.toFixed(1)}</td><td className="px-3 py-2">{r.equal.toFixed(1)}</td><td className="px-3 py-2 sm:px-5">{Math.round(r.covered * 100)}%</td></tr>)}
            <tr className="border-t-2 border-rule font-semibold"><th scope="row" className="px-3 py-2 text-left sm:px-5">เฉลี่ย</th><td className="px-3 py-2">{avg('model').toFixed(1)}</td><td className="px-3 py-2">{avg('lastPaper').toFixed(1)}</td><td className="px-3 py-2">{avg('equal').toFixed(1)}</td><td className="px-3 py-2 sm:px-5">{Math.round(avg('covered') * 100)}%</td></tr></tbody></table></div>
        {avg('lastPaper') < avg('model') && <p>ถ้าข้อสอบไม่เปลี่ยนโครงสร้าง การใช้จำนวนข้อของปีก่อนตรง ๆ แม่นกว่าระบบนี้เล็กน้อย เรายังเผื่อกรณีที่โครงสร้างเปลี่ยนไว้ราว {Math.round(risk * 100)}% ต่อปี เพราะเคยเปลี่ยนใหญ่มาแล้ว และคนที่เตรียมแค่แนวเดิมจะเสียหายมากที่สุดในปีนั้น</p>}
      </section>
      <section className="space-y-3">
        <h2>ข้อจำกัดที่ควรรู้</h2>
        <ul className="list-disc space-y-2 pl-5 marker:text-print">
          <li>สำนักงาน ก.พ. ไม่เผยแพร่ข้อสอบหรือจำนวนข้อรายหัวข้อ ข้อมูลทั้งหมดมาจากความจำของผู้สอบและสำนักติว</li>
          <li>หลายแหล่งลอกกันต่อ ๆ มา เรานับแหล่งที่มาจากต้นเดียวกันเป็นแหล่งเดียวเท่าที่ตรวจพบ ความแม่นยำย้อนหลังจึงอาจดูดีกว่าความจริง</li>
          <li>ขอบเขตวิชาในประกาศกว้างกว่าที่เคยออก หัวข้อที่คาดว่าออกน้อยยังมีบทเรียนและข้อฝึกให้</li>
        </ul>
        <details><summary className="link flex min-h-11 w-fit items-center">ดูแหล่งข้อมูลทั้งหมด</summary><ul className="mt-2 text-sm">{CLAIM_SOURCES.map((u) => <li key={u} className="flex min-h-11 items-center">{/^https?:/.test(u) ? <a className="link truncate py-3" href={u} rel="noreferrer nofollow">{decodeURI(u)}</a> : u}</li>)}</ul></details>
      </section>
      <Disclaimer />
    </div>
  );
  if (user !== null) return <Shell active="/forecast">{body}</Shell>;
  return <><header className="edge mx-auto flex max-w-5xl items-center justify-between py-3"><Link href="/" className="inline-flex min-h-11 items-center"><Mark /></Link><Link className="btn btn-main" href="/signup">เริ่มวัดระดับ</Link></header><main className="edge mx-auto max-w-5xl pb-14 pt-5">{body}</main></>;
}
