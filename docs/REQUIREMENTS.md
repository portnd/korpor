# Requirements: Korpor

Version 1.0, 15 December 2026. Read [PRD.md](PRD.md) first for the why.
P0 = must hold in R1. P1 = private beta. P2 = later. "Check" is how we prove it.

## 0. Rules for every agent

1. **Serve the north star.** The learner must pass the next real exam. If your work does not help that, stop and say so.
2. **Correct beats many.** Ten verified questions are worth more than a hundred doubtful ones. Drop anything you cannot defend.
3. **Never invent** a fact, figure, law section, source, testimonial or result. Unknown is written as unknown.
4. **Never copy** a past paper, a tutor's question or a published text.
5. **Every subject matters.** All three are pass or fail on their own.
6. **Finish what you start.** No placeholders, dead buttons, fake data or "coming soon".
7. **Report honestly.** Say what you checked, what failed and what you skipped.
8. Thai copy is short, plain and sounds like a person. Code, commits and documents are in English.

## 1. Learning outcome

| ID | P | Requirement | Check |
|---|---|---|---|
| LRN-1 | P0 | Every topic in the syllabus has a lesson, a worked example and practice | Every skill in `taxonomy.ts` has a lesson and at least 12 distinct questions or a generator |
| LRN-2 | P0 | Progress is judged per subject against that subject's pass mark for the learner's level | Unit tests for all levels; no screen shows only a total |
| LRN-3 | P0 | After each practice answer the learner sees the result, the steps, the trap and the source where there is one | Browser test |
| LRN-4 | P0 | "Strong" needs enough evidence, not one lucky run | Unit test on mastery rules |
| LRN-5 | P0 | A learner can say "I guessed"; a guessed hit does not count as knowledge | Unit test |
| LRN-6 | P0 | Difficulty follows the learner, aiming at about 78% success | Unit test and simulation |
| LRN-7 | P0 | Practice, reviews and tests ask only what the learner has been taught. Topics are mixed only after each one has been taught. The level check and the full mock are the two exceptions, because they measure the whole exam | Unit and server tests |
| LRN-8 | P0 | A unit teaches one method: try, rule, full example, part-done solutions, own practice, then a test | Unit schema; content check |
| LRN-9 | P0 | A unit is passed only by 4 of 5 new questions right, guesses not counted, and is asked again on two later days | Unit and integration tests |
| LRN-10 | P0 | Answers given with help inside a unit never raise the ability estimate; the test questions do count | Integration test |
| LRN-11 | P0 | In a unit's test every wrong choice has its own reason; any missed question links to where its topic is taught | Content check; integration test |
| LRN-12 | P0 | Lessons can be found from the front page, the home screen and the menu, and a learner may start with a lesson before the first check | Browser test |

## 2. Question engine

| ID | P | Requirement | Check |
|---|---|---|---|
| QST-1 | P0 | A generated question has exactly one right answer, proved by a solver separate from the explanation | Property tests over thousands of seeds |
| QST-2 | P0 | Number series and operator questions are rejected when another simple rule gives a different answer | Property test |
| QST-3 | P0 | Every question has four distinct choices and a worked solution | Schema and property tests |
| QST-4 | P0 | Wrong choices reflect real mistakes | Review; generator code names each mistake |
| QST-5 | P0 | Written questions are re-solved blind by a second agent that cannot see the key; disagreements are fixed or removed | Verification record in `docs/research` |
| QST-6 | P0 | Each law question names its law and section and links to verified facts | Content check |
| QST-7 | P0 | Answer keys are spread evenly and not given away by length | Content check |
| QST-8 | P0 | The same reference always rebuilds the same question | Property test |
| QST-9 | P0 | Learners can report a question | Browser test |
| QST-11 | P0 | An answer cannot be remembered by its place or its wording: choices move every time, a review asks the same thing through another question where one exists, and a retaken test draws questions not met yet first | Unit and server tests |
| LRN-13 | P0 | A unit can be practised in rounds of 10 and its test retaken at any time, also after it was passed; every round asks questions not met yet while there are any, and the screen says when they run out | Unit and server tests |
| QST-12 | P0 | Every unit has at least 60 written questions of its own (30 for the test, 30 for practice) in at least six forms, or a generator. Two questions are the same when knowing one answer gives the other away | Content check, switched on per topic as its questions are written |
| QST-10 | P1 | An outside subject expert reviews the whole written bank | Sign-off |

## 3. Ability, planning and memory

| ID | P | Requirement | Check |
|---|---|---|---|
| ADP-1 | P0 | Ability is an estimate with uncertainty for each skill and subject | Unit tests |
| ADP-2 | P0 | The first check adapts and covers all three subjects | Unit and browser test |
| ADP-3 | P0 | The pass chance combines ability, uncertainty, forecast and all three pass marks | Agreement with simulation within 3 points |
| ADP-4 | P0 | Today's plan ranks study by rise in pass chance per minute and says why in plain Thai | Unit test; browser test |
| ADP-9 | P1 | After today's plan is done, one button adds the next lesson and ten questions on it. Reviews due on later days are never pulled forward | Unit test; server test |
| ADP-5 | P0 | The planner beats studying topics evenly, for simulated learners | Simulation test |
| ADP-6 | P0 | Spaced review runs on FSRS and never schedules past the exam | Unit test |
| ADP-7 | P1 | Difficulty recalibrates from real answers | R1 records the answers; calibration job in R2 |
| ADP-8 | P2 | Predicted chances are calibrated against reported results | Needs outcomes |

## 4. Forecast

| ID | P | Requirement | Check |
|---|---|---|---|
| FOR-1 | P0 | Uses every usable past report found, each with year, source and type | Data file; validation test |
| FOR-2 | P0 | Gives expected questions per topic with an 80% range | Unit test |
| FOR-3 | P0 | Weighs newer and better sources more | Unit test |
| FOR-4 | P0 | Back-tested on years it has not seen, against simple rivals; the result is shown | `pnpm forecast:backtest`; forecast page |
| FOR-5 | P0 | The page explains what the forecast cannot know | Copy review |
| FOR-6 | P0 | New evidence is added as data, not code | Data file only |

## 5. Mock exam

| ID | P | Requirement | Check |
|---|---|---|---|
| EXM-1 | P0 | 100 questions, 3 hours, three subjects, drawn from the forecast | Unit test |
| EXM-2 | P0 | The server keeps the clock; leaving and returning loses nothing | Integration test |
| EXM-3 | P0 | Learners can move freely, mark questions and change answers until they submit | Browser test |
| EXM-4 | P0 | Pass or fail follows the three separate marks for the learner's level | Unit test |
| EXM-5 | P0 | The result shows marks and time lost by topic, and what to do next | Browser test |
| EXM-6 | P0 | Answer keys never reach the browser before submission | Integration test |

## 6. Platform quality

| ID | P | Requirement | Check |
|---|---|---|---|
| SEC-1 | P0 | Passwords hashed with scrypt; session tokens random and stored hashed; cookies HttpOnly and SameSite | Unit and integration tests |
| SEC-2 | P0 | A learner can reach only their own data | Integration test with two users |
| SEC-3 | P0 | All input validated; queries parameterised; sign-in rate limited | Integration tests |
| SEC-4 | P0 | Strict security headers | Header check |
| SEC-5 | P1 | PDPA: notice, consent, export and deletion | Legal review |
| QUA-1 | P0 | Engine code is pure and deterministic, with no I/O | Lint rule and tests |
| QUA-2 | P0 | Lint, types, tests and build pass | `pnpm verify` |
| QUA-3 | P0 | Forward-only SQL migrations | Migration runner |
| UX-1 | P0 | Works on a 375 px phone and on desktop, by touch and by keyboard | Browser test |
| UX-2 | P0 | Text contrast meets WCAG AA; nothing relies on colour alone | Contrast check |
| UX-3 | P0 | One clear next action on the home screen | Review |
| UX-4 | P0 | Pages that could be mistaken for official say the product is not run by สำนักงาน ก.พ. | Copy review |

## 7. Limits that always hold

- No paid service without the founder's approval. R1 calls no paid AI service.
- No deployment without the founder's word in that turn.
- No promise to pass, and no claim to have the real questions.
