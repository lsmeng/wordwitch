extends Control

var run_data: RefCounted
var run_manager: RefCounted
var node_buttons: Dictionary = {}

@onready var safe_area: MarginContainer = $SafeArea
@onready var board: Control = $SafeArea/Board
@onready var gold_label: Label = $SafeArea/Board/Header/GoldLabel
@onready var hp_label: Label = $SafeArea/Board/Header/HPLabel
@onready var status_label: Label = $SafeArea/Board/StatusPanel/StatusLabel
@onready var node_root: Control = $SafeArea/Board/NodeRoot

func _ready() -> void:
	MobileLayout.apply_safe_area(safe_area)
	RunSession.ensure_run()
	run_data = RunSession.run_data
	run_manager = RunSession.run_manager
	_recover_invalid_map_state()
	_build_settings_button()
	_build_summary_button()
	_build_map_nodes()
	_refresh_map()
	get_viewport().size_changed.connect(_on_viewport_size_changed)
	call_deferred("_layout_map_nodes")
	queue_redraw()

func _draw() -> void:
	for node_id in run_data.map_topology:
		var from_button: Button = node_buttons.get(node_id)
		if from_button == null:
			continue
		for next_id in run_data.map_topology[node_id].get("next", []):
			var to_button: Button = node_buttons.get(str(next_id))
			if to_button == null:
				continue
			var from := from_button.position + from_button.size * 0.5 + node_root.position
			var to := to_button.position + to_button.size * 0.5 + node_root.position
			draw_dashed_line(from, to, Color("#7d5a2a"), 5.0, 12.0)

func _build_settings_button() -> void:
	var button := Button.new()
	button.text = "⚙"
	button.tooltip_text = "Settings"
	button.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	button.position = Vector2(-72, 8)
	button.size = Vector2(64, 56)
	button.add_theme_font_size_override("font_size", 26)
	button.pressed.connect(func() -> void: get_tree().change_scene_to_file("res://scenes/settings/settings_scene.tscn"))
	board.add_child(button)

func _build_summary_button() -> void:
	var button := Button.new()
	button.text = "RELICS"
	button.tooltip_text = "Build Summary"
	button.position = Vector2(8, 8)
	button.size = Vector2(120, 56)
	button.add_theme_font_size_override("font_size", 16)
	button.pressed.connect(func() -> void: get_tree().change_scene_to_file("res://scenes/build_summary/build_summary_scene.tscn"))
	board.add_child(button)

func _build_map_nodes() -> void:
	var ordered_ids: Array = run_data.map_topology.keys()
	ordered_ids.sort_custom(func(a: String, b: String) -> bool: return int(a) < int(b))
	for node_id in ordered_ids:
		var info: Dictionary = run_data.map_topology[node_id]
		var button := Button.new()
		button.name = "Node%s" % node_id
		button.size = Vector2(170, 92)
		button.text = _node_label(str(info.get("type", "unknown")))
		button.add_theme_font_size_override("font_size", 20)
		button.pressed.connect(_on_node_pressed.bind(int(node_id)))
		_apply_node_style(button, str(info.get("type", "unknown")))
		node_root.add_child(button)
		node_buttons[node_id] = button
	_layout_map_nodes()

func _on_node_pressed(node_id: int) -> void:
	if node_id == run_data.current_node_id:
		var current_type := str(run_data.map_topology[str(node_id)].get("type", "unknown"))
		if current_type in ["combat", "elite", "boss"] and RunSession.active_combat != null:
			status_label.text = "Reopening the sealed combat..."
			await get_tree().create_timer(0.15).timeout
			get_tree().change_scene_to_file("res://scenes/combat/combat_scene.tscn")
			return
		status_label.text = "You are already here."
		return
	if not run_manager.move_to_node(node_id):
		status_label.text = "That route is not yet reachable."
		_play_reject(node_buttons[str(node_id)])
		return
	RunSession.save_run()
	_refresh_map()
	match run_data.run_state:
		"COMBAT_ENCOUNTER":
			RunSession.begin_current_combat()
			status_label.text = "The press opens. Entering combat..."
			await get_tree().create_timer(0.25).timeout
			get_tree().change_scene_to_file("res://scenes/combat/combat_scene.tscn")
		"SHOP_ENCOUNTER":
			status_label.text = "A brass merchant waits behind the stacks."
			await get_tree().create_timer(0.2).timeout
			get_tree().change_scene_to_file("res://scenes/shop/shop_scene.tscn")
		"EVENT_ENCOUNTER":
			status_label.text = "A sealed folio whispers your name."
			await get_tree().create_timer(0.2).timeout
			get_tree().change_scene_to_file("res://scenes/event/event_scene.tscn")
		_:
			status_label.text = "The path continues."

func _recover_invalid_map_state() -> void:
	var current_key := str(run_data.current_node_id)
	var current_info: Dictionary = run_data.map_topology.get(current_key, {})
	if run_data.map_topology.is_empty() or current_info.is_empty():
		run_manager.initialize_run(int(run_data.run_seed))
		RunSession.save_run()
		return
	if run_data.current_node_id == 0 and run_data.get_next_available_nodes().is_empty():
		run_manager.initialize_run(int(run_data.run_seed))
		RunSession.save_run()

func _on_viewport_size_changed() -> void:
	call_deferred("_layout_map_nodes")

func _layout_map_nodes() -> void:
	if node_root == null or node_buttons.is_empty():
		return
	var available := node_root.size
	if available.x < 100.0 or available.y < 100.0:
		available = get_viewport_rect().size - Vector2(80, 220)
	var design := {
		"0": Vector2(0.50, 0.86),
		"1": Vector2(0.28, 0.70),
		"2": Vector2(0.72, 0.70),
		"3": Vector2(0.18, 0.52),
		"4": Vector2(0.50, 0.52),
		"5": Vector2(0.82, 0.52),
		"6": Vector2(0.32, 0.33),
		"7": Vector2(0.68, 0.33),
		"8": Vector2(0.50, 0.13)
	}
	var button_size := Vector2(clampf(available.x * 0.24, 150.0, 220.0), clampf(available.y * 0.085, 76.0, 104.0))
	for node_id in node_buttons:
		var button: Button = node_buttons[node_id]
		var normalized: Vector2 = design.get(str(node_id), Vector2(0.5, 0.5))
		button.size = button_size
		button.position = Vector2(available.x * normalized.x, available.y * normalized.y) - button_size * 0.5
	queue_redraw()

func _refresh_map() -> void:
	gold_label.text = "GOLD  %d" % int(run_data.gold)
	hp_label.text = "LIFE  %d / %d" % [int(run_data.current_hp), int(run_data.max_hp)]
	var reachable: Array = run_data.get_next_available_nodes()
	for node_id in node_buttons:
		var button: Button = node_buttons[node_id]
		var id_int := int(node_id)
		var is_current: bool = id_int == int(run_data.current_node_id)
		var is_reachable: bool = _array_has_int(reachable, id_int)
		button.disabled = not is_current and not is_reachable
		button.modulate = Color.WHITE if not button.disabled else Color(0.62, 0.58, 0.54, 0.82)
		if is_current:
			button.text = "◆  " + _node_label(str(run_data.map_topology[node_id].get("type", "unknown")))
		elif is_reachable:
			button.text = "▶  " + _node_label(str(run_data.map_topology[node_id].get("type", "unknown")))
		else:
			button.text = _node_label(str(run_data.map_topology[node_id].get("type", "unknown")))
	status_label.text = "Choose a glowing ▶ node to continue."
	queue_redraw()

func _array_has_int(values: Array, target: int) -> bool:
	for value in values:
		if int(value) == target:
			return true
	return false

func _node_label(node_type: String) -> String:
	match node_type:
		"start":
			return "START"
		"combat":
			return "⚔  COMBAT"
		"elite":
			return "♛  ELITE"
		"shop":
			return "¤  SHOP"
		"event":
			return "✦  EVENT"
		"boss":
			return "☠  BOSS"
		_:
			return node_type.to_upper()

func _apply_node_style(button: Button, node_type: String) -> void:
	var style := StyleBoxFlat.new()
	style.bg_color = Color("#2a211b")
	if node_type == "boss":
		style.border_color = Color("#a83f3f")
	elif node_type == "elite":
		style.border_color = Color("#8f5fb0")
	else:
		style.border_color = Color("#b88935")
	style.set_border_width_all(4)
	style.set_corner_radius_all(18)
	style.shadow_color = Color(0, 0, 0, 0.55)
	style.shadow_size = 10
	style.shadow_offset = Vector2(0, 6)
	button.add_theme_stylebox_override("normal", style)
	button.add_theme_stylebox_override("hover", style.duplicate())
	button.add_theme_stylebox_override("pressed", style.duplicate())
	button.add_theme_color_override("font_color", Color("#e4c98a"))

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_GO_BACK_REQUEST:
		RunSession.save_run()

func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("ui_cancel"):
		RunSession.save_run()
		get_viewport().set_input_as_handled()

func _play_reject(button: Button) -> void:
	var origin := button.position
	var tween := create_tween()
	for offset in [Vector2(-8, 0), Vector2(8, 0), Vector2(-5, 0), Vector2.ZERO]:
		tween.tween_property(button, "position", origin + offset, 0.04)
