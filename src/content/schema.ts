import { z } from 'zod';
import { isSkillId, type SkillId } from '../engine/taxonomy.ts';

const text = (max: number) => z.string().trim().min(1).max(max);
const skill = z.custom<SkillId>((v) => typeof v === 'string' && isSkillId(v), 'unknown skill');
const level = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]);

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
  source: text(300).optional(),
  factIds: z.array(z.string()).optional(),
});
export const stimulusSchema = z.strictObject({ id: z.string().regex(/^[a-z0-9-]+$/), title: text(200), text: text(3000) });
export const bankFileSchema = z.strictObject({ stimuli: z.array(stimulusSchema).default([]), items: z.array(bankItemSchema) });
export type BankItem = z.infer<typeof bankItemSchema>;
export type BankFile = z.infer<typeof bankFileSchema>;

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
  })).min(2).max(8),
  example: z.strictObject({ question: text(900), steps: z.array(text(500)).min(1).max(7), answer: text(300) }),
  examTips: z.array(text(300)).min(2).max(6),
});
export type Lesson = z.infer<typeof lessonSchema>;
