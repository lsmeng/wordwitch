# Wordwitch 2 - Godot Migration Handoff

Hello ChatGPT! You are taking over the development of **Wordwitch 2**, a portrait-mode mobile word-building roguelike (similar to Slay the Spire meets Scrabble/SpellTower). 

## 1. Project State & Context
The project recently underwent a major migration from a TypeScript web-prototype to **Godot 4.7**. 
An automated Antigravity AI agent (Gemini 3.1 Pro) has just completed all foundational architecture milestones (M0 through M5).

**Current Status:** All core engine math, dictionaries, RNG, and state machines have been perfectly ported to GDScript and validated against TypeScript "Golden Fixtures" using headless automation. The game logic is completely stable.

## 2. Tech Stack & Directory Structure
* **Engine:** Godot 4.7 (GDScript)
* **Root Dir:** `wordwitch-godot/`
* **Important Paths:**
  * `wordwitch-godot/scripts/`: Contains the pure logical core.
    * `dictionary_core.gd`, `scoring_core.gd`, `rng_core.gd`: The core math/word validation.
    * `combat_state_machine.gd`: The 11-state FSM governing combat.
    * `combat_data.gd`, `combat_save.gd`: Decoupled data layer and JSON serializer for combat.
    * `run_manager.gd`, `run_data.gd`: Meta-progression layer (Map, Events, Shops).
  * `wordwitch-godot/scenes/combat/`: Contains `combat_scene.tscn` (the current raw UI wireframe) and `combat_scene.gd` (the View layer listening to the FSM).
  * `wordwitch-godot/tests/`: Contains `test_golden_oracle.gd` which proves GDScript logic precisely matches the original TypeScript prototype.
  * `docs/wordwitch2/`: Contains all original specification documents (`COMBAT_2_SPEC.md`, `ART_BIBLE.md`, etc.).

## 3. Architecture Rules to Maintain
1. **Strict Model-View Separation:** The UI (`combat_scene.gd`) must NEVER manipulate game state directly. It only sends intents (e.g., `cast_spell`, `redraw_tiles`) to the `CombatStateMachine` and updates visuals based on the state returned from `CombatData`.
2. **Deterministic RNG:** The game uses a custom `mulberry32` PRNG implementation (`rng_core.gd`) so that daily challenges and enemy intents are perfectly reproducible. Never use Godot's built-in `randi()` for gameplay-affecting logic.
3. **Serialization:** Any new combat variables must be added to `CombatData` and the serialization dictionaries in `combat_save.gd`. 

## 4. Immediate Next Steps for You (ChatGPT)
The engineering foundation is rock solid, but the game currently looks like a wireframe. Your immediate focus should be:
1. **Visual Polish & VFX:** Upgrade `combat_scene.tscn`. Implement animations for drawing tiles, playing words, taking damage, and screen shakes. Read `docs/wordwitch2/ART_BIBLE.md` for visual targets.
2. **Tile Interaction UX:** The current `combat_scene.tscn` uses standard Godot `Button` nodes for tiles. These need to be upgraded to proper drag-and-drop or satisfying tap-to-select `Control`/`Area2D` nodes.
3. **Map Scene Implementation:** Create the visual node map (`map_scene.tscn`) that hooks into `run_manager.gd` to let the player choose paths between Combat, Shops, and Events.
4. **Relics & Progression:** Implement the visual hooks and UI for the `active_relics` pipeline that is already supported in the math core.

Good luck! Read the `.gd` scripts in `wordwitch-godot/scripts/` to orient yourself before writing new code.
