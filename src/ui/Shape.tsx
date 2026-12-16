import type { ReactNode } from 'react';
import { tellShape, type Shape as ShapeData } from '@/content/shape';
import { LETTER, shapeGeometry, type Line, type Look, type Point } from './shape-geometry';

const FILL: Record<Look, string> = { base: 'fill-tint', strong: 'fill-pop/45', corner: 'fill-pencil', empty: 'fill-sheet', water: 'fill-pop/45', top: 'fill-sheet', side: 'fill-pop/25' };
const STROKE: Record<Line['look'], string> = { side: 'stroke-ink stroke-2', thin: 'stroke-soft stroke-1', dash: 'stroke-ink stroke-[1.5] [stroke-dasharray:5_4]', measure: 'stroke-soft stroke-1', walk: 'stroke-print stroke-3' };

const path = (points: readonly Point[]): string => points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
const along = ({ from, to }: Line, share: number): Point => [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
/** The drawn parts of a line: two when a label stands on it. */
export const strokesOf = (l: Line): (readonly [Point, Point])[] => (l.gap === undefined ? [[l.from, l.to]] : [[l.from, along(l, l.gap[0])], [along(l, l.gap[1]), l.to]]);

/** Sits a little before the end, so that the next side does not cover it. */
function Arrow({ line }: { line: Line }): ReactNode {
  const [dx, dy] = [line.to[0] - line.from[0], line.to[1] - line.from[1]], long = Math.hypot(dx, dy), [x, y] = along(line, Math.max(0.5, 1 - 9 / long));
  return <path d="M-8 -5.5 L3 0 L-8 5.5 Z" className="fill-print" transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${String(Math.round((Math.atan2(dy, dx) * 180) / Math.PI))})`} />;
}

/** The figure a geometry question is about, at one scale, with every length it names. Described in words for screen readers. */
export function Shape({ shape }: { shape: ShapeData }): ReactNode {
  const d = shapeGeometry(shape);
  return (
    <figure className="w-fit max-w-full">
      {/* Sized in rem, so the letters grow with the reader's own text size. */}
      <svg role="img" aria-label={tellShape(shape)} viewBox={`0 0 ${String(d.width)} ${String(d.height)}`} className="h-auto max-w-full font-sans" style={{ width: `${String(d.width / 16)}rem` }}>
        {d.areas.map((a, i) => <polygon key={i} points={path(a.points)} className={FILL[a.look]} />)}
        {d.rounds.map(({ at: [x, y], r, look, half, dashed }, i) => half
          ? <path key={i} d={`M${String(x - r)} ${String(y)} A${String(r)} ${String(r)} 0 0 1 ${String(x + r)} ${String(y)} Z`} className={`${FILL[look]} ${STROKE.side}`} />
          : <circle key={i} cx={x} cy={y} r={r} className={`${FILL[look]} ${dashed ? STROKE.dash : STROKE.side}`} />)}
        {d.lines.flatMap((l, i) => strokesOf(l).map(([from, to], k) => <line key={`${String(i)}-${String(k)}`} x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} strokeLinecap="round" className={STROKE[l.look]} />))}
        {d.lines.filter((l) => l.arrow).map((l, i) => <Arrow key={i} line={l} />)}
        {d.dots.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4.5" className="fill-ink" />)}
        {d.labels.map((l, i) => <text key={i} x={l.at[0]} y={l.at[1]} dy=".35em" textAnchor="middle" fontSize={LETTER} className={l.strong ? 'fill-print font-semibold' : 'fill-ink font-normal'}>{l.text}</text>)}
      </svg>
      {d.caption.length > 0 && <figcaption aria-hidden="true" className="mt-1.5 text-sm text-soft">{d.caption.map((c, i) => <span key={c} className={`block ${i < d.caption.length - 1 ? 'font-semibold text-ink' : ''}`}>{c}</span>)}</figcaption>}
    </figure>
  );
}
