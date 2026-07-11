extends SceneTree

const CombatDataScript = preload("res://scripts/combat_data.gd")
const CombatStateMachineScript = preload("res://scripts/combat_state_machine.gd")

func _init() -> void:
	var data = CombatDataScript.new()
	data.hand_state = [
		{"id": "z", "letter": "T", "baseScore": 1, "bonusScore": 0, "mult": 1, "state": "normal"},
		{"id": "a", "letter": "A", "baseScore": 1, "bonusScore": 0, "mult": 1, "state": "normal"},
		{"id": "m", "letter": "C", "baseScore": 3, "bonusScore": 0, "mult": 1, "state": "normal"}
	]
	data.enemy_ward = 2
	data.enemy_hp = 40
	var fsm = CombatStateMachineScript.new(data, 17)
	fsm.sort_hand()
	assert(str(data.hand_state[0].letter) == "A")
	assert(str(data.hand_state[1].letter) == "C")
	assert(str(data.hand_state[2].letter) == "T")
	var result: Dictionary = fsm.cast_spell("ACT", [0, 1, 2])
	assert(result.status == "accepted")
	assert(result.has("breakdown"))
	assert(float(result.breakdown.mult) >= 1.0)
	assert(bool(result.ward_broken))
	print("COMBAT POLISH TESTS PASSED")
	quit()
