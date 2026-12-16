import type { Transaction } from 'kysely';
import { afterGate, NEW_UNIT, type GateResult, type UnitProgress, type UnitStage } from '../engine/units.ts';
import type { Database, Db } from './db.ts';

type Tx = Transaction<Database>;
const toProgress = (r: { step: number; tries: number; stage: number; due_at: Date | null }): UnitProgress => ({ step: r.step, tries: r.tries, stage: r.stage as UnitStage, dueAt: r.due_at });

export async function loadUnitProgress(db: Db | Tx, userId: string): Promise<Map<string, UnitProgress>> {
  const rows = await db.selectFrom('unit_progress').where('user_id', '=', userId).selectAll().execute();
  return new Map(rows.map((r) => [r.unit, toProgress(r)]));
}

/** Remembers the screen the learner is on. Once started, a unit never reads as untouched again. */
export async function saveUnitStep(db: Db, userId: string, unit: string, step: number, now: Date): Promise<void> {
  await db.insertInto('unit_progress').values({ user_id: userId, unit, step, tries: 0, stage: 0, due_at: null, updated_at: now })
    .onConflict((c) => c.columns(['user_id', 'unit']).doUpdateSet((e) => ({ step: e.fn<number>('greatest', [e.val(step), e.fn<number>('least', ['unit_progress.step', e.val(1)])]), updated_at: now }))).execute();
}

/** The unit a learner was last in the middle of. */
export async function lastStartedUnit(db: Db, userId: string): Promise<string | null> {
  const row = await db.selectFrom('unit_progress').where('user_id', '=', userId).where('stage', '=', 0).where('due_at', 'is', null)
    .where((e) => e.or([e('step', '>', 0), e('tries', '>', 0)])).orderBy('updated_at', 'desc').select('unit').executeTakeFirst();
  return row?.unit ?? null;
}

export async function recordGate(tx: Tx, userId: string, unit: string, gate: GateResult, now: Date, endOfDay: Date, exam: Date | null): Promise<void> {
  const row = await tx.selectFrom('unit_progress').where('user_id', '=', userId).where('unit', '=', unit).selectAll().forUpdate().executeTakeFirst();
  const p = afterGate(row === undefined ? NEW_UNIT : toProgress(row), gate, now, endOfDay, exam);
  const next = { step: p.step, tries: p.tries, stage: p.stage, due_at: p.dueAt, updated_at: now };
  await tx.insertInto('unit_progress').values({ user_id: userId, unit, ...next }).onConflict((c) => c.columns(['user_id', 'unit']).doUpdateSet(next)).execute();
}
