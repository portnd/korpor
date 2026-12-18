import { unitById } from '@/content/library';
import type { PlanStep } from '@/engine/daily';
import { isShownSkill, SKILLS } from '@/engine/taxonomy';

/** Where a learner goes after a set of questions, and where "out" leads. Pure, so every case can be tested. */

/** The page a set was opened from. Comes in through the address, so only our own pages count. */
export function safeFrom(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (value === '/home' || value === '/learn') return value;
  const [, kind, id = '', ...rest] = value.split('/');
  if (rest.length > 0) return null;
  return (kind === 'lesson' && isShownSkill(id)) || (kind === 'unit' && unitById(id) !== null) ? value : null;
}
/** A set of predicted questions comes in through the address, so only a small whole number is taken. */
export const setOf = (value: unknown): number => (typeof value === 'string' && /^\d{1,6}$/.test(value) ? Math.max(1, Number(value)) : 1);
export const withFrom = (path: string, from: string | null): string => (from === null ? path : `${path}?from=${encodeURIComponent(from)}`);
/** Says the place by name, so nobody has to guess where a button leads. */
export function backLabel(to: string): string {
  const [, kind, id = ''] = to.split('/');
  return kind === 'lesson' && isShownSkill(id) ? `กลับไปเรื่อง${SKILLS[id].nameTh}` : kind === 'unit' ? 'กลับไปที่บทนี้' : kind === 'learn' ? 'กลับไปบทเรียนทั้งหมด' : 'กลับหน้าวันนี้';
}

export type Way =
  | { to: 'plan'; step: PlanStep }
  /** Today's plan is done and there is more to learn. */
  | { to: 'more' }
  | { to: 'next-unit'; unit: string }
  | { to: 'another-example'; unit: string }
  | { to: 'test'; unit: string }
  | { to: 'drill'; unit: string }
  | { to: 'again' };

export interface Ended {
  /** The set was a step of today's plan, or was opened from it. */
  planned: boolean;
  /** The first step still open in today's plan. */
  plan: PlanStep | null; more: boolean;
  /** The unit it was about. `rest`: missed twice, so it waits for another day. */
  unit: { id: string; set: 'test' | 'drill'; passed: boolean; rest: boolean; next: string | null } | null;
  /** Another round on the same topics is possible. */
  again: boolean;
}

/** The ways on, best first. Someone following the plan stays on it; someone exploring a topic stays in that topic. */
export function waysOn(e: Ended): Way[] {
  // A mock takes three hours, so it is never pushed as the next little step.
  const plan: Way[] = e.plan !== null && e.plan.kind !== 'mock' ? [{ to: 'plan', step: e.plan }] : e.more ? [{ to: 'more' }] : [];
  const u = e.unit;
  if (u === null) return e.planned ? [...plan, ...(e.again ? [{ to: 'again' } as const] : [])] : [...(e.again ? [{ to: 'again' } as const] : []), ...plan];
  const drill: Way = { to: 'drill', unit: u.id };
  if (u.rest) return plan;
  if (!u.passed) return u.set === 'test' ? [{ to: 'another-example', unit: u.id }, drill] : [{ to: 'test', unit: u.id }, drill];
  const same = e.plan?.kind === 'unit' && e.plan.unit === u.next, next: Way[] = u.next === null || (same && plan.length > 0) ? [] : [{ to: 'next-unit', unit: u.next }];
  return [...(e.planned ? [...plan, ...next] : [...next, ...plan]), drill];
}
