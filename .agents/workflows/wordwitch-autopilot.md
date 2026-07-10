---
description: Run all Wordwitch 2 milestones with Gemini Pro, Flash workers and automatic Codex review gates
---

Act as `@controller` using Gemini 3.1 Pro High.

1. Read `.agents/agents.md`, `.agents/rules/wordwitch-milestone-gate.md` and `prompts/ANTIGRAVITY_GEMINI_AUTOPILOT.md` completely.
2. Confirm `npm run milestone:supervisor -- status` reports a running supervisor. If it is stopped, run `npm run milestone:supervisor -- start --interval 30`.
3. Execute the autopilot prompt exactly, beginning with the currently active milestone.
4. Use Gemini 3.5 Flash High only for bounded worker packets.
5. After each structurally valid report, wait for the external Codex verdict with `npm run milestone:await-review -- Mx 30`.
6. Fix `FAIL` findings within the same milestone; continue after `PASS`; stop only at the explicit escalation limit, an external blocker or completion of all milestones.
7. Never issue or imitate a Codex review verdict.
