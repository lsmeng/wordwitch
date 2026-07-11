class_name RelicCatalog
extends RefCounted

const RELICS := {
	"tiny-titan": {
		"name": "Tiny Titan",
		"name_upper": "TINY TITAN",
		"sigil": "III",
		"rarity": "uncommon",
		"price": 45,
		"effect": "Three-letter spells gain ×1.5 multiplier.",
		"proc_text": "SHORT SPELL EMPOWERED",
		"accent": "#d7b566"
	},
	"long-tail": {
		"name": "Long Tail",
		"name_upper": "LONG TAIL",
		"sigil": "VI+",
		"rarity": "uncommon",
		"price": 55,
		"effect": "Words of six or more letters gain +0.5 multiplier for each letter beyond five.",
		"proc_text": "LONG WORD AMPLIFIED",
		"accent": "#9d7fc1"
	}
}

static func has(relic_id: String) -> bool:
	return RELICS.has(relic_id)

static func get_data(relic_id: String) -> Dictionary:
	if RELICS.has(relic_id):
		return RELICS[relic_id].duplicate(true)
	return {
		"name": relic_id.replace("-", " ").capitalize(),
		"name_upper": relic_id.replace("-", " ").to_upper(),
		"sigil": "?",
		"rarity": "unknown",
		"price": 0,
		"effect": "An undocumented relic effect.",
		"proc_text": "RELIC TRIGGERED",
		"accent": "#b88935"
	}

static func get_all_ids() -> Array[String]:
	var ids: Array[String] = []
	for relic_id in RELICS:
		ids.append(str(relic_id))
	ids.sort()
	return ids

static func triggers(relic_id: String, word: String) -> bool:
	match relic_id:
		"tiny-titan":
			return word.length() == 3
		"long-tail":
			return word.length() >= 6
		_:
			return false

static func triggered_ids(owned: Array, word: String) -> Array[String]:
	var result: Array[String] = []
	for relic_id in owned:
		var id := str(relic_id)
		if triggers(id, word):
			result.append(id)
	return result
