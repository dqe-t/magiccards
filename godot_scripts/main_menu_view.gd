class_name MainMenuView
extends RefCounted

var screen_w: int
var screen_h: int
var system_dpi: int
var override_diag_inches: float

var btn_play: UIWidgets.UIIconButton = null
var btn_config: UIWidgets.UIIconButton = null
var btn_quit: UIWidgets.UIIconButton = null
var profile_dropdown: UIWidgets.UIDropdown = null
var metrics: ResponsiveLayout.MenuMetrics = null
var anim_time: float = 0.0
var custom_title: String = ""
var config: ConfigManager.GameConfigData = null
var config_save_path: String = ""


func _init(
	p_screen_w: int,
	p_screen_h: int,
	p_system_dpi: int,
	p_override_diag_inches: float,
	p_config: ConfigManager.GameConfigData = null,
	p_config_save_path: String = ""
) -> void:
	if not FailFast.require_positive_int(p_screen_w, "p_screen_w"):
		return
	if not FailFast.require_positive_int(p_screen_h, "p_screen_h"):
		return
	if not FailFast.require_positive_int(p_system_dpi, "p_system_dpi"):
		return
	if p_config == null:
		if not p_config_save_path.is_empty():
			FailFast.fail("CRITICAL: p_config must not be null when p_config_save_path is provided.")
			return
		self.config = ConfigManager.create_default_config()
		self.config_save_path = ""
	else:
		self.config = p_config
		if not p_config_save_path.is_empty():
			if not FailFast.require_non_empty_str(p_config_save_path, "p_config_save_path"):
				return
			self.config_save_path = p_config_save_path

	self.screen_w = p_screen_w
	self.screen_h = p_screen_h
	self.system_dpi = p_system_dpi
	self.override_diag_inches = p_override_diag_inches
	_rebuild_layout()


func resize(
	p_screen_w: int,
	p_screen_h: int,
	p_system_dpi: int,
	p_override_diag_inches: float
) -> void:
	if not FailFast.require_positive_int(p_screen_w, "p_screen_w"):
		return
	if not FailFast.require_positive_int(p_screen_h, "p_screen_h"):
		return
	if not FailFast.require_positive_int(p_system_dpi, "p_system_dpi"):
		return

	self.screen_w = p_screen_w
	self.screen_h = p_screen_h
	self.system_dpi = p_system_dpi
	self.override_diag_inches = p_override_diag_inches
	_rebuild_layout()


func _rebuild_layout() -> void:
	self.metrics = ResponsiveLayout.compute_menu_metrics(
		self.screen_w,
		self.screen_h,
		self.system_dpi,
		self.override_diag_inches
	)
	var play_r: Rect2i = self.metrics.play_rect
	var cfg_r: Rect2i = self.metrics.config_rect
	var quit_r: Rect2i = self.metrics.quit_rect

	self.btn_play = UIWidgets.UIIconButton.new(
		play_r,
		"PLAY",
		Color8(20, 20, 25),
		Color8(50, 50, 60),
		Color.WHITE,
		maxi(18, int(round(float(play_r.size.x) * 0.22))),
		Color8(20, 20, 25),
		0
	)
	self.btn_config = UIWidgets.UIIconButton.new(
		cfg_r,
		"GEAR",
		Color.WHITE,
		Color8(240, 240, 245),
		Color8(20, 20, 25),
		maxi(12, int(round(float(cfg_r.size.x) * 0.22))),
		Color8(20, 20, 25),
		3
	)
	self.btn_quit = UIWidgets.UIIconButton.new(
		quit_r,
		"EXIT",
		Color.WHITE,
		Color8(240, 240, 245),
		Color8(20, 20, 25),
		maxi(12, int(round(float(quit_r.size.x) * 0.22))),
		Color8(20, 20, 25),
		3
	)

	var was_open: bool = self.profile_dropdown.is_open if self.profile_dropdown != null else false
	var names: Array[String] = _get_profile_names()
	var active_idx: int = clampi(self.config.active_profile_index, 0, maxi(0, names.size() - 1)) if self.config != null else 0
	self.profile_dropdown = UIWidgets.UIDropdown.new(
		self.metrics.profile_dropdown_rect,
		names,
		active_idx,
		self.screen_h
	)
	self.profile_dropdown.is_open = was_open


func _get_profile_names() -> Array[String]:
	var names: Array[String] = []
	if self.config == null:
		return names
	for p: ConfigManager.UserProfile in self.config.profiles:
		names.append(p.name)
	return names


func bind_config(p_config: ConfigManager.GameConfigData, p_config_save_path: String) -> bool:
	if not FailFast.require_not_null(p_config, "p_config"):
		return false
	if not FailFast.require_non_empty_str(p_config_save_path, "p_config_save_path"):
		return false
	self.config = p_config
	self.config_save_path = p_config_save_path
	sync_from_config()
	return true


func sync_from_config() -> void:
	if not FailFast.require_not_null(self.config, "config"):
		return
	if self.profile_dropdown != null:
		var names: Array[String] = _get_profile_names()
		var idx: int = clampi(self.config.active_profile_index, 0, maxi(0, names.size() - 1))
		self.profile_dropdown.set_items(names, idx)
		self.profile_dropdown.close()
	set_custom_title(MainMenuView.get_title_for_profile_or_system(self.config.get_active_profile()))


func select_profile(idx: int) -> bool:
	if not FailFast.require_not_null(self.config, "config"):
		return false
	if not self.config.set_active_profile_index(idx):
		return false
	if self.profile_dropdown != null:
		self.profile_dropdown.set_selected_index(idx)
	if not self.config_save_path.is_empty():
		if not ConfigManager.save_config(self.config, self.config_save_path):
			return false
	set_custom_title(MainMenuView.get_title_for_profile_or_system(self.config.get_active_profile()))
	return true


func handle_key(keycode: int) -> bool:
	if self.profile_dropdown == null:
		return false
	if keycode == KEY_DOWN:
		var next_idx: int = self.profile_dropdown.step_selection(1)
		return select_profile(next_idx)
	if keycode == KEY_UP:
		var prev_idx: int = self.profile_dropdown.step_selection(-1)
		return select_profile(prev_idx)
	if self.profile_dropdown.is_open and (keycode == KEY_ESCAPE or keycode == KEY_ENTER or keycode == KEY_KP_ENTER or keycode == KEY_SPACE):
		self.profile_dropdown.close()
		return true
	return false


func update(dt: float) -> void:
	if not FailFast.require_non_negative_float(dt, "dt"):
		return
	self.anim_time += dt


func handle_click(pos: Vector2i) -> String:
	if self.profile_dropdown != null:
		var dd_res: Dictionary = self.profile_dropdown.handle_click(pos)
		var dd_action: String = str(dd_res.get("action", "NONE"))
		if dd_action == "SELECT":
			select_profile(int(dd_res.get("index", 0)))
			return ""
		if dd_action == "TOGGLE" or dd_action == "DISMISS":
			return ""

	if self.btn_play != null and self.btn_play.is_clicked(pos):
		return "PLAY"
	if self.btn_config != null and self.btn_config.is_clicked(pos):
		return "CONFIG"
	if self.btn_quit != null and self.btn_quit.is_clicked(pos):
		return "QUIT"
	return ""


static func compute_title_char_color(
	char_x: float,
	total_w: float,
	anim_t: float
) -> Color:
	if is_nan(anim_t) or is_inf(anim_t):
		FailFast.fail("CRITICAL: anim_t must be a valid number.")
		return Color8(20, 20, 25)
	if total_w <= 0.0:
		FailFast.fail("CRITICAL: total_w must be positive.")
		return Color8(20, 20, 25)

	var base_col: Color = Color8(20, 20, 25)
	var cycle: float = 4.5
	var prog: float = fposmod(anim_t, cycle) / cycle
	var sweep_span: float = total_w + 320.0
	var center_u: float = prog * (sweep_span + 280.0) - 140.0
	var dist: float = absf(char_x - center_u) / 160.0
	if dist < 1.0:
		var blend: float = 0.5 * (1.0 + cos(dist * PI))
		var rb: Color = RainbowMath.sample_rainbow_band_color((char_x / 42.0) - anim_t * 2.5, 0.85, 0.92, 0.35)
		return base_col.lerp(rb, blend)
	return base_col


static func get_default_title() -> String:
	return "LES CARTES MAGIQUES" if ConfigManager.is_system_french() else "MAGIC CARDS"


static func get_title_for_profile_or_system(_profile: ConfigManager.UserProfile = null) -> String:
	return get_default_title()


func set_custom_title(p_title: String) -> void:
	self.custom_title = p_title


func get_title_text() -> String:
	if not self.custom_title.is_empty():
		return self.custom_title
	return get_default_title()


func render(
	canvas: CanvasItem,
	fm: FontManager,
	mouse_pos: Vector2i,
	is_mouse_down: bool
) -> void:
	if not FailFast.require_not_null(canvas, "canvas"):
		return
	if not FailFast.require_not_null(fm, "fm"):
		return

	canvas.draw_rect(Rect2(0.0, 0.0, float(self.screen_w), float(self.screen_h)), Color.WHITE, true)

	var title_text: String = get_title_text()
	var title_font: Font = fm.get_title_font()
	var fsize: int = self.metrics.title_font_size
	var full_sz: Vector2 = title_font.get_string_size(title_text, HORIZONTAL_ALIGNMENT_LEFT, -1, fsize)
	var ascent: float = title_font.get_ascent(fsize)
	var start_x: float = float(self.metrics.title_center.x) - full_sz.x * 0.5
	var baseline_y: float = float(self.metrics.title_center.y) + ascent * 0.36

	var cursor_x: float = start_x
	for i: int in range(title_text.length()):
		var ch: String = title_text.substr(i, 1)
		var ch_w: float = title_font.get_string_size(ch, HORIZONTAL_ALIGNMENT_LEFT, -1, fsize).x
		var col: Color = compute_title_char_color(cursor_x - start_x + ch_w * 0.5, maxf(1.0, full_sz.x), self.anim_time)
		canvas.draw_string(title_font, Vector2(cursor_x, baseline_y), ch, HORIZONTAL_ALIGNMENT_LEFT, -1, fsize, col)
		cursor_x += ch_w

	var dd_open: bool = self.profile_dropdown != null and self.profile_dropdown.is_open
	var btn_mouse: Vector2i = Vector2i(-1000, -1000) if dd_open else mouse_pos
	var btn_down: bool = false if dd_open else is_mouse_down
	self.btn_play.render(canvas, btn_mouse, btn_down, 1.0)
	self.btn_config.render(canvas, btn_mouse, btn_down, 1.0)
	self.btn_quit.render(canvas, btn_mouse, btn_down, 1.0)

	if self.profile_dropdown != null:
		self.profile_dropdown.render(
			canvas,
			fm.get_ui_font(true),
			self.metrics.profile_dropdown_font_size,
			mouse_pos,
			is_mouse_down
		)
