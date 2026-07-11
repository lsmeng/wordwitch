# Combat 2.0 Implementation Details

## State Machine
The core FSM is implemented in `wordwitch-godot/scripts/combat_state_machine.gd` as an enum-driven logic core. It strictly transitions between `COMBAT_INIT`, `TURN_START`, `PLAYER_ACTION`, `SPELL_CAST`, `REDRAW_ACTION`, `HOOK_RESOLUTION`, `DAMAGE_APPLY`, `ENEMY_ACTION`, `COMBAT_END`, `PAUSE_MENU`, and `SAVE_YIELD`.

## Resource Management
`combat_data.gd` contains all serializable game states, decoupled from the FSM and UI. Player resources (Plays, Redraws) strictly decrement and prevent logic execution via `cast_spell()` and `redraw_tiles()` if depleted. 

## Integration with Scoring
Damage calculations successfully reuse `ScoringCore.score_word_breakdown`. Hand state tiles are passed into it with their active relic multipliers to generate deterministic damage.

## UI Integration
`combat_scene.tscn` connects `cast`, `end turn`, and `redraw` buttons to the FSM methods. The UI reads back entirely from `CombatData` on every state change to keep visual HP/Ward and resources in sync, preserving the Model-View separation.

## Save / Resume
`combat_save.gd` fully serializes the `CombatData` block to JSON, satisfying the requirement to persist run state across sessions. All arrays (deck, hand, discard) are strictly duplicated on save and parsed on load.
