class_name CombatData
extends RefCounted

# Player
var player_hp: int = 30
var player_max_hp: int = 30
var player_ward: int = 0

# Enemy
var enemy_hp: int = 40
var enemy_max_hp: int = 40
var enemy_ward: int = 0
var enemy_name: String = "Ink Golem"
var enemy_intent: Dictionary = {}
var is_boss: bool = false
var boss_id: String = ""
var boss_title: String = ""
var boss_rule_name: String = ""
var boss_rule_text: String = ""
var boss_intro_seen: bool = false

# Turn resources
var plays_left: int = 3
var redraws_left: int = 2
var hints_remaining: int = 3
var hand_size: int = 10
var turn_number: int = 1

# Deck state
var deck_state: Array = []
var hand_state: Array = []
var slot_state: Array = []
var discard_state: Array = []

# Combat metadata
var combat_seed: int = 0
var status_counters: Dictionary = {}
var boss_restrictions: Dictionary = {}
var active_relics: Array = []

func reset_turn_resources(plays: int = 3, redraws: int = 2) -> void:
	plays_left = plays
	redraws_left = redraws

func is_player_dead() -> bool:
	return player_hp <= 0

func is_enemy_dead() -> bool:
	return enemy_hp <= 0
