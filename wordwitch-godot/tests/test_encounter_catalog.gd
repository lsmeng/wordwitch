extends SceneTree

const RunDataScript = preload("res://scripts/run_data.gd")
const RunManagerScript = preload("res://scripts/run_manager.gd")
const EncounterCatalogScript = preload("res://scripts/encounter_catalog.gd")

func _init() -> void:
	var run_data = RunDataScript.new()
	var manager = RunManagerScript.new(run_data)
	manager.initialize_run(9001)

	assert(run_data.get_next_available_nodes() == ["1", "2"])
	assert(manager.move_to_node(1))
	assert(run_data.run_state == "COMBAT_ENCOUNTER")
	var slime_combat = run_data.start_combat()
	assert(slime_combat.enemy_name == "Ink Slime")
	assert(slime_combat.enemy_hp == 24)
	assert(slime_combat.status_counters["encounter_id"] == "slime_easy")
	assert(slime_combat.status_counters["reward_gold"] == 18)
	assert(not slime_combat.is_boss)

	run_data.current_node_id = 5
	var elite_combat = run_data.start_combat()
	assert(elite_combat.enemy_name == "Living Book")
	assert(elite_combat.enemy_max_hp == 38)
	assert(elite_combat.status_counters["intent_pattern"] == [6, 7, 9])

	run_data.current_node_id = 8
	var boss_combat = run_data.start_combat()
	assert(boss_combat.enemy_name == "The Living Press")
	assert(boss_combat.enemy_hp == 72)
	assert(boss_combat.is_boss)

	assert(EncounterCatalogScript.get_encounter("missing").is_empty())
	print("ENCOUNTER CATALOG AND BRANCHING MAP PASSED")
	quit()
