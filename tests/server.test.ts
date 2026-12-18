import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkPassword, deleteAccount, hashPassword, signIn, signOut, signUp, userForToken } from '../src/server/auth.ts';
import { connect, type Db } from '../src/server/db.ts';
import { migrate } from '../src/server/migrate.ts';
import * as study from '../src/server/study.ts';
import { abilityOf, newSubjectState } from '../src/engine/learner.ts';
import { DIAGNOSTIC_TOTAL } from '../src/engine/select.ts';
import { HIDDEN_SKILLS, SKILLS } from '../src/engine/taxonomy.ts';
import type { PlanStep } from '../src/engine/daily.ts';
import { everything, library, unitsOf } from '../src/content/library.ts';

const ADMIN = process.env.TEST_DATABASE_ADMIN_URL ?? 'postgres://korpor:korpor_local_only@127.0.0.1:54331/korpor';
// A database of its own for each run, so that two runs at the same time never meet.
const NAME_TEST = `korpor_test_${String(process.pid)}`;
const URL_TEST = ADMIN.replace(/\/[^/]+$/, `/${NAME_TEST}`);
const asAdmin = async (...statements: string[]): Promise<void> => {
  const admin = new pg.Client({ connectionString: ADMIN });
  await admin.connect();
  for (const one of statements) await admin.query(one);
  await admin.end();
};
const NOW = new Date('2027-01-10T04:00:00Z');
const at = (minutes: number): Date => new Date(NOW.getTime() + minutes * 60_000);
let db: Db;
let counter = 0;

beforeAll(async () => {
  await asAdmin(`DROP DATABASE IF EXISTS ${NAME_TEST} WITH (FORCE)`, `CREATE DATABASE ${NAME_TEST}`);
  expect(await migrate(URL_TEST)).toContain('0001_init.sql');
  expect(await migrate(URL_TEST)).toEqual([]);
  db = connect(URL_TEST);
});
afterAll(async () => {
  await db.destroy();
  await asAdmin(`DROP DATABASE IF EXISTS ${NAME_TEST} WITH (FORCE)`);
});

const learner = async (profile: object | null = { education: 'bachelor', round: 'paper-2570', minutes: 45 }, diagnosed = true): Promise<string> => {
  const r = await signUp(db, { name: 'ผู้เรียน', email: `learner${String(++counter)}@example.test`, password: 'long-enough-password' }, NOW);
  if (!r.ok) throw new Error(r.message);
  if (profile !== null) await study.saveProfile(db, r.userId, profile);
  if (diagnosed) await db.updateTable('profiles').set({ diagnosed_at: NOW }).where('user_id', '=', r.userId).execute();
  return r.userId;
};
const keys = async (session: string): Promise<number[]> =>
  (await db.selectFrom('session_items').where('session_id', '=', session).orderBy('position').select('item').execute()).map((r) => r.item.answer);
const answer = (position: number, choice: number | null, extra: object = {}) => ({ position, choice, guessed: false, seconds: 20, ...extra });

describe('accounts', () => {
  it('stores salted hashes and checks them', async () => {
    const [a, b] = await Promise.all([hashPassword('correct horse battery'), hashPassword('correct horse battery')]);
    expect(a).not.toBe(b);
    expect(a).not.toContain('horse');
    expect(await checkPassword('correct horse battery', a)).toBe(true);
    expect(await checkPassword('wrong', a)).toBe(false);
    expect(await checkPassword('x', 'plain')).toBe(false);
  });
  it('signs up, recognises the session, expires it and signs out', async () => {
    const r = await signUp(db, { name: ' นที ', email: ' NATEE@Example.test ', password: 'long-enough-password' }, NOW);
    if (!r.ok) throw new Error(r.message);
    expect(await userForToken(db, r.token, NOW)).toEqual({ id: r.userId, name: 'นที' });
    expect(await userForToken(db, r.token, new Date(r.expiresAt.getTime() + 1))).toBeNull();
    expect(await userForToken(db, 'forged', NOW)).toBeNull();
    expect(await userForToken(db, undefined, NOW)).toBeNull();
    const stored = await db.selectFrom('auth_sessions').where('user_id', '=', r.userId).select('token_hash').executeTakeFirstOrThrow();
    expect(stored.token_hash.toString('base64url')).not.toBe(r.token);
    await signOut(db, r.token);
    expect(await userForToken(db, r.token, NOW)).toBeNull();
    expect(await signIn(db, { email: 'natee@example.test', password: 'long-enough-password' }, NOW)).toMatchObject({ ok: true, userId: r.userId });
    expect(await signUp(db, { name: 'x', email: 'natee@example.test', password: 'another-password' }, NOW)).toMatchObject({ ok: false });
  });
  it('refuses weak input and limits repeated tries', async () => {
    expect(await signUp(db, { name: 'x', email: 'bad', password: 'long-enough-password' }, NOW)).toMatchObject({ ok: false });
    expect(await signUp(db, { name: 'x', email: 'a@b.test', password: '7-chars' }, NOW)).toMatchObject({ ok: false });
    expect(await signUp(db, { name: 'x', email: 'eight@b.test', password: '8-chars!' }, NOW)).toMatchObject({ ok: true });
    expect(await signIn(db, {}, NOW)).toMatchObject({ ok: false });
    const tries = [];
    for (let i = 0; i < 10; i++) tries.push(await signIn(db, { email: 'nobody@example.test', password: 'guess' }, NOW));
    expect(tries[0]).toEqual({ ok: false, message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
    expect(tries[9]).toMatchObject({ message: expect.stringContaining('รอ 15 นาที') as unknown });
    expect(await signIn(db, { email: 'nobody@example.test', password: 'guess' }, at(16))).toMatchObject({ message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
  });
  it('limits tries from one network address across accounts', async () => {
    const from = '203.0.113.7';
    const tries = [];
    for (let i = 0; i < 61; i++) tries.push(await signIn(db, { email: `many${String(i)}@example.test`, password: 'guess' }, at(60), from));
    expect(tries[59]).toEqual({ ok: false, message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
    expect(tries[60]).toMatchObject({ message: expect.stringContaining('รอ 15 นาที') as unknown });
    expect(await signUp(db, { name: 'x', email: 'many-up@example.test', password: 'long-enough-password' }, at(60), from)).toMatchObject({ ok: false });
    expect(await signIn(db, { email: 'other@example.test', password: 'guess' }, at(60), '203.0.113.8')).toMatchObject({ message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
    expect(JSON.stringify(await db.selectFrom('auth_attempts').select('bucket').execute())).not.toContain(from);
  }, 240_000);
});

describe('profile', () => {
  it('rejects a round that is closed to the level', async () => {
    const id = await learner(null, false);
    await expect(study.saveProfile(db, id, { education: 'below-bachelor', round: 'eexam-2570-may', minutes: 30 })).rejects.toThrow(study.StudyError);
    await expect(study.saveProfile(db, id, { education: 'bachelor', round: 'paper-2570', minutes: 5 })).rejects.toThrow();
    await study.saveProfile(db, id, { education: 'below-bachelor', round: 'eexam-2570-mar', minutes: '30' });
    expect(await study.getProfile(db, id)).toEqual({ education: 'below-bachelor', round: 'eexam-2570-mar', examDate: '2027-03-27', minutes: 30, diagnosed: false });
    expect(study.daysUntil('2027-03-27', NOW)).toBe(76);
    expect(study.daysUntil(null, NOW)).toBeNull();
  });
  it('needs a goal before studying', async () => {
    const id = await learner(null, false);
    expect(await study.getHome(db, id, NOW)).toBeNull();
    await expect(study.startDiagnostic(db, id, NOW)).rejects.toThrow('ตั้งเป้าหมาย');
  });
});

describe('level check', () => {
  it('adapts, hides keys until the end, and unlocks the plan', async () => {
    const id = await learner(undefined, false);
    expect((await study.getHome(db, id, NOW))?.plan.map((p) => p.step.kind)).toEqual(['diagnostic']);
    const s = await study.startDiagnostic(db, id, NOW);
    expect(await study.startDiagnostic(db, id, NOW)).toBe(s);
    await expect(study.finishSession(db, id, s, NOW)).rejects.toThrow('ทำให้ครบ');
    for (let i = 0; i < DIAGNOSTIC_TOTAL; i++) {
      const view = await study.getSession(db, id, s, NOW);
      expect(view.items).toHaveLength(i + 1);
      expect(JSON.stringify(view)).not.toMatch(/"answer":|"steps":/);
      const r = await study.answerItem(db, id, s, answer(i, (await keys(s))[i] ?? 0), NOW);
      expect(r.feedback).toBeNull();
      expect(r.finished).toBe(i === DIAGNOSTIC_TOTAL - 1);
    }
    const done = await study.getSession(db, id, s, NOW);
    expect(done.result?.skills.length).toBeGreaterThan(8);
    expect(done.items[0]?.feedback?.correct).toBe(true);
    const home = await study.getHome(db, id, NOW);
    expect(home?.profile.diagnosed).toBe(true);
    expect(home?.plan.map((p) => p.step.kind)).toContain('practice');
    expect(home?.readiness.pass).toBeGreaterThan(0);
    await expect(study.startDiagnostic(db, id, NOW)).rejects.toThrow('วัดระดับไปแล้ว');
  });
});

describe('practice', () => {
  it('gives feedback once, updates ability and stores facts for review', async () => {
    const id = await learner();
    const s = await study.startPractice(db, id, { skills: ['en-vocabulary'], count: 5 }, NOW);
    const open = await study.getSession(db, id, s, NOW);
    expect(open.items.every((i) => i.feedback === null)).toBe(true);
    expect(JSON.stringify(open)).not.toMatch(/"answer":|"steps":/);
    const k = await keys(s);
    const first = await study.answerItem(db, id, s, answer(0, k[0] ?? 0), NOW);
    expect(first.feedback).toMatchObject({ correct: true, answer: k[0] });
    const again = await study.answerItem(db, id, s, answer(0, ((k[0] ?? 0) + 1) % 4), NOW);
    expect(again.feedback?.correct).toBe(true);
    expect((await study.loadLearner(db, id)).english.answered['en-vocabulary']).toBe(1);
    for (let i = 1; i < 5; i++) await study.answerItem(db, id, s, answer(i, ((k[i] ?? 0) + 1) % 4), NOW);
    const result = await study.getSession(db, id, s, NOW);
    expect(result.result?.subjects.english).toMatchObject({ correct: 1, total: 5 });
    expect(result.again).toEqual([]);
    expect((await db.selectFrom('memory_cards').where('user_id', '=', id).selectAll().execute())).toHaveLength(5);

    const later = at(60 * 24 * 2);
    // Questions met before their unit was taken wait: a review keeps what was learned.
    expect((await study.getHome(db, id, later))?.dueNow).toBe(0);
    await expect(study.startReview(db, id, 10, later)).rejects.toThrow('ไม่มีข้อ');
    await db.deleteFrom('daily_plans').where('user_id', '=', id).execute();
    await db.insertInto('unit_progress').values(unitsOf('en-vocabulary').map(({ unit }) => ({ user_id: id, unit: unit.id, step: 0, tries: 0, stage: 3, due_at: null, updated_at: NOW }))).execute();
    const home = await study.getHome(db, id, later);
    expect(home?.dueNow).toBeGreaterThanOrEqual(4);
    expect(home?.plan[0]?.step.kind).toBe('review');
    expect((await study.getSession(db, id, s, later)).again).toEqual(['en-vocabulary']);
    const review = await study.startReview(db, id, 10, later);
    const rk = await keys(review);
    for (let i = 0; i < rk.length; i++) await study.answerItem(db, id, review, answer(i, rk[i] ?? 0), later);
    expect((await study.getHome(db, id, later))?.plan.find((p) => p.step.kind === 'review')?.done).toBe(true);
    await expect(study.startReview(db, await learner(), 5, NOW)).rejects.toThrow('ไม่มีข้อ');
  });
  it('drops a planned review once nothing is due, so the day can be finished', async () => {
    const id = await learner(), unit = unitsOf('en-vocabulary')[0]?.unit.id ?? '';
    const save = async (steps: PlanStep[]): Promise<void> => {
      await db.deleteFrom('daily_plans').where('user_id', '=', id).execute();
      await db.insertInto('daily_plans').values({ user_id: id, plan_date: '2027-01-10', steps: JSON.stringify(steps) }).execute();
    };
    const learn: PlanStep = { kind: 'unit', minutes: 12, unit, why: 'learn' };
    await save([{ kind: 'review', minutes: 2, count: 3 }, learn]);
    expect((await study.getHome(db, id, NOW))?.plan).toEqual([{ step: learn, done: false, waits: false }]);
    expect((await db.selectFrom('daily_plans').where('user_id', '=', id).select('steps').executeTakeFirstOrThrow()).steps).toEqual([learn]);
    await save([{ kind: 'review', minutes: 2, count: 3 }]);
    const home = await study.getHome(db, id, NOW);
    expect(home?.plan).toEqual([]);
    expect(home?.more.length).toBeGreaterThan(0);
    expect(await study.continuePlan(db, id, NOW)).toEqual(home?.more[0]);
  });
  it('makes the open part of a plan again when it was saved under the old rules', async () => {
    const id = await learner(), unit = unitsOf('admin-org')[0]?.unit.id ?? '';
    await db.insertInto('unit_progress').values({ user_id: id, unit, step: 0, tries: 1, stage: 1, due_at: at(60 * 24 * 3), updated_at: NOW }).execute();
    const steps: PlanStep[] = [{ kind: 'review', minutes: 2, count: 3 }, { kind: 'unit', minutes: 12, unit, why: 'learn' }, { kind: 'practice', minutes: 31, count: 23, skills: ['good-gov', 'admin-org'], why: 'find-level' }];
    await db.insertInto('daily_plans').values({ user_id: id, plan_date: '2027-01-10', steps: JSON.stringify(steps) }).execute();
    const plan = (await study.getHome(db, id, NOW))?.plan ?? [];
    expect(plan[0]).toEqual({ step: steps[1], done: true, waits: false });
    expect(plan.length).toBeGreaterThan(1);
    expect(plan.slice(1).every((p) => !p.done && p.step.kind !== 'review' && !(p.step.kind === 'practice' && p.step.why === 'find-level'))).toBe(true);
    expect((await study.getHome(db, id, at(1)))?.plan).toEqual(plan);
  });
  it('leaves out a planned unit that is no longer offered', async () => {
    const id = await learner(), steps: PlanStep[] = [{ kind: 'unit', minutes: 12, unit: 'symbolic-walk', why: 'learn' }, { kind: 'unit', minutes: 12, unit: 'symbolic-times', why: 'learn' }];
    await db.insertInto('daily_plans').values({ user_id: id, plan_date: '2027-01-10', steps: JSON.stringify(steps) }).execute();
    const plan = (await study.getHome(db, id, NOW))?.plan ?? [];
    expect(plan.flatMap((p) => (p.step.kind === 'unit' ? [p.step.unit] : []))).not.toContain('symbolic-walk');
    expect(plan.some((p) => p.step.kind === 'unit' && p.step.unit === 'symbolic-times')).toBe(true);
  });
  it('offers a start only for steps that can be started', async () => {
    const id = await learner(), home = await study.getHome(db, id, NOW), practice = home?.plan.find((p) => p.step.kind === 'practice');
    expect(practice).toMatchObject({ done: false, waits: true });
    const unit = home?.plan.flatMap((p) => (p.step.kind === 'unit' ? [p.step.unit] : [])) ?? [];
    await db.insertInto('unit_progress').values(unit.map((u) => ({ user_id: id, unit: u, step: 0, tries: 0, stage: 1, due_at: at(60 * 24 * 3), updated_at: NOW }))).execute();
    const after = (await study.getHome(db, id, NOW))?.plan.filter((p) => !p.done) ?? [];
    expect(after.length).toBeGreaterThan(0);
    for (const { step, waits } of after) {
      expect(waits).toBe(false);
      if (step.kind === 'practice') await study.startPractice(db, id, { skills: step.skills, count: step.count, taughtOnly: true }, NOW);
    }
  });
  it('serves new questions next time and accepts early finish', async () => {
    const id = await learner();
    const refs = async (s: string) => (await db.selectFrom('session_items').where('session_id', '=', s).select('ref').execute()).map((r) => r.ref);
    const one = await study.startPractice(db, id, { skills: ['en-grammar', 'series'], count: 10 }, NOW);
    const two = await study.startPractice(db, id, { skills: ['en-grammar', 'series'], count: 10 }, at(5));
    const a = await refs(one), b = await refs(two);
    expect(b.filter((r) => a.includes(r))).toEqual([]);
    await study.answerItem(db, id, one, answer(0, 1), NOW);
    expect((await study.getHome(db, id, at(5)))?.unfinished?.id).toBe(two);
    await study.finishSession(db, id, one, at(1));
    await study.finishSession(db, id, one, at(2));
    const view = await study.getSession(db, id, one, at(2));
    expect(view.finished).toBe(true);
    expect(view.items).toHaveLength(1);
  });
  it('treats a declared guess as not knowing', async () => {
    const id = await learner();
    const s = await study.startPractice(db, id, { skills: ['series'], count: 5 }, NOW);
    await study.answerItem(db, id, s, answer(0, (await keys(s))[0] ?? 0, { guessed: true }), NOW);
    expect(abilityOf((await study.loadLearner(db, id)).analytical, 'series').mean).toBeLessThan(0);
  });
  it('rejects bad requests', async () => {
    const id = await learner();
    await expect(study.startPractice(db, id, { skills: ['nope'], count: 5 }, NOW)).rejects.toThrow();
    await expect(study.startPractice(db, id, { skills: [], count: 5 }, NOW)).rejects.toThrow();
    const s = await study.startPractice(db, id, { skills: ['series'], count: 5 }, NOW);
    await expect(study.answerItem(db, id, s, answer(0, 9), NOW)).rejects.toThrow();
    await expect(study.answerItem(db, id, s, answer(0, null), NOW)).rejects.toThrow();
    await expect(study.answerItem(db, id, s, answer(99, 1), NOW)).rejects.toThrow('ไม่พบข้อนี้');
    await expect(study.getSession(db, id, "' OR 1=1 --", NOW)).rejects.toThrow('ไม่พบ');
  });
});

describe('mock exam', () => {
  it('keeps the clock and answers on the server, and scores each subject', async () => {
    const id = await learner({ education: 'master', round: 'paper-2570', minutes: 60 });
    const s = await study.startMock(db, id, NOW);
    const view = await study.getSession(db, id, s, at(10));
    expect(view.items).toHaveLength(100);
    expect(view.secondsLeft).toBe(170 * 60);
    expect(JSON.stringify(view)).not.toMatch(/"answer":|"steps":|"trap":/);
    const k = await keys(s);
    await expect(study.answerItem(db, id, s, answer(0, 1), at(1))).rejects.toThrow();
    const subject = view.items.map((i) => SKILLS[i.skill].subject);
    const seen = { analytical: 0, english: 0, civics: 0 }, aim = { analytical: 40, english: 12, civics: 20 };
    for (let i = 0; i < 100; i++) {
      const sub = subject[i] ?? 'english';
      const right = seen[sub]++ < aim[sub];
      await study.saveMockAnswer(db, id, s, answer(i, right ? (k[i] ?? 0) : ((k[i] ?? 0) + 1) % 4, { flagged: i === 3, seconds: 60 }), at(20));
    }
    await study.saveMockAnswer(db, id, s, answer(0, k[0] ?? 0, { seconds: 5 }), at(30));
    expect((await study.getHome(db, id, at(31)))?.openMock).toBe(s);
    expect(await study.startMock(db, id, at(31))).toBe(s);
    const back = await study.getSession(db, id, s, at(40));
    expect(back.items[3]).toMatchObject({ flagged: true, seconds: 60 });
    expect(back.items[0]?.seconds).toBe(60);
    await study.finishSession(db, id, s, at(100));
    const done = await study.getSession(db, id, s, at(100));
    expect(done.result?.passed).toBe(false);
    expect(done.result?.subjects).toMatchObject({ analytical: { correct: 40, need: 33, passed: true }, english: { correct: 12, need: 13, passed: false }, civics: { correct: 20, need: 15, passed: true } });
    expect(done.items[5]?.feedback?.steps.length).toBeGreaterThan(0);
    await expect(study.saveMockAnswer(db, id, s, answer(1, 1), at(101))).rejects.toThrow('หมดเวลา');
    const answered = Object.values((await study.loadLearner(db, id)).civics.answered).reduce((a, b) => a + b, 0);
    expect(answered).toBe(25);
  });
  it('closes itself when time is up, and a new one can start', async () => {
    const id = await learner();
    const s = await study.startMock(db, id, NOW);
    await study.saveMockAnswer(db, id, s, answer(0, 1), at(5));
    await expect(study.saveMockAnswer(db, id, s, answer(1, 1), at(181))).rejects.toThrow('หมดเวลา');
    const view = await study.getSession(db, id, s, at(181));
    expect(view.finished).toBe(true);
    expect(view.result?.unanswered).toBe(99);
    expect(await study.startMock(db, id, at(182))).not.toBe(s);
    const other = await study.startMock(db, id, at(400));
    expect((await study.getSession(db, id, other, at(400))).finished).toBe(false);
  });
});

describe('units', () => {
  const DAY = 24 * 60;
  const run = async (id: string, unit: string, right: number, when: Date, extra: object = {}): Promise<string> => {
    const s = await study.startGate(db, id, unit, when), k = await keys(s);
    expect(k).toHaveLength(5);
    for (let i = 0; i < 5; i++) await study.answerItem(db, id, s, answer(i, i < right ? (k[i] ?? 0) : ((k[i] ?? 0) + 1) % 4, extra), when);
    return s;
  };
  const refs = async (s: string) => (await db.selectFrom('session_items').where('session_id', '=', s).select('ref').execute()).map((r) => r.ref);

  it('passes on new questions, then returns on later days with others', async () => {
    const id = await learner();
    const one = await run(id, 'gov-plans', 4, NOW);
    expect((await study.unitProgress(db, id)).get('gov-plans')).toMatchObject({ stage: 1, dueAt: at(2 * DAY) });
    expect((await study.loadLearner(db, id)).civics.answered['good-gov']).toBe(5);
    expect(await db.selectFrom('memory_cards').where('user_id', '=', id).select('ref').execute()).toEqual([]);
    const plan = async (when: Date) => (await study.getHome(db, id, when))?.plan.filter((p) => p.step.kind === 'unit').map((p) => ({ ...p.step, done: p.done }));
    const back = at(2 * DAY);
    expect(await plan(back)).toContainEqual({ kind: 'unit', minutes: 5, unit: 'gov-plans', why: 'return', done: false });
    const two = await run(id, 'gov-plans', 5, back);
    expect(await plan(back)).toContainEqual({ kind: 'unit', minutes: 5, unit: 'gov-plans', why: 'return', done: true });
    const three = await run(id, 'gov-plans', 5, at(9 * DAY));
    expect((await study.unitProgress(db, id)).get('gov-plans')).toMatchObject({ stage: 3, dueAt: null });
    expect(new Set([...(await refs(one)), ...(await refs(two)), ...(await refs(three))]).size).toBe(15);
  });
  it('goes on after a finished plan, once per request', async () => {
    const id = await learner();
    const home = async (m: number) => { const h = await study.getHome(db, id, at(m)); if (h === null) throw new Error('no plan'); return h; };
    const finish = async (m: number): Promise<void> => {
      for (const { step, done } of (await home(m)).plan) {
        if (done) continue;
        if (step.kind === 'unit') await run(id, step.unit, 5, at(m));
        else if (step.kind === 'lesson') await study.markLessonRead(db, id, step.skill, at(m));
        else if (step.kind === 'practice') {
          const s = await study.startPractice(db, id, { skills: step.skills, count: step.count, taughtOnly: true }, at(m)), k = await keys(s);
          for (let i = 0; i < k.length; i++) await study.answerItem(db, id, s, answer(i, k[i] ?? 0), at(m));
        }
      }
    };
    const first = await home(0);
    expect(first.more).toEqual([]);
    // Nothing is added while there is work left; the learner is sent to it.
    expect(await study.continuePlan(db, id, at(0))).toEqual(first.plan[0]?.step);
    expect((await home(0)).plan).toHaveLength(first.plan.length);
    await finish(1);
    const ready = await home(2);
    expect(ready.plan.every((p) => p.done)).toBe(true);
    expect(ready.more.map((s) => s.kind)).toContain('practice');
    const [a, b] = await Promise.all([study.continuePlan(db, id, at(3)), study.continuePlan(db, id, at(3))]);
    expect(a).toEqual(b);
    const after = await home(4);
    expect(after.plan).toHaveLength(ready.plan.length + ready.more.length);
    // The same topic was practised before the step was added, and that does not count for it.
    expect(after.plan.slice(ready.plan.length).map((p) => p.done)).toEqual(ready.more.map(() => false));
    expect(after.more).toEqual([]);
    await finish(5);
    expect((await home(6)).more.length).toBeGreaterThan(0);
    // Tomorrow starts with a plan of its own.
    expect((await home(DAY)).plan.length).toBeLessThanOrEqual(5);
    await expect(study.continuePlan(db, await learner(null, false), at(0))).rejects.toThrow('ตั้งเป้าหมาย');
  });
  it('practises only what was taught when asked to', async () => {
    const id = await learner(), start = (skills: string[]) => study.startPractice(db, id, { skills, count: 6, taughtOnly: true }, NOW);
    const asked = (s: string) => db.selectFrom('session_items').where('session_id', '=', s).select(['skill', 'pattern']).execute();
    await expect(start(['good-gov'])).rejects.toThrow(`เรียนเรื่อง${SKILLS['good-gov'].nameTh}ก่อน`);
    // Opening the recap page does not stand in for the units.
    await study.markLessonRead(db, id, 'good-gov', NOW);
    await expect(start(['good-gov'])).rejects.toThrow('ก่อน');
    await run(id, 'gov-plans', 4, NOW);
    expect(new Set((await asked(await start(['good-gov']))).map((r) => r.pattern))).toEqual(new Set(['good-gov.plans']));
    await expect(start(['good-gov', 'puzzle'])).rejects.toThrow(`เรียนเรื่อง${SKILLS.puzzle.nameTh}ก่อน`);
    await run(id, 'puzzle-pick-more', 4, NOW);
    expect(new Set((await asked(await start(['good-gov', 'puzzle']))).map((r) => r.pattern))).toEqual(new Set(['good-gov.plans', 'puzzle.pick']));
  });
  it('does not count guesses, and explains the choice that was made', async () => {
    const id = await learner();
    const s = await run(id, 'grammar-agreement', 5, NOW, { guessed: true });
    expect((await study.unitProgress(db, id)).get('grammar-agreement')).toMatchObject({ stage: 0, tries: 1 });
    expect((await study.getSession(db, id, s, NOW))).toMatchObject({ kind: 'unit', unit: 'grammar-agreement', finished: true });
    const next = await study.startGate(db, id, 'grammar-agreement', at(1)), k = await keys(next), wrong = ((k[0] ?? 0) + 1) % 4;
    const { feedback } = await study.answerItem(db, id, next, answer(0, wrong), at(1));
    const item = (await db.selectFrom('session_items').where('session_id', '=', next).where('position', '=', 0).select('item').executeTakeFirstOrThrow()).item;
    expect(feedback).toMatchObject({ correct: false, why: item.why?.[wrong], learn: null });
  });
  it('continues an open test, hides its keys, and forgets one left early', async () => {
    const id = await learner();
    const s = await study.startGate(db, id, 'reading-evidence', NOW);
    expect(await study.startGate(db, id, 'reading-evidence', at(3))).toBe(s);
    const view = await study.getSession(db, id, s, NOW);
    expect(JSON.stringify(view)).not.toMatch(/"answer":|"steps":|"why":/);
    // The questions on one passage follow each other, so the learner reads it once.
    const texts = view.items.map((i, n) => i.stimulus?.id ?? `alone ${String(n)}`);
    expect(texts.filter((t, n) => t !== texts[n - 1]).length).toBe(new Set(texts).size);
    expect((await study.getHome(db, id, at(3)))?.unfinished?.id).toBe(s);
    await study.answerItem(db, id, s, answer(0, (await keys(s))[0] ?? 0), NOW);
    await study.finishSession(db, id, s, at(4));
    expect((await study.unitProgress(db, id)).get('reading-evidence')).toBeUndefined();
  });
  it('practises a unit again and again with other questions, even after it was passed', async () => {
    const id = await learner();
    await run(id, 'gov-plans', 5, NOW);
    const left = await study.unitPracticeLeft(db, id, 'gov-plans') ?? 0, met = new Set<string>();
    const one = await study.startUnitPractice(db, id, 'gov-plans', at(1)), first = await refs(one);
    first.forEach((r) => met.add(r));
    expect(first.every((r) => r.startsWith('bank:'))).toBe(true);
    expect(first.length).toBe(Math.min(10, left));
    expect(await study.unitPracticeLeft(db, id, 'gov-plans')).toBe(left - first.length);
    await study.answerItem(db, id, one, answer(0, 0), at(1));
    await study.finishSession(db, id, one, at(2));
    expect((await study.getSession(db, id, one, at(2))).practised).toBe('gov-plans');
    expect((await study.unitProgress(db, id)).get('gov-plans')?.stage).toBe(1);
    for (let i = 0; i < 2; i++) (await refs(await study.startUnitPractice(db, id, 'symbolic-struck', at(3 + i)))).forEach((r) => { expect(met.has(r)).toBe(false); met.add(r); });
    expect(await study.unitPracticeLeft(db, id, 'symbolic-struck')).toBeNull();
    await expect(study.startUnitPractice(db, id, 'nope', NOW)).rejects.toThrow('ไม่พบบทนี้');
  });
  it('serves the generated unit on its own level', async () => {
    const id = await learner();
    const s = await study.startGate(db, id, 'symbolic-times', NOW);
    expect((await refs(s)).every((r) => r.startsWith('gen:symbolic-times:4:'))).toBe(true);
    // A unit of basics, whose test was easy questions alone, is not offered.
    await expect(study.startGate(db, id, 'symbolic-walk', NOW)).rejects.toThrow('ไม่พบบทนี้');
  });
  it('remembers the screen the learner left and keeps it through a test', async () => {
    const id = await learner();
    await study.reachUnitStep(db, id, 'gov-plans', 6, NOW);
    await study.reachUnitStep(db, id, 'gov-plans', 2, NOW);
    expect((await study.unitProgress(db, id)).get('gov-plans')?.step).toBe(2);
    // Looking at the first screen again does not make a started unit read as new.
    await study.reachUnitStep(db, id, 'gov-plans', 0, NOW);
    expect((await study.unitProgress(db, id)).get('gov-plans')?.step).toBe(1);
    await study.reachUnitStep(db, id, 'gov-plans', 999, NOW);
    await run(id, 'gov-plans', 4, NOW);
    expect((await study.unitProgress(db, id)).get('gov-plans')).toMatchObject({ step: library().units.find((u) => u.unit.id === 'gov-plans')?.unit.steps.length, stage: 1 });
    await expect(study.reachUnitStep(db, id, 'nope', 1, NOW)).rejects.toThrow('ไม่พบบทนี้');
    await expect(study.reachUnitStep(db, id, 'gov-plans', -1, NOW)).rejects.toThrow();
    await expect(study.startGate(db, id, 'nope', NOW)).rejects.toThrow('ไม่พบบทนี้');
    await expect(study.startGate(db, await learner(null, false), 'gov-plans', NOW)).rejects.toThrow('ตั้งเป้าหมาย');
  });
  it('knows the lesson and the test a learner left half done', async () => {
    const id = await learner();
    expect(await study.unitToResume(db, id)).toBeNull();
    await study.reachUnitStep(db, id, 'gov-plans', 3, NOW);
    await study.reachUnitStep(db, id, 'grammar-agreement', 2, at(1));
    expect(await study.unitToResume(db, id)).toBe('grammar-agreement');
    expect(await study.gateWaiting(db, id, 'gov-plans')).toBe(false);
    const s = await study.startGate(db, id, 'gov-plans', at(2));
    expect(await study.gateWaiting(db, id, 'gov-plans')).toBe(true);
    expect(await study.startGate(db, id, 'gov-plans', at(3))).toBe(s);
    await run(id, 'grammar-agreement', 5, at(4));
    expect(await study.unitToResume(db, id)).toBe('gov-plans');
  });
  it('points a miss in practice to the unit that teaches the question', async () => {
    const id = await learner();
    const miss = async (skills: string[], extra: object = {}) => { const s = await study.startPractice(db, id, { skills, count: 5 }, NOW); const k = (await keys(s))[0] ?? 0; return (await study.answerItem(db, id, s, answer(0, (k + 1) % 4, extra), NOW)).feedback?.learn; };
    // The practice level follows the learner, so the unit is the one that teaches the question actually asked.
    const learn = await miss(['symbolic']), taught = unitsOf('symbolic').find((u) => learn?.href === `/unit/${u.unit.id}`)?.unit;
    expect(learn?.label).toBe(`เรียนบท “${taught?.title ?? ''}”`);
    expect((await miss(['puzzle']))?.href).toMatch(/^\/unit\/puzzle-/);
    const s = await study.startPractice(db, id, { skills: ['table'], count: 5 }, NOW), k = await keys(s);
    expect((await study.answerItem(db, id, s, answer(0, k[0] ?? 0), NOW)).feedback?.learn).toBeNull();
    expect((await study.answerItem(db, id, s, answer(1, k[1] ?? 0, { guessed: true }), NOW)).feedback?.learn).not.toBeNull();
  });
  it('practises one method when asked', async () => {
    const id = await learner();
    const s = await study.startPractice(db, id, { skills: ['math-percent'], count: 10, pattern: 'math.interest' }, NOW);
    const rows = await db.selectFrom('session_items').where('session_id', '=', s).select('pattern').execute();
    expect(rows).toHaveLength(10);
    expect(new Set(rows.map((r) => r.pattern))).toEqual(new Set(['math.interest']));
    for (const bad of [{ skills: ['series'], pattern: 'math.interest' }, { skills: ['math-percent'], pattern: 'toString' }, { skills: ['math-percent', 'series'], pattern: 'math.interest' }, { skills: ['math-percent'], pattern: 'math.discount' }])
      await expect(study.startPractice(db, id, { ...bad, count: 10 }, NOW)).rejects.toThrow('ไม่พบวิธี');
  });
});

describe('privacy between learners', () => {
  it('hides sessions from everyone else', async () => {
    const [a, b] = [await learner(), await learner()];
    const s = await study.startPractice(db, a, { skills: ['series'], count: 5 }, NOW);
    const m = await study.startMock(db, a, NOW);
    await expect(study.getSession(db, b, s, NOW)).rejects.toThrow('ไม่พบ');
    await expect(study.answerItem(db, b, s, answer(0, 1), NOW)).rejects.toThrow('ไม่พบ');
    await expect(study.saveMockAnswer(db, b, m, answer(0, 1), NOW)).rejects.toThrow('ไม่พบ');
    await expect(study.finishSession(db, b, s, NOW)).rejects.toThrow('ไม่พบ');
    await expect(study.reportItem(db, b, s, 0, { reason: 'typo' }, NOW)).rejects.toThrow('ไม่พบ');
    const g = await study.startGate(db, a, 'gov-plans', NOW);
    await study.reachUnitStep(db, a, 'gov-plans', 3, NOW);
    await expect(study.getSession(db, b, g, NOW)).rejects.toThrow('ไม่พบ');
    await expect(study.answerItem(db, b, g, answer(0, 1), NOW)).rejects.toThrow('ไม่พบ');
    expect(await study.startGate(db, b, 'gov-plans', NOW)).not.toBe(g);
    expect((await study.unitProgress(db, b)).size).toBe(0);
    expect((await study.getHome(db, b, NOW))?.recent).toEqual([]);
  });
});

describe('lessons, reports, results', () => {
  it('records each once', async () => {
    const id = await learner();
    await study.markLessonRead(db, id, 'series', NOW);
    await study.markLessonRead(db, id, 'series', NOW);
    expect([...(await study.lessonsRead(db, id))]).toEqual(['series']);
    await expect(study.markLessonRead(db, id, 'nope', NOW)).rejects.toThrow();
    const s = await study.startPractice(db, id, { skills: ['series'], count: 5 }, NOW);
    await study.reportItem(db, id, s, 0, { reason: 'unclear', note: ' อ่านแล้วงง ' }, NOW);
    expect(await db.selectFrom('item_reports').where('user_id', '=', id).select(['reason', 'note', 'status']).execute()).toEqual([{ reason: 'unclear', note: 'อ่านแล้วงง', status: 'open' }]);
    await expect(study.reportItem(db, id, s, 0, { reason: 'bogus' }, NOW)).rejects.toThrow();
    await expect(study.reportItem(db, id, s, 77, { reason: 'typo' }, NOW)).rejects.toThrow();
  });
  it('takes the real result only after the exam', async () => {
    const id = await learner();
    const result = { analytical: true, english: true, civics: false };
    await expect(study.reportOutcome(db, id, result, NOW)).rejects.toThrow('หลังวันสอบ');
    const after = new Date('2027-09-30T03:00:00Z');
    await study.reportOutcome(db, id, result, after);
    await study.reportOutcome(db, id, { ...result, civics: true }, after);
    const rows = await db.selectFrom('exam_outcomes').where('user_id', '=', id).selectAll().execute();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ passed_civics: true, exam_round: 'paper-2570' });
  });
  it('keeps hidden topics out of reach, and keeps what was learned in them', async () => {
    const id = await learner();
    for (const skill of HIDDEN_SKILLS) {
      await expect(study.startPractice(db, id, { skills: [skill], count: 5 }, NOW)).rejects.toThrow();
      await expect(study.markLessonRead(db, id, skill, NOW)).rejects.toThrow('ไม่พบบทเรียนนี้');
    }
    // Someone who studied usage before it was hidden: the unit was passed and a question waits for review.
    const old = everything().catalog.get('usage')?.[0]?.[0], s = await study.startPractice(db, id, { skills: ['en-vocabulary'], count: 3 }, NOW);
    await study.answerItem(db, id, s, answer(0, (await keys(s))[0] ?? 0), NOW);
    const card = await db.selectFrom('memory_cards').where('user_id', '=', id).select('card').executeTakeFirstOrThrow();
    await db.deleteFrom('memory_cards').where('user_id', '=', id).execute();
    await db.insertInto('memory_cards').values({ user_id: id, ref: old?.ref ?? '', skill: 'usage', due_at: NOW, card: JSON.stringify(card.card) }).execute();
    await db.insertInto('unit_progress').values(unitsOf('usage', everything()).map(({ unit }) => ({ user_id: id, unit: unit.id, step: 0, tries: 1, stage: 3, due_at: null, updated_at: NOW }))).execute();
    const later = at(60 * 24 * 3), home = await study.getHome(db, id, later);
    expect(home?.dueNow).toBe(0);
    expect(JSON.stringify(home?.plan)).not.toMatch(new RegExp(`"(${[...HIDDEN_SKILLS].join('|')})"`));
    await expect(study.startReview(db, id, 10, later)).rejects.toThrow('ไม่มีข้อ');
    expect(await study.unitToResume(db, id)).toBeNull();
    // Nothing is deleted: the answers stay, for the day the topic comes back.
    expect(await db.selectFrom('memory_cards').where('user_id', '=', id).where('skill', '=', 'usage').select('ref').execute()).toHaveLength(1);
    expect(abilityOf((await study.loadLearner(db, id)).analytical, 'usage').mean).toBe(0);
  });
  it('upgrades a state saved before a skill existed', async () => {
    const id = await learner();
    const old = newSubjectState('civics');
    const cut = { ...old, skills: old.skills.slice(0, -1), mean: old.mean.slice(0, -1).map(() => 0.5), cov: old.cov.slice(0, -1).map((r) => r.slice(0, -1)) };
    await db.insertInto('learner_states').values({ user_id: id, subject: 'civics', state: JSON.stringify(cut) }).execute();
    const s = (await study.loadLearner(db, id)).civics;
    expect(s.skills).toEqual(old.skills);
    expect(abilityOf(s, 'tort').mean).toBeCloseTo(1);
    expect(abilityOf(s, 'ethics').mean).toBeCloseTo(0.5);
  });
});

describe('account deletion', () => {
  it('needs the password and removes everything', async () => {
    const id = await learner();
    await study.startPractice(db, id, { skills: ['series'], count: 5 }, NOW);
    await study.reachUnitStep(db, id, 'gov-plans', 3, NOW);
    expect(await deleteAccount(db, id, 'wrong', NOW)).not.toBeNull();
    expect(await db.selectFrom('users').where('id', '=', id).select('id').execute()).toHaveLength(1);
    expect(await deleteAccount(db, id, 'long-enough-password', NOW)).toBeNull();
    expect(await db.selectFrom('users').where('id', '=', id).select('id').execute()).toEqual([]);
    for (const t of ['study_sessions', 'profiles', 'auth_sessions', 'unit_progress'] as const) expect(await db.selectFrom(t).where('user_id', '=', id).select('user_id').execute()).toEqual([]);
  });
});
