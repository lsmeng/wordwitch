class_name ScoringCore
extends RefCounted

static func length_mult_for(len: int) -> float:
	if len <= 3: return 1.0
	if len == 4: return 1.5
	if len == 5: return 2.0
	if len == 6: return 3.0
	if len == 7: return 5.0
	return 8.0

static func streak_mult_for(streak_level: int) -> float:
	return 1.0 + 0.25 * float(streak_level)

static func tile_contribution(tile: Dictionary) -> float:
	var base_score = float(tile.get("baseScore", 0.0))
	var bonus_score = float(tile.get("bonusScore", 0.0))
	var mult = float(tile.get("mult", 1.0))
	return (base_score + bonus_score) * mult

static func score_word_breakdown(input: Dictionary) -> Dictionary:
	var tiles: Array = input.get("tiles", [])
	var streak_level: int = input.get("streakLevel", 0)
	var length_flat_bonus: float = float(input.get("lengthFlatBonus", 0.0))
	var relic_flat_bonus: float = float(input.get("relicFlatBonus", 0.0))
	var relic_mult: float = float(input.get("relicMult", 1.0))
	
	var chips_from_tiles: float = 0.0
	for t in tiles:
		chips_from_tiles += tile_contribution(t)
		
	var chips = chips_from_tiles + length_flat_bonus + relic_flat_bonus
	var length_mult = length_mult_for(tiles.size())
	var streak_mult = streak_mult_for(streak_level)
	var mult = length_mult * relic_mult * streak_mult
	
	return {
		"chipsFromTiles": chips_from_tiles,
		"lengthFlatBonus": length_flat_bonus,
		"relicFlatBonus": relic_flat_bonus,
		"chips": chips,
		"lengthMult": length_mult,
		"relicMult": relic_mult,
		"streakMult": streak_mult,
		"mult": mult,
		"finalScore": round(chips * mult)
	}

static func tiny_titan(word: String) -> Dictionary:
	if word.length() == 3:
		return {"multTimes": 1.5}
	return {}

static func long_tail(word: String) -> Dictionary:
	var len = word.length()
	if len >= 6:
		return {"multAdd": 0.5 * float(len - 5)}
	return {}

static func apply_relics(word: String, active_relics: Array) -> Dictionary:
	var sum_mult_add = 0.0
	var prod_mult_times = 1.0
	for r in active_relics:
		var mod = {}
		if r == "tiny-titan":
			mod = tiny_titan(word)
		elif r == "long-tail":
			mod = long_tail(word)
			
		if mod.has("multAdd"):
			sum_mult_add += mod["multAdd"]
		if mod.has("multTimes"):
			prod_mult_times *= mod["multTimes"]
			
	return {
		"relicMult": (1.0 + sum_mult_add) * prod_mult_times
	}
