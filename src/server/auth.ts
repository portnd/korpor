import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { Db } from './db.ts';

const SESSION_DAYS = 30;
const MAX_ATTEMPTS = 8;
/** Looser than the per-account limit, because a mobile network puts many people behind one address. */
const MAX_ATTEMPTS_PER_ADDRESS = 60;
const WINDOW_MINUTES = 15;
const COST = { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };

const derive = (password: string, salt: Buffer): Promise<Buffer> =>
  new Promise((resolve, reject) => { scrypt(password.normalize('NFKC'), salt, 32, COST, (e, key) => { if (e) reject(e); else resolve(key); }); });

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('base64')}$${(await derive(password, salt)).toString('base64')}`;
}
export async function checkPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, salt, key] = stored.split('$');
  if (scheme !== 'scrypt' || salt === undefined || key === undefined) return false;
  const expected = Buffer.from(key, 'base64');
  const actual = await derive(password, Buffer.from(salt, 'base64'));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

const email = z.string().trim().toLowerCase().pipe(z.email('อีเมลไม่ถูกต้อง').max(254));
export const signUpSchema = z.object({
  name: z.string().trim().min(1, 'กรอกชื่อที่อยากให้เรียก').max(60),
  email,
  password: z.string().min(8, 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัว').max(200),
});
export const signInSchema = z.object({ email, password: z.string().min(1, 'กรอกรหัสผ่าน').max(200) });

export type AuthResult = { ok: true; userId: string; token: string; expiresAt: Date } | { ok: false; message: string };
const hashToken = (token: string): Buffer => createHash('sha256').update(token).digest();

async function openSession(db: Db, userId: string, now: Date): Promise<AuthResult> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 86_400_000);
  await db.deleteFrom('auth_sessions').where('user_id', '=', userId).where('expires_at', '<=', now).execute();
  await db.insertInto('auth_sessions').values({ token_hash: hashToken(token), user_id: userId, expires_at: expiresAt }).execute();
  return { ok: true, userId, token, expiresAt };
}

/** Counts tries per bucket in a sliding window. Returns false once the limit is reached. */
async function allow(db: Db, bucket: string, now: Date, limit = MAX_ATTEMPTS): Promise<boolean> {
  const since = new Date(now.getTime() - WINDOW_MINUTES * 60_000);
  await db.deleteFrom('auth_attempts').where('attempted_at', '<', since).execute();
  const { n } = await db.selectFrom('auth_attempts').where('bucket', '=', bucket).where('attempted_at', '>=', since)
    .select((e) => e.fn.countAll<string>().as('n')).executeTakeFirstOrThrow();
  if (Number(n) >= limit) return false;
  await db.insertInto('auth_attempts').values({ bucket, attempted_at: now }).execute();
  return true;
}
/** Stops one network address from trying many accounts or opening many. Only a hash is stored, for minutes. */
const allowAddress = (db: Db, address: string | null, now: Date): Promise<boolean> =>
  address === null ? Promise.resolve(true) : allow(db, `ip:${hashToken(address).toString('base64url')}`, now, MAX_ATTEMPTS_PER_ADDRESS);
const TOO_MANY = `ลองหลายครั้งเกินไป รอ ${String(WINDOW_MINUTES)} นาทีแล้วลองใหม่`;

export async function signUp(db: Db, input: unknown, now: Date, from: string | null = null): Promise<AuthResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ครบ' };
  const { name, email: address, password } = parsed.data;
  if (!(await allowAddress(db, from, now)) || !(await allow(db, `up:${address}`, now))) return { ok: false, message: TOO_MANY };
  const id = randomUUID();
  const made = await db.insertInto('users').values({ id, email: address, display_name: name, password_hash: await hashPassword(password) })
    .onConflict((c) => c.column('email').doNothing()).returning('id').executeTakeFirst();
  if (made === undefined) return { ok: false, message: 'อีเมลนี้มีบัญชีแล้ว ลองเข้าสู่ระบบ' };
  return openSession(db, id, now);
}

/** Compared against when the address is unknown, so both cases take the same time. */
const DECOY = hashPassword(randomBytes(16).toString('hex'));

export async function signIn(db: Db, input: unknown, now: Date, from: string | null = null): Promise<AuthResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ครบ' };
  const bucket = `in:${parsed.data.email}`;
  if (!(await allowAddress(db, from, now)) || !(await allow(db, bucket, now))) return { ok: false, message: TOO_MANY };
  const user = await db.selectFrom('users').where('email', '=', parsed.data.email).select(['id', 'password_hash']).executeTakeFirst();
  const good = await checkPassword(parsed.data.password, user?.password_hash ?? (await DECOY));
  if (user === undefined || !good) return { ok: false, message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' };
  await db.deleteFrom('auth_attempts').where('bucket', '=', bucket).execute();
  return openSession(db, user.id, now);
}

export interface CurrentUser { id: string; name: string }
export async function userForToken(db: Db, token: string | undefined, now: Date): Promise<CurrentUser | null> {
  if (token === undefined || token.length > 100) return null;
  const row = await db.selectFrom('auth_sessions').innerJoin('users', 'users.id', 'auth_sessions.user_id')
    .where('token_hash', '=', hashToken(token)).where('expires_at', '>', now).select(['users.id', 'users.display_name']).executeTakeFirst();
  return row === undefined ? null : { id: row.id, name: row.display_name };
}
export async function signOut(db: Db, token: string): Promise<void> {
  await db.deleteFrom('auth_sessions').where('token_hash', '=', hashToken(token)).execute();
}

/** Removes the learner and, through the foreign keys, everything stored about them. */
export async function deleteAccount(db: Db, userId: string, password: string, now: Date): Promise<string | null> {
  if (!(await allow(db, `del:${userId}`, now))) return TOO_MANY;
  const user = await db.selectFrom('users').where('id', '=', userId).select('password_hash').executeTakeFirst();
  if (user === undefined || !(await checkPassword(password.slice(0, 200), user.password_hash))) return 'รหัสผ่านไม่ถูกต้อง';
  await db.deleteFrom('users').where('id', '=', userId).execute();
  return null;
}
