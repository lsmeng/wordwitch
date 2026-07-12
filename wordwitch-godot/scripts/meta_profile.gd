extends Node

const SAVE_PATH := "user://wordwitch_profile.json"
const VERSION := 1

var tutorial_completed: bool = false
var total_runs: int = 0
var victories: int = 0
var highest_chapter: int = 1
var arcane_ink: int = 0
var unlocked_relics: Array[String] = ["tiny-titan"]
var unlocked_chapters: Array[int] = [1]

func _ready() -> void:
	load_profile()

func record_run_end(victory: bool, chapter: int = 1) -> void:
	total_runs += 1
	if victory:
		victories += 1
		arcane_ink += 25
		highest_chapter = max(highest_chapter, chapter)
		_unlock_chapter(chapter + 1)
		_unlock_relic("long-tail")
	else:
		arcane_ink += 5
	save_profile()

func mark_tutorial_completed() -> void:
	if tutorial_completed:
		return
	tutorial_completed = true
	arcane_ink += 5
	save_profile()

func is_relic_unlocked(relic_id: String) -> bool:
	return unlocked_relics.has(relic_id)

func is_chapter_unlocked(chapter: int) -> bool:
	return unlocked_chapters.has(chapter)

func progress_summary() -> String:
	return "RUNS %d  •  WINS %d  •  ARCANE INK %d" % [total_runs, victories, arcane_ink]

func serialize() -> Dictionary:
	return {
		"version": VERSION,
		"tutorial_completed": tutorial_completed,
		"total_runs": total_runs,
		"victories": victories,
		"highest_chapter": highest_chapter,
		"arcane_ink": arcane_ink,
		"unlocked_relics": unlocked_relics.duplicate(),
		"unlocked_chapters": unlocked_chapters.duplicate()
	}

func deserialize(payload: Dictionary) -> bool:
	if int(payload.get("version", -1)) != VERSION:
		return false
	tutorial_completed = bool(payload.get("tutorial_completed", false))
	total_runs = max(0, int(payload.get("total_runs", 0)))
	victories = clampi(int(payload.get("victories", 0)), 0, total_runs)
	highest_chapter = max(1, int(payload.get("highest_chapter", 1)))
	arcane_ink = max(0, int(payload.get("arcane_ink", 0)))
	unlocked_relics.clear()
	for relic_id in payload.get("unlocked_relics", ["tiny-titan"]):
		unlocked_relics.append(str(relic_id))
	if not unlocked_relics.has("tiny-titan"):
		unlocked_relics.append("tiny-titan")
	unlocked_chapters.clear()
	for chapter in payload.get("unlocked_chapters", [1]):
		unlocked_chapters.append(int(chapter))
	if not unlocked_chapters.has(1):
		unlocked_chapters.append(1)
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
	return deserialize(json.data)

func reset_profile() -> void:
	tutorial_completed = false
	total_runs = 0
	victories = 0
	highest_chapter = 1
	arcane_ink = 0
	unlocked_relics = ["tiny-titan"]
	unlocked_chapters = [1]
	if FileAccess.file_exists(SAVE_PATH):
		DirAccess.remove_absolute(SAVE_PATH)

func _unlock_relic(relic_id: String) -> void:
	if not unlocked_relics.has(relic_id):
		unlocked_relics.append(relic_id)

func _unlock_chapter(chapter: int) -> void:
	if chapter > 0 and not unlocked_chapters.has(chapter):
		unlocked_chapters.append(chapter)
