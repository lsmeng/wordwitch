extends Control

const RelicCatalogScript = preload("res://scripts/relic_catalog.gd")

@onready var safe_area: MarginContainer = $SafeArea
@onready var stats_label: Label = $SafeArea/MainColumn/StatsPanel/StatsLabel
@onready var relic_list: VBoxContainer = $SafeArea/MainColumn/RelicPanel/RelicMargin/RelicList
@onready var upgrade_label: Label = $SafeArea/MainColumn/UpgradePanel/UpgradeLabel
@onready var back_button: Button = $SafeArea/MainColumn/BackButton

func _ready() -> void:
	MobileLayout.apply_safe_area(safe_area)
	RunSession.ensure_run()
	back_button.pressed.connect(_return_to_map)
	stats_label.text = "LIFE  %d / %d     GOLD  %d\nCHAPTER NODE  %d" % [
		int(RunSession.run_data.current_hp),
		int(RunSession.run_data.max_hp),
		int(RunSession.run_data.gold),
		int(RunSession.run_data.current_node_id)
	]
	_build_relics()
	upgrade_label.text = _upgrade_summary()

func _build_relics() -> void:
	for child in relic_list.get_children():
		child.queue_free()
	if RunSession.run_data.global_relics.is_empty():
		var empty := Label.new()
		empty.text = "No relics are bound to this press."
		empty.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		empty.add_theme_font_size_override("font_size", 20)
		relic_list.add_child(empty)
		return
	for relic_id in RunSession.run_data.global_relics:
		var relic := RelicCatalogScript.get_data(str(relic_id))
		var card := Label.new()
		card.text = "%s   %s   [%s]\n%s" % [
			str(relic.sigil),
			str(relic.name_upper),
			str(relic.rarity).to_upper(),
			str(relic.effect)
		]
		card.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		card.custom_minimum_size = Vector2(0, 104)
		card.add_theme_font_size_override("font_size", 20)
		card.add_theme_color_override("font_color", Color(str(relic.accent)))
		relic_list.add_child(card)

func _upgrade_summary() -> String:
	var permanent_bonus := 0
	for entry in RunSession.run_data.global_deck:
		if entry is Dictionary:
			permanent_bonus += int(entry.get("bonusScore", 0))
	if permanent_bonus <= 0:
		return "LETTERPRESS ENGRAVING\nNo permanent chip engraving."
	return "LETTERPRESS ENGRAVING\n+%d permanent chip%s applied to the starting press." % [permanent_bonus, "s" if permanent_bonus != 1 else ""]

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_GO_BACK_REQUEST:
		_return_to_map()

func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("ui_cancel"):
		_return_to_map()
		get_viewport().set_input_as_handled()

func _return_to_map() -> void:
	get_tree().change_scene_to_file("res://scenes/map/map_scene.tscn")
