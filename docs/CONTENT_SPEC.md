# Content authoring spec

Authored content lives in JSON and is validated by `src/content/schema.ts` (read it first). Run
`npx tsx scripts/check-content.ts` (Node 24: `export PATH=$HOME/.nvm/versions/node/v24.22.3/bin:$PATH`).

## Files
- Questions: `src/content/bank/<file>.json` = `{ "stimuli": [...], "items": [...] }`
- Lessons: `src/content/lessons/<skill>.json` = one lesson object

## Questions
- Original work only. Never copy a past paper, a tutor's question, or a published passage. Write every passage yourself.
- Exactly four choices, exactly one defensible key. Before saving, argue for each wrong choice: if a careful expert could defend it, rewrite the question.
- Spread keys evenly over positions 0-3. The key must not stand out by length, tone or detail.
- Wrong choices come from real mistakes candidates make. No joke choices, no "ถูกทุกข้อ", no double negatives.
- `level`: 1 easy warm-up, 3 typical of the real exam, 5 harder than the real exam. Aim for about 10/25/35/20/10 %.
- `pattern` names the one rule tested (`<skill>.<rule>`). Vary patterns; at most about 6 questions per pattern.
- `steps`: the reasoning a good tutor would say out loud, 2-4 short steps, including why the tempting wrong choice fails. In Thai, for English questions too (quote the English words).
- `trap`: the mistake in one sentence, when there is one.
- `id`: `<prefix>-<three digits>`, unique.

## Thai wording
Short, plain sentences a person would say. No stacked clauses, no translated-sounding phrases. Exam stems use the neutral tone of a real government paper. Explanations speak to the learner directly and never scold.

## Facts
Passages may use only common knowledge or clearly general statements. No invented statistics, agencies, people or events presented as real. No party politics, no living public figures, nothing about the monarchy.
