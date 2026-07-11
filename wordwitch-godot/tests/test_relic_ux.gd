extends SceneTree

const RelicCatalogScript = preload("res://scripts/relic_catalog.gd")

func _init() -> void:
	_assert(RelicCatalogScript.has("tiny-titan"), "Tiny Titan missing from catalog")
	_assert(RelicCatalogScript.has("long-tail"), "Long Tail missing from catalog")
	var tiny: Dictionary = RelicCatalogScript.get_data("tiny-titan")
	_assert(str(tiny.name_upper) == "TINY TITAN", "Tiny Titan display name mismatch")
	_assert(int(tiny.price) == 45, "Tiny Titan price mismatch")
	_assert(RelicCatalogScript.triggers("tiny-titan", "CAT"), "Tiny Titan should trigger on three letters")
	_assert(not RelicCatalogScript.triggers("tiny-titan", "CATS"), "Tiny Titan should not trigger on four letters")
	_assert(RelicCatalogScript.triggers("long-tail", "PLANET"), "Long Tail should trigger on six letters")
	_assert(not RelicCatalogScript.triggers("long-tail", "PLANE"), "Long Tail should not trigger below six letters")
	var triggered: Array[String] = RelicCatalogScript.triggered_ids(["tiny-titan", "long-tail"], "PLANET")
	_assert(triggered == ["long-tail"], "Triggered relic list mismatch")
	print("RELIC UX TESTS PASSED")
	quit(0)

func _assert(condition: bool, message: String) -> void:
	if not condition:
		push_error(message)
		quit(1)
