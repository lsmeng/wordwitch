extends SceneTree

const UnlockDatabaseScript = preload("res://scripts/unlock_database.gd")
const MetaProfileScript = preload("res://scripts/meta_profile.gd")

func _init() -> void:
	assert(UnlockDatabaseScript.validate().is_empty())
	assert(UnlockDatabaseScript.has_entry("relic:tiny-titan"))
	assert(UnlockDatabaseScript.get_entry("chapter:2")["content_id"] == "2")
	assert(UnlockDatabaseScript.get_entries_by_type(UnlockDatabaseScript.TYPE_RELIC).size() == 2)
	assert(UnlockDatabaseScript.get_default_unlocks().has("relic:tiny-titan"))
	assert(UnlockDatabaseScript.get_default_unlocks().has("chapter:1"))

	var profile = MetaProfileScript.new()
	root.add_child(profile)
	profile.reset_profile()
	assert(profile.is_relic_unlocked("tiny-titan"))
	assert(not profile.is_relic_unlocked("long-tail"))
	assert(profile.is_chapter_unlocked(1))
	assert(not profile.is_chapter_unlocked(2))
	assert(profile.is_feature_unlocked("collection"))
	assert(not profile.has_entitlement("premium"))

	profile.record_run_end(false, 1)
	assert(profile.total_runs == 1)
	assert(profile.arcane_ink == 5)
	assert(profile.is_feature_unlocked("run-history"))

	profile.record_run_end(true, 1)
	assert(profile.victories == 1)
	assert(profile.is_relic_unlocked("long-tail"))
	assert(profile.is_chapter_unlocked(2))
	assert(not profile.unlock("missing:content"))

	var serialized := profile.serialize()
	assert(serialized["version"] == 2)
	assert(serialized.has("unlocks"))
	assert(not serialized.has("unlocked_relics"))

	var migrated = MetaProfileScript.new()
	root.add_child(migrated)
	assert(migrated.deserialize({
		"version": 1,
		"tutorial_completed": true,
		"total_runs": 3,
		"victories": 1,
		"highest_chapter": 1,
		"arcane_ink": 30,
		"unlocked_relics": ["tiny-titan", "long-tail"],
		"unlocked_chapters": [1, 2]
	}))
	assert(migrated.is_relic_unlocked("long-tail"))
	assert(migrated.is_chapter_unlocked(2))
	assert(migrated.is_feature_unlocked("run-history"))
	assert(migrated.serialize()["version"] == 2)

	profile.reset_profile()
	migrated.reset_profile()
	print("UNLOCK DATABASE TESTS PASSED")
	quit()
