extends Control

@onready var safe_area: MarginContainer = $SafeArea
@onready var vibration_toggle: CheckButton = $SafeArea/Panel/Content/VibrationToggle
@onready var motion_toggle: CheckButton = $SafeArea/Panel/Content/MotionToggle
@onready var debug_toggle: CheckButton = $SafeArea/Panel/Content/DebugToggle
@onready var status_label: Label = $SafeArea/Panel/Content/StatusLabel

func _ready() -> void:
	MobileLayout.apply_safe_area(safe_area)
	vibration_toggle.button_pressed = AppSettings.vibration_on
	motion_toggle.button_pressed = AppSettings.reduced_motion
	debug_toggle.button_pressed = AppSettings.debug_overlay
	vibration_toggle.toggled.connect(_on_vibration_toggled)
	motion_toggle.toggled.connect(_on_motion_toggled)
	debug_toggle.toggled.connect(_on_debug_toggled)
	$SafeArea/Panel/Content/BackButton.pressed.connect(_on_back_pressed)

func _on_vibration_toggled(enabled: bool) -> void:
	AppSettings.set_vibration_on(enabled)
	status_label.text = "Haptics enabled." if enabled else "Haptics disabled."
	if enabled:
		AppSettings.vibrate_light()

func _on_motion_toggled(enabled: bool) -> void:
	AppSettings.set_reduced_motion(enabled)
	status_label.text = "Reduced motion enabled." if enabled else "Full motion enabled."

func _on_debug_toggled(enabled: bool) -> void:
	AppSettings.set_debug_overlay(enabled)
	status_label.text = "Developer overlay enabled." if enabled else "Developer overlay disabled."

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_GO_BACK_REQUEST:
		_on_back_pressed()

func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("ui_cancel"):
		_on_back_pressed()
		get_viewport().set_input_as_handled()

func _on_back_pressed() -> void:
	RunSession.save_run()
	get_tree().change_scene_to_file("res://scenes/map/map_scene.tscn")
