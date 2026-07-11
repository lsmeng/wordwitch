class_name RunSave
extends RefCounted

const SAVE_PATH := "user://wordwitch_run.json"
const VERSION := 1
const CombatSaveScript = preload("res://scripts/combat_save.gd")
const RunDataScript = preload("res://scripts/run_data.gd")

static func serialize(run_data: RefCounted, active_combat: RefCounted = null) -> Dictionary:
	var payload := {
		"version": VERSION,
		"run_seed": int(run_data.run_seed),
		"current_node_id": int(run_data.current_node_id),
		"map_topology": run_data.map_topology.duplicate(true),
		"global_deck": run_data.global_deck.duplicate(true),
		"global_relics": run_data.global_relics.duplicate(true),
		"gold": int(run_data.gold),
		"max_hp": int(run_data.max_hp),
		"current_hp": int(run_data.current_hp),
		"run_state": str(run_data.run_state),
		"active_combat": {}
	}
	if active_combat != null:
		payload["active_combat"] = CombatSaveScript.serialize(active_combat, "PLAYER_ACTION")
	return payload

static func deserialize(payload: Dictionary) -> Dictionary:
	if int(payload.get("version", -1)) != VERSION:
		return {"error": "UNSUPPORTED_VERSION"}
	var data = RunDataScript.new()
	data.run_seed = int(payload.get("run_seed", 0))
	data.current_node_id = int(payload.get("current_node_id", 0))
	data.map_topology = payload.get("map_topology", {}).duplicate(true)
	data.global_deck = payload.get("global_deck", []).duplicate(true)
	data.global_relics = payload.get("global_relics", []).duplicate(true)
	data.gold = int(payload.get("gold", 150))
	data.max_hp = int(payload.get("max_hp", 30))
	data.current_hp = int(payload.get("current_hp", 30))
	data.run_state = str(payload.get("run_state", "MAP_IDLE"))
	var combat_payload: Dictionary = payload.get("active_combat", {})
	var combat = null
	if not combat_payload.is_empty():
		combat = CombatSaveScript.deserialize(combat_payload)
	return {"run_data": data, "active_combat": combat}

static func save_to_disk(run_data: RefCounted, active_combat: RefCounted = null) -> bool:
	var file := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if file == null:
		push_error("Unable to open Wordwitch run save for writing.")
		return false
	file.store_string(JSON.stringify(serialize(run_data, active_combat)))
	file.close()
	return true

static func load_from_disk() -> Dictionary:
	if not FileAccess.file_exists(SAVE_PATH):
		return {"error": "NO_SAVE_FILE"}
	var file := FileAccess.open(SAVE_PATH, FileAccess.READ)
	if file == null:
		return {"error": "CANNOT_OPEN"}
	var json := JSON.new()
	var error := json.parse(file.get_as_text())
	file.close()
	if error != OK or not json.data is Dictionary:
		return {"error": "PARSE_ERROR"}
	return deserialize(json.data)

static func delete_from_disk() -> void:
	if FileAccess.file_exists(SAVE_PATH):
		DirAccess.remove_absolute(SAVE_PATH)
