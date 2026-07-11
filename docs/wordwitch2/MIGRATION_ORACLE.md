# Migration Oracle

This document defines how the existing TypeScript prototype will be used as a deterministic oracle to test and validate the Godot GDScript reimplementation during the M1 Godot Proof Slice. The goal is to prove that Godot can run the exact same logic with the exact same inputs and produce the exact same outputs.

## Golden Fixture Schema

The TypeScript engine will export its internal state at specific moments into static JSON files ("Golden Fixtures"). The Godot engine must load these fixtures, run its translated logic, and assert that its output matches the JSON perfectly.

### Fixture Format (JSON)

Every fixture will share a root structure that defines the test conditions, the initial state, the action taken, and the expected deterministic outcome.

```json
{
  "test_name": "Combat_Cast_Standard_Word",
  "seed": 123456,
  "input_state": {
    "deck": ["A", "B", "C"],
    "hand": ["T", "H", "E"],
    "discard": ["X", "Y"],
    "enemy": {
      "hp": 20,
      "ward": 5
    },
    "relics": ["tiny-titan"]
  },
  "action": {
    "type": "SPELL_CAST",
    "word": "THE"
  },
  "expected_output": {
    "base_score": 6,
    "length_mult": 1.0,
    "flat_mod": 3,
    "final_damage": 9,
    "enemy_hp_after": 16,
    "enemy_ward_after": 0
  }
}
```

### Save/Resume Schema Additions

For testing save and resume, the `expected_output` is an entire serialized game state.

```json
{
  "test_name": "Save_Mid_Turn_Resume",
  "seed": 987654,
  "input_state": {
    "deck": ["Q", "U", "I"],
    "hand": ["C", "K"],
    "plays_left": 2,
    "redraws_left": 1
  },
  "action": {
    "type": "SYSTEM_BACKGROUND_KILL"
  },
  "expected_output": {
    "resumed_state": {
       "deck": ["Q", "U", "I"],
       "hand": ["C", "K"],
       "plays_left": 2,
       "redraws_left": 1,
       "combat_phase": "PLAYER_ACTION"
    }
  }
}
```

### Keep / Rewrite / Archive Table

This table clearly delineates which parts of the TypeScript repository are being preserved for the oracle, which are being translated, and which are completely abandoned.

- **Keep (Run as Node.js Oracle):** `src/engine/dict.ts`, `src/engine/rng.ts`, `tests/`
  - The dictionary logic and RNG must remain untouched to generate the fixtures.
- **Rewrite (Translate to GDScript):** `src/engine/run.ts`, `src/engine/round.ts`, `src/engine/scoring.ts`, `src/engine/relics/`
  - The entire core logic loop will be rebuilt in Godot following the exact specifications in `COMBAT_2_SPEC.md`.
- **Archive (Discard):** `src/ui/` (Phaser scenes), `src/save/storage.ts` (Old save format).
  - Phaser is entirely replaced by Godot's UI system.

## Named Golden Cases

At least 20 named cases must be exported from TS and passing in Godot before M1 is considered technically sound. These tests ensure the Godot engine matches the TS oracle completely.

> [!NOTE]
> Because the current prototype TypeScript engine (`src/engine/round.ts`) only supports score-attack state (and not HP/Ward/combat_phase), a new adapter script `scripts/export-wordwitch2-fixtures.mjs` will be explicitly created before M1. This adapter will wrap the existing `scoring.ts` and `rng.ts` logic to deterministically generate the HP, Ward, and Phase fixtures below.

### Dictionary & RNG
1. `Dict_Check_Valid`: Input: `{"word": "APPLE"}`. Output: `{"is_valid": true}`.
2. `Dict_Check_Invalid`: Input: `{"word": "XQZ"}`. Output: `{"is_valid": false}`.
3. `Dict_Check_Prefix`: Input: `{"prefix": "APP"}`. Output: `{"is_prefix": true}`.
4. `Rng_Sequence`: Input: `{"seed": 0x51a7, "calls": 3}`. Output: `{"sequence": [0.8026448411401361, 0.6464651376008987, 0.9112642693798989]}`.
5. `Deck_Shuffle`: Input: `{"deck": ["A", "B", "C", "D"], "seed": 0x1122}`. Output: `{"shuffled": ["B", "D", "A", "C"]}`.

### Combat Math & Relics
6. `Score_Base`: Input: `{"word": "CAT", "base_scores": {"C":3, "A":1, "T":1}}`. Output: `{"chips": 5, "length_mult": 1.0, "finalScore": 5}`.
7. `Score_Length_Mult`: Input: `{"word": "APPLE", "chips": 9}`. Output: `{"length_mult": 2.0, "finalScore": 18}`.
8. `Relic_TinyTitan`: Input: `{"word": "CAT", "chips": 5, "relics": ["tiny-titan"]}`. Output: `{"relicMult": 1.5, "length_mult": 1.0, "finalScore": 8}`.
9. `Relic_LongTail`: Input: `{"word": "BANANA", "chips": 8, "relics": ["long-tail"]}`. Output: `{"length_mult": 3.0, "relicMult": 1.5, "finalScore": 36}`.
10. `Damage_Ward_Spillover`: Input: `{"finalScore": 10, "enemy": {"hp": 20, "ward": 3}}`. Output: `{"enemy_hp_after": 13, "enemy_ward_after": 0}`.
11. `Damage_Zero`: Input: `{"finalScore": 0, "enemy": {"hp": 20, "ward": 5}}`. Output: `{"enemy_hp_after": 20, "enemy_ward_after": 5}`.
12. `TileState_Enhanced`: Input: `{"word": "CAT", "bonusScores": {"C": 3}}`. Output: `{"chipsFromTiles": 8, "length_mult": 1.0, "finalScore": 8}`.

### State Machine & Limits
13. `Limit_Plays`: Input: `{"action": "SPELL_CAST", "word": "CAT", "plays_left": 0}`. Output: `{"status": "rejected", "error": "NO_PLAYS_LEFT"}`.
14. `Limit_Redraws`: Input: `{"action": "REDRAW_ACTION", "tiles": ["X"], "redraws_left": 0}`. Output: `{"status": "rejected", "error": "NO_REDRAWS_LEFT"}`.
15. `Deck_Cycle`: Input: `{"action": "DRAW", "count": 1, "deck": [], "discard": ["A"], "seed": 0x1122}`. Output: `{"hand_added": ["A"], "deck_after": [], "discard_after": []}`.
16. `Deck_Empty_Damage`: Input: `{"action": "DRAW", "count": 1, "deck": [], "discard": []}`. Output: `{"player_hp_delta": -1, "hand_added": []}`.

### Save & Resume
17. `Save_Turn_Start`: Input: `{"phase": "TURN_START", "turn": 2}`. Output: `{"combat_phase": "TURN_START", "turn_number": 2}`.
18. `Save_Player_Action`: Input: `{"phase": "PLAYER_ACTION", "plays_left": 2}`. Output: `{"combat_phase": "PLAYER_ACTION", "plays_left": 2}`.
19. `Resume_State_Integrity`: Input: `{"saved_state": {"combat_phase": "PLAYER_ACTION", "player_hp": 15, "plays_left": 1}}`. Output: `{"restored": true, "player_hp": 15, "plays_left": 1}`.
20. `Boss_Rule_Enforcement`: Input: `{"action": "SPELL_CAST", "word": "CATS", "boss_restrictions": {"no_s": true}}`. Output: `{"status": "rejected", "error": "BOSS_RESTRICTION"}`.

## M1 Go/No-Go

The M1 Godot Proof Slice will only be approved to move to M2 if the following checklist (copied from the evaluation report) is strictly met within a 10-day sprint. Failure to pass every single item results in an immediate rollback.

### 10-Day Godot Gate Conditions

1. **Dictionary Performance:** Loading the 100k+ word dictionary into Godot memory takes < 1.0s on a mid-range mobile device (e.g., iPhone 11 or equivalent Android). Word lookups must take < 16ms (1 frame). This is the highest risk technical item. We will strictly use a `.json` or binary serialized Trie.
2. **Oracle Equivalence:** Godot's GDScript unit tests must load the 20+ JSON fixtures generated by the TS engine and pass with 100% success.
3. **Save/Load Fidelity:** The combat state machine can be paused, serialized to a Godot `FileAccess` JSON, and perfectly resumed on app cold start.
4. **Mobile Layout Constraints:** The basic UI renders correctly on physical iOS and Android devices without cropping or unclickable safe-area violations, respecting the exact resolutions in `ART_BIBLE.md`.
5. **Memory Leak Check:** Playing 10 simulated combats in a row does not increase baseline RAM usage by more than 10MB in the Godot profiler.

## Rollback Plan

Godot is an unproven technology stack for this specific team and architecture. If the M1 Godot Proof Slice fails the Go/No-Go gate (for instance, if GDScript cannot parse the dictionary fast enough without locking the main thread), the following rollback plan executes immediately:

1. **Halt Godot Development:** The `wordwitch-godot/` directory is archived. The codebase is frozen. All branches related to Godot are shelved.
2. **Revert to TypeScript/Phaser:** Development resumes on the existing stack in `src/`. The TypeScript codebase is treated as the permanent source of truth.
3. **Combat 2.0 via Phaser:** The Combat 2.0 Spec and Build Matrix are implemented entirely in TypeScript. The `Run` and `Round` classes are refactored to support the new state machine natively.
4. **UI Refactor:** The Phaser UI is rebuilt to adhere to the `ART_BIBLE.md` and Mobile Layout Rules. HTML/DOM overlays may be introduced to solve Phaser's text rendering/accessibility limitations if necessary.
5. **Timeline Impact:** The 12-week vertical slice is preserved, but week 1-2 effort is written off as an exploratory spike. No Godot-specific asset pipelines will be utilized moving forward. The project returns to Webpack/Cordova builds for mobile deployment. All technical debt accrued during the Godot transition is formally documented.
