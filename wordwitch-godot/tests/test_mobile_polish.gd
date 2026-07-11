extends SceneTree

const MobileLayoutScript = preload("res://scripts/mobile_layout.gd")
const AppSettingsScript = preload("res://scripts/app_settings.gd")

func _init() -> void:
	var failed := false
	var mobile_layout := MobileLayoutScript.new()
	var app_settings := AppSettingsScript.new()
	var scale_narrow: float = mobile_layout.compact_scale_for_width(390.0)
	var scale_reference: float = mobile_layout.compact_scale_for_width(720.0)
	if scale_narrow < 0.81 or scale_narrow >= 1.0:
		push_error("Narrow-screen scale is outside expected bounds.")
		failed = true
	if not is_equal_approx(scale_reference, 1.0):
		push_error("Reference width should preserve full scale.")
		failed = true

	var audit := MobileReleaseAudit.run()
	if not bool(audit.get("ok", false)):
		push_error(MobileReleaseAudit.summary(audit))
		failed = true
	if not FileAccess.file_exists("res://export_presets.cfg"):
		push_error("Export presets were not created.")
		failed = true

	app_settings.debug_overlay = true
	if not app_settings.debug_overlay:
		push_error("Debug overlay setting did not update.")
		failed = true
	app_settings.debug_overlay = false
	mobile_layout.free()
	app_settings.free()

	if failed:
		quit(1)
	else:
		print(MobileReleaseAudit.summary(audit))
		print("MOBILE POLISH TESTS PASSED")
		quit(0)
