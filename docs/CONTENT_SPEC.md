# Content authoring spec

Authored content lives in JSON and is validated by `src/content/schema.ts` (read it first). Run
`npx tsx scripts/check-content.ts` (Node 24: `export PATH=$HOME/.nvm/versions/node/v24.22.3/bin:$PATH`).

## Files
- Questions: `src/content/bank/<file>.json` = `{ "stimuli": [...], "items": [...] }`
- Lessons: `src/content/lessons/<skill>.json` = one lesson object
- Units: `src/content/units/<id>.json` = one unit object, see below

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

## Hard questions only (founder's order, 18 December 2026)

- Learners never see a level 1 or 2 question: not in tests, practice, review, mocks or the placement test (`MIN_LEVEL` in `src/engine/item.ts`). Levels 1 and 2 may stay in the files, where they help write the higher levels, but they are not served.
- A unit whose test had only level 1-2 questions (a unit of basics) is not offered. Every unit test is drawn from levels 3 to 5.
- Units are read, not drilled: every task in a unit is shown already solved, with its reason. The only questions a learner answers are the unit's 5-question test at exam level.
- "เก็งข้อสอบ" (`/predict`) shows each topic's hardest questions with their worked solution and traps. It keeps no score.
- What "hard" means for each type, from the 2568-2569 recalls, is in `docs/research/08-exam-difficulty-2568-2569.md`. New questions should copy those features (for example interleaved series of 8-10 terms, tables with blanks and totals, operators that nest or change when the inputs swap), never the recalled items themselves.


- Every section has 2 to 4 `examples` under the same rules as in units (below), and the schema refuses a section without them.
- A term is explained where it first appears.
- Examples go through a blind second solve before they ship: a second solver answers from `show` alone, then checks every line of `notes`. Arithmetic and logic are also proved by script, and law rests on verified entries in `docs/research/law-facts.json`.

## Units
**Shown short (founder's order, 19 December 2026: "ย่อเนื้อให้แต่ละบทให้กระชับ ตัวอย่างระหว่างบทเรียนไม่ต้องเยอะ").** A unit file keeps every step below, but learners are served `concise(unit)` (`src/content/concise.ts`): the `try`, every `rule` with its first two `examples` (more only where the page's words name them, as in "ตัวอย่างที่ 3"), the first `example`, and the last `do` after the last rule. `finish` steps and the `do` steps between rules are not shown; reading time shrinks with them. Write every page so it still reads on its own when its neighbours are left out, and put a rule's two best examples first.

A unit teaches one exam method in one sitting: 12 to 15 steps, 15 minutes at most. A unit that needs more is split, not squeezed. What each topic must teach: `docs/CURRICULUM.md`. Plan and reasons: `docs/LESSON_PLAN.md`.

- `steps` in this order: `try` (not scored), `rule`, `example`, two `finish` (the first leaves only the last step to the learner), three or more `do`. A unit may add a `rule` where the next task needs it.
- **Every `rule` shows 2 to 4 `examples`; text alone is refused by the schema.** Each has `show` (a real sentence, condition or case, never a description of one), `notes` (how to think, step by step) and `answer`. Include one that looks similar but comes out differently. Explain a new word by showing it in use, with an everyday case first when the topic is abstract. Keep paragraphs to what the examples cannot show. Write out every move: "put `key` where `it` was: She found the key", never "try substituting it". Give the Thai meaning of English that carries the point, and say what a grammar term means the first time.
- **An explanation carries what it relies on.** Never send the learner to "the first row of the table", "the list above" or "the last example": quote the rule or repeat the facts there. `show` repeats the passage or case it needs. `pnpm content:check` refuses the common forms (`src/content/references.ts`).
- One idea per screen. A table only where it carries meaning. Teach everything the test asks: check each test question against the rules before saving.
- Four task types: `choose`, `number`, `sort`, `order`. Every option and every sorted item has its own `why`.
- **Where the learner must look at a picture, draw it; words are for the notes.** A figure is `shape`, `count`, `fill` and `turn` as in `src/engine/item.ts`, and its spoken description is written by the code. All of these fields are optional:
  - `choose` option: `figure` in place of `text`. Either every choice of a task is a picture or none is.
  - rule `examples`: `figures` for the row (`show` may then be left out) and `answerFigure` for the picture the answer names.
  - `sort` item: `figures`, with or without `text`.
  - worked `steps` and `given`: a step may be `{ "text", "figures" }`, for the choices that are left.
  - A row ends with a "?" box. `whole: true` leaves it out, and `pair: true` draws 1 → 2, 3 → ?. A `stimulus` takes both, and `numbered: true` prints the place under each box.
  - `dataTable.unit` is left out when the table has no single unit. Rule tables stay at four columns: more cannot be read on a phone.
- Say where to look by the number under the box, and name a picture the way the code does ("วงกลมทึบครึ่งซ้าย 2 รูป"). Never call a filled shape ดำ: dark mode draws it light.
- **Draw the figure of a geometry question with `shape`**, never with □ and ■ in a table. It fits beside a rule's paragraphs, an example's `show`, the `question` of an `example`, `finish` or `again`, the `prompt` of any task, and in a worked step as `{ "text", "shape" }`. The author writes lengths; the scale, the labels and the spoken description come from the code (`src/content/shape.ts`).
  - Kinds: `rect` (`grid`, `fill`, `walk`, `upright`), `two` (compared at one scale), `right` (`scene`: `ladder`, `pole`, `ramp`, `field`; or `squares`), `route`, `triangle`, `parallelogram`, `trapezium`, `circle` (`half`, `square`), `wheel` (one turn along the ground), `ring` (a path round a rectangle or inside it), `rings`, `cut` (a corner or holes missing) and `box` (`water`, `cell`, `layer`, `deep`).
  - Lengths that do not fit together are refused: a slanting side must fit its base and height, small boxes must fill the crate exactly.
  - `hide` names the length to be found: it is drawn as "?" and read as ยังไม่รู้. `knows` (`area` or `edge`) prints what the question gives in its place, worked out from the true lengths. `bare: true` prints names without numbers.
  - Every number in the drawing must be in the words beside it. A task still open hides what it asks for and has no `grid` or `cell`, which could be counted (`tests/shape.test.ts`).
  - Leave the last one or two `do` tasks without a drawing: the exam gives words only.
- `again` is a different full example for learners who miss the test.
- `gate` is the test. Either `levels` of the topic's generator, with the `template` that always asks what this unit adds, or at least 20 written items (four rounds of five) that appear nowhere else. A passage shared by several questions is served whole, so a unit that teaches one kind of question gives each question its own short passage.
- Keys fall evenly over the four positions, in an order of the unit's own.
- Test items follow every rule for questions, and `why` gives one reason per choice, in the order of the choices: what makes this choice wrong, not only what the right answer is.
- The key must not be the odd one out, such as the only singular verb among three plural ones. Try to answer from the choices alone; if that works, rewrite them.
- An inference key must be forced by the text, not only likely. A choice that could be defended is rewritten, even when the key is better.
- A title says what the unit adds in words the exam uses. `>`, `≥` and the like may stand in it.
- Guided tasks and test items both go through the blind second solve: `npx tsx scripts/blind-check.ts export <out> units/<id>.json`. A question changed afterwards is solved again by someone who has not seen its key.
- A topic is listed in `src/content/complete.ts` only when every question pattern, generator template and level of it is taught by a unit; the content check enforces this, and until then the screens say more units are coming.

## Thai wording
Short, plain sentences a person would say. No stacked clauses, no translated-sounding phrases. Exam stems use the neutral tone of a real government paper. Explanations speak to the learner directly and never scold.

## Facts
Passages may use only common knowledge or clearly general statements. No invented statistics, agencies, people or events presented as real. No party politics, no living public figures, nothing about the monarchy.

## Many different questions
- Practice questions for a unit live in `src/content/bank/<unit-id>.json`; each names its `unit` and its `form` (`FORMS` in `schema.ts`). A question that names its unit is asked only after that unit.
- Spread a unit's questions over everything it teaches: each point from two or three sides, near twins whose answers differ by one detail, the same right answer at most three times.
- Choices are shuffled on every showing. Never refer to a choice by its letter or number, and avoid choices that speak of the others.
- A due review asks another question on the same fact or rule when one exists (`src/content/variants.ts`).
