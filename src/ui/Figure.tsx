import { useId, type ReactNode } from 'react';
import type { Figure as FigureData } from '@/engine/item';

const PATHS: Record<FigureData['shape'], string> = {
  triangle: 'M12 3 L21.5 20 L2.5 20 Z',
  square: 'M4 4 H20 V20 H4 Z',
  pentagon: 'M12 2.5 L21.5 9.6 L17.9 20.8 H6.1 L2.5 9.6 Z',
  circle: 'M12 3 A9 9 0 1 1 11.99 3 Z',
  arrow: 'M12 2 L20 11 H15 V22 H9 V11 H4 Z',
  ell: 'M6 2 H12 V16 H20 V22 H6 Z',
};

/** One picture of a picture-reasoning question. The description is given to screen readers by the caller. */
export function Figure({ figure }: { figure: FigureData }): ReactNode {
  const id = useId(), { shape, count, fill, turn } = figure;
  const cols = count <= 3 ? count : Math.ceil(count / 2), rows = count <= 3 ? 1 : 2;
  return (
    <svg viewBox={`0 0 ${String(cols * 26)} ${String(rows * 26)}`} width={cols * 26} height={rows * 26} aria-hidden="true" className="text-ink">
      <defs><clipPath id={id}><rect x="0" y="0" width="12" height="24" /></clipPath></defs>
      {Array.from({ length: count }, (_, i) => (
        <g key={i} transform={`translate(${String((i % cols) * 26 + 1)} ${String(Math.floor(i / cols) * 26 + 1)}) rotate(${String(turn)} 12 12)`}>
          {fill !== 'empty' && <path d={PATHS[shape]} fill="currentColor" clipPath={fill === 'half' ? `url(#${id})` : undefined} />}
          <path d={PATHS[shape]} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        </g>
      ))}
    </svg>
  );
}
