class_name DictionaryCore
extends RefCounted

var _words: PackedStringArray = []
var _size: int = 0

func _init(dict_path: String = ""):
	var resolved_path := dict_path
	if resolved_path.is_empty():
		resolved_path = _resolve_dictionary_path()
	var file = FileAccess.open(resolved_path, FileAccess.READ)
	if not file:
		push_error("Could not open dictionary file. Tried: " + resolved_path)
		return
		
	# FileAccess reads little-endian by default
	var n = file.get_32()
	_words.resize(n)
	var prev = ""
	for i in range(n):
		var shared = file.get_8()
		var suffix_len = file.get_8()
		var suffix = file.get_buffer(suffix_len).get_string_from_ascii()
		var word = prev.substr(0, shared) + suffix
		_words[i] = word
		prev = word
	
	_size = n
	file.close()

func is_loaded() -> bool:
	return _size > 0

func _resolve_dictionary_path() -> String:
	var packaged_path := "res://assets/dict.bin"
	if FileAccess.file_exists(packaged_path):
		return packaged_path
	var project_root := ProjectSettings.globalize_path("res://")
	var migration_source := project_root.path_join("../public/assets/dict.bin").simplify_path()
	if FileAccess.file_exists(migration_source):
		return migration_source
	return packaged_path

func is_word(w: String) -> bool:
	var lower = w.to_lower()
	return _binary_search_exact(lower) != -1

func has_prefix(p: String) -> bool:
	var lower = p.to_lower()
	var idx = _lower_bound(lower)
	if idx >= _size: return false
	return _words[idx].begins_with(lower)

func get_size() -> int:
	return _size

func _binary_search_exact(target: String) -> int:
	var lo = 0
	var hi = _size - 1
	while lo <= hi:
		var mid = (lo + hi) >> 1
		var w = _words[mid]
		if w == target: return mid
		if w < target: lo = mid + 1
		else: hi = mid - 1
	return -1

func _lower_bound(target: String) -> int:
	var lo = 0
	var hi = _size
	while lo < hi:
		var mid = (lo + hi) >> 1
		if _words[mid] < target: lo = mid + 1
		else: hi = mid
	return lo
