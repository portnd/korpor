import type { Unit, UnitStep } from './schema.ts';

/** Shown examples kept on a rule page. Two show the rule; more only crowd it (founder's rule, 19 December 2026). */
export const RULE_EXAMPLES = 2;
/** Worked questions kept after the last rule page, the hardest last. */
export const LAST_WORKED = 1;

const COUNT: Record<string, number> = { สาม: 3, สี่: 4, '3': 3, '4': 4 };
/** Two examples, or as many as the page's own words point at: "ตัวอย่างที่ 3", "ตัวอย่างทั้งสาม". */
export function examplesNamed(rule: Extract<UnitStep, { kind: 'rule' }>): number {
  const words = [...(rule.paragraphs ?? []), ...(rule.list ?? [])].join('\n');
  const named = [...words.matchAll(/ตัวอย่างที่ ([1-4])|ตัวอย่างทั้ง ?(สาม|สี่|3|4)|(สาม|สี่|3|4) ตัวอย่าง/g)].map((m) => Number(m[1] ?? COUNT[m[2] ?? m[3] ?? ''] ?? 0));
  return Math.min(rule.examples.length, Math.max(RULE_EXAMPLES, ...named));
}

/**
 * A unit as learners read it, short and uncluttered (founder's rule, 19 December 2026): the exam question that
 * opens it, every rule page with two examples, one question solved step by step, and one more at the end.
 * Pages that finished a half-solved question, and the extra questions between rules, are left out. Every rule
 * stays, so the unit still teaches all it did. The authored file keeps everything; only what is shown is cut.
 */
export function concise(unit: Unit): Unit {
  const lastRule = unit.steps.findLastIndex((s) => s.kind === 'rule');
  const firstExample = unit.steps.findIndex((s) => s.kind === 'example');
  const trailing = unit.steps.flatMap((s, i) => (s.kind === 'do' && i > lastRule ? [i] : [])).slice(-LAST_WORKED);
  const kept = unit.steps.filter((s, i): boolean => {
    if (s.kind === 'finish') return false;
    if (s.kind === 'example') return i === firstExample;
    if (s.kind === 'do') return trailing.includes(i);
    return true;
  }).map((s): UnitStep => (s.kind === 'rule' ? { ...s, examples: s.examples.slice(0, examplesNamed(s)) } : s));
  // Reading time falls with the pages, never below five minutes.
  const minutes = Math.max(5, Math.round((unit.minutes * kept.length) / unit.steps.length));
  return { ...unit, steps: kept, minutes };
}
