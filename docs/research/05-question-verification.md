# How the answer keys were checked

Requirement QST-5 and QST-6. Updated 15 December 2026.

## Generated questions
Every template is solved a second time in `tests/generators.test.ts` by code that shares nothing with the template's own explanation: arithmetic is recomputed from the printed text, symbolic conditions and puzzles are checked by exhaustive search, tables are re-read from the printed table. A question with two defensible answers is thrown away before it reaches a learner.

## Written questions
A second agent received the questions without key, explanation or source, and answered them. `scripts/blind-check.ts` exports and compares.

| Bank | Questions | Same answer as the key | Action |
|---|---|---|---|
| English: conversation, grammar, vocabulary, reading | 199 | 199 | 4 reworded after notes (ev-026, er-005, er-009, er-036) |
| Thai: analogy, usage, ordering, reading | 186 | 186 | 2 reworded after notes (an-020, us-042) |
| Law: administration act, good-governance decree | 74 | 74 | 5 stems made exact after notes (ao-001, ao-008, ao-037, gg-013, gg-027) |
| Law: procedure, tort, criminal, ethics | 106 | 106 | none |

Total: 565 of 565 agree. The 12 questions reworded after a blind solve (the 11 above and or-023, where an ambiguous connector was replaced) were solved blind again: 12 of 12 agree.

## Units (pilot, 4 units)
The same blind method, applied to the guided tasks as well as the test questions.

| Unit | Checked | Same answer as the key | Action |
|---|---|---|---|
| Symbolic conditions: walk from one to the other | Every guided conclusion | All, by exhaustive search (`src/engine/linear.ts`) | Test questions come from the checked generator |
| English: evidence in the passage; subject and verb | 62 | 62 | 15 reworded after notes and a wording review |
| Law: government action plans | 30 | 30 | 9 reworded or added after the same review |

The 24 changed questions were solved blind again: 24 of 24 agree. Three of them (eru-014, ggu-003, gov-plans:5) then took the solver's own suggested wording and were solved once more: 3 of 3 agree.

Number and order tasks do not fit the four-choice format and were checked by hand against the law facts. A third agent read every explanation and all Thai wording. Its main fixes: one legal list the test asked for but the unit did not teach, one grammar rule that failed on "a number of", one question with two defensible corrections, and five places where the wording gave the key away.

The worked examples later added to every rule, and the four test explanations reworded with them, were read once by a second agent against the rules, the passages and the law facts; no error was found. No key, question or choice changed.

The law solver read copies of the 2546 decree and its 2562 amendment hosted by the Ministry of Education. No official consolidated text was found, and finding no later amendment does not prove there is none.

## Units (wave 1, 46 units, and grammar)
Writers and checkers were different agents. Each checker first answered every test question, choice task and sorting item without the key, then read the unit as a beginner would, against `docs/CURRICULUM.md` and `docs/CONTENT_SPEC.md`.

| What | Count | Result |
|---|---|---|
| Written test questions in the 40 units without a generator | 800 | Solved blind |
| Test questions and guided items together, counted as each item a learner answers | 1,460 | Every one solved blind in its final wording by an agent that did not write it |
| Generated symbolic questions, seven units | 1,200 sampled | All keys match the separate solver |
| Problems logged by the checkers and dealt with | 352 | unclear 168, ambiguous 61, wrong 46, missing 42, untaught 35 |

- No key was found wrong. "Wrong" above means a step, a reason for a choice, an example or a rule stated too broadly.
- Questions with a second defensible choice were rewritten, not argued for. Everything changed after its blind solve was solved again by agents that had not seen the keys: 164 in one round, then the last 11.
- Six units were split because the checkers found them too crowded for a beginner.
- Number and order tasks (11) do not fit the blind format; checkers worked them by hand.
- The governance units rest on 101 facts checked against the decree and its 2562 amendment. The Royal Gazette shows no later amendment (`03-law-sources.md`).

Limits: no learner has tried these units, the minutes are estimates, and the vocabulary units teach a first set of words, not all an exam could use.

## Lessons
Second agents checked each lesson line by line; their fixes are in the files.

- Law (6 lessons): checked against the statutory text. Substantive fixes: conditions or exceptions that were missing (administration act ม.38, 56; good-governance decree ม.24, 34; procedure act ม.14, 37, 39/1, 44, 50; criminal code ม.149, 165, 166; ethics act ม.7) and one real error (tort act ม.12 covers only wrongs done in the performance of duty). Claims about what "often comes up" were removed where the evidence did not support them.
- Analytical, Thai and English (22 lessons): no wrong figure and no wrong worked answer were found. Rules stated too broadly, misnamed headings and unsupported claims about the exam were fixed in 19 files.

The lessons were checked once; the fixes themselves were not reviewed by a third reader.

## Law facts
Each law question cites at least one entry of `law-facts.json`. `pnpm content:check` fails when a cited fact is missing or unverified. Sources are in `03-law-sources.md`.

## What this does not prove
Both solvers are AI agents. They can share a blind spot. An outside subject expert still has to review the written bank (QST-10) before a public launch.
