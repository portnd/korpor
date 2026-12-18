import { randomInt, randomUUID } from 'node:crypto';
import type { Transaction } from 'kysely';
import { z } from 'zod';
import { CLAIMS } from '../content/claims.ts';
import { hardDraws, itemByRef, library, practiceOf, printedIn, unitById, unitFor, unitsOf, type LoadedUnit } from '../content/library.ts';
import { METHODS, methodsOf } from '../content/methods.ts';
import { COMPLETE_TOPICS } from '../content/complete.ts';
import { roundById, ROUNDS, UNDECIDED } from '../content/rounds.ts';
import { drawTaught, isTaught, itemTaught, taughtBy, taughtSupply, type Taught } from '../content/taught.ts';
import { EXAM_MINUTES, QUESTIONS, toBlueprint, type Blueprint, type EducationLevel, type Forecast } from '../engine/blueprint.ts';
import { isOldPlan, keepPlan, planDay, planMore, type PlanInput, type PlanStep } from '../engine/daily.ts';
import { scoreExam, type ExamResult } from '../engine/exam.ts';
import { forecast, withoutHidden } from '../engine/forecast.ts';
import { predictSet } from '../engine/predict.ts';
import { isServed, levelToDifficulty, type Figure, type Item, type Stimulus } from '../engine/item.ts';
import { abilityOf, difficultyFor, newSubjectState, observe, type SubjectState } from '../engine/learner.ts';
import { gradeAnswer, schedule, type MemoryCard } from '../engine/memory.ts';
import { rankSkills, type SkillValue } from '../engine/planner.ts';
import { readiness, type LearnerState, type Readiness } from '../engine/readiness.ts';
import { createRng } from '../engine/rng.ts';
import { buildMock, buildPractice, DIAGNOSTIC_TOTAL, interleave, nextDiagnostic, type Seen } from '../engine/select.ts';
import { isShownSkill, isSkillId, SKILL_IDS, SKILLS, SUBJECT_IDS, type SkillId } from '../engine/taxonomy.ts';
import { drawGenerated, drawRound, GATE_SIZE, NEW_UNIT, pickFresh, ROUND_SIZE, unitOpen, type UnitProgress } from '../engine/units.ts';
import { shuffleChoices, variantOf } from '../content/variants.ts';
import type { Database, Db, SessionKind, StoredCard } from './db.ts';
import { lastStartedUnit, loadUnitProgress, recordGate, saveUnitStep } from './unit-progress.ts';

type Tx = Transaction<Database>;
export const TARGET_YEAR = 2570;
let forecastCache: Forecast | undefined;
export const currentForecast = (): Forecast => (forecastCache ??= withoutHidden(forecast(CLAIMS, TARGET_YEAR)));

/** Raised for requests that are not possible; the message is shown to the learner. */
export class StudyError extends Error {}

/** Facts fade and are re-asked as they are; methods are practised on fresh questions instead. */
const MEMORY_SKILLS: ReadonlySet<SkillId> = new Set<SkillId>([
  'en-vocabulary', 'en-grammar', 'usage', 'admin-org', 'good-gov', 'admin-procedure', 'tort', 'criminal', 'ethics',
]);
const DAY = 86_400_000;
const PAPER_TOTAL = SUBJECT_IDS.reduce((n, s) => n + QUESTIONS[s], 0);
export const bangkokDate = (d: Date): string => new Date(d.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
export const daysUntil = (date: string | null, now: Date): number | null =>
  date === null ? null : Math.round((Date.parse(date) - Date.parse(bangkokDate(now))) / DAY);
const newRng = () => createRng(randomInt(2 ** 31));

// Profile -----------------------------------------------------------------------------------------

export interface Profile { education: EducationLevel; round: string; examDate: string | null; minutes: number; diagnosed: boolean }
export const profileSchema = z.object({
  education: z.enum(['below-bachelor', 'bachelor', 'master']),
  round: z.enum([UNDECIDED, ...ROUNDS.map((r) => r.id)] as [string, ...string[]]),
  minutes: z.coerce.number().int().min(10).max(240),
}).refine((p) => p.round === UNDECIDED || (p.education === 'below-bachelor' ? roundById(p.round)?.below : roundById(p.round)?.degree) === true, 'รอบสอบนี้ไม่เปิดสำหรับวุฒิที่เลือก');

export async function saveProfile(db: Db, userId: string, input: unknown): Promise<void> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) throw new StudyError(parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ครบ');
  const row = { education: parsed.data.education, exam_round: parsed.data.round, exam_date: roundById(parsed.data.round)?.date ?? null, minutes_per_day: parsed.data.minutes };
  await db.insertInto('profiles').values({ user_id: userId, ...row, diagnosed_at: null })
    .onConflict((c) => c.column('user_id').doUpdateSet({ ...row, updated_at: new Date() })).execute();
  await db.deleteFrom('daily_plans').where('user_id', '=', userId).execute();
}
export async function getProfile(db: Db | Tx, userId: string): Promise<Profile | null> {
  const p = await db.selectFrom('profiles').where('user_id', '=', userId).selectAll().executeTakeFirst();
  return p === undefined ? null : { education: p.education, round: p.exam_round, examDate: p.exam_date, minutes: p.minutes_per_day, diagnosed: p.diagnosed_at !== null };
}
async function needProfile(db: Db | Tx, userId: string): Promise<Profile> {
  const p = await getProfile(db, userId);
  if (p === null) throw new StudyError('ตั้งเป้าหมายก่อนเริ่มเรียน');
  return p;
}

// Learner model -----------------------------------------------------------------------------------

/** Adds skills introduced after a learner's state was saved, so old accounts keep working. */
function upgrade(saved: SubjectState): SubjectState {
  const fresh = newSubjectState(saved.subject);
  if (fresh.skills.join() === saved.skills.join()) return saved;
  const from = [0, ...fresh.skills.map((s) => saved.skills.indexOf(s) + 1)];
  const kept = (i: number): number | undefined => (i === 0 ? 0 : from[i] === 0 ? undefined : from[i]);
  return {
    ...fresh, answered: saved.answered,
    mean: fresh.mean.map((m, i) => { const k = kept(i); return k === undefined ? m : (saved.mean[k] ?? m); }),
    cov: fresh.cov.map((r, i) => r.map((c, j) => { const a = kept(i), b = kept(j); return a === undefined || b === undefined ? c : (saved.cov[a]?.[b] ?? c); })),
  };
}
export async function loadLearner(db: Db | Tx, userId: string, lock = false): Promise<LearnerState> {
  const base = db.selectFrom('learner_states').where('user_id', '=', userId).select(['subject', 'state']);
  const rows = await (lock ? base.forUpdate() : base).execute();
  return Object.fromEntries(SUBJECT_IDS.map((s) => {
    const saved = rows.find((r) => r.subject === s)?.state;
    return [s, saved === undefined ? newSubjectState(s) : upgrade(saved)];
  })) as LearnerState;
}
async function saveStates(tx: Tx, userId: string, states: SubjectState[], now: Date): Promise<void> {
  for (const s of states) {
    const state = JSON.stringify(s);
    await tx.insertInto('learner_states').values({ user_id: userId, subject: s.subject, state, updated_at: now })
      .onConflict((c) => c.columns(['user_id', 'subject']).doUpdateSet({ state, updated_at: now })).execute();
  }
}
const toCard = (c: StoredCard, due: Date): MemoryCard => ({ ...c, due, lastReview: c.lastReview === null ? null : new Date(c.lastReview) });

interface Graded { ref: string; skill: SkillId; difficulty: number; correct: boolean; guessed: boolean; seconds: number }
/** One place where answers change what the system believes about a learner. */
async function learnFrom(tx: Tx, userId: string, answers: Graded[], examDate: string | null, now: Date): Promise<void> {
  const learner = await loadLearner(tx, userId, true);
  for (const a of answers) {
    const s = SKILLS[a.skill].subject;
    learner[s] = observe(learner[s], a.skill, a.difficulty, a.guessed ? 'guess' : a.correct ? 'correct' : 'wrong');
  }
  await saveStates(tx, userId, SUBJECT_IDS.filter((s) => answers.some((a) => SKILLS[a.skill].subject === s)).map((s) => learner[s]), now);
  const facts = answers.filter((a) => MEMORY_SKILLS.has(a.skill) && a.ref.startsWith('bank:'));
  if (facts.length === 0) return;
  const old = new Map((await tx.selectFrom('memory_cards').where('user_id', '=', userId).where('ref', 'in', facts.map((f) => f.ref)).selectAll().execute()).map((c) => [c.ref, c]));
  for (const f of facts) {
    const before = old.get(f.ref);
    const { due, ...next } = schedule(before === undefined ? null : toCard(before.card, before.due_at), gradeAnswer({ ...f, paceSeconds: SKILLS[f.skill].paceSeconds }), now, examDate === null ? null : new Date(examDate));
    const card = JSON.stringify(next);
    await tx.insertInto('memory_cards').values({ user_id: userId, ref: f.ref, skill: f.skill, due_at: due, card })
      .onConflict((c) => c.columns(['user_id', 'ref']).doUpdateSet({ due_at: due, card })).execute();
  }
}

// Sessions ----------------------------------------------------------------------------------------

async function seenRefs(db: Db | Tx, userId: string): Promise<Map<string, number>> {
  const rows = await db.selectFrom('session_items').innerJoin('study_sessions', 'study_sessions.id', 'session_items.session_id')
    .where('user_id', '=', userId).orderBy('started_at', 'desc').orderBy('position', 'desc').limit(3000).select('ref').execute();
  const seen = new Map<string, number>();
  rows.forEach((r, i) => { if (!seen.has(r.ref)) seen.set(r.ref, i); });
  return seen;
}
const itemRow = (sessionId: string, position: number, item: Item) => ({
  session_id: sessionId, position, ref: item.ref, skill: item.skill, pattern: item.pattern, difficulty: levelToDifficulty(item.level), item: JSON.stringify(shuffleChoices(item, newRng())),
});
async function createSession(db: Db, userId: string, kind: SessionKind, title: string, education: EducationLevel, items: Item[], now: Date, unit: string | null = null): Promise<string> {
  if (items.length === 0) throw new StudyError('ยังไม่มีข้อสอบสำหรับหัวข้อนี้');
  const id = randomUUID();
  await db.transaction().execute(async (tx) => {
    await tx.insertInto('study_sessions').values({ id, user_id: userId, kind, title, education, started_at: now, deadline_at: kind === 'mock' ? new Date(now.getTime() + EXAM_MINUTES * 60_000) : null, finished_at: null, unit }).execute();
    await tx.insertInto('session_items').values(items.map((item, i) => itemRow(id, i, item))).execute();
  });
  return id;
}
const openSession = (db: Db, userId: string, kind: SessionKind) =>
  db.selectFrom('study_sessions').where('user_id', '=', userId).where('kind', '=', kind).where('finished_at', 'is', null).orderBy('started_at', 'desc').selectAll().executeTakeFirst();

const blueprintFor = (education: EducationLevel): Blueprint => toBlueprint(currentForecast(), education);

export async function startDiagnostic(db: Db, userId: string, now: Date): Promise<string> {
  const profile = await needProfile(db, userId);
  if (profile.diagnosed) throw new StudyError('วัดระดับไปแล้ว ฝึกต่อได้เลย');
  const open = await openSession(db, userId, 'diagnostic');
  if (open !== undefined) return open.id;
  const first = nextDiagnostic(await loadLearner(db, userId), blueprintFor(profile.education), [], newRng(), library().catalog);
  return createSession(db, userId, 'diagnostic', 'วัดระดับเริ่มต้น', profile.education, first === null ? [] : [first], now);
}

const practiceSchema = z.object({ skills: z.array(z.string().refine(isShownSkill)).min(1).max(4), count: z.number().int().min(3).max(40), pattern: z.string().optional(), taughtOnly: z.boolean().default(false) });
export const loadTaught = async (db: Db | Tx, userId: string): Promise<Taught> => taughtBy([...await lessonsRead(db, userId)], await loadUnitProgress(db, userId));
export async function startPractice(db: Db, userId: string, input: unknown, now: Date): Promise<string> {
  const parsed = practiceSchema.safeParse(input);
  if (!parsed.success) throw new StudyError('เลือกหัวข้อที่จะฝึกก่อน');
  const skills = [...new Set(parsed.data.skills)] as SkillId[];
  const [profile, learner, seen] = await Promise.all([needProfile(db, userId), loadLearner(db, userId), seenRefs(db, userId)]);
  const { count, pattern, taughtOnly } = parsed.data, [only] = skills;
  if (pattern !== undefined) {
    const method = Object.hasOwn(METHODS, pattern) ? METHODS[pattern] : undefined;
    if (method === undefined || only === undefined || skills.length > 1 || !methodsOf(only).some((m) => m.id === pattern)) throw new StudyError('ไม่พบวิธีที่จะฝึก');
    const drawn = drawGenerated({ skill: only, pattern, count, difficulty: difficultyFor(abilityOf(learner[SKILLS[only].subject], only)), seen, rng: newRng() });
    return createSession(db, userId, 'practice', `${SKILLS[only].nameTh}: ${method.nameTh}`, profile.education, drawn, now);
  }
  const title = skills.map((s) => SKILLS[s].nameTh).join(' + ');
  if (taughtOnly) {
    const taught = await loadTaught(db, userId), missing = skills.find((s) => !isTaught(s, taught));
    if (missing !== undefined) throw new StudyError(`เรียนเรื่อง${SKILLS[missing].nameTh}ก่อน แล้วค่อยฝึก ข้อฝึกจะถามเฉพาะที่เรียนแล้ว`);
    const rng = newRng(), share = Math.ceil(count / skills.length);
    const sets = skills.map((skill) => drawTaught({ skill, count: share, difficulty: difficultyFor(abilityOf(learner[SKILLS[skill].subject], skill)), taught, seen, rng }));
    return createSession(db, userId, 'practice', title, profile.education, interleave(sets).slice(0, count), now);
  }
  const items = buildPractice({ skills, count, learner, seen, rng: newRng(), catalog: library().catalog });
  return createSession(db, userId, 'practice', title, profile.education, items, now);
}

function needUnit(id: string): LoadedUnit {
  const found = unitById(id);
  if (found === null) throw new StudyError('ไม่พบบทนี้');
  return found;
}
/** Five new questions on one unit. An open set is continued, so reopening never spends more questions. */
export async function startGate(db: Db, userId: string, unitId: string, now: Date): Promise<string> {
  const { unit, pool } = needUnit(unitId), profile = await needProfile(db, userId);
  const open = await db.selectFrom('study_sessions').where('user_id', '=', userId).where('unit', '=', unit.id).where('finished_at', 'is', null).select('id').executeTakeFirst();
  if (open !== undefined) return open.id;
  const seen = await seenRefs(db, userId), rng = newRng();
  // A learner who has used up the test questions gets practice questions not met yet before any question a second time.
  const items = pool !== null ? pickFresh([pool, practiceOf(unit)], GATE_SIZE, seen, rng)
    : drawRound({ skill: unit.skill, count: GATE_SIZE, draws: hardDraws(unit), seen, rng, printed: printedIn(unit) });
  return createSession(db, userId, 'unit', unit.title, profile.education, items, now, unit.id);
}
/** Practice questions of a unit this learner has not met; null when a generator makes them without end. */
export async function unitPracticeLeft(db: Db, userId: string, unitId: string): Promise<number | null> {
  const { unit, pool } = needUnit(unitId);
  if (pool === null) return null;
  const seen = await seenRefs(db, userId);
  return practiceOf(unit).filter((i) => !seen.has(i.ref)).length;
}
/** A short round on one unit, before its test or long after it was passed. Every round asks questions not met yet while there are any. */
export async function startUnitPractice(db: Db, userId: string, unitId: string, now: Date): Promise<string> {
  const { unit, pool } = needUnit(unitId), profile = await needProfile(db, userId), seen = await seenRefs(db, userId), rng = newRng();
  const items = pool !== null ? pickFresh([practiceOf(unit)], ROUND_SIZE, seen, rng)
    : drawRound({ skill: unit.skill, count: ROUND_SIZE, draws: hardDraws(unit), seen, rng, printed: printedIn(unit) });
  if (items.length === 0) throw new StudyError('บทนี้ยังไม่มีข้อฝึก ทำแบบทดสอบท้ายบทได้เลย');
  return createSession(db, userId, 'practice', `ฝึก: ${unit.title}`, profile.education, items, now);
}
export async function reachUnitStep(db: Db, userId: string, unitId: string, step: number, now: Date): Promise<void> {
  const { unit } = needUnit(unitId);
  if (!Number.isInteger(step) || step < 0) throw new StudyError('บันทึกตำแหน่งไม่ได้');
  await saveUnitStep(db, userId, unit.id, Math.min(step, unit.steps.length), now);
}
export const unitProgress = (db: Db, userId: string): Promise<Map<string, UnitProgress>> => loadUnitProgress(db, userId);

/** The unit to go back to, if one is half done and still in the library. */
export async function unitToResume(db: Db, userId: string): Promise<string | null> {
  const id = await lastStartedUnit(db, userId);
  return id !== null && unitById(id) !== null ? id : null;
}
/** Whether a unit's test is waiting half done. */
export const gateWaiting = async (db: Db, userId: string, unitId: string): Promise<boolean> =>
  (await db.selectFrom('study_sessions').where('user_id', '=', userId).where('unit', '=', unitId).where('finished_at', 'is', null).select('id').executeTakeFirst()) !== undefined;

/** The end of today in Bangkok: everything due today can be cleared in one go. */
export const endOfDay = (now: Date): Date => new Date(Date.parse(`${bangkokDate(now)}T23:59:59+07:00`));
/** Questions due for review, oldest first. One met before its topic was taught waits until it has been: there is nothing to keep yet. A hidden topic's wait. */
async function dueItems(db: Db | Tx, userId: string, taught: Taught, now: Date): Promise<Item[]> {
  const rows = await db.selectFrom('memory_cards').where('user_id', '=', userId).where('due_at', '<=', endOfDay(now)).orderBy('due_at').select('ref').execute();
  return rows.map((d) => itemByRef(d.ref)).filter((i) => i !== null).filter((i) => isShownSkill(i.skill) && isServed(i.level) && itemTaught(i, taught));
}
export async function startReview(db: Db, userId: string, count: number, now: Date): Promise<string> {
  const profile = await needProfile(db, userId);
  const [taught, seen] = await Promise.all([loadTaught(db, userId), seenRefs(db, userId)]), rng = newRng();
  // Each comes back as another question on the same thing, so the answer cannot be recalled from last time. No question is used twice in one round.
  const due = (await dueItems(db, userId, taught, now)).slice(0, Math.max(1, Math.min(60, count))), used = new Map(due.map((i) => [i.ref, 0]));
  const items = due.map((item) => {
    const next = variantOf(item, taught, new Map([...seen, ...used]), rng);
    used.set(next.ref, 0);
    return { ...next, card: item.ref };
  });
  if (items.length === 0) throw new StudyError('วันนี้ไม่มีข้อที่ถึงเวลาทบทวน');
  return createSession(db, userId, 'review', 'ทบทวนตามรอบความจำ', profile.education, rng.shuffle(items), now);
}

export async function startMock(db: Db, userId: string, now: Date): Promise<string> {
  const profile = await needProfile(db, userId);
  const open = await openSession(db, userId, 'mock');
  if (open !== undefined) {
    if (open.deadline_at !== null && open.deadline_at > now) return open.id;
    await finishSession(db, userId, open.id, now);
  }
  const items = buildMock(currentForecast(), await seenRefs(db, userId), newRng(), library().catalog);
  if (items.length !== PAPER_TOTAL) throw new StudyError('คลังข้อสอบยังไม่พอสำหรับข้อสอบเต็มชุด');
  return createSession(db, userId, 'mock', 'สอบเสมือนจริง', profile.education, items, now);
}

/** What the browser may see. The key and the solution are left out until the answer is locked in. */
export interface PublicItem {
  position: number; skill: SkillId; stem: string; choices: string[]; choiceFigures?: Figure[] | undefined; stimulus?: Stimulus | undefined;
  choice: number | null; guessed: boolean; flagged: boolean; seconds: number;
  feedback: Feedback | null;
}
export interface Feedback {
  correct: boolean; answer: number; steps: string[]; trap: string | null; source: string | null;
  /** Why the choice the learner made is wrong, when the author wrote a reason for it. */
  why: string | null;
  /** Where the method is taught, after a miss or a guess; the label says whether it is a lesson or a summary page. */
  learn: { href: string; label: string } | null;
}
export interface SessionView {
  id: string; kind: SessionKind; title: string; total: number; finished: boolean; startedAt: string; secondsLeft: number | null;
  items: PublicItem[]; result: ExamResult | null; education: EducationLevel; unit: string | null;
  /** The unit a finished practice was all about, so another round can be offered. */
  practised: string | null;
  /** Topics of a finished practice that another round can ask about: the ones already taught. */
  again: SkillId[];
}
/** The unit that teaches a question's method, or else the lesson on its topic. */
function teaches(item: Item, units: readonly LoadedUnit[]): Feedback['learn'] {
  const unit = unitFor(item, units);
  return unit === undefined ? { href: `/lesson/${item.skill}`, label: `อ่านสรุปเรื่อง${SKILLS[item.skill].nameTh}` } : { href: `/unit/${unit.id}`, label: `เรียนบท “${unit.title}”` };
}
/** A predicted question with everything needed to explain it. Keys go to the page: this is a worked set, not a test. */
export interface Predicted {
  ref: string; level: Item['level']; stem: string; choices: string[]; choiceFigures?: Figure[] | undefined; stimulus?: Stimulus | undefined;
  answer: number; steps: string[]; trap: string | null; source: string | null;
  /** Why each choice is right or wrong, when the author wrote it. */
  why: string[] | null; learn: Feedback['learn'];
}
export const PREDICT_COUNT = 8;
/** One set of hard questions on a topic, the same for the same number, so a learner can come back to it. */
export function predicted(skill: SkillId, set: number): Predicted[] {
  const { catalog, units } = library();
  return predictSet({ skill, count: PREDICT_COUNT, rng: createRng(set), catalog }).map((i) => ({
    ref: i.ref, level: i.level, stem: i.stem, choices: [...i.choices], choiceFigures: i.choiceFigures, stimulus: i.stimulus,
    answer: i.answer, steps: i.steps, trap: i.trap ?? null, source: i.source ?? null, why: i.why === undefined ? null : [...i.why], learn: teaches(i, units),
  }));
}
/** `units` is null inside a unit's own gate, where a link to the same unit would lead out of the questions. */
function feedbackOf(item: Item, choice: number | null, guessed: boolean, units: readonly LoadedUnit[] | null): Feedback {
  const correct = choice === item.answer;
  return {
    correct, answer: item.answer, steps: item.steps, trap: item.trap ?? null, source: item.source ?? null,
    why: correct || choice === null ? null : item.why?.[choice] ?? null, learn: units === null || (correct && !guessed) ? null : teaches(item, units),
  };
}
const unitsFor = (kind: SessionKind): readonly LoadedUnit[] | null => (kind === 'unit' ? null : library().units);

async function ownSession(db: Db | Tx, userId: string, sessionId: string, lock = false) {
  if (!z.uuid().safeParse(sessionId).success) throw new StudyError('ไม่พบชุดข้อสอบนี้');
  const query = db.selectFrom('study_sessions').where('id', '=', sessionId).where('user_id', '=', userId).selectAll();
  const s = await (lock ? query.forUpdate() : query).executeTakeFirst();
  if (s === undefined) throw new StudyError('ไม่พบชุดข้อสอบนี้');
  return s;
}
export async function getSession(db: Db, userId: string, sessionId: string, now: Date): Promise<SessionView> {
  let s = await ownSession(db, userId, sessionId);
  if (s.kind === 'mock' && s.finished_at === null && s.deadline_at !== null && s.deadline_at <= now) {
    await finishSession(db, userId, sessionId, now);
    s = await ownSession(db, userId, sessionId);
  }
  const rows = await db.selectFrom('session_items').where('session_id', '=', sessionId).orderBy('position').selectAll().execute();
  const finished = s.finished_at !== null, units = unitsFor(s.kind);
  const about = finished && s.kind === 'practice' ? new Set(rows.map((r) => unitFor(r.item, unitsOf(r.skill))?.id ?? null)) : new Set<string | null>();
  const taught = finished && s.kind === 'practice' ? await loadTaught(db, userId) : null;
  return {
    again: taught === null ? [] : [...new Set(rows.map((r) => r.skill))].filter((k) => isTaught(k, taught)).slice(0, 4),
    id: s.id, kind: s.kind, title: s.title, finished, startedAt: s.started_at.toISOString(), result: s.result, education: s.education, unit: s.unit, practised: about.size === 1 ? [...about][0] ?? null : null,
    total: s.kind === 'diagnostic' && !finished ? DIAGNOSTIC_TOTAL : rows.length,
    secondsLeft: s.deadline_at === null || finished ? null : Math.max(0, Math.round((s.deadline_at.getTime() - now.getTime()) / 1000)),
    items: rows.map((r) => ({
      position: r.position, skill: r.skill, stem: r.item.stem, choices: r.item.choices, choiceFigures: r.item.choiceFigures, stimulus: r.item.stimulus,
      choice: r.choice, guessed: r.guessed, flagged: r.flagged, seconds: r.seconds,
      feedback: finished || (s.kind !== 'mock' && s.kind !== 'diagnostic' && r.answered_at !== null) ? feedbackOf(r.item, r.choice, r.guessed, units) : null,
    })),
  };
}

const answerSchema = z.object({ position: z.number().int().min(0).max(500), choice: z.number().int().min(0).max(3).nullable(), guessed: z.boolean(), flagged: z.boolean().default(false), seconds: z.number().min(0).max(14_400) });

/** Practice, review and diagnostic: the first answer counts and is final. */
export async function answerItem(db: Db, userId: string, sessionId: string, input: unknown, now: Date): Promise<{ feedback: Feedback | null; finished: boolean }> {
  const a = answerSchema.safeParse(input);
  if (!a.success || a.data.choice === null) throw new StudyError('เลือกคำตอบก่อน');
  const { position, choice, guessed, seconds } = a.data;
  return db.transaction().execute(async (tx) => {
    const s = await ownSession(tx, userId, sessionId, true);
    if (s.kind === 'mock') throw new StudyError('ชุดนี้ตรวจเมื่อส่งข้อสอบ');
    const row = await tx.selectFrom('session_items').where('session_id', '=', sessionId).where('position', '=', position).selectAll().executeTakeFirst();
    if (row === undefined) throw new StudyError('ไม่พบข้อนี้');
    const hide = s.kind === 'diagnostic', units = unitsFor(s.kind);
    // A repeated click or a second tab gets the stored result and changes nothing.
    if (row.answered_at !== null || s.finished_at !== null) return { feedback: hide ? null : feedbackOf(row.item, row.choice, row.guessed, units), finished: s.finished_at !== null };
    const correct = choice === row.item.answer;
    await tx.updateTable('session_items').set({ choice, guessed, seconds, correct, answered_at: now }).where('session_id', '=', sessionId).where('position', '=', position).execute();
    const profile = await needProfile(tx, userId);
    await learnFrom(tx, userId, [{ ref: row.item.card ?? row.ref, skill: row.skill, difficulty: row.difficulty, correct, guessed, seconds }], profile.examDate, now);

    let finished = false;
    if (hide) {
      const asked = await tx.selectFrom('session_items').where('session_id', '=', sessionId).orderBy('position').select(['skill', 'ref']).execute();
      const next = nextDiagnostic(await loadLearner(tx, userId), blueprintFor(profile.education), asked.map((q) => q.skill), newRng(), library().catalog);
      if (next === null) {
        finished = true;
        await tx.updateTable('profiles').set({ diagnosed_at: now }).where('user_id', '=', userId).execute();
        await tx.deleteFrom('daily_plans').where('user_id', '=', userId).execute();
      } else await tx.insertInto('session_items').values(itemRow(sessionId, asked.length, next)).execute();
    } else {
      const { n } = await tx.selectFrom('session_items').where('session_id', '=', sessionId).where('answered_at', 'is', null).select((e) => e.fn.countAll<string>().as('n')).executeTakeFirstOrThrow();
      finished = Number(n) === 0;
    }
    if (finished) {
      await closeSession(tx, sessionId, s.education, now);
      if (s.unit !== null) {
        const rows = await tx.selectFrom('session_items').where('session_id', '=', sessionId).select(['correct', 'guessed']).execute();
        await recordGate(tx, userId, s.unit, { right: rows.filter((r) => r.correct === true && !r.guessed).length, total: rows.length }, now, endOfDay(now), profile.examDate === null ? null : new Date(profile.examDate));
      }
    }
    return { feedback: hide ? null : feedbackOf(row.item, choice, guessed, units), finished };
  });
}

/** Mock exam: answers can change until the paper is handed in or time runs out. */
export async function saveMockAnswer(db: Db, userId: string, sessionId: string, input: unknown, now: Date): Promise<void> {
  const a = answerSchema.safeParse(input);
  if (!a.success) throw new StudyError('บันทึกคำตอบไม่ได้');
  await db.transaction().execute(async (tx) => {
    const s = await ownSession(tx, userId, sessionId, true);
    if (s.kind !== 'mock' || s.finished_at !== null || s.deadline_at === null || s.deadline_at <= now) throw new StudyError('หมดเวลาหรือส่งข้อสอบไปแล้ว');
    await tx.updateTable('session_items').set((e) => ({
      choice: a.data.choice, guessed: a.data.guessed, flagged: a.data.flagged,
      // Time only grows, so a late message from another tab cannot erase it.
      seconds: e.fn<number>('greatest', ['seconds', e.val(a.data.seconds)]), answered_at: a.data.choice === null ? null : now,
    })).where('session_id', '=', sessionId).where('position', '=', a.data.position).execute();
  });
}

async function closeSession(tx: Tx, sessionId: string, education: EducationLevel, now: Date): Promise<ExamResult> {
  const rows = await tx.selectFrom('session_items').where('session_id', '=', sessionId).select(['skill', 'correct', 'choice', 'guessed', 'seconds']).execute();
  const result = scoreExam(rows.map((r) => ({ skill: r.skill, correct: r.correct === true, answered: r.choice !== null, guessed: r.guessed, seconds: r.seconds })), education);
  await tx.updateTable('study_sessions').set({ finished_at: now, result: JSON.stringify(result) }).where('id', '=', sessionId).execute();
  return result;
}

/** Hands in a mock (and teaches the model from it), or ends a practice early. */
export async function finishSession(db: Db, userId: string, sessionId: string, now: Date): Promise<void> {
  await db.transaction().execute(async (tx) => {
    const s = await ownSession(tx, userId, sessionId, true);
    if (s.finished_at !== null) return;
    if (s.kind === 'diagnostic') throw new StudyError('ทำให้ครบก่อน แผนเรียนจะได้ตรงกับคุณ');
    if (s.kind === 'mock') {
      const rows = await tx.selectFrom('session_items').where('session_id', '=', sessionId).orderBy('position').selectAll().execute();
      const answered = rows.filter((r) => r.choice !== null).map((r) => ({ ref: r.ref, skill: r.skill, difficulty: r.difficulty, correct: r.choice === r.item.answer, guessed: r.guessed, seconds: r.seconds, position: r.position }));
      const right = answered.filter((a) => a.correct).map((a) => a.position);
      await tx.updateTable('session_items').set({ correct: false }).where('session_id', '=', sessionId).execute();
      if (right.length > 0) await tx.updateTable('session_items').set({ correct: true }).where('session_id', '=', sessionId).where('position', 'in', right).execute();
      if (answered.length > 0) await learnFrom(tx, userId, answered, (await needProfile(tx, userId)).examDate, now);
    } else await tx.deleteFrom('session_items').where('session_id', '=', sessionId).where('answered_at', 'is', null).execute();
    await closeSession(tx, sessionId, s.education, now);
  });
}

// Home --------------------------------------------------------------------------------------------

/** `waits`: a practice whose lesson has not been taken yet, so there is nothing to ask. */
export interface PlanView { step: PlanStep; done: boolean; waits: boolean }
export interface HomeView {
  profile: Profile; daysToExam: number | null; readiness: Readiness; ranked: SkillValue[]; learner: LearnerState;
  plan: PlanView[];
  /** What "keep going" would add; empty until today's plan is done. */
  more: PlanStep[]; dueNow: number; answered: number; openMock: string | null; unfinished: { id: string; title: string } | null; recent: { id: string; kind: SessionKind; title: string; finishedAt: string; correct: number; total: number }[];
}

export async function getHome(db: Db, userId: string, now: Date): Promise<HomeView | null> {
  const profile = await getProfile(db, userId);
  if (profile === null) return null;
  const today = bangkokDate(now), dayStart = new Date(`${today}T00:00:00+07:00`);
  const [learner, read, sessions, saved, progress] = await Promise.all([
    loadLearner(db, userId),
    db.selectFrom('lessons_read').where('user_id', '=', userId).select(['skill', 'read_at']).execute(),
    db.selectFrom('study_sessions').where('user_id', '=', userId).orderBy('started_at', 'desc').limit(60).select(['id', 'kind', 'title', 'started_at', 'finished_at', 'result']).execute(),
    db.selectFrom('daily_plans').where('user_id', '=', userId).where('plan_date', '=', today).select('steps').executeTakeFirst(),
    loadUnitProgress(db, userId),
  ]);
  const blueprint = blueprintFor(profile.education);
  const ranked = rankSkills(learner, blueprint);
  const answered = SUBJECT_IDS.reduce((n, s) => n + Object.values(learner[s].answered).reduce((a, b) => a + b, 0), 0);
  const daysToExam = daysUntil(profile.examDate, now);
  const lastMock = sessions.find((s) => s.kind === 'mock' && s.finished_at !== null)?.finished_at ?? null;
  const unitToday = (id: string): boolean => unitOpen(progress.get(id) ?? NEW_UNIT, endOfDay(now));
  const pagesRead = read.map((r) => r.skill), taught = taughtBy(pagesRead, progress), due = (await dueItems(db, userId, taught, now)).length;
  const input = (seen: Seen): PlanInput => ({
    minutes: profile.minutes, diagnosed: profile.diagnosed, due, ranked, lessonsRead: new Set([...pagesRead, ...COMPLETE_TOPICS]),
    lessonMinutes: (k) => library().lessons.get(k)?.minutes ?? 6, daysToExam, answered,
    taught: new Set(SKILL_IDS.filter((k) => isTaught(k, taught))),
    supply: (k, today) => taughtSupply(k, { pages: new Set([...taught.pages, ...today.filter(isSkillId)]), units: new Set([...taught.units, ...today]) }, seen),
    units: library().units.filter((u) => unitToday(u.unit.id)).map(({ unit }) => ({ id: unit.id, skill: unit.skill, minutes: unit.minutes, why: (progress.get(unit.id)?.stage ?? 0) > 0 ? 'return' : 'learn' })),
    daysSinceMock: lastMock === null ? null : Math.floor((now.getTime() - lastMock.getTime()) / DAY),
  });
  let steps = saved?.steps;
  if (steps === undefined) {
    steps = planDay(input(await seenRefs(db, userId)));
    await db.insertInto('daily_plans').values({ user_id: userId, plan_date: today, steps: JSON.stringify(steps) }).onConflict((c) => c.columns(['user_id', 'plan_date']).doNothing()).execute();
  }
  const doneToday = sessions.filter((s) => s.finished_at !== null && s.finished_at >= dayStart);
  // A step added later counts only work started after it was added.
  const fits = (s: { since?: string }, d: { started_at: Date }): boolean => s.since === undefined || d.started_at >= new Date(s.since);
  // A plan saved before a unit was taken off (one of easy questions alone) skips it.
  const offered = (s: PlanStep): boolean => s.kind !== 'unit' || unitById(s.unit) !== null;
  const isDone = (s: PlanStep): boolean =>
    s.kind === 'diagnostic' ? profile.diagnosed
      : s.kind === 'lesson' ? read.some((r) => r.skill === s.skill)
        : s.kind === 'unit' ? !offered(s) || !unitToday(s.unit)
        : s.kind === 'practice' ? doneToday.some((d) => d.kind === 'practice' && fits(s, d) && d.title === s.skills.map((k) => SKILLS[k].nameTh).join(' + '))
          : doneToday.some((d) => d.kind === s.kind && (s.kind !== 'review' || fits(s, d)));
  const openMock = sessions.find((s) => s.kind === 'mock' && s.finished_at === null);
  // What is due and what was taught can change after the morning's plan was saved, and so can the rules behind it.
  const size = steps.length, done = steps.map(isDone), fresh = isOldPlan(steps, done) ? { steps: planDay(input(await seenRefs(db, userId))), since: now.toISOString() } : undefined, kept = keepPlan(steps, done, due, fresh);
  if (fresh !== undefined || kept.length !== size) {
    await db.updateTable('daily_plans').set({ steps: JSON.stringify(kept) }).where('user_id', '=', userId).where('plan_date', '=', today)
      .where((e) => e(e.fn<number>('jsonb_array_length', ['steps']), '=', size)).execute();
    steps = kept;
  }
  const plan = steps.filter(offered).map((step): PlanView => ({ step, done: isDone(step), waits: step.kind === 'practice' && step.skills.some((k) => !isTaught(k, taught)) }));
  // A mock takes three hours, so one that is still waiting does not stop a learner who wants another lesson.
  const finished = openMock === undefined && plan.every((x) => x.done || x.step.kind === 'mock');
  const resting = new Set(library().units.filter(({ unit }) => { const u = progress.get(unit.id); return u !== undefined && u.stage === 0 && u.tries > 0 && !unitToday(unit.id); }).map(({ unit }) => unit.skill));
  // Yesterday's leftovers are dropped quietly: every answer in them already counted.
  const left = sessions.find((s) => (s.kind === 'practice' || s.kind === 'review' || s.kind === 'unit') && s.finished_at === null && s.started_at >= dayStart);
  return {
    profile, daysToExam, readiness: readiness(learner, blueprint), ranked, learner, plan, more: finished ? planMore(input(await seenRefs(db, userId)), resting) : [], dueNow: due, answered,
    openMock: openMock?.id ?? null,
    unfinished: left === undefined ? null : { id: left.id, title: left.title },
    recent: sessions.flatMap((s) => (s.finished_at === null || s.result === null ? [] : [{ id: s.id, kind: s.kind, title: s.title, finishedAt: s.finished_at.toISOString(),
      correct: SUBJECT_IDS.reduce((n, k) => n + (s.result?.subjects[k].correct ?? 0), 0), total: SUBJECT_IDS.reduce((n, k) => n + (s.result?.subjects[k].total ?? 0), 0) }])).slice(0, 8),
  };
}

/** Adds the next lesson to today's finished plan and returns the step to open. Pressing twice adds it once. */
export async function continuePlan(db: Db, userId: string, now: Date): Promise<PlanStep> {
  const home = await getHome(db, userId, now);
  if (home === null) throw new StudyError('ตั้งเป้าหมายก่อนเริ่มเรียน');
  const waiting = home.plan.find((p) => !p.done && p.step.kind !== 'mock')?.step;
  if (waiting !== undefined) return waiting;
  const added = home.more.map((s) => (s.kind === 'review' || s.kind === 'practice' ? { ...s, since: now.toISOString() } : s)), [first] = added;
  if (first === undefined) throw new StudyError('ส่งข้อสอบเสมือนจริงที่ทำค้างไว้ก่อน แล้วค่อยเรียนต่อ');
  const before = home.plan.map((p) => p.step), isMock = (s: PlanStep): boolean => s.kind === 'mock';
  const steps = [...before.filter((s) => !isMock(s)), ...added, ...before.filter(isMock)];
  await db.updateTable('daily_plans').set({ steps: JSON.stringify(steps) }).where('user_id', '=', userId).where('plan_date', '=', bangkokDate(now))
    .where((e) => e(e.fn<number>('jsonb_array_length', ['steps']), '=', before.length)).execute();
  return first;
}

export async function markLessonRead(db: Db, userId: string, skill: string, now: Date): Promise<void> {
  if (!isShownSkill(skill)) throw new StudyError('ไม่พบบทเรียนนี้');
  await db.insertInto('lessons_read').values({ user_id: userId, skill, read_at: now }).onConflict((c) => c.columns(['user_id', 'skill']).doNothing()).execute();
}
export const lessonsRead = async (db: Db | Tx, userId: string): Promise<Set<SkillId>> =>
  new Set((await db.selectFrom('lessons_read').where('user_id', '=', userId).select('skill').execute()).map((r) => r.skill));

const reportSchema = z.object({ reason: z.enum(['wrong-key', 'two-answers', 'unclear', 'typo', 'other']), note: z.string().trim().max(1000).default('') });
export async function reportItem(db: Db, userId: string, sessionId: string, position: number, input: unknown, now: Date): Promise<void> {
  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) throw new StudyError('เลือกเหตุผลก่อนส่ง');
  await ownSession(db, userId, sessionId);
  const row = await db.selectFrom('session_items').where('session_id', '=', sessionId).where('position', '=', position).select('ref').executeTakeFirst();
  if (row === undefined) throw new StudyError('ไม่พบข้อนี้');
  await db.insertInto('item_reports').values({ id: randomUUID(), user_id: userId, ref: row.ref, ...parsed.data, created_at: now }).execute();
}

const outcomeSchema = z.object({ analytical: z.boolean(), english: z.boolean(), civics: z.boolean() });
/** Real results are the only thing that can show whether the predicted chances are right. */
export async function reportOutcome(db: Db, userId: string, input: unknown, now: Date): Promise<void> {
  const parsed = outcomeSchema.safeParse(input), home = await getHome(db, userId, now);
  if (!parsed.success || home === null || home.profile.round === UNDECIDED) throw new StudyError('เลือกรอบสอบในหน้าตั้งค่าก่อน');
  if (home.daysToExam !== null && home.daysToExam > 1) throw new StudyError('แจ้งผลได้หลังวันสอบ');
  const row = { passed_analytical: parsed.data.analytical, passed_english: parsed.data.english, passed_civics: parsed.data.civics, reported_at: now };
  await db.insertInto('exam_outcomes').values({ id: randomUUID(), user_id: userId, exam_round: home.profile.round, predicted_pass: home.readiness.pass, ...row })
    .onConflict((c) => c.columns(['user_id', 'exam_round']).doUpdateSet(row)).execute();
}
