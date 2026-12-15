import 'server-only';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { config } from './config.ts';
import { db } from './db.ts';
import { userForToken, type CurrentUser } from './auth.ts';

const COOKIE = 'korpor_session';

export const currentUser = cache(async (): Promise<CurrentUser | null> =>
  userForToken(db(), (await cookies()).get(COOKIE)?.value, new Date()));
export async function requireUser(): Promise<CurrentUser> {
  return (await currentUser()) ?? redirect('/login');
}
export async function setSessionCookie(token: string, expires: Date): Promise<void> {
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: config().NODE_ENV === 'production' && process.env.KORPOR_LOCAL !== '1', path: '/', expires });
}
/** The caller's address. The last entry is the one our own proxy added; earlier ones can be forged. */
export async function clientAddress(): Promise<string | null> {
  return (await headers()).get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? null;
}
export async function takeSessionCookie(): Promise<string | undefined> {
  const jar = await cookies(), token = jar.get(COOKIE)?.value;
  jar.delete(COOKIE);
  return token;
}
