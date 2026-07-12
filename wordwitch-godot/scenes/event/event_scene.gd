extends Control

const EventCatalogScript = preload("res://scripts/event_catalog.gd")

var choice_made := false
var event_id := "sealed_folio"

@onready var safe_area: MarginContainer = $SafeArea
@onready var hp_label: Label = $SafeArea/MainColumn/Header/HPLabel
@onready var gold_label: Label = $SafeArea/MainColumn/Header/GoldLabel
@onready var story_label: Label = $SafeArea/MainColumn/StoryPanel/StoryMargin/StoryLabel
@onready var choices: VBoxContainer = $SafeArea/MainColumn/ChoicePanel/ChoiceMargin/Choices
@onready var continue_button: Button = $SafeArea/MainColumn/ContinueButton

func _ready() -> void:
	MobileLayout.apply_safe_area(safe_area)
	RunSession.ensure_run()
	continue_button.pressed.connect(_continue_to_map)
	continue_button.disabled = true
	_refresh_header()
	var node: Dictionary = RunSession.run_data.map_topology.get(str(RunSession.run_data.current_node_id), {})
	event_id = str(node.get("event_id", "sealed_folio"))
	_build_choices()

func _build_choices() -> void:
	var event_data := EventCatalogScript.get_event(event_id)
	story_label.text = str(event_data.get("story", "A sealed page waits."))
	for choice in event_data.get("choices", []):
		_add_choice(str(choice.get("title", "CHOOSE")), str(choice.get("effect", "")), str(choice.get("id", "")))

func _add_choice(title: String, effect: String, choice_id: String) -> void:
	var button := Button.new()
	button.custom_minimum_size = Vector2(0, 108)
	button.text = "%s\n%s" % [title, effect]
	button.alignment = HORIZONTAL_ALIGNMENT_LEFT
	button.add_theme_font_size_override("font_size", 19)
	button.add_theme_color_override("font_color", Color("#ead29a"))
	var style := StyleBoxFlat.new()
	style.bg_color = Color("#241b20")
	style.border_color = Color("#8e5b74")
	style.set_border_width_all(3)
	style.set_corner_radius_all(12)
	style.content_margin_left = 22
	style.shadow_color = Color(0, 0, 0, 0.45)
	style.shadow_size = 8
	button.add_theme_stylebox_override("normal", style)
	button.add_theme_stylebox_override("hover", style.duplicate())
	button.add_theme_stylebox_override("pressed", style.duplicate())
	button.pressed.connect(_choose.bind(choice_id))
	choices.add_child(button)

func _choose(choice_id: String) -> void:
	if choice_made:
		return
	var result: Dictionary = RunSession.apply_event_choice(choice_id, event_id)
	story_label.text = str(result.get("message", "The folio closes."))
	if not bool(result.get("accepted", false)):
		_shake_choices()
		return
	choice_made = true
	for child in choices.get_children():
		if child is Button:
			child.disabled = true
	continue_button.disabled = false
	_refresh_header()

func _refresh_header() -> void:
	hp_label.text = "LIFE  %d / %d" % [int(RunSession.run_data.current_hp), int(RunSession.run_data.max_hp)]
	gold_label.text = "GOLD  %d" % int(RunSession.run_data.gold)

func _shake_choices() -> void:
	var origin := choices.position
	var tween := create_tween()
	for offset in [Vector2(-8, 0), Vector2(8, 0), Vector2(-4, 0), Vector2.ZERO]:
		tween.tween_property(choices, "position", origin + offset, 0.04)

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_GO_BACK_REQUEST:
		_continue_to_map()

func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("ui_cancel"):
		_continue_to_map()
		get_viewport().set_input_as_handled()

func _continue_to_map() -> void:
	RunSession.finish_non_combat_encounter()
	get_tree().change_scene_to_file("res://scenes/map/map_scene.tscn")
