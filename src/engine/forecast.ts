import { QUESTIONS, type Forecast, type TopicForecast } from './blueprint.ts';
import { betaBinomial, quantile } from './stats.ts';
import { ALL_SKILL_IDS, HIDDEN_SKILLS, SKILLS, SUBJECT_IDS, type SubjectId } from './taxonomy.ts';

/** One published claim about how many questions of a type appeared. Data only, no code per year. */
export interface Claim {
  year: number | null;
  subject: SubjectId;
  topic: string;
  countMin: number;
  countMax: number;
  /** Claims that repeat each other share a lineage and are counted once per year. */
  lineage: string;
  basis: 'recall' | 'reported' | 'sample' | 'template' | 'aggregate';
}

/** Trust per kind of claim: first-hand memory above a tutor's report, above a repeated template. */
const TRUST: Record<Claim['basis'], number> = { recall: 1, sample: 0.8, reported: 0.6, template: 0.35, aggregate: 0.2 };
const HALF_LIFE_YEARS = 2;
/** Chance that a stable paper, or the report of it, is one question off either way. */
const WOBBLE = 0.16;
const REDESIGN_SHIFT = 12;

/** Every topic, hidden ones too: a redesign shows in the topics that came and went. */
export const topicsOf = (subject: SubjectId): string[] => [
  ...new Set(ALL_SKILL_IDS.filter((s) => SKILLS[s].subject === subject).map((s) => SKILLS[s].topic)),
];

/** The forecast for the topics learners see. The few questions expected on hidden topics go to the others in proportion. */
export function withoutHidden(f: Forecast): Forecast {
  const shown = (topic: string): boolean => ALL_SKILL_IDS.some((s) => SKILLS[s].topic === topic && !HIDDEN_SKILLS.has(s));
  const keep = (subject: SubjectId): TopicForecast[] => {
    const kept = f[subject].filter((t) => shown(t.topic)), scale = QUESTIONS[subject] / kept.reduce((s, t) => s + t.mean, 0);
    return kept.map((t) => ({ ...t, mean: t.mean * scale }));
  };
  return { analytical: keep('analytical'), english: keep('english'), civics: keep('civics') };
}

interface Reading { year: number | null; subject: SubjectId; topic: string; count: number; trust: number }

/** Merges copies, and reads "0" for a topic that an otherwise complete breakdown leaves out. */
export function readings(claims: readonly Claim[]): Reading[] {
  const sets = new Map<string, Claim[]>();
  for (const c of claims) {
    const key = `${String(c.year)}|${c.lineage}|${c.subject}`;
    sets.set(key, [...(sets.get(key) ?? []), c]);
  }
  const out: Reading[] = [];
  for (const set of sets.values()) {
    const [first] = set;
    if (first === undefined) continue;
    const { subject, year } = first;
    const known = topicsOf(subject);
    const found = known.flatMap((topic): Reading[] => {
      const own = set.filter((c) => c.topic === topic);
      if (own.length === 0) return [];
      const trust = Math.max(...own.map((c) => TRUST[c.basis]));
      return [{ year, subject, topic, count: own.reduce((s, c) => s + (c.countMin + c.countMax) / 2, 0) / own.length, trust }];
    });
    out.push(...found);
    if (found.reduce((s, r) => s + r.count, 0) >= QUESTIONS[subject] * 0.88)
      for (const topic of known)
        if (!found.some((r) => r.topic === topic)) out.push({ year, subject, topic, count: 0, trust: Math.max(...found.map((r) => r.trust)) * 0.7 });
  }
  return out;
}

/** Trust-weighted count per topic for one year; only topics somebody reported. */
export function consensus(all: readonly Reading[], subject: SubjectId, year: number): Map<string, number> {
  const out = new Map<string, number>();
  for (const topic of topicsOf(subject)) {
    const own = all.filter((r) => r.subject === subject && r.year === year && r.topic === topic);
    const weight = own.reduce((s, r) => s + r.trust, 0);
    if (weight > 0) out.set(topic, own.reduce((s, r) => s + r.trust * r.count, 0) / weight);
  }
  return out;
}

const yearsOf = (all: readonly Reading[], subject: SubjectId): number[] =>
  [...new Set(all.flatMap((r) => (r.subject === subject && r.year !== null ? [r.year] : [])))]
    .filter((y) => consensus(all, subject, y).size >= topicsOf(subject).length * 0.5)
    .sort((a, b) => a - b);

/** Years in which the mix moved too far to be the same paper design. */
export function redesigns(all: readonly Reading[], subject: SubjectId): number[] {
  const years = yearsOf(all, subject);
  return years.slice(1).filter((y, i) => {
    const before = consensus(all, subject, years[i] ?? y), after = consensus(all, subject, y);
    let moved = 0;
    for (const [t, v] of after) if (before.has(t)) moved += Math.abs(v - (before.get(t) ?? 0));
    return moved >= REDESIGN_SHIFT;
  });
}

/** Yearly chance of a redesign, from how often one was seen, with a Jeffreys prior. */
export function redesignRisk(claims: readonly Claim[], target: number): number {
  const all = readings(claims).filter((r) => r.year === null || r.year < target);
  const dated = all.flatMap((r) => (r.year === null ? [] : [r.year]));
  if (dated.length === 0) return 0.5;
  const span = target - Math.min(...dated);
  const events = new Set(SUBJECT_IDS.flatMap((s) => redesigns(all, s))).size;
  return (events + 0.5) / (span + 1);
}

/**
 * Two stories are mixed. Either the paper keeps its design, so recent counts repeat give or take
 * one question; or OCSC redesigns it, and any topic in the syllabus could take a share. The second
 * story is what keeps the range honest when every report says the same thing.
 */
export function forecast(claims: readonly Claim[], target: number): Forecast {
  const all = readings(claims).filter((r) => r.year === null || r.year < target);
  const risk = redesignRisk(claims, target);
  const build = (subject: SubjectId): TopicForecast[] => {
    const n = QUESTIONS[subject], topics = topicsOf(subject);
    const since = Math.max(0, ...redesigns(all, subject));
    const raw = topics.map((topic) => {
      const own = all.filter((r) => r.subject === subject && r.topic === topic);
      const current = own.filter((r) => r.year !== null && r.year >= since);
      const weight = (r: Reading): number => r.trust * (r.year === null ? 0.3 : 0.5 ** ((target - r.year - 1) / HALF_LIFE_YEARS));
      const keep = Array.from({ length: n + 1 }, () => 0);
      let mass = 0;
      for (const r of current) {
        const w = weight(r), c = Math.round(r.count);
        mass += w;
        const step = (k: number, p: number): void => { keep[Math.max(0, Math.min(n, k))] = (keep[Math.max(0, Math.min(n, k))] ?? 0) + w * p; };
        // A type absent from every recent paper is less likely to wobble back in.
        const wobble = c === 0 ? WOBBLE / 3 : WOBBLE;
        step(c, 1 - 2 * wobble); step(c - 1, c === 0 ? 0 : wobble); step(c + 1, wobble); if (c === 0) step(0, wobble);
      }
      const everSeen = own.length === 0 ? 0 : own.reduce((s, r) => s + r.count, 0) / own.length;
      const share = Math.min(0.9, (0.5 * n) / topics.length / n + (0.5 * everSeen) / n);
      const changed = betaBinomial(n, share * 10, (1 - share) * 10);
      const stay = mass === 0 ? 0 : 1 - risk;
      return { topic, pmf: changed.map((p, k) => (1 - stay) * p + (stay === 0 ? 0 : (stay * (keep[k] ?? 0)) / mass)) };
    });
    const means = raw.map((r) => r.pmf.reduce((s, p, k) => s + p * k, 0));
    const scale = n / means.reduce((a, b) => a + b, 0);
    return raw.map((r, i) => {
      const m = means[i] ?? 0;
      return {
        topic: r.topic, mean: m * scale,
        variance: r.pmf.reduce((s, p, k) => s + p * (k - m) ** 2, 0),
        low: quantile(r.pmf, 0.1), high: quantile(r.pmf, 0.9),
      };
    });
  };
  return { analytical: build('analytical'), english: build('english'), civics: build('civics') };
}

export interface BacktestRow { year: number; topics: number; model: number; lastPaper: number; equal: number; covered: number }

/** Forecasts each past year from earlier years only. Errors are questions per topic, on average. */
export function backtest(claims: readonly Claim[]): BacktestRow[] {
  const all = readings(claims);
  const years = [...new Set(SUBJECT_IDS.flatMap((s) => yearsOf(all, s)))].sort((a, b) => a - b);
  return years.slice(1).map((year) => {
    const predicted = forecast(claims, year);
    const row = { year, topics: 0, model: 0, lastPaper: 0, equal: 0, covered: 0 };
    for (const s of SUBJECT_IDS) {
      const truth = consensus(all, s, year), before = yearsOf(all.filter((r) => r.year !== null && r.year < year), s).at(-1);
      if (truth.size < topicsOf(s).length * 0.5 || before === undefined) continue;
      const last = consensus(all, s, before), even = QUESTIONS[s] / topicsOf(s).length;
      for (const [topic, actual] of truth) {
        const f = predicted[s].find((t) => t.topic === topic);
        if (f === undefined) continue;
        row.topics++;
        row.model += Math.abs(f.mean - actual);
        row.lastPaper += Math.abs((last.get(topic) ?? even) - actual);
        row.equal += Math.abs(even - actual);
        if (actual >= f.low - 0.5 && actual <= f.high + 0.5) row.covered++;
      }
    }
    const n = Math.max(1, row.topics);
    return { ...row, model: row.model / n, lastPaper: row.lastPaper / n, equal: row.equal / n, covered: row.covered / n };
  }).filter((r) => r.topics > 0);
}
