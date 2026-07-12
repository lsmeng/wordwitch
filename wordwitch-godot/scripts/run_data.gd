class_name RunData
extends RefCounted

const EncounterCatalogScript = preload("res://scripts/encounter_catalog.gd")

var run_seed: int = 0
var current_node_id: int = 0
var map_topology: Dictionary = {}
var global_deck: Array = []
var global_relics: Array = []
var gold: int = 150
var max_hp: int = 30
var current_hp: int = 30
var run_state: String = "MAP_IDLE"
var active_combat_save: Dictionary = {}

func get_next_available_nodes() -> Array:
	if map_topology.has(str(current_node_id)):
		return map_topology[str(current_node_id)].get("next", [])
	return []

func start_combat() -> CombatData:
	run_state = "COMBAT_ENCOUNTER"
	var c_data = CombatData.new()
	c_data.deck_state = global_deck.duplicate(true)
	c_data.active_relics = global_relics.duplicate(true)
	c_data.player_hp = current_hp
	c_data.player_max_hp = max_hp
	c_data.combat_seed = run_seed + current_node_id
	var node: Dictionary = map_topology.get(str(current_node_id), {})
	var encounter_id: String = node.get("encounter_id", "")
	if not encounter_id.is_empty():
		EncounterCatalogScript.apply_to_combat(c_data, encounter_id)
	return c_data

func resolve_combat(c_data: CombatData, victory: bool) -> void:
	if victory:
		current_hp = c_data.player_hp
		run_state = "MAP_IDLE"
		active_combat_save.clear()
	else:
		current_hp = 0
		run_state = "RUN_OVER"
		active_combat_save.clear()
