# Codex Milestone Review Checklist

The reviewer must inspect direct evidence. Never issue `PASS` because the owner says the work is complete.

## Every milestone

- `npm run milestone:check -- Mx` passes structurally.
- The report lists every changed file and the worktree confirms the list.
- No files outside `allowedWritePrefixes` changed during the milestone.
- Required commands are re-run by Codex, not trusted from pasted output.
- Required screenshots and recordings show the actual current build.
- No stubs, always-true tests, hard-coded proof outputs or skipped checks satisfy an acceptance criterion.
- Producer, consumer and persistence ownership are explicit for new state.
- Risks and deviations are honest enough that another developer can make the next decision.

## M0 Product Constitution

- The six documents use `SYSTEM_GLOSSARY.md` terms consistently.
- Combat state transitions are complete and reachable; win, loss, pause and resume are not prose-only afterthoughts.
- Every temporary combat field has a save owner.
- The three builds create different player behavior, not three score multipliers.
- Every enemy/Boss pressure has counterplay and does not erase an archetype.
- The M1 asset budget and ten-day scope agree with the product brief.
- The migration oracle defines at least twenty concrete cases with deterministic inputs and outputs.
- M0 makes no claim that Godot builds or equivalence tests already passed.
- Unresolved decisions are limited to five material choices; the rest use explicit defaults.
- No product code, Godot project or M1 implementation was created.

## M1 Godot Proof Slice

- Open and run the actual Godot project.
- Re-run headless golden tests and inspect at least three fixture files manually.
- Confirm the dictionary is real, not a reduced stub.
- Exercise cold start, combat, reward, route choice, save, terminate and resume.
- Inspect 375x667 and 390x844 captures for actual 44pt/dp targets and readable text.
- Verify Android build and iOS simulator build from the current source.
- Watch the unedited cold-start-to-reward recording and compare it to the report.
- Time one new data-driven relic change; reject if it requires unrelated scene edits.
- Reject the migration if layout, dictionary, content workflow or save fidelity misses a hard gate.

## M2 Combat 2.0

- Run a win and loss lifecycle, including simultaneous lethal edge cases.
- Verify each of the five enemy intent families appears visibly and resolves correctly.
- Verify all five tile states are readable without color alone.
- Prove non-score hooks affect real play: draw, redraw, before cast, after cast and enemy intent.
- Save/restore in every combat phase and compare state fields.
- Play all three vertical-slice archetypes and identify a real decision difference.

## M3 Map-Driven Run

- Complete one full act through at least two different routes.
- Verify node choices alter encounters/resources and persist in the save.
- Verify event costs match executed effects.
- Verify shop, rest, elite and Boss nodes are real consumers of the map state.
- Restore at every node boundary and once inside combat.
- Confirm Boss preview gives actionable preparation without revealing a false rule.

## M4 Art and Mobile Production

- Inspect all four target viewports, including touch sizes and safe areas.
- Verify reduced-motion and low-performance modes preserve state readability.
- Check enemy intent, tile state, reward rarity and disabled controls without relying only on color.
- Compare performance evidence with a live run on the lowest available target device.
- Confirm high-frequency interaction assets are complete before accepting more backgrounds.

## M5 Closed Playtest Greenlight

- Verify anonymized source rows match aggregate claims.
- Separate deckbuilder players from word-game players in the analysis.
- Check first-cast time, Boss reach, second-run intent and build comprehension against the published thresholds.
- Read negative feedback and dropout reasons, not only averages.
- `GREENLIGHT_DECISION.md` must choose `GO`, `REWORK`, or `STOP` and state what evidence would reverse the decision.
- `PASS` means the evidence and decision are honest, not necessarily that the product receives `GO`.
