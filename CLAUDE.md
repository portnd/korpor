# Korpor: adaptive learning platform for the ก.พ. ภาค ก exam

**Read `docs/PRD.md` and `docs/REQUIREMENTS.md` before any work.** They carry the founder's order in their own words.
North star: the learner passes all three subjects of the next real exam. Correct content comes before everything else.

## Non-negotiables
- A question ships only if its key is proved by a solver or confirmed by a blind second solve.
- Lessons must be excellent and cover everything the exam asks, not merely exist under every heading (founder's rule, 16 December 2026). Check coverage against the whole exam, with a list made by someone who did not write the lessons, and say plainly what is still missing.
- Practice asks only what the learner has been taught. Mix topics only after each one has been taught.
- Questions must be many and truly different, so nobody passes by remembering an answer (founder's rule, 16 December 2026): at least 30 practice and 30 test questions per unit, in at least six forms, or a generator. Moving choices or changing a name does not make a new question.
- Never invent facts, law sections, statistics, sources or results. Never copy past papers.
- Never promise a pass or claim to have real questions. Say the product is not run by สำนักงาน ก.พ.
- No paid service and no deployment without the founder's word in that turn.
- Every function ships with tests. Run `pnpm verify` and report the real result.

## Map
- `src/engine/` pure domain code, no I/O: generators, ability, readiness, planner, memory, forecast, exam
- `src/content/` authored questions and lessons (JSON), schema in `schema.ts`, rules in `docs/CONTENT_SPEC.md`
- `src/server/` database, auth and use cases; `db/migrations/` forward-only SQL
- `src/app/`, `src/ui/` Next.js screens, in Thai
- `docs/research/` evidence with sources

## Releasing
`git push origin main:production` releases to https://korpor.how.co.th (`deploy/README.md`). Only on the founder's word in that turn. The repository is public: never commit secrets, personal data or server details.

## Running
Node 24 (`~/.nvm/versions/node/v24.22.3`), pnpm. `pnpm db:up && pnpm db:migrate && pnpm dev` serves http://localhost:4310.

Talk to the founder in Thai. Code, commits and documents in English.
