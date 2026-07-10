---
description: Run Wordwitch 2 M0 with Gemini Pro as controller and Flash as bounded evidence workers
---

Act as `@controller` using Gemini 3.1 Pro High.

1. Read `.agents/agents.md`, `.agents/rules/wordwitch-milestone-gate.md` and `.agents/skills/controller-m0.md`.
2. Read `prompts/ANTIGRAVITY_GEMINI_CONTROLLER_M0.md` completely.
3. Run `npm run milestone:status`. Continue only when M0 is active.
4. Execute the prompt exactly. Use no more than three Gemini 3.5 Flash High evidence workers and obey their task/output contract.
5. Produce all M0 artifacts and the controller-owned completion report.
6. Run `npm run milestone:check -- M0` and `git diff --check`.
7. Fix structural failures, then stop with M0 `READY_FOR_REVIEW`.
8. Do not run M1, do not write a review verdict and do not ask the user for intermediate approval.
