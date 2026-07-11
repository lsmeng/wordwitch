extends Node

const SETTINGS_PATH := "user://wordwitch_settings.json"

var vibration_on := true
var reduced_motion := false
var debug_overlay := false

func _ready() -> void:
	load_settings()

func load_settings() -> void:
	if not FileAccess.file_exists(SETTINGS_PATH):
		return
	var file := FileAccess.open(SETTINGS_PATH, FileAccess.READ)
	if file == null:
		return
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	file.close()
	if parsed is not Dictionary:
		return
	var data: Dictionary = parsed
	vibration_on = bool(data.get("vibration_on", true))
	reduced_motion = bool(data.get("reduced_motion", false))
	debug_overlay = bool(data.get("debug_overlay", false))

func save_settings() -> bool:
	var file := FileAccess.open(SETTINGS_PATH, FileAccess.WRITE)
	if file == null:
		return false
	file.store_string(JSON.stringify({
		"vibration_on": vibration_on,
		"reduced_motion": reduced_motion,
		"debug_overlay": debug_overlay
	}))
	file.close()
	return true

func set_vibration_on(value: bool) -> void:
	vibration_on = value
	save_settings()

func set_reduced_motion(value: bool) -> void:
	reduced_motion = value
	save_settings()

func set_debug_overlay(value: bool) -> void:
	debug_overlay = value
	save_settings()
	var overlay := get_node_or_null("/root/PerformanceOverlay")
	if overlay != null and overlay.has_method("refresh_visibility"):
		overlay.refresh_visibility()

func vibrate_light() -> void:
	_vibrate(12, 0.25)

func vibrate_cast() -> void:
	_vibrate(42, 0.55)

func vibrate_heavy() -> void:
	_vibrate(70, 0.9)

func vibrate_enemy_hit() -> void:
	_vibrate(100, 0.75)

func _vibrate(duration_ms: int, amplitude: float) -> void:
	if not vibration_on:
		return
	Input.vibrate_handheld(duration_ms, amplitude)
