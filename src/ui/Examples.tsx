import type { ReactNode } from 'react';
import type { ShownExample } from '@/content/schema';
import { FigureRow } from './FigureRow';
import { Marked } from './Question';
import { Shape } from './Shape';

function Cards({ list, from }: { list: readonly ShownExample[]; from: number }): ReactNode {
  return (
    <ol className="space-y-3">
      {list.map((x, i) => (
        <li key={i} className="overflow-hidden rounded-2xl border border-rule bg-sheet">
          <div className="space-y-2.5 p-4">
            <p className="font-display text-sm font-medium text-print">ตัวอย่างที่ {from + i}</p>
            {x.show !== undefined && <p className="read whitespace-pre-line font-[600]"><Marked text={x.show} /></p>}
            {x.shape !== undefined && <Shape shape={x.shape} />}
            {x.figures !== undefined && <FigureRow small figures={x.figures} pair={x.pair} whole={x.whole} numbered={x.whole !== true} beside={x.answerFigure && [x.answerFigure]} />}
            <ol className="list-decimal space-y-1 pl-5 marker:text-soft">{x.notes.map((n) => <li key={n} className="read !text-base">{n}</li>)}</ol>
          </div>
          <p className="read bg-tint px-4 py-2.5 !text-base"><strong>ได้ว่า </strong>{x.answer}</p>
          {x.answerFigure !== undefined && <div className="bg-tint px-4 pb-3"><FigureRow small whole figures={[x.answerFigure]} beside={x.figures} /></div>}
        </li>
      ))}
    </ol>
  );
}

/** The rule at work, one card per example. `first` keeps a long page readable: the rest open with one tap. */
export function Examples({ list, first = list.length }: { list: readonly ShownExample[]; first?: number }): ReactNode {
  const rest = list.slice(first);
  return (
    <>
      <Cards list={list.slice(0, first)} from={1} />
      {rest.length > 0 && <details><summary className="link flex min-h-11 w-fit items-center">ดูอีก {rest.length} ตัวอย่าง</summary><div className="mt-2"><Cards list={rest} from={first + 1} /></div></details>}
    </>
  );
}
