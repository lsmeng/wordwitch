# Gemini 3.5 Flash High Worker Task

Task ID:`<ID>`

Runtime model:Gemini 3.5 Flash High.

Inspect only:

- `<exact path>`

Answer no more than five factual questions:

1. `<question>`

Write only:`docs/wordwitch2/evidence/<ID>.md`

For every extracted fact include repository `file:line` evidence, confidence, the scope limit and whether controller judgment is required. Report an explicit source conflict only when two cited sources directly disagree; otherwise write `none`.

Do not infer cross-system contradictions from partial context, recommend product direction, decide architecture, draft or edit canonical specifications, modify code, write the M0 report, run milestone review commands, use destructive git commands, or continue to another task. Stop after writing the evidence note.
