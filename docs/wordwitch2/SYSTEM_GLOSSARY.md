# System Glossary

This document serves as the single vocabulary source for all other M0 documents. Before writing or referencing systems in other M0 specs, this glossary must be consulted to ensure consistency.

## Canonical Terms

| English Term | Chinese Gloss | Internal ID | Definition |
| :--- | :--- | :--- | :--- |
| **Player** | 玩家 | `player` | The user interacting with the game. In-game, referred to as the Wordwitch (字灵). |
| **Enemy** | 敌人 | `enemy` | The entity the player fights in combat nodes. May have intent, HP, ward/shield. |
| **HP (Health Points)** | 生命值 | `hp` | The primary life resource of enemies or the player. Reaching 0 means death/loss. |
| **Ward** / **Shield** | 护盾 | `ward` | A temporary health pool that absorbs damage before HP. Wards may regenerate or persist depending on combat rules. |
| **Intent** | 意图 | `intent` | The telegraphed action an enemy will take at the end of the turn (e.g., Attack, Curse, Defend). |
| **Hand** | 手牌 | `hand` | The current set of letter tiles available to the player to form words. |
| **Deck** / **Bag** | 牌堆/字袋 | `deck` | The complete collection of letter tiles the player owns in the current run. |
| **Tile** | 字母牌 | `tile` | A single physical representation of a letter. Can have states (Normal, Enhanced, Frozen, Cursed, Wild). |
| **Relic** | 遗物 | `relic` | A passive item that alters game mechanics or provides bonuses. |
| **Consumable** / **Scroll** | 消耗品/卷轴 | `consumable` | A single-use item that provides an immediate effect when used. |
| **Map Node** | 地图节点 | `node` | A location on the run map (Battle, Elite, Boss, Shop, Event, Rest). |
| **Run** | 单局游戏 | `run` | A single complete attempt from start to win/loss. |
| **Spell** / **Word** | 法术/拼词 | `word` | The string of tiles submitted by the player to deal damage or trigger effects. |

## State Names

These are the exact combat state names. The Combat 2.0 State Machine (`COMBAT_2_SPEC.md`) owns these definitions.

- `COMBAT_INIT`: Encounter setup, fetching enemy data and initializing player hand.
- `TURN_START`: Turn begins. Enemy intents are rolled and telegraphed.
- `PLAYER_ACTION`: Player can play words, use consumables, or initiate a redraw.
- `SPELL_CAST`: Player submits a word. Resolves legality and calculates base damage.
- `REDRAW_ACTION`: Player discards selected tiles to draw new ones.
- `HOOK_RESOLUTION`: Triggers relics and tile state effects (`onScore`, `onCast`).
- `DAMAGE_APPLY`: Damage is applied to enemy Ward, then HP.
- `ENEMY_ACTION`: Enemy executes its telegraphed intent.
- `COMBAT_END`: Win or loss condition evaluated. Rewards granted on win.
- `PAUSE_MENU`: Combat logic paused for user settings or interruption.
- `SAVE_YIELD`: State serialized to disk during a background or exit event.

## Event Names

Exact event names used across the system, their producers, consumers, and persistence owners.

| Event Name | Producer | Consumer | Persistence Owner | Description |
| :--- | :--- | :--- | :--- | :--- |
| `onCombatStart` | Combat State | Relics, UI | Combat State | Fired exactly once when an encounter begins. |
| `onTurnStart` | Combat State | Relics, UI | Combat State | Fired at the beginning of the player's action phase. |
| `onDraw` | Player Action (Draw) | UI, Relics | Combat State | Fired when tiles are drawn from the deck into the hand. |
| `onCast` / `onScore` | Player Action (Play) | Combat Math, Relics | Combat State | Fired when a legal word is played and scored. |
| `onDiscard` | Player Action (Redraw)| Relics, Deck | Combat State | Fired when tiles are manually discarded/redrawn. |
| `onEnemyDamage` | Combat State | Relics, UI | Combat State | Fired when the player takes unblocked damage. |
| `onEnemyTurn` | Combat State | Enemy Logic, UI | Combat State | Fired when enemy turn begins to evaluate intents. |
| `onCombatWin` | Combat State | Run Manager, UI | Run State | Fired when enemy HP hits 0. |
| `onCombatLoss` | Combat State | Run Manager, UI | Run State | Fired when player HP hits 0. |

## Forbidden Synonyms

Do not use these words in any specification to avoid ambiguity.

- **DO NOT USE "Card"**. USE "Tile" or "Letter". (We are a letterpress game, not a standard CCG).
- **DO NOT USE "Mana" or "Energy"** (unless specifically defined as a new distinct resource). USE "Plays" or "Redraws" if referring to action limits.
- **DO NOT USE "Level" or "Stage"**. USE "Node" for map locations, and "Act" or "Chapter" for larger map sections.
- **DO NOT USE "Score"** to mean enemy health reduction. USE "Damage". Score is only used if referring to the base mathematical value of a word before modifiers.
- **DO NOT USE "Buff/Debuff"** for tiles. USE "Enhanced", "Frozen", "Cursed", or "Wild".

## Adding New Terms

To introduce a new term during later milestones: 
1. The proposing document must define it clearly.
2. The term must be added to this `SYSTEM_GLOSSARY.md` file before the milestone is considered complete.
3. No term may override an existing Canonical Term without a formal refactoring proposal.
