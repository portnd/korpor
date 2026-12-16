import Link from 'next/link';
import type { ReactNode } from 'react';
import { unitPlace } from '@/content/library';
import { GATE_PASS, GATE_SIZE, gatePassed, NEW_UNIT, unitOpen, type UnitProgress } from '@/engine/units';
import { SKILLS } from '@/engine/taxonomy';
import { endOfDay, type SessionView } from '@/server/study';
import { topicProgress } from './UnitList';
import { thaiDate } from './format';
import { ReviewList } from './ReviewList';
import { Hero } from './Scene';
import { Shell } from './Shell';
import { StartButton } from './StartButton';

/** What a finished unit test means, and the one thing to do next. */
export function UnitResult({ view, unitId, progress: all, now }: { view: SessionView; unitId: string; progress: ReadonlyMap<string, UnitProgress>; now: Date }): ReactNode {
  const right = view.items.filter((i) => i.feedback?.correct === true && !i.guessed).length, guessed = view.items.filter((i) => i.feedback?.correct === true && i.guessed).length;
  const passed = gatePassed({ right, total: view.items.length }), place = unitPlace(unitId), known = place !== null, progress = all.get(unitId) ?? NEW_UNIT;
  const topic = place === null ? null : { name: SKILLS[place.skill].nameTh, ...topicProgress(place.skill, all) }, next = place?.next ?? null;
  const back = progress.dueAt === null ? null : thaiDate(progress.dueAt.toISOString());
  const rest = !passed && !unitOpen(progress, endOfDay(now));
  return (
    <Shell active="/learn" subject={place === null ? undefined : SKILLS[place.skill].subject}>
      <Hero done={view.items.length === 0 ? 0 : Math.round((7 * right) / view.items.length)} party={passed}>
      <p>ทดสอบท้ายบท: {view.title}</p>
      <h1><span className="inline-block">{passed ? 'ผ่านบทนี้แล้ว' : 'ยังไม่ผ่านบทนี้'}</span> <span className="inline-block">ถูก {right} จาก {view.items.length} ข้อ</span></h1>
      <p className="mt-2 max-w-2xl">{passed
        ? back === null ? 'คุณยังทำได้แม้เว้นไปหลายวัน บทนี้ถือว่าแม่นแล้ว' : `ระบบจะพากลับมาทำข้อใหม่อีก ${String(GATE_SIZE)} ข้อในวันที่ ${back} เพื่อเช็กว่ายังจำได้`
        : rest ? `พักเรื่องนี้ไว้ก่อน แล้วกลับมาใหม่วันที่ ${back ?? ''} สมองได้พักแล้วมักเข้าใจง่ายขึ้น` : `ต้องถูก ${String(GATE_PASS)} ข้อขึ้นไป ดูข้อที่พลาดด้านล่าง แล้วดูวิธีทำอีกแบบก่อนลองใหม่`}</p>
      {passed && topic !== null && <p className="mt-1 max-w-2xl">{!topic.complete ? `บทของเรื่อง${topic.name}ยังมีไม่ครบ ผ่านบทนี้จึงยังไม่ใช่ทั้งเรื่อง` : topic.passed < topic.total ? `เรื่อง${topic.name} คุณ${topic.text} ยังมีเนื้อหาที่ต้องเรียนต่อ` : `เรื่อง${topic.name} คุณผ่านครบทั้ง ${String(topic.total)} บทแล้ว`}</p>}
      {guessed > 0 && <p className="mt-1">เดาแล้วถูก {guessed} ข้อ ยังไม่นับ</p>}
      </Hero>
      <div className="mb-10 mt-5 flex flex-wrap gap-3">
        {passed && next !== null && <Link href={`/unit/${next.id}`} className="btn btn-main">เรียนบทถัดไป</Link>}
        {passed || rest || !known ? <Link href="/home" className={`btn ${passed && next !== null ? 'btn-plain' : 'btn-main'}`}>กลับไปแผนวันนี้</Link> : <Link href={`/unit/${unitId}`} className="btn btn-main">ดูวิธีทำอีกแบบ</Link>}
        {known && <StartButton kind="unit-practice" plain unit={unitId}>ฝึกบทนี้เพิ่ม</StartButton>}
        <Link href={`/lesson/${view.items[0]?.skill ?? 'series'}`} className="btn btn-plain">เรื่องอื่นในหัวข้อนี้</Link>
      </div>
      <ReviewList sessionId={view.id} items={view.items} />
    </Shell>
  );
}
