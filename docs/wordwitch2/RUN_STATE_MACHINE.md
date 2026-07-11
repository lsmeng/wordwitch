# Run State Machine (Map-Driven)

This document defines the high-level map-driven progression state machine in Wordwitch 2.

## Overview
The Run state handles transitions between the map, combat nodes, and non-combat nodes (shops, events). It sits strictly above the `CombatStateMachine`.

## Core States

### 1. `RUN_INIT`
- **Producer:** Starting a new game or daily challenge.
- **Actions:** Initializes the base deck (typically basic letters), starting money, and generates the map topology (branches and nodes).
- **Transitions to:** `MAP_IDLE`

### 2. `MAP_IDLE`
- **Producer:** Returning from any node, or starting/resuming a run.
- **Actions:** Waits for the player to select the next valid node on the map.
- **Transitions to:** `NODE_TRANSITION`

### 3. `NODE_TRANSITION`
- **Producer:** Map node selection.
- **Actions:** Validates the selection (must be connected to current position). Advances the player's map cursor.
- **Transitions to:** `COMBAT_ENCOUNTER`, `SHOP_ENCOUNTER`, or `EVENT_ENCOUNTER` depending on node type.

### 4. `COMBAT_ENCOUNTER`
- **Producer:** `NODE_TRANSITION` to a combat node.
- **Actions:** Hands control entirely to `CombatStateMachine`.
- **Transitions to:** `MAP_IDLE` (if combat is won), or `RUN_OVER` (if player dies).

### 5. `SHOP_ENCOUNTER`
- **Producer:** `NODE_TRANSITION` to a shop node.
- **Actions:** Opens the shop UI. Player can spend gold to buy relics, consumables, or permanently remove tiles.
- **Transitions to:** `MAP_IDLE` when the player selects "Leave".

### 6. `EVENT_ENCOUNTER`
- **Producer:** `NODE_TRANSITION` to an event node.
- **Actions:** Text-based choices that may grant tiles, remove HP, alter gold, or provide unique relics.
- **Transitions to:** `MAP_IDLE` when the event sequence concludes.

### 7. `BOSS_ENCOUNTER`
- **Producer:** `NODE_TRANSITION` to the final act node.
- **Actions:** Identical to `COMBAT_ENCOUNTER` but with unique Boss constraints fed into the combat data.
- **Transitions to:** `ACT_VICTORY` (win) or `RUN_OVER` (loss).

### 8. `RUN_OVER`
- **Producer:** Any lethal action (usually in combat or rarely an event).
- **Actions:** Tallies meta-progression XP. Wipes the current save slot.
- **Transitions to:** Main Menu.

## Save and Restore Hierarchy
The game must be able to resume a run exactly where it was left.

```json
{
  "run_seed": 123456,
  "current_node_id": 5,
  "map_topology": { ... },
  "global_deck": ["id1", "id2"],
  "global_relics": ["relicA"],
  "gold": 150,
  "max_hp": 30,
  "current_hp": 25,
  "run_state": "MAP_IDLE",
  "active_combat_save": { ... } // (Only populated if suspended mid-combat)
}
```

If the game boots and finds `active_combat_save`, it instantly bootstraps the `CombatStateMachine` using that payload instead of returning to the map.
