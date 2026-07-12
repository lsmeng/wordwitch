extends Control

@onready var continue_button: Button = %ContinueButton
@onready var new_run_button: Button = %NewRunButton
@onready var progress_label: Label = %ProgressLabel
@onready var chapter_label: Label = %ChapterLabel
@onready var relics_label: Label = %RelicsLabel
@onready var save_label: Label = %SaveLabel

func _ready() -> void:
	continue_button.pressed.connect(_continue_run)
	new_run_button.pressed.connect(_new_run)
	_refresh()

func _refresh() -> void:
	progress_label.text = MetaProfile.progress_summary()
	chapter_label.text = "CHAPTER I — THE FORBIDDEN INDEX\n%s" % ("CLEARED" if MetaProfile.victories > 0 else "AWAITING YOUR FIRST VICTORY")
	var unlocked_names: Array[String] = []
	for relic_id in MetaProfile.unlocked_relics:
		unlocked_names.append(str(relic_id).replace("-", " ").capitalize())
	relics_label.text = "UNLOCKED RELICS\n" + ", ".join(unlocked_names)
	continue_button.disabled = RunSession.run_data == null
	save_label.text = "AUTOSAVE READY" if RunSession.run_data != null else "NO ACTIVE SAVE"

func _continue_run() -> void:
	get_tree().change_scene_to_file("res://scenes/map/map_scene.tscn")

func _new_run() -> void:
	RunSession.reset_run()
	get_tree().change_scene_to_file("res://scenes/map/map_scene.tscn")
