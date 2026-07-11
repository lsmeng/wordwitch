extends Control

const CombatStateMachineScript = preload("res://scripts/combat_state_machine.gd")
const LetterTileScript = preload("res://scenes/combat/letter_tile.gd")
const RelicCatalogScript = preload("res://scripts/relic_catalog.gd")

var fsm: RefCounted
var data: RefCounted
var selected_indices: Array[int] = []
var tile_nodes: Array[Control] = []
var input_locked := false
var pause_overlay: Control
var pause_was_locked := false
var drag_selecting := false
var transition_overlay: ColorRect
var boss_overlay: ColorRect
var boss_rule_label: Label
var previous_restrictions: Dictionary = {}
var last_intent_signature := ""
var last_hand_signature := ""
var relic_tooltip: Control

@onready var safe_area: MarginContainer = $SafeArea
@onready var enemy_area: Control = $SafeArea/MainColumn/EnemyPanel
@onready var player_area: Control = $SafeArea/MainColumn/PlayerPanel
@onready var enemy_name_label: Label = $SafeArea/MainColumn/EnemyPanel/EnemyColumn/EnemyName
@onready var enemy_glyph: Label = $SafeArea/MainColumn/EnemyPanel/EnemyColumn/EnemyGlyph
@onready var enemy_hp_bar: ProgressBar = $SafeArea/MainColumn/EnemyPanel/EnemyColumn/EnemyHPBar
@onready var enemy_hp_label: Label = $SafeArea/MainColumn/EnemyPanel/EnemyColumn/EnemyHPLabel
@onready var intent_label: Label = $SafeArea/MainColumn/EnemyPanel/EnemyColumn/IntentLabel
@onready var player_hp_bar: ProgressBar = $SafeArea/MainColumn/PlayerPanel/PlayerColumn/PlayerHPBar
@onready var player_hp_label: Label = $SafeArea/MainColumn/PlayerPanel/PlayerColumn/PlayerHPLabel
@onready var resource_label: Label = $SafeArea/MainColumn/PlayerPanel/PlayerColumn/ResourceLabel
@onready var relic_label: Label = $SafeArea/MainColumn/RelicPanel/RelicLabel
@onready var slot_label: Label = $SafeArea/MainColumn/SpellPanel/SpellColumn/SlotLabel
@onready var hand_container: HBoxContainer = $SafeArea/MainColumn/HandPanel/HandMargin/HandContainer
@onready var cast_button: Button = $SafeArea/MainColumn/ActionRow/CastButton
@onready var end_turn_button: Button = $SafeArea/MainColumn/ActionRow/EndTurnButton
@onready var redraw_button: Button = $SafeArea/MainColumn/ActionRow/RedrawButton
@onready var status_label: Label = $SafeArea/MainColumn/StatusLabel
@onready var turn_label: Label = $SafeArea/MainColumn/TopRow/TurnLabel

func _ready() -> void:
	MobileLayout.apply_safe_area(safe_area)
	_build_combat()
	_build_pause_overlay()
	_build_transition_overlay()
	_build_boss_presentation()
	_build_relic_tooltip()
	cast_button.pressed.connect(_on_cast_pressed)
	end_turn_button.pressed.connect(_on_end_turn_pressed)
	redraw_button.pressed.connect(_on_redraw_pressed)
	if data.hand_state.is_empty():
		fsm.init_combat()
		fsm.start_turn()
	fsm.sort_hand()
	_update_ui()
	relic_label.mouse_filter = Control.MOUSE_FILTER_STOP
	relic_label.gui_input.connect(_on_relic_label_input)
	previous_restrictions = data.boss_restrictions.duplicate(true)
	if bool(data.is_boss) and not bool(data.boss_intro_seen):
		data.boss_intro_seen = true
		RunSession.save_run()
		await _play_boss_intro()

func _build_combat() -> void:
	data = RunSession.begin_current_combat()
	fsm = CombatStateMachineScript.new(data, int(data.combat_seed))

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_GO_BACK_REQUEST:
		_toggle_pause()

func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("ui_cancel"):
		_toggle_pause()
		get_viewport().set_input_as_handled()
		return
	if input_locked:
		return
	if event is InputEventScreenTouch:
		drag_selecting = event.pressed
	elif event is InputEventScreenDrag:
		drag_selecting = true
		_select_tile_at(event.position)
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		drag_selecting = event.pressed
	elif event is InputEventMouseMotion and drag_selecting:
		_select_tile_at(event.position)

func _build_transition_overlay() -> void:
	transition_overlay = ColorRect.new()
	transition_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	transition_overlay.color = Color(0.02, 0.012, 0.018, 0.0)
	transition_overlay.mouse_filter = Control.MOUSE_FILTER_IGNORE
	transition_overlay.z_index = 200
	add_child(transition_overlay)

func _build_boss_presentation() -> void:
	if not bool(data.is_boss):
		return
	boss_rule_label = Label.new()
	boss_rule_label.text = "RULE  %s — %s" % [str(data.boss_rule_name), str(data.boss_rule_text)]
	boss_rule_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	boss_rule_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	boss_rule_label.add_theme_font_size_override("font_size", 15)
	boss_rule_label.add_theme_color_override("font_color", Color("#e2a0a0"))
	$SafeArea/MainColumn/EnemyPanel/EnemyColumn.add_child(boss_rule_label)
	$SafeArea/MainColumn/EnemyPanel/EnemyColumn.move_child(boss_rule_label, 1)
	enemy_glyph.text = "§"
	enemy_glyph.add_theme_color_override("font_color", Color("#6d3248"))

func _play_boss_intro() -> void:
	input_locked = true
	boss_overlay = ColorRect.new()
	boss_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	boss_overlay.color = Color(0.025, 0.012, 0.02, 0.96)
	boss_overlay.mouse_filter = Control.MOUSE_FILTER_STOP
	boss_overlay.z_index = 160
	add_child(boss_overlay)
	var stack := VBoxContainer.new()
	stack.set_anchors_preset(Control.PRESET_CENTER)
	stack.position = Vector2(-290, -170)
	stack.size = Vector2(580, 340)
	stack.add_theme_constant_override("separation", 18)
	boss_overlay.add_child(stack)
	var crown := Label.new()
	crown.text = "✦  CHAPTER BOSS  ✦"
	crown.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	crown.add_theme_font_size_override("font_size", 20)
	crown.add_theme_color_override("font_color", Color("#c75f72"))
	stack.add_child(crown)
	var name := Label.new()
	name.text = str(data.enemy_name).to_upper()
	name.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	name.add_theme_font_size_override("font_size", 44)
	name.add_theme_color_override("font_color", Color("#e2c06f"))
	stack.add_child(name)
	var title := Label.new()
	title.text = str(data.boss_title)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	title.add_theme_font_size_override("font_size", 17)
	stack.add_child(title)
	var rule := Label.new()
	rule.text = "%s\n%s" % [str(data.boss_rule_name), str(data.boss_rule_text)]
	rule.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	rule.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	rule.add_theme_font_size_override("font_size", 22)
	rule.add_theme_color_override("font_color", Color("#e5a5aa"))
	stack.add_child(rule)
	if AppSettings.reduced_motion:
		await get_tree().create_timer(0.65).timeout
		boss_overlay.queue_free()
		boss_overlay = null
		input_locked = false
		return
	boss_overlay.modulate.a = 0.0
	stack.scale = Vector2(0.88, 0.88)
	stack.pivot_offset = stack.size * 0.5
	var tween := create_tween()
	tween.set_parallel(true)
	tween.tween_property(boss_overlay, "modulate:a", 1.0, 0.18)
	tween.tween_property(stack, "scale", Vector2.ONE, 0.42).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	await get_tree().create_timer(1.55).timeout
	var out := create_tween()
	out.tween_property(boss_overlay, "modulate:a", 0.0, 0.24)
	await out.finished
	boss_overlay.queue_free()
	boss_overlay = null
	input_locked = false

func _build_pause_overlay() -> void:
	pause_overlay = ColorRect.new()
	pause_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	pause_overlay.color = Color(0.025, 0.018, 0.028, 0.92)
	pause_overlay.mouse_filter = Control.MOUSE_FILTER_STOP
	pause_overlay.z_index = 100
	pause_overlay.visible = false
	add_child(pause_overlay)

	var panel := VBoxContainer.new()
	panel.set_anchors_preset(Control.PRESET_CENTER)
	panel.position = Vector2(-220, -180)
	panel.size = Vector2(440, 360)
	panel.add_theme_constant_override("separation", 18)
	pause_overlay.add_child(panel)

	var title := Label.new()
	title.text = "PRESS PAUSED"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 34)
	title.add_theme_color_override("font_color", Color("#e2c06f"))
	panel.add_child(title)

	var note := Label.new()
	note.text = "Your current combat is sealed and saved."
	note.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	note.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	note.add_theme_font_size_override("font_size", 18)
	panel.add_child(note)

	var resume := Button.new()
	resume.custom_minimum_size = Vector2(0, 64)
	resume.text = "RESUME"
	resume.pressed.connect(_toggle_pause)
	panel.add_child(resume)

	var map_button := Button.new()
	map_button.custom_minimum_size = Vector2(0, 64)
	map_button.text = "SAVE & RETURN TO MAP"
	map_button.pressed.connect(_return_to_map_from_pause)
	panel.add_child(map_button)

	var settings := Button.new()
	settings.custom_minimum_size = Vector2(0, 64)
	settings.text = "SETTINGS"
	settings.pressed.connect(func() -> void:
		RunSession.save_run()
		get_tree().change_scene_to_file("res://scenes/settings/settings_scene.tscn")
	)
	panel.add_child(settings)

func _toggle_pause() -> void:
	if pause_overlay == null:
		return
	var opening := not pause_overlay.visible
	pause_overlay.visible = opening
	if opening:
		pause_was_locked = input_locked
		input_locked = true
		RunSession.save_run()
		fsm.pause()
	else:
		input_locked = pause_was_locked
		fsm.resume()

func _return_to_map_from_pause() -> void:
	RunSession.save_run()
	get_tree().change_scene_to_file("res://scenes/map/map_scene.tscn")

func _select_tile_at(global_point: Vector2) -> void:
	for i in range(tile_nodes.size()):
		var tile: Control = tile_nodes[i]
		if tile == null or not is_instance_valid(tile):
			continue
		if Rect2(tile.global_position, tile.size).has_point(global_point) and not selected_indices.has(i):
			tile.set_selected(true)
			_on_tile_selection_changed(i, true)
			return

func _on_tile_selection_changed(index: int, is_selected: bool) -> void:
	if input_locked:
		return
	AppSettings.vibrate_light()
	if is_selected:
		if not selected_indices.has(index):
			selected_indices.append(index)
	else:
		selected_indices.erase(index)
	_update_spell_slot()
	_play_spell_tray_feedback()

func _on_cast_pressed() -> void:
	if input_locked or selected_indices.is_empty():
		status_label.text = "Select letter blocks to compose a spell."
		return
	input_locked = true
	var sorted_indices := selected_indices.duplicate()
	sorted_indices.sort()
	var word := ""
	for index in selected_indices:
		if index >= 0 and index < data.hand_state.size():
			word += str(data.hand_state[index].get("letter", ""))
	AppSettings.vibrate_cast()
	for index in selected_indices:
		if index >= 0 and index < tile_nodes.size():
			tile_nodes[index].play_cast(float(selected_indices.find(index)) * 0.035)
	await get_tree().create_timer(0.30).timeout
	var result: Dictionary = fsm.cast_spell(word, sorted_indices)
	if result.get("status", "rejected") == "rejected":
		var error_code := str(result.get("error", "UNKNOWN"))
		status_label.text = _boss_rejection_text(word) if error_code == "BOSS_RESTRICTION" else "The press rejects this spell: " + error_code
		if error_code == "BOSS_RESTRICTION":
			_play_rule_rejection()
	else:
		var damage := int(result.get("damage", 0))
		var breakdown: Dictionary = result.get("breakdown", {})
		status_label.text = "STAMPED “%s” — %.0f chips × %.2f = %d" % [word, float(breakdown.get("chips", damage)), float(breakdown.get("mult", 1.0)), damage]
		_play_relic_feedback(word)
		_play_stamp_vfx(word)
		_play_multiplier_feedback(breakdown)
		_play_enemy_impact()
		if bool(result.get("ward_broken", false)):
			_play_ward_break()
		AppSettings.vibrate_heavy()
		_spawn_damage_number(enemy_area, damage, Color("#f0c66a"))
	selected_indices.clear()
	fsm.sort_hand()
	_update_ui()
	if bool(result.get("enemy_dead", false)):
		await _finish_combat(true)
		return
	input_locked = false

func _on_end_turn_pressed() -> void:
	if input_locked:
		return
	selected_indices.clear()
	var hp_before: int = data.player_hp
	var ward_before: int = data.player_ward
	fsm.end_turn()
	var hp_lost: int = max(0, hp_before - int(data.player_hp))
	var ward_lost: int = max(0, ward_before - int(data.player_ward))
	status_label.text = "The enemy answers."
	_update_ui()
	_check_boss_rule_change()
	if hp_lost > 0 or ward_lost > 0:
		_play_player_impact()
		AppSettings.vibrate_enemy_hit()
		_spawn_damage_number(player_area, hp_lost if hp_lost > 0 else ward_lost, Color("#e56a62"))
	if data.is_player_dead():
		await _finish_combat(false)

func _on_redraw_pressed() -> void:
	if input_locked:
		return
	var indices: Array = selected_indices.duplicate()
	if indices.is_empty():
		for i in range(min(3, data.hand_state.size())):
			indices.append(i)
	indices.sort()
	var result: Dictionary = fsm.redraw_tiles(indices)
	status_label.text = "Redrew %d blocks." % int(result.get("drawn", 0)) if result.get("status") == "accepted" else "No redraws remain."
	selected_indices.clear()
	fsm.sort_hand()
	_update_ui()

func _update_spell_slot() -> void:
	var word := ""
	for index in selected_indices:
		if index >= 0 and index < data.hand_state.size():
			word += str(data.hand_state[index].get("letter", ""))
	slot_label.text = word if not word.is_empty() else "TAP BRASS BLOCKS TO SET TYPE"
	cast_button.disabled = word.is_empty() or data.is_enemy_dead() or data.is_player_dead()

func _update_ui() -> void:
	enemy_name_label.text = data.enemy_name.to_upper()
	enemy_hp_bar.max_value = data.enemy_max_hp
	enemy_hp_bar.value = data.enemy_hp
	enemy_hp_label.text = "%d / %d" % [data.enemy_hp, data.enemy_max_hp]
	var intent_type := str(data.enemy_intent.get("type", "unknown")).to_upper()
	var intent_value := int(data.enemy_intent.get("value", 0))
	var intent_icon: String = str({"ATTACK": "⚔", "DEFEND": "◆", "CURSE": "☠", "RESTRICT": "✦"}.get(intent_type, "?"))
	intent_label.text = "%s  %s%s" % [intent_icon, intent_type, "  " + str(intent_value) if intent_value > 0 else ""]
	intent_label.add_theme_color_override("font_color", _intent_color(intent_type))
	var intent_signature := "%s:%s" % [intent_type, str(data.enemy_intent)]
	if intent_signature != last_intent_signature:
		last_intent_signature = intent_signature
		_play_intent_feedback()
	player_hp_bar.max_value = data.player_max_hp
	player_hp_bar.value = data.player_hp
	player_hp_label.text = "LIFE  %d / %d%s" % [data.player_hp, data.player_max_hp, "   WARD %d" % data.player_ward if data.player_ward > 0 else ""]
	resource_label.text = "PLAYS %d     REDRAWS %d" % [data.plays_left, data.redraws_left]
	relic_label.text = _relic_hud_text()
	turn_label.text = "TURN %d" % data.turn_number
	_rebuild_hand()
	_update_spell_slot()
	var ended: bool = bool(data.is_player_dead()) or bool(data.is_enemy_dead())
	end_turn_button.disabled = ended
	redraw_button.disabled = ended or data.redraws_left <= 0
	if data.is_player_dead():
		status_label.text = "THE PRESS FALLS SILENT."
	elif data.is_enemy_dead():
		status_label.text = "%s IS UNBOUND." % str(data.enemy_name).to_upper()

func _rebuild_hand() -> void:
	var signature := _hand_signature()
	if signature == last_hand_signature and hand_container.get_child_count() == data.hand_state.size():
		return
	last_hand_signature = signature
	for child in hand_container.get_children():
		child.queue_free()
	tile_nodes.clear()
	for i in range(data.hand_state.size()):
		var tile := LetterTileScript.new()
		tile.setup(i, data.hand_state[i], AppSettings.reduced_motion)
		tile.selection_changed.connect(_on_tile_selection_changed)
		hand_container.add_child(tile)
		tile_nodes.append(tile)
		tile.call_deferred("play_draw", float(i) * 0.035)

func _hand_signature() -> String:
	var parts: Array[String] = []
	for tile in data.hand_state:
		if tile is Dictionary:
			parts.append("%s:%s:%s:%s" % [str(tile.get("id", "")), str(tile.get("letter", "")), str(tile.get("bonusScore", 0)), str(tile.get("state", "normal"))])
		else:
			parts.append(str(tile))
	return "|".join(parts)

func _build_relic_tooltip() -> void:
	relic_tooltip = ColorRect.new()
	relic_tooltip.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	relic_tooltip.color = Color(0.02, 0.015, 0.025, 0.93)
	relic_tooltip.mouse_filter = Control.MOUSE_FILTER_STOP
	relic_tooltip.z_index = 95
	relic_tooltip.visible = false
	add_child(relic_tooltip)
	relic_tooltip.gui_input.connect(func(event: InputEvent) -> void:
		if event is InputEventMouseButton and event.pressed:
			relic_tooltip.visible = false
		elif event is InputEventScreenTouch and event.pressed:
			relic_tooltip.visible = false
	)

func _on_relic_label_input(event: InputEvent) -> void:
	if data.active_relics.is_empty():
		return
	if event is InputEventMouseButton and event.pressed:
		_show_relic_tooltip()
	elif event is InputEventScreenTouch and event.pressed:
		_show_relic_tooltip()

func _show_relic_tooltip() -> void:
	for child in relic_tooltip.get_children():
		child.queue_free()
	var panel := VBoxContainer.new()
	panel.set_anchors_preset(Control.PRESET_CENTER)
	panel.position = Vector2(-265, -260)
	panel.size = Vector2(530, 520)
	panel.add_theme_constant_override("separation", 14)
	relic_tooltip.add_child(panel)
	var title := Label.new()
	title.text = "BOUND RELICS"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 32)
	title.add_theme_color_override("font_color", Color("#e2c06f"))
	panel.add_child(title)
	for relic_id in data.active_relics:
		var relic := RelicCatalogScript.get_data(str(relic_id))
		var card := Label.new()
		card.text = "%s   %s\n%s" % [str(relic.sigil), str(relic.name_upper), str(relic.effect)]
		card.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		card.add_theme_font_size_override("font_size", 20)
		card.add_theme_color_override("font_color", Color(str(relic.accent)))
		card.custom_minimum_size = Vector2(0, 104)
		panel.add_child(card)
	var hint := Label.new()
	hint.text = "Tap outside to close"
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint.add_theme_font_size_override("font_size", 14)
	panel.add_child(hint)
	relic_tooltip.visible = true

func _relic_hud_text() -> String:
	if data.active_relics.is_empty():
		return "RELICS  NONE"
	var names: Array[String] = []
	for relic_id in data.active_relics:
		var relic := RelicCatalogScript.get_data(str(relic_id))
		names.append("%s %s" % [str(relic.sigil), str(relic.name_upper)])
	return "RELICS  " + "  •  ".join(names)

func _play_relic_feedback(word: String) -> void:
	var triggered := RelicCatalogScript.triggered_ids(data.active_relics, word)
	if triggered.is_empty():
		return
	var tween := create_tween()
	tween.tween_property(relic_label, "modulate", Color("#ffe49a"), 0.06)
	tween.tween_property(relic_label, "scale", Vector2(1.06, 1.06), 0.08)
	tween.tween_property(relic_label, "scale", Vector2.ONE, 0.12)
	tween.tween_property(relic_label, "modulate", Color.WHITE, 0.15)
	for i in range(triggered.size()):
		_spawn_relic_proc(str(triggered[i]), float(i) * 0.12)

func _spawn_relic_proc(relic_id: String, delay: float) -> void:
	var relic := RelicCatalogScript.get_data(relic_id)
	var proc := Label.new()
	proc.text = "%s  %s\n%s" % [str(relic.sigil), str(relic.name_upper), str(relic.proc_text)]
	proc.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	proc.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	proc.size = Vector2(420, 92)
	proc.z_index = 55
	proc.add_theme_font_size_override("font_size", 20)
	proc.add_theme_color_override("font_color", Color(str(relic.accent)))
	proc.add_theme_color_override("font_outline_color", Color("#1b1010"))
	proc.add_theme_constant_override("outline_size", 5)
	add_child(proc)
	proc.global_position = enemy_area.global_position + Vector2(enemy_area.size.x * 0.5 - 210.0, enemy_area.size.y * 0.18)
	proc.modulate.a = 0.0
	proc.scale = Vector2(0.72, 0.72)
	var proc_tween := create_tween()
	proc_tween.set_parallel(true)
	proc_tween.tween_property(proc, "modulate:a", 1.0, 0.10).set_delay(delay)
	proc_tween.tween_property(proc, "scale", Vector2.ONE, 0.24).set_delay(delay).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	proc_tween.tween_property(proc, "position:y", proc.position.y - 40.0, 0.55).set_delay(delay)
	proc_tween.tween_property(proc, "modulate:a", 0.0, 0.18).set_delay(delay + 0.42)
	proc_tween.chain().tween_callback(proc.queue_free)

func _play_intent_feedback() -> void:
	if AppSettings.reduced_motion:
		return
	intent_label.pivot_offset = intent_label.size * 0.5
	var tween := create_tween()
	tween.tween_property(intent_label, "scale", Vector2(1.12, 1.12), 0.10).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tween.tween_property(intent_label, "scale", Vector2.ONE, 0.16)

func _play_spell_tray_feedback() -> void:
	if AppSettings.reduced_motion:
		return
	var tray: Control = slot_label.get_parent().get_parent()
	var tween := create_tween()
	tween.tween_property(tray, "scale", Vector2(1.015, 1.015), 0.06)
	tween.tween_property(tray, "scale", Vector2.ONE, 0.10)

func _play_stamp_vfx(word: String) -> void:
	var stamp := Label.new()
	stamp.text = word
	stamp.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	stamp.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	stamp.add_theme_font_size_override("font_size", 42)
	stamp.add_theme_color_override("font_color", Color("#23120f"))
	stamp.add_theme_color_override("font_outline_color", Color("#c1903f"))
	stamp.add_theme_constant_override("outline_size", 6)
	stamp.mouse_filter = Control.MOUSE_FILTER_IGNORE
	stamp.z_index = 40
	stamp.size = Vector2(360, 90)
	add_child(stamp)
	stamp.global_position = enemy_area.global_position + Vector2(enemy_area.size.x * 0.5 - 180.0, enemy_area.size.y * 0.46)
	stamp.pivot_offset = stamp.size * 0.5
	stamp.rotation = deg_to_rad(-3.0)
	stamp.scale = Vector2(1.45, 1.45)
	stamp.modulate.a = 0.0
	var tween := create_tween()
	tween.set_parallel(true)
	tween.tween_property(stamp, "modulate:a", 0.95, 0.05)
	tween.tween_property(stamp, "scale", Vector2(0.96, 0.96), 0.10).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tween.chain().tween_interval(0.08)
	tween.chain().tween_property(stamp, "modulate:a", 0.0, 0.18)
	tween.chain().tween_callback(stamp.queue_free)
	_spawn_ink_blot(enemy_area.global_position + enemy_area.size * 0.5)

func _spawn_ink_blot(center: Vector2) -> void:
	for i in range(8):
		var blot := ColorRect.new()
		var size_value := 10.0 + float((i * 7) % 18)
		blot.size = Vector2(size_value, size_value)
		blot.color = Color(0.16, 0.04, 0.12, 0.75)
		blot.mouse_filter = Control.MOUSE_FILTER_IGNORE
		blot.z_index = 35
		add_child(blot)
		blot.global_position = center - blot.size * 0.5
		var angle := TAU * float(i) / 8.0
		var distance := 54.0 + float((i % 3) * 18)
		var target := blot.position + Vector2(cos(angle), sin(angle)) * distance
		var tween := create_tween()
		tween.set_parallel(true)
		tween.tween_property(blot, "position", target, 0.28).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
		tween.tween_property(blot, "scale", Vector2(0.25, 0.25), 0.28)
		tween.tween_property(blot, "modulate:a", 0.0, 0.28)
		tween.chain().tween_callback(blot.queue_free)

func _play_multiplier_feedback(breakdown: Dictionary) -> void:
	var mult := float(breakdown.get("mult", 1.0))
	if mult <= 1.0:
		return
	var label := Label.new()
	label.text = "×%.2f" % mult
	label.add_theme_font_size_override("font_size", 38)
	label.add_theme_color_override("font_color", Color("#e8c869"))
	label.add_theme_color_override("font_outline_color", Color("#3a2410"))
	label.add_theme_constant_override("outline_size", 5)
	label.z_index = 45
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(label)
	label.global_position = enemy_area.global_position + Vector2(enemy_area.size.x * 0.66, enemy_area.size.y * 0.2)
	label.scale = Vector2(0.5, 0.5)
	var tween := create_tween()
	tween.set_parallel(true)
	tween.tween_property(label, "scale", Vector2(1.15, 1.15), 0.14).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tween.tween_property(label, "position:y", label.position.y - 46.0, 0.42)
	tween.tween_property(label, "modulate:a", 0.0, 0.18).set_delay(0.26)
	tween.chain().tween_callback(label.queue_free)

func _play_ward_break() -> void:
	var slash := Label.new()
	slash.text = "✦  WARD SHATTERED  ✦"
	slash.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	slash.add_theme_font_size_override("font_size", 24)
	slash.add_theme_color_override("font_color", Color("#aee6ef"))
	slash.add_theme_color_override("font_outline_color", Color("#183b48"))
	slash.add_theme_constant_override("outline_size", 4)
	slash.size = Vector2(420, 60)
	slash.z_index = 46
	add_child(slash)
	slash.global_position = enemy_area.global_position + Vector2(enemy_area.size.x * 0.5 - 210.0, enemy_area.size.y * 0.68)
	var tween := create_tween()
	tween.tween_property(slash, "scale", Vector2(1.12, 1.12), 0.08)
	tween.tween_property(slash, "scale", Vector2.ONE, 0.10)
	tween.tween_interval(0.18)
	tween.tween_property(slash, "modulate:a", 0.0, 0.18)
	tween.tween_callback(slash.queue_free)

func _play_enemy_impact() -> void:
	_shake_control(enemy_area, Color(1.45, 0.72, 0.72, 1.0))

func _play_player_impact() -> void:
	_shake_control(player_area, Color(1.35, 0.55, 0.55, 1.0))

func _shake_control(target: Control, flash_color: Color) -> void:
	if AppSettings.reduced_motion:
		target.modulate = flash_color
		await get_tree().create_timer(0.08).timeout
		target.modulate = Color.WHITE
		return
	var origin := target.position
	var tween := create_tween()
	for offset in [Vector2(-9, 2), Vector2(8, -2), Vector2(-5, 1), Vector2.ZERO]:
		tween.tween_property(target, "position", origin + offset, 0.035)
	var flash := create_tween()
	flash.tween_property(target, "modulate", flash_color, 0.05)
	flash.tween_property(target, "modulate", Color.WHITE, 0.16)

func _spawn_damage_number(target: Control, amount: int, color: Color) -> void:
	if amount <= 0:
		return
	var label := Label.new()
	label.text = "-%d" % amount
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	label.z_index = 30
	label.add_theme_font_size_override("font_size", 34)
	label.add_theme_color_override("font_color", color)
	label.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.8))
	label.add_theme_constant_override("shadow_offset_x", 2)
	label.add_theme_constant_override("shadow_offset_y", 3)
	add_child(label)
	label.global_position = target.global_position + Vector2(target.size.x * 0.5 - 30.0, target.size.y * 0.35)
	var tween := create_tween()
	tween.set_parallel(true)
	tween.tween_property(label, "position:y", label.position.y - 70.0, 0.55).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	tween.tween_property(label, "modulate:a", 0.0, 0.22).set_delay(0.33)
	tween.chain().tween_callback(label.queue_free)

func _finish_combat(victory: bool) -> void:
	input_locked = true
	cast_button.disabled = true
	redraw_button.disabled = true
	end_turn_button.disabled = true
	status_label.text = "THE SEAL BREAKS. RETURNING TO THE MAP..." if victory else "THE PRESS FALLS SILENT."
	if victory and bool(data.is_boss):
		await _play_boss_death()
	await _play_combat_end_transition(victory)
	RunSession.resolve_active_combat(victory)
	if str(RunSession.run_data.run_state) in ["RUN_WON", "RUN_OVER"]:
		get_tree().change_scene_to_file("res://scenes/run_end/run_end_scene.tscn")
	else:
		get_tree().change_scene_to_file("res://scenes/map/map_scene.tscn")

func _boss_rejection_text(word: String) -> String:
	if bool(data.boss_restrictions.get("no_s", false)) and word.to_upper().contains("S"):
		return "SILENCE WARD rejects the letter S."
	if bool(data.boss_restrictions.get("no_e", false)) and word.to_upper().contains("E"):
		return "The Warden has sealed the letter E."
	return "The Boss rule rejects this word."

func _play_rule_rejection() -> void:
	if boss_rule_label == null:
		return
	var tween := create_tween()
	tween.tween_property(boss_rule_label, "modulate", Color("#ff6a72"), 0.05)
	tween.tween_property(boss_rule_label, "scale", Vector2(1.06, 1.06), 0.08)
	tween.tween_property(boss_rule_label, "scale", Vector2.ONE, 0.10)
	tween.tween_property(boss_rule_label, "modulate", Color.WHITE, 0.15)

func _check_boss_rule_change() -> void:
	if not bool(data.is_boss) or data.boss_restrictions == previous_restrictions:
		return
	previous_restrictions = data.boss_restrictions.duplicate(true)
	if bool(data.boss_restrictions.get("no_e", false)):
		data.boss_rule_text = "Words containing S or E cannot be stamped."
	if boss_rule_label != null:
		boss_rule_label.text = "RULE  %s — %s" % [str(data.boss_rule_name), str(data.boss_rule_text)]
	var banner := Label.new()
	banner.text = "✦  RULE TIGHTENS  ✦\n%s" % str(data.boss_rule_text)
	banner.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	banner.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	banner.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	banner.add_theme_font_size_override("font_size", 28)
	banner.add_theme_color_override("font_color", Color("#f2a1aa"))
	banner.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	banner.z_index = 90
	add_child(banner)
	banner.modulate.a = 0.0
	var tween := create_tween()
	tween.tween_property(banner, "modulate:a", 1.0, 0.12)
	tween.tween_interval(0.55)
	tween.tween_property(banner, "modulate:a", 0.0, 0.20)
	tween.tween_callback(banner.queue_free)

func _play_boss_death() -> void:
	AppSettings.vibrate_heavy()
	if AppSettings.reduced_motion:
		enemy_area.modulate = Color(0.35, 0.2, 0.25, 1.0)
		await get_tree().create_timer(0.35).timeout
		return
	var origin := enemy_area.position
	var tween := create_tween()
	for offset in [Vector2(-14, 3), Vector2(13, -3), Vector2(-10, 2), Vector2(8, -2), Vector2.ZERO]:
		tween.tween_property(enemy_area, "position", origin + offset, 0.045)
	var dissolve := create_tween()
	dissolve.set_parallel(true)
	dissolve.tween_property(enemy_glyph, "rotation", deg_to_rad(12.0), 0.42)
	dissolve.tween_property(enemy_glyph, "scale", Vector2(1.45, 0.25), 0.42).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
	dissolve.tween_property(enemy_glyph, "modulate:a", 0.0, 0.35).set_delay(0.12)
	dissolve.tween_property(enemy_name_label, "modulate:a", 0.0, 0.28).set_delay(0.18)
	await dissolve.finished

func _play_combat_end_transition(victory: bool) -> void:
	transition_overlay.color = Color(0.02, 0.012, 0.018, 0.0)
	transition_overlay.mouse_filter = Control.MOUSE_FILTER_STOP
	var seal := Label.new()
	seal.text = "VICTORY SEALED" if victory else "RUN BROKEN"
	seal.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	seal.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	seal.add_theme_font_size_override("font_size", 46)
	seal.add_theme_color_override("font_color", Color("#e2c06f") if victory else Color("#d16a67"))
	seal.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	transition_overlay.add_child(seal)
	seal.modulate.a = 0.0
	var tween := create_tween()
	tween.set_parallel(true)
	tween.tween_property(transition_overlay, "color:a", 0.96, 0.32)
	tween.tween_property(seal, "modulate:a", 1.0, 0.26).set_delay(0.12)
	tween.tween_property(seal, "scale", Vector2(1.06, 1.06), 0.34).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	await tween.finished
	await get_tree().create_timer(0.38).timeout

func _intent_color(intent_type: String) -> Color:
	match intent_type:
		"ATTACK":
			return Color("#e56a62")
		"DEFEND":
			return Color("#72a8b8")
		"CURSE":
			return Color("#b28bc6")
		"RESTRICT":
			return Color("#d7b566")
		_:
			return Color("#b7aaa0")
