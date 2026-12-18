import { z } from 'zod';
import { isSkillId, type SkillId } from '../engine/taxonomy.ts';
import { shapeSchema } from './shape.ts';

const text = (max: number) => z.string().trim().min(1).max(max);
const skill = z.custom<SkillId>((v) => typeof v === 'string' && isSkillId(v), 'unknown skill');
const level = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]);

/** How a question asks. A learner who meets one fact in many forms has to know it, not recognise it. */
export const FORMS = ['choose', 'not', 'statements', 'case', 'match', 'order', 'gap', 'error', 'reason', 'compare', 'count', 'reverse'] as const;

export const bankItemSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  skill, level,
  /** The single rule or method tested, for example `en-grammar.subject-verb`. */
  pattern: z.string().regex(/^[a-z0-9-]+\.[a-z0-9-]+$/),
  stimulusId: z.string().optional(),
  stem: text(900),
  choices: z.array(text(400)).length(4),
  answer: z.number().int().min(0).max(3),
  steps: z.array(text(600)).min(1).max(6),
  trap: text(400).optional(),
  /** Why each choice is right or wrong, in the order of `choices`. Required in unit pools. */
  why: z.array(text(300)).length(4).optional(),
  source: text(300).optional(),
  factIds: z.array(z.string()).optional(),
  /** The unit that teaches what this practice question asks, when its method alone does not say. */
  unit: z.string().regex(/^[a-z0-9-]+$/).optional(),
  form: z.enum(FORMS).optional(),
});
/** Numbers with their unit. A left-out cell is "?"; `sub` holds the places (from 0) of rows that are part of the main row above them, `total` the place of the row that adds up the main rows. */
const dataTable = z.strictObject({ caption: text(200), unit: z.string().max(60).optional(), head: z.array(text(60)).min(2).max(8), rows: z.array(z.array(text(60)).min(2).max(8)).min(1).max(12), sub: z.array(z.number().int()).min(1).optional(), total: z.number().int().min(0).optional() })
  .refine((t) => t.rows.every((r) => r.length === t.head.length), 'every row needs one cell per column')
  .refine((t) => (t.sub ?? []).every((n) => n > 0 && n < t.rows.length && n !== t.total), 'a row inside another row comes after its main row and is not the total')
  .refine((t) => t.total === undefined || t.total < t.rows.length, 'the total must be one of the rows')
  .refine((t) => t.total === undefined || !(t.sub ?? []).includes(t.total + 1), 'nothing is inside the total');
const figure = z.strictObject({ shape: z.enum(['triangle', 'square', 'pentagon', 'circle', 'arrow', 'ell']), count: z.number().int().min(1).max(6), fill: z.enum(['empty', 'half', 'solid']), turn: z.number() });
/** How a row of figures is drawn: `pair` as "first becomes second, third becomes ?", `whole` without the "?" box, `numbered` with each place under its box. */
const rowLook = { pair: z.boolean().optional(), whole: z.boolean().optional(), numbered: z.boolean().optional() };
const evenPairs = (s: { figures?: unknown[] | undefined; pair?: boolean | undefined; whole?: boolean | undefined }): boolean => s.pair !== true || (s.figures?.length ?? 0) % 2 === (s.whole === true ? 0 : 1);
export const stimulusSchema = z.strictObject({ id: z.string().regex(/^[a-z0-9-]+$/), title: text(200), text: text(3000).optional(), table: dataTable.optional(), figures: z.array(figure).min(2).max(8).optional(), ...rowLook })
  .refine(evenPairs, 'a pair shows three figures, or with `whole` both halves of each change')
  .refine((s) => s.text !== undefined || s.table !== undefined || s.figures !== undefined, 'a stimulus shows a text, a table or figures');
/** One source of generated questions: a template, the levels it runs on, and the methods wanted when it makes several. */
const drawSchema = z.strictObject({ template: z.string(), levels: z.array(level).min(1), patterns: z.array(z.string().regex(/^[a-z0-9-]+\.[a-z0-9-]+$/)).min(1).optional() });
export const bankFileSchema = z.strictObject({ stimuli: z.array(stimulusSchema).default([]), items: z.array(bankItemSchema) });
export type BankItem = z.infer<typeof bankItemSchema>;
export type BankFile = z.infer<typeof bankFileSchema>;

/** A rule at work on something concrete: what the learner sees, how to think about it, what it comes to. */
const shownExample = z.strictObject({ show: text(500).optional(), shape: shapeSchema.optional(), figures: z.array(figure).min(1).max(8).optional(), pair: z.boolean().optional(), whole: z.boolean().optional(), notes: z.array(text(250)).min(1).max(5), answer: text(200), /** The picture the answer names. */ answerFigure: figure.optional() })
  .refine((x) => x.show !== undefined || x.figures !== undefined, 'an example shows a text or figures')
  .refine(evenPairs, 'a pair shows three figures, or with `whole` both halves of each change');
/** One line of a worked solution, with the pictures or the drawing it speaks of where words are not enough. */
const workedStep = z.union([text(500), z.strictObject({ text: text(500), figures: z.array(figure).min(1).max(8) }), z.strictObject({ text: text(500), shape: shapeSchema })]);
export type WorkedStep = z.infer<typeof workedStep>;
export type ShownExample = z.infer<typeof shownExample>;

export const lessonSchema = z.strictObject({
  skill,
  title: text(120),
  minutes: z.number().int().min(2).max(20),
  /** What the learner can do afterwards, in one sentence. */
  goal: text(250),
  sections: z.array(z.strictObject({
    heading: text(120),
    paragraphs: z.array(text(900)).optional(),
    list: z.array(text(500)).optional(),
    table: z.strictObject({ head: z.array(z.string()), rows: z.array(z.array(z.string())) }).optional(),
    examples: z.array(shownExample).min(2).max(4),
  })).min(2).max(8),
  example: z.strictObject({ question: text(900), steps: z.array(text(500)).min(1).max(7), answer: text(300) }),
  examTips: z.array(text(300)).min(2).max(6),
});
export type Lesson = z.infer<typeof lessonSchema>;

const table = z.strictObject({ head: z.array(text(60)).min(2).max(4), rows: z.array(z.array(text(250))).min(1).max(12) });
/** The figure a question, a rule or a task is about, made from its lengths alone. Rules in docs/CONTENT_SPEC.md. */
const drawn = { shape: shapeSchema.optional() };
/** Something to do inside a unit. Keys travel with the page: these teach and are never counted as evidence. */
export const taskSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('choose'), prompt: text(900), ...drawn, options: z.array(z.strictObject({ text: text(300).optional(), /** Drawn as the choice itself; its description is spoken. */ figure: figure.optional(), why: text(400) })).min(2).max(4), answer: z.number().int().min(0).max(3) })
    .refine((t) => t.options.every((o) => o.text !== undefined && o.figure === undefined) || t.options.every((o) => o.figure !== undefined && o.text === undefined), 'the choices are all texts or all pictures'),
  z.strictObject({ type: z.literal('number'), prompt: text(600), ...drawn, unit: text(30), answer: z.number(), why: text(400), mistakes: z.array(z.strictObject({ value: z.number(), why: text(400) })).max(4) }),
  z.strictObject({ type: z.literal('sort'), prompt: text(600), ...drawn, groups: z.array(text(60)).min(2).max(4), items: z.array(z.strictObject({ text: text(200).optional(), figures: z.array(figure).min(1).max(8).optional(), pair: z.boolean().optional(), whole: z.boolean().optional(), group: z.number().int().min(0).max(3), why: text(300) }).refine((i) => i.text !== undefined || i.figures !== undefined, 'an item shows a text or figures').refine(evenPairs, 'a pair shows three figures, or with `whole` both halves of each change')).min(3).max(8) }),
  /** Items are written in the right order and shown shuffled. */
  z.strictObject({ type: z.literal('order'), prompt: text(600), ...drawn, items: z.array(text(200)).min(3).max(7), why: text(500) }),
]);
export type Task = z.infer<typeof taskSchema>;

const stepSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('try'), passage: z.string().optional(), task: taskSchema }),
  z.strictObject({ kind: z.literal('rule'), heading: text(120), passage: z.string().optional(), paragraphs: z.array(text(600)).max(3).optional(), ...drawn,
    /** The row a table is worked from, shown above it, so the table never points at numbers the learner cannot see. */
    row: z.array(text(20)).min(3).max(12).optional(),
    table: table.optional(),
    /** What the table shows, said under it. */
    after: text(600).optional(),
    examples: z.array(shownExample).min(2).max(4), list: z.array(text(300)).max(6).optional() }),
  z.strictObject({ kind: z.literal('example'), heading: text(120), passage: z.string().optional(), question: text(900), ...drawn, steps: z.array(workedStep).min(2).max(6), answer: text(300) }),
  z.strictObject({ kind: z.literal('finish'), heading: text(120), passage: z.string().optional(), question: text(900), ...drawn, given: z.array(workedStep).min(1).max(5), task: taskSchema }),
  z.strictObject({ kind: z.literal('do'), passage: z.string().optional(), task: taskSchema }),
]);
export type UnitStep = z.infer<typeof stepSchema>;

/** One exam method, taught until the learner can do it alone. Rules in docs/CONTENT_SPEC.md. */
export const unitSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  skill,
  order: z.number().int().min(1),
  title: text(80),
  minutes: z.number().int().min(4).max(15),
  goal: text(200),
  /** Question patterns this unit teaches: a wrong answer on one of them points here. */
  patterns: z.array(z.string()).min(1),
  stimuli: z.array(stimulusSchema).default([]),
  steps: z.array(stepSchema).min(6).max(16),
  /** A different worked example, shown after a failed gate instead of the same page again. */
  again: z.strictObject({ heading: text(120), passage: z.string().optional(), question: text(900), ...drawn, steps: z.array(workedStep).min(2).max(6), answer: text(300) }),
  /** Law units name their sections, and every claim rests on facts in docs/research/law-facts.json. */
  source: text(300).optional(),
  factIds: z.array(z.string().regex(/^[a-z0-9-]+$/)).optional(),
  /** Where gate questions come from: a pool no mock or practice ever shows, or a generator with a solver. */
  gate: z.union([z.strictObject({ levels: z.array(level).min(1), /** One generator that always tests what the level adds. */ template: z.string().optional() }), /** Several methods or generators, asked in turn. */ z.strictObject({ draws: z.array(drawSchema).min(1) }), z.strictObject({ stimuli: z.array(stimulusSchema).default([]), items: z.array(bankItemSchema).min(15) })]),
});
export type Unit = z.infer<typeof unitSchema>;
