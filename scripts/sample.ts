import { describeFigure } from '../src/engine/generators/figure.ts';
import { generateSet, TEMPLATES } from '../src/engine/generate.ts';
const only = process.argv[2];
for (const t of TEMPLATES) {
  if (only && !t.id.startsWith(only)) continue;
  for (const level of t.levels) {
    const t0 = performance.now();
    let worst = 0;
    for (let s = 0; s < 40; s++) { const a = performance.now(); generateSet(t.id, level, s); worst = Math.max(worst, performance.now() - a); }
    const items = generateSet(t.id, level, 7);
    console.log(`\n===== ${t.id} L${level} avg ${((performance.now() - t0) / 40).toFixed(1)}ms worst ${worst.toFixed(0)}ms`);
    const i = items[0]!;
    if (i.stimulus) console.log(i.stimulus.title, '\n' + (i.stimulus.text ?? i.stimulus.figures?.map(describeFigure).join(' | ') ?? [i.stimulus.table!.head, ...i.stimulus.table!.rows].map((r) => r.join('\t')).join('\n')));
    console.log(i.stem, '\n', i.choices.map((c, k) => (k === i.answer ? `[${c}]` : c)).join(' | '), '\n *', i.steps.join('\n * '));
  }
}
