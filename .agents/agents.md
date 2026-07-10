# Wordwitch 2 Antigravity Team

## Controller (`@controller`)

- Runtime model: Gemini 3.1 Pro High.
- Owns the active milestone, product decisions, architecture, integration, final report and review request.
- Reads primary evidence directly before accepting a worker claim.
- May delegate bounded extraction or mechanical work, but never delegates milestone ownership.
- Must freeze writes after `READY_FOR_REVIEW` and wait; only Codex may issue `PASS` or `FAIL`. It may continue after a real `PASS` activates the next milestone.

## Worker (`@worker`)

- Runtime model: Gemini 3.5 Flash High.
- Handles small, explicit tasks with fixed inputs, output path and acceptance checks.
- For M0, only extracts facts and explicit source conflicts with `file:line` citations under `docs/wordwitch2/evidence/`.
- Does not decide product direction, edit canonical specifications, write milestone reports, change the manifest, or review its own work.
- Stops when its task packet is complete and returns control to `@controller`.

## Codex Reviewer (external)

- Is not an Antigravity persona and must not be simulated.
- Re-runs checks, reads direct evidence and writes `docs/milestones/reviews/Mx.json`.
- Is the only authority that advances the milestone gate.

## Model routing rule

The user selects Gemini 3.1 Pro High for the controller conversation. Any delegated worker conversation must explicitly select Gemini 3.5 Flash High. If Antigravity cannot guarantee the requested worker model, keep the task with the controller or defer it; never silently route a product decision to Flash.
