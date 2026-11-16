class_name TestCoreLogic
extends RefCounted

var passed_count: int = 0
var failed_count: int = 0
var failure_messages: Array[String] = []


func assert_true(cond: bool, msg: String) -> void:
	if cond:
		passed_count += 1
	else:
		failed_count += 1
		failure_messages.append("FAIL: " + msg)


func assert_false(cond: bool, msg: String) -> void:
	assert_true(not cond, msg)


func assert_eq_int(actual: int, expected: int, msg: String) -> void:
	assert_true(actual == expected, "%s (expected %d, got %d)" % [msg, expected, actual])


func assert_eq_str(actual: String, expected: String, msg: String) -> void:
	assert_true(actual == expected, "%s (expected '%s', got '%s')" % [msg, expected, actual])


func run_all() -> void:
	FailFast.test_capture_mode = true
	_test_fail_fast()
	_test_responsive_layout()
	_test_weighted_selector()
	_test_config_manager()
	_test_game_session()
	_test_rainbow_math()
	_test_audio_manager()
	_test_animal_manager()


func _test_fail_fast() -> void:
	# Happy path
	FailFast.clear_last_error()
	assert_true(FailFast.require_positive_int(10, "val"), "FailFast positive int happy path")
	assert_true(FailFast.require_positive_float(1.5, "val"), "FailFast positive float happy path")
	assert_true(FailFast.require_non_empty_str("abc", "val"), "FailFast non-empty str happy path")
	assert_false(FailFast.has_error(), "No error triggered on valid inputs")

	# Failure path 1: non-positive int
	FailFast.clear_last_error()
	assert_false(FailFast.require_positive_int(0, "count"), "FailFast rejects 0")
	assert_true(FailFast.has_error(), "Error recorded for 0")

	# Failure path 2: NaN float & empty string
	FailFast.clear_last_error()
	assert_false(FailFast.require_positive_float(NAN, "duration"), "FailFast rejects NaN")
	assert_true(FailFast.has_error(), "Error recorded for NaN")
	FailFast.clear_last_error()
	assert_false(FailFast.require_non_empty_str("   ", "symbol"), "FailFast rejects whitespace string")
	assert_true(FailFast.has_error(), "Error recorded for whitespace string")


func _test_responsive_layout() -> void:
	# Happy path 1: 27-inch monitor (1920x1080, 96 DPI -> 81.59 effective PPI)
	# Cards are capped at exact playing-card size (210x290) and identical for 3, 4, and 5 cards
	FailFast.clear_last_error()
	var m27_3: ResponsiveLayout.CardMetrics = ResponsiveLayout.compute_card_metrics(1920, 1080, 96, 3, 27.0)
	var m27_4: ResponsiveLayout.CardMetrics = ResponsiveLayout.compute_card_metrics(1920, 1080, 96, 4, 27.0)
	var m27_5: ResponsiveLayout.CardMetrics = ResponsiveLayout.compute_card_metrics(1920, 1080, 96, 5, 27.0)
	assert_eq_int(m27_3.card_width, 210, "27-inch monitor 3 cards width is 210")
	assert_eq_int(m27_3.card_height, 290, "27-inch monitor 3 cards height is 290")
	assert_eq_int(m27_4.card_width, m27_5.card_width, "27-inch monitor 4 and 5 cards have identical width")
	assert_eq_int(m27_3.card_width, m27_5.card_width, "27-inch monitor 3 and 5 cards have identical width")

	# Happy path 2: 10-inch tablet (1920x1200, 224 DPI / 10.1 inches)
	# Card size for 3, 4, and 5 cards is identical and defined by the 5-card fit
	var m10_3: ResponsiveLayout.CardMetrics = ResponsiveLayout.compute_card_metrics(1920, 1200, 224, 3, 10.1)
	var m10_4: ResponsiveLayout.CardMetrics = ResponsiveLayout.compute_card_metrics(1920, 1200, 224, 4, 10.1)
	var m10_5: ResponsiveLayout.CardMetrics = ResponsiveLayout.compute_card_metrics(1920, 1200, 224, 5, 10.1)
	assert_eq_int(m10_3.card_width, m10_5.card_width, "10-inch tablet 3-card width equals 5-card width")
	assert_eq_int(m10_4.card_width, m10_5.card_width, "10-inch tablet 4-card width equals 5-card width")
	assert_eq_int(m10_3.card_height, m10_5.card_height, "10-inch tablet 3-card height equals 5-card height")
	assert_eq_int(m10_3.font_size, m10_5.font_size, "10-inch tablet 3-card font size equals 5-card font size")
	assert_true(m10_5.card_width > 300, "10-inch tablet 5-card width is much larger in px than 27-inch monitor")
	assert_true(
		m10_5.screen_width_ratio > m27_5.screen_width_ratio * 1.35,
		"10-inch tablet cards occupy much more relative screen width than 27-inch monitor"
	)
	assert_true(
		m10_5.physical_width_inches <= ResponsiveLayout.CARD_MAX_INCHES_W + 0.05,
		"10-inch tablet card physical width does not exceed real playing card size"
	)

	# Happy path 3: 6.2-inch phone (2400x1080, 420 DPI / 6.2 inches)
	var m6_3: ResponsiveLayout.CardMetrics = ResponsiveLayout.compute_card_metrics(2400, 1080, 420, 3, 6.2)
	var m6_4: ResponsiveLayout.CardMetrics = ResponsiveLayout.compute_card_metrics(2400, 1080, 420, 4, 6.2)
	var m6_5: ResponsiveLayout.CardMetrics = ResponsiveLayout.compute_card_metrics(2400, 1080, 420, 5, 6.2)
	assert_eq_int(m6_3.card_width, m6_5.card_width, "Phone 3-card width equals 5-card width")
	assert_eq_int(m6_4.card_width, m6_5.card_width, "Phone 4-card width equals 5-card width")
	assert_eq_int(m6_3.card_height, m6_5.card_height, "Phone 3-card height equals 5-card height")
	assert_true(m6_5.screen_width_ratio >= 0.70, "Phone 5-card layout maximizes screen usage")
	assert_true(
		m6_5.physical_width_inches <= ResponsiveLayout.CARD_MAX_INCHES_W + 0.05,
		"Phone card physical width does not exceed real playing card size"
	)

	# Happy path 4: Config grid auto-wrapping & phone touch button sizing (26 cols on 27" desktop, 13 cols on 10" tablet & S23 phone)
	var cg27: ResponsiveLayout.ConfigGridMetrics = ResponsiveLayout.compute_config_grid_metrics(1920, 1080, 96, 27.0)
	var cg10: ResponsiveLayout.ConfigGridMetrics = ResponsiveLayout.compute_config_grid_metrics(1920, 1200, 224, 10.1)
	var cg_s23: ResponsiveLayout.ConfigGridMetrics = ResponsiveLayout.compute_config_grid_metrics(2340, 1080, 480, 0.0)
	assert_eq_int(cg27.columns_per_row, 26, "27-inch desktop uses 26 columns per row")
	assert_eq_int(cg10.columns_per_row, 13, "10-inch tablet auto-wraps to 13 columns per row")
	assert_true(cg10.lang_btn_width >= 480, "10-inch tablet language toggle is wide enough for font size")
	assert_true(cg10.mode_btn_width >= 750, "10-inch tablet mode toggle is wide enough for French/English labels")
	assert_eq_int(cg_s23.columns_per_row, 13, "Samsung S23 auto-wraps to 13 columns per row")
	assert_true(cg_s23.box_size >= 115, "Samsung S23 config checkboxes are large and touch-friendly (>= 115px)")
	assert_true(cg_s23.mode_btn_height >= 90, "Samsung S23 config mode buttons are tall and touch-friendly (>= 90px)")

	# Happy path 5: Samsung S23 (2340x1080, 480 DPI) menu title top clearance & score screen non-overlapping bounds
	var menu_s23: ResponsiveLayout.MenuMetrics = ResponsiveLayout.compute_menu_metrics(2340, 1080, 480, 0.0)
	assert_true(
		menu_s23.profile_dropdown_rect.size.x >= 200 and menu_s23.profile_dropdown_rect.size.y >= 40,
		"Samsung S23 profile dropdown has touch-friendly dimensions"
	)
	assert_true(menu_s23.profile_dropdown_font_size >= 16, "Samsung S23 profile dropdown font size is readable")
	assert_true(menu_s23.profile_dropdown_rect.position.y >= 10, "Samsung S23 profile dropdown has top clearance")
	assert_true(
		abs(menu_s23.profile_dropdown_rect.get_center().x - 2340 / 2) <= 1,
		"Samsung S23 profile dropdown is centered horizontally"
	)
	assert_true(
		menu_s23.profile_dropdown_rect.end.y < menu_s23.title_center.y - menu_s23.title_font_size / 2,
		"Samsung S23 profile dropdown sits strictly above title"
	)
	assert_true(
		menu_s23.title_center.y - menu_s23.title_font_size / 2 >= 120,
		"Samsung S23 menu title has generous top margin (>= 120px from top border)"
	)
	assert_true(
		menu_s23.play_rect.position.y >= menu_s23.title_center.y + menu_s23.title_font_size / 2 + 28,
		"Samsung S23 menu play button sits cleanly below title"
	)

	var menu_27: ResponsiveLayout.MenuMetrics = ResponsiveLayout.compute_menu_metrics(1920, 1080, 96, 27.0)
	assert_true(menu_27.profile_dropdown_rect.position.y >= 10, "27-inch desktop profile dropdown has top clearance")
	assert_true(
		abs(menu_27.profile_dropdown_rect.get_center().x - 1920 / 2) <= 1,
		"27-inch desktop profile dropdown is centered horizontally"
	)
	assert_true(
		menu_27.profile_dropdown_rect.end.y < menu_27.title_center.y - menu_27.title_font_size / 2,
		"27-inch desktop profile dropdown sits strictly above title"
	)
	assert_true(menu_27.profile_dropdown_font_size >= 16, "27-inch desktop profile dropdown font size is readable")

	var menu_phone: ResponsiveLayout.MenuMetrics = ResponsiveLayout.compute_menu_metrics(800, 400, 96, 6.0)
	assert_true(menu_phone.profile_dropdown_rect.position.y >= 10, "Compact phone profile dropdown has top clearance")
	assert_true(
		abs(menu_phone.profile_dropdown_rect.get_center().x - 800 / 2) <= 1,
		"Compact phone profile dropdown is centered horizontally"
	)
	assert_true(
		menu_phone.profile_dropdown_rect.end.y < menu_phone.title_center.y - menu_phone.title_font_size / 2,
		"Compact phone profile dropdown sits strictly above title"
	)
	assert_true(menu_phone.profile_dropdown_font_size >= 16, "Compact phone profile dropdown font size is readable")

	var score_s23: ResponsiveLayout.ScoreMetrics = ResponsiveLayout.compute_score_metrics(2340, 1080, 480, 0.0)
	assert_true(
		score_s23.stars_center_y - score_s23.star_radius >= 90,
		"Samsung S23 score screen stars have generous top margin (>= 90px from top border)"
	)
	var subtitle_top_y: int = score_s23.subtitle_center.y - score_s23.subtitle_font_size
	assert_true(
		score_s23.replay_rect.end.y <= subtitle_top_y - 20,
		"Samsung S23 score replay button stays well above subtitle text"
	)

	# Failure path 1: non-positive viewport dimensions across layout calculators
	FailFast.clear_last_error()
	ResponsiveLayout.compute_card_metrics(0, 1080, 96, 3, 0.0)
	assert_true(FailFast.has_error(), "ResponsiveLayout rejects viewport_w=0")

	FailFast.clear_last_error()
	ResponsiveLayout.compute_menu_metrics(2340, 0, 480, 0.0)
	assert_true(FailFast.has_error(), "compute_menu_metrics rejects viewport_h=0")

	FailFast.clear_last_error()
	ResponsiveLayout.compute_menu_metrics(0, 1080, 96, 27.0)
	assert_true(FailFast.has_error(), "compute_menu_metrics rejects viewport_w=0")

	FailFast.clear_last_error()
	ResponsiveLayout.compute_menu_metrics(1920, 1080, 0, 27.0)
	assert_true(FailFast.has_error(), "compute_menu_metrics rejects system_dpi=0")

	FailFast.clear_last_error()
	ResponsiveLayout.compute_score_metrics(2340, 1080, 0, 0.0)
	assert_true(FailFast.has_error(), "compute_score_metrics rejects system_dpi=0")

	# Failure path 2: invalid card_count or negative override_diag_inches
	FailFast.clear_last_error()
	ResponsiveLayout.compute_card_metrics(1920, 1080, 96, 0, 0.0)
	assert_true(FailFast.has_error(), "ResponsiveLayout rejects card_count=0")

	FailFast.clear_last_error()
	ResponsiveLayout.compute_effective_ppi(1920, 1080, 96, -5.0)
	assert_true(FailFast.has_error(), "ResponsiveLayout rejects negative override_diag_inches")


func _test_weighted_selector() -> void:
	# Happy path 1: Valid companion .uid file and initial unseen memory
	FailFast.clear_last_error()
	var uid_text: String = FileAccess.get_file_as_string("res://godot_scripts/weighted_selector.gd.uid").strip_edges()
	assert_true(
		ResourceUID.text_to_id(uid_text) != ResourceUID.INVALID_ID,
		"weighted_selector.gd.uid contains a valid ResourceUID"
	)

	var seeded_rng: RandomNumberGenerator = RandomNumberGenerator.new()
	seeded_rng.seed = 42
	var ws: WeightedSelector = WeightedSelector.new({}, seeded_rng)
	assert_false(FailFast.has_error(), "WeightedSelector initializes cleanly with empty memory")
	assert_eq_str(str(ws.get_memory_for_symbol("A")), "[0, 0, 0, 0, 0, 0, 0, 0]", "Unseen uppercase 'A' starts at all 0s")
	assert_eq_str(str(ws.get_memory_for_symbol("a")), "[0, 0, 0, 0, 0, 0, 0, 0]", "Unseen lowercase 'a' starts at all 0s")
	assert_eq_str(str(ws.get_memory_for_symbol("1")), "[0, 0, 0, 0, 0, 0, 0, 0]", "Unseen digit '1' starts at all 0s")

	# Happy path 2: Base weights and weight(x, r) match specification examples exactly
	assert_eq_int(WeightedSelector.compute_base_weight_from_history([0, 0, 0, 0, 0, 0, 0, 0]), 255, "All wrong/unseen base weight == 255")
	assert_eq_int(WeightedSelector.compute_base_weight_from_history([1, 1, 1, 1, 0, 0, 0, 0]), 240, "Recent 4 wrong base weight == 240")
	assert_eq_int(WeightedSelector.compute_base_weight_from_history([0, 0, 0, 0, 1, 1, 1, 1]), 15, "Old 4 wrong / recent 4 right base weight == 15")
	assert_eq_int(WeightedSelector.compute_base_weight_from_history([1, 1, 1, 1, 1, 1, 1, 1]), 0, "Mastered base weight == 0")

	# Happy path 3: record_guess shifts oldest->newest (0..7) and keeps uppercase/lowercase distinct
	for _i: int in range(4):
		ws.record_guess("A", true)
	for _i: int in range(4):
		ws.record_guess("A", false)
	for _i: int in range(4):
		ws.record_guess("a", false)
	for _i: int in range(4):
		ws.record_guess("a", true)

	assert_eq_str(str(ws.get_memory_for_symbol("A")), "[1, 1, 1, 1, 0, 0, 0, 0]", "Uppercase 'A' tracks oldest->newest separately")
	assert_eq_str(str(ws.get_memory_for_symbol("a")), "[0, 0, 0, 0, 1, 1, 1, 1]", "Lowercase 'a' tracks oldest->newest separately")
	assert_eq_str(str(ws.get_memory_for_symbol("1")), "[0, 0, 0, 0, 0, 0, 0, 0]", "Untouched '1' remains unseen")
	assert_eq_int(ws.compute_weight("A", 1), 241, "weight('A', 1) == 240 + 1")
	assert_eq_int(ws.compute_weight("a", 1), 16, "weight('a', 1) == 15 + 1")
	assert_eq_int(ws.compute_weight("a", 256), 271, "weight('a', 256) == 15 + 256")
	assert_eq_int(ws.compute_weight("a", 1024), 1039, "weight('a', 1024) == 15 + 1024")
	ws.record_guess("a", true)
	assert_eq_str(str(ws.get_memory_for_symbol("a")), "[0, 0, 0, 1, 1, 1, 1, 1]", "9th guess shifts oldest entry out")

	# Happy path 4: r schedule cycles through permutations of [1, 128, 256, 1024]
	for cycle: int in range(3):
		var seen_r: Dictionary = {}
		for _step: int in range(4):
			var r_val: int = ws.next_round_r()
			assert_true(r_val in [1, 128, 256, 1024], "r_val %d is valid schedule element (cycle %d)" % [r_val, cycle])
			seen_r[r_val] = true
		assert_eq_int(seen_r.size(), 4, "Every 4-round cycle covers all 4 r values without repeats (cycle %d)" % cycle)

	# Happy path 5: Weighted target & distractor distribution properties
	var dist_rng: RandomNumberGenerator = RandomNumberGenerator.new()
	dist_rng.seed = 2026
	var dist_mem: Dictionary = {
		"A": [1, 1, 1, 1, 1, 1, 1, 1],
		"B": [1, 1, 1, 1, 1, 1, 1, 1],
		"C": [1, 1, 1, 1, 1, 1, 1, 1],
		"D": [1, 1, 1, 1, 1, 1, 1, 1],
		"1": [1, 1, 1, 1, 1, 1, 1, 1],
	}
	var dist_ws: WeightedSelector = WeightedSelector.new(dist_mem, dist_rng)
	var a_lower_r1_hits: int = 0
	for _t: int in range(1000):
		if dist_ws.select_target(["A", "a"], 1) == "a":
			a_lower_r1_hits += 1
	assert_true(a_lower_r1_hits >= 980, "With r=1, unlearned 'a' (256) dominates mastered 'A' (1) (%d/1000)" % a_lower_r1_hits)

	var a_upper_r1024_hits: int = 0
	for _t: int in range(1000):
		if dist_ws.select_target(["A", "a"], 1024) == "A":
			a_upper_r1024_hits += 1
	assert_true(a_upper_r1024_hits >= 350, "With r=1024, mastered 'A' (1024 vs 1279) is still reviewed (%d/1000)" % a_upper_r1024_hits)

	var b_lower_dist_hits: int = 0
	var b_upper_dist_hits: int = 0
	var no_case_collision: bool = true
	for _t: int in range(600):
		var picks: Array[String] = dist_ws.select_distractors(["B", "b", "C", "D", "1"], 3)
		assert_eq_int(picks.size(), 3, "select_distractors returns requested count 3")
		if picks.has("B") and picks.has("b"):
			no_case_collision = false
		if picks.has("b"):
			b_lower_dist_hits += 1
		if picks.has("B"):
			b_upper_dist_hits += 1
	assert_true(no_case_collision, "select_distractors never picks both 'B' and 'b' in the same round")
	assert_true(
		b_lower_dist_hits > b_upper_dist_hits,
		"Distractor selection (r=256) favors unlearned 'b' (%d) over mastered 'B' (%d)" % [b_lower_dist_hits, b_upper_dist_hits]
	)
	assert_eq_int(dist_ws.select_distractors(["B", "C"], 0).size(), 0, "select_distractors with count=0 returns []")
	assert_false(FailFast.has_error(), "WeightedSelector happy paths completed without errors")

	# Failure paths: history validation, constructor, getters/recorders, weight, selection
	FailFast.clear_last_error()
	WeightedSelector.compute_base_weight_from_history([0, 0, 0, 0, 0, 0, 0])
	assert_true(FailFast.has_error(), "Rejects history array with length != 8")

	FailFast.clear_last_error()
	WeightedSelector.compute_base_weight_from_history([0, 2, 0, 0, 0, 0, 0, 0])
	assert_true(FailFast.has_error(), "Rejects history array containing value 2")

	FailFast.clear_last_error()
	WeightedSelector.validate_history_array([true, 0, 0, 0, 0, 0, 0, 0], "bad_bool")
	assert_true(FailFast.has_error(), "Rejects boolean element in history array")

	FailFast.clear_last_error()
	WeightedSelector.validate_history_array("not_an_array", "bad_type")
	assert_true(FailFast.has_error(), "Rejects non-Array history")

	FailFast.clear_last_error()
	WeightedSelector.new({"": [0, 0, 0, 0, 0, 0, 0, 0]})
	assert_true(FailFast.has_error(), "WeightedSelector rejects empty symbol key in initial memory")

	FailFast.clear_last_error()
	WeightedSelector.new({"A": [0, 1]})
	assert_true(FailFast.has_error(), "WeightedSelector rejects short history array in initial memory")

	FailFast.clear_last_error()
	ws.get_memory_for_symbol("")
	assert_true(FailFast.has_error(), "get_memory_for_symbol rejects empty string")

	FailFast.clear_last_error()
	ws.record_guess("   ", true)
	assert_true(FailFast.has_error(), "record_guess rejects whitespace string")

	FailFast.clear_last_error()
	ws.compute_weight("", 1)
	assert_true(FailFast.has_error(), "compute_weight rejects empty symbol")

	FailFast.clear_last_error()
	ws.compute_weight("A", 0)
	assert_true(FailFast.has_error(), "compute_weight rejects r=0")

	FailFast.clear_last_error()
	WeightedSelector.pick_weighted_index([1, 2], null)
	assert_true(FailFast.has_error(), "pick_weighted_index rejects null rng")

	FailFast.clear_last_error()
	var empty_w: Array[int] = []
	WeightedSelector.pick_weighted_index(empty_w, seeded_rng)
	assert_true(FailFast.has_error(), "pick_weighted_index rejects empty weights")

	FailFast.clear_last_error()
	WeightedSelector.pick_weighted_index([10, 0], seeded_rng)
	assert_true(FailFast.has_error(), "pick_weighted_index rejects zero weight")

	FailFast.clear_last_error()
	var empty_syms: Array[String] = []
	ws.select_target(empty_syms, 1)
	assert_true(FailFast.has_error(), "select_target rejects empty candidates")

	FailFast.clear_last_error()
	ws.select_target(["A", ""], 1)
	assert_true(FailFast.has_error(), "select_target rejects empty symbol in candidates")

	FailFast.clear_last_error()
	ws.select_target(["A", "B"], -5)
	assert_true(FailFast.has_error(), "select_target rejects negative r")

	FailFast.clear_last_error()
	ws.select_distractors(["B", "C"], -1)
	assert_true(FailFast.has_error(), "select_distractors rejects negative count")

	FailFast.clear_last_error()
	ws.select_distractors(["B", "b"], 2)
	assert_true(FailFast.has_error(), "select_distractors rejects insufficient distinct case-groups")

	FailFast.clear_last_error()
	WeightedSelector.shuffle_string_array(["A", "B"], null)
	assert_true(FailFast.has_error(), "shuffle_string_array rejects null rng")


func _test_config_manager() -> void:
	# Happy path 1: Multi-profile creation, switching active profile, rename, save, and reload
	FailFast.clear_last_error()
	var test_path: String = "user://test_config_unit.json"
	var default_cfg: ConfigManager.GameConfigData = ConfigManager.create_default_config()
	assert_true(default_cfg.validate(), "Default config with 6 profiles passes validation")
	assert_eq_int(default_cfg.profiles.size(), 6, "Default config has exactly 6 profiles")
	assert_eq_int(default_cfg.active_profile_index, 0, "Initial active profile is index 0")
	assert_eq_str(default_cfg.profiles[0].name, "Profile 1", "Profile 1 has default name")
	assert_eq_str(default_cfg.profiles[5].name, "Profile 6", "Profile 6 has default name")

	assert_true(default_cfg.set_active_profile_index(2), "Switches active profile to index 2")
	assert_eq_int(default_cfg.active_profile_index, 2, "Active profile index updated to 2")
	assert_true(default_cfg.rename_profile(2, "Luka"), "Renames profile 2 to 'Luka'")
	assert_eq_str(default_cfg.get_active_profile().name, "Luka", "Active profile name is now 'Luka'")

	default_cfg.selected_symbols = ["A", "B", "C", "D", "E", "1", "2"]
	default_cfg.ask_letter_sounds = true
	default_cfg.lang_english = true
	default_cfg.get_active_profile().symbol_memory = {
		"A": [1, 1, 1, 1, 1, 1, 1, 1],
		"a": [0, 0, 0, 0, 1, 1, 1, 1],
		"1": [1, 0, 1, 0, 1, 0, 1, 0],
	}
	assert_true(ConfigManager.save_config(default_cfg, test_path), "Multi-profile config saves to disk")

	var loaded: ConfigManager.GameConfigData = ConfigManager.load_config(test_path)
	assert_eq_int(loaded.profiles.size(), 6, "Loaded config has 6 profiles")
	assert_eq_int(loaded.active_profile_index, 2, "Loaded active profile index is preserved")
	assert_eq_str(loaded.get_active_profile().name, "Luka", "Loaded profile name 'Luka' preserved")
	assert_eq_int(loaded.selected_symbols.size(), 7, "Loaded profile symbols preserved")
	assert_true(loaded.ask_letter_sounds, "Loaded profile prompt mode preserved")
	assert_true(loaded.lang_english, "Loaded profile language preserved")
	assert_eq_str(
		str(loaded.get_active_profile().symbol_memory.get("A", [])),
		"[1, 1, 1, 1, 1, 1, 1, 1]",
		"Loaded profile preserves uppercase 'A' memory"
	)
	assert_eq_str(
		str(loaded.get_active_profile().symbol_memory.get("a", [])),
		"[0, 0, 0, 0, 1, 1, 1, 1]",
		"Loaded profile preserves lowercase 'a' memory"
	)
	assert_eq_str(
		str(loaded.get_active_profile().symbol_memory.get("1", [])),
		"[1, 0, 1, 0, 1, 0, 1, 0]",
		"Loaded profile preserves digit '1' memory"
	)
	assert_eq_int(loaded.profiles[0].symbol_memory.size(), 0, "Other profiles stay isolated with empty memory")

	var dup_p: ConfigManager.UserProfile = loaded.get_active_profile().duplicate_profile()
	(dup_p.symbol_memory["A"] as Array[int])[0] = 0
	assert_eq_int(
		(loaded.get_active_profile().symbol_memory["A"] as Array[int])[0],
		1,
		"duplicate_profile deep-copies symbol_memory without aliasing"
	)
	DirAccess.remove_absolute(ProjectSettings.globalize_path(test_path))

	# Happy path 2: Legacy single-profile migration to 6 profiles
	FailFast.clear_last_error()
	var legacy_path: String = "user://test_legacy_config.json"
	var legacy_payload: Dictionary = {
		"selected_symbols": ["A", "O", "U", "I", "E"],
		"ask_letter_names": true,
		"ask_letter_sounds": false,
		"lang_french": true,
		"lang_english": false
	}
	var f: FileAccess = FileAccess.open(legacy_path, FileAccess.WRITE)
	f.store_string(JSON.stringify(legacy_payload))
	f.close()

	var migrated: ConfigManager.GameConfigData = ConfigManager.load_config(legacy_path)
	assert_eq_int(migrated.profiles.size(), 6, "Legacy config migrates to 6 profiles")
	assert_eq_int(migrated.active_profile_index, 0, "Migrated active profile is index 0")
	assert_eq_int(migrated.profiles[0].selected_symbols.size(), 5, "Legacy symbols migrated to Profile 1")
	assert_eq_str(migrated.profiles[1].name, "Profile 2", "Profile 2 initialized with default name")
	DirAccess.remove_absolute(ProjectSettings.globalize_path(legacy_path))

	# Failure path 1: Empty or whitespace profile name
	FailFast.clear_last_error()
	var symbols: Array[String] = ["A", "B", "C", "D", "E"]
	var bad_name_p: ConfigManager.UserProfile = ConfigManager.UserProfile.new("   ", symbols, true, false)
	assert_false(bad_name_p.validate(), "Rejects empty/whitespace profile name")
	assert_true(FailFast.has_error(), "FailFast triggered for empty profile name")

	# Failure path 2: Profile index out of bounds
	FailFast.clear_last_error()
	assert_false(default_cfg.set_active_profile_index(99), "Rejects active index 99 out of bounds")
	assert_true(FailFast.has_error(), "FailFast triggered for index out of bounds")

	FailFast.clear_last_error()
	assert_false(default_cfg.rename_profile(0, "  "), "Rejects blank new name in rename_profile")
	assert_true(FailFast.has_error(), "FailFast triggered for blank name in rename_profile")

	# Failure path 3: Profile with < 5 distinct symbols or neither prompt mode/language
	FailFast.clear_last_error()
	var bad_syms: Array[String] = ["A", "a", "B", "b", "C", "c"]
	var bad_p1: ConfigManager.UserProfile = ConfigManager.UserProfile.new("P1", bad_syms, true, false)
	assert_false(bad_p1.validate(), "Rejects profile with < 5 case-insensitive distinct symbols")
	assert_true(FailFast.has_error(), "FailFast triggered for < 5 distinct symbols")

	FailFast.clear_last_error()
	var bad_p2: ConfigManager.UserProfile = ConfigManager.UserProfile.new("P2", symbols, false, false)
	assert_false(bad_p2.validate(), "Rejects profile with both prompt modes false")
	assert_true(FailFast.has_error(), "FailFast triggered for no prompt modes")

	FailFast.clear_last_error()
	var bad_p3: ConfigManager.UserProfile = ConfigManager.UserProfile.new("P3", symbols, true, false, false, false)
	assert_false(bad_p3.validate(), "Rejects profile with neither French nor English")
	assert_true(FailFast.has_error(), "FailFast triggered for no languages")

	FailFast.clear_last_error()
	var bad_sym_pool: Array[String] = ["A", "B", "C", "D", "99"]
	var bad_p4: ConfigManager.UserProfile = ConfigManager.UserProfile.new("P4", bad_sym_pool, true, false)
	assert_false(bad_p4.validate(), "Rejects unknown symbol '99'")
	assert_true(FailFast.has_error(), "FailFast triggered for unknown symbol")

	# Failure path 4: Invalid symbol_memory entries in UserProfile.validate() & from_dict()
	FailFast.clear_last_error()
	var bad_mem_p1: ConfigManager.UserProfile = ConfigManager.UserProfile.new(
		"P5", symbols, true, false, true, false, {"99": [0, 0, 0, 0, 0, 0, 0, 0]}
	)
	assert_false(bad_mem_p1.validate(), "Rejects unknown symbol '99' in symbol_memory")
	assert_true(FailFast.has_error(), "FailFast triggered for unknown symbol in symbol_memory")

	FailFast.clear_last_error()
	var bad_mem_p2: ConfigManager.UserProfile = ConfigManager.UserProfile.new(
		"P6", symbols, true, false, true, false, {"A": [0, 1]}
	)
	assert_false(bad_mem_p2.validate(), "Rejects invalid length in symbol_memory")
	assert_true(FailFast.has_error(), "FailFast triggered for invalid length in symbol_memory")

	FailFast.clear_last_error()
	ConfigManager.UserProfile.from_dict({"name": "BadDict", "symbol_memory": "not_a_dict"}, "BadDict")
	assert_true(FailFast.has_error(), "from_dict rejects non-Dictionary symbol_memory")

	FailFast.clear_last_error()
	ConfigManager.UserProfile.from_dict({"name": "BadBit", "symbol_memory": {"A": [0.0, 1.5, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]}}, "BadBit")
	assert_true(FailFast.has_error(), "from_dict rejects non-binary float 1.5 in symbol_memory")


func _test_game_session() -> void:
	# Happy path: 10 rounds progression, card counts (3, 4, 5), phonetic rules, scoring
	FailFast.clear_last_error()
	assert_eq_int(GameSession.get_symbol_count_for_round(1), 3, "Round 1 has 3 cards")
	assert_eq_int(GameSession.get_symbol_count_for_round(4), 3, "Round 4 has 3 cards")
	assert_eq_int(GameSession.get_symbol_count_for_round(5), 4, "Round 5 has 4 cards")
	assert_eq_int(GameSession.get_symbol_count_for_round(7), 4, "Round 7 has 4 cards")
	assert_eq_int(GameSession.get_symbol_count_for_round(8), 5, "Round 8 has 5 cards")
	assert_eq_int(GameSession.get_symbol_count_for_round(10), 5, "Round 10 has 5 cards")

	var pool: Array[String] = ["A", "B", "C", "K", "Q", "D", "E", "F", "1", "2"]
	var session: GameSession = GameSession.new(pool, false, true)
	assert_false(FailFast.has_error(), "GameSession initializes cleanly")
	assert_true(session.current_round.language == "FR", "Default session uses French")

	var bilingual_session: GameSession = GameSession.new(pool, true, false, true, true)
	assert_true(bilingual_session.current_round.language in ["FR", "EN"], "Bilingual session assigns valid language to round")

	for r: int in range(1, 11):
		var target: String = session.current_round.target_symbol
		assert_true(session.process_guess(target), "Guessing target solves round %d" % r)
		var has_next: bool = session.advance_to_next_round()
		if r < 10:
			assert_true(has_next, "Advances to next round after round %d" % r)
		else:
			assert_false(has_next, "Game ends after round 10")
	assert_eq_int(session.score, 10, "Perfect game scores 10")
	assert_eq_int(session.get_star_rating(), 3, "Score 10 gets 3 star rating")

	# Happy path 2: Weighted selection integration & first-attempt memory recording
	FailFast.clear_last_error()
	var mem: Dictionary = {}
	var sess_rng: RandomNumberGenerator = RandomNumberGenerator.new()
	sess_rng.seed = 99
	var shared_ws: WeightedSelector = WeightedSelector.new(mem, sess_rng)
	var weighted_pool: Array[String] = ["A", "a", "B", "C", "D", "1", "2"]
	var ws_session: GameSession = GameSession.new(weighted_pool, true, false, true, false, shared_ws)
	assert_true(ws_session.current_round.round_r in [1, 128, 256, 1024], "Round records valid r schedule value")

	# Round 1: Wrong guess first, then second wrong guess, then right guess -> memory records 0 once
	var r1_target: String = ws_session.current_round.target_symbol
	var r1_wrong: String = ""
	for sym: String in ws_session.current_round.displayed_symbols:
		if sym != r1_target:
			r1_wrong = sym
			break
	assert_false(ws_session.process_guess(r1_wrong), "Wrong guess returns false")
	assert_eq_int((mem[r1_target] as Array[int])[7], 0, "First-attempt wrong guess records 0 in memory[target][7]")
	assert_true(ws_session.process_guess(r1_target), "Subsequent right guess solves round")
	assert_eq_int((mem[r1_target] as Array[int])[7], 0, "Solving after a wrong guess does not overwrite 0 with 1")
	assert_eq_int(ws_session.score, 0, "Score stays 0 after failed first attempt")

	# Round 2: Right guess on first attempt -> memory records 1
	assert_true(ws_session.advance_to_next_round(), "Advances to round 2")
	var r2_target: String = ws_session.current_round.target_symbol
	assert_true(ws_session.process_guess(r2_target), "Direct right guess solves round 2")
	assert_eq_int((mem[r2_target] as Array[int])[7], 1, "First-attempt right guess records 1 in memory[target][7]")
	assert_eq_int(ws_session.score, 1, "Score increments to 1")

	# Check uniqueness (no duplicate case-insensitive letters on same board)
	var seen_upper_disp: Dictionary = {}
	for disp: String in ws_session.current_round.displayed_symbols:
		seen_upper_disp[disp.to_upper()] = true
	assert_eq_int(
		seen_upper_disp.size(),
		ws_session.current_round.displayed_symbols.size(),
		"Round displayed symbols have no duplicate case-insensitive letters"
	)

	# Failure path 1: initializing with < 5 symbols, duplicates reducing below 5, or empty pool entry
	FailFast.clear_last_error()
	var tiny_pool: Array[String] = ["A", "B", "C"]
	GameSession.new(tiny_pool, true, false)
	assert_true(FailFast.has_error(), "GameSession fails fast on < 5 symbols")

	FailFast.clear_last_error()
	GameSession.new(["A", "A", "B", "C", "D"], true, false)
	assert_true(FailFast.has_error(), "GameSession fails fast when deduplicated pool has < 5 symbols")

	FailFast.clear_last_error()
	GameSession.new(["A", "", "B", "C", "D", "E"], true, false)
	assert_true(FailFast.has_error(), "GameSession fails fast on empty symbol entry")

	# Failure path 2: advancing before solving or guessing after game over
	FailFast.clear_last_error()
	var s2: GameSession = GameSession.new(pool, true, false)
	s2.advance_to_next_round()
	assert_true(FailFast.has_error(), "Cannot advance round before target is solved")

	FailFast.clear_last_error()
	session.process_guess("A")
	assert_true(FailFast.has_error(), "Cannot guess after game is over")


func _test_rainbow_math() -> void:
	# Happy path
	FailFast.clear_last_error()
	assert_true(absf(RainbowMath.ease_out_cubic(0.0) - 0.0) < 0.001, "ease_out_cubic(0) == 0")
	assert_true(absf(RainbowMath.ease_out_cubic(1.0) - 1.0) < 0.001, "ease_out_cubic(1) == 1")
	var col: Color = RainbowMath.sample_rainbow_band_color(1.5, 0.85, 0.92, 0.35)
	assert_true(col.a == 1.0, "Rainbow color sample returns valid opaque Color")
	var drop: RainbowMath.StarDropState = RainbowMath.compute_star_drop_state(0.5, 0, -80.0, 200.0)
	assert_eq_int(drop.offset_y, 0, "Star drop settles at target_y after duration")
	var ent_scale: float = RainbowMath.compute_animal_entrance_scale(0.5, 0.45)
	assert_true(absf(ent_scale - 1.0) < 0.001, "Animal entrance scale settles at 1.0")

	# Failure path 1: invalid saturation / feather in sample_rainbow_band_color
	FailFast.clear_last_error()
	RainbowMath.sample_rainbow_band_color(0.0, 1.5, 0.9, 0.3)
	assert_true(FailFast.has_error(), "sample_rainbow_band_color rejects saturation > 1.0")

	FailFast.clear_last_error()
	RainbowMath.sample_rainbow_band_color(0.0, 0.8, 0.9, 1.0)
	assert_true(FailFast.has_error(), "sample_rainbow_band_color rejects feather >= 1.0")

	# Failure path 2: non-positive duration in compute_shake_offset & negative star_index
	FailFast.clear_last_error()
	RainbowMath.compute_shake_offset(0.1, 0.0)
	assert_true(FailFast.has_error(), "compute_shake_offset rejects duration <= 0")

	FailFast.clear_last_error()
	RainbowMath.compute_star_drop_state(0.1, -1, -80.0, 200.0)
	assert_true(FailFast.has_error(), "compute_star_drop_state rejects negative star_index")


func _test_audio_manager() -> void:
	# Happy path
	FailFast.clear_last_error()
	var am: AudioManager = AudioManager.new("res://assets/audio")
	am.set_voice("FEMALE")
	var p1: String = am.resolve_audio_path("a", "question", "NAME")
	assert_eq_str(p1, "res://assets/audio/voice_female/q_letter_A.mp3", "Female letter question path")
	var p2: String = am.resolve_audio_path("b", "ans_pos", "PHONETIC")
	assert_eq_str(p2, "res://assets/audio/voice_female/ans_pos_phonetic_B.mp3", "Phonetic positive path")
	assert_true(am.play_animal_sound(10), "Animal sound 10 loads and plays")
	am.stop_all()
	am.free()
	assert_false(FailFast.has_error(), "AudioManager happy path has no errors")

	# Failure path 1: invalid voice name
	var am_err: AudioManager = AudioManager.new("res://assets/audio")
	FailFast.clear_last_error()
	am_err.set_voice("ROBOT")
	assert_true(FailFast.has_error(), "AudioManager rejects invalid voice name")

	# Failure path 2: empty symbol or out-of-range animal score
	FailFast.clear_last_error()
	am_err.resolve_audio_path("", "question", "NAME")
	assert_true(FailFast.has_error(), "AudioManager rejects empty symbol")

	FailFast.clear_last_error()
	am_err.play_animal_sound(11)
	assert_true(FailFast.has_error(), "AudioManager rejects score 11")
	am_err.free()


func _test_animal_manager() -> void:
	# Happy path
	FailFast.clear_last_error()
	var mgr: AnimalManager = AnimalManager.new("res://assets/images/animals", "res://assets/videos/animals")
	var sub: String = AnimalManager.get_score_subtitle(10)
	assert_eq_str(sub, "Parfait ! - Perfect!", "Score 10 subtitle matches spec")
	var tex: Texture2D = mgr.get_animal_texture(9)
	assert_true(tex != null and tex.get_width() > 0, "Animal texture 9 loads")
	assert_true(mgr.has_video(9), "Score 9 OGV video exists")
	var vstream: VideoStream = mgr.load_video_stream(9)
	assert_true(vstream != null, "Score 9 VideoStream loads")
	assert_false(FailFast.has_error(), "AnimalManager happy path has no errors")

	# Failure path 1: negative score
	FailFast.clear_last_error()
	AnimalManager.get_score_subtitle(-1)
	assert_true(FailFast.has_error(), "AnimalManager rejects score -1")

	# Failure path 2: score > 10
	FailFast.clear_last_error()
	mgr.get_animal_texture(99)
	assert_true(FailFast.has_error(), "AnimalManager rejects score 99")
