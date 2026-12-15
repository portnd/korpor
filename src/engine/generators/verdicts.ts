import type { Verdict } from '../linear.ts';
import type { Rng } from '../rng.ts';

/** The four fixed options printed on condition questions. */
export const VERDICT_CHOICES = [
  'ข้อสรุปทั้งสองเป็นจริงตามเงื่อนไข',
  'ข้อสรุปทั้งสองเป็นเท็จตามเงื่อนไข',
  'ข้อสรุปทั้งสองไม่แน่ชัดว่าเป็นจริงหรือเป็นเท็จ',
  'ข้อสรุปทั้งสองมีผลไม่เหมือนกัน',
] as const;

export const VERDICT_TH: Record<Verdict, string> = { true: 'จริง', false: 'เท็จ', uncertain: 'ไม่แน่ชัด' };

export function verdictChoice(a: Verdict, b: Verdict): number {
  if (a !== b) return 3;
  return a === 'true' ? 0 : a === 'false' ? 1 : 2;
}

/** Picks the pair of verdicts to aim for. "Different" is the most common key in practice. */
export function targetVerdicts(rng: Rng): [Verdict, Verdict] {
  const kind = rng.pick(['true', 'false', 'uncertain', 'mixed', 'mixed'] as const);
  if (kind !== 'mixed') return [kind, kind];
  const [a, b] = rng.shuffle(['true', 'false', 'uncertain'] as const);
  return [a ?? 'true', b ?? 'false'];
}
