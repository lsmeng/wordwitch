class_name RunManager
extends RefCounted

var data: RunData

func _init(run_data: RunData):
	data = run_data

func initialize_run(seed: int) -> void:
	data.run_seed = seed
	data.current_node_id = 0
	data.global_deck = ["A", "B", "C", "D", "E", "E", "I", "I", "O", "T", "S", "R"]
	data.global_relics = []
	data.gold = 150
	data.max_hp = 30
	data.current_hp = 30
	data.run_state = "MAP_IDLE"
	data.active_combat_save = {}
	
	data.map_topology = {
		"0": {"type": "start", "next": ["1", "2"]},
		"1": {"type": "combat", "encounter_id": "slime_easy", "next": ["3", "4"]},
		"2": {"type": "combat", "encounter_id": "raven_flock", "next": ["4", "5"]},
		"3": {"type": "shop", "next": ["6"]},
		"4": {"type": "event", "event_id": "old_library", "next": ["6", "7"]},
		"5": {"type": "elite", "encounter_id": "living_book", "next": ["7"]},
		"6": {"type": "combat", "encounter_id": "apprentice_witch", "next": ["8"]},
		"7": {"type": "shop", "next": ["8"]},
		"8": {"type": "boss", "encounter_id": "chapter_one_boss", "next": []}
	}

func move_to_node(node_id: int) -> bool:
	var next_nodes = data.get_next_available_nodes()
	var valid = false
	for n in next_nodes:
		if int(n) == node_id:
			valid = true
			break
			
	if not valid:
		return false
		
	data.current_node_id = node_id
	
	var node_type = data.map_topology[str(node_id)].get("type", "unknown")
	match node_type:
		"combat", "elite", "boss":
			data.run_state = "COMBAT_ENCOUNTER"
		"shop":
			data.run_state = "SHOP_ENCOUNTER"
		"event":
			data.run_state = "EVENT_ENCOUNTER"
		_:
			data.run_state = "MAP_IDLE"
			
	return true
