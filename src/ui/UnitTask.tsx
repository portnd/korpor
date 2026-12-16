'use client';
import type { ReactNode } from 'react';
import type { Task, WorkedStep } from '@/content/schema';
import { tellFigures } from '@/engine/generators/figure-words';
import type { Figure } from '@/engine/item';
import type { SkillId } from '@/engine/taxonomy';
import { FigureRow } from './FigureRow';
import { Marked, Question } from './Question';
import { Shape } from './Shape';
import { isRight, mixed, picturesOf, typedNumber, type TaskAnswer } from './unit-task';
import { Verdict } from './Verdict';

interface Props { task: Task; skill: SkillId; answer: TaskAnswer; checked: boolean; onAnswer: (a: TaskAnswer) => void; name: string; seed: number;
  /** The pictures the task asks about. */
  beside?: readonly Figure[] | undefined }

const Reason = ({ label, text, wrong = false }: { label: string; text: string; wrong?: boolean }): ReactNode =>
  <p className="read !text-base"><strong className={wrong ? 'text-wrong' : 'text-good'}>{label} </strong>{text}</p>;

function Explain({ task, answer }: Pick<Props, 'task' | 'answer'>): ReactNode {
  const right = isRight(task, answer);
  if (task.type === 'choose') {
    const picked = task.options[answer.picks[0] ?? -1], key = task.options[task.answer];
    return <>{!right && picked !== undefined && <Reason wrong label="ข้อที่คุณเลือก" text={picked.why} />}{key !== undefined && <Reason label={right ? 'เพราะ' : 'คำตอบ'} text={key.why} />}</>;
  }
  if (task.type === 'number') {
    const known = task.mistakes.find((m) => m.value === typedNumber(answer.typed));
    return <>{known !== undefined && <Reason wrong label="ที่คุณตอบ" text={known.why} />}<Reason label={right ? 'เพราะ' : `คำตอบคือ ${String(task.answer)}`} text={task.why} /></>;
  }
  return task.type === 'order' ? <Reason label={right ? 'เพราะ' : 'ลำดับที่ถูก'} text={task.why} /> : null;
}

/** One thing to do inside a unit. The reasons appear once it is checked. */
export function UnitTask({ task, skill, answer, checked, onAnswer, name, seed, beside }: Props): ReactNode {
  const pick = (picks: readonly number[]): void => { onAnswer({ ...answer, picks }); };
  const drawing = task.shape === undefined ? null : <Shape shape={task.shape} />, below = drawing && <div className="mb-4">{drawing}</div>;
  const body = ((): ReactNode => {
    if (task.type === 'choose') {
      const choice = answer.picks[0] ?? null, pictures = picturesOf(task), names = pictures && tellFigures(pictures, beside);
      return <Question item={{ position: seed, skill, stem: task.prompt, choices: task.options.map((o, i) => o.text ?? names?.[i] ?? ''), choiceFigures: pictures, choice, guessed: false, flagged: false, seconds: 0, feedback: null }} choice={choice} name={name} beside={beside} drawing={drawing}
        feedback={checked ? { correct: isRight(task, answer), answer: task.answer, steps: [], trap: null, source: null, why: null, learn: null } : null} onChoose={checked ? undefined : (i) => { pick([i]); }} />;
    }
    if (task.type === 'number') return (
      // The drawing stays outside the label: it would be read out as part of the name of the box.
      <div><p id={`${name}-ask`} className="read mb-3 font-[600]">{task.prompt}</p>{below}
        <label className="flex w-fit items-center gap-3"><input aria-labelledby={`${name}-ask`} className="field !w-40 tabular-nums" inputMode="decimal" autoComplete="off" value={answer.typed} readOnly={checked} onChange={(e) => { onAnswer({ ...answer, typed: e.target.value }); }} />{task.unit}</label>
      </div>
    );
    if (task.type === 'sort') return (
      <div>
        <p className="read mb-3 font-[600]">{task.prompt}</p>
        {below}
        <ul className="space-y-3">
          {task.items.map((item, i) => {
            const own = answer.picks[i] ?? -1, right = own === item.group;
            return (
              <li key={i} className={`rounded-2xl border-2 bg-sheet p-3.5 ${!checked ? 'border-rule' : right ? 'border-good' : 'border-wrong'}`}>
                <fieldset disabled={checked}>
                  <legend className={item.text === undefined ? 'sr-only' : 'read float-left mb-2 w-full !leading-relaxed'}>{item.text ?? tellFigures(item.figures ?? []).join(', ')}</legend>
                  {item.figures !== undefined && <div className="clear-both mb-3" aria-hidden={item.text === undefined}><FigureRow small figures={item.figures} pair={item.pair} whole={item.whole} numbered={item.whole !== true} /></div>}
                  <div className="clear-both flex flex-wrap gap-2">
                    {task.groups.map((g, k) => (
                      <label key={g} className={`flex min-h-11 grow items-center justify-center rounded-xl border-2 px-3 text-center transition-colors has-focus-visible:outline-3 has-focus-visible:outline-print ${checked && k === item.group ? 'border-good bg-good-tint font-semibold text-good' : own === k ? (checked ? 'border-wrong bg-wrong-tint text-wrong' : 'border-pop bg-tint font-semibold text-print') : 'border-rule'} ${checked ? 'cursor-default' : 'hover:border-pop'}`}>
                        <input type="radio" className="sr-only" name={`${name}-${String(i)}`} checked={own === k} onChange={() => { pick(answer.picks.map((p, n) => (n === i ? k : p))); }} />{g}
                      </label>
                    ))}
                  </div>
                </fieldset>
                {checked && <p className="mt-2 text-soft"><strong className={right ? 'text-good' : 'text-wrong'}>{right ? 'ถูก ' : `ที่ถูกคือ “${task.groups[item.group] ?? ''}” `}</strong>{item.why}</p>}
              </li>
            );
          })}
        </ul>
      </div>
    );
    return (
      <div>
        <p className="read font-[600]">{task.prompt}</p>
        {below}
        <p className="mb-3 text-sm text-soft">แตะทีละข้อตามลำดับ แตะซ้ำเพื่อเอาออก</p>
        <ul className="space-y-2.5">
          {(checked ? task.items.map((_, i) => i) : mixed(task.items.length, seed + 1)).map((i) => {
            const place = answer.picks.indexOf(i), right = place === i;
            return (
              <li key={i}>
                <button type="button" disabled={checked} aria-pressed={place >= 0} onClick={() => { pick(place >= 0 ? answer.picks.filter((p) => p !== i) : [...answer.picks, i]); }}
                  className={`flex min-h-13 w-full items-center gap-3 rounded-2xl border-2 bg-sheet px-3.5 py-2 text-left transition-colors ${!checked ? (place >= 0 ? 'border-pop bg-tint' : 'border-rule hover:border-pop active:bg-tint') : right ? 'border-good' : 'border-wrong'}`}>
                  <span className={`bubble ${checked ? (right ? 'bubble-good' : 'bubble-wrong') : place >= 0 ? 'bubble-on' : ''}`}>{checked ? i + 1 : place >= 0 ? place + 1 : ''}</span>
                  <span className="read grow !leading-relaxed">{task.items[i]}</span>
                  {checked && !right && <span className="shrink-0 text-sm text-wrong">คุณวางไว้ที่ {place + 1}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  })();
  return (
    <div className="space-y-4">
      {body}
      {checked && (
        <div role="status" className={`fade-in space-y-2.5 rounded-2xl p-4 sm:p-5 ${isRight(task, answer) ? 'bg-good-tint' : 'bg-wrong-tint'}`}>
          <Verdict right={isRight(task, answer)}>{isRight(task, answer) ? 'ถูกต้อง' : 'ยังไม่ถูก ดูเหตุผลก่อนไปต่อ'}</Verdict>
          <Explain task={task} answer={answer} />
        </div>
      )}
    </div>
  );
}

/** Solution steps, shown one by one so each is thought about before the next appears. */
export function Steps({ list, shown }: { list: readonly WorkedStep[]; shown: number }): ReactNode {
  return <ol className="list-decimal space-y-2.5 pl-5 marker:font-semibold marker:text-print" aria-live="polite">{list.slice(0, shown).map((s, i) => <li key={i} className="read fade-in !text-base">{typeof s === 'string' ? <Marked text={s} /> : <><Marked text={s.text} /><div className="mt-2">{'shape' in s ? <Shape shape={s.shape} /> : <FigureRow small whole figures={s.figures} />}</div></>}</li>)}</ol>;
}
