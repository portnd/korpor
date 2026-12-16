'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { deleteAccount, signIn, signOut, signUp } from '@/server/auth';
import { clientAddress, requireUser, setSessionCookie, takeSessionCookie } from '@/server/current-user';
import { db } from '@/server/db';
import * as study from '@/server/study';
import { safeFrom, withFrom } from '@/ui/ways';

export interface FormState { error: string | null; done?: boolean }
const text = (form: FormData, key: string): string => { const v = form.get(key); return typeof v === 'string' ? v : ''; };
type Result<T> = { ok: true; value: T } | { ok: false; error: string };

/** Expected problems become a message; anything else is a bug and surfaces as one. */
async function attempt<T>(work: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, value: await work() };
  } catch (error) {
    if (error instanceof study.StudyError) return { ok: false, error: error.message };
    throw error;
  }
}

export async function signUpAction(_: FormState, form: FormData): Promise<FormState> {
  const r = await signUp(db(), Object.fromEntries(form), new Date(), await clientAddress());
  if (!r.ok) return { error: r.message };
  await setSessionCookie(r.token, r.expiresAt);
  redirect('/setup');
}
export async function signInAction(_: FormState, form: FormData): Promise<FormState> {
  const r = await signIn(db(), Object.fromEntries(form), new Date(), await clientAddress());
  if (!r.ok) return { error: r.message };
  await setSessionCookie(r.token, r.expiresAt);
  redirect('/home');
}
export async function signOutAction(): Promise<void> {
  const token = await takeSessionCookie();
  if (token !== undefined) await signOut(db(), token);
  redirect('/');
}

export async function deleteAccountAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const error = await deleteAccount(db(), user.id, text(form, 'password'), new Date());
  if (error !== null) return { error };
  await takeSessionCookie();
  redirect('/');
}

export async function saveProfileAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const r = await attempt(() => study.saveProfile(db(), user.id, Object.fromEntries(form)));
  if (!r.ok) return { error: r.error };
  redirect('/home');
}

async function open(work: (userId: string) => Promise<string>, from: string | null): Promise<FormState> {
  const user = await requireUser();
  const r = await attempt(() => work(user.id));
  if (!r.ok) return { error: r.error };
  redirect(withFrom(`/session/${r.value}`, from));
}
export async function startAction(_: FormState, form: FormData): Promise<FormState> {
  const kind = form.get('kind'), count = Number(form.get('count') ?? 10);
  const started = await open((id) => {
    if (kind === 'diagnostic') return study.startDiagnostic(db(), id, new Date());
    if (kind === 'review') return study.startReview(db(), id, count, new Date());
    if (kind === 'mock') return study.startMock(db(), id, new Date());
    if (kind === 'unit') return study.startGate(db(), id, text(form, 'unit'), new Date());
    if (kind === 'unit-practice') return study.startUnitPractice(db(), id, text(form, 'unit'), new Date());
    return study.startPractice(db(), id, { skills: form.getAll('skill'), count, pattern: text(form, 'pattern') || undefined, taughtOnly: text(form, 'taughtOnly') !== '' }, new Date());
  }, safeFrom(form.get('from')));
  // These two start only from today's plan. When one is no longer possible the page is out of date, so show the plan as it is now.
  if (kind === 'review' || kind === 'diagnostic') redirect('/home');
  return started;
}

export async function answerAction(sessionId: string, input: unknown): Promise<Result<{ feedback: study.Feedback | null; finished: boolean; next: study.PublicItem | null }>> {
  const user = await requireUser();
  return attempt(async () => {
    const now = new Date(), r = await study.answerItem(db(), user.id, sessionId, input, now);
    const next = r.feedback === null && !r.finished ? (await study.getSession(db(), user.id, sessionId, now)).items.at(-1) ?? null : null;
    return { ...r, next };
  });
}
export async function saveMockAction(sessionId: string, input: unknown): Promise<Result<null>> {
  const user = await requireUser();
  return attempt(async () => { await study.saveMockAnswer(db(), user.id, sessionId, input, new Date()); return null; });
}
export async function finishAction(sessionId: string): Promise<Result<null>> {
  const user = await requireUser();
  const r = await attempt(async () => { await study.finishSession(db(), user.id, sessionId, new Date()); return null; });
  revalidatePath(`/session/${sessionId}`);
  return r;
}
export async function readLessonAction(form: FormData): Promise<void> {
  const user = await requireUser(), skill = text(form, 'skill');
  await study.markLessonRead(db(), user.id, skill, new Date());
  form.set('taughtOnly', '1');
  form.set('from', `/lesson/${skill}`);
  const r = await startAction({ error: null }, form);
  if (r.error !== null) redirect('/learn');
}
/** Goes on past today's plan, straight into the next lesson. */
export async function continueAction(): Promise<FormState> {
  const user = await requireUser(), r = await attempt(() => study.continuePlan(db(), user.id, new Date()));
  if (!r.ok) return { error: r.error };
  revalidatePath('/home');
  redirect(r.value.kind === 'unit' && r.value.why === 'learn' ? `/unit/${r.value.unit}?from=/home` : r.value.kind === 'lesson' ? `/lesson/${r.value.skill}` : '/home');
}
/** Remembers how far a learner got in a unit. */
export async function reachUnitAction(unitId: string, step: number): Promise<Result<null>> {
  const user = await requireUser();
  return attempt(async () => { await study.reachUnitStep(db(), user.id, unitId, step, new Date()); return null; });
}
export async function reportAction(sessionId: string, position: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const r = await attempt(() => study.reportItem(db(), user.id, sessionId, position, Object.fromEntries(form), new Date()));
  return r.ok ? { error: null, done: true } : { error: r.error };
}
export async function outcomeAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const passed = (k: string): boolean => form.get(k) === 'on';
  const r = await attempt(() => study.reportOutcome(db(), user.id, { analytical: passed('analytical'), english: passed('english'), civics: passed('civics') }, new Date()));
  return r.ok ? { error: null, done: true } : { error: r.error };
}
