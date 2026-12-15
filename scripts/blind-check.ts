/**
 * Blind second solve of authored questions.
 *   export <out.json> <file...>   writes the questions without key, steps or source
 *   compare <answers.json>        lists disagreements; answers = { "<id>": { "answer": 0-3, "also": [..], "note": "" } }
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { bankFileSchema } from '../src/content/schema.ts';

const folder = new URL('../src/content/bank/', import.meta.url);
const read = (n: string) => bankFileSchema.parse(JSON.parse(readFileSync(new URL(n, folder), 'utf8')));
const [mode, path = '', ...files] = process.argv.slice(2);
if (mode === 'export') {
  const out = files.flatMap((n) => { const f = read(n); return f.items.map((i) => ({ id: i.id, passage: f.stimuli.find((s) => s.id === i.stimulusId)?.text, question: i.stem, choices: i.choices })); });
  writeFileSync(path, JSON.stringify(out, null, 1));
  console.log(`${out.length} questions`);
} else if (mode === 'compare') {
  const answers = JSON.parse(readFileSync(path, 'utf8')) as Record<string, { answer: number; also?: number[]; note?: string }>;
  const items = new Map(readdirSync(folder).flatMap((n) => read(n).items).map((i) => [i.id, i]));
  let agree = 0;
  for (const [id, a] of Object.entries(answers)) {
    const item = items.get(id);
    if (item === undefined) { console.log(`?? ${id} not in bank`); continue; }
    if (item.answer === a.answer) agree++;
    if (item.answer !== a.answer || (a.also?.length ?? 0) > 0 || a.note) console.log(`${item.answer === a.answer ? 'note' : 'DIFF'} ${id} key=${item.answer} solver=${a.answer} also=${(a.also ?? []).join(',')} ${a.note ?? ''}`);
  }
  console.log(`agree ${agree}/${Object.keys(answers).length}`);
} else throw new Error('use export or compare');
