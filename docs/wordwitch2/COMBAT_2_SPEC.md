# Combat 2.0 Specification

This document details the transition from abstract score-attack rounds into tactical, enemy-facing combat. The combat engine drives the core interactive loop of Wordwitch 2.

## State Machine

The combat state machine is strictly linear in its core loop, but must gracefully handle interruptions (pause, background, save/resume) without losing state.

### Core States

1. **`COMBAT_INIT`**
   - **Producer:** Map Node transition.
   - **Actions:** Loads enemy data, establishes starting HP/Ward for player and enemy, initializes combat RNG seed, draws initial hand.
   - **Transitions to:** `TURN_START`

2. **`TURN_START`**
   - **Producer:** `COMBAT_INIT` or `ENEMY_ACTION`.
   - **Actions:** Rolls and locks in enemy intent. UI telegraphs the upcoming attack/debuff. Decrements temporary status counters.
   - **Transitions to:** `PLAYER_ACTION`

3. **`PLAYER_ACTION`**
   - **Producer:** `TURN_START`.
   - **Actions:** The game waits for user input. The player can select tiles to build words, use consumables, or initiate a redraw.
   - **Transitions to:** `SPELL_CAST` (if a word is submitted), `REDRAW_ACTION` (if tiles are discarded), or `COMBAT_END` (if retreat is permitted).

4. **`SPELL_CAST`**
   - **Producer:** `PLAYER_ACTION`.
   - **Actions:** Checks word legality against the dictionary and Boss restrictions. If legal, consumes a "Play", removes tiles from hand, calculates base damage, and triggers `onCast`.
   - **Transitions to:** `HOOK_RESOLUTION`

5. **`REDRAW_ACTION`**
   - **Producer:** `PLAYER_ACTION`.
   - **Actions:** Discards selected tiles, consumes a "Redraw", and draws new tiles. Triggers `onDiscard`.
   - **Transitions to:** `HOOK_RESOLUTION`

6. **`HOOK_RESOLUTION`**
   - **Producer:** `SPELL_CAST` or `REDRAW_ACTION`.
   - **Actions:** Resolves all passive relic triggers, tile state effects (e.g., Cursed tiles taking effect), and calculates final modified damage.
   - **Transitions to:** `DAMAGE_APPLY`

7. **`DAMAGE_APPLY`**
   - **Producer:** `HOOK_RESOLUTION`.
   - **Actions:** Subtracts computed damage from the enemy's Ward, then HP. 
   - **Transitions to:** `COMBAT_END` (if enemy HP <= 0) or `ENEMY_ACTION` (if player is out of Plays/chooses to end turn), or back to `PLAYER_ACTION` (if player has Plays left).

8. **`ENEMY_ACTION`**
   - **Producer:** `DAMAGE_APPLY`.
   - **Actions:** Executes the telegraphed intent. Applies damage to player, adds status effects, or buffs itself.
   - **Transitions to:** `COMBAT_END` (if player HP <= 0) or `TURN_START`.

9. **`COMBAT_END`**
   - **Producer:** `DAMAGE_APPLY` or `ENEMY_ACTION`.
   - **Actions:** Evaluates win/loss condition. Cleans up temporary combat variables.
   - **Transitions to:** Map Node (Win) or Run Over Screen (Loss).

### Interrupt States
10. **`PAUSE_MENU`**
    - **Producer:** Any player-facing state (e.g. `PLAYER_ACTION`, `TURN_START`).
    - **Actions:** Combat logic paused for user settings or interruption.
    - **Transitions to:** Previous state (Resume), or `SAVE_YIELD` (Save & Quit).

11. **`SAVE_YIELD`**
    - **Producer:** `PAUSE_MENU`, or OS background event during any player-facing state.
    - **Actions:** State serialized to disk (`combat_phase` records the exact state to restore). App safely yields to OS.
    - **Transitions to:** Restored State (on App cold start). If interrupted during `SPELL_CAST` or `DAMAGE_APPLY`, resumes to `PLAYER_ACTION` prior to cast.

## Player Resources

We avoid abstract resources like "Mana" or "Action Points" unless they enforce unique decisions. The primary resources are:

1. **HP (Health Points):** The player's life. Persists across combat encounters. Reaching 0 ends the run.
2. **Plays (Casts):** The number of words a player can cast per turn. This prevents endless short-word spamming and forces optimization. Default is typically 3-4 per turn.
3. **Redraws:** The number of times a player can discard selected tiles to draw new ones. Default is 2-3 per turn.
4. **Hand Size:** Determines how many letters are available. Default is 10.
5. **Money (Gold):** Used in shops between encounters. Never spent during combat.

## Letter Lifecycle

1. **Draw:** Pulled from the Deck into the Hand up to the Hand Size limit.
2. **Select:** Moved from the Hand into the spell slot for preview.
3. **Return:** Moved from the spell slot back to the Hand.
4. **Cast:** A legal word is submitted. Tiles leave the Hand/slot permanently for this combat.
5. **Discard:** Tiles are manually discarded via a Redraw action and enter a discard pile (reshuffled when deck is empty).
6. **Exhaust/Remove:** Permanently destroyed for the remainder of the combat, or entirely removed from the run deck.
7. **Transform:** A tile's letter or state is permanently altered (e.g., A becomes E).

## Tile States

Tiles can carry states that alter their behavior. These states must be visually distinct via icons and materials, not just color.

- **Normal:** Standard letter behavior.
- **Enhanced:** Yields double base value or provides flat damage bonuses when played.
- **Frozen:** Cannot be selected or discarded until thawed (usually by playing a word adjacent to it in the hand, or via a specific consumable).
- **Cursed:** If left in the hand at the end of the turn, deals 1 damage to the player.
- **Wild:** Can act as any letter. Score value is usually 0.

## Dictionary and Word Legality

Legality is determined by a comprehensive dictionary.
- **Tiers:** Words are categorized by frequency (Common, Uncommon, Rare). Common words form the backbone of play; Rare words might trigger specific Relic bonuses.
- **Boss Restrictions:** Bosses impose temporary rules (e.g., "No words containing 'S'", "Words must be exactly 5 letters").
- **No-Playable-Word Recovery:** If the player has no plays or redraws, and the hand contains no legal words, the game must offer an "Emergency Redraw" or allow ending the turn safely.
- **Hints:** A limited accessibility feature. Highlights a valid word in the hand. Does not consume Plays or Redraws, but is limited to 3 uses per combat.

## Damage Pipeline

Old scoring math is adapted into the damage pipeline.

1. **Base Letter Sum:** Sum of the individual tile values (e.g., A=1, Z=10).
2. **Length Multiplier:** Longer words provide exponential returns (e.g., 3 letters = x1.0, 5 letters = x1.5, 7 letters = x2.5).
3. **Flat Modifiers (Relics/Tile States):** Added *after* length multiplier but *before* final global multiplier.
4. **Global Multiplier (Relics/Combos):** Final percentage buffs.
5. **Rounding:** Final damage is always `Math.floor()` to prevent floating-point HP weirdness.

`Final Damage = Math.floor( ( (Base Sum * Length Mult) + Flat Modifiers ) * Global Multiplier )`

## Enemy Mechanics

Enemies apply pressure without invalidating builds.
- **HP:** Standard health.
- **Ward/Shield:** Absorbs damage first. Decays completely at the start of the enemy's next turn unless specified.
- **Intents:** 
  - *Attack:* Deals flat damage.
  - *Curse:* Shuffles Cursed tiles into the player's deck or alters tiles in hand.
  - *Defend:* Gains Ward.
  - *Restrict:* Imposes a one-turn rule (e.g., "Next word cannot use E").

## Save and Resume

The state machine must be perfectly serializable at the start of every `PLAYER_ACTION` and `ENEMY_ACTION`.

### Required Save Schema

The following must be serialized (all owned by the Combat State persistence node):
- `combat_seed`: The RNG seed state for deck shuffling and enemy intents.
- `player_hp`, `player_max_hp`, `player_ward`, `enemy_hp`, `enemy_max_hp`, `enemy_ward`.
- `plays_left`, `redraws_left`, `hints_remaining` (Temporary hint system uses).
- `deck_state`: Array of remaining tile IDs in order.
- `hand_state`: Array of current tile IDs in hand, including any active Tile States (Frozen, Cursed).
- `slot_state`: Array of currently selected tile IDs in the spell slot (for interrupt during PLAYER_ACTION).
- `discard_state`: Array of discarded tile IDs.
- `enemy_intent`: The locked-in action for the current turn.
- `turn_number`: Current turn index.
- `combat_phase`: The current state machine node (e.g. `PLAYER_ACTION`).
- `status_counters`: Dictionary of active status effects and remaining durations (e.g. `{"weak": 2}`).
- `boss_restrictions`: Active constraints for the encounter (e.g. `{"no_s": true}`).

If the app is killed during `SPELL_CAST` or `DAMAGE_APPLY`, upon resume, it reverts to the state at the start of `PLAYER_ACTION` prior to the cast.

## Edge Cases

1. **Empty Deck:** Shuffle the discard pile to form a new deck. If discard is also empty, the player takes 1 damage per missing draw.
2. **Duplicate Tile IDs:** Every physical tile must have a unique UUID in the data model to prevent reference bugs during Exhaust/Transform.
3. **No Legal Word:** If no legal word exists and Redraws are 0, player can End Turn.
4. **Lethal Simultaneous Effects:** If a Cursed tile kills the player at the exact moment a spell kills the enemy, Player Loss takes precedence (the enemy survived long enough to watch the player die).
5. **Background/Resume during Animation:** Visuals snap to completion or reset to the pre-animation state; logic must not advance twice.
6. **Save Migration:** Older combat saves are abandoned. If version mismatch occurs, the player is safely returned to the Map Node prior to the encounter.
7. **Wildcard Resolution:** If a Wildcard can form multiple valid words, the highest scoring word is automatically chosen.
8. **Boss Rule Contradictions:** A Boss rule ("No S") overrides a Relic rule ("Always draw an S").
9. **Zero Damage Spells:** If modifiers reduce damage to 0, the spell is still "Cast" for the sake of relic triggers, but HP/Ward is untouched.
10. **Over-healing:** Healing past Max HP is ignored unless a specific relic converts it to temporary Ward.
11. **Consumable Exhaustion:** Using the last charge of a consumable removes it from the inventory immediately, before its effect fully resolves.
12. **Status Effect Immunity:** If an enemy is immune to a status (e.g., Freeze), the UI must show a clear "Immune" pop-up rather than silently doing nothing.

## End-to-End Example

**Turn 1 - Start:**
- `COMBAT_INIT`: Player engages "Ink Golem" (HP: 40). Player has 3 Plays, 2 Redraws, 10 Hand Size.
- `TURN_START`: Ink Golem telegraphs "Attack 5".
- `PLAYER_ACTION`: Player draws `[T, H, E, A, R, Q, Z, E, N, S]`.

**Turn 1 - Player Turn:**
- Player selects `[H, E, A, R, T]` and submits.
- `SPELL_CAST`: Word is legal. Base score calculated: (4+1+1+1+1) = 8. Length 5 mult = x1.5. Total = 12. Plays drop to 2.
- `HOOK_RESOLUTION`: Player has Relic "Burning Heart" (+2 damage to words with 'H'). Final Damage = 14.
- `DAMAGE_APPLY`: Ink Golem takes 14 damage (HP: 26).
- `PLAYER_ACTION`: Player draws 5 new tiles to replenish hand.
- Player selects `[Z, E, N]` and submits. Damage = 14. Plays drop to 1. (Golem HP: 12).
- Player decides to End Turn.

**Turn 1 - Enemy Turn:**
- `ENEMY_ACTION`: Ink Golem executes "Attack 5". Player takes 5 damage.
- `TURN_START`: Ink Golem telegraphs "Defend (Gain 10 Ward)". Turn 2 begins.
