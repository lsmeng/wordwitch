# Wordwitch 2 Milestone Gate

This directory defines the mandatory review gates for the Wordwitch 2 reboot. Agents may complete one milestone at a time. A milestone only advances when Codex writes a `PASS` review in `docs/milestones/reviews/`.

## Gate sequence

| ID | Owner | Deliverable | Advancement rule |
|---|---|---|---|
| M0 | Controller | Product constitution and six design specifications | Codex reviews consistency, scope and testable decisions |
| M1 | Controller | Godot proof slice on mobile | Codex reviews the real build, evidence and migration gates |
| M2 | Controller | Combat 2.0 | Codex reviews the complete enemy-intent combat loop |
| M3 | Controller | Map-driven run | Codex reviews one full act, save/restore and economy |
| M4 | Controller | Art and mobile production | Codex reviews four target viewports and performance evidence |
| M5 | Controller | Closed-playtest greenlight | Codex reviews player evidence and decides production go/no-go |

## Automatic enforcement

The project hooks call `scripts/milestone-gate.mjs` at three points:

1. `SessionStart` tells the agent which milestone is active and where it may write.
2. `PreToolUse` blocks `Edit`/`Write` outside the active milestone scope. It also blocks agent attempts to issue a Codex review.
3. `Stop` prevents an agent from finishing while required artifacts or the milestone report are missing. Once the report is valid, the agent may stop, but writes freeze until Codex returns `PASS` or `FAIL`.

A fixed timer is less reliable than lifecycle hooks because an agent can finish between polling intervals. For a visible terminal monitor, run:

```bash
npm run milestone:watch -- 30
```

This prints a new status whenever the report or review state changes. The number is the polling interval in seconds.

## Agent commands

```bash
npm run milestone:status
npm run milestone:check -- M0
```

Agents must not run review commands or edit `docs/milestones/reviews/`.

## Antigravity entry

Open this repository as an Antigravity workspace, select Gemini 3.1 Pro High for the controller conversation, start the external reviewer, and invoke:

```bash
npm run milestone:supervisor -- start --interval 30
```

```text
/wordwitch-autopilot
```

The workflow is registered by `.agents/workflows/wordwitch-autopilot.md`. The background supervisor polls every 30 seconds and launches a read-only, schema-constrained Codex review whenever the active report becomes structurally ready. Gemini waits for that verdict and may continue only after `PASS`. Model selection is an Antigravity runtime setting; Markdown role files do not prove that the requested model was actually used, so confirm the model in Agent Manager before starting each controller or worker conversation.

If the workflow menu has not refreshed, paste `prompts/ANTIGRAVITY_GEMINI_AUTOPILOT.md` into a new Gemini 3.1 Pro High conversation instead.

Supervisor controls:

```bash
npm run milestone:supervisor -- status
npm run milestone:supervisor -- stop
```

## Codex review procedure

When the user asks Codex to review a milestone:

1. Run `npm run milestone:check -- Mx`.
2. Read every required artifact and the report. Do not accept the report as evidence for itself.
3. Re-run claimed commands and inspect visual evidence where relevant.
4. Compare the worktree against the milestone's allowed scope.
5. Record the result:

```bash
npm run milestone:review -- M0 PASS "Accepted after design consistency review."
npm run milestone:review -- M0 FAIL "Combat state machine has no loss transition."
```

A `FAIL` automatically requires the next report revision. The same milestone remains active and may be edited again. A `PASS` activates the next milestone.

Each milestone allows at most three report revisions. A third rejection stops automated rework and returns the decision to the user; it does not permit a fourth attempt filled with more prose.

## What a report is not

- A green test suite is supporting evidence, not completion proof.
- Screenshots do not prove interaction or save/restore behavior.
- A design document does not prove that its system is wired into the real run.
- File counts, feature counts and lines of code are not quality metrics.
- An agent may not mark its own milestone `PASS`.

## Emergency control

The gate is enabled by `enabled: true` in `manifest.json`. Only Codex should disable it, and only to repair the gate itself. Disabling the gate is not a valid way to unblock product work.
