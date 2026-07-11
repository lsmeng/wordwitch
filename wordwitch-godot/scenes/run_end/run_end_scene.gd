extends Control

const RelicCatalogScript = preload("res://scripts/relic_catalog.gd")

@onready var safe_area: MarginContainer = $SafeArea
@onready var title_label: Label = $SafeArea/MainColumn/Title
@onready var summary_label: Label = $SafeArea/MainColumn/Summary
@onready var restart_button: Button = $SafeArea/MainColumn/RestartButton

func _ready() -> void:
	MobileLayout.apply_safe_area(safe_area)
	RunSession.ensure_run()
	var won := str(RunSession.run_data.run_state) == "RUN_WON"
	title_label.text = "CHAPTER SEALED" if won else "THE PRESS FALLS SILENT"
	summary_label.text = "Life %d / %d\nGold %d\n\n%s" % [
		int(RunSession.run_data.current_hp),
		int(RunSession.run_data.max_hp),
		int(RunSession.run_data.gold),
		_build_relic_summary()
	]
	restart_button.text = "BEGIN A NEW RUN"
	restart_button.pressed.connect(_restart)

func _build_relic_summary() -> String:
	if RunSession.run_data.global_relics.is_empty():
		return "RELICS\nNone bound"
	var lines: Array[String] = ["RELICS"]
	for relic_id in RunSession.run_data.global_relics:
		var relic := RelicCatalogScript.get_data(str(relic_id))
		lines.append("%s  %s — %s" % [str(relic.sigil), str(relic.name_upper), str(relic.effect)])
	return "\n".join(lines)

func _restart() -> void:
	RunSession.reset_run()
	get_tree().change_scene_to_file("res://scenes/map/map_scene.tscn")
