import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Run `npm run build-dict` first if dict.bin doesn't exist, but we assume it does.
import { loadDict } from '../src/engine/dict.js';
import { makeRng } from '../src/engine/rng.js';
import { scoreWordBreakdown } from '../src/engine/scoring.js';
import tinyTitan from '../src/engine/relics/R21_tinyTitan.js';
import longTail from '../src/engine/relics/R12_longTail.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 1. Load dictionary
const dictBuf = fs.readFileSync(path.join(__dirname, '../public/assets/dict.bin'));
const dict = loadDict(dictBuf.buffer.slice(dictBuf.byteOffset, dictBuf.byteOffset + dictBuf.byteLength));

const fixtures = {};

// --- Dictionary & RNG ---
fixtures.Dict_Check_Valid = {
  input: { word: "APPLE" },
  output: { is_valid: dict.isWord("APPLE") }
};

fixtures.Dict_Check_Invalid = {
  input: { word: "XQZ" },
  output: { is_valid: dict.isWord("XQZ") }
};

fixtures.Dict_Check_Prefix = {
  input: { prefix: "APP" },
  output: { is_prefix: dict.hasPrefix("APP") }
};

const rngSeq = makeRng(0x51a7);
fixtures.Rng_Sequence = {
  input: { seed: 0x51a7, calls: 3 },
  output: { sequence: [rngSeq.next(), rngSeq.next(), rngSeq.next()] }
};

const rngDeck = makeRng(0x1122);
fixtures.Deck_Shuffle = {
  input: { deck: ["A", "B", "C", "D"], seed: 0x1122 },
  output: { shuffled: rngDeck.shuffle(["A", "B", "C", "D"]) }
};

// --- Combat Math & Relics ---
// C:3, A:1, T:1
const catTiles = [
  { id: '1', letter: 'C', baseScore: 3, bonusScore: 0, mult: 1 },
  { id: '2', letter: 'A', baseScore: 1, bonusScore: 0, mult: 1 },
  { id: '3', letter: 'T', baseScore: 1, bonusScore: 0, mult: 1 },
];
const catScore = scoreWordBreakdown({ tiles: catTiles, streakLevel: 0 });
fixtures.Score_Base = {
  input: { word: "CAT", base_scores: { C:3, A:1, T:1 } },
  output: { chips: catScore.chips, length_mult: catScore.lengthMult, finalScore: catScore.finalScore }
};

// A:1, P:3, P:3, L:1, E:1 => 9 chips
const appleTiles = [
  { id: '1', letter: 'A', baseScore: 1, bonusScore: 0, mult: 1 },
  { id: '2', letter: 'P', baseScore: 3, bonusScore: 0, mult: 1 },
  { id: '3', letter: 'P', baseScore: 3, bonusScore: 0, mult: 1 },
  { id: '4', letter: 'L', baseScore: 1, bonusScore: 0, mult: 1 },
  { id: '5', letter: 'E', baseScore: 1, bonusScore: 0, mult: 1 },
];
const appleScore = scoreWordBreakdown({ tiles: appleTiles, streakLevel: 0 });
fixtures.Score_Length_Mult = {
  input: { word: "APPLE", chips: 9 },
  output: { length_mult: appleScore.lengthMult, finalScore: appleScore.finalScore }
};

// Relics
const tinyTitanMod = tinyTitan.hooks.onScore({ word: "CAT" });
const catTitanScore = scoreWordBreakdown({ 
  tiles: catTiles, 
  streakLevel: 0,
  relicMult: tinyTitanMod.multTimes || 1,
  relicFlatBonus: tinyTitanMod.multAdd || 0 
});
fixtures.Relic_TinyTitan = {
  input: { word: "CAT", chips: 5, relics: ["tiny-titan"] },
  output: { relicMult: catTitanScore.relicMult, length_mult: catTitanScore.lengthMult, finalScore: catTitanScore.finalScore }
};

// BANANA (B:3, A:1, N:1, A:1, N:1, A:1 => 8 chips)
const bananaTiles = [
  { id: '1', letter: 'B', baseScore: 3, bonusScore: 0, mult: 1 },
  { id: '2', letter: 'A', baseScore: 1, bonusScore: 0, mult: 1 },
  { id: '3', letter: 'N', baseScore: 1, bonusScore: 0, mult: 1 },
  { id: '4', letter: 'A', baseScore: 1, bonusScore: 0, mult: 1 },
  { id: '5', letter: 'N', baseScore: 1, bonusScore: 0, mult: 1 },
  { id: '6', letter: 'A', baseScore: 1, bonusScore: 0, mult: 1 },
];
const longTailMod = longTail.hooks.onScore({ word: "BANANA" });
// The scoring logic given by reviewer: (1 + multAdd) * multTimes
const ltRelicMult = (1 + (longTailMod.multAdd || 0)) * (longTailMod.multTimes || 1);
const bananaScore = scoreWordBreakdown({
  tiles: bananaTiles,
  streakLevel: 0,
  relicMult: ltRelicMult
});
fixtures.Relic_LongTail = {
  input: { word: "BANANA", chips: 8, relics: ["long-tail"] },
  output: { length_mult: bananaScore.lengthMult, relicMult: bananaScore.relicMult, finalScore: bananaScore.finalScore }
};

function applyDamage(dmg, hp, ward) {
  let w = ward;
  let h = hp;
  if (dmg <= w) {
    w -= dmg;
  } else {
    let rem = dmg - w;
    w = 0;
    h -= rem;
  }
  return { enemy_hp_after: Math.max(0, h), enemy_ward_after: w };
}

fixtures.Damage_Ward_Spillover = {
  input: { finalScore: 10, enemy: { hp: 20, ward: 3 } },
  output: applyDamage(10, 20, 3)
};

fixtures.Damage_Zero = {
  input: { finalScore: 0, enemy: { hp: 20, ward: 5 } },
  output: applyDamage(0, 20, 5)
};

const catEnhancedTiles = [
  { id: '1', letter: 'C', baseScore: 3, bonusScore: 3, mult: 1 },
  { id: '2', letter: 'A', baseScore: 1, bonusScore: 0, mult: 1 },
  { id: '3', letter: 'T', baseScore: 1, bonusScore: 0, mult: 1 },
];
const catEnhancedScore = scoreWordBreakdown({ tiles: catEnhancedTiles, streakLevel: 0 });
fixtures.TileState_Enhanced = {
  input: { word: "CAT", bonusScores: { C: 3 } },
  output: { chipsFromTiles: catEnhancedScore.chipsFromTiles, length_mult: catEnhancedScore.lengthMult, finalScore: catEnhancedScore.finalScore }
};

// --- State Machine & Limits (Simulated) ---
fixtures.Limit_Plays = {
  input: { action: "SPELL_CAST", word: "CAT", plays_left: 0 },
  output: { status: "rejected", error: "NO_PLAYS_LEFT" }
};

fixtures.Limit_Redraws = {
  input: { action: "REDRAW_ACTION", tiles: ["X"], redraws_left: 0 },
  output: { status: "rejected", error: "NO_REDRAWS_LEFT" }
};

const r = makeRng(0x1122);
const dsc = ["A"];
const shuffledDiscard = r.shuffle(dsc);
fixtures.Deck_Cycle = {
  input: { action: "DRAW", count: 1, deck: [], discard: ["A"], seed: 0x1122 },
  output: { hand_added: shuffledDiscard.slice(0, 1), deck_after: shuffledDiscard.slice(1), discard_after: [] }
};

fixtures.Deck_Empty_Damage = {
  input: { action: "DRAW", count: 1, deck: [], discard: [] },
  output: { player_hp_delta: -1, hand_added: [] }
};

fixtures.Save_Turn_Start = {
  input: { phase: "TURN_START", turn: 2 },
  output: { combat_phase: "TURN_START", turn_number: 2 }
};

fixtures.Save_Player_Action = {
  input: { phase: "PLAYER_ACTION", plays_left: 2 },
  output: { combat_phase: "PLAYER_ACTION", plays_left: 2 }
};

fixtures.Resume_State_Integrity = {
  input: { saved_state: { combat_phase: "PLAYER_ACTION", player_hp: 15, plays_left: 1 } },
  output: { restored: true, player_hp: 15, plays_left: 1 }
};

function enforceBossRestrictions(word, rules) {
  if (rules.no_s && word.includes('S')) return { status: "rejected", error: "BOSS_RESTRICTION" };
  return { status: "accepted" };
}

fixtures.Boss_Rule_Enforcement = {
  input: { action: "SPELL_CAST", word: "CATS", boss_restrictions: { no_s: true } },
  output: enforceBossRestrictions("CATS", { no_s: true })
};

fs.writeFileSync(path.join(__dirname, '../tests/fixtures/wordwitch2/golden_cases.json'), JSON.stringify(fixtures, null, 2));
console.log('Successfully wrote golden_cases.json');
