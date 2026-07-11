extends SceneTree

const CombatDataScript = preload("res://scripts/combat_data.gd")
const CombatStateMachineScript = preload("res://scripts/combat_state_machine.gd")
const CombatSaveScript = preload("res://scripts/combat_save.gd")

func _initialize() -> void:
	var data = CombatDataScript.new()
	data.is_boss = true
	data.boss_id = "silence-warden"
	data.boss_title = "FIRST KEEPER OF THE FORBIDDEN PRESS"
	data.boss_rule_name = "SILENCE WARD"
	data.boss_rule_text = "Words containing S cannot be stamped."
	data.boss_restrictions = {"no_s": true}
	data.enemy_name = "The Silence Warden"
	data.enemy_max_hp = 90
	data.enemy_hp = 90
	data.enemy_ward = 18
	data.deck_state = [
		{"id":"c","letter":"C","baseScore":3,"bonusScore":0,"mult":1,"state":"normal"},
		{"id":"a","letter":"A","baseScore":1,"bonusScore":0,"mult":1,"state":"normal"},
		{"id":"t","letter":"T","baseScore":1,"bonusScore":0,"mult":1,"state":"normal"}
	]
	var fsm = CombatStateMachineScript.new(data, 17)
	fsm.init_combat()
	fsm.start_turn()
	assert(data.enemy_intent.get("type", "") in ["attack", "defend", "curse", "restrict"])
	var saved: Dictionary = CombatSaveScript.serialize(data, "PLAYER_ACTION")
	var restored = CombatSaveScript.deserialize(saved)
	assert(restored.is_boss)
	assert(restored.boss_id == "silence-warden")
	assert(restored.enemy_max_hp == 90)
	assert(bool(restored.boss_restrictions.get("no_s", false)))
	assert(restored.boss_rule_name == "SILENCE WARD")
	print("BOSS PRESENTATION TESTS PASSED")
	quit(0)
