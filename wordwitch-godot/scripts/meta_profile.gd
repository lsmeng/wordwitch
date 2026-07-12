extends Node

const SAVE_PATH := "user://wordwitch_profile.json"
const VERSION := 3
const MAX_RUN_HISTORY := 10
const UnlockDatabaseScript = preload("res://scripts/unlock_database.gd")

var tutorial_completed: bool = false
var total_runs: int = 0
var victories: int = 0
var highest_chapter: int = 1
var arcane_ink: int = 0
var unlocks: Array[String] = []
var latest_unlock_key: String = ""
var run_history: Array[Dictionary] = []

func _ready() -> void:
	if not load_profile():
		unlocks = UnlockDatabaseScript.get_default_unlocks()

func record_run_end(victory: bool, chapter: int = 1) -> void:
	total_runs += 1
	if victory:
		victories += 1
		arcane_ink += 25
		highest_chapter = max(highest_chapter, chapter)
		unlock(UnlockDatabaseScript.make_key(UnlockDatabaseScript.TYPE_CHAPTER, chapter + 1))
		for entry in UnlockDatabaseScript.get_entries_by_type(UnlockDatabaseScript.TYPE_RELIC):
			var condition: Dictionary = entry.get("unlock_condition", {})
			if str(condition.get("kind", "")) == "chapter_clear" and int(condition.get("chapter", -1)) <= chapter:
				unlock(str(entry.get("key", "")))
	else:
		arcane_ink += 5
	_append_run_history(victory, chapter)
	_unlock_progress_features()
	save_profile()

func mark_tutorial_completed() -> void:
	if tutorial_completed:
		return
	tutorial_completed = true
	arcane_ink += 5
	save_profile()

func unlock(key: String) -> bool:
	if not UnlockDatabaseScript.has_entry(key) or unlocks.has(key):
		return false
	unlocks.append(key)
	unlocks.sort()
	latest_unlock_key = key
	return true

func is_unlocked(key: String) -> bool:
	return unlocks.has(key)

func is_relic_unlocked(relic_id: String) -> bool:
	return is_unlocked(UnlockDatabaseScript.make_key(UnlockDatabaseScript.TYPE_RELIC, relic_id))

func is_chapter_unlocked(chapter: int) -> bool:
	return is_unlocked(UnlockDatabaseScript.make_key(UnlockDatabaseScript.TYPE_CHAPTER, chapter))

func is_feature_unlocked(feature_id: String) -> bool:
	return is_unlocked(UnlockDatabaseScript.make_key(UnlockDatabaseScript.TYPE_FEATURE, feature_id))

func has_entitlement(entitlement_id: String) -> bool:
	return is_unlocked(UnlockDatabaseScript.make_key(UnlockDatabaseScript.TYPE_ENTITLEMENT, entitlement_id))

func get_unlocked_content_ids(entry_type: String) -> Array:
	return UnlockDatabaseScript.keys_to_content_ids(unlocks, entry_type)

func progress_summary() -> String:
	return "RUNS %d  •  WINS %d  •  ARCANE INK %d" % [total_runs, victories, arcane_ink]

func completion_percent() -> int:
	var eligible := 0
	var unlocked := 0
	for entry_type in [UnlockDatabaseScript.TYPE_RELIC, UnlockDatabaseScript.TYPE_CHAPTER, UnlockDatabaseScript.TYPE_FEATURE]:
		for entry in UnlockDatabaseScript.get_entries_by_type(entry_type):
			eligible += 1
			if is_unlocked(str(entry.get("key", ""))):
				unlocked += 1
	if eligible == 0:
		return 0
	return int(round(float(unlocked) * 100.0 / float(eligible)))

func latest_unlock_name() -> String:
	if latest_unlock_key.is_empty():
		return "None yet"
	var entry := UnlockDatabaseScript.get_entry(latest_unlock_key)
	return str(entry.get("name", "Unknown Unlock"))

func serialize() -> Dictionary:
	return {
		"version": VERSION,
		"tutorial_completed": tutorial_completed,
		"total_runs": total_runs,
		"victories": victories,
		"highest_chapter": highest_chapter,
		"arcane_ink": arcane_ink,
		"unlocks": unlocks.duplicate(),
		"latest_unlock_key": latest_unlock_key,
		"run_history": run_history.duplicate(true)
	}

func deserialize(payload: Dictionary) -> bool:
	var version := int(payload.get("version", -1))
	if version == 1:
		return _deserialize_v1(payload)
	if version == 2:
		return _deserialize_v2(payload)
	if version != VERSION:
		return false
	_apply_common_fields(payload)
	unlocks = UnlockDatabaseScript.normalize_unlocks(payload.get("unlocks", []))
	latest_unlock_key = _normalize_latest_unlock(str(payload.get("latest_unlock_key", "")))
	run_history = _normalize_run_history(payload.get("run_history", []))
	_unlock_progress_features(false)
	return true

func save_profile() -> bool:
	var file := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if file == null:
		push_error("Unable to open Wordwitch profile for writing.")
		return false
	file.store_string(JSON.stringify(serialize()))
	file.close()
	return true

func load_profile() -> bool:
	if not FileAccess.file_exists(SAVE_PATH):
		return false
	var file := FileAccess.open(SAVE_PATH, FileAccess.READ)
	if file == null:
		return false
	var json := JSON.new()
	var error := json.parse(file.get_as_text())
	file.close()
	if error != OK or not json.data is Dictionary:
		return false
	var loaded := deserialize(json.data)
	if loaded and int(json.data.get("version", -1)) != VERSION:
		save_profile()
	return loaded

func reset_profile() -> void:
	tutorial_completed = false
	total_runs = 0
	victories = 0
	highest_chapter = 1
	arcane_ink = 0
	unlocks = UnlockDatabaseScript.get_default_unlocks()
	latest_unlock_key = ""
	run_history.clear()
	if FileAccess.file_exists(SAVE_PATH):
		DirAccess.remove_absolute(SAVE_PATH)

func _deserialize_v1(payload: Dictionary) -> bool:
	_apply_common_fields(payload)
	unlocks = UnlockDatabaseScript.legacy_to_keys(
		payload.get("unlocked_relics", ["tiny-titan"]),
		payload.get("unlocked_chapters", [1])
	)
	latest_unlock_key = ""
	run_history.clear()
	_unlock_progress_features(false)
	latest_unlock_key = ""
	return true

func _deserialize_v2(payload: Dictionary) -> bool:
	_apply_common_fields(payload)
	unlocks = UnlockDatabaseScript.normalize_unlocks(payload.get("unlocks", []))
	latest_unlock_key = ""
	run_history.clear()
	_unlock_progress_features(false)
	latest_unlock_key = ""
	return true

func _apply_common_fields(payload: Dictionary) -> void:
	tutorial_completed = bool(payload.get("tutorial_completed", false))
	total_runs = max(0, int(payload.get("total_runs", 0)))
	victories = clampi(int(payload.get("victories", 0)), 0, total_runs)
	highest_chapter = max(1, int(payload.get("highest_chapter", 1)))
	arcane_ink = max(0, int(payload.get("arcane_ink", 0)))

func _unlock_progress_features(track_latest: bool = true) -> void:
	var previous_latest := latest_unlock_key
	for entry in UnlockDatabaseScript.get_entries_by_type(UnlockDatabaseScript.TYPE_FEATURE):
		var condition: Dictionary = entry.get("unlock_condition", {})
		if str(condition.get("kind", "")) == "runs_completed" and total_runs >= int(condition.get("count", 0)):
			unlock(str(entry.get("key", "")))
	if not track_latest:
		latest_unlock_key = previous_latest

func _append_run_history(victory: bool, chapter: int) -> void:
	run_history.push_front({
		"victory": victory,
		"chapter": max(1, chapter),
		"run_number": total_runs,
		"ink_awarded": 25 if victory else 5
	})
	if run_history.size() > MAX_RUN_HISTORY:
		run_history.resize(MAX_RUN_HISTORY)

func _normalize_latest_unlock(key: String) -> String:
	return key if UnlockDatabaseScript.has_entry(key) and unlocks.has(key) else ""

func _normalize_run_history(raw_history: Array) -> Array[Dictionary]:
	var normalized: Array[Dictionary] = []
	for raw_entry in raw_history:
		if not raw_entry is Dictionary:
			continue
		normalized.append({
			"victory": bool(raw_entry.get("victory", false)),
			"chapter": max(1, int(raw_entry.get("chapter", 1))),
			"run_number": max(1, int(raw_entry.get("run_number", 1))),
			"ink_awarded": max(0, int(raw_entry.get("ink_awarded", 0)))
		})
		if normalized.size() >= MAX_RUN_HISTORY:
			break
	return normalized
