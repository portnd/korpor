import type { Task } from '@/content/schema';
import type { Figure } from '@/engine/item';
import { createRng } from '@/engine/rng';

/** What a learner has put into a task: picked positions (a blank group is -1), or a typed number. */
export interface TaskAnswer { picks: readonly number[]; typed: string }
/** The choices of a task that is answered by picking a picture. */
export const picturesOf = (t: Task): Figure[] | undefined => {
  const all = t.type === 'choose' ? t.options.flatMap((o) => (o.figure === undefined ? [] : [o.figure])) : [];
  return all.length > 0 ? all : undefined;
};
export const blankAnswer = (t: Task): TaskAnswer => ({ picks: t.type === 'sort' ? t.items.map(() => -1) : [], typed: '' });

/** Invitations to try or guess first, written when units asked. A worked answer is shown now, so they go, with the words that only soften them. */
const TAILS = ['เดาได้', 'บทนี้จะอธิบายทุกขั้น', 'บทนี้จะอธิบายทุกคำ', 'ยังไม่ต้องเร็ว', 'ยังไม่ต้องรีบ', 'ยังไม่ต้องกังวลว่าจะถูก', 'ยังไม่ต้องทำได้เร็ว', 'เดี๋ยวบทนี้จะสอนให้เหลือไม่กี่บรรทัด',
  'แล้วค่อยมาดูว่าทำไม', 'แล้วบทนี้จะให้ทางที่สั้นกว่า', 'ให้จับเวลาดูว่าใช้กี่วินาที', 'จะไล่ทีละชั่วโมงก็ได้'];
const TRY_FIRST = new RegExp(`[ \\t]*(?:(?:แล้ว)?ลอง(?:ทำ|เลือก|เดา|คิด|นึก|ข้อนี้)?(?:ดู)?ก่อน(?:หนึ่งข้อ)?(?:ว่า[^\\n]*)?|ลองอ่านดู(?=\\n)|ลองใช้กับแถวนี้ก่อน|ลองตัดสินดูก่อน|แล้วลอง(?:ตามนั้น|ตอบ)(?=\\n|$)|ลองเดาความหมายจากเรื่องที่เล่า แล้วตอบดู|ลองนึกเองโดยไม่เลื่อนกลับไปดูตาราง)(?:[ \\t]+(?:${TAILS.join('|')}))*`, 'g');
/** A task's words as a worked example: without the invitation to try first. */
export const asWorked = (prompt: string): string => prompt.replace(TRY_FIRST, '').replace(/[ \t]+เดาได้(?=\n|$)/g, '').replace(/^\s+/, '');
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
