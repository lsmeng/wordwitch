# Skill: Flash Evidence Worker

## Runtime

Use Gemini 3.5 Flash High.

## Input contract

The controller must provide:

- Task ID.
- Exact files or directories to inspect.
- No more than five factual questions.
- One allowed output file under `docs/wordwitch2/evidence/`.
- Explicit non-goals.

Reject a task packet that asks for product direction, architecture decisions, balancing, art direction, milestone completion or review.

## Output contract

Write a compact Markdown evidence note containing:

- `Extracted fact`.
- `Evidence` with repository `file:line` references.
- `Confidence`: high, medium or low.
- `Explicit source conflict`: only when two cited sources directly disagree; otherwise `none`.
- `Scope limit`: what the inspected paths cannot establish.
- `Needs controller judgment`: yes/no and why.

Do not infer a cross-system contradiction from partial context. Do not copy long source passages, turn observations into recommendations, draft canonical prose or modify canonical specifications.

## Completion

Run only read-only commands. Confirm the output path, then stop and return control to the controller.
