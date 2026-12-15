import { SKILL_IDS, SKILLS, SUBJECT_IDS, type SkillId, type SubjectId } from './taxonomy.ts';
import type { Rng } from './rng.ts';

export type EducationLevel = 'below-bachelor' | 'bachelor' | 'master';

/** Pass marks in the signed OCSC announcements for B.E. 2570 (docs/research/01). */
export const PASS_SHARE: Record<EducationLevel, Record<SubjectId, number>> = {
  'below-bachelor': { analytical: 0.6, english: 0.5, civics: 0.6 },
  bachelor: { analytical: 0.6, english: 0.5, civics: 0.6 },
  master: { analytical: 0.65, english: 0.5, civics: 0.6 },
};
/** 100 questions as 50/25/25 is widely reported but not stated in the announcements. */
export const QUESTIONS: Record<SubjectId, number> = { analytical: 50, english: 25, civics: 25 };
export const EXAM_MINUTES = 180;
export const questionsNeeded = (level: EducationLevel, subject: SubjectId): number =>
  Math.ceil(PASS_SHARE[level][subject] * QUESTIONS[subject] - 1e-9);

/** Forecast of one topic: expected number of questions and how far it may swing. */
export interface TopicForecast { topic: string; mean: number; variance: number; low: number; high: number }
export type Forecast = Record<SubjectId, TopicForecast[]>;

export interface Blueprint {
  subjects: Record<SubjectId, { total: number; need: number; skills: { skill: SkillId; mean: number; variance: number }[] }>;
}

export function toBlueprint(forecast: Forecast, level: EducationLevel): Blueprint {
  const subjects = Object.fromEntries(SUBJECT_IDS.map((subject) => {
    const skills = forecast[subject].flatMap((t) => {
      const members = SKILL_IDS.filter((s) => SKILLS[s].topic === t.topic);
      return members.map((skill) => ({ skill, mean: t.mean / members.length, variance: t.variance / members.length }));
    });
    return [subject, { total: QUESTIONS[subject], need: questionsNeeded(level, subject), skills }];
  })) as Blueprint['subjects'];
  return { subjects };
}

/** Draws whole question counts for one mock paper, so papers vary the way real ones do. */
export function drawCounts(forecast: TopicForecast[], total: number, rng: Rng): Map<string, number> {
  const counts = new Map(forecast.map((t) => [t.topic, 0]));
  const gaussian = (): number => Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());
  const raw = forecast.map((t) => ({ t, v: Math.min(t.high, Math.max(t.low, t.mean + gaussian() * Math.sqrt(t.variance))) }));
  const scale = total / raw.reduce((s, r) => s + r.v, 0);
  const scaled = raw.map((r) => ({ topic: r.t.topic, v: r.v * scale }));
  for (const s of scaled) counts.set(s.topic, Math.floor(s.v));
  let left = total - [...counts.values()].reduce((a, b) => a + b, 0);
  for (const s of [...scaled].sort((a, b) => (b.v % 1) - (a.v % 1))) {
    if (left <= 0) break;
    counts.set(s.topic, (counts.get(s.topic) ?? 0) + 1);
    left--;
  }
  return counts;
}
