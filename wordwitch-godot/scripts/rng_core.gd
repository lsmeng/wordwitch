class_name RngCore
extends RefCounted

var _state: int = 0

func _init(seed: int = 0):
	_state = cast_unsigned32(seed)

func cast_signed32(val: int) -> int:
	val = val & 0xFFFFFFFF
	if val & 0x80000000 != 0:
		return val - 0x100000000
	return val

func cast_unsigned32(val: int) -> int:
	return val & 0xFFFFFFFF

func next() -> float:
	var a = cast_signed32(_state)
	a = cast_signed32(a + 0x6d2b79f5)
	_state = a
	var a_u = cast_unsigned32(a)
	var t = cast_signed32( cast_signed32(a ^ (a_u >> 15)) * cast_signed32(1 | a) )
	var t_u = cast_unsigned32(t)
	var imul2 = cast_signed32( cast_signed32(t ^ (t_u >> 7)) * cast_signed32(61 | t) )
	t = cast_signed32(t + imul2) ^ t
	var t_u2 = cast_unsigned32(t)
	var res = cast_unsigned32(t ^ (t_u2 >> 14))
	return float(res) / 4294967296.0

func rand_int(max_val: int) -> int:
	return int(floor(next() * max_val))

func pick(arr: Array):
	if arr.is_empty():
		return null
	return arr[rand_int(arr.size())]

func shuffle(arr: Array) -> Array:
	var out = arr.duplicate()
	for i in range(out.size() - 1, 0, -1):
		var j = rand_int(i + 1)
		var tmp = out[i]
		out[i] = out[j]
		out[j] = tmp
	return out
