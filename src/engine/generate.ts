import { createRng, hashSeed } from './rng.ts';
import { isServed, type Draft, type Figure, type Item, type Level, type Template } from './item.ts';
import type { SkillId } from './taxonomy.ts';
import { seriesTemplates } from './generators/series.ts';
import { seriesMoreTemplates } from './generators/series-more.ts';
import { seriesNextTemplates } from './generators/series-next.ts';
import { operatorMoreTemplates } from './generators/operator-more.ts';
import { mathTemplates } from './generators/math.ts';
import { mathClassicTemplates } from './generators/math-classic.ts';
import { mathEquationMoreTemplates } from './generators/math-equation-more.ts';
import { mathNumberMoreTemplates } from './generators/math-number-more.ts';
import { mathPercentMoreTemplates } from './generators/math-percent-more.ts';
import { mathRateMoreTemplates } from './generators/math-rate-more.ts';
import { mathRatioMoreTemplates } from './generators/math-ratio-more.ts';
import { operatorTemplates } from './generators/operator.ts';
import { operatorFindTemplates } from './generators/operator-find.ts';
import { symbolicTemplates } from './generators/symbolic.ts';
import { puzzleTemplates } from './generators/puzzle.ts';
import { puzzleOrderTemplates } from './generators/puzzle-order.ts';
import { puzzlePickTemplates } from './generators/puzzle-pick.ts';
import { puzzleGridTemplates, puzzlePairTemplates } from './generators/puzzle-table.ts';
import { logicTemplates } from './generators/logic.ts';
import { logicMoreTemplates, logicNextTemplates } from './generators/logic-next.ts';
import { tableTemplates } from './generators/table.ts';
import { tableMissingTemplates } from './generators/table-missing.ts';
import { tableMoreTemplates } from './generators/table-more.ts';
import { tableNextTemplates } from './generators/table-next.ts';
import { tableStatementTemplates } from './generators/table-statement.ts';
import { quantityTemplates } from './generators/quantity.ts';
import { figureTemplates } from './generators/figure.ts';
import { quantityNextTemplates } from './generators/quantity-next.ts';
import { sufficiencyNextTemplates } from './generators/sufficiency-next.ts';
import { figureNextTemplates } from './generators/figure-next.ts';

export const TEMPLATES: readonly Template[] = [
  ...seriesTemplates, ...seriesNextTemplates, ...mathTemplates, ...operatorTemplates, ...symbolicTemplates,
  ...puzzleTemplates, ...puzzlePairTemplates, ...logicTemplates, ...logicNextTemplates, ...tableTemplates, ...quantityTemplates, ...figureTemplates, ...mathClassicTemplates, ...operatorFindTemplates, ...tableNextTemplates, ...mathPercentMoreTemplates, ...operatorMoreTemplates, ...tableMoreTemplates, ...tableMissingTemplates, ...tableStatementTemplates,
  ...quantityNextTemplates, ...sufficiencyNextTemplates, ...figureNextTemplates,
  ...seriesMoreTemplates,
  ...mathRatioMoreTemplates, ...mathRateMoreTemplates, ...mathEquationMoreTemplates,
  ...mathNumberMoreTemplates, ...logicMoreTemplates, ...puzzleGridTemplates, ...puzzlePickTemplates, ...puzzleOrderTemplates,
];
const BY_ID = new Map(TEMPLATES.map((t) => [t.id, t]));
const MAX_DRAWS = 4000;

function valid(d: Draft): boolean {
  const options = [d.correct, ...d.wrong];
  return d.wrong.length === 3 && new Set(options).size === 4 && options.every((o) => o.trim() !== '');
}

/** Rebuilds the question set of one template, level and seed. Same input, same output. */
export function generateSet(templateId: string, level: Level, seed: number): Item[] {
  const template = BY_ID.get(templateId);
  if (template === undefined) throw new Error(`Unknown template ${templateId}`);
  const rng = createRng(hashSeed(`${templateId}:${String(level)}:${String(seed)}`));
  for (let i = 0; i < MAX_DRAWS; i++) {
    const drawn = template.draw(rng, level);
    if (drawn === null) continue;
    const drafts = Array.isArray(drawn) ? drawn : [drawn];
    if (drafts.length === 0 || !drafts.every(valid)) continue;
    const base = `gen:${templateId}:${String(level)}:${String(seed)}`;
    return drafts.map((d, n) => {
      const options = [d.correct, ...d.wrong];
      const choices = template.fixedOrder === undefined ? rng.shuffle(options) : template.fixedOrder.filter((c) => options.includes(c));
      return {
        ref: Array.isArray(drawn) ? `${base}:${String(n)}` : base,
        skill: template.skill, pattern: d.pattern, level,
        stimulus: d.stimulus && { ...d.stimulus, id: base },
        stem: d.stem, choices,
        choiceFigures: d.figures && choices.map((c) => d.figures?.[c] as Figure), answer: choices.indexOf(d.correct), steps: d.steps, trap: d.trap,
        ...(d.why === undefined ? {} : { why: choices.map((c) => (c === d.correct ? d.steps.at(-1) ?? '' : d.why?.[d.wrong.indexOf(c)] ?? '')) }),
      };
    });
  }
  throw new Error(`Template ${templateId} level ${String(level)} found no valid question for seed ${String(seed)}`);
}

/** Every live template of a topic with all its levels, for checks of the content files. */
export const allTemplatesFor = (skill: SkillId): Template[] => TEMPLATES.filter((t) => t.skill === skill && t.retired !== true);
/** What may be asked on a topic: live templates, on the levels learners are given only. */
export const templatesFor = (skill: SkillId): Template[] => allTemplatesFor(skill).flatMap((t) => {
  const levels = t.levels.filter(isServed);
  return levels.length === 0 ? [] : [levels.length === t.levels.length ? t : { ...t, levels }];
});

/** The numbers of a text in reading order, so that "8 14 40" and "8, 14, 40" compare equal. */
const NUMBER = /\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g, RAISED = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/** A raised number counts as a number of its own: 2³ is "2 3", so 2³ × 2⁴ and 2⁵ × 2⁶ are two questions. */
export const numbersIn = (text: string): string => ` ${(text.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => ` ${Array.from(m, (c) => RAISED.indexOf(c)).join('')} `).match(NUMBER) ?? []).join(' ').replaceAll(',', '')} `;
/** What makes a question new to a learner: another name or another order of choices does not. */
export function questionKey(i: Item): string {
  const numbers = numbersIn(i.stem);
  if (i.stimulus === undefined && i.choiceFigures == null && numbers.trim().includes(' ')) return `${i.pattern}${numbers}`;
  // The same row of pictures is the same question, whatever the wrong choices are.
  if (i.stimulus?.figures !== undefined) return JSON.stringify([i.pattern, i.stimulus.figures]);
  return JSON.stringify([i.pattern, i.stem, i.stimulus && { ...i.stimulus, id: '' }, i.choiceFigures?.map((f) => JSON.stringify(f)).sort()]);
}
/** Conditions, people and figures vary so widely here that a repeat is next to impossible, while rebuilding is slow. */
const VAST: ReadonlySet<SkillId> = new Set<SkillId>(['symbolic', 'puzzle']);
const REMEMBERED = 300;
/** Keys of the generated questions of a topic this learner met lately. */
export function metQuestions(skill: SkillId, seen: Iterable<string>): Set<string> {
  const out = new Set<string>();
  if (VAST.has(skill)) return out;
  for (const ref of seen) {
    if (out.size >= REMEMBERED) break;
    if (ref.startsWith('gen:') && BY_ID.get(ref.split(':')[1] ?? '')?.skill !== skill) continue;
    const item = ref.startsWith('gen:') ? rebuild(ref) : null;
    if (item !== null) out.add(questionKey(item));
  }
  return out;
}

const RECENT = new Map<string, Item[]>(), KEPT = 400;
/** The question a reference stands for. A page asks for the same few again and again, and some puzzles take long to make, so the latest sets are kept. */
export function rebuild(ref: string): Item | null {
  const [kind, id, level, seed, n] = ref.split(':');
  if (kind !== 'gen' || id === undefined || !BY_ID.has(id)) return null;
  const name = `${id}:${String(level)}:${String(seed)}`, set = RECENT.get(name) ?? generateSet(id, Number(level) as Level, Number(seed));
  RECENT.delete(name); RECENT.set(name, set);
  if (RECENT.size > KEPT) RECENT.delete(RECENT.keys().next().value ?? '');
  return set[Number(n ?? 0)] ?? null;
}
