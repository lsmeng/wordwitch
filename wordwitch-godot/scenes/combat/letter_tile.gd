class_name LetterTile
extends PanelContainer

signal selection_changed(tile_index: int, selected: bool)

const BRASS := Color("#b88935")
const BRASS_LIGHT := Color("#e2c06f")
const BRASS_DARK := Color("#4b3015")
const INK := Color("#21160f")
const SELECT_GLOW := Color("#b28bc6")

var tile_index: int = -1
var selected := false
var reduced_motion := false

var _letter_label: Label
var _score_label: Label
var _base_position := Vector2.ZERO
var _animation: Tween

func setup(index: int, tile_data: Dictionary, use_reduced_motion := false) -> void:
	tile_index = index
	reduced_motion = use_reduced_motion
	# Ten tiles plus spacing must fit inside the 664px baseline safe width.
	custom_minimum_size = Vector2(62, 86)
	mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	focus_mode = Control.FOCUS_ALL
	clip_contents = false
	_build_contents(tile_data)
	_apply_style(false)
	call_deferred("_capture_base_position")

func _build_contents(tile_data: Dictionary) -> void:
	for child in get_children():
		child.queue_free()

	var stack := VBoxContainer.new()
	stack.mouse_filter = Control.MOUSE_FILTER_IGNORE
	stack.add_theme_constant_override("separation", -2)
	add_child(stack)

	_letter_label = Label.new()
	_letter_label.text = str(tile_data.get("letter", "?"))
	_letter_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_letter_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_letter_label.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_letter_label.add_theme_font_size_override("font_size", 42)
	_letter_label.add_theme_color_override("font_color", INK)
	_letter_label.add_theme_color_override("font_shadow_color", Color(1, 0.85, 0.45, 0.22))
	_letter_label.add_theme_constant_override("shadow_offset_x", -1)
	_letter_label.add_theme_constant_override("shadow_offset_y", -1)
	stack.add_child(_letter_label)

	_score_label = Label.new()
	_score_label.text = str(tile_data.get("baseScore", 0) + tile_data.get("bonusScore", 0))
	_score_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_score_label.add_theme_font_size_override("font_size", 16)
	_score_label.add_theme_color_override("font_color", INK)
	stack.add_child(_score_label)

func _capture_base_position() -> void:
	_base_position = position
	pivot_offset = size * 0.5

func _gui_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if event.pressed:
			_press_feedback()
		else:
			_toggle_selected()
			accept_event()
	elif event is InputEventScreenTouch:
		if event.pressed:
			_press_feedback()
		else:
			_toggle_selected()
			accept_event()

func _toggle_selected() -> void:
	selected = not selected
	_apply_style(selected)
	_animate_selection()
	selection_changed.emit(tile_index, selected)

func set_selected(value: bool, animate := true) -> void:
	if selected == value:
		return
	selected = value
	_apply_style(selected)
	if animate:
		_animate_selection()

func play_draw(delay: float = 0.0) -> void:
	_kill_animation()
	if reduced_motion:
		modulate.a = 1.0
		return
	modulate.a = 0.0
	position.y += 42.0
	scale = Vector2(0.88, 0.88)
	_animation = create_tween()
	_animation.set_parallel(true)
	_animation.tween_property(self, "modulate:a", 1.0, 0.12).set_delay(delay)
	_animation.tween_property(self, "position:y", _base_position.y, 0.24).set_delay(delay).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	_animation.tween_property(self, "scale", Vector2.ONE, 0.18).set_delay(delay).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)

func play_cast(delay: float = 0.0) -> void:
	_kill_animation()
	if reduced_motion:
		modulate.a = 0.0
		return
	_animation = create_tween()
	_animation.set_parallel(true)
	_animation.tween_property(self, "position:y", position.y - 150.0, 0.22).set_delay(delay).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
	_animation.tween_property(self, "scale", Vector2(0.72, 0.72), 0.22).set_delay(delay)
	var cast_tilt := -3.0 if tile_index % 2 == 0 else 3.0
	_animation.tween_property(self, "rotation", deg_to_rad(cast_tilt), 0.22).set_delay(delay)
	_animation.tween_property(self, "modulate:a", 0.0, 0.12).set_delay(delay + 0.16)

func _press_feedback() -> void:
	_kill_animation()
	if reduced_motion:
		return
	_animation = create_tween()
	_animation.tween_property(self, "scale", Vector2(0.94, 0.94), 0.055).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)

func _animate_selection() -> void:
	_kill_animation()
	var target_y := _base_position.y - (14.0 if selected else 0.0)
	if reduced_motion:
		position.y = target_y
		scale = Vector2.ONE
		return
	_animation = create_tween()
	_animation.set_parallel(true)
	_animation.tween_property(self, "position:y", target_y, 0.14).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	_animation.tween_property(self, "scale", Vector2(1.04, 1.04) if selected else Vector2.ONE, 0.12).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)

func _apply_style(is_selected: bool) -> void:
	var style := StyleBoxFlat.new()
	style.bg_color = BRASS_LIGHT if is_selected else BRASS
	style.border_color = SELECT_GLOW if is_selected else BRASS_DARK
	style.set_border_width_all(5 if is_selected else 3)
	style.corner_radius_top_left = 7
	style.corner_radius_top_right = 7
	style.corner_radius_bottom_left = 7
	style.corner_radius_bottom_right = 7
	style.shadow_color = Color(0, 0, 0, 0.55)
	style.shadow_size = 8 if is_selected else 5
	style.shadow_offset = Vector2(0, 7 if is_selected else 5)
	style.content_margin_left = 8
	style.content_margin_right = 8
	style.content_margin_top = 5
	style.content_margin_bottom = 5
	add_theme_stylebox_override("panel", style)

func _kill_animation() -> void:
	if _animation and _animation.is_valid():
		_animation.kill()
