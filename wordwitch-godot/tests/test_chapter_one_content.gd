extends SceneTree

const EventCatalogScript = preload("res://scripts/event_catalog.gd")
const RunSessionScript = preload("res://scripts/run_session.gd")

func _init() -> void:
	var session = RunSessionScript.new()
	root.add_child(session)
	session.reset_run(321)

	var run_data = session.run_data
	run_data.current_node_id = 1
	var slime = session.begin_current_combat()
	assert(slime.enemy_name == "Ink Slime")
	assert(slime.enemy_hp == 24)
	assert(slime.status_counters["reward_gold"] == 18)
	session.resolve_active_combat(true)
	assert(run_data.gold == 168)

	run_data.current_node_id = 8
	var boss = session.begin_current_combat()
	assert(boss.enemy_name == "The Living Press")
	assert(boss.enemy_hp == 72)
	assert(boss.enemy_ward == 18)
	assert(boss.boss_restrictions.get("no_s", false))
	session.abandon_active_combat()

	var old_library := EventCatalogScript.get_event("old_library")
	assert(old_library["choices"].size() == 3)
	var hp_before := int(run_data.current_hp)
	var result: Dictionary = session.apply_event_choice("library_relic", "old_library")
	assert(result["accepted"])
	assert(run_data.current_hp == hp_before - 5)
	assert(run_data.global_relics.has("long-tail"))

	var duplicate: Dictionary = session.apply_event_choice("library_relic", "old_library")
	assert(not duplicate["accepted"])
	var gold_before := int(run_data.gold)
	var gold_result: Dictionary = session.apply_event_choice("library_gold", "old_library")
	assert(gold_result["accepted"])
	assert(run_data.gold == gold_before + 28)

	print("CHAPTER ONE CONTENT INTEGRATION PASSED")
	quit()
