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

## Lessons
Second agents checked each lesson line by line; their fixes are in the files.

- Law (6 lessons): checked against the statutory text. Substantive fixes: conditions or exceptions that were missing (administration act ม.38, 56; good-governance decree ม.24, 34; procedure act ม.14, 37, 39/1, 44, 50; criminal code ม.149, 165, 166; ethics act ม.7) and one real error (tort act ม.12 covers only wrongs done in the performance of duty). Claims about what "often comes up" were removed where the evidence did not support them.
- Analytical, Thai and English (22 lessons): no wrong figure and no wrong worked answer were found. Rules stated too broadly, misnamed headings and unsupported claims about the exam were fixed in 19 files.

The lessons were checked once; the fixes themselves were not reviewed by a third reader.

## Law facts
Each law question cites at least one entry of `law-facts.json`. `pnpm content:check` fails when a cited fact is missing or unverified. Sources are in `03-law-sources.md`.

## What this does not prove
Both solvers are AI agents. They can share a blind spot. An outside subject expert still has to review the written bank (QST-10) before a public launch.
