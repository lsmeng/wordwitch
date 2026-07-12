class_name EncounterCatalog
extends RefCounted

const ENCOUNTERS := {
	"slime_easy": {
		"id": "slime_easy",
		"enemy_name": "Ink Slime",
		"enemy_hp": 24,
		"intent_pattern": [5, 6, 5],
		"reward_gold": 18,
		"tags": ["combat", "easy"]
	},
	"raven_flock": {
		"id": "raven_flock",
		"enemy_name": "Raven Flock",
		"enemy_hp": 30,
		"intent_pattern": [4, 4, 8],
		"reward_gold": 24,
		"tags": ["combat", "standard"]
	},
	"living_book": {
		"id": "living_book",
		"enemy_name": "Living Book",
		"enemy_hp": 38,
		"intent_pattern": [6, 7, 9],
		"reward_gold": 30,
		"tags": ["combat", "elite"]
	},
	"apprentice_witch": {
		"id": "apprentice_witch",
		"enemy_name": "Apprentice Witch",
		"enemy_hp": 44,
		"intent_pattern": [7, 10, 8],
		"reward_gold": 36,
		"tags": ["combat", "elite"]
	},
	"chapter_one_boss": {
		"id": "chapter_one_boss",
		"enemy_name": "The Living Press",
		"enemy_hp": 72,
		"intent_pattern": [8, 11, 14],
		"reward_gold": 75,
		"tags": ["boss"],
		"boss_id": "living-press",
		"boss_title": "MASTER OF THE FIRST IMPRESSION",
		"boss_rule_name": "JAMMED TYPE",
		"boss_rule_text": "Words containing S cannot be stamped.",
		"boss_restrictions": {"no_s": true},
		"starting_ward": 18
	}
}

static func get_encounter(encounter_id: String) -> Dictionary:
	if not ENCOUNTERS.has(encounter_id):
		return {}
	return ENCOUNTERS[encounter_id].duplicate(true)

static func apply_to_combat(combat: CombatData, encounter_id: String) -> bool:
	var encounter := get_encounter(encounter_id)
	if encounter.is_empty():
		return false
	combat.enemy_name = encounter["enemy_name"]
	combat.enemy_hp = encounter["enemy_hp"]
	combat.enemy_max_hp = encounter["enemy_hp"]
	combat.status_counters["encounter_id"] = encounter_id
	combat.status_counters["intent_pattern"] = encounter["intent_pattern"].duplicate()
	combat.status_counters["reward_gold"] = encounter["reward_gold"]
	combat.is_boss = encounter["tags"].has("boss")
	if combat.is_boss:
		combat.boss_id = str(encounter.get("boss_id", encounter_id))
		combat.boss_title = str(encounter.get("boss_title", ""))
		combat.boss_rule_name = str(encounter.get("boss_rule_name", ""))
		combat.boss_rule_text = str(encounter.get("boss_rule_text", ""))
		combat.boss_restrictions = encounter.get("boss_restrictions", {}).duplicate(true)
		combat.enemy_ward = int(encounter.get("starting_ward", 0))
	return true
