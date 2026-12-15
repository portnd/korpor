import { z } from 'zod';
import type { Claim } from '../engine/forecast.ts';
import raw from '../../docs/research/past-topic-counts.json' with { type: 'json' };

const rowSchema = z.object({
  year: z.number().int().nullable(),
  subject: z.enum(['analytical', 'english', 'civics']),
  topic: z.string(),
  countMin: z.number().min(0),
  countMax: z.number().min(0),
  sourceUrl: z.string(),
  note: z.string(),
});
const basisSchema = z.enum(['recall', 'reported', 'sample', 'template', 'aggregate']);
const RENAMED: Record<string, string> = { 'quantity-comparison': 'quantity' };

const rows = z.array(rowSchema).parse(raw);

/** Every usable past report. New evidence is added to the JSON file; no code changes. */
export const CLAIMS: Claim[] = rows.filter((r) => !r.topic.startsWith('section-total')).map((r) => {
  const tags = /\[lineage:([^\]]+)\]\s*\[basis:([^\]]+)\]/.exec(r.note);
  return {
    year: r.year, subject: r.subject, topic: RENAMED[r.topic] ?? r.topic, countMin: r.countMin, countMax: r.countMax,
    lineage: tags?.[1] ?? r.sourceUrl, basis: basisSchema.parse(tags?.[2]),
  };
});
export const CLAIM_SOURCES = [...new Set(rows.map((r) => r.sourceUrl))];
export const CLAIM_ROWS = rows.length;
