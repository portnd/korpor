import { describe, expect, it } from 'vitest';
import { Rating } from 'ts-fsrs';
import { CLAIMS } from '../src/content/claims.ts';
import { drawCounts, QUESTIONS, questionsNeeded, toBlueprint, type Blueprint, type EducationLevel } from '../src/engine/blueprint.ts';
import { mockDue, planDay, planMore, type PlanInput } from '../src/engine/daily.ts';
import { scoreExam, type AnsweredQuestion } from '../src/engine/exam.ts';
import { backtest, forecast, readings, redesignRisk, redesigns, topicsOf, withoutHidden, type Claim } from '../src/engine/forecast.ts';
import { abilityOf, chanceCorrect, CHANCE, difficultyFor, masteryOf, newSubjectState, observe, type SubjectState } from '../src/engine/learner.ts';
import { gradeAnswer, schedule } from '../src/engine/memory.ts';
import { focusSkills, rankSkills } from '../src/engine/planner.ts';
import { readiness, type LearnerState } from '../src/engine/readiness.ts';
import { createRng, type Rng } from '../src/engine/rng.ts';
import { buildMock, buildPractice, DIAGNOSTIC_TOTAL, hasContent, interleave, nearestLevel, nextDiagnostic, pickItems } from '../src/engine/select.ts';
import { LEVELS, MIN_LEVEL } from '../src/engine/item.ts';
import { betaBinomial, normalCdf, quantile, sigmoid } from '../src/engine/stats.ts';
import { ALL_SKILL_IDS, HIDDEN_SKILLS, SKILL_IDS, SKILLS, skillsOf, SUBJECT_IDS, type SkillId } from '../src/engine/taxonomy.ts';
import { fakeCatalog, newLearner } from './helpers.ts';

const FORECAST = withoutHidden(forecast(CLAIMS, 2570));
const BLUEPRINT = toBlueprint(FORECAST, 'bachelor');
const gaussian = (rng: Rng): number => Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());
const answerAs = (theta: number, b: number, rng: Rng): 'correct' | 'wrong' => (rng.next() < CHANCE + (1 - CHANCE) * sigmoid(theta - b) ? 'correct' : 'wrong');

describe('stats', () => {
  it('matches known normal and beta-binomial values', () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 6);
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 4);
    expect(normalCdf(-1.96)).toBeCloseTo(0.025, 4);
    const uniform = betaBinomial(10, 1, 1);
    for (const p of uniform) expect(p).toBeCloseTo(1 / 11, 8);
    expect(quantile(uniform, 0.5)).toBe(5);
    expect(quantile([0.1, 0.1], 0.9)).toBe(1);
  });
});

describe('ability', () => {
  it('finds the true level of a simulated learner', () => {
    for (const truth of [-1.5, 0, 1.5]) {
      let miss = 0;
      for (let seed = 1; seed <= 30; seed++) {
        const rng = createRng(seed);
        let s = newSubjectState('english');
        for (let i = 0; i < 200; i++) { const b = difficultyFor(abilityOf(s, 'en-grammar')); s = observe(s, 'en-grammar', b, answerAs(truth, b, rng)); }
        miss += Math.abs(abilityOf(s, 'en-grammar').mean - truth) / 30;
        expect(abilityOf(s, 'en-grammar').variance).toBeLessThan(abilityOf(newSubjectState('english'), 'en-grammar').variance / 3);
      }
      expect(miss).toBeLessThan(0.45);
    }
  });
  it('lets one skill inform its neighbours, more weakly than itself', () => {
    let s = newSubjectState('analytical');
    for (let i = 0; i < 10; i++) s = observe(s, 'math-ratio', 0, 'correct');
    const own = abilityOf(s, 'math-ratio').mean, near = abilityOf(s, 'series').mean;
    expect(near).toBeGreaterThan(0.2);
    expect(own).toBeGreaterThan(near);
  });
  it('does not credit a flagged guess', () => {
    const s = newSubjectState('civics');
    expect(abilityOf(observe(s, 'tort', 0, 'guess'), 'tort').mean).toBeLessThan(abilityOf(s, 'tort').mean);
    expect(abilityOf(observe(s, 'tort', 0, 'correct'), 'tort').mean).toBeGreaterThan(abilityOf(s, 'tort').mean);
  });
  it('keeps covariance symmetric and positive', () => {
    const rng = createRng(5);
    let s = newSubjectState('analytical');
    for (let i = 0; i < 300; i++) s = observe(s, rng.pick(s.skills), rng.next() * 4 - 2, rng.pick(['correct', 'wrong', 'guess'] as const));
    s.cov.forEach((r, i) => { expect(r[i]).toBeGreaterThan(0); r.forEach((c, j) => { expect(c).toBeCloseTo(s.cov[j]?.[i] ?? NaN, 9); }); });
    for (const k of s.skills) expect(abilityOf(s, k).variance).toBeGreaterThan(0);
  });
  it('aims questions at the wanted success rate', () => {
    const a = { mean: 0.7, variance: 0.01 };
    expect(chanceCorrect(a, difficultyFor(a, 0.78))).toBeCloseTo(0.78, 2);
  });
  it('needs enough evidence before calling a skill strong', () => {
    let s = newSubjectState('civics');
    expect(masteryOf(s, 'tort').label).toBe('new');
    for (let i = 0; i < 5; i++) s = observe(s, 'tort', 1, 'correct');
    expect(masteryOf(s, 'tort').label).not.toBe('strong');
    for (let i = 0; i < 25; i++) s = observe(s, 'tort', 1, 'correct');
    expect(masteryOf(s, 'tort').label).toBe('strong');
  });
  it('rejects a skill from another subject', () => {
    expect(() => observe(newSubjectState('civics'), 'series', 0, 'correct')).toThrow();
    expect(() => abilityOf(newSubjectState('civics'), 'series')).toThrow();
  });
});

const trained = (theta: Partial<Record<SkillId, number>>, base: number, rng: Rng, n = 12): LearnerState => {
  const l = newLearner();
  for (const s of SUBJECT_IDS) for (const k of skillsOf(s)) for (let i = 0; i < n; i++) l[s] = observe(l[s], k, 0, answerAs(theta[k] ?? base, 0, rng));
  return l;
};

/** Plays whole exams with abilities drawn from the model's own belief. */
function simulatePass(l: LearnerState, b: Blueprint, rng: Rng, runs: number): number {
  const draw = (s: SubjectState): number[] => {
    const n = s.mean.length, L = s.cov.map((r) => r.map(() => 0));
    for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
      let v = s.cov[i]?.[j] ?? 0;
      for (let k = 0; k < j; k++) v -= (L[i]?.[k] ?? 0) * (L[j]?.[k] ?? 0);
      (L[i] as number[])[j] = i === j ? Math.sqrt(Math.max(v, 1e-12)) : v / (L[j]?.[j] ?? 1);
    }
    const z = s.mean.map(() => gaussian(rng));
    return s.mean.map((m, i) => m + (L[i] ?? []).reduce((a, c, j) => a + c * (z[j] ?? 0), 0));
  };
  let passes = 0;
  for (let r = 0; r < runs; r++) {
    let ok = true;
    for (const s of SUBJECT_IDS) {
      const theta = draw(l[s]), counts = drawCounts(FORECAST[s], QUESTIONS[s], rng);
      let score = 0;
      for (const [topic, n] of counts) {
        const members = SKILL_IDS.filter((k) => SKILLS[k].topic === topic);
        for (let i = 0; i < n; i++) {
          const k = members[i % members.length] as SkillId;
          if (answerAs((theta[0] ?? 0) + (theta[l[s].skills.indexOf(k) + 1] ?? 0), gaussian(rng) * 0.8, rng) === 'correct') score++;
        }
      }
      if (score < b.subjects[s].need) ok = false;
    }
    if (ok) passes++;
  }
  return passes / runs;
}

describe('readiness', () => {
  it('uses the official pass marks per level', () => {
    const need = (l: EducationLevel): number[] => SUBJECT_IDS.map((s) => questionsNeeded(l, s));
    expect(need('bachelor')).toEqual([30, 13, 15]);
    expect(need('below-bachelor')).toEqual([30, 13, 15]);
    expect(need('master')).toEqual([33, 13, 15]);
  });
  it('agrees with full simulation within 3 points', () => {
    const rng = createRng(11);
    for (const base of [0, 0.6, 1.1, 1.8]) {
      const l = trained({ symbolic: base - 0.8, 'en-reading': base - 0.5 }, base, rng);
      expect(Math.abs(readiness(l, BLUEPRINT).pass - simulatePass(l, BLUEPRINT, rng, 6000))).toBeLessThan(0.03);
    }
  });
  it('does not let strong subjects hide a weak one', () => {
    const rng = createRng(3);
    const weakEnglish = Object.fromEntries(skillsOf('english').map((k) => [k, -2]));
    const r = readiness(trained(weakEnglish, 2.5, rng, 30), BLUEPRINT);
    expect(r.subjects.analytical.pass).toBeGreaterThan(0.95);
    expect(r.pass).toBeLessThan(0.3);
  });
});

describe('planner', () => {
  it('puts the failing subject first', () => {
    const rng = createRng(4);
    const weak = Object.fromEntries(skillsOf('civics').map((k) => [k, -1.5]));
    const ranked = rankSkills(trained(weak, 1.8, rng, 20), BLUEPRINT);
    expect(SKILLS[ranked[0]?.skill ?? 'series'].subject).toBe('civics');
    const focus = focusSkills(ranked, 2);
    expect(new Set(focus.map((f) => SKILLS[f.skill].subject)).size).toBe(2);
  });
  it('still ranks when passing is nearly impossible', () => {
    const ranked = rankSkills(trained({}, -4, createRng(5), 40), BLUEPRINT);
    expect(ranked.every((r) => Number.isFinite(r.score))).toBe(true);
    expect(ranked[0]?.score).toBeGreaterThan(0);
  });
  it('gets simulated learners ready faster than even study', () => {
    const study = (adaptive: boolean, seed: number): number => {
      const rng = createRng(seed), truth = Object.fromEntries(ALL_SKILL_IDS.map((k) => [k, gaussian(rng) * 0.9 - 0.2])) as Record<SkillId, number>;
      const l = newLearner();
      const practise = (k: SkillId): void => {
        const s = SKILLS[k].subject, b = difficultyFor(abilityOf(l[s], k));
        l[s] = observe(l[s], k, b, answerAs(truth[k], b, rng));
        truth[k] += 0.05 / (1 + Math.exp(truth[k] - 1.5));
      };
      const even = rng.shuffle(BLUEPRINT.subjects.analytical.skills.concat(BLUEPRINT.subjects.english.skills, BLUEPRINT.subjects.civics.skills));
      // Equal time, not equal questions: 20 sessions of 30 minutes. With more, both reach the ceiling and the test says nothing.
      for (let day = 0; day < 20; day++) {
        const skills = adaptive ? focusSkills(rankSkills(l, BLUEPRINT), 2).map((f) => f.skill) : [0, 1].map((i) => even[(day * 2 + i) % even.length]?.skill ?? 'series');
        let t = 0;
        for (let i = 0; t < 1800; i++) { const k = skills[i % skills.length] as SkillId; practise(k); t += SKILLS[k].paceSeconds + 35; }
      }
      // Judge on true ability, not on what the model believes.
      const exact = newLearner();
      for (const s of SUBJECT_IDS) { exact[s].skills.forEach((k, i) => { exact[s].mean[i + 1] = truth[k]; }); exact[s].cov = exact[s].cov.map((r) => r.map(() => 0)); exact[s].cov.forEach((r, i) => { r[i] = 1e-6; }); }
      return readiness(exact, BLUEPRINT).pass;
    };
    const mean = (adaptive: boolean): number => Array.from({ length: 60 }, (_, i) => study(adaptive, i + 1)).reduce((a, b) => a + b, 0) / 60;
    const [smart, even] = [mean(true), mean(false)];
    console.info(`simulated pass chance after 10 hours: planner ${smart.toFixed(3)}, even study ${even.toFixed(3)}`);
    expect(smart).toBeGreaterThan(even + 0.03);
  });
});

describe('memory', () => {
  const now = new Date('2027-01-10T03:00:00Z'), exam = new Date('2027-03-27T02:00:00Z');
  it('spaces successes further apart and brings failures back soon', () => {
    const first = schedule(null, Rating.Good, now, null), second = schedule(first, Rating.Good, first.due, null);
    expect(second.scheduledDays).toBeGreaterThan(first.scheduledDays);
    expect(schedule(second, Rating.Again, second.due, null).scheduledDays).toBeLessThan(second.scheduledDays);
  });
  it('never schedules past the exam', () => {
    let card = schedule(null, Rating.Good, now, exam);
    for (let i = 0; i < 8 && card.due < new Date('2027-03-24'); i++) card = schedule(card, Rating.Good, card.due, exam);
    expect(card.due.getTime()).toBeLessThanOrEqual(exam.getTime() - 2 * 86_400_000);
  });
  it('grades by result, guess and pace', () => {
    const g = (correct: boolean, guessed: boolean, seconds: number) => gradeAnswer({ correct, guessed, seconds, paceSeconds: 40 });
    expect([g(false, false, 5), g(true, true, 5), g(true, false, 100), g(true, false, 30)]).toEqual([Rating.Again, Rating.Hard, Rating.Hard, Rating.Good]);
  });
});

describe('forecast', () => {
  const claim = (year: number, topic: string, n: number, lineage = 'x', basis: Claim['basis'] = 'reported'): Claim => ({ year, subject: 'english', topic, countMin: n, countMax: n, lineage, basis });
  it('fills each paper and keeps ranges ordered', () => {
    for (const s of SUBJECT_IDS) {
      expect(FORECAST[s].reduce((a, t) => a + t.mean, 0)).toBeCloseTo(QUESTIONS[s], 6);
      for (const t of FORECAST[s]) { expect(t.low).toBeLessThanOrEqual(t.high); expect(t.variance).toBeGreaterThan(0); }
      expect(forecast(CLAIMS, 2570)[s].map((t) => t.topic)).toEqual(topicsOf(s));
      expect(FORECAST[s].map((t) => t.topic)).toEqual(topicsOf(s).filter((t) => SKILL_IDS.some((k) => SKILLS[k].topic === t)));
    }
  });
  it('counts copies of one source once', () => {
    const one = [claim(2568, 'en-grammar', 9, 'a'), claim(2568, 'en-reading', 10, 'a')];
    expect(readings([...one, ...one, ...one])).toHaveLength(readings(one).length);
  });
  it('trusts newer and first-hand reports more', () => {
    const mean = (cs: Claim[]): number => forecast(cs, 2570).english.find((t) => t.topic === 'en-grammar')?.mean ?? 0;
    const rest = (y: number, l: string): Claim[] => [claim(y, 'en-reading', 10, l), claim(y, 'en-conversation', 5, l)];
    const newHigh = mean([claim(2564, 'en-grammar', 3, 'a'), ...rest(2564, 'a'), claim(2569, 'en-grammar', 8, 'b'), ...rest(2569, 'b')]);
    const newLow = mean([claim(2564, 'en-grammar', 8, 'a'), ...rest(2564, 'a'), claim(2569, 'en-grammar', 3, 'b'), ...rest(2569, 'b')]);
    expect(newHigh).toBeGreaterThan(newLow);
    const recallHigh = mean([claim(2569, 'en-grammar', 8, 'a', 'recall'), ...rest(2569, 'a'), claim(2569, 'en-grammar', 3, 'b', 'template'), ...rest(2569, 'b')]);
    const recallLow = mean([claim(2569, 'en-grammar', 3, 'a', 'recall'), ...rest(2569, 'a'), claim(2569, 'en-grammar', 8, 'b', 'template'), ...rest(2569, 'b')]);
    expect(recallHigh).toBeGreaterThan(recallLow);
  });
  it('hands the questions of hidden topics to the others, in proportion', () => {
    const full = forecast(CLAIMS, 2570);
    for (const s of SUBJECT_IDS) {
      const hidden = new Set(ALL_SKILL_IDS.filter((k) => HIDDEN_SKILLS.has(k) && SKILLS[k].subject === s).map((k) => SKILLS[k].topic));
      expect(FORECAST[s].some((t) => hidden.has(t.topic))).toBe(false);
      const [a, b] = FORECAST[s], [x, y] = [full[s].find((t) => t.topic === a?.topic), full[s].find((t) => t.topic === b?.topic)];
      expect((a?.mean ?? 0) / (b?.mean ?? 1)).toBeCloseTo((x?.mean ?? 0) / (y?.mean ?? 1), 9);
    }
    expect(full.analytical.filter((t) => ['figure', 'quantity', 'logic', 'usage', 'sufficiency'].includes(t.topic)).every((t) => t.mean < 1)).toBe(true);
  });
  it('sees the 2563 redesign and keeps a chance of another', () => {
    expect(redesigns(readings(CLAIMS), 'analytical')).toEqual([2563]);
    expect(redesignRisk(CLAIMS, 2570)).toBeGreaterThan(0.05);
    expect(redesignRisk(CLAIMS, 2570)).toBeLessThan(0.3);
    expect(redesignRisk([], 2570)).toBe(0.5);
  });
  it('beats equal shares in every held-out year, with ranges that hold', () => {
    const rows = backtest(CLAIMS);
    expect(rows.length).toBeGreaterThanOrEqual(6);
    for (const r of rows) expect(r.model).toBeLessThan(r.equal);
    expect(rows.reduce((s, r) => s + r.covered, 0) / rows.length).toBeGreaterThan(0.8);
  });
  it('falls back to the syllabus without evidence', () => {
    const f = forecast([], 2570);
    expect(f.civics.every((t) => Math.abs(t.mean - 25 / 6) < 0.01)).toBe(true);
  });
});

describe('selection', () => {
  const catalog = fakeCatalog();
  it('has material for every skill', () => { for (const k of SKILL_IDS) expect(hasContent(k, catalog)).toBe(true); });
  it('prefers unseen questions and varied patterns', () => {
    const seen = new Map(Array.from({ length: 40 }, (_, i): [string, number] => [`bank:tort-${String(i)}`, 40 - i]));
    const got = pickItems({ skill: 'tort', count: 10, difficulty: 0, seen, rng: createRng(2), catalog });
    expect(got).toHaveLength(10);
    expect(got.every((i) => !seen.has(i.ref))).toBe(true);
    expect(new Set(got.map((i) => i.pattern)).size).toBeGreaterThanOrEqual(4);
  });
  it('never asks an easy question, and moves up with the learner', () => {
    const levels = (d: number, seed: number): number[] => pickItems({ skill: 'symbolic', count: 20, difficulty: d, seen: new Map(), rng: createRng(seed), catalog }).map((i) => i.level);
    const mean = (l: number[]): number => l.reduce((s, x) => s + x, 0) / l.length;
    for (const d of [-3, -1.4, 0, 1.5]) expect(Math.min(...levels(d, 3)), String(d)).toBeGreaterThanOrEqual(MIN_LEVEL);
    expect(mean(levels(-1.4, 3))).toBeLessThan(mean(levels(1.5, 3)) - 1);
    expect(mean(levels(1.5, 3))).toBeGreaterThan(4.5);
    expect(Math.min(...levels(1.5, 5))).toBeGreaterThanOrEqual(4);
  });
  it('starts a new learner on exam-level questions, not warm-ups', () => {
    expect(nearestLevel(LEVELS, difficultyFor({ mean: 0, variance: 1 }))).toBe(3);
    const paper = buildMock(FORECAST, new Map(), createRng(8), catalog);
    expect(Math.min(...paper.map((i) => i.level))).toBeGreaterThanOrEqual(MIN_LEVEL);
    expect(paper.filter((i) => i.level >= 4).length / paper.length).toBeGreaterThan(0.3);
  });
  it('mixes skills but keeps shared material together', () => {
    const items = buildPractice({ skills: ['table', 'tort'], count: 12, learner: newLearner(), seen: new Map(), rng: createRng(4), catalog });
    expect(items).toHaveLength(12);
    expect(new Set(items.map((i) => i.skill)).size).toBe(2);
    const order = items.map((i) => i.stimulus?.id ?? i.ref);
    expect(new Set(order).size).toBe(order.filter((x, i) => x !== order[i - 1]).length);
    expect(interleave([])).toEqual([]);
  });
  it('checks all three subjects once, then stops', () => {
    const rng = createRng(6), l = newLearner(), asked: SkillId[] = [];
    for (let item = nextDiagnostic(l, BLUEPRINT, asked, rng, catalog); item !== null; item = nextDiagnostic(l, BLUEPRINT, asked, rng, catalog)) {
      asked.push(item.skill);
      const s = SKILLS[item.skill].subject;
      l[s] = observe(l[s], item.skill, 0, rng.chance(0.6) ? 'correct' : 'wrong');
      expect(asked.length).toBeLessThanOrEqual(DIAGNOSTIC_TOTAL);
    }
    expect(asked).toHaveLength(DIAGNOSTIC_TOTAL);
    expect(new Set(asked).size).toBeGreaterThan(12);
  });
  it('builds full papers with no repeats', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const paper = buildMock(FORECAST, new Map(), createRng(seed), catalog);
      for (const s of SUBJECT_IDS) expect(paper.filter((i) => SKILLS[i.skill].subject === s)).toHaveLength(QUESTIONS[s]);
      expect(new Set(paper.map((i) => i.ref)).size).toBe(100);
    }
  });
});

describe('exam result', () => {
  const paper = (right: Record<'analytical' | 'english' | 'civics', number>): AnsweredQuestion[] => SUBJECT_IDS.flatMap((s) =>
    Array.from({ length: QUESTIONS[s] }, (_, i) => ({ skill: skillsOf(s)[i % 4] as SkillId, correct: i < right[s], answered: i < 40, guessed: i === 0, seconds: 100 })));
  it('fails a 92-point total when one subject misses its mark', () => {
    const r = scoreExam(paper({ analytical: 50, english: 12, civics: 25 }), 'bachelor');
    expect(r.passed).toBe(false);
    expect(r.subjects.english).toMatchObject({ correct: 12, need: 13, passed: false });
  });
  it('passes exactly on the marks, and asks more of a master', () => {
    const edge = paper({ analytical: 30, english: 13, civics: 15 });
    expect(scoreExam(edge, 'bachelor').passed).toBe(true);
    expect(scoreExam(edge, 'master').passed).toBe(false);
  });
  it('reports losses, time and lucky guesses', () => {
    const r = scoreExam(paper({ analytical: 30, english: 13, civics: 15 }), 'bachelor');
    expect(r.skills[0]?.lost).toBeGreaterThanOrEqual(r.skills.at(-1)?.lost ?? 0);
    expect(r.unanswered).toBe(10);
    expect(r.luckyGuesses).toBe(3);
    expect(scoreExam([], 'bachelor').passed).toBe(false);
  });
});

describe('daily plan', () => {
  const ranked = rankSkills(newLearner(), BLUEPRINT);
  const base = { minutes: 45, diagnosed: true, due: 12, ranked, lessonsRead: new Set<SkillId>(), lessonMinutes: () => 6, units: [], daysToExam: 90, daysSinceMock: null, answered: 30, taught: new Set<SkillId>(), supply: () => Infinity };
  it('starts with the level check', () => { expect(planDay({ ...base, diagnosed: false })).toMatchObject([{ kind: 'diagnostic' }]); });
  it('reviews, teaches one thing, then practises, inside the time', () => {
    for (const minutes of [15, 30, 45, 60, 120]) {
      const steps = planDay({ ...base, minutes });
      expect(steps.map((s) => s.kind)).toEqual(['review', 'lesson', 'practice']);
      expect(steps.reduce((t, s) => t + s.minutes, 0)).toBeLessThanOrEqual(minutes * 1.25 + 3);
    }
  });
  it('drops what is not needed', () => {
    expect(planDay({ ...base, due: 0, lessonsRead: new Set(SKILL_IDS), taught: new Set(SKILL_IDS) })).toMatchObject([{ kind: 'practice', why: 'mix' }]);
  });
  it('practises only what was taught, and mixes only topics taught before', () => {
    const [first, second, third] = ranked.map((r) => r.skill);
    if (first === undefined || second === undefined || third === undefined) throw new Error('not enough topics');
    const lesson = { id: 'u', skill: first, minutes: 14, why: 'learn' as const };
    const practices = (o: Partial<PlanInput>) => planDay({ ...base, due: 0, units: [lesson], ...o }).flatMap((s) => (s.kind === 'practice' ? [{ skills: s.skills, count: s.count, why: s.why }] : []));
    // On a day with a new lesson, the practice is on that lesson alone.
    expect(practices({})).toMatchObject([{ skills: [first], why: 'today' }]);
    // Few questions on it leave time for topics learned earlier, never for one that was not.
    const few = (k: SkillId): number => (k === first ? 3 : Infinity);
    expect(practices({ supply: few })).toEqual([{ skills: [first], count: 3, why: 'today' }]);
    expect(practices({ supply: few, taught: new Set([first, third]) })).toMatchObject([{ count: 3 }, { skills: [third], why: 'mix' }]);
    // Too few questions to be worth a round: no practice at all.
    expect(practices({ supply: () => 2, taught: new Set(SKILL_IDS) })).toEqual([]);
    expect(practices({ units: [], lessonsRead: new Set(SKILL_IDS) })).toEqual([]);
  });
  it('prefers a unit to a summary page, and practises what it taught', () => {
    const [first, second, third, , , , , , far] = ranked.map((r) => r.skill);
    if (first === undefined || second === undefined || third === undefined || far === undefined) throw new Error('not enough topics');
    const unit = (skill: SkillId) => ({ id: `u-${skill}`, skill, minutes: 14, why: 'learn' as const });
    const learn = (units: ReturnType<typeof unit>[]) => planDay({ ...base, due: 0, units });
    expect(learn([unit(second)])[0]).toMatchObject({ kind: 'unit', unit: `u-${second}` });
    const outside = learn([unit(third)]);
    expect(outside[0]).toMatchObject({ kind: 'unit', unit: `u-${third}` });
    expect(outside[1]).toMatchObject({ kind: 'practice', skills: [third] });
    // A topic worth little today does not push out the page that is needed.
    expect(learn([unit(far)])[0]).toMatchObject({ kind: 'lesson', skill: first });
  });
  it('goes on with the next lesson and a short practice of it', () => {
    const [first, second, third] = ranked.map((r) => r.skill);
    if (first === undefined || second === undefined || third === undefined) throw new Error('not enough topics');
    const unit = (id: string, skill: SkillId, why: 'learn' | 'return' = 'learn') => ({ id, skill, minutes: 14, why });
    const more = (o: Partial<PlanInput>, resting: SkillId[] = []) => planMore({ ...base, due: 0, ...o }, new Set(resting));
    expect(more({ units: [unit('a', first), unit('b', first)] })).toMatchObject([{ kind: 'unit', unit: 'a' }, { kind: 'practice', skills: [first], count: 10 }]);
    // Only work that is already due comes before it.
    expect(more({ due: 3, units: [unit('a', first), unit('r', second, 'return')] }).map((s) => (s.kind === 'unit' ? s.unit : s.kind))).toEqual(['review', 'r', 'a', 'practice']);
    // A topic whose unit was missed twice today waits until tomorrow.
    expect(more({ units: [unit('b', first), unit('c', second)] }, [first])).toMatchObject([{ unit: 'c' }, { skills: [second] }]);
    expect(more({})[0]).toMatchObject({ kind: 'lesson', skill: first });
    expect(more({ lessonsRead: new Set(SKILL_IDS), taught: new Set(SKILL_IDS) })).toMatchObject([{ kind: 'practice', why: 'mix', count: 10 }]);
    expect(more({ diagnosed: false })).toEqual([]);
  });
  it('offers mocks more often near the exam', () => {
    expect(mockDue({ daysToExam: 90, daysSinceMock: 12, answered: 200 })).toBe(false);
    expect(mockDue({ daysToExam: 40, daysSinceMock: 12, answered: 200 })).toBe(true);
    expect(mockDue({ daysToExam: 10, daysSinceMock: 6, answered: 200 })).toBe(true);
    expect(mockDue({ daysToExam: 1, daysSinceMock: 30, answered: 200 })).toBe(false);
    expect(mockDue({ daysToExam: null, daysSinceMock: null, answered: 200 })).toBe(true);
    expect(planDay({ ...base, answered: 200 }).at(-1)?.kind).toBe('mock');
  });
});
