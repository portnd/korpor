import { Kysely, PostgresDialect, type ColumnType, type Generated } from 'kysely';
import pg from 'pg';
import type { EducationLevel } from '../engine/blueprint.ts';
import type { PlanStep } from '../engine/daily.ts';
import type { ExamResult } from '../engine/exam.ts';
import type { Item } from '../engine/item.ts';
import type { SubjectState } from '../engine/learner.ts';
import type { SkillId, SubjectId } from '../engine/taxonomy.ts';
import { config } from './config.ts';

// Calendar dates stay as text: turning them into instants would shift them by a time zone.
pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v);

type Json<T> = ColumnType<T, string, string>;
export type SessionKind = 'diagnostic' | 'practice' | 'review' | 'mock' | 'unit';
export interface StoredCard {
  stability: number; difficulty: number; reps: number; lapses: number; state: number;
  lastReview: string | null; scheduledDays: number; learningSteps: number;
}

export interface Database {
  users: { id: string; email: string; password_hash: string; display_name: string; created_at: Generated<Date> };
  auth_sessions: { token_hash: Buffer; user_id: string; expires_at: Date; created_at: Generated<Date> };
  auth_attempts: { id: Generated<string>; bucket: string; attempted_at: Date };
  profiles: { user_id: string; education: EducationLevel; exam_round: string; exam_date: string | null; minutes_per_day: number; diagnosed_at: Date | null; updated_at: Generated<Date> };
  learner_states: { user_id: string; subject: SubjectId; state: Json<SubjectState>; updated_at: Generated<Date> };
  study_sessions: { id: string; user_id: string; kind: SessionKind; title: string; education: EducationLevel; started_at: Date; deadline_at: Date | null; finished_at: Date | null; unit: string | null; result: ColumnType<ExamResult | null, string | null | undefined, string | null> };
  session_items: { session_id: string; position: number; ref: string; skill: SkillId; pattern: string; difficulty: number; item: Json<Item>; choice: number | null; guessed: Generated<boolean>; flagged: Generated<boolean>; correct: boolean | null; seconds: Generated<number>; answered_at: Date | null };
  memory_cards: { user_id: string; ref: string; skill: SkillId; due_at: Date; card: Json<StoredCard> };
  lessons_read: { user_id: string; skill: SkillId; read_at: Date };
  unit_progress: { user_id: string; unit: string; step: number; tries: number; stage: number; due_at: Date | null; updated_at: Date };
  daily_plans: { user_id: string; plan_date: string; steps: Json<PlanStep[]> };
  item_reports: { id: string; user_id: string; ref: string; reason: string; note: string; status: Generated<string>; created_at: Date };
  exam_outcomes: { id: string; user_id: string; exam_round: string; passed_analytical: boolean; passed_english: boolean; passed_civics: boolean; predicted_pass: number; reported_at: Date };
}
export type Db = Kysely<Database>;

export function connect(url: string): Db {
  const pool = new pg.Pool({ connectionString: url, max: 10, statement_timeout: 10_000, idle_in_transaction_session_timeout: 10_000 });
  return new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
}

const holder = globalThis as { __korporDb?: Db };
/** One pool per process, kept across hot reloads in development. */
export const db = (): Db => (holder.__korporDb ??= connect(config().DATABASE_URL));
