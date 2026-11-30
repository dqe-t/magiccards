class_name UIWidgets
extends RefCounted

const BUILTIN_SVGS: Dictionary = {
	"PLAY": (
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="128" height="128">'
		+ '<path d="M7.5 4.8C7.5 3.8 8.6 3.2 9.5 3.8L20.2 11.0C21.0 11.5 21.0 12.5 20.2 13.0L9.5 20.2C8.6 20.8 7.5 20.2 7.5 19.2Z" '
		+ 'fill="#ffffff" stroke="#ffffff" stroke-width="1.5" stroke-linejoin="round"/>'
		+ '</svg>'
	),
	"ARROW_LEFT": (
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="128" height="128">'
		+ '<path d="M19 12H5M12 19L5 12L12 5" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
		+ '</svg>'
	),
	"EXIT": (
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="128" height="128">'
		+ '<path d="M18 6L6 18M6 6L18 18" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
		+ '</svg>'
	),
	"CHECK": (
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="128" height="128">'
		+ '<path d="M20 6L9 17L4 12" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
		+ '</svg>'
	),
	"GEAR": (
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="128" height="128" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'
		+ '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/>'
		+ '<circle cx="12" cy="12" r="3"/>'
		+ '</svg>'
	),
	"CHEVRON_DOWN": (
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="128" height="128">'
		+ '<path d="M6 9L12 15L18 9" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'
		+ '</svg>'
	),
	"CHEVRON_UP": (
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="128" height="128">'
		+ '<path d="M18 15L12 9L6 15" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'
		+ '</svg>'
	),
	"USER": (
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="128" height="128" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">'
		+ '<circle cx="12" cy="8" r="4"/>'
		+ '<path d="M20 21a8 8 0 0 0-16 0"/>'
		+ '</svg>'
	),
	"SPEAKER": (
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="128" height="128" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'
		+ '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="#ffffff"/>'
		+ '<path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>'
		+ '<path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>'
		+ '</svg>'
	),
}

static var _icon_cache: Dictionary = {}


static func get_icon_texture(icon_type: String, size: int) -> Texture2D:
	if not FailFast.require_non_empty_str(icon_type, "icon_type"):
		return null
	if not FailFast.require_positive_int(size, "size"):
		return null

	var key: String = "%s_%d" % [icon_type, size]
	if _icon_cache.has(key):
		var cached: Variant = _icon_cache[key]
		if cached is Texture2D:
			return cached

	var svg_content: String = ""
	if BUILTIN_SVGS.has(icon_type):
		svg_content = str(BUILTIN_SVGS[icon_type])
	else:
		FailFast.fail("CRITICAL: Unknown icon_type '%s'." % icon_type)
		return null

	var img: Image = Image.new()
	var scale_factor: float = float(size) / 128.0
	var err: Error = img.load_svg_from_string(svg_content, scale_factor)
	if err != OK:
		FailFast.fail("CRITICAL: Failed to rasterize SVG icon '%s'." % icon_type)
		return null

	var tex: ImageTexture = ImageTexture.create_from_image(img)
	_icon_cache[key] = tex
	return tex


static func draw_rounded_box(
	canvas: CanvasItem,
	rect: Rect2,
	radius: int,
	bg_color: Color,
	border_color: Color,
	border_width: int,
	shadow_offset_y: float
) -> void:
	if not FailFast.require_not_null(canvas, "canvas"):
		return
	if rect.size.x <= 0.0 or rect.size.y <= 0.0:
		FailFast.fail("CRITICAL: Rect dimensions must be positive.")
		return

	if shadow_offset_y > 0.0:
		var sh_box: StyleBoxFlat = StyleBoxFlat.new()
		sh_box.bg_color = Color(0.0, 0.0, 0.0, 0.12)
		sh_box.set_corner_radius_all(radius + 2)
		sh_box.shadow_color = Color(0.0, 0.0, 0.0, 0.14)
		sh_box.shadow_size = 6
		sh_box.shadow_offset = Vector2(0.0, shadow_offset_y)
		canvas.draw_style_box(sh_box, rect)

	var box: StyleBoxFlat = StyleBoxFlat.new()
	box.bg_color = bg_color
	box.set_corner_radius_all(radius)
	if border_width > 0:
		box.border_color = border_color
		box.set_border_width_all(border_width)
	box.anti_aliasing = true
	box.anti_aliasing_size = 1.25
	canvas.draw_style_box(box, rect)


static func compute_button_rect(rect: Rect2i, hover_scale: float, is_pressed: bool) -> Rect2:
	if rect.size.x <= 0 or rect.size.y <= 0:
		FailFast.fail("CRITICAL: Button rect dimensions must be positive.")
		return Rect2()
	if not FailFast.require_positive_float(hover_scale, "hover_scale"):
		return Rect2()

	var extra_w: float = float(rect.size.x) * (hover_scale - 1.0)
	var extra_h: float = float(rect.size.y) * (hover_scale - 1.0)
	var out: Rect2 = Rect2(
		float(rect.position.x) - extra_w * 0.5,
		float(rect.position.y) - extra_h * 0.5,
		float(rect.size.x) + extra_w,
		float(rect.size.y) + extra_h
	)
	if is_pressed:
		out.position.y += 2.0
	return out


class UIIconButton extends RefCounted:
	var rect: Rect2i
	var icon_type: String
	var bg_color: Color
	var hover_color: Color
	var icon_color: Color
	var border_radius: int
	var border_color: Color
	var border_width: int
	var hover_scale: float = 1.0
	var disabled: bool = false
	var show_shadow: bool = true
	var disabled_icon_color: Color = Color8(145, 150, 160)

	func _init(
		p_rect: Rect2i,
		p_icon_type: String,
		p_bg_color: Color,
		p_hover_color: Color,
		p_icon_color: Color,
		p_border_radius: int,
		p_border_color: Color,
		p_border_width: int
	) -> void:
		self.rect = p_rect
		self.icon_type = p_icon_type
		self.bg_color = p_bg_color
		self.hover_color = p_hover_color
		self.icon_color = p_icon_color
		self.border_radius = p_border_radius
		self.border_color = p_border_color
		self.border_width = p_border_width

	func is_hovered(pos: Vector2i) -> bool:
		return (not self.disabled) and self.rect.has_point(pos)

	func is_clicked(pos: Vector2i) -> bool:
		return (not self.disabled) and self.rect.has_point(pos)

	func render(
		canvas: CanvasItem,
		mouse_pos: Vector2i,
		is_mouse_down: bool,
		alpha: float
	) -> void:
		if not FailFast.require_not_null(canvas, "canvas"):
			return
		var hover: bool = is_hovered(mouse_pos)
		var target_scale: float = 1.05 if hover else 1.0
		self.hover_scale += (target_scale - self.hover_scale) * 0.35
		if absf(self.hover_scale - target_scale) < 0.002:
			self.hover_scale = target_scale

		var pressed: bool = hover and is_mouse_down
		var draw_rect: Rect2 = UIWidgets.compute_button_rect(self.rect, self.hover_scale, pressed)
		var is_flat_transparent: bool = (not self.show_shadow) and self.border_width <= 0 and self.bg_color.a <= 0.001
		var col: Color
		if self.disabled:
			col = Color(0.0, 0.0, 0.0, 0.0) if is_flat_transparent else Color8(225, 227, 232)
		else:
			col = self.hover_color if hover else self.bg_color
		col.a *= alpha
		var b_col: Color = Color8(175, 180, 188) if self.disabled else self.border_color
		b_col.a *= alpha
		var shadow_y: float = 0.0 if not self.show_shadow else (1.0 if self.disabled else (2.0 if pressed else 3.0))

		if col.a > 0.001 or self.border_width > 0 or shadow_y > 0.0:
			UIWidgets.draw_rounded_box(
				canvas,
				draw_rect,
				self.border_radius,
				col,
				b_col,
				self.border_width,
				shadow_y
			)

		var base_sz: int = mini(int(draw_rect.size.x), int(draw_rect.size.y)) / 2
		var icon_sz: int = maxi(16, int(round(float(base_sz) * 1.3)))
		var tex: Texture2D = UIWidgets.get_icon_texture(self.icon_type, icon_sz)
		if tex != null:
			var center: Vector2 = draw_rect.get_center()
			# Optical offset for play triangle to achieve visual center of mass
			var ox: float = -float(icon_sz) * 0.045 if self.icon_type == "PLAY" else 0.0
			var icon_rect: Rect2 = Rect2(
				center.x - float(icon_sz) * 0.5 + ox,
				center.y - float(icon_sz) * 0.5,
				float(icon_sz),
				float(icon_sz)
			)
			var ic: Color = self.disabled_icon_color if self.disabled else self.icon_color
			ic.a *= alpha
			canvas.draw_texture_rect(tex, icon_rect, false, ic)


class UICheckbox extends RefCounted:
	var rect: Rect2i
	var label: String
	var checked: bool

	func _init(p_rect: Rect2i, p_label: String, p_checked: bool) -> void:
		self.rect = p_rect
		self.label = p_label
		self.checked = p_checked

	func toggle() -> bool:
		self.checked = not self.checked
		return self.checked

	func is_clicked(pos: Vector2i) -> bool:
		return self.rect.has_point(pos)

	func render(
		canvas: CanvasItem,
		font: Font,
		font_size: int,
		mouse_pos: Vector2i
	) -> void:
		if not FailFast.require_not_null(canvas, "canvas"):
			return
		if not FailFast.require_not_null(font, "font"):
			return
		if not FailFast.require_positive_int(font_size, "font_size"):
			return

		var radius: int = maxi(6, mini(14, self.rect.size.y / 4))
		var offset_y: float = 2.0 if self.rect.size.x < 60 else 3.0
		var hover: bool = self.rect.has_point(mouse_pos)

		var bg: Color
		var border: Color
		var text_col: Color
		if self.checked:
			bg = Color8(20, 20, 25)
			border = Color8(20, 20, 25)
			text_col = Color.WHITE
		else:
			bg = Color8(240, 240, 245) if hover else Color.WHITE
			border = Color8(140, 140, 150)
			text_col = Color8(20, 20, 25)

		UIWidgets.draw_rounded_box(
			canvas,
			Rect2(self.rect),
			radius,
			bg,
			border,
			2,
			offset_y
		)

		var str_sz: Vector2 = font.get_string_size(self.label, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size)
		var ascent: float = font.get_ascent(font_size)
		var baseline_y: float = float(self.rect.position.y) + float(self.rect.size.y) * 0.5 + ascent * 0.35

		if self.checked and self.rect.size.x >= 100:
			var icon_sz: int = maxi(14, int(round(float(self.rect.size.y) * 0.42)))
			var spacing: float = 8.0
			var total_w: float = float(icon_sz) + spacing + str_sz.x
			var start_x: float = float(self.rect.position.x) + (float(self.rect.size.x) - total_w) * 0.5
			var check_tex: Texture2D = UIWidgets.get_icon_texture("CHECK", icon_sz)
			if check_tex != null:
				var cy: float = float(self.rect.position.y) + (float(self.rect.size.y) - float(icon_sz)) * 0.5
				canvas.draw_texture_rect(
					check_tex,
					Rect2(start_x, cy, float(icon_sz), float(icon_sz)),
					false,
					text_col
				)
			canvas.draw_string(
				font,
				Vector2(start_x + float(icon_sz) + spacing, baseline_y),
				self.label,
				HORIZONTAL_ALIGNMENT_LEFT,
				-1,
				font_size,
				text_col
			)
		else:
			var tx: float = float(self.rect.position.x) + (float(self.rect.size.x) - str_sz.x) * 0.5
			canvas.draw_string(
				font,
				Vector2(tx, baseline_y),
				self.label,
				HORIZONTAL_ALIGNMENT_LEFT,
				-1,
				font_size,
				text_col
			)


class UISegmentedToggle extends RefCounted:
	var rect: Rect2i
	var label_left: String
	var label_right: String
	var checked_left: bool
	var checked_right: bool

	func _init(
		p_rect: Rect2i,
		p_label_left: String,
		p_label_right: String,
		p_checked_left: bool,
		p_checked_right: bool
	) -> void:
		self.rect = p_rect
		self.label_left = p_label_left
		self.label_right = p_label_right
		self.checked_left = p_checked_left
		self.checked_right = p_checked_right

	func get_left_rect() -> Rect2i:
		return Rect2i(self.rect.position.x, self.rect.position.y, self.rect.size.x / 2, self.rect.size.y)

	func get_right_rect() -> Rect2i:
		var half_w: int = self.rect.size.x / 2
		return Rect2i(self.rect.position.x + half_w, self.rect.position.y, self.rect.size.x - half_w, self.rect.size.y)

	func is_left_clicked(pos: Vector2i) -> bool:
		return get_left_rect().has_point(pos)

	func is_right_clicked(pos: Vector2i) -> bool:
		return get_right_rect().has_point(pos)

	func render(canvas: CanvasItem, font: Font, font_size: int, mouse_pos: Vector2i) -> void:
		if not FailFast.require_not_null(canvas, "canvas") or not FailFast.require_not_null(font, "font") or not FailFast.require_positive_int(font_size, "font_size"):
			return
		var radius: int = maxi(6, mini(14, self.rect.size.y / 4))
		UIWidgets.draw_rounded_box(canvas, Rect2(self.rect), radius, Color.WHITE, Color8(140, 140, 150), 2, 3.0)

		var l_rect: Rect2i = get_left_rect()
		var r_rect: Rect2i = get_right_rect()
		_render_half(canvas, font, font_size, l_rect, self.label_left, self.checked_left, l_rect.has_point(mouse_pos), true, radius)
		_render_half(canvas, font, font_size, r_rect, self.label_right, self.checked_right, r_rect.has_point(mouse_pos), false, radius)

		var mid_x: float = float(l_rect.position.x + l_rect.size.x)
		canvas.draw_line(Vector2(mid_x, float(self.rect.position.y) + 4.0), Vector2(mid_x, float(self.rect.position.y + self.rect.size.y) - 4.0), Color8(160, 160, 170), 1.5)

	func _render_half(canvas: CanvasItem, font: Font, font_size: int, h_rect: Rect2i, text: String, checked: bool, hover: bool, is_left: bool, radius: int) -> void:
		if checked:
			var box: StyleBoxFlat = StyleBoxFlat.new()
			box.bg_color = Color8(20, 20, 25)
			if is_left:
				box.corner_radius_top_left = radius
				box.corner_radius_bottom_left = radius
			else:
				box.corner_radius_top_right = radius
				box.corner_radius_bottom_right = radius
			box.anti_aliasing = true
			canvas.draw_style_box(box, Rect2(h_rect))
		elif hover:
			var h_box: StyleBoxFlat = StyleBoxFlat.new()
			h_box.bg_color = Color8(240, 240, 245)
			if is_left:
				h_box.corner_radius_top_left = radius
				h_box.corner_radius_bottom_left = radius
			else:
				h_box.corner_radius_top_right = radius
				h_box.corner_radius_bottom_right = radius
			canvas.draw_style_box(h_box, Rect2(h_rect))

		var text_col: Color = Color.WHITE if checked else Color8(20, 20, 25)
		var str_sz: Vector2 = font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size)
		var baseline_y: float = float(h_rect.position.y) + float(h_rect.size.y) * 0.5 + font.get_ascent(font_size) * 0.35

		if checked:
			var icon_sz: int = maxi(14, int(round(float(h_rect.size.y) * 0.38)))
			var spacing: float = 6.0
			var total_w: float = float(icon_sz) + spacing + str_sz.x
			var sx: float = float(h_rect.position.x) + (float(h_rect.size.x) - total_w) * 0.5
			var check_tex: Texture2D = UIWidgets.get_icon_texture("CHECK", icon_sz)
			if check_tex != null:
				var cy: float = float(h_rect.position.y) + (float(h_rect.size.y) - float(icon_sz)) * 0.5
				canvas.draw_texture_rect(check_tex, Rect2(sx, cy, float(icon_sz), float(icon_sz)), false, text_col)
			canvas.draw_string(font, Vector2(sx + float(icon_sz) + spacing, baseline_y), text, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size, text_col)
		else:
			var tx: float = float(h_rect.position.x) + (float(h_rect.size.x) - str_sz.x) * 0.5
			canvas.draw_string(font, Vector2(tx, baseline_y), text, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size, text_col)


class UIDropdown extends RefCounted:
	var rect: Rect2i
	var items: Array[String] = []
	var selected_index: int = 0
	var is_open: bool = false
	var viewport_h: int = 1080

	func _init(
		p_rect: Rect2i,
		p_items: Array[String],
		p_selected_index: int,
		p_viewport_h: int
	) -> void:
		if p_rect.size.x <= 0 or p_rect.size.y <= 0:
			FailFast.fail("CRITICAL: UIDropdown rect dimensions must be positive.")
			return
		if not FailFast.require_positive_int(p_viewport_h, "p_viewport_h"):
			return
		if not _apply_items(p_items, p_selected_index):
			return
		self.rect = p_rect
		self.viewport_h = p_viewport_h

	func _apply_items(p_items: Array[String], p_selected_index: int) -> bool:
		if p_items.is_empty():
			FailFast.fail("CRITICAL: UIDropdown items must not be empty.")
			return false
		var cleaned: Array[String] = []
		for raw_item: String in p_items:
			if not FailFast.require_non_empty_str(raw_item, "dropdown_item"):
				return false
			cleaned.append(raw_item)
		if not FailFast.require_in_range_int(p_selected_index, 0, cleaned.size() - 1, "selected_index"):
			return false
		self.items = cleaned
		self.selected_index = p_selected_index
		return true

	func set_items(p_items: Array[String], p_selected_index: int) -> bool:
		return _apply_items(p_items, p_selected_index)

	func set_selected_index(idx: int) -> bool:
		if self.items.is_empty():
			FailFast.fail("CRITICAL: UIDropdown items must not be empty.")
			return false
		if not FailFast.require_in_range_int(idx, 0, self.items.size() - 1, "idx"):
			return false
		self.selected_index = idx
		return true

	func step_selection(delta_step: int) -> int:
		if not FailFast.require_true(delta_step != 0, "CRITICAL: delta_step must be non-zero."):
			return self.selected_index
		if self.items.is_empty():
			FailFast.fail("CRITICAL: UIDropdown items must not be empty.")
			return -1
		self.selected_index = posmod(self.selected_index + delta_step, self.items.size())
		return self.selected_index

	func get_selected_text() -> String:
		if self.selected_index >= 0 and self.selected_index < self.items.size():
			return self.items[self.selected_index]
		return ""

	func close() -> void:
		self.is_open = false

	func get_item_height() -> int:
		var count: int = maxi(1, self.items.size())
		var popup_top: int = self.rect.end.y + 6
		var avail_h: int = maxi(24 * count, self.viewport_h - popup_top - 10)
		var target_h: int = maxi(28, int(round(float(self.rect.size.y) * 0.90)))
		return maxi(24, mini(target_h, avail_h / count))

	func get_popup_rect() -> Rect2i:
		if not self.is_open or self.items.is_empty():
			return Rect2i()
		return Rect2i(
			self.rect.position.x,
			self.rect.end.y + 6,
			self.rect.size.x,
			get_item_height() * self.items.size()
		)

	func get_item_rect(idx: int) -> Rect2i:
		if not FailFast.require_in_range_int(idx, 0, self.items.size() - 1, "idx"):
			return Rect2i()
		var item_h: int = get_item_height()
		return Rect2i(
			self.rect.position.x,
			self.rect.end.y + 6 + idx * item_h,
			self.rect.size.x,
			item_h
		)

	func handle_click(pos: Vector2i) -> Dictionary:
		if self.rect.has_point(pos):
			self.is_open = not self.is_open
			return {"action": "TOGGLE", "is_open": self.is_open, "index": self.selected_index}

		if self.is_open:
			if get_popup_rect().has_point(pos):
				for i: int in range(self.items.size()):
					if get_item_rect(i).has_point(pos):
						self.selected_index = i
						self.is_open = false
						return {"action": "SELECT", "index": i}
			self.is_open = false
			return {"action": "DISMISS", "index": self.selected_index}

		return {"action": "NONE"}

	func _truncate_label(font: Font, text: String, font_size: int, max_width: float) -> String:
		if font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size).x <= max_width:
			return text
		var end_len: int = text.length() - 1
		while end_len > 1:
			var candidate: String = text.substr(0, end_len) + "…"
			if font.get_string_size(candidate, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size).x <= max_width:
				return candidate
			end_len -= 1
		return text.substr(0, 1) + "…"

	func render(
		canvas: CanvasItem,
		font: Font,
		font_size: int,
		mouse_pos: Vector2i,
		is_mouse_down: bool
	) -> void:
		if not FailFast.require_not_null(canvas, "canvas"):
			return
		if not FailFast.require_not_null(font, "font"):
			return
		if not FailFast.require_positive_int(font_size, "font_size"):
			return
		if self.rect.size.x <= 0 or self.rect.size.y <= 0 or self.items.is_empty():
			FailFast.fail("CRITICAL: UIDropdown must have valid rect and non-empty items before render.")
			return

		var hover: bool = self.rect.has_point(mouse_pos)
		var pressed: bool = hover and is_mouse_down
		var radius: int = maxi(8, mini(16, self.rect.size.y / 3))
		var bg: Color = Color8(240, 240, 245) if (hover or self.is_open) else Color.WHITE
		var ink: Color = Color8(20, 20, 25)
		var border_w: int = 3 if self.rect.size.y >= 56 else 2
		var draw_r: Rect2 = UIWidgets.compute_button_rect(self.rect, 1.0, pressed)
		UIWidgets.draw_rounded_box(canvas, draw_r, radius, bg, ink, border_w, 2.0 if pressed else 3.0)

		var icon_sz: int = clampi(int(round(float(self.rect.size.y) * 0.42)), 14, 30)
		var pad_x: int = clampi(int(round(float(self.rect.size.y) * 0.24)), 10, 20)
		var user_tex: Texture2D = UIWidgets.get_icon_texture("USER", icon_sz)
		if user_tex != null:
			var uy: float = draw_r.position.y + (draw_r.size.y - float(icon_sz)) * 0.5
			canvas.draw_texture_rect(
				user_tex,
				Rect2(draw_r.position.x + float(pad_x), uy, float(icon_sz), float(icon_sz)),
				false,
				ink
			)

		var chev_name: String = "CHEVRON_UP" if self.is_open else "CHEVRON_DOWN"
		var chev_tex: Texture2D = UIWidgets.get_icon_texture(chev_name, icon_sz)
		if chev_tex != null:
			var cy: float = draw_r.position.y + (draw_r.size.y - float(icon_sz)) * 0.5
			canvas.draw_texture_rect(
				chev_tex,
				Rect2(draw_r.end.x - float(pad_x) - float(icon_sz), cy, float(icon_sz), float(icon_sz)),
				false,
				ink
			)

		var max_text_w: float = maxf(24.0, float(self.rect.size.x) - float((icon_sz + pad_x) * 2 + 12))
		var label: String = _truncate_label(font, get_selected_text(), font_size, max_text_w)
		var str_sz: Vector2 = font.get_string_size(label, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size)
		var baseline_y: float = draw_r.position.y + draw_r.size.y * 0.5 + font.get_ascent(font_size) * 0.35
		var tx: float = draw_r.position.x + (draw_r.size.x - str_sz.x) * 0.5
		canvas.draw_string(font, Vector2(tx, baseline_y), label, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size, ink)

		if self.is_open:
			_render_popup(canvas, font, font_size, mouse_pos, radius)

	func _render_popup(
		canvas: CanvasItem,
		font: Font,
		font_size: int,
		mouse_pos: Vector2i,
		radius: int
	) -> void:
		var popup_r: Rect2i = get_popup_rect()
		var ink: Color = Color8(20, 20, 25)
		UIWidgets.draw_rounded_box(canvas, Rect2(popup_r), radius, Color.WHITE, ink, 2, 5.0)

		var item_fsize: int = clampi(int(round(float(font_size) * 0.90)), 14, font_size)
		var ascent: float = font.get_ascent(item_fsize)
		for i: int in range(self.items.size()):
			var item_r: Rect2i = get_item_rect(i)
			var is_active: bool = (i == self.selected_index)
			var item_hover: bool = item_r.has_point(mouse_pos)
			if is_active or item_hover:
				var row_box: StyleBoxFlat = StyleBoxFlat.new()
				row_box.bg_color = ink if is_active else Color8(240, 240, 245)
				var row_rad: int = maxi(4, radius - 2)
				if i == 0:
					row_box.corner_radius_top_left = row_rad
					row_box.corner_radius_top_right = row_rad
				if i == self.items.size() - 1:
					row_box.corner_radius_bottom_left = row_rad
					row_box.corner_radius_bottom_right = row_rad
				row_box.anti_aliasing = true
				var inset_top: float = 2.0 if i == 0 else 0.0
				var inset_bot: float = 2.0 if i == self.items.size() - 1 else 0.0
				var fill_r: Rect2 = Rect2(
					float(item_r.position.x) + 2.0,
					float(item_r.position.y) + inset_top,
					float(item_r.size.x) - 4.0,
					float(item_r.size.y) - inset_top - inset_bot
				)
				canvas.draw_style_box(row_box, fill_r)

			if i > 0 and not is_active and (i - 1) != self.selected_index:
				var div_y: float = float(item_r.position.y)
				canvas.draw_line(
					Vector2(float(item_r.position.x) + 12.0, div_y),
					Vector2(float(item_r.end.x) - 12.0, div_y),
					Color8(230, 230, 236),
					1.0
				)

			var check_sz: int = clampi(int(round(float(item_r.size.y) * 0.40)), 14, 24)
			var pad_x: int = clampi(int(round(float(item_r.size.y) * 0.24)), 10, 20)
			var max_item_w: float = maxf(24.0, float(item_r.size.x) - 2.0 * float(check_sz + pad_x + 6))
			var item_label: String = _truncate_label(font, self.items[i], item_fsize, max_item_w)
			var str_sz: Vector2 = font.get_string_size(item_label, HORIZONTAL_ALIGNMENT_LEFT, -1, item_fsize)
			var text_col: Color = Color.WHITE if is_active else ink
			var baseline_y: float = float(item_r.position.y) + float(item_r.size.y) * 0.5 + ascent * 0.35
			var tx: float = float(item_r.position.x) + (float(item_r.size.x) - str_sz.x) * 0.5
			canvas.draw_string(font, Vector2(tx, baseline_y), item_label, HORIZONTAL_ALIGNMENT_LEFT, -1, item_fsize, text_col)

			if is_active:
				var check_tex: Texture2D = UIWidgets.get_icon_texture("CHECK", check_sz)
				if check_tex != null:
					var cy: float = float(item_r.position.y) + (float(item_r.size.y) - float(check_sz)) * 0.5
					canvas.draw_texture_rect(
						check_tex,
						Rect2(float(item_r.end.x) - float(pad_x) - float(check_sz), cy, float(check_sz), float(check_sz)),
						false,
						Color.WHITE
					)

