import { createRng, hashSeed } from './rng.ts';
import type { Draft, Figure, Item, Level, Template } from './item.ts';
import type { SkillId } from './taxonomy.ts';
import { seriesTemplates } from './generators/series.ts';
import { mathTemplates } from './generators/math.ts';
import { operatorTemplates } from './generators/operator.ts';
import { symbolicTemplates } from './generators/symbolic.ts';
import { puzzleTemplates } from './generators/puzzle.ts';
import { logicTemplates } from './generators/logic.ts';
import { tableTemplates } from './generators/table.ts';
import { quantityTemplates } from './generators/quantity.ts';
import { figureTemplates } from './generators/figure.ts';

export const TEMPLATES: readonly Template[] = [
  ...seriesTemplates, ...mathTemplates, ...operatorTemplates, ...symbolicTemplates,
  ...puzzleTemplates, ...logicTemplates, ...tableTemplates, ...quantityTemplates, ...figureTemplates,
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
      const choices = template.fixedOrder === undefined ? rng.shuffle(options) : [...template.fixedOrder];
      return {
        ref: Array.isArray(drawn) ? `${base}:${String(n)}` : base,
        skill: template.skill, pattern: d.pattern, level,
        stimulus: d.stimulus && { ...d.stimulus, id: base },
        stem: d.stem, choices,
        choiceFigures: d.figures && choices.map((c) => d.figures?.[c] as Figure), answer: choices.indexOf(d.correct), steps: d.steps, trap: d.trap,
      };
    });
  }
  throw new Error(`Template ${templateId} level ${String(level)} found no valid question for seed ${String(seed)}`);
}

export const templatesFor = (skill: SkillId): Template[] => TEMPLATES.filter((t) => t.skill === skill);

export function rebuild(ref: string): Item | null {
  const [kind, id, level, seed, n] = ref.split(':');
  if (kind !== 'gen' || id === undefined || !BY_ID.has(id)) return null;
  const set = generateSet(id, Number(level) as Level, Number(seed));
  return set[Number(n ?? 0)] ?? null;
}
