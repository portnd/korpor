import { Fragment, type ReactNode } from 'react';
import { tellFigures } from '@/engine/generators/figure-words';
import type { Figure as FigureData } from '@/engine/item';
import { Figure, sizeFor } from './Figure';

interface Props {
  figures: readonly FigureData[];
  /** Three figures read as "first becomes second, third becomes ?". */
  pair?: boolean | undefined;
  /** Nothing is asked: the row ends with its last picture instead of a "?" box. */
  whole?: boolean | undefined;
  /** Prints each box's place under it, the "?" box too. Pairs always carry theirs in the corner. */
  numbered?: boolean | undefined;
  /** Closer boxes, for a row inside a card. */
  small?: boolean;
  /** Pictures shown elsewhere in the same question, so that one filling keeps one spoken name and one shape one size. */
  beside?: readonly FigureData[] | undefined;
}

/** Pictures in reading order, each in its own box and each described for screen readers. */
export function FigureRow({ figures, pair = false, whole = false, numbered = false, small = false, beside }: Props): ReactNode {
  const names = tellFigures(figures, beside), size = small ? 'min-h-17 min-w-14' : 'min-h-20 min-w-20', drawn = sizeFor([...figures, ...(beside ?? [])]);
  const under = numbered && !pair, gap = small ? 'gap-1.5' : 'gap-2';
  const box = `relative grid ${size} place-items-center rounded border border-rule bg-sheet ${small ? 'p-1.5' : 'p-2'} ${pair ? 'pt-5' : ''}`;
  const asked = `relative grid ${size} place-items-center rounded border-2 border-dashed border-print bg-sheet text-2xl font-semibold text-print`, last = figures.length + 1;
  return (
    <ol className={pair ? `grid w-fit grid-cols-[auto_auto_auto] items-stretch ${gap}` : `flex flex-wrap ${under ? 'items-start' : 'items-stretch'} ${gap}`}>
      {figures.map((f, i) => under
        ? <li key={i}><span className={box}><span className="sr-only">รูปที่ {i + 1} {names[i]}</span><Figure figure={f} size={drawn} /></span><span aria-hidden="true" className="block text-center text-sm text-soft">{i + 1}</span></li>
        : <Fragment key={i}><li className={box}>{pair && <span className="absolute top-0.5 left-1.5 text-sm text-soft">{i + 1}</span>}<span className="sr-only">{names[i]}</span><Figure figure={f} size={drawn} /></li>{pair && i % 2 === 0 && <li className="grid place-items-center text-xl text-soft" aria-label="เปลี่ยนเป็น">→</li>}</Fragment>)}
      {!whole && (under
        ? <li><span className="sr-only">รูปที่ {last}</span><span className={asked}>?</span><span aria-hidden="true" className="block text-center text-sm text-soft">{last}</span></li>
        : <li className={asked}>{pair && <span className="absolute top-0.5 left-1.5 text-sm font-normal text-soft">{last}</span>}?</li>)}
    </ol>
  );
}
