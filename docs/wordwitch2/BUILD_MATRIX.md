# Build Matrix

This document outlines the three core vertical-slice archetypes for Wordwitch 2. Content volume must serve distinct tactical decisions; 12 relics and 4 consumables are sufficient to demonstrate these archetypes.

## Short-Word Chain

**Fantasy:** A rapid-fire barrage. The player feels like a machine gunner, quickly identifying and executing 3-4 letter words to trigger escalating combo effects.

**Lifecycle:**
- *Early Entry:* Easy to lean into early as short words are naturally plentiful.
- *Mid-Run Commitment:* Requires relics that reward quantity over quality. Player must manage their "Plays" resource carefully, finding ways to gain more Plays.
- *Late Payoff:* Capable of dealing massive cumulative damage if a 4- or 5-chain combo is achieved.

**Mechanics:**
- *Deck Operations:* Thinning the deck to ensure a dense concentration of highly compatible vowels (A, E) and common consonants (R, S, T, L, N).
- *Combat Operations:* Playing 3-4 words per turn. Relies on chaining.
- *Economy:* Favors shops to aggressively remove rare, clunky letters (Q, Z, J, X).

**Relics (Short-Word):**
1. *Tiny Titan (Concept):* +3 flat damage to all words under 5 letters.
2. *Echo Chamber (Concept):* If you play two words of the exact same length consecutively, the second word deals x1.5 damage.
3. *Adrenaline Vial (Concept):* Playing 4 words in a single turn grants +1 Play next turn.
4. *Stutter Step (Numeric Support):* Start every combat with +1 Play.

**Consumables:**
1. *Vowel Scroll:* Transform 2 target letters into 'E'.

**Pressures & Counterplay:**
- *Enemy Pressure:* Enemies with "Spiked Armor" (take 1 damage every time you cast a spell).
- *Counterplay:* The player must pivot to slightly longer words or use healing consumables to survive the recoil.
- *Failure Mode:* Running out of Plays before dealing lethal damage, leaving the player exposed.

**Telemetry/Playtest Questions:**
- Are players successfully recognizing 4-letter words without external tools?
- Do players intuitively understand the compounding effect of flat damage applied to multiple short casts versus one long cast?
- Does the "Tiny Titan" relic feel mandatory for this build to function?

## Long-Word Letterpress

**Fantasy:** The calculated strike. The player hoards letters, setting up a massive 7+ letter word for a devastating one-shot kill.

**Lifecycle:**
- *Early Entry:* Harder to execute early without board manipulation.
- *Mid-Run Commitment:* Relies heavily on survival mechanics (healing/ward) to endure enemy attacks while building the perfect hand.
- *Late Payoff:* Overwhelming single-target damage that bypasses enemy scaling.

**Mechanics:**
- *Deck Operations:* Keeping a balanced mix of vowels and consonants. Upgrading key letters to "Enhanced" status.
- *Combat Operations:* Utilizing "Redraws" heavily. Often playing only 1 or 0 words on early turns to curate the hand.
- *Economy:* Spends money on targeted letter acquisitions or hand-size expansions.

**Relics (Long-Word):**
1. *Long Tail (Concept):* Words of 6 or more letters gain a x2.0 damage multiplier.
2. *Patience (Concept):* For every turn you play 0 words, gain +10 Ward.
3. *Typecase (Concept):* Increase Hand Size by +2.
4. *Heavy Ink (Numeric Support):* Enhanced tiles grant +5 instead of double value.

**Consumables:**
1. *Wildcard Scroll:* Transforms a selected tile into a Wildcard for this turn only.

**Pressures & Counterplay:**
- *Enemy Pressure:* Enemies that apply "Cursed" status to random tiles in hand, punishing hoarding.
- *Counterplay:* The player must selectively cast suboptimal words just to clear Cursed tiles out of their hand.
- *Failure Mode:* Drawing a clunky hand of all consonants and taking massive damage while waiting for vowels.

**Telemetry/Playtest Questions:**
- What is the average number of turns players spend hoarding before striking?
- Does the dictionary support enough 7+ letter common words, or do players feel cheated by valid-seeming words being rejected?
- Are players overusing the Wildcard scroll to mask weak deck-building?

## Rare-Letter Manipulation

**Fantasy:** The chaotic alchemist. The player seeks out the hardest letters to play (Q, Z, X, J) and turns them into apocalyptic damage sources.

**Lifecycle:**
- *Early Entry:* Finding a rare letter early dictates this path.
- *Mid-Run Commitment:* High risk. The player must actively draft Q/Z/X/J and the specific vowels (U, I) needed to enable them.
- *Late Payoff:* The highest possible single-word spikes in the game, assuming the combo lands.

**Mechanics:**
- *Deck Operations:* Drafting Rare letters. Removing standard letters to increase draw density of the rares.
- *Combat Operations:* Requires careful timing. If a Q is drawn without a U, the player must hold it or use a redraw.
- *Economy:* Highly dependent on Event nodes that grant rare tiles or unique transformations.

**Relics (Rare-Letter):**
1. *Crown of Z (Concept):* Words containing 'Z' heal the player for 5 HP.
2. *Quill of Q (Concept):* 'Q' tiles do not require 'U' to form legal words (if dictionary permits, or acts as a wild for U implicitly).
3. *Jester's Cap (Concept):* Discarding a J, X, Q, or Z refunds the Redraw token.
4. *Scrabbler's Eye (Numeric Support):* Base value of all tiles worth 8 or more is doubled.

**Consumables:**
1. *Extraction Scroll:* Search your deck for a specific letter and put it into your hand.

**Pressures & Counterplay:**
- *Boss Pressure:* A Boss that enforces a "Maximum Word Value" (e.g., words with a base score over 15 are countered/illegal).
- *Counterplay:* The player must intentionally split their rare letters across multiple turns, avoiding the massive spike.
- *Failure Mode:* Drawing a hand entirely consisting of Q, Z, X, and consonants with no vowels. Dead hand.

**Telemetry/Playtest Questions:**
- Are players skipping Q and Z because they feel they are too risky, even with relics?
- Is Jester's Cap providing too much safety, allowing players to draft rare letters with no consequences?
- Do players successfully understand the synergy between Crown of Z and the combat survival loops?

## Cross-Archetype Matrix

Synergies and exclusions between the three archetypes.

### Synergies
- **Short-Word + Rare-Letter:** Playing 3-letter words that end in 'X' (e.g., TAX, FIX, HEX). Fast cycling helps find the rare letters safely.
- **Long-Word + Rare-Letter:** Extremely difficult to assemble (e.g., QUIXOTIC), but instantly wins any encounter.

### Exclusions & Dangers
- **Short-Word vs. Long-Word:** These paths are mutually exclusive by the mid-game. A deck thinned of consonants cannot build long words; a thick, balanced deck cannot reliably chain short words.
- **Runaway Multipliers:** The hook taxonomy must enforce an additive rule for Flat modifiers (Relic A + Relic B) and a single cap on Global multipliers to prevent integers from overflowing or rendering bosses trivial on Turn 1.

### Hook Taxonomy

To move away from the prototype's all-`onScore` design, relics hook into specific phases:
- `onCombatStart`: (e.g., Gain Ward, Draw tiles). Triggered once at the beginning of the battle.
- `onTurnStart`: (e.g., Cleanse Curses). Triggered at the beginning of the player's action phase.
- `onDraw`: (e.g., If you draw a Z, gain 1 Play). Evaluated every time tiles are added from deck to hand.
- `onCast`: (e.g., The standard damage modification step). Evaluated when a spell is verified as legal.
- `onDiscard`: (e.g., Jester's Cap). Triggered during manual redraws.
- `onEnemyDamage`: (e.g., Thorns/Spiked armor reflection). Triggered when the player takes unblocked damage.

### Vertical-Slice Inventory
**Relics (Max 12):**
1. Tiny Titan
2. Echo Chamber
3. Adrenaline Vial
4. Stutter Step
5. Long Tail
6. Patience
7. Typecase
8. Heavy Ink
9. Crown of Z
10. Quill of Q
11. Jester's Cap
12. Scrabbler's Eye

**Consumables (Max 4):**
1. Vowel Scroll
2. Wildcard Scroll
3. Extraction Scroll
4. Healing Potion (Restore 10 HP)

### Economy Considerations
- The balance of shop prices must support these builds. Removing a tile should have an escalating cost (e.g., $50, $75, $100) to penalize infinite Short-Word scaling.
- Consumables should be priced lower than Relics to encourage active use rather than hoarding for boss fights.
- Rare letter transformations must cost a premium, ensuring the Rare-Letter build is a conscious economic commitment early on.
