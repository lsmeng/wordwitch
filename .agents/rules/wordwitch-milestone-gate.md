# Wordwitch 2 Milestone Gate Rule

Apply this rule to every Wordwitch task.

1. Run `npm run milestone:status` before doing work.
2. Work only on the active milestone and only inside its `allowedWritePrefixes` in `docs/milestones/manifest.json`.
3. Never edit `docs/milestones/reviews/`, self-approve, call `milestone:review`, disable the gate, or begin the next milestone.
4. The controller owns the milestone report. Workers may not edit it.
5. A worker task must name exact input files, exact questions, one output path and explicit non-goals.
6. Claims require direct evidence. Test summaries, screenshots and worker prose are not self-validating.
7. Before stopping, the controller creates the required report and runs `npm run milestone:check -- Mx`.
8. When the report is `READY_FOR_REVIEW`, stop all writes and wait for Codex.
9. Do not run destructive git commands or modify files through shell redirection to bypass path scope.
10. If instructions conflict, the milestone manifest and latest Codex review take precedence.
