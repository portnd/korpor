/** Validates every authored question and lesson, and reports the mix. Exits non-zero on any error. */
import { readdirSync, readFileSync } from 'node:fs';
import { bankFileSchema, lessonSchema } from '../src/content/schema.ts';
import { SKILL_IDS, SKILLS } from '../src/engine/taxonomy.ts';
import { templatesFor } from '../src/engine/generate.ts';

const root = new URL('../src/content/', import.meta.url);
const errors: string[] = [];
const factRows = JSON.parse(readFileSync(new URL('../docs/research/law-facts.json', import.meta.url), 'utf8')) as { id: string; verified: boolean }[];
const verifiedFacts = new Set(factRows.filter((f) => f.verified).map((f) => f.id));
const ids = new Set<string>(), lessons = new Set<string>();
const stems = new Map<string, string>();
const bySkill = new Map<string, { n: number; keys: number[]; levels: number[]; keyLongest: number }>();

for (const name of readdirSync(new URL('bank/', root)).filter((n) => n.endsWith('.json'))) {
  const parsed = bankFileSchema.safeParse(JSON.parse(readFileSync(new URL(`bank/${name}`, root), 'utf8')));
  if (!parsed.success) { errors.push(...parsed.error.issues.slice(0, 20).map((i) => `${name} ${i.path.join('.')}: ${i.message}`)); continue; }
  const stimuli = new Set(parsed.data.stimuli.map((s) => s.id));
  for (const item of parsed.data.items) {
    const where = `${name} ${item.id}`;
    if (ids.has(item.id)) errors.push(`${where}: duplicate id`);
    ids.add(item.id);
    if (item.stimulusId !== undefined && !stimuli.has(item.stimulusId)) errors.push(`${where}: missing stimulus ${item.stimulusId}`);
    if (new Set(item.choices.map((c) => c.trim())).size !== 4) errors.push(`${where}: repeated choice`);
    if (!item.pattern.startsWith(`${item.skill}.`)) errors.push(`${where}: pattern must start with ${item.skill}.`);
    if (SKILLS[item.skill].subject === 'civics') {
      if (item.source === undefined) errors.push(`${where}: law question without a source`);
      if ((item.factIds ?? []).length === 0) errors.push(`${where}: law question without a verified fact`);
    }
    for (const f of item.factIds ?? []) if (!verifiedFacts.has(f)) errors.push(`${where}: fact ${f} is not in the verified list`);
    const key = `${item.stimulusId ?? ''}|${item.stem}|${[...item.choices].sort().join('|')}`;
    if (stems.has(key)) errors.push(`${where}: same question as ${stems.get(key) ?? ''}`);
    stems.set(key, item.id);
    const s = bySkill.get(item.skill) ?? { n: 0, keys: [0, 0, 0, 0], levels: [0, 0, 0, 0, 0], keyLongest: 0 };
    s.n++; s.keys[item.answer]!++; s.levels[item.level - 1]!++;
    const lengths = item.choices.map((c) => c.length), own = lengths[item.answer]!;
    if (lengths.every((l, i) => i === item.answer || l < own)) s.keyLongest++;
    bySkill.set(item.skill, s);
  }
}
for (const name of readdirSync(new URL('lessons/', root)).filter((n) => n.endsWith('.json'))) {
  const parsed = lessonSchema.safeParse(JSON.parse(readFileSync(new URL(`lessons/${name}`, root), 'utf8')));
  if (!parsed.success) errors.push(...parsed.error.issues.slice(0, 10).map((i) => `lessons/${name} ${i.path.join('.')}: ${i.message}`));
  else if (`${parsed.data.skill}.json` !== name) errors.push(`lessons/${name}: file name must match skill`);
  else lessons.add(parsed.data.skill);
}
for (const skill of SKILL_IDS) {
  if (!lessons.has(skill)) errors.push(`${skill}: no lesson`);
  if (templatesFor(skill).length === 0 && (bySkill.get(skill)?.n ?? 0) < 12) errors.push(`${skill}: fewer than 12 questions and no generator`);
}
for (const [skill, s] of bySkill) {
  console.log(`${skill.padEnd(16)} ${String(s.n).padStart(4)}  keys ${s.keys.join('/')}  levels ${s.levels.join('/')}  key-is-longest ${Math.round((100 * s.keyLongest) / s.n)}%`);
  if (s.n >= 20 && Math.max(...s.keys) > s.n * 0.4) errors.push(`${skill}: answer keys lean on one position (${s.keys.join('/')})`);
  if (s.n >= 20 && s.keyLongest > s.n * 0.45) errors.push(`${skill}: the key is the longest choice in ${s.keyLongest} of ${s.n}`);
}
if (errors.length > 0) { console.error(`\n${errors.length} problem(s)\n${errors.join('\n')}`); process.exit(1); }
console.log(`\nOK: ${ids.size} authored questions`);
