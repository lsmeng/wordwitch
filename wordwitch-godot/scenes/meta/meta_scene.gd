extends Control

const UnlockDatabaseScript = preload("res://scripts/unlock_database.gd")

@onready var main_panel: Control = %MainPanel
@onready var detail_panel: Control = %DetailPanel
@onready var continue_button: Button = %ContinueButton
@onready var new_run_button: Button = %NewRunButton
@onready var collection_button: Button = %CollectionButton
@onready var progress_button: Button = %ProgressButton
@onready var settings_button: Button = %SettingsButton
@onready var back_button: Button = %BackButton
@onready var progress_label: Label = %ProgressLabel
@onready var completion_label: Label = %CompletionLabel
@onready var chapter_label: Label = %ChapterLabel
@onready var latest_unlock_label: Label = %LatestUnlockLabel
@onready var save_label: Label = %SaveLabel
@onready var detail_title: Label = %DetailTitle
@onready var detail_body: Label = %DetailBody

func _ready() -> void:
	continue_button.pressed.connect(_continue_run)
	new_run_button.pressed.connect(_new_run)
	collection_button.pressed.connect(_show_collection)
	progress_button.pressed.connect(_show_progress)
	settings_button.pressed.connect(_open_settings)
	back_button.pressed.connect(_show_main)
	_refresh()
	_show_main()

func _refresh() -> void:
	progress_label.text = MetaProfile.progress_summary()
	completion_label.text = "%d%% COMPLETE" % MetaProfile.completion_percent()
	chapter_label.text = _chapter_summary()
	latest_unlock_label.text = "LATEST UNLOCK\n%s" % MetaProfile.latest_unlock_name().to_upper()
	continue_button.disabled = RunSession.run_data == null
	save_label.text = "AUTOSAVE READY" if RunSession.run_data != null else "NO ACTIVE SAVE"

func _chapter_summary() -> String:
	var chapter_one_status := "CLEARED" if MetaProfile.victories > 0 else "AWAITING YOUR FIRST VICTORY"
	var chapter_two_status := "UNLOCKED" if MetaProfile.is_chapter_unlocked(2) else "LOCKED"
	return "CHAPTER I — THE FORBIDDEN INDEX\n%s\n\nCHAPTER II — THE HOLLOW LEXICON\n%s" % [chapter_one_status, chapter_two_status]

func _show_main() -> void:
	main_panel.visible = true
	detail_panel.visible = false

func _show_collection() -> void:
	var lines: Array[String] = []
	for entry in UnlockDatabaseScript.get_entries_by_type(UnlockDatabaseScript.TYPE_RELIC):
		var key := str(entry.get("key", ""))
		var marker := "◆" if MetaProfile.is_unlocked(key) else "◇"
		var status := "UNLOCKED" if MetaProfile.is_unlocked(key) else "LOCKED"
		lines.append("%s  %s  —  %s" % [marker, str(entry.get("name", "Unknown")).to_upper(), status])
	detail_title.text = "RELIC COLLECTION"
	detail_body.text = "\n".join(lines) + "\n\nA complete illustrated archive arrives in Milestone 5."
	main_panel.visible = false
	detail_panel.visible = true

func _show_progress() -> void:
	var history_lines: Array[String] = []
	for entry in MetaProfile.run_history:
		var result := "VICTORY" if bool(entry.get("victory", false)) else "DEFEAT"
		history_lines.append("RUN %d  •  CHAPTER %d  •  %s  •  +%d INK" % [
			int(entry.get("run_number", 0)),
			int(entry.get("chapter", 1)),
			result,
			int(entry.get("ink_awarded", 0))
		])
	if history_lines.is_empty():
		history_lines.append("No completed runs yet.")
	detail_title.text = "PROGRESS ARCHIVE"
	detail_body.text = "%d%% COMPLETE\nHIGHEST CHAPTER: %d\nLATEST UNLOCK: %s\n\nRECENT RUNS\n%s" % [
		MetaProfile.completion_percent(),
		MetaProfile.highest_chapter,
		MetaProfile.latest_unlock_name(),
		"\n".join(history_lines)
	]
	main_panel.visible = false
	detail_panel.visible = true

func _continue_run() -> void:
	get_tree().change_scene_to_file("res://scenes/map/map_scene.tscn")

func _new_run() -> void:
	RunSession.reset_run()
	get_tree().change_scene_to_file("res://scenes/map/map_scene.tscn")

func _open_settings() -> void:
	get_tree().change_scene_to_file("res://scenes/settings/settings_scene.tscn")
