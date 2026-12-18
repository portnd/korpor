'use client';
import type { ReactNode } from 'react';
import type { PublicItem } from '@/server/study';
import { BackButton } from './BackButton';

/** An answer is final once sent. The level check sends no feedback, so there the stored choice tells. */
export const isAnswered = (i: Pick<PublicItem, 'choice' | 'feedback'>): boolean => i.feedback !== null || i.choice !== null;

interface Props {
  /** Null while the question on screen waits for an answer; otherwise what to say about the answer already sent. */
  sent: { text: string; right: boolean | null } | null;
  guessed: boolean; onGuess: (on: boolean) => void;
  /** Null on the first question, where back leads out to `backTo`. The set waits there to be finished. */
  onBack: (() => void) | null; backTo: string;
  /** Where the way out on the first question leads, in words. */
  backLabel: string;
  /** Null where a set cannot be ended early. */
  onStop: (() => void) | null;
  send: { label: string; ready: boolean; go: () => void };
  next: { label: string; go: () => void };
  busy: boolean;
}

/** The bar under a question. Back stays at the left edge on every question, so it is always under the same thumb. */
export function PracticeBar({ sent, guessed, onGuess, onBack, backTo, backLabel, onStop, send, next, busy }: Props): ReactNode {
  return (
    <>
      <div className="flex shrink-0 items-center gap-3">
        <BackButton onBack={onBack} to={backTo} busy={busy} label="‹ ข้อก่อน" outLabel={backLabel} />
        {sent === null
          ? <label className="flex min-h-11 shrink-0 items-center gap-2.5"><input type="checkbox" checked={guessed} onChange={(e) => { onGuess(e.target.checked); }} className="size-5 accent-print" />ข้อนี้เดา</label>
          : <strong aria-hidden={sent.right !== null} className={sent.right === null ? 'text-soft' : sent.right ? 'text-good' : 'text-wrong'}>{sent.text}</strong>}
      </div>
      <div className="flex grow justify-end gap-2">
        {sent === null && onStop !== null && <button type="button" className="btn btn-plain !px-3.5" disabled={busy} onClick={onStop}>พอแค่นี้</button>}
        {sent === null
          ? <button type="button" className="btn btn-main grow !px-3.5 sm:min-w-44 sm:grow-0" disabled={!send.ready || busy} onClick={send.go}>{busy ? 'กำลังส่ง' : send.label}</button>
          : <button type="button" className="btn btn-main grow !px-3.5 sm:min-w-44 sm:grow-0" onClick={next.go}>{next.label}</button>}
      </div>
    </>
  );
}
