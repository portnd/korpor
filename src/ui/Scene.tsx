import type { ReactNode } from 'react';

interface PencilProps { x: number; y: number; h: number; w?: number; color: string; lean?: number }
/** A pencil standing in the ground like a tree: the exam is marked in 2B. */
function Pencil({ x, y, h, w = 20, color, lean = 0 }: PencilProps): ReactNode {
  const n = String, tip = w * 1.35, lead = tip * 0.36, third = w / 3, scallop = third * 0.9;
  return (
    <g transform={`translate(${n(x)} ${n(y)}) rotate(${n(lean)})`}>
      <path d={`M${n(-w / 2)} 0V${n(-h)}L0 ${n(-h - tip)}L${n(w / 2)} ${n(-h)}V0Z`} fill="#ffe2b8" />
      <path d={`M${n(-w / 2)} 0V${n(-h)}${`q${n(third / 2)} ${n(-scallop)} ${n(third)} 0`.repeat(3)}V0Z`} fill={color} />
      <path d={`M${n(-w / 2 + third)} 0V${n(-h)}q${n(third / 2)} ${n(-scallop)} ${n(third)} 0V0Z`} fill="#fff" opacity=".28" />
      <path d={`M${n((-w / 2) * (lead / tip))} ${n(-h - tip + lead)}L0 ${n(-h - tip)}L${n((w / 2) * (lead / tip))} ${n(-h - tip + lead)}Z`} fill="#17213d" />
    </g>
  );
}
const Cloud = ({ x, y, s = 1, slow = false }: { x: number; y: number; s?: number; slow?: boolean }): ReactNode => (
  <g transform={`translate(${String(x)} ${String(y)}) scale(${String(s)})`}><path className={slow ? 'drift-slow' : 'drift'} d="M22 46a20 20 0 0 1 3-39.8A29 29 0 0 1 80 12a18 18 0 0 1 24 16 12 12 0 0 1-2 18Z" fill="var(--cloud)" /></g>
);

/** Stops along the way, drawn as answer bubbles: the first few are filled in. */
const STOPS = [[604, 384], [664, 372], [724, 366], [784, 350], [836, 318], [884, 280], [932, 250]] as const;

/** Hills with pencils for trees and a path of answer bubbles up to the flag. Decoration only.
 *  The land runs far past both sides and below, so one drawing fills a box of any size: the box must clip it. */
export function Scene({ className = '', done = 3 }: { className?: string; done?: number }): ReactNode {
  return (
    <svg viewBox="520 60 600 360" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" className={`pointer-events-none overflow-visible ${className}`}>
      <circle cx="752" cy="206" r="104" fill="var(--cloud)" opacity=".35" />
      <circle cx="752" cy="206" r="80" fill="var(--cloud)" opacity=".5" />
      <circle cx="752" cy="206" r="56" fill="var(--pencil)" />
      <Cloud x={548} y={96} s={1.05} />
      <Cloud x={872} y={104} s={0.75} slow />
      <path d="M-2000 420V330C-1600 290-1200 350-800 320S-200 336 200 318S540 250 720 286S940 262 1120 214C1260 176 1460 300 1800 290S2400 330 3000 300V420Z" fill="var(--hill-far)" />
      <Pencil x={560} y={302} h={62} w={15} color="var(--civics)" lean={-3} />
      <Pencil x={589} y={300} h={92} w={18} color="var(--analytical)" />
      <Pencil x={618} y={300} h={52} w={14} color="var(--pencil)" lean={4} />
      <path d="M-2000 420V372C-1500 340-900 392-400 368S100 372 300 370S470 330 600 346S760 372 840 312S1000 228 1120 240C1300 258 1420 350 1800 340S2500 370 3000 350V420Z" fill="var(--hill-mid)" />
      <Pencil x={1030} y={262} h={70} w={19} color="var(--pencil)" lean={-2} />
      <Pencil x={1062} y={266} h={116} w={23} color="var(--analytical)" lean={1} />
      <Pencil x={1096} y={268} h={88} w={20} color="var(--english)" lean={4} />
      <path d={`M${STOPS.map(([x, y]) => `${String(x)} ${String(y)}`).join('L')}L962 240`} fill="none" stroke="var(--stop)" strokeWidth="4" strokeDasharray="0 10" strokeLinecap="round" />
      <path d="M-2000 420V404C-1400 384-800 414-300 402S100 396 300 402S640 418 780 404S980 330 1120 338C1300 346 1500 400 1900 392S2600 400 3000 396V3000H-2000Z" fill="var(--hill-near)" />
      <Pencil x={1006} y={372} h={50} w={22} color="var(--civics)" lean={-5} />
      <Pencil x={1084} y={366} h={38} w={18} color="var(--english)" lean={3} />
      {STOPS.map(([x, y], i) => <circle key={x} cx={x} cy={y} r={12} fill={i < done ? 'var(--pencil)' : 'var(--stop)'} stroke={i < done ? 'var(--pencil-edge)' : 'var(--hill-near)'} strokeWidth="3" />)}
      <path d="M968 246V140" stroke="var(--pole)" strokeWidth="5" strokeLinecap="round" />
      <path d="M970 142c14-8 24 8 42 0v34c-18 8-28-8-42 0Z" fill="var(--english)" />
    </svg>
  );
}

const BITS = [[8, 20, 'analytical'], [17, 62, 'pencil'], [27, 12, 'english'], [38, 48, 'hill-near'], [49, 18, 'civics'], [60, 58, 'pencil'], [70, 14, 'analytical'], [80, 46, 'english'], [91, 24, 'civics'], [96, 70, 'hill-near'], [4, 76, 'english'], [55, 84, 'analytical']] as const;
/** Filled answer bubbles coming down once when something is finished. */
export function Confetti(): ReactNode {
  return <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">{BITS.map(([x, y, c], i) => <i key={x} className="fall absolute block rounded-full" style={{ left: `${String(x)}%`, top: `${String(y)}%`, width: i % 3 === 0 ? 14 : 10, height: i % 3 === 0 ? 14 : 10, background: i % 4 === 1 ? 'transparent' : `var(--${c})`, border: `3px solid var(--${c})`, animationDelay: `${String(i * 0.05)}s` }} />)}</div>;
}

/** The top of a page: words on the sky, hills behind them. */
export function Hero({ children, done, party = false }: { children: ReactNode; done?: number; party?: boolean }): ReactNode {
  return (
    <section className="relative isolate overflow-hidden rounded-3xl bg-sky sm:rounded-[2rem]">
      <div className="relative z-10 px-5 pt-6 sm:max-w-[62%] sm:px-9 sm:pb-24 sm:pt-9 short:pb-12 lg:max-w-[58%]">{children}</div>
      <Scene {...(done === undefined ? {} : { done })} className="-z-10 mt-1 block h-32 w-full sm:absolute sm:bottom-0 sm:right-0 sm:mt-0 sm:h-[88%] sm:w-[46%]" />
      {party && <Confetti />}
    </section>
  );
}
