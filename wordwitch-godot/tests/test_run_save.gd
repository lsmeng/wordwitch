extends SceneTree

const RunDataScript = preload("res://scripts/run_data.gd")
const CombatDataScript = preload("res://scripts/combat_data.gd")
const RunSaveScript = preload("res://scripts/run_save.gd")

func _init() -> void:
	var run_data = RunDataScript.new()
	run_data.run_seed = 4242
	run_data.current_node_id = 3
	run_data.map_topology = {"3": {"type": "event", "next": ["4"]}}
	run_data.global_deck = [{"letter": "E", "bonusScore": 2}]
	run_data.global_relics = ["tiny-titan"]
	run_data.gold = 77
	run_data.max_hp = 30
	run_data.current_hp = 19
	run_data.run_state = "COMBAT_ENCOUNTER"

	var combat = CombatDataScript.new()
	combat.combat_seed = 4245
	combat.player_hp = 19
	combat.enemy_hp = 17
	combat.hand_state = [{"id": "tile-1", "letter": "A", "baseScore": 1, "bonusScore": 0, "mult": 1, "state": "normal"}]
	combat.active_relics = ["tiny-titan"]

	assert(RunSaveScript.save_to_disk(run_data, combat))
	var restored: Dictionary = RunSaveScript.load_from_disk()
	assert(not restored.has("error"))
	var restored_run = restored["run_data"]
	var restored_combat = restored["active_combat"]
	assert(restored_run.run_seed == 4242)
	assert(restored_run.current_node_id == 3)
	assert(restored_run.gold == 77)
	assert(restored_run.current_hp == 19)
	assert(restored_run.global_relics == ["tiny-titan"])
	assert(restored_run.global_deck[0]["bonusScore"] == 2)
	assert(restored_combat.combat_seed == 4245)
	assert(restored_combat.enemy_hp == 17)
	assert(restored_combat.hand_state[0]["letter"] == "A")
	RunSaveScript.delete_from_disk()
	print("RUN SAVE ROUND-TRIP PASSED")
	quit()
