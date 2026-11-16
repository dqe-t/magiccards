class_name WeightedSelector
extends RefCounted

const MEMORY_LENGTH: int = 8
const R_SCHEDULE_VALUES: Array[int] = [1, 128, 256, 1024]
const DISTRACTOR_R: int = 256

var memory: Dictionary = {}
var rng: RandomNumberGenerator = null
var r_permutation: Array[int] = []
var r_index: int = 0


## Returns an 8-slot array initialized to 0 (unseen / wrong) from oldest (0) to newest (7).
static func create_initial_history() -> Array[int]:
	return [0, 0, 0, 0, 0, 0, 0, 0]


## Validates that hist_variant is an Array of length 8 containing only integer 0 or 1 values.
static func validate_history_array(hist_variant: Variant, context_name: String) -> bool:
	if not FailFast.require_non_empty_str(context_name, "context_name"):
		return false
	if typeof(hist_variant) != TYPE_ARRAY:
		FailFast.fail("CRITICAL: %s must be an Array." % context_name)
		return false
	var arr: Array = hist_variant
	if arr.size() != MEMORY_LENGTH:
		FailFast.fail(
			"CRITICAL: %s must have length %d, got %d." % [context_name, MEMORY_LENGTH, arr.size()]
		)
		return false
	for i: int in range(arr.size()):
		var item: Variant = arr[i]
		if typeof(item) != TYPE_INT:
			FailFast.fail("CRITICAL: %s[%d] must be an integer (0 or 1)." % [context_name, i])
			return false
		var bit_val: int = int(item)
		if bit_val != 0 and bit_val != 1:
			FailFast.fail("CRITICAL: %s[%d] must be 0 or 1, got %d." % [context_name, i, bit_val])
			return false
	return true


## Validates a symbol-to-history dictionary (non-empty String keys, valid 8-bit arrays).
static func validate_memory_dict(mem: Dictionary) -> bool:
	for k_var: Variant in mem.keys():
		if typeof(k_var) != TYPE_STRING or str(k_var).strip_edges().is_empty():
			FailFast.fail("CRITICAL: memory keys must be non-empty strings, got '%s'." % str(k_var))
			return false
		var key_str: String = str(k_var)
		if not validate_history_array(mem[k_var], "memory['%s']" % key_str):
			return false
	return true


## Computes sum_{i=0..7} (1 - history[i]) * 2^i from oldest (i=0) to most recent (i=7).
static func compute_base_weight_from_history(history: Array) -> int:
	if not validate_history_array(history, "history"):
		return 0
	var total: int = 0
	for i: int in range(MEMORY_LENGTH):
		var bit_val: int = int(history[i])
		total += (1 - bit_val) * (1 << i)
	return total


## Selects a random index with probability proportional to strictly positive integer weights.
static func pick_weighted_index(weights: Array[int], p_rng: RandomNumberGenerator) -> int:
	if not FailFast.require_not_null(p_rng, "p_rng"):
		return -1
	if weights.is_empty():
		FailFast.fail("CRITICAL: weights must not be empty.")
		return -1
	var total_weight: int = 0
	for i: int in range(weights.size()):
		var w: int = weights[i]
		if w <= 0:
			FailFast.fail("CRITICAL: weights[%d] must be positive, got %d." % [i, w])
			return -1
		total_weight += w
	var roll: int = p_rng.randi_range(0, total_weight - 1)
	var cumulative: int = 0
	for i: int in range(weights.size()):
		cumulative += weights[i]
		if roll < cumulative:
			return i
	return weights.size() - 1


## Shuffles an Array[String] in-place using Fisher-Yates driven by p_rng for determinism.
static func shuffle_string_array(items: Array[String], p_rng: RandomNumberGenerator) -> void:
	if not FailFast.require_not_null(p_rng, "p_rng"):
		return
	for i: int in range(items.size() - 1, 0, -1):
		var j: int = p_rng.randi_range(0, i)
		if i != j:
			var tmp: String = items[i]
			items[i] = items[j]
			items[j] = tmp


func _init(p_memory: Dictionary = {}, p_rng: RandomNumberGenerator = null) -> void:
	if not validate_memory_dict(p_memory):
		return
	# Normalize entries to typed Array[int] in-place while retaining the shared dictionary reference.
	for k_var: Variant in p_memory.keys():
		var key_str: String = str(k_var)
		var raw_arr: Array = p_memory[k_var]
		var typed_arr: Array[int] = []
		for elem: Variant in raw_arr:
			typed_arr.append(int(elem))
		p_memory[key_str] = typed_arr
	self.memory = p_memory

	if p_rng != null:
		self.rng = p_rng
	else:
		self.rng = RandomNumberGenerator.new()
		self.rng.randomize()
	_repermute_r_schedule()


func _repermute_r_schedule() -> void:
	self.r_permutation = R_SCHEDULE_VALUES.duplicate()
	for i: int in range(self.r_permutation.size() - 1, 0, -1):
		var j: int = self.rng.randi_range(0, i)
		if i != j:
			var tmp: int = self.r_permutation[i]
			self.r_permutation[i] = self.r_permutation[j]
			self.r_permutation[j] = tmp
	self.r_index = 0


## Returns the 8-slot guess history for symbol (case-sensitive), defaulting to all 0s if unseen.
func get_memory_for_symbol(symbol: String) -> Array[int]:
	if not FailFast.require_non_empty_str(symbol, "symbol"):
		return []
	if self.memory.has(symbol):
		var raw: Variant = self.memory[symbol]
		if not validate_history_array(raw, "memory['%s']" % symbol):
			return []
		var arr: Array = raw
		var copy: Array[int] = []
		for elem: Variant in arr:
			copy.append(int(elem))
		return copy
	return create_initial_history()


## Shifts symbol history left by one slot and appends 1 (right) or 0 (wrong) at index 7.
func record_guess(symbol: String, is_correct: bool) -> Array[int]:
	if not FailFast.require_non_empty_str(symbol, "symbol"):
		return []
	var current: Array[int] = get_memory_for_symbol(symbol)
	if current.size() != MEMORY_LENGTH:
		return []
	var next_hist: Array[int] = []
	for i: int in range(1, MEMORY_LENGTH):
		next_hist.append(current[i])
	next_hist.append(1 if is_correct else 0)
	self.memory[symbol] = next_hist
	return next_hist.duplicate()


## Computes weight(symbol, r) = sum_{i=0..7} (1 - memory[symbol][i]) * 2^i + r.
func compute_weight(symbol: String, r: int) -> int:
	if not FailFast.require_non_empty_str(symbol, "symbol"):
		return 0
	if not FailFast.require_positive_int(r, "r"):
		return 0
	var hist: Array[int] = get_memory_for_symbol(symbol)
	if hist.is_empty():
		return 0
	return compute_base_weight_from_history(hist) + r


## Returns the next r value from the permuted [1, 128, 256, 1024] schedule, re-permuting on wrap.
func next_round_r() -> int:
	if self.r_permutation.size() != R_SCHEDULE_VALUES.size() or self.r_index >= self.r_permutation.size():
		_repermute_r_schedule()
	var val: int = self.r_permutation[self.r_index]
	self.r_index += 1
	return val


## Selects one target symbol from candidates with probability proportional to weight(x, r).
func select_target(candidates: Array[String], r: int) -> String:
	if candidates.is_empty():
		FailFast.fail("CRITICAL: candidates must not be empty.")
		return ""
	if not FailFast.require_positive_int(r, "r"):
		return ""
	var weights: Array[int] = []
	for sym: String in candidates:
		if not FailFast.require_non_empty_str(sym, "candidate symbol"):
			return ""
		weights.append(compute_weight(sym, r))
	var idx: int = pick_weighted_index(weights, self.rng)
	if idx < 0:
		return ""
	return candidates[idx]


## Selects count distinct-case distractors from candidates with probability proportional to weight(x, 256).
func select_distractors(candidates: Array[String], count: int) -> Array[String]:
	if not FailFast.require_non_negative_int(count, "count"):
		return []
	if count == 0:
		return []

	var distinct_upper: Dictionary = {}
	for sym: String in candidates:
		if not FailFast.require_non_empty_str(sym, "candidate symbol"):
			return []
		distinct_upper[sym.to_upper()] = true
	if distinct_upper.size() < count:
		FailFast.fail(
			"CRITICAL: Need at least %d distinct case-insensitive distractor groups, got %d."
			% [count, distinct_upper.size()]
		)
		return []

	var pool: Array[String] = candidates.duplicate()
	var selected: Array[String] = []
	for _step: int in range(count):
		var weights: Array[int] = []
		for sym: String in pool:
			weights.append(compute_weight(sym, DISTRACTOR_R))
		var idx: int = pick_weighted_index(weights, self.rng)
		if idx < 0:
			return []
		var chosen: String = pool[idx]
		selected.append(chosen)
		var chosen_upper: String = chosen.to_upper()
		var next_pool: Array[String] = []
		for sym: String in pool:
			if sym.to_upper() != chosen_upper:
				next_pool.append(sym)
		pool = next_pool
	return selected
