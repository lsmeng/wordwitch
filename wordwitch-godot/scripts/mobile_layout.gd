extends Node

const BASE_LEFT := 28.0
const BASE_TOP := 24.0
const BASE_RIGHT := 28.0
const BASE_BOTTOM := 24.0
const REFERENCE_WIDTH := 720.0
const MIN_FONT_SCALE := 0.82

func _ready() -> void:
	get_tree().node_added.connect(_on_node_added)
	call_deferred("refresh_current_scene")

func refresh_current_scene() -> void:
	var scene := get_tree().current_scene
	if scene == null:
		return
	_apply_scene_layout(scene)

func apply_safe_area(container: MarginContainer, extra := Vector4.ZERO) -> void:
	if container == null:
		return
	var viewport_size := container.get_viewport_rect().size
	var window_size := DisplayServer.window_get_size()
	var safe_rect := DisplayServer.get_display_safe_area()
	if window_size.x <= 0 or window_size.y <= 0 or viewport_size.x <= 0 or viewport_size.y <= 0 or safe_rect.size.x <= 0 or safe_rect.size.y <= 0:
		_apply_margins(container, BASE_LEFT + extra.x, BASE_TOP + extra.y, BASE_RIGHT + extra.z, BASE_BOTTOM + extra.w)
		return
	var scale_x: float = viewport_size.x / float(window_size.x)
	var scale_y: float = viewport_size.y / float(window_size.y)
	var left_inset: float = maxf(0.0, float(safe_rect.position.x) * scale_x)
	var top_inset: float = maxf(0.0, float(safe_rect.position.y) * scale_y)
	var right_inset: float = maxf(0.0, float(window_size.x - safe_rect.end.x) * scale_x)
	var bottom_inset: float = maxf(0.0, float(window_size.y - safe_rect.end.y) * scale_y)
	_apply_margins(
		container,
		maxf(BASE_LEFT, left_inset + 12.0) + extra.x,
		maxf(BASE_TOP, top_inset + 12.0) + extra.y,
		maxf(BASE_RIGHT, right_inset + 12.0) + extra.z,
		maxf(BASE_BOTTOM, bottom_inset + 12.0) + extra.w
	)

func compact_scale_for_width(width: float) -> float:
	return clampf(width / REFERENCE_WIDTH, MIN_FONT_SCALE, 1.0)

func apply_compact_ui(root: Node) -> void:
	if root == null or not root.is_inside_tree():
		return
	var width := root.get_viewport().get_visible_rect().size.x
	var scale_factor := compact_scale_for_width(width)
	if scale_factor >= 0.999:
		return
	_apply_compact_recursive(root, scale_factor)

func _on_node_added(node: Node) -> void:
	if node == get_tree().current_scene:
		call_deferred("_apply_scene_layout", node)

func _apply_scene_layout(scene: Node) -> void:
	if scene == null or not is_instance_valid(scene):
		return
	var safe_area := scene.find_child("SafeArea", true, false)
	if safe_area is MarginContainer:
		apply_safe_area(safe_area)
	apply_compact_ui(scene)

func _apply_compact_recursive(node: Node, scale_factor: float) -> void:
	if node is Control:
		var control := node as Control
		var font_size := control.get_theme_font_size("font_size")
		if font_size > 0 and not control.has_meta("mobile_font_scaled"):
			control.set_meta("mobile_font_scaled", true)
			control.add_theme_font_size_override("font_size", maxi(12, int(round(float(font_size) * scale_factor))))
		if control is Button or control is CheckButton:
			control.custom_minimum_size.y = maxf(48.0, control.custom_minimum_size.y * scale_factor)
	if node is BoxContainer:
		var box := node as BoxContainer
		var separation := box.get_theme_constant("separation")
		if separation > 0 and not box.has_meta("mobile_separation_scaled"):
			box.set_meta("mobile_separation_scaled", true)
			box.add_theme_constant_override("separation", maxi(4, int(round(float(separation) * scale_factor))))
	for child in node.get_children():
		_apply_compact_recursive(child, scale_factor)

func _apply_margins(container: MarginContainer, left: float, top: float, right: float, bottom: float) -> void:
	container.add_theme_constant_override("margin_left", int(round(left)))
	container.add_theme_constant_override("margin_top", int(round(top)))
	container.add_theme_constant_override("margin_right", int(round(right)))
	container.add_theme_constant_override("margin_bottom", int(round(bottom)))
