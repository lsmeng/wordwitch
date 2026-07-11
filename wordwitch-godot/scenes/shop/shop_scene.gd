extends Control

const RelicCatalogScript = preload("res://scripts/relic_catalog.gd")

var preview_overlay: Control
var acquisition_overlay: Control

@onready var safe_area: MarginContainer = $SafeArea
@onready var gold_label: Label = $SafeArea/MainColumn/Header/GoldLabel
@onready var hp_label: Label = $SafeArea/MainColumn/Header/HPLabel
@onready var relic_list: VBoxContainer = $SafeArea/MainColumn/RelicPanel/RelicMargin/RelicList
@onready var service_list: VBoxContainer = $SafeArea/MainColumn/ServicePanel/ServiceMargin/ServiceList
@onready var status_label: Label = $SafeArea/MainColumn/StatusLabel
@onready var leave_button: Button = $SafeArea/MainColumn/LeaveButton

func _ready() -> void:
	MobileLayout.apply_safe_area(safe_area)
	RunSession.ensure_run()
	leave_button.pressed.connect(_leave_shop)
	_build_relic_overlays()
	_rebuild_offerings()

func _rebuild_offerings() -> void:
	_clear_container(relic_list)
	_clear_container(service_list)
	gold_label.text = "GOLD  %d" % int(RunSession.run_data.gold)
	hp_label.text = "LIFE  %d / %d" % [int(RunSession.run_data.current_hp), int(RunSession.run_data.max_hp)]
	for relic_id in RelicCatalogScript.get_all_ids():
		var relic: Dictionary = RelicCatalogScript.get_data(relic_id)
		var owned: bool = RunSession.run_data.global_relics.has(relic_id)
		var card := _make_card(
			"%s    %s" % [str(relic.sigil), str(relic.name)],
			str(relic.effect),
			"OWNED" if owned else "%d GOLD" % int(relic.price)
		)
		card.disabled = owned
		card.pressed.connect(_preview_relic.bind(relic_id))
		card.gui_input.connect(_on_relic_card_input.bind(relic_id))
		relic_list.add_child(card)

	var heal := _make_card("WAX MENDING", "Restore 8 life without exceeding maximum.", "20 GOLD")
	heal.disabled = int(RunSession.run_data.current_hp) >= int(RunSession.run_data.max_hp)
	heal.pressed.connect(_buy_heal)
	service_list.add_child(heal)

	var engrave := _make_card("DEEPER ENGRAVING", "Permanently add +1 chip to one starting block.", "30 GOLD")
	engrave.pressed.connect(_buy_upgrade)
	service_list.add_child(engrave)

func _make_card(title: String, description: String, price_text: String) -> Button:
	var button := Button.new()
	button.custom_minimum_size = Vector2(0, 112)
	button.text = "%s\n%s\n%s" % [title, description, price_text]
	button.alignment = HORIZONTAL_ALIGNMENT_LEFT
	button.add_theme_font_size_override("font_size", 18)
	button.add_theme_color_override("font_color", Color("#ead29a"))
	button.add_theme_color_override("font_disabled_color", Color("#756b5f"))
	var style := StyleBoxFlat.new()
	style.bg_color = Color("#2a211b")
	style.border_color = Color("#ad7d32")
	style.set_border_width_all(3)
	style.set_corner_radius_all(10)
	style.content_margin_left = 20
	style.content_margin_right = 20
	style.shadow_color = Color(0, 0, 0, 0.45)
	style.shadow_size = 6
	button.add_theme_stylebox_override("normal", style)
	button.add_theme_stylebox_override("hover", style.duplicate())
	button.add_theme_stylebox_override("pressed", style.duplicate())
	return button

func _buy_relic(relic_id: String, price: int) -> void:
	var relic := RelicCatalogScript.get_data(relic_id)
	if RunSession.buy_relic(relic_id, price):
		status_label.text = "%s is bound to your press." % str(relic.name)
		_show_acquisition(relic_id)
	else:
		status_label.text = "The merchant closes the drawer. Not enough gold."
	_rebuild_offerings()

func _build_relic_overlays() -> void:
	preview_overlay = ColorRect.new()
	preview_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	preview_overlay.color = Color(0.02, 0.015, 0.025, 0.92)
	preview_overlay.mouse_filter = Control.MOUSE_FILTER_STOP
	preview_overlay.z_index = 100
	preview_overlay.visible = false
	add_child(preview_overlay)
	preview_overlay.gui_input.connect(func(event: InputEvent) -> void:
		if event is InputEventMouseButton and event.pressed:
			preview_overlay.visible = false
		elif event is InputEventScreenTouch and event.pressed:
			preview_overlay.visible = false
	)

	acquisition_overlay = ColorRect.new()
	acquisition_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	acquisition_overlay.color = Color(0.025, 0.018, 0.02, 0.0)
	acquisition_overlay.mouse_filter = Control.MOUSE_FILTER_IGNORE
	acquisition_overlay.z_index = 120
	acquisition_overlay.visible = false
	add_child(acquisition_overlay)

func _preview_relic(relic_id: String) -> void:
	var relic := RelicCatalogScript.get_data(relic_id)
	for child in preview_overlay.get_children():
		child.queue_free()
	var card := VBoxContainer.new()
	card.set_anchors_preset(Control.PRESET_CENTER)
	card.position = Vector2(-250, -210)
	card.size = Vector2(500, 420)
	card.add_theme_constant_override("separation", 18)
	preview_overlay.add_child(card)

	var sigil := Label.new()
	sigil.text = str(relic.sigil)
	sigil.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sigil.add_theme_font_size_override("font_size", 68)
	sigil.add_theme_color_override("font_color", Color(str(relic.accent)))
	card.add_child(sigil)

	var title := Label.new()
	title.text = str(relic.name_upper)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 32)
	title.add_theme_color_override("font_color", Color("#ead29a"))
	card.add_child(title)

	var rarity := Label.new()
	rarity.text = str(relic.rarity).to_upper() + " RELIC"
	rarity.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	rarity.add_theme_font_size_override("font_size", 16)
	rarity.add_theme_color_override("font_color", Color("#9f8f7c"))
	card.add_child(rarity)

	var effect := Label.new()
	effect.text = str(relic.effect)
	effect.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	effect.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	effect.add_theme_font_size_override("font_size", 22)
	effect.add_theme_color_override("font_color", Color("#d9c8b1"))
	card.add_child(effect)

	var buy := Button.new()
	var owned: bool = bool(RunSession.run_data.global_relics.has(relic_id))
	buy.custom_minimum_size = Vector2(0, 72)
	buy.text = "OWNED" if owned else "BIND FOR %d GOLD" % int(relic.price)
	buy.disabled = owned
	buy.pressed.connect(func() -> void:
		preview_overlay.visible = false
		_buy_relic(relic_id, int(relic.price))
	)
	card.add_child(buy)

	var hint := Label.new()
	hint.text = "Tap outside to close"
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint.add_theme_font_size_override("font_size", 14)
	card.add_child(hint)
	preview_overlay.visible = true

func _on_relic_card_input(event: InputEvent, relic_id: String) -> void:
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_RIGHT and event.pressed:
		_preview_relic(relic_id)

func _show_acquisition(relic_id: String) -> void:
	var relic := RelicCatalogScript.get_data(relic_id)
	for child in acquisition_overlay.get_children():
		child.queue_free()
	acquisition_overlay.visible = true
	acquisition_overlay.color.a = 0.0
	var label := Label.new()
	label.text = "%s\n%s\nBOUND TO THE PRESS" % [str(relic.sigil), str(relic.name_upper)]
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	label.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	label.add_theme_font_size_override("font_size", 42)
	label.add_theme_color_override("font_color", Color(str(relic.accent)))
	label.scale = Vector2(0.7, 0.7)
	acquisition_overlay.add_child(label)
	AppSettings.vibrate_heavy()
	var tween := create_tween()
	tween.set_parallel(true)
	tween.tween_property(acquisition_overlay, "color:a", 0.94, 0.16)
	tween.tween_property(label, "scale", Vector2.ONE, 0.36).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tween.tween_property(label, "modulate:a", 1.0, 0.16)
	await tween.finished
	await get_tree().create_timer(0.45).timeout
	var fade := create_tween()
	fade.set_parallel(true)
	fade.tween_property(acquisition_overlay, "color:a", 0.0, 0.22)
	fade.tween_property(label, "modulate:a", 0.0, 0.22)
	await fade.finished
	acquisition_overlay.visible = false

func _buy_heal() -> void:
	status_label.text = "Warm wax seals your wounds." if RunSession.buy_heal(8, 20) else "The service cannot be purchased."
	_rebuild_offerings()

func _buy_upgrade() -> void:
	status_label.text = "A block is engraved one layer deeper." if RunSession.buy_letter_upgrade(30) else "The engraving fee is beyond your purse."
	_rebuild_offerings()

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_GO_BACK_REQUEST:
		_leave_shop()

func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("ui_cancel"):
		_leave_shop()
		get_viewport().set_input_as_handled()

func _leave_shop() -> void:
	RunSession.finish_non_combat_encounter()
	get_tree().change_scene_to_file("res://scenes/map/map_scene.tscn")

func _clear_container(container: Container) -> void:
	for child in container.get_children():
		child.queue_free()
