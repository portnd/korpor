import type { ReactNode } from 'react';

interface Props { total: number; filled: number; need: number; label: string }

/** A row of the answer sheet: one bubble per question, pencilled up to the score, pass mark ringed. */
export function Strip({ total, filled, need, label }: Props): ReactNode {
  const size = 12, gap = 4, perRow = 25, rows = Math.ceil(total / perRow), cell = size + gap;
  const width = perRow * cell - gap + 4, height = rows * cell - gap + 4;
  return (
    <svg viewBox={`0 0 ${String(width)} ${String(height)}`} className="block w-full max-w-[34rem]" role="img" aria-label={label}>
      {Array.from({ length: total }, (_, i) => {
        const cx = 2 + (i % perRow) * cell + size / 2, cy = 2 + Math.floor(i / perRow) * cell + size / 2, on = i < Math.round(filled);
        return (
          <g key={i}>
            <circle cx={cx} cy={cy} r={size / 2 - 0.7} fill={on ? 'var(--lead)' : 'transparent'} stroke={on ? 'var(--lead)' : 'var(--print)'} strokeOpacity={on ? 1 : 0.55} strokeWidth="1" />
            {i === need - 1 && <circle cx={cx} cy={cy} r={size / 2 + 1} fill="none" stroke="var(--pencil)" strokeWidth="2.4" />}
          </g>
        );
      })}
    </svg>
  );
}
