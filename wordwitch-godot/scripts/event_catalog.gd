class_name EventCatalog
extends RefCounted

const EVENTS := {
	"sealed_folio": {
		"title": "THE SEALED FOLIO",
		"story": "A chained folio opens by itself. Fresh ink beads along three unfinished contracts.",
		"choices": [
			{"id": "blood_ink", "title": "SIGN IN BLOOD", "effect": "Lose 5 life. Gain 35 gold."},
			{"id": "restore", "title": "BREAK THE WAX", "effect": "Restore up to 8 life."},
			{"id": "take_relic", "title": "TAKE THE MINIATURE PRESS", "effect": "Gain Tiny Titan. Lose 3 life."}
		]
	},
	"old_library": {
		"title": "THE OLD LIBRARY",
		"story": "Behind a collapsed shelf, a brass-indexed grimoire hums with words erased from every living dictionary.",
		"choices": [
			{"id": "library_relic", "title": "READ THE FORBIDDEN INDEX", "effect": "Lose 5 life. Gain Long Tail."},
			{"id": "library_gold", "title": "SELL THE BRASS CLASP", "effect": "Gain 28 gold."},
			{"id": "library_leave", "title": "CLOSE THE BOOK", "effect": "Leave safely."}
		]
	}
}

static func get_event(event_id: String) -> Dictionary:
	if not EVENTS.has(event_id):
		return EVENTS["sealed_folio"].duplicate(true)
	return EVENTS[event_id].duplicate(true)
