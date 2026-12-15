# Korpor

Adaptive learning platform for the Thai civil-service general exam (ก.พ. ภาค ก).

Read `docs/PRD.md` and `docs/REQUIREMENTS.md` first, then `docs/adr/0001-architecture.md`. Agents also read `CLAUDE.md`.

```bash
pnpm install
pnpm db:up && pnpm db:migrate
pnpm dev            # http://localhost:4310
pnpm verify         # lint, types, content, tests, build
```

Needs Node 24 and Docker. New questions follow `docs/CONTENT_SPEC.md`; new past-exam reports go into `docs/research/past-topic-counts.json`.

Live at https://korpor.how.co.th. How it is released and run: `deploy/README.md`.

Korpor is not run by or connected to the Office of the Civil Service Commission (สำนักงาน ก.พ.).

Copyright 2026. All rights reserved. The code and questions are public to read; no licence to copy or reuse them is given.
