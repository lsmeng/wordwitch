class_name CombatSave
extends RefCounted

static func serialize(data: CombatData, phase: String) -> Dictionary:
	return {
		"combat_seed": data.combat_seed,
		"player_hp": data.player_hp,
		"player_max_hp": data.player_max_hp,
		"player_ward": data.player_ward,
		"enemy_hp": data.enemy_hp,
		"enemy_max_hp": data.enemy_max_hp,
		"enemy_ward": data.enemy_ward,
		"enemy_name": data.enemy_name,
		"enemy_intent": data.enemy_intent,
		"is_boss": data.is_boss,
		"boss_id": data.boss_id,
		"boss_title": data.boss_title,
		"boss_rule_name": data.boss_rule_name,
		"boss_rule_text": data.boss_rule_text,
		"boss_intro_seen": data.boss_intro_seen,
		"plays_left": data.plays_left,
		"redraws_left": data.redraws_left,
		"hints_remaining": data.hints_remaining,
		"hand_size": data.hand_size,
		"turn_number": data.turn_number,
		"deck_state": data.deck_state.duplicate(),
		"hand_state": data.hand_state.duplicate(true),
		"slot_state": data.slot_state.duplicate(true),
		"discard_state": data.discard_state.duplicate(true),
		"combat_phase": phase,
		"status_counters": data.status_counters.duplicate(),
		"boss_restrictions": data.boss_restrictions.duplicate(),
		"active_relics": data.active_relics.duplicate()
	}

static func deserialize(save: Dictionary) -> CombatData:
	var data = CombatData.new()
	data.combat_seed = save.get("combat_seed", 0)
	data.player_hp = save.get("player_hp", 30)
	data.player_max_hp = save.get("player_max_hp", 30)
	data.player_ward = save.get("player_ward", 0)
	data.enemy_hp = save.get("enemy_hp", 40)
	data.enemy_max_hp = save.get("enemy_max_hp", 40)
	data.enemy_ward = save.get("enemy_ward", 0)
	data.enemy_name = save.get("enemy_name", "")
	data.enemy_intent = save.get("enemy_intent", {})
	data.is_boss = bool(save.get("is_boss", false))
	data.boss_id = str(save.get("boss_id", ""))
	data.boss_title = str(save.get("boss_title", ""))
	data.boss_rule_name = str(save.get("boss_rule_name", ""))
	data.boss_rule_text = str(save.get("boss_rule_text", ""))
	data.boss_intro_seen = bool(save.get("boss_intro_seen", false))
	data.plays_left = save.get("plays_left", 3)
	data.redraws_left = save.get("redraws_left", 2)
	data.hints_remaining = save.get("hints_remaining", 3)
	data.hand_size = save.get("hand_size", 10)
	data.turn_number = save.get("turn_number", 1)
	data.deck_state = save.get("deck_state", [])
	data.hand_state = save.get("hand_state", [])
	data.slot_state = save.get("slot_state", [])
	data.discard_state = save.get("discard_state", [])
	data.status_counters = save.get("status_counters", {})
	data.boss_restrictions = save.get("boss_restrictions", {})
	data.active_relics = save.get("active_relics", [])
	return data

static func save_to_disk(data: CombatData, phase: String, path: String = "user://combat_save.json") -> bool:
	var save_dict = serialize(data, phase)
	var json_str = JSON.stringify(save_dict)
	var file = FileAccess.open(path, FileAccess.WRITE)
	if not file:
		push_error("Failed to open save file: " + path)
		return false
	file.store_string(json_str)
	file.close()
	return true

static func load_from_disk(path: String = "user://combat_save.json") -> Dictionary:
	if not FileAccess.file_exists(path):
		return {"error": "NO_SAVE_FILE"}
	var file = FileAccess.open(path, FileAccess.READ)
	if not file:
		return {"error": "CANNOT_OPEN"}
	var json = JSON.new()
	var err = json.parse(file.get_as_text())
	file.close()
	if err != OK:
		return {"error": "PARSE_ERROR"}
	return json.get_data()

static func delete_save(path: String = "user://combat_save.json") -> void:
	if FileAccess.file_exists(path):
		DirAccess.remove_absolute(path)
