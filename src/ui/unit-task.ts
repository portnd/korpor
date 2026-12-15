import type { Task } from '@/content/schema';
import { createRng } from '@/engine/rng';

/** What a learner has put into a task: picked positions (a blank group is -1), or a typed number. */
export interface TaskAnswer { picks: readonly number[]; typed: string }
export const blankAnswer = (t: Task): TaskAnswer => ({ picks: t.type === 'sort' ? t.items.map(() => -1) : [], typed: '' });

/** Accepts thousands commas, spaces and Thai digits; anything else is not a number yet. */
export function typedNumber(text: string): number | null {
  const plain = text.replace(/[๐-๙]/g, (d) => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(d))).replace(/[,\s]/g, '');
  return /^-?\d+(\.\d+)?$/.test(plain) ? Number(plain) : null;
}
export function isReady(t: Task, a: TaskAnswer): boolean {
  if (t.type === 'number') return typedNumber(a.typed) !== null;
  return t.type === 'choose' ? a.picks.length === 1 : a.picks.length === t.items.length && a.picks.every((p) => p >= 0);
}
export function isRight(t: Task, a: TaskAnswer): boolean {
  switch (t.type) {
    case 'choose': return a.picks[0] === t.answer;
    case 'number': return typedNumber(a.typed) === t.answer;
    case 'sort': return t.items.every((x, i) => a.picks[i] === x.group);
    case 'order': return a.picks.length === t.items.length && a.picks.every((p, i) => p === i);
  }
}
/** Positions in a mixed order that is the same on the server and in the browser, and never already solved. */
export function mixed(length: number, seed: number): number[] {
  const inOrder = Array.from({ length }, (_, i) => i), out = createRng(seed).shuffle(inOrder);
  return out.every((x, i) => x === i) ? [...out.slice(1), ...out.slice(0, 1)] : out;
}
