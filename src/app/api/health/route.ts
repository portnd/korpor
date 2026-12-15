import { sql } from 'kysely';
import { db } from '@/server/db';

export const dynamic = 'force-dynamic';

/** Says which version runs and whether it reaches the database. The deploy waits for this. */
export async function GET(): Promise<Response> {
  const version = process.env.KORPOR_VERSION ?? 'local';
  try {
    await sql`SELECT 1`.execute(db());
    return Response.json({ ok: true, version }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('health check failed', error);
    return Response.json({ ok: false, version }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
