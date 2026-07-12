extends SceneTree

const MetaProfileScript = preload("res://scripts/meta_profile.gd")
const UnlockDatabaseScript = preload("res://scripts/unlock_database.gd")

func _init() -> void:
	var profile = MetaProfileScript.new()
	root.add_child(profile)
	profile.reset_profile()
	assert(profile.completion_percent() == 50)
	assert(profile.latest_unlock_name() == "None yet")
	assert(profile.run_history.is_empty())

	profile.record_run_end(false, 1)
	assert(profile.total_runs == 1)
	assert(profile.arcane_ink == 5)
	assert(profile.is_feature_unlocked("run-history"))
	assert(profile.latest_unlock_key == "feature:run-history")
	assert(profile.latest_unlock_name() == "Run History")
	assert(profile.run_history.size() == 1)
	assert(not profile.run_history[0]["victory"])
	assert(profile.run_history[0]["ink_awarded"] == 5)

	profile.record_run_end(true, 1)
	assert(profile.total_runs == 2)
	assert(profile.victories == 1)
	assert(profile.is_chapter_unlocked(2))
	assert(profile.is_relic_unlocked("long-tail"))
	assert(profile.latest_unlock_name() == "Long Tail")
	assert(profile.completion_percent() == 100)
	assert(profile.run_history.size() == 2)
	assert(profile.run_history[0]["victory"])
	assert(profile.run_history[0]["run_number"] == 2)

	var payload := profile.serialize()
	assert(payload["version"] == 3)
	var restored = MetaProfileScript.new()
	assert(restored.deserialize(payload))
	assert(restored.latest_unlock_key == profile.latest_unlock_key)
	assert(restored.run_history.size() == 2)
	assert(restored.completion_percent() == 100)

	var v2_payload := {
		"version": 2,
		"tutorial_completed": false,
		"total_runs": 3,
		"victories": 1,
		"highest_chapter": 1,
		"arcane_ink": 35,
		"unlocks": UnlockDatabaseScript.get_default_unlocks()
	}
	var migrated = MetaProfileScript.new()
	assert(migrated.deserialize(v2_payload))
	assert(migrated.run_history.is_empty())
	assert(migrated.latest_unlock_key.is_empty())
	assert(migrated.is_feature_unlocked("run-history"))

	profile.reset_profile()
	print("META HUB TESTS PASSED")
	quit()
