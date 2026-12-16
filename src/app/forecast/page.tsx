import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { CLAIM_ROWS, CLAIM_SOURCES, CLAIMS } from '@/content/claims';
import { backtest, redesignRisk } from '@/engine/forecast';
import { SKILL_IDS, SKILLS, SUBJECT_IDS, SUBJECTS } from '@/engine/taxonomy';
import { currentUser } from '@/server/current-user';
import { currentForecast, TARGET_YEAR } from '@/server/study';
import { ForecastKey, ForecastRows, MissBars } from '@/ui/ForecastChart';
import { Disclaimer, Mark, Shell } from '@/ui/Shell';

export const metadata: Metadata = { title: 'แนวข้อสอบปี 2570' };

const topicName = (topic: string): string => (topic === 'math' ? 'คณิตศาสตร์ทั่วไป' : SKILLS[SKILL_IDS.find((s) => SKILLS[s].topic === topic) ?? 'series'].nameTh);

export default async function Page(): Promise<ReactNode> {
  const user = await currentUser(), forecast = currentForecast(), tests = backtest(CLAIMS), risk = redesignRisk(CLAIMS, TARGET_YEAR);
  const avg = (k: 'model' | 'lastPaper' | 'equal' | 'covered'): number => tests.reduce((s, r) => s + r[k] * r.topics, 0) / tests.reduce((s, r) => s + r.topics, 0);
  const sample = forecast.english.find((t) => t.high > t.low);
  const body = (
    <div className="mx-auto max-w-3xl space-y-10">
      <div>
        <h1>ปี {TARGET_YEAR} น่าจะออกเรื่องไหน กี่ข้อ</h1>
        <p className="mt-3 text-lg">คำนวณจากรายงานข้อสอบปีก่อน {CLAIM_ROWS} รายการ จาก {CLAIM_SOURCES.length} แหล่งที่เปิดเผยบนอินเทอร์เน็ต บอกได้ว่าหัวข้อไหนน่าจะออกกี่ข้อ แต่บอกไม่ได้ว่าโจทย์จะถามอะไร</p>
      </div>
      {sample !== undefined && <ForecastKey topic={sample} name={topicName(sample.topic)} />}
      {SUBJECT_IDS.map((s) => (
        <section key={s} data-subject={s} className="sheet p-5 sm:p-7">
          <h2 className="mb-2 text-print">{SUBJECTS[s].nameTh}</h2>
          <ForecastRows topics={forecast[s]} name={topicName} />
        </section>
      ))}
      <section className="space-y-5">
        <h2>เคยทายย้อนหลังแม่นแค่ไหน</h2>
        <p>เราให้ Korpor ทายข้อสอบปีก่อน ๆ โดยดูได้เฉพาะข้อมูลก่อนปีนั้น แล้วเทียบกับจำนวนข้อที่มีคนรายงานหลังสอบ ด้านล่างคือจำนวนข้อที่ทายพลาดเฉลี่ยต่อหัวข้อ แถบยิ่งสั้นยิ่งแม่น</p>
        <MissBars rows={[
          { name: 'Korpor ทาย', note: 'รวมรายงานทุกปีที่ผ่านมา และเผื่อปีที่ข้อสอบเปลี่ยนแนว', miss: avg('model'), own: true },
          { name: 'เดาว่าเหมือนปีก่อน', note: 'ใช้จำนวนข้อของครั้งก่อนทุกหัวข้อ ไม่ปรับอะไรเลย', miss: avg('lastPaper') },
          { name: 'เดาว่าออกเท่ากันทุกหัวข้อ', note: 'ไม่ใช้ข้อมูลเลย เอาจำนวนข้อทั้งวิชามาหารเท่ากัน', miss: avg('equal') },
        ]} />
        {avg('lastPaper') < avg('model') && <p>ถ้าข้อสอบออกแนวเดิม การเดาว่าเหมือนปีก่อนแม่นกว่า Korpor เล็กน้อย แต่ข้อสอบเคยเปลี่ยนแนวครั้งใหญ่มาแล้ว เราจึงเผื่อโอกาสเปลี่ยนไว้ราว {Math.round(risk * 100)}% ต่อปี เพราะคนที่เตรียมแค่แนวเดิมจะเสียหายมากที่สุดในปีนั้น</p>}
        <details>
          <summary className="link flex min-h-11 w-fit items-center">ดูผลทีละปี</summary>
          <p className="mb-3 text-sm text-soft">สามช่องกลางคือจำนวนข้อที่พลาดเฉลี่ยต่อหัวข้อ ช่องขวาสุดคือหัวข้อกี่ % ที่จำนวนจริงอยู่ในเส้นสีทอง นับรวมที่คลาดไม่เกินครึ่งข้อ</p>
          <div className="sheet overflow-x-auto"><table className="w-full text-right tabular-nums"><thead><tr className="align-bottom text-sm text-soft">{['ปี', 'Korpor ทาย', 'เหมือนปีก่อน', 'เท่ากันทุกหัวข้อ', 'อยู่ในเส้นสีทอง'].map((h, i) => <th key={h} scope="col" className={`px-2 py-2 font-normal sm:px-5 ${i === 0 ? 'text-left' : ''}`}>{h}</th>)}</tr></thead>
            <tbody>{tests.map((r) => <tr key={r.year} className="border-t border-rule"><th scope="row" className="px-2 py-2 text-left font-normal sm:px-5">{r.year}</th><td className="px-2 py-2 sm:px-5">{r.model.toFixed(1)}</td><td className="px-2 py-2 sm:px-5">{r.lastPaper.toFixed(1)}</td><td className="px-2 py-2 sm:px-5">{r.equal.toFixed(1)}</td><td className="px-2 py-2 sm:px-5">{Math.round(r.covered * 100)}%</td></tr>)}
              <tr className="border-t-2 border-rule font-semibold"><th scope="row" className="px-2 py-2 text-left sm:px-5">เฉลี่ย</th><td className="px-2 py-2 sm:px-5">{avg('model').toFixed(1)}</td><td className="px-2 py-2 sm:px-5">{avg('lastPaper').toFixed(1)}</td><td className="px-2 py-2 sm:px-5">{avg('equal').toFixed(1)}</td><td className="px-2 py-2 sm:px-5">{Math.round(avg('covered') * 100)}%</td></tr></tbody></table></div>
        </details>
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
  return <><header className="edge mx-auto flex max-w-6xl items-center justify-between py-3"><Link href="/" className="inline-flex min-h-11 items-center"><Mark /></Link><Link className="btn btn-main" href="/signup">เริ่มวัดระดับ</Link></header><main className="edge mx-auto max-w-6xl pb-14 pt-5">{body}</main></>;
}
