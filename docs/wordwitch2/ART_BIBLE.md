# Art Bible

This document defines the visual and auditory identity of Wordwitch 2. The aesthetic must reinforce the player fantasy of being a witch manipulating physical letterpress blocks to cast spells.

## Visual Thesis

**"Witchcraft through Letterpress"**
The aesthetic marries the tactile, mechanical precision of a 19th-century printing press with the esoteric, glowing energy of dark academia witchcraft. Letters are not abstract digital icons; they are heavy, wooden or leaden type blocks. Magic is not generic particle effects; it is glowing ink (magenta, cyan, gold) bleeding into parchment.

### Forbidden Failure Modes
To maintain this specific identity, the following generic AI-art tropes are strictly forbidden:
1. **Generic Fantasy Glow:** No standard RPG fireball/ice bolt particle explosions. Magic must look like ink, stamping, or paper burning.
2. **Hyper-Real 3D UI:** UI must feel like pressed paper, wood, or brass. No glossy web2 buttons or glassmorphism.
3. **Anime/Gacha Character Tropes:** Enemies and characters should lean toward woodcut illustrations, tarot symbolism, or shadowy silhouettes rather than clean-shaded anime proportions.

### Palette Roles
Contrast targets must pass WCAG AA standards for accessibility.
- **Backgrounds:** Deep parchment (`#2a2431`) and dark oak (`#1c1821`) to allow bright elements to pop.
- **Tile Base (Normal):** Bone white (`#e8d5a3`) with dark charcoal text (`#1a1a1a`).
- **Interactive Highlights:** Witchcraft magenta (`#9b7fb0`) for selections, Gold (`#d4af37`) for enhanced states.
- **Danger/Warnings:** Alizarin crimson (`#e05a5a`) for enemy intents, cursed tiles, and low HP.

### Material Language
- **Letters:** Lead blocks (common), polished wood (uncommon), engraved brass (rare/enhanced).
- **Enemies:** Paper constructs, ink elementals, bound books, clockwork librarians.
- **Consumables:** Wax-sealed scrolls, ink vials.
- **UI Panels:** Textured parchment with letterpress indented borders.

## Mobile Layout Rules

The UI must remain strictly one-handed portrait across all devices.

### Four-Viewport Constraints
Godot UI anchors must be tested against these exact safe areas:
1. **iPhone 8 (375x667):** The minimum height. The "Hand" (bottom 250px) and "Enemy/Action" (top 400px) must not overlap.
2. **Android Small (360x740):** Slightly narrower, taller.
3. **iPhone 12/13/14 (390x844):** The baseline standard. Notch/Dynamic Island safe area top padding must be respected (approx. 47px).
4. **Android Large (412x915):** The maximum height. UI should pin to top/bottom with flexible space in the center combat zone rather than stretching elements.

### Minimum Physical Sizes
- **Letter Tiles:** Minimum 62x82 pixels. Tap targets must be at least 48x48 physical dp.
- **Action Buttons ("Play", "Redraw"):** Minimum 44dp height for thumb accessibility. Placed exactly where the thumb rests naturally.

### Typography Roles
- **Title Font (`FONT_TITLE`):** A serif or blackletter font for titles, scores, and letter faces. Must remain highly legible at 16px.
- **Body Font (`FONT_BODY`):** A clean sans-serif for descriptions, tooltips, and rules text.
- **Sizing:** Base body text no smaller than 12px; warning text 11px but high contrast.

## Animation Grammar

Animation is strictly communicative, prioritizing speed and clarity over cinematic fluff.
The game must support a `reducedMotion` toggle that converts all easing/bouncing into instant snaps or simple fades.

### State Transitions
- **Draw:** Tiles slide up from the bottom edge, fanning slightly. (Audio: Wooden clatter).
- **Select:** Tile raises 10px vertically and receives a magenta border. (Audio: Light paper click).
- **Cast:** Selected tiles merge into a single stamp, fly toward the enemy, and explode into colored ink. (Audio: Heavy thud/stamp, liquid splash).
- **Enemy Intent:** Icon pulses slightly above the enemy's head at the start of the turn.
- **Ward Break:** A distinct glass-shatter or paper-tearing visual across the enemy's HP bar.
- **Reward:** A wax seal breaking animation when opening a relic or scroll chest.

### Icon Silhouette Grammar
State communication must not rely solely on color (colorblind accessibility).
- **Enhanced:** Gold color + physical star engraving in the corner of the tile.
- **Cursed:** Red color + thorny border wrapping the tile.
- **Frozen:** Cyan color + ice crystal overlay obscuring the tile border.

## Audio and Haptic Feedback Strategy

The game heavily leverages haptics and audio to reinforce the "physical printing" fantasy.

### Haptic Design (Vibration)
- **Settings:** Must be tied to the global `vibrationOn` settings toggle. Must degrade gracefully on devices that lack motor support.
- **Tile Select:** A very light 10ms tap (`VIBRATE_LIGHT`) mimicking the feel of picking up a small wooden block.
- **Cast Command:** A distinct double-tap `[15ms, 30ms, 15ms]` indicating the word has locked in and is being verified.
- **Damage Dealt:** A heavy 50ms vibration (`VIBRATE_HEAVY`) when the spell impacts the enemy's HP.
- **Ward Break:** A sharp, erratic buzz `[10ms, 10ms, 20ms]` to signify the defense shattering.
- **Enemy Attack:** A long, low-frequency rumble `100ms` when the player takes damage.

### Audio Layering
- **Type Blocks:** The primary sound profile for hand interactions. Clatters, wood-on-wood clicks, and metal scraping.
- **Ink and Paper:** The primary sound profile for UI and magic. Liquid splashes, tearing parchment, heavy book slams.
- **Whispers:** Used for Cursed tiles and Boss introductions. A subtle vocalization layer that reinforces the esoteric witch theme without distracting from the gameplay.

## M1 Asset Budget

The M1 Godot proof-of-concept will be strictly budgeted. We prioritize high-frequency interaction assets (tiles, basic UI) over full-screen backgrounds.

**Required Assets for M1 (Total: 25 items)**
1. `bg_parchment.png` (Tileable background)
2. `tile_base.png` (Blank wooden block)
3. `tile_enhanced.png` (Brass block)
4. `tile_cursed.png` (Thorny block)
5. `ui_button_primary.png` (9-slice)
6. `ui_button_secondary.png` (9-slice)
7. `ui_panel.png` (9-slice parchment)
8. `icon_hp.png` (Heart/Drop)
9. `icon_ward.png` (Shield/Book cover)
10. `icon_intent_attack.png` (Sword/Claw)
11. `icon_intent_curse.png` (Skull/Poison)
12. `icon_intent_defend.png` (Shield)
13. `spr_enemy_inkgolem.png` (Placeholder combat dummy)
14. `vfx_ink_splash.png` (Sprite sheet for impact)
15. `vfx_heal.png` (Sprite sheet for recovery)
16. `sfx_tile_draw.wav`
17. `sfx_tile_select.wav`
18. `sfx_cast_stamp.wav`
19. `sfx_damage_hit.wav`
20. `sfx_ward_break.wav`
21. `sfx_error_buzz.wav`
22. `sfx_enemy_attack.wav`
23. `font_serif.ttf`
24. `font_sans.ttf`
25. `icon_relic_placeholder.png`

Any asset outside this list must be generated procedurally (e.g., Godot ColorRects, Label text for letters) during the M1 slice. No custom animations for the enemy are required in M1; tinting and shaking the sprite is sufficient.
