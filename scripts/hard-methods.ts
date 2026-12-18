/**
 * Writes src/content/hard-methods.json: the methods each generated topic asks on the levels learners are given.
 * Run after a generator or MIN_LEVEL changes: `pnpm tsx scripts/hard-methods.ts`. A test checks the file is current.
 */
import { writeFileSync } from 'node:fs';
import { madeOnHardLevels } from '../src/content/methods.ts';
import { SKILL_IDS } from '../src/engine/taxonomy.ts';

const out: Record<string, string[]> = Object.fromEntries(SKILL_IDS.map((s): [string, string[]] => [s, [...madeOnHardLevels(s)].sort()]).filter(([, list]) => list.length > 0));
writeFileSync(new URL('../src/content/hard-methods.json', import.meta.url), `${JSON.stringify(out, null, 2)}\n`);
console.log(Object.entries(out).map(([s, l]) => `${s} ${String(l.length)}`).join('\n'));
