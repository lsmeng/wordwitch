extends CanvasLayer

var _panel: PanelContainer
var _label: Label
var _accumulator := 0.0

func _ready() -> void:
	layer = 1000
	_build_overlay()
	_apply_visibility()

func _process(delta: float) -> void:
	if not AppSettings.debug_overlay:
		if _panel.visible:
			_apply_visibility()
		return
	if not _panel.visible:
		_apply_visibility()
	_accumulator += delta
	if _accumulator < 0.25:
		return
	_accumulator = 0.0
	_update_metrics()

func refresh_visibility() -> void:
	_apply_visibility()
	if _panel.visible:
		_update_metrics()

func _build_overlay() -> void:
	_panel = PanelContainer.new()
	_panel.position = Vector2(12, 12)
	_panel.custom_minimum_size = Vector2(250, 0)
	_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.025, 0.02, 0.03, 0.88)
	style.border_color = Color("#b88935")
	style.set_border_width_all(2)
	style.set_corner_radius_all(8)
	style.content_margin_left = 10
	style.content_margin_top = 8
	style.content_margin_right = 10
	style.content_margin_bottom = 8
	_panel.add_theme_stylebox_override("panel", style)
	add_child(_panel)

	_label = Label.new()
	_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_label.add_theme_font_size_override("font_size", 14)
	_label.add_theme_color_override("font_color", Color("#ead29a"))
	_panel.add_child(_label)

func _apply_visibility() -> void:
	_panel.visible = AppSettings.debug_overlay
	set_process(AppSettings.debug_overlay)

func _update_metrics() -> void:
	var scene_name := "none"
	if get_tree().current_scene != null:
		scene_name = get_tree().current_scene.name
	var viewport_size := get_viewport().get_visible_rect().size
	var memory_mb := float(Performance.get_monitor(Performance.MEMORY_STATIC)) / 1048576.0
	_label.text = "DEV OVERLAY\nFPS %d   FRAME %.2f ms\nMEM %.1f MB   NODES %d\nDRAWS %d   OBJECTS %d\n%s   %dx%d" % [
		Engine.get_frames_per_second(),
		1000.0 / maxf(1.0, float(Engine.get_frames_per_second())),
		memory_mb,
		int(Performance.get_monitor(Performance.OBJECT_NODE_COUNT)),
		int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)),
		int(Performance.get_monitor(Performance.OBJECT_COUNT)),
		scene_name,
		int(viewport_size.x),
		int(viewport_size.y)
	]
