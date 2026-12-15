import { z } from 'zod';

const schema = z.object({
  DATABASE_URL: z.string().startsWith('postgres').default('postgres://korpor:korpor_local_only@127.0.0.1:54331/korpor'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
}).refine((c) => c.NODE_ENV !== 'production' || process.env.DATABASE_URL !== undefined || process.env.KORPOR_LOCAL === '1', 'DATABASE_URL is required in production');

let cached: z.infer<typeof schema> | undefined;
/** Read on first use, so a build needs no secrets; a bad value stops the first request or script. */
export const config = (): z.infer<typeof schema> => (cached ??= schema.parse({ DATABASE_URL: process.env.DATABASE_URL, NODE_ENV: process.env.NODE_ENV }));
