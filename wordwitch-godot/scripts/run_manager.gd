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
		"0": {"type": "start", "next": ["1"]},
		"1": {"type": "combat", "next": ["2"]},
		"2": {"type": "shop", "next": ["3"]},
		"3": {"type": "event", "next": ["4"]},
		"4": {"type": "boss", "next": []}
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
		"combat", "boss":
			data.run_state = "COMBAT_ENCOUNTER"
		"shop":
			data.run_state = "SHOP_ENCOUNTER"
		"event":
			data.run_state = "EVENT_ENCOUNTER"
		_:
			data.run_state = "MAP_IDLE"
			
	return true
