class_name MobileReleaseAudit
extends RefCounted

static func run() -> Dictionary:
	var errors: Array[String] = []
	var warnings: Array[String] = []
	if ProjectSettings.get_setting("display/window/handheld/orientation", 0) != 1:
		errors.append("Portrait orientation is not enforced.")
	if str(ProjectSettings.get_setting("display/window/stretch/mode", "")) != "canvas_items":
		errors.append("Canvas stretch mode is not configured.")
	if str(ProjectSettings.get_setting("rendering/renderer/rendering_method", "")) != "mobile":
		errors.append("Mobile renderer is not enabled.")
	if not FileAccess.file_exists("res://export_presets.cfg"):
		errors.append("Mobile export presets are missing.")
	if not FileAccess.file_exists("res://assets/dict.bin"):
		warnings.append("Bundled mobile dictionary is missing at res://assets/dict.bin; development fallback remains active.")
	if not FileAccess.file_exists("res://icon.svg"):
		warnings.append("Application icon is missing.")
	return {
		"ok": errors.is_empty(),
		"errors": errors,
		"warnings": warnings
	}

static func summary(result: Dictionary) -> String:
	var lines: Array[String] = []
	lines.append("MOBILE RELEASE AUDIT: %s" % ("PASS" if bool(result.get("ok", false)) else "FAIL"))
	for error in result.get("errors", []):
		lines.append("ERROR: " + str(error))
	for warning in result.get("warnings", []):
		lines.append("WARNING: " + str(warning))
	return "\n".join(lines)
