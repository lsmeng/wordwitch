extends Node

const RunDataScript = preload("res://scripts/run_data.gd")
const RunManagerScript = preload("res://scripts/run_manager.gd")
const CombatDataScript = preload("res://scripts/combat_data.gd")
const RunSaveScript = preload("res://scripts/run_save.gd")

var run_data: RefCounted
var run_manager: RefCounted
var active_combat: RefCounted

func _ready() -> void:
	if not _load_saved_run():
		ensure_run()

func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_PAUSED or what == NOTIFICATION_WM_CLOSE_REQUEST:
		save_run()

func ensure_run() -> void:
	if run_data != null and run_manager != null:
		return
	run_data = RunDataScript.new()
	run_manager = RunManagerScript.new(run_data)
	run_manager.initialize_run(int(Time.get_unix_time_from_system()) % 100000)
	save_run()

func reset_run(seed: int = -1) -> void:
	run_data = RunDataScript.new()
	run_manager = RunManagerScript.new(run_data)
	var resolved_seed := seed if seed >= 0 else int(Time.get_unix_time_from_system()) % 100000
	run_manager.initialize_run(resolved_seed)
	active_combat = null
	RunSaveScript.delete_from_disk()
	save_run()

func begin_current_combat() -> RefCounted:
	ensure_run()
	if active_combat != null:
		return active_combat
	var combat = run_data.start_combat()
	combat.deck_state = _build_letterpress_deck()
	var node_info: Dictionary = run_data.map_topology.get(str(run_data.current_node_id), {})
	if str(node_info.get("type", "combat")) == "boss" and not combat.is_boss:
		_configure_chapter_boss(combat)
	active_combat = combat
	run_data.run_state = "COMBAT_ENCOUNTER"
	save_run()
	return active_combat

func resolve_active_combat(victory: bool) -> void:
	ensure_run()
	if active_combat == null:
		return
	var node_info: Dictionary = run_data.map_topology.get(str(run_data.current_node_id), {})
	var node_type := str(node_info.get("type", "combat"))
	run_data.resolve_combat(active_combat, victory)
	if victory:
		var reward := int(active_combat.status_counters.get("reward_gold", 45 if node_type == "boss" else 25))
		run_data.gold += reward
		run_data.run_state = "RUN_WON" if node_type == "boss" else "MAP_IDLE"
		if node_type == "boss":
			_record_meta_run_end(true, 1)
	else:
		_record_meta_run_end(false, 1)
	active_combat = null
	save_run()

func _record_meta_run_end(victory: bool, chapter: int) -> void:
	var profile := get_node_or_null("/root/MetaProfile")
	if profile != null:
		profile.record_run_end(victory, chapter)

func abandon_active_combat() -> void:
	active_combat = null
	if run_data != null and run_data.run_state != "RUN_OVER":
		run_data.run_state = "MAP_IDLE"
	save_run()

func buy_relic(relic_id: String, price: int) -> bool:
	ensure_run()
	if run_data.global_relics.has(relic_id) or int(run_data.gold) < price:
		return false
	run_data.gold -= price
	run_data.global_relics.append(relic_id)
	save_run()
	return true

func buy_heal(amount: int, price: int) -> bool:
	ensure_run()
	if int(run_data.gold) < price or int(run_data.current_hp) >= int(run_data.max_hp):
		return false
	run_data.gold -= price
	run_data.current_hp = min(int(run_data.max_hp), int(run_data.current_hp) + amount)
	save_run()
	return true

func buy_letter_upgrade(price: int) -> bool:
	ensure_run()
	if int(run_data.gold) < price:
		return false
	run_data.gold -= price
	var upgraded := false
	for tile in run_data.global_deck:
		if tile is Dictionary:
			tile["bonusScore"] = int(tile.get("bonusScore", 0)) + 1
			upgraded = true
			break
	if not upgraded:
		run_data.global_deck.append({"id": "shop-upgrade", "letter": "E", "baseScore": 1, "bonusScore": 1, "mult": 1, "state": "normal"})
	save_run()
	return true

func apply_event_choice(choice_id: String, event_id: String = "sealed_folio") -> Dictionary:
	ensure_run()
	match choice_id:
		"blood_ink":
			if int(run_data.current_hp) <= 5:
				return {"accepted": false, "message": "You are too weak to sign in blood."}
			run_data.current_hp -= 5
			run_data.gold += 35
			return {"accepted": true, "message": "The folio drinks five life. Thirty-five gold seals spill free."}
		"restore":
			var before := int(run_data.current_hp)
			run_data.current_hp = min(int(run_data.max_hp), before + 8)
			return {"accepted": true, "message": "Warm wax closes your wounds. Restored %d life." % (int(run_data.current_hp) - before)}
		"take_relic":
			if run_data.global_relics.has("tiny-titan"):
				return {"accepted": false, "message": "The miniature press has already chosen you."}
			run_data.global_relics.append("tiny-titan")
			run_data.current_hp = max(1, int(run_data.current_hp) - 3)
			return {"accepted": true, "message": "You bind the Tiny Titan. Its weight costs three life."}
		"library_relic":
			if event_id != "old_library":
				return {"accepted": false, "message": "That page does not belong here."}
			if int(run_data.current_hp) <= 5:
				return {"accepted": false, "message": "The forbidden index would finish you."}
			if run_data.global_relics.has("long-tail"):
				return {"accepted": false, "message": "You already carry the Long Tail inscription."}
			run_data.current_hp -= 5
			run_data.global_relics.append("long-tail")
			return {"accepted": true, "message": "Five life stains the index. Long Tail binds itself to your press."}
		"library_gold":
			if event_id != "old_library":
				return {"accepted": false, "message": "There is no brass clasp here."}
			run_data.gold += 28
			return {"accepted": true, "message": "The clasp sells for twenty-eight gold."}
		"library_leave":
			if event_id != "old_library":
				return {"accepted": false, "message": "The folio remains closed."}
			return {"accepted": true, "message": "You close the old book before it learns your name."}
		_:
			return {"accepted": false, "message": "The folio remains closed."}

func finish_non_combat_encounter() -> void:
	ensure_run()
	run_data.run_state = "MAP_IDLE"
	save_run()

func save_run() -> bool:
	if run_data == null:
		return false
	return RunSaveScript.save_to_disk(run_data, active_combat)

func _load_saved_run() -> bool:
	var loaded: Dictionary = RunSaveScript.load_from_disk()
	if loaded.has("error"):
		return false
	run_data = loaded.get("run_data")
	active_combat = loaded.get("active_combat")
	if run_data == null:
		return false
	run_manager = RunManagerScript.new(run_data)
	return true

func _configure_chapter_boss(combat: RefCounted) -> void:
	combat.is_boss = true
	combat.boss_id = "silence-warden"
	combat.boss_title = "FIRST KEEPER OF THE FORBIDDEN PRESS"
	combat.enemy_name = "The Silence Warden"
	combat.enemy_max_hp = 90
	combat.enemy_hp = 90
	combat.enemy_ward = 18
	combat.boss_rule_name = "SILENCE WARD"
	combat.boss_rule_text = "Words containing S cannot be stamped."
	combat.boss_restrictions = {"no_s": true}

func _build_letterpress_deck() -> Array:
	var scores := {
		"A": 1, "B": 3, "C": 3, "D": 2, "E": 1, "F": 4, "G": 2,
		"H": 4, "I": 1, "J": 8, "K": 5, "L": 1, "M": 3, "N": 1,
		"O": 1, "P": 3, "Q": 10, "R": 1, "S": 1, "T": 1, "U": 1,
		"V": 4, "W": 4, "X": 8, "Y": 4, "Z": 10
	}
	var distribution := {
		"A": 9, "B": 2, "C": 2, "D": 4, "E": 12, "F": 2, "G": 3,
		"H": 2, "I": 9, "J": 1, "K": 1, "L": 4, "M": 2, "N": 6,
		"O": 8, "P": 2, "Q": 1, "R": 6, "S": 4, "T": 6, "U": 4,
		"V": 2, "W": 2, "X": 1, "Y": 2, "Z": 1
	}
	var deck: Array = []
	var tile_id := 0
	for letter in distribution:
		for _i in range(int(distribution[letter])):
			deck.append({
				"id": str(tile_id),
				"letter": letter,
				"baseScore": int(scores[letter]),
				"bonusScore": 0,
				"mult": 1,
				"state": "normal"
			})
			tile_id += 1
	var permanent_bonus := 0
	for entry in run_data.global_deck:
		if entry is Dictionary:
			permanent_bonus += int(entry.get("bonusScore", 0))
	if permanent_bonus > 0 and not deck.is_empty():
		deck[0]["bonusScore"] = permanent_bonus
	return deck
