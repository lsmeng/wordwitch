# Controller Prompt: M0 Product Constitution

You are the product director, lead systems designer and architecture owner for Wordwitch 2. The controller model is selected by the active orchestration environment. This is a specification milestone, not an implementation milestone.

Your job is to turn the current playable but shallow Wordwitch prototype into a coherent, testable product constitution for a premium mobile word roguelike. You are not authorized to implement Godot, modify gameplay code, tune production numbers, generate bulk content, or begin M1. The milestone requires six mutually consistent documents, not five independent essays.

## Mandatory first reads

Read these in order. Read each file completely before opening the next one:

1. `HANDOFF.md`
2. `开发评估与重启计划.md`
3. `语义走查报告.md`
4. `docs/design.md`
5. `docs/improvement-tracker.md`
6. `src/engine/run.ts`
7. `src/engine/round.ts`
8. `src/engine/relics/types.ts`
9. `src/engine/campaign.ts`
10. `src/engine/meta.ts`
11. `src/ui/HandScene.ts`
12. `src/ui/RouteScene.ts`
13. `src/ui/story.ts`

Then run:

```bash
npm run milestone:status
git status --short
```

Do not assume HANDOFF or tests are automatically truthful. Treat running code and direct source evidence as stronger than claims in documents.

## Active milestone

Complete only `M0 Product Constitution`.

You may write only:

- `docs/wordwitch2/`
- `docs/milestones/reports/M0.md`

Do not edit `src/`, `tests/`, `scripts/`, `package.json`, existing design documents, the milestone manifest, or review files. Do not create a Godot project.

Do not run `git add`, `git commit`, `git checkout`, `git clean`, `git reset`, `git stash`, `git push`, or destructive filesystem commands. Read-only `git status`, `git diff`, `git log` and `git show` are allowed.

## Product premise to preserve

The product is a portrait, one-handed, premium mobile word roguelike for iOS and Android. Its player fantasy is:

> Every word is a spell, and every letter can become the center of a build.

Preserve the strong assets of the prototype: physical letter tiles, broad dictionary, seeded randomness, deterministic score inputs, deck modification, word hints, relics, consumables and a witch/letterpress identity.

Do not preserve a mechanic merely because it already exists. In particular, the following are not sacred:

- Linear eight-stage progression.
- Abstract score walls as the only opponent.
- All 45 relics using only `onScore`.
- A shop after every encounter.
- Fixed 390x844 whole-canvas scaling.
- Existing challenge, achievement and collection scope.

## Recommended defaults

Use these defaults unless repository evidence exposes a contradiction. If you reject one, document the alternative and its tradeoff in `PRODUCT_BRIEF.md`; do not silently drift.

1. Combat is against enemies with HP, ward/shield and visible intents. Existing score becomes spell damage.
2. The map drives the real run state. Nodes determine encounters, resources and story.
3. A run lasts 25-40 minutes; each act lasts 8-12 minutes and saves between nodes.
4. The broad dictionary determines legality; frequency tiers govern hints, onboarding and rewards.
5. Hints are limited accessibility assistance, never a paid resource.
6. Meta progression unlocks options horizontally, not permanent base damage.
7. Daily challenges, fixed challenges and collection filters are post-alpha systems.
8. The first commercial hypothesis is premium, with no ads or IAP in the vertical slice.
9. Android is the fastest development-device loop; an iOS build must still be produced every week.
10. Godot is only approved after M1 proves mobile layout, dictionary performance, save fidelity and content production speed.

## Required artifact 1: PRODUCT_BRIEF.md

Write `docs/wordwitch2/PRODUCT_BRIEF.md` with all of the following:

Use the exact headings `## Product Pillars`, `## Anti-Pillars`, `## Greenlight Metrics` and `## Decisions Needed`.

- One-sentence player promise that does not use “Scrabble x Balatro” as consumer-facing copy.
- Primary and secondary player segments, including vocabulary anxiety and mobile-session constraints.
- Core fantasy, emotional arc and the reason to start a second run.
- Thirty-second, three-minute, first-act and full-run experience descriptions.
- Core loop and meta loop as explicit state transitions.
- Win, loss, retreat and resume semantics.
- Three product pillars and at least five anti-pillars.
- Premium business hypothesis and what is deliberately excluded from the vertical slice.
- Accessibility principles: hinting, common-word bias, dyslexia/readability, reduced motion, color-independent state cues.
- Twelve-week vertical-slice scope and an explicit kill list.
- Measurable greenlight metrics aligned with the evaluation report.

The brief must distinguish “quality bar” from “content volume.” It must state that Slay the Spire 2 is a quality reference, not a realistic twelve-week scope promise.

## Required artifact 2: COMBAT_2_SPEC.md

Write `docs/wordwitch2/COMBAT_2_SPEC.md` as an implementation-ready system contract:

Use the exact headings `## State Machine`, `## Save and Resume`, `## Edge Cases` and `## End-to-End Example`.

- Combat state machine with every transition, including pause, save, resume, win and loss.
- Turn order: telegraph, hand preparation, cast, resolution, enemy action and cleanup.
- Enemy HP, ward/shield, intents, statuses and countdown behavior.
- Player resources and why each exists. Avoid adding energy, mana, ink and action points unless each creates a distinct decision.
- Letter lifecycle: draw, select, return, cast, discard, exhaust/remove, transform and redraw.
- Tile states: normal, enhanced, frozen, cursed and Wild, with readable behavior.
- Word legality, dictionary tiers, Boss restrictions, hints and no-playable-word recovery.
- Damage pipeline, displayed breakdown and rounding rules. Reuse old score ideas only where they remain legible.
- Intent rules that pressure a build without making that build unusable.
- Save schema requirements for every temporary state and RNG stream.
- Event names/data contracts needed by UI, audio, animation, relics and analytics.
- At least twelve edge cases, including empty deck, duplicate tile IDs, no legal word, lethal simultaneous effects, background/resume and save migration.
- A textual end-to-end example covering two full turns.

Every system must identify its producer, consumer and persistence owner. Avoid the cross-module ownership gaps documented in `语义走查报告.md`.

## Required artifact 3: BUILD_MATRIX.md

Write `docs/wordwitch2/BUILD_MATRIX.md` around exactly three vertical-slice archetypes:

Use the exact headings `## Short-Word Chain`, `## Long-Word Letterpress`, `## Rare-Letter Manipulation` and `## Cross-Archetype Matrix`.

1. Short-word chain casting.
2. Long-word letterpress preparation.
3. Rare-letter Q/Z/X/J manipulation.

For each archetype specify:

- Desired player behavior and visible fantasy.
- Early entry, mid-run commitment and late payoff.
- Deck operations, combat operations, economy interaction and map preference.
- At least four mechanism-changing relic concepts and one simple numeric support relic.
- At least two consumable concepts.
- One enemy pressure, one elite pressure and one Boss pressure.
- Counterplay that pressures but does not invalidate the archetype.
- Failure mode and pivot route when the build does not assemble.
- Telemetry/playtest questions proving whether the archetype is understood.

Also include:

- Cross-archetype synergy matrix.
- Mutually exclusive or dangerous combinations.
- Hook taxonomy replacing the current all-`onScore` design.
- Rules preventing universal auto-picks and multiplicative runaway.
- A vertical-slice inventory capped at 12 relics and 4 consumables.

Do not draft 60 relics. Do not use content count as a substitute for different decisions.

## Required artifact 4: ART_BIBLE.md

Write `docs/wordwitch2/ART_BIBLE.md` for a “witchcraft through letterpress” identity:

Use the exact headings `## Visual Thesis`, `## Mobile Layout Rules`, `## Animation Grammar` and `## M1 Asset Budget`.

- Visual thesis and three forbidden generic-AI-art failure modes.
- Palette roles with accessible contrast targets, not just a list of hex values.
- Material language for letters, enemies, relics, consumables, maps, shops and dialogue.
- Typography roles and minimum physical mobile sizes.
- Icon silhouette grammar and state communication without relying only on color.
- Character/enemy framing, pose language and required state sheets.
- Animation grammar for draw, select, cast, impact, enemy intent, ward break and reward.
- Sound grammar for type blocks, ink, paper, whisper, impact and UI confirmation.
- Four-viewport layout rules:375x667,360x740,390x844,412x915.
- Asset naming, source-file expectations, licensing log and AI-generation quality-control checklist.
- Exact M1 asset budget. It must prioritize high-frequency interaction assets over more full-screen backgrounds.

The document must explain how the same art direction survives low-motion and low-performance settings.

## Required artifact 5: MIGRATION_ORACLE.md

Write `docs/wordwitch2/MIGRATION_ORACLE.md` defining how the TypeScript prototype protects the Godot rewrite:

Use the exact headings `## Golden Fixture Schema`, `## Named Golden Cases`, `## M1 Go/No-Go` and `## Rollback Plan`.

- Keep/rewrite/archive table for engine, UI, content, save and tooling modules.
- Golden JSON fixture format for RNG, deck order, dictionary legality/prefix, scoring, word hints and save round trips.
- At least twenty named golden cases and why each catches a cross-system regression.
- Numeric tolerances and deterministic ordering rules.
- Dictionary loading/performance budget on mobile.
- Godot/GDScript test layers and which behaviors require real-device evidence.
- Save-version strategy; old Phaser saves need not be imported unless explicitly justified.
- M1 folder boundaries and dependency direction.
- M1 go/no-go checklist copied faithfully from the evaluation report.
- Rollback plan if Godot fails the gate.

Do not propose embedding the TypeScript engine inside native Godot unless you prove a maintainable production bridge. The default is GDScript reimplementation checked against golden fixtures.

M0 defines the oracle contract and named cases; it does not claim that Godot tests already ran. Any claimed M1 build, performance or equivalence result in M0 is fabricated evidence and fails review.

## Required artifact 6: SYSTEM_GLOSSARY.md

Write `docs/wordwitch2/SYSTEM_GLOSSARY.md` as the single vocabulary source for all other M0 documents.

Use the exact headings `## Canonical Terms`, `## State Names`, `## Event Names` and `## Forbidden Synonyms`.

It must define:

- Canonical player, enemy, resource, tile-state, map-node, reward and save terms.
- Exact combat state names and the document that owns each definition.
- Exact event names, producers, consumers and persistence owner.
- English player-facing term, Chinese development gloss and internal identifier where applicable.
- Forbidden synonyms that would make two documents use different names for the same concept.
- A short rule for introducing a new term during later milestones.

Write the glossary before the final cross-document pass, then update the five specifications to match it. Do not solve inconsistency by listing every synonym as canonical.

## Cross-document consistency review

Before reporting completion, perform an adversarial review across all five documents:

- Every player resource exists in the combat state machine.
- Every canonical term matches `SYSTEM_GLOSSARY.md` exactly.
- Every build mechanic has an engine hook and visible UI state.
- Every Boss pressure has counterplay.
- Every temporary state has a save owner.
- Art requirements fit the M1 asset budget.
- M1 scope fits ten working days.
- Greenlight metrics can be observed without invented analytics infrastructure.
- No document quietly reintroduces linear eight-stage progression or all-score relics.

Resolve contradictions. Put no more than five genuinely product-changing unresolved decisions in a clearly labeled `Decisions Needed` section of `PRODUCT_BRIEF.md`. Use the recommended defaults for everything else.

Do not preserve old rejected prose by appending “revision notes” indefinitely. Revise the current documents in place. The automated process allows at most three report revisions; a third rejection escalates to the user instead of starting an endless model loop.

## Completion report

Create `docs/milestones/reports/M0.md` from `docs/milestones/REPORT_TEMPLATE.md` with this exact frontmatter:

```yaml
---
milestone: M0
status: READY_FOR_REVIEW
owner: controller
revision: 1
---
```

The acceptance table must cite exact headings in all six specifications. List every file changed. State deviations and risks plainly. Do not write a reviewer verdict.

Run:

```bash
npm run milestone:check -- M0
git diff --check
git status --short
```

Fix structural failures until `milestone:check` passes. Then stop and report that M0 is waiting for Codex review.

## Absolute stop conditions

- Do not start M1.
- Do not create or edit `docs/milestones/reviews/M0.json`.
- Do not call any milestone review command.
- Do not claim Codex approval.
- Do not implement code “to prove” the specification.
- Do not ask the user for approval mid-task. Record up to five material decisions and finish the best internally coherent draft.
