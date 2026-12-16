/**
 * Blind second solve of authored questions.
 *   export <out.json> <file...>   writes the questions without key, steps or source; a name under units/ exports that unit's
 *                                 guided tasks as well as its gate questions
 *   compare <answers.json>        lists disagreements; answers = { "<id>": { "answer": 0-3, "also": [..], "note": "" } }
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tellFigure } from '../src/engine/generators/figure-words.ts';
import { bankFileSchema, unitSchema, type Task, type Unit } from '../src/content/schema.ts';

/** A stimulus as the solver reads it. */
const shown = (s: Unit['stimuli'][number] | undefined): string | undefined =>
  s === undefined ? undefined : [s.text, s.table && [s.table.unit === undefined ? s.table.caption : `${s.table.caption} (${s.table.unit})`, s.table.head.join(' | '), ...s.table.rows.map((r, i) => (s.table?.sub?.includes(i) === true ? '    ' : '') + r.join(' | '))].join('\n'), s.figures && JSON.stringify(s.figures)].filter((x) => x !== undefined).join('\n');
const root = new URL('../src/content/', import.meta.url);
const json = (n: string): unknown => JSON.parse(readFileSync(new URL(n, root), 'utf8'));
interface Open { id: string; passage?: string | undefined; question: string; choices: string[]; answer: number }

/** Every task becomes plain four-way questions, so one solver format covers them all. Number and order tasks are checked by hand. */
function fromTask(id: string, passage: string | undefined, context: string, task: Task): Open[] {
  const ask = (text: string): string => [context, text].filter((x) => x !== '').join('\n');
  if (task.type === 'choose') return [{ id, passage, question: ask(task.prompt), choices: task.options.map((o) => o.text ?? (o.figure === undefined ? '' : tellFigure(o.figure))), answer: task.answer }];
  if (task.type === 'sort') return task.items.map((x, i) => ({ id: `${id}.${String(i + 1)}`, passage, question: ask([task.prompt, x.text, x.figures && `${x.pair === true ? 'คู่' : 'แถว'}รูป: ${x.figures.map(tellFigure).join(' | ')}`].filter((t) => t !== undefined).join('\n')), choices: task.groups, answer: x.group }));
  return [];
}
function read(name: string): Open[] {
  if (!name.startsWith('units/')) {
    const f = bankFileSchema.parse(json(`bank/${name}`));
    return f.items.map((i) => ({ id: i.id, passage: shown(f.stimuli.find((s) => s.id === i.stimulusId)), question: i.stem, choices: i.choices, answer: i.answer }));
  }
  const u = unitSchema.parse(json(name)), text = (id: string | undefined) => shown(u.stimuli.find((s) => s.id === id));
  const guided = u.steps.flatMap((s, i) => ('task' in s ? fromTask(`${u.id}:${String(i + 1)}`, text(s.passage), s.kind === 'finish' ? s.question : '', s.task) : []));
  const gate = u.gate;
  return [...guided, ...('items' in gate ? gate.items.map((i) => ({ id: i.id, passage: shown(gate.stimuli.find((s) => s.id === i.stimulusId)), question: i.stem, choices: i.choices, answer: i.answer })) : [])];
}
const all = (): string[] => [...readdirSync(new URL('bank/', root)), ...readdirSync(new URL('units/', root)).map((n) => `units/${n}`)];
const [mode, path = '', ...files] = process.argv.slice(2);
if (mode === 'export') {
  const out = files.flatMap(read).map(({ id, passage, question, choices }) => ({ id, passage, question, choices }));
  writeFileSync(path, JSON.stringify(out, null, 1));
  console.log(`${out.length} questions`);
} else if (mode === 'compare') {
  const answers = JSON.parse(readFileSync(path, 'utf8')) as Record<string, { answer: number; also?: number[]; note?: string }>;
  const items = new Map(all().flatMap(read).map((i) => [i.id, i]));
  let agree = 0;
  for (const [id, a] of Object.entries(answers)) {
    const item = items.get(id);
    if (item === undefined) { console.log(`?? ${id} not in the content`); continue; }
    if (item.answer === a.answer) agree++;
    if (item.answer !== a.answer || (a.also?.length ?? 0) > 0 || a.note) console.log(`${item.answer === a.answer ? 'note' : 'DIFF'} ${id} key=${item.answer} solver=${a.answer} also=${(a.also ?? []).join(',')} ${a.note ?? ''}`);
  }
  console.log(`agree ${agree}/${Object.keys(answers).length}`);
} else throw new Error('use export or compare');
