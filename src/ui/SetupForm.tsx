'use client';
import { useActionState, useState, type ReactNode } from 'react';
import { saveProfileAction } from '@/app/actions';
import type { ExamRound } from '@/content/rounds';
import type { EducationLevel } from '@/engine/blueprint';

const LEVELS: [EducationLevel, string, string][] = [
  ['below-bachelor', 'ปวช. ปวส. หรืออนุปริญญา', 'ผ่าน 60 / 50 / 60%'],
  ['bachelor', 'ปริญญาตรี', 'ผ่าน 60 / 50 / 60%'],
  ['master', 'ปริญญาโท', 'ผ่าน 65 / 50 / 60%'],
];
const MINUTES = [20, 45, 90, 150];
const box = 'flex min-h-13 items-center gap-3 rounded-2xl border-2 border-rule bg-sheet px-4 py-2.5 transition-colors has-checked:border-pop has-checked:bg-tint has-focus-visible:outline-3 has-focus-visible:outline-print';

interface Props { rounds: ExamRound[]; initial: { education: EducationLevel; round: string; minutes: number } | null }

export function SetupForm({ rounds, initial }: Props): ReactNode {
  const [state, action, pending] = useActionState(saveProfileAction, { error: null });
  const [level, setLevel] = useState<EducationLevel>(initial?.education ?? 'bachelor');
  const [round, setRound] = useState(initial?.round ?? 'undecided');
  const [minutes, setMinutes] = useState(initial?.minutes ?? 45);
  const open = rounds.filter((r) => (level === 'below-bachelor' ? r.below : r.degree));
  const choose = (l: EducationLevel): void => {
    setLevel(l);
    const r = rounds.find((x) => x.id === round);
    if (r !== undefined && !(l === 'below-bachelor' ? r.below : r.degree)) setRound('undecided');
  };
  return (
    <form action={action} className="space-y-8">
      <fieldset className="space-y-2">
        <legend className="mb-2 font-display text-lg font-medium">สอบด้วยวุฒิอะไร</legend>
        {LEVELS.map(([v, name, pass]) => <label key={v} className={box}><input type="radio" name="education" value={v} checked={level === v} onChange={() => { choose(v); }} className="size-4 accent-print" /><span className="grow">{name}</span><span className="shrink-0 text-sm tabular-nums text-soft">{pass}</span></label>)}
        <p className="text-sm text-soft">เกณฑ์เรียงตาม คิดวิเคราะห์ / อังกฤษ / ข้าราชการที่ดี ต้องผ่านทั้งสามวิชา</p>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="mb-2 font-display text-lg font-medium">จะสอบรอบไหน</legend>
        {open.map((r) => <label key={r.id} className={box}><input type="radio" name="round" value={r.id} checked={round === r.id} onChange={() => { setRound(r.id); }} className="size-4 shrink-0 accent-print" /><span><strong>{r.label}</strong><span className="block text-sm text-soft">{r.detail} · {r.apply}</span></span></label>)}
        <label className={box}><input type="radio" name="round" value="undecided" checked={round === 'undecided'} onChange={() => { setRound('undecided'); }} className="size-4 accent-print" />ยังไม่แน่ใจ ขอเริ่มฝึกก่อน</label>
      </fieldset>
      <fieldset>
        <legend className="mb-2 font-display text-lg font-medium">มีเวลาฝึกวันละเท่าไร</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[...new Set([...MINUTES, minutes])].sort((a, b) => a - b).map((m) => <label key={m} className={`${box} justify-center`}><input type="radio" name="minutes" value={m} checked={minutes === m} onChange={() => { setMinutes(m); }} className="sr-only" />{m} นาที</label>)}
        </div>
      </fieldset>
      {state.error !== null && <p role="alert" className="text-wrong">{state.error}</p>}
      <button className="btn btn-main w-full sm:w-auto" disabled={pending}>{initial === null ? 'ไปวัดระดับ' : 'บันทึก'}</button>
    </form>
  );
}
