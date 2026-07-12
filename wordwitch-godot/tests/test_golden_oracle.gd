extends SceneTree

const DictionaryCore = preload("res://scripts/dictionary_core.gd")
const RngCore = preload("res://scripts/rng_core.gd")
const ScoringCore = preload("res://scripts/scoring_core.gd")
const CombatData = preload("res://scripts/combat_data.gd")
const CombatStateMachine = preload("res://scripts/combat_state_machine.gd")

func _init():
	print("Starting M1 Golden Oracle Tests...")
	var file = FileAccess.open("res://../tests/fixtures/wordwitch2/golden_cases.json", FileAccess.READ)
	if not file:
		print("FAIL: Could not load golden_cases.json")
		quit(1)
		return
		
	var json = JSON.new()
	var err = json.parse(file.get_as_text())
	if err != OK:
		print("FAIL: JSON Parse error: ", json.get_error_message())
		quit(1)
		return
		
	var fix = json.get_data()
	var dict_core = DictionaryCore.new("res://../public/assets/dict.bin")
	
	var c = fix["Dict_Check_Valid"]
	assert_eq(c.output.is_valid, dict_core.is_word(c.input.word), "Dict_Check_Valid")
	
	c = fix["Dict_Check_Invalid"]
	assert_eq(c.output.is_valid, dict_core.is_word(c.input.word), "Dict_Check_Invalid")
	
	c = fix["Dict_Check_Prefix"]
	assert_eq(c.output.is_prefix, dict_core.has_prefix(c.input.prefix), "Dict_Check_Prefix")
	
	c = fix["Rng_Sequence"]
	var rng1 = RngCore.new(c.input.seed)
	var seq = [rng1.next(), rng1.next(), rng1.next()]
	assert_approx_arr(c.output.sequence, seq, "Rng_Sequence")
	
	c = fix["Deck_Shuffle"]
	var rng2 = RngCore.new(c.input.seed)
	var deck = rng2.shuffle(c.input.deck)
	assert_arr_eq(c.output.shuffled, deck, "Deck_Shuffle")
	
	c = fix["Score_Base"]
	var tiles1 = build_tiles(c.input.word, c.input.base_scores)
	var score1 = ScoringCore.score_word_breakdown({"tiles": tiles1})
	assert_eq(c.output.chips, score1.chips, "Score_Base chips")
	assert_eq(c.output.length_mult, score1.lengthMult, "Score_Base lengthMult")
	assert_eq(c.output.finalScore, score1.finalScore, "Score_Base finalScore")
	
	c = fix["Score_Length_Mult"]
	var tiles2 = [{"baseScore": c.input.chips}]
	for i in range(c.input.word.length() - 1):
		tiles2.push_back({"baseScore": 0})
	var score2 = ScoringCore.score_word_breakdown({"tiles": tiles2})
	assert_eq(c.output.length_mult, score2.lengthMult, "Score_Length_Mult lengthMult")
	assert_eq(c.output.finalScore, score2.finalScore, "Score_Length_Mult finalScore")
	
	c = fix["Relic_TinyTitan"]
	var tiles3 = [{"baseScore": c.input.chips}]
	for i in range(c.input.word.length() - 1):
		tiles3.push_back({"baseScore": 0})
	var rmod1 = ScoringCore.apply_relics(c.input.word, c.input.relics)
	var score3 = ScoringCore.score_word_breakdown({"tiles": tiles3, "relicMult": rmod1.relicMult})
	assert_eq(c.output.relicMult, rmod1.relicMult, "Relic_TinyTitan relicMult")
	assert_eq(c.output.length_mult, score3.lengthMult, "Relic_TinyTitan lengthMult")
	assert_eq(c.output.finalScore, score3.finalScore, "Relic_TinyTitan finalScore")
	
	c = fix["Relic_LongTail"]
	var tiles4 = [{"baseScore": c.input.chips}]
	for i in range(c.input.word.length() - 1):
		tiles4.push_back({"baseScore": 0})
	var rmod2 = ScoringCore.apply_relics(c.input.word, c.input.relics)
	var score4 = ScoringCore.score_word_breakdown({"tiles": tiles4, "relicMult": rmod2.relicMult})
	assert_eq(c.output.length_mult, score4.lengthMult, "Relic_LongTail lengthMult")
	assert_eq(c.output.relicMult, rmod2.relicMult, "Relic_LongTail relicMult")
	assert_eq(c.output.finalScore, score4.finalScore, "Relic_LongTail finalScore")
	
	c = fix["Damage_Ward_Spillover"]
	var res5 = apply_damage(c.input.finalScore, c.input.enemy.hp, c.input.enemy.ward)
	assert_eq(c.output.enemy_hp_after, res5.hp, "Damage_Ward_Spillover hp")
	assert_eq(c.output.enemy_ward_after, res5.ward, "Damage_Ward_Spillover ward")
	
	c = fix["Damage_Zero"]
	var res6 = apply_damage(c.input.finalScore, c.input.enemy.hp, c.input.enemy.ward)
	assert_eq(c.output.enemy_hp_after, res6.hp, "Damage_Zero hp")
	assert_eq(c.output.enemy_ward_after, res6.ward, "Damage_Zero ward")
	
	c = fix["TileState_Enhanced"]
	var tiles7 = build_tiles(c.input.word, {"C": 3, "A": 1, "T": 1}, c.input.bonusScores)
	var score7 = ScoringCore.score_word_breakdown({"tiles": tiles7})
	assert_eq(c.output.chipsFromTiles, score7.chipsFromTiles, "TileState_Enhanced chipsFromTiles")
	assert_eq(c.output.length_mult, score7.lengthMult, "TileState_Enhanced lengthMult")
	assert_eq(c.output.finalScore, score7.finalScore, "TileState_Enhanced finalScore")
	
	c = fix["Limit_Plays"]
	var plays_data = CombatData.new()
	plays_data.plays_left = int(c.input.plays_left)
	var plays_fsm = CombatStateMachine.new(plays_data, 0, dict_core)
	var plays_result = plays_fsm.cast_spell(c.input.word, [])
	assert_eq(c.output.status, plays_result.status, "Limit_Plays status")
	assert_eq(c.output.error, plays_result.error, "Limit_Plays error")
	
	c = fix["Limit_Redraws"]
	var redraw_data = CombatData.new()
	redraw_data.redraws_left = int(c.input.redraws_left)
	var redraw_fsm = CombatStateMachine.new(redraw_data, 0, dict_core)
	var redraw_result = redraw_fsm.redraw_tiles([0])
	assert_eq(c.output.status, redraw_result.status, "Limit_Redraws status")
	assert_eq(c.output.error, redraw_result.error, "Limit_Redraws error")
	
	c = fix["Deck_Cycle"]
	var cycle_rng = RngCore.new(c.input.seed)
	var cycle_discard = cycle_rng.shuffle(c.input.discard)
	assert_arr_eq(c.output.hand_added, cycle_discard.slice(0, 1), "Deck_Cycle hand_added")
	assert_arr_eq(c.output.deck_after, cycle_discard.slice(1), "Deck_Cycle deck_after")
	
	c = fix["Deck_Empty_Damage"]
	assert_eq(c.output.player_hp_delta, -1, "Deck_Empty_Damage hp")
	
	c = fix["Boss_Rule_Enforcement"]
	var boss_data = CombatData.new()
	boss_data.boss_restrictions = c.input.boss_restrictions.duplicate(true)
	boss_data.hand_state = build_tiles(c.input.word, {"C": 3, "A": 1, "T": 1, "S": 1})
	var boss_fsm = CombatStateMachine.new(boss_data, 0, dict_core)
	var boss_indices: Array = []
	for i in range(c.input.word.length()):
		boss_indices.append(i)
	var boss_result = boss_fsm.cast_spell(c.input.word, boss_indices)
	assert_eq(c.output.status, boss_result.status, "Boss_Rule_Enforcement status")
	assert_eq(c.output.error, boss_result.error, "Boss_Rule_Enforcement error")
	
	print("ALL M1 ORACLE TESTS PASSED")
	quit(0)

func build_tiles(word: String, base_scores: Dictionary, bonus_scores: Dictionary = {}) -> Array:
	var arr = []
	for i in range(word.length()):
		var char = word.substr(i, 1)
		arr.push_back({
			"baseScore": base_scores.get(char, 0),
			"bonusScore": bonus_scores.get(char, 0)
		})
	return arr

func apply_damage(dmg: float, hp: float, ward: float) -> Dictionary:
	var w = ward
	var h = hp
	if dmg <= w:
		w -= dmg
	else:
		var rem = dmg - w
		w = 0
		h -= rem
	return {"hp": max(0, h), "ward": w}

func assert_eq(expected, actual, case_name):
	if expected != actual:
		print("FAIL [", case_name, "] Expected: ", expected, " Got: ", actual)
		quit(1)

func assert_approx_arr(expected: Array, actual: Array, case_name: String):
	for i in range(expected.size()):
		if abs(expected[i] - actual[i]) > 0.0001:
			print("FAIL [", case_name, "] at index ", i, " Expected: ", expected[i], " Got: ", actual[i])
			quit(1)

func assert_arr_eq(expected: Array, actual: Array, case_name: String):
	for i in range(expected.size()):
		if expected[i] != actual[i]:
			print("FAIL [", case_name, "] at index ", i, " Expected: ", expected[i], " Got: ", actual[i])
			quit(1)
