# Product Brief

## Product Pillars

Wordwitch 2 is a premium, portrait, one-handed mobile word roguelike. Its core player promise is: "Every word is a spell, and every letter can become the center of a build."

1. **Linguistic Agency (Words as Spells):**
   The player's primary input is their vocabulary. Words are not just abstract points; they deal damage, trigger effects, and break enemy defenses. A robust, forgiving dictionary ensures that players feel rewarded for their knowledge rather than punished by obscure rules.
   
2. **Tactical Letterpress (Letter-Centric Builds):**
   The physical letter tile is the core unit of play. Builds revolve around manipulating tiles—enhancing them, hoarding rare letters (Q, Z, X, J), or chaining short vowels. Synergies are born from the intersection of dictionary constraints and mechanical augmentations (relics/consumables).
   
3. **Paced Roguelike Tension (Map and Combat Dynamics):**
   Runs are structured through a map-driven act system, offering meaningful choices between encounters, shops, and events. Combat introduces enemy intents, HP, and wards, transforming the game from a solitaire score-attack into a reactive tactical duel.

## Anti-Pillars

These are concepts Wordwitch 2 will *never* pursue.

1. **No Real-Time Twitch Mechanics:** The game is turn-based and asynchronous. The player can put the phone down at any time.
2. **No Predatory Monetization:** The product is a premium experience. There are no ads, energy timers, or microtransactions in the vertical slice.
3. **No Unwinnable RNG Walls:** Seeded randomness must be manipulatable. A skilled player should be able to pivot their build when the shop or tile draws are unfavorable.
4. **No Obscure Vocabulary Checks as Difficulty:** The game tests tactical positioning and resource management, not rote memorization of Scrabble dictionaries. Hints and common-word biases are integral features.
5. **No "Card" Metaphors:** We are not a CCG. We use "tiles," "letters," and "spells" to maintain our physical letterpress identity.
6. **No "Score" as the Only Opponent:** We are moving away from the abstract score walls of the prototype. Enemies have distinct identities, intents, and defensive mechanics.

## Experience Breakdown

- **Thirty-second experience:** A player opens the app, resumes their saved combat, plays a 4-letter word, watches the letters strike the enemy, and defeats them.
- **Three-minute experience:** A player finishes an encounter, navigates the map to a shop, buys a relic that synergizes with "E", and enters an Elite combat node.
- **First-act experience:** A player completes 5-7 nodes, facing a Boss that restricts word length, forcing them to adapt their newly formed build to survive.
- **Full-run experience (25-40 minutes):** A player completes 3 acts, defeating the final boss, unlocking a new meta-progression option (e.g., a new starting character or challenge), and reviewing their run statistics.

## Greenlight Metrics

To pass the closed playtest (M5), the vertical slice must achieve:
- **Session Duration:** Average continuous play session between 10-15 minutes (suited for mobile).
- **Core Loop Comprehension:** 85% of playtesters can articulate how to deal damage and how their starting relic alters their strategy.
- **Combat Agency:** 75% of playtesters report feeling that their deaths were due to tactical errors rather than bad tile draws.
- **Save/Resume Integrity:** 100% flawless resume state when the app is backgrounded and killed mid-combat.
- **Performance:** 60fps on minimum spec iOS/Android devices with no dictionary lookup stutter.

## M1 Proof Slice Scope

To validate the Godot migration, an M1 "Godot Proof Slice" is enforced to ensure cross-document alignment and mitigate technical risk.
- **Timeline Constraint:** The Godot M1 Proof Slice must be completed within a strict 10-day sprint. Failure to meet the 10-day gate or performance requirements triggers an immediate rollback to the TypeScript/Phaser stack.
- **Asset Budget:** The M1 build is strictly limited to the 25-item asset budget defined in `ART_BIBLE.md`. No additional visual or mechanical scope is permitted until M1 is approved.
- **Project Scope Alignment:** This M1 slice anchors the first phase of the overall 12-week vertical slice, proving out dictionary performance, save state integrity, and core combat mechanics.

## Decisions Needed

> [!IMPORTANT]
> The following product decisions require resolution before Godot implementation (M1) begins.

1. **Enemy Action Economy:** Should enemies act after *every* word played, or only when the player ends their turn / exhausts their "Plays"? (Default assumption: Enemies act after the player completes their turn/exhausts plays, similar to Slay the Spire).
2. **Meta-Progression Scope:** Will meta-progression unlock new base tile enhancements, or strictly horizontal content like new relics, characters, and challenge modifiers? (Default assumption: Strictly horizontal content to preserve core balance).
3. **Hint System Cost:** Should requesting a word hint consume a resource (e.g., a "Redraw" token), or remain a free accessibility feature with a cooldown/limit per combat? (Default assumption: Free accessibility feature limited per combat).
4. **Damage Formula Readability:** How do we clearly display the conversion of raw word score into damage, especially when multipliers (relics) and enemy wards are involved? (Default assumption: A visual breakdown UI element during the `SPELL_CAST` state).
5. **Godot Dictionary Performance:** Can Godot's GDScript handle 100k+ word lookups and prefix checks on mobile without frame drops, or must we implement a native C++ module via GDExtension? (Default assumption: Test GDScript performance in M1; fallback to GDExtension if it fails).
