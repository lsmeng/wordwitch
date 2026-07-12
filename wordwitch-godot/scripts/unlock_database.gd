class_name UnlockDatabase
extends RefCounted

const TYPE_RELIC := "relic"
const TYPE_CHAPTER := "chapter"
const TYPE_FEATURE := "feature"
const TYPE_ENTITLEMENT := "entitlement"

const ENTRIES := {
	"relic:tiny-titan": {
		"type": TYPE_RELIC,
		"content_id": "tiny-titan",
		"name": "Tiny Titan",
		"default_unlocked": true,
		"source": "base",
		"sort_order": 10,
		"unlock_condition": {"kind": "default"}
	},
	"relic:long-tail": {
		"type": TYPE_RELIC,
		"content_id": "long-tail",
		"name": "Long Tail",
		"default_unlocked": false,
		"source": "base",
		"sort_order": 20,
		"unlock_condition": {"kind": "chapter_clear", "chapter": 1}
	},
	"chapter:1": {
		"type": TYPE_CHAPTER,
		"content_id": "1",
		"name": "Chapter I — The Forbidden Index",
		"default_unlocked": true,
		"source": "base",
		"sort_order": 100,
		"unlock_condition": {"kind": "default"}
	},
	"chapter:2": {
		"type": TYPE_CHAPTER,
		"content_id": "2",
		"name": "Chapter II — The Hollow Lexicon",
		"default_unlocked": false,
		"source": "base",
		"sort_order": 110,
		"unlock_condition": {"kind": "chapter_clear", "chapter": 1}
	},
	"feature:collection": {
		"type": TYPE_FEATURE,
		"content_id": "collection",
		"name": "Relic Collection",
		"default_unlocked": true,
		"source": "base",
		"sort_order": 200,
		"unlock_condition": {"kind": "default"}
	},
	"feature:run-history": {
		"type": TYPE_FEATURE,
		"content_id": "run-history",
		"name": "Run History",
		"default_unlocked": false,
		"source": "base",
		"sort_order": 210,
		"unlock_condition": {"kind": "runs_completed", "count": 1}
	},
	"entitlement:premium": {
		"type": TYPE_ENTITLEMENT,
		"content_id": "premium",
		"name": "Full Game",
		"default_unlocked": false,
		"source": "commerce",
		"sort_order": 300,
		"unlock_condition": {"kind": "purchase", "sku": "wordwitch.full_game"}
	}
}

static func make_key(entry_type: String, content_id: Variant) -> String:
	return "%s:%s" % [entry_type, str(content_id)]

static func has_entry(key: String) -> bool:
	return ENTRIES.has(key)

static func get_entry(key: String) -> Dictionary:
	if not ENTRIES.has(key):
		return {}
	return ENTRIES[key].duplicate(true)

static func get_entries_by_type(entry_type: String) -> Array[Dictionary]:
	var entries: Array[Dictionary] = []
	for key in ENTRIES:
		var entry: Dictionary = ENTRIES[key]
		if str(entry.get("type", "")) == entry_type:
			var copy := entry.duplicate(true)
			copy["key"] = key
			entries.append(copy)
	entries.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
		return int(a.get("sort_order", 0)) < int(b.get("sort_order", 0))
	)
	return entries

static func get_default_unlocks() -> Array[String]:
	var result: Array[String] = []
	for key in ENTRIES:
		if bool(ENTRIES[key].get("default_unlocked", false)):
			result.append(key)
	result.sort()
	return result

static func normalize_unlocks(raw_unlocks: Array) -> Array[String]:
	var normalized: Array[String] = []
	for raw_key in raw_unlocks:
		var key := str(raw_key)
		if ENTRIES.has(key) and not normalized.has(key):
			normalized.append(key)
	for default_key in get_default_unlocks():
		if not normalized.has(default_key):
			normalized.append(default_key)
	normalized.sort()
	return normalized

static func legacy_to_keys(relic_ids: Array, chapter_ids: Array) -> Array[String]:
	var keys: Array[String] = []
	for relic_id in relic_ids:
		var relic_key := make_key(TYPE_RELIC, relic_id)
		if ENTRIES.has(relic_key):
			keys.append(relic_key)
	for chapter_id in chapter_ids:
		var chapter_key := make_key(TYPE_CHAPTER, chapter_id)
		if ENTRIES.has(chapter_key):
			keys.append(chapter_key)
	return normalize_unlocks(keys)

static func keys_to_content_ids(unlocks: Array, entry_type: String) -> Array:
	var ids: Array = []
	for raw_key in unlocks:
		var key := str(raw_key)
		var entry := get_entry(key)
		if str(entry.get("type", "")) != entry_type:
			continue
		var content_id: String = str(entry.get("content_id", ""))
		ids.append(int(content_id) if entry_type == TYPE_CHAPTER else content_id)
	return ids

static func validate() -> Array[String]:
	var errors: Array[String] = []
	var seen_content := {}
	for key in ENTRIES:
		var entry: Dictionary = ENTRIES[key]
		var entry_type := str(entry.get("type", ""))
		var content_id := str(entry.get("content_id", ""))
		if not [TYPE_RELIC, TYPE_CHAPTER, TYPE_FEATURE, TYPE_ENTITLEMENT].has(entry_type):
			errors.append("%s has invalid type" % key)
		if content_id.is_empty():
			errors.append("%s has empty content_id" % key)
		if make_key(entry_type, content_id) != key:
			errors.append("%s key does not match type/content_id" % key)
		var identity := make_key(entry_type, content_id)
		if seen_content.has(identity):
			errors.append("duplicate identity %s" % identity)
		seen_content[identity] = true
	return errors
