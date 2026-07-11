class_name CombatStateMachine
extends RefCounted

enum State {
	COMBAT_INIT,
	TURN_START,
	PLAYER_ACTION,
	SPELL_CAST,
	REDRAW_ACTION,
	HOOK_RESOLUTION,
	DAMAGE_APPLY,
	ENEMY_ACTION,
	COMBAT_END,
	PAUSE_MENU,
	SAVE_YIELD
}

signal state_changed(old_state: State, new_state: State)

var current_state: State = State.COMBAT_INIT
var data: CombatData
var rng: RngCore
var _pre_pause_state: State = State.COMBAT_INIT
var scoring_core = preload("res://scripts/scoring_core.gd")
var dictionary: DictionaryCore

func _init(combat_data: CombatData, seed: int = 0, dictionary_core: DictionaryCore = null):
	data = combat_data
	data.combat_seed = seed
	rng = RngCore.new(seed)
	dictionary = dictionary_core if dictionary_core != null else DictionaryCore.new()

func transition_to(new_state: State) -> void:
	var old = current_state
	current_state = new_state
	state_changed.emit(old, new_state)

func init_combat() -> void:
	_draw_tiles(data.hand_size)
	transition_to(State.TURN_START)

func start_turn() -> void:
	data.turn_number += 1 if current_state != State.COMBAT_INIT else 0
	data.reset_turn_resources()
	_roll_enemy_intent()
	_decrement_status_counters()
	transition_to(State.PLAYER_ACTION)

func cast_spell(word: String, tile_indices: Array) -> Dictionary:
	if data.plays_left <= 0:
		return {"status": "rejected", "error": "NO_PLAYS_LEFT"}
	if dictionary == null or not dictionary.is_loaded():
		return {"status": "rejected", "error": "DICTIONARY_UNAVAILABLE"}
	if not dictionary.is_word(word):
		return {"status": "rejected", "error": "INVALID_WORD"}
	
	if _violates_boss_restrictions(word):
		return {"status": "rejected", "error": "BOSS_RESTRICTION"}
	
	var tiles = []
	for idx in tile_indices:
		if idx >= 0 and idx < data.hand_state.size():
			tiles.append(data.hand_state[idx])
	
	data.plays_left -= 1
	
	var removed = []
	for idx in tile_indices:
		removed.append(data.hand_state[idx])
	for t in removed:
		data.hand_state.erase(t)
		data.discard_state.append(t)
	
	transition_to(State.SPELL_CAST)
	
	var relic_result = scoring_core.apply_relics(word, data.active_relics)
	var score_input = {
		"tiles": tiles,
		"streakLevel": 0,
		"relicMult": relic_result.get("relicMult", 1.0)
	}
	var breakdown = scoring_core.score_word_breakdown(score_input)
	
	transition_to(State.HOOK_RESOLUTION)
	
	var damage = int(breakdown.finalScore)
	var ward_before: int = data.enemy_ward
	_apply_damage_to_enemy(damage)
	var ward_broken: bool = ward_before > 0 and data.enemy_ward == 0
	
	transition_to(State.DAMAGE_APPLY)
	
	if data.is_enemy_dead():
		transition_to(State.COMBAT_END)
		return {"status": "accepted", "damage": damage, "enemy_dead": true, "ward_broken": ward_broken, "breakdown": breakdown}
	elif data.plays_left <= 0:
		_execute_enemy_action()
	else:
		transition_to(State.PLAYER_ACTION)
	
	_draw_tiles(tile_indices.size())
	return {"status": "accepted", "damage": damage, "enemy_dead": false, "ward_broken": ward_broken, "breakdown": breakdown}

func sort_hand() -> void:
	data.hand_state.sort_custom(func(a: Variant, b: Variant) -> bool:
		if not (a is Dictionary) or not (b is Dictionary):
			return str(a) < str(b)
		var a_letter := str(a.get("letter", ""))
		var b_letter := str(b.get("letter", ""))
		if a_letter == b_letter:
			return int(a.get("baseScore", 0)) + int(a.get("bonusScore", 0)) < int(b.get("baseScore", 0)) + int(b.get("bonusScore", 0))
		return a_letter < b_letter
	)

func redraw_tiles(tile_indices: Array) -> Dictionary:
	if data.redraws_left <= 0:
		return {"status": "rejected", "error": "NO_REDRAWS_LEFT"}
	
	data.redraws_left -= 1
	
	var removed = []
	for idx in tile_indices:
		if idx >= 0 and idx < data.hand_state.size():
			removed.append(data.hand_state[idx])
	for t in removed:
		data.hand_state.erase(t)
		data.discard_state.append(t)
	
	transition_to(State.REDRAW_ACTION)
	_draw_tiles(removed.size())
	transition_to(State.PLAYER_ACTION)
	
	return {"status": "accepted", "drawn": removed.size()}

func end_turn() -> void:
	_process_cursed_tiles()
	_execute_enemy_action()

func pause() -> void:
	_pre_pause_state = current_state
	transition_to(State.PAUSE_MENU)

func resume() -> void:
	transition_to(_pre_pause_state)

func save_and_quit() -> void:
	transition_to(State.SAVE_YIELD)

func _draw_tiles(count: int) -> void:
	for i in range(count):
		if data.deck_state.is_empty():
			if data.discard_state.is_empty():
				data.player_hp -= 1
				continue
			data.deck_state = rng.shuffle(data.discard_state)
			data.discard_state.clear()
		if not data.deck_state.is_empty():
			data.hand_state.append(data.deck_state.pop_front())

func _roll_enemy_intent() -> void:
	var intents: Array
	if bool(data.is_boss):
		intents = [
			{"type": "attack", "value": 9},
			{"type": "attack", "value": 12},
			{"type": "defend", "value": 14},
			{"type": "curse", "value": 2},
			{"type": "restrict", "rule": "no_e"},
			{"type": "restrict", "rule": "no_e"}
		]
	else:
		intents = [
			{"type": "attack", "value": 5},
			{"type": "attack", "value": 8},
			{"type": "defend", "value": 10},
			{"type": "curse", "value": 1},
			{"type": "restrict", "rule": "no_e"}
		]
	data.enemy_intent = rng.pick(intents)

func _decrement_status_counters() -> void:
	var expired = []
	for key in data.status_counters:
		data.status_counters[key] -= 1
		if data.status_counters[key] <= 0:
			expired.append(key)
	for key in expired:
		data.status_counters.erase(key)

func _violates_boss_restrictions(word: String) -> bool:
	for key in data.boss_restrictions:
		if key == "no_s" and data.boss_restrictions[key] and word.to_upper().contains("S"):
			return true
		if key == "no_e" and data.boss_restrictions[key] and word.to_upper().contains("E"):
			return true
		if key == "exact_length":
			if word.length() != int(data.boss_restrictions[key]):
				return true
	return false

func _apply_damage_to_enemy(damage: int) -> void:
	if damage <= 0:
		return
	if damage <= data.enemy_ward:
		data.enemy_ward -= damage
	else:
		var remaining = damage - data.enemy_ward
		data.enemy_ward = 0
		data.enemy_hp = max(0, data.enemy_hp - remaining)

func _execute_enemy_action() -> void:
	transition_to(State.ENEMY_ACTION)
	var intent = data.enemy_intent
	match intent.get("type", ""):
		"attack":
			var dmg = int(intent.get("value", 0))
			if dmg <= data.player_ward:
				data.player_ward -= dmg
			else:
				var rem = dmg - data.player_ward
				data.player_ward = 0
				data.player_hp = max(0, data.player_hp - rem)
		"defend":
			data.enemy_ward += int(intent.get("value", 0))
		"curse":
			if not data.hand_state.is_empty():
				var idx = rng.rand_int(data.hand_state.size())
				if data.hand_state[idx] is Dictionary:
					data.hand_state[idx]["state"] = "cursed"
		"restrict":
			var rule = intent.get("rule", "")
			data.boss_restrictions[rule] = true
	
	if data.is_player_dead():
		transition_to(State.COMBAT_END)
	else:
		transition_to(State.TURN_START)
		start_turn()

func _process_cursed_tiles() -> void:
	for tile in data.hand_state:
		if tile is Dictionary and tile.get("state", "") == "cursed":
			data.player_hp -= 1
