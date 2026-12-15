import type { ReactNode } from 'react';
import type { TopicForecast } from '@/engine/blueprint';
import { countText, place, rangeText, TICKS } from './forecast-chart';

interface Range { low: number; high: number }
const Dot = ({ at }: { at: number }): ReactNode => <i className="absolute top-1/2 size-2.5 -translate-1/2 rounded-full bg-range" style={{ left: place(at) }} />;

/** The numbers stand beside it as text, so a screen reader skips the drawing. The range runs under the bar, so neither hides the other. */
function Plot({ mean, low, high, className = '' }: Range & { mean: number; className?: string }): ReactNode {
  return (
    <div aria-hidden="true" className={`relative mx-1.5 h-10 ${className}`}>
      {TICKS.map((n) => <i key={n} className="absolute inset-y-0 w-px bg-rule" style={{ left: place(n) }} />)}
      <i className="absolute left-0 top-1.5 h-3.5 rounded-r bg-print" style={{ width: place(mean) }} />
      <div className="absolute inset-x-0 bottom-1.5 h-2.5">
        <i className="absolute top-1/2 h-[3px] -translate-y-1/2 bg-range" style={{ left: place(low), width: `calc(${place(high)} - ${place(low)})` }} />
        <Dot at={low} />
        {high > low && <Dot at={high} />}
      </div>
    </div>
  );
}

const Scale = (): ReactNode => (
  <div aria-hidden="true" className="relative mx-1.5 h-6 text-sm tabular-nums text-soft">
    {TICKS.map((n) => <span key={n} className={`absolute whitespace-nowrap ${n === 0 ? '' : n === TICKS.at(-1) ? '-translate-x-full' : '-translate-x-1/2'}`} style={{ left: place(n) }}>{n === TICKS.at(-1) ? `${String(n)} ข้อ` : n}</span>)}
  </div>
);

const ROW = 'grid grid-cols-[1fr_auto] items-center gap-x-3 sm:grid-cols-[13rem_1fr_9.5rem] sm:gap-x-4';

export function ForecastRows({ topics, name }: { topics: TopicForecast[]; name: (topic: string) => string }): ReactNode {
  return (
    <div>
      <ul className="tabular-nums">
        {[...topics].sort((a, b) => b.mean - a.mean).map((t) => (
          <li key={t.topic} className={`${ROW} border-t border-rule py-2.5 sm:py-1.5`}>
            <span>{name(t.topic)}</span>
            <Plot mean={t.mean} low={t.low} high={t.high} className="order-last col-span-2 sm:order-none sm:col-span-1" />
            <span className="text-right leading-snug"><strong className="font-semibold">{countText(t.mean)}</strong><span className="block text-sm text-soft">{rangeText(t.low, t.high)}</span></span>
          </li>
        ))}
      </ul>
      <div className={ROW}><div className="col-span-2 sm:col-span-1 sm:col-start-2"><Scale /></div></div>
    </div>
  );
}

/** Explains both marks on one real row, before the reader meets the charts. */
export function ForecastKey({ topic, name }: { topic: TopicForecast; name: string }): ReactNode {
  return (
    <section className="rounded-xl border border-rule p-4 sm:p-5">
      <h2>อ่านกราฟอย่างไร</h2>
      <p className="mt-1 text-soft">ตัวอย่างเรื่อง{name}</p>
      <Plot mean={topic.mean} low={topic.low} high={topic.high} className="mt-3" />
      <Scale />
      <dl className="mt-4 grid grid-cols-[2.75rem_1fr] gap-x-3 gap-y-2.5">
        <dt><span className="sr-only">แถบเขียว</span><i aria-hidden="true" className="mt-1.5 block h-4 rounded-r bg-print" /></dt>
        <dd><strong className="font-semibold">แถบเขียว</strong> คือจำนวนข้อที่คาดว่าจะออก เรื่องนี้{countText(topic.mean)}</dd>
        <dt><span className="sr-only">เส้นเหลือง</span><i aria-hidden="true" className="relative mx-1.5 mt-3 block h-[3px] bg-range"><b className="absolute left-0 top-1/2 size-2.5 -translate-1/2 rounded-full bg-range" /><b className="absolute left-full top-1/2 size-2.5 -translate-1/2 rounded-full bg-range" /></i></dt>
        <dd><strong className="font-semibold">เส้นเหลืองใต้แถบ</strong> คือช่วงที่เป็นไปได้ จุดซ้ายคือน้อยสุด จุดขวาคือมากสุด เรื่องนี้ {rangeText(topic.low, topic.high)}</dd>
      </dl>
      <p className="mt-3 text-sm text-soft">แบบจำลองให้โอกาสราว 80% ว่าจำนวนจริงจะอยู่ในเส้นเหลือง เส้นยิ่งยาว แปลว่ายิ่งไม่แน่ใจ</p>
    </section>
  );
}

/** Average miss per topic for each way of guessing; the product's own bar is the green one. */
export function MissBars({ rows }: { rows: readonly { name: string; note: string; miss: number; own?: boolean }[] }): ReactNode {
  const most = Math.max(...rows.map((r) => r.miss), 0.1);
  return (
    <ul className="space-y-4">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="flex items-baseline justify-between gap-3"><strong className="font-semibold">{r.name}</strong><span className="shrink-0 tabular-nums">พลาด {r.miss.toFixed(1)} ข้อ</span></div>
          <i aria-hidden="true" className={`my-1.5 block h-4 rounded-r ${r.own === true ? 'bg-print' : 'bg-soft'}`} style={{ width: `max(3px, ${place(r.miss, most)})` }} />
          <p className="text-sm text-soft">{r.note}</p>
        </li>
      ))}
    </ul>
  );
}
