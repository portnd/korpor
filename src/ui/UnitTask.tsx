'use client';
import type { ReactNode } from 'react';
import type { Task, WorkedStep } from '@/content/schema';
import { tellFigures } from '@/engine/generators/figure-words';
import type { Figure } from '@/engine/item';
import type { SkillId } from '@/engine/taxonomy';
import { FigureRow } from './FigureRow';
import { Marked, Question } from './Question';
import { Shape } from './Shape';
import { asWorked, isRight, mixed, picturesOf, typedNumber, type TaskAnswer } from './unit-task';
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
      return <Question item={{ position: seed, skill, stem: asWorked(task.prompt), choices: task.options.map((o, i) => o.text ?? names?.[i] ?? ''), choiceFigures: pictures, choice, guessed: false, flagged: false, seconds: 0, feedback: null }} choice={choice} name={name} beside={beside} drawing={drawing}
        feedback={checked ? { correct: isRight(task, answer), answer: task.answer, steps: [], trap: null, source: null, why: null, learn: null } : null} onChoose={checked ? undefined : (i) => { pick([i]); }} />;
    }
    if (task.type === 'number') return (
      // The drawing stays outside the label: it would be read out as part of the name of the box.
      <div><p id={`${name}-ask`} className="read mb-3 font-[600]">{asWorked(task.prompt)}</p>{below}
        <label className="flex w-fit items-center gap-3"><input aria-labelledby={`${name}-ask`} className="field !w-40 tabular-nums" inputMode="decimal" autoComplete="off" value={answer.typed} readOnly={checked} onChange={(e) => { onAnswer({ ...answer, typed: e.target.value }); }} />{task.unit}</label>
      </div>
    );
    if (task.type === 'sort') return (
      <div>
        <p className="read mb-3 font-[600]">{asWorked(task.prompt)}</p>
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
        <p className="read font-[600]">{asWorked(task.prompt)}</p>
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

const LETTERS = ['ก', 'ข', 'ค', 'ง', 'จ'];
/** A wrong answer said with its reason; most reasons already open with the number. */
export const mistakeText = ({ value, why }: { value: number; why: string }): string =>
  [String(value), value.toLocaleString('en-US')].some((v) => why.startsWith(v)) ? why : `${value.toLocaleString('en-US')} ${why}`;
/** A finish step was written to hand the last steps to the learner. It is shown worked out now, so only what names the question stays. */
const HANDS_OVER = /คุณ|ทำเอง|ทำต่อ|ลองเอง|ลองทำ|ให้ทำ|ให้แค่|ให้ขั้น|ได้ขั้นแรก|เริ่มให้|เหลือ/;
export const finishHeading = (heading: string): string | null => {
  const kept = heading.split(':').map((p) => p.trim()).filter((p) => p !== '' && !HANDS_OVER.test(p));
  return kept.length === 0 ? null : kept.join(': ');
};
/** A box of the worked answer: a lesson shows it, it does not ask for it. */
const Answer = ({ children }: { children: ReactNode }): ReactNode =>
  <div className="space-y-2.5 rounded-2xl bg-good-tint p-4 sm:p-5"><p className="font-display font-semibold text-good">เฉลย</p>{children}</div>;

/** A task of a unit shown as a worked example in a book: the question, then the answer and why. Nothing to type, tap or check. */
export function WorkedTask({ task, skill, name, seed, beside }: Omit<Props, 'answer' | 'checked' | 'onAnswer'>): ReactNode {
  const drawing = task.shape === undefined ? null : <Shape shape={task.shape} />, below = drawing && <div className="mb-4">{drawing}</div>;
  const ask = <p className="read mb-3 font-[600]">{asWorked(task.prompt)}</p>;
  if (task.type === 'choose') {
    const pictures = picturesOf(task), names = pictures && tellFigures(pictures, beside), key = task.options[task.answer];
    const others = task.options.map((o, i) => ({ o, i })).filter(({ i }) => i !== task.answer);
    return (
      <div className="space-y-4">
        <Question item={{ position: seed, skill, stem: asWorked(task.prompt), choices: task.options.map((o, i) => o.text ?? names?.[i] ?? ''), choiceFigures: pictures, choice: null, guessed: false, flagged: false, seconds: 0, feedback: null }} choice={null} name={name} beside={beside} drawing={drawing}
          feedback={{ correct: false, answer: task.answer, steps: [], trap: null, source: null, why: null, learn: null }} />
        <Answer>
          <p className="read !text-base"><strong>ตอบ {LETTERS[task.answer]} </strong>{key?.why}</p>
          {others.length > 0 && <ul className="space-y-1.5 border-t border-rule pt-2.5">{others.map(({ o, i }) => <li key={i} className="read !text-base text-soft"><strong>{LETTERS[i]} ผิด </strong>{o.why}</li>)}</ul>}
        </Answer>
      </div>
    );
  }
  if (task.type === 'number') return (
    <div className="space-y-4">
      <div>{ask}{below}</div>
      <Answer>
        <p className="font-display text-2xl font-semibold tabular-nums">{task.answer.toLocaleString('en-US')}<span className="ml-2 text-lg font-normal">{task.unit}</span></p>
        <p className="read !text-base">{task.why}</p>
        {task.mistakes.length > 0 && <div className="border-t border-rule pt-2.5"><p className="mb-1.5 font-semibold">คำตอบที่คนมักพลาด</p><ul className="list-disc space-y-1.5 pl-5">{task.mistakes.map((m) => <li key={m.value} className="read !text-base text-soft">{mistakeText(m)}</li>)}</ul></div>}
      </Answer>
    </div>
  );
  if (task.type === 'sort') return (
    <div className="space-y-4">
      <div>{ask}{below}</div>
      <Answer>
        <ul className="space-y-3">
          {task.items.map((item, i) => (
            <li key={i} className="rounded-xl bg-sheet p-3">
              {item.text !== undefined && <p className="read !leading-relaxed">{item.text}</p>}
              {item.figures !== undefined && <div className="my-2"><FigureRow small figures={item.figures} pair={item.pair} whole={item.whole} numbered={item.whole !== true} /></div>}
              <p className="mt-1 text-soft"><strong className="text-good">{task.groups[item.group]} </strong>{item.why}</p>
            </li>
          ))}
        </ul>
      </Answer>
    </div>
  );
  return (
    <div className="space-y-4">
      <div>{ask}{below}</div>
      <Answer>
        <ol className="space-y-2">{task.items.map((it, i) => <li key={i} className="flex items-start gap-3"><span className="bubble bubble-good shrink-0">{i + 1}</span><span className="read !leading-relaxed">{it}</span></li>)}</ol>
        <p className="read border-t border-rule pt-2.5 !text-base">{task.why}</p>
      </Answer>
    </div>
  );
}

/** Solution steps, shown one by one so each is thought about before the next appears. */
export function Steps({ list, shown }: { list: readonly WorkedStep[]; shown: number }): ReactNode {
  return <ol className="list-decimal space-y-2.5 pl-5 marker:font-semibold marker:text-print" aria-live="polite">{list.slice(0, shown).map((s, i) => <li key={i} className="read fade-in !text-base">{typeof s === 'string' ? <Marked text={s} /> : <><Marked text={s.text} /><div className="mt-2">{'shape' in s ? <Shape shape={s.shape} /> : <FigureRow small whole figures={s.figures} />}</div></>}</li>)}</ol>;
}
