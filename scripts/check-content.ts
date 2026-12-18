/** Validates every authored question and lesson, and reports the mix. Exits non-zero on any error. */
import { readdirSync, readFileSync } from 'node:fs';
import { bankFileSchema, lessonSchema, unitSchema, type BankFile, type Task } from '../src/content/schema.ts';
import { COMPLETE_TOPICS } from '../src/content/complete.ts';
import { pointersIn } from '../src/content/references.ts';
import { ALL_SKILL_IDS, HIDDEN_SKILLS, SKILLS } from '../src/engine/taxonomy.ts';
import { drawsOf, everything, library, unitFor, unitsOf } from '../src/content/library.ts';
import { tellFigure } from '../src/engine/generators/figure-words.ts';
import { allTemplatesFor, generateSet, templatesFor } from '../src/engine/generate.ts';
import type { Level } from '../src/engine/item.ts';
import { proveSymbolic } from './prove-symbolic.ts';

const root = new URL('../src/content/', import.meta.url);
const errors: string[] = [];
const factRows = JSON.parse(readFileSync(new URL('../docs/research/law-facts.json', import.meta.url), 'utf8')) as { id: string; verified: boolean }[];
const verifiedFacts = new Set(factRows.filter((f) => f.verified).map((f) => f.id));
const named: { where: string; unit: string; skill: string }[] = [];
const ids = new Set<string>(), lessons = new Set<string>();
const stems = new Map<string, string>();
const bySkill = new Map<string, { n: number; keys: number[]; levels: number[]; keyLongest: number }>();

/** `group` is the topic or the unit whose key balance is judged together. */
function checkQuestions(name: string, file: BankFile, group: (skill: string) => string): void {
  const stimuli = new Set(file.stimuli.map((s) => s.id));
  for (const item of file.items) {
    const where = `${name} ${item.id}`;
    if (ids.has(item.id)) errors.push(`${where}: duplicate id`);
    ids.add(item.id);
    if (item.unit !== undefined) named.push({ where, unit: item.unit, skill: item.skill });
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
    const s = bySkill.get(group(item.skill)) ?? { n: 0, keys: [0, 0, 0, 0], levels: [0, 0, 0, 0, 0], keyLongest: 0 };
    s.n++; s.keys[item.answer]!++; s.levels[item.level - 1]!++;
    const lengths = item.choices.map((c) => c.length), own = lengths[item.answer]!;
    if (lengths.every((l, i) => i === item.answer || l < own)) s.keyLongest++;
    bySkill.set(group(item.skill), s);
  }
}
for (const name of readdirSync(new URL('bank/', root)).filter((n) => n.endsWith('.json'))) {
  const parsed = bankFileSchema.safeParse(JSON.parse(readFileSync(new URL(`bank/${name}`, root), 'utf8')));
  if (parsed.success) checkQuestions(name, parsed.data, (skill) => skill);
  else errors.push(...parsed.error.issues.slice(0, 20).map((i) => `${name} ${i.path.join('.')}: ${i.message}`));
}

/** What the schema cannot see: an answer that points at nothing, or two entries a learner cannot tell apart. */
function taskProblems(t: Task): string[] {
  const texts = t.type === 'choose' ? t.options.map((o) => o.text ?? (o.figure === undefined ? '' : tellFigure(o.figure))) : t.type === 'sort' ? t.items.map((i) => `${i.text ?? ''}${(i.figures ?? []).map(tellFigure).join(' ')}`) : t.type === 'order' ? t.items : t.mistakes.map((m) => String(m.value));
  const out = new Set(texts).size === texts.length ? [] : ['repeated entries'];
  if (t.type === 'choose' && t.answer >= t.options.length) out.push('answer points at no option');
  if (t.type === 'sort' && t.items.some((i) => i.group >= t.groups.length)) out.push('item points at no group');
  if (t.type === 'sort' && new Set(t.items.map((i) => i.group)).size !== t.groups.length) out.push('a group stays empty');
  if (t.type === 'number' && t.mistakes.some((m) => m.value === t.answer)) out.push('the answer is listed as a mistake');
  return out;
}
const taught = new Map<string, Set<string>>();
/** Methods a generator makes on one level, seen over enough draws to meet rare ones. */
const seenPatterns = new Map<string, Set<string>>();
function patternsOf(template: string, level: Level): Set<string> {
  const key = `${template}:${String(level)}`, known = seenPatterns.get(key);
  if (known !== undefined) return known;
  const found = new Set(Array.from({ length: 80 }, (_, i) => generateSet(template, level, i + 1)).flat().map((x) => x.pattern));
  seenPatterns.set(key, found);
  return found;
}
const unitIds = new Set<string>(), unitTopics = new Map<string, string>(), orders = new Set<number>();
for (const name of readdirSync(new URL('units/', root)).filter((n) => n.endsWith('.json'))) {
  const parsed = unitSchema.safeParse(JSON.parse(readFileSync(new URL(`units/${name}`, root), 'utf8')));
  if (!parsed.success) { errors.push(...parsed.error.issues.slice(0, 20).map((i) => `units/${name} ${i.path.join('.')}: ${i.message}`)); continue; }
  const u = parsed.data, where = `units/${name}`, kinds = u.steps.map((s) => s.kind);
  unitIds.add(u.id);
  unitTopics.set(u.id, u.skill);
  if (`${u.id}.json` !== name) errors.push(`${where}: file name must match id`);
  if (orders.has(u.order)) errors.push(`${where}: order ${u.order} is taken`);
  orders.add(u.order);
  if (kinds[0] !== 'try') errors.push(`${where}: must open with a question to try`);
  for (const [kind, least] of [['rule', 1], ['example', 1], ['finish', 2], ['do', 3]] as const) if (kinds.filter((k) => k === kind).length < least) errors.push(`${where}: needs ${least} or more "${kind}" steps`);
  const passages = new Set(u.stimuli.map((s) => s.id));
  for (const [i, s] of [...u.steps, u.again].entries()) {
    if ('passage' in s && s.passage !== undefined && !passages.has(s.passage)) errors.push(`${where} step ${i + 1}: missing passage ${s.passage}`);
    if ('task' in s) errors.push(...taskProblems(s.task).map((p) => `${where} step ${i + 1}: ${p}`));
  }
  // Generated methods carry their generator's name, and the draws are checked against it.
  if (drawsOf(u).length === 0) for (const p of u.patterns) if (!p.startsWith(`${u.skill}.`)) errors.push(`${where}: pattern ${p} is not in ${u.skill}`);
  for (const p of u.patterns) taught.set(u.skill, (taught.get(u.skill) ?? new Set()).add(p));
  if (u.skill === 'symbolic') errors.push(...proveSymbolic(u).errors.map((e) => `${where} ${e}`));
  if (SKILLS[u.skill].subject === 'civics' && (u.source === undefined || (u.factIds ?? []).length === 0)) errors.push(`${where}: law unit without a source and verified facts`);
  for (const f of u.factIds ?? []) if (!verifiedFacts.has(f)) errors.push(`${where}: fact ${f} is not in the verified list`);
  if ('items' in u.gate) {
    checkQuestions(where, u.gate, () => u.id);
    if (u.gate.items.length < 20) errors.push(`${where}: the test needs 20 questions, it has ${u.gate.items.length}`);
    for (const q of u.gate.items) {
      if (q.why === undefined) errors.push(`${where} ${q.id}: every choice needs its reason`);
      if (q.skill !== u.skill) errors.push(`${where} ${q.id}: belongs to another topic`);
    }
  }
  for (const d of drawsOf(u)) {
    const made = allTemplatesFor(u.skill).filter((t) => d.template === undefined || t.id === d.template), name = d.template ?? u.skill;
    for (const l of d.levels ?? []) if (!made.some((t) => t.levels.includes(l))) errors.push(`${where}: ${name} makes no level ${String(l)}`);
    for (const p of d.patterns ?? []) {
      if (!u.patterns.includes(p)) errors.push(`${where}: tests ${p} but does not list it`);
      if (!made.some((t) => (d.levels ?? t.levels).some((l) => patternsOf(t.id, l).has(p)))) errors.push(`${where}: ${name} never makes ${p} on those levels`);
    }
  }
}
for (const q of named) if (unitTopics.get(q.unit) !== q.skill) errors.push(`${q.where}: no unit ${q.unit} in ${q.skill}`);
for (const name of readdirSync(new URL('lessons/', root)).filter((n) => n.endsWith('.json'))) {
  const parsed = lessonSchema.safeParse(JSON.parse(readFileSync(new URL(`lessons/${name}`, root), 'utf8')));
  if (!parsed.success) errors.push(...parsed.error.issues.slice(0, 10).map((i) => `lessons/${name} ${i.path.join('.')}: ${i.message}`));
  else if (`${parsed.data.skill}.json` !== name) errors.push(`lessons/${name}: file name must match skill`);
  else lessons.add(parsed.data.skill);
}
for (const folder of ['bank', 'lessons', 'units']) for (const name of readdirSync(new URL(`${folder}/`, root)).filter((n) => n.endsWith('.json'))) {
  errors.push(...pointersIn(JSON.parse(readFileSync(new URL(`${folder}/${name}`, root), 'utf8'))).map((t) => `${folder}/${name}: says where to look instead of what is there: ${t}`));
}
/** Every method the questions test must have a unit that teaches it. */
for (const skill of COMPLETE_TOPICS) {
  const tested = new Set([...readdirSync(new URL('bank/', root))].flatMap((n) => bankFileSchema.parse(JSON.parse(readFileSync(new URL(`bank/${n}`, root), 'utf8'))).items).filter((i) => i.skill === skill).map((i) => i.pattern));
  for (const p of tested) if (!(taught.get(skill)?.has(p) ?? false)) errors.push(`${skill}: no unit teaches ${p}`);
  // Slow, so checks of written drafts (DRAFT=1) leave it out.
  // Every method a generator makes, on every level it makes it, must lead to a unit that teaches it.
  if (process.env['DRAFT'] !== '1') for (const t of templatesFor(skill)) for (const l of t.levels) for (const p of patternsOf(t.id, l))
    if (unitFor({ ref: `gen:${t.id}:${String(l)}:1`, skill, pattern: p, level: l }, unitsOf(skill, HIDDEN_SKILLS.has(skill) ? everything() : library())) === undefined) errors.push(`${skill}: no unit teaches ${t.id} level ${String(l)} ${p}`);
}
for (const skill of ALL_SKILL_IDS) {
  if (!lessons.has(skill)) errors.push(`${skill}: no lesson`);
  if (templatesFor(skill).length === 0 && (bySkill.get(skill)?.n ?? 0) < 12) errors.push(`${skill}: fewer than 12 questions and no generator`);
}
for (const [skill, s] of bySkill) {
  console.log(`${skill.padEnd(16)} ${String(s.n).padStart(4)}  keys ${s.keys.join('/')}  levels ${s.levels.join('/')}  key-is-longest ${Math.round((100 * s.keyLongest) / s.n)}%`);
  if (s.n >= 20 && Math.max(...s.keys) > s.n * 0.4) errors.push(`${skill}: answer keys lean on one position (${s.keys.join('/')})`);
  if (s.n >= 20 && s.keyLongest > s.n * 0.45) errors.push(`${skill}: the key is the longest choice in ${s.keyLongest} of ${s.n}`);
}
if (errors.length > 0) { console.error(`\n${errors.length} problem(s)\n${errors.join('\n')}`); process.exit(1); }
console.log(`\nOK: ${ids.size} authored questions, ${unitIds.size} units`);
