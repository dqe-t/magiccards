import { FailFast } from './fail_fast.js';
import { Rect, clamp, clampi, idiv, posmod } from './geometry.js';
import { Color } from './rainbow_math.js';

export function buildRoundedRectPath(ctx, x, y, w, h, radii) {
  let tl = 0;
  let tr = 0;
  let br = 0;
  let bl = 0;
  if (typeof radii === 'number') {
    const r = Math.max(0, Math.min(radii, w * 0.5, h * 0.5));
    tl = r; tr = r; br = r; bl = r;
  } else if (radii && typeof radii === 'object') {
    const maxR = Math.min(w * 0.5, h * 0.5);
    tl = clamp(radii.tl ?? 0, 0, maxR);
    tr = clamp(radii.tr ?? 0, 0, maxR);
    br = clamp(radii.br ?? 0, 0, maxR);
    bl = clamp(radii.bl ?? 0, 0, maxR);
  }
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  if (tr > 0) ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  if (br > 0) ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  if (bl > 0) ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl);
  if (tl > 0) ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

export class UIWidgets {
  static BUILTIN_SVGS = {
    PLAY:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="128" height="128">' +
      '<path d="M7.5 4.8C7.5 3.8 8.6 3.2 9.5 3.8L20.2 11.0C21.0 11.5 21.0 12.5 20.2 13.0L9.5 20.2C8.6 20.8 7.5 20.2 7.5 19.2Z" ' +
      'fill="#ffffff" stroke="#ffffff" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    ARROW_LEFT:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="128" height="128">' +
      '<path d="M19 12H5M12 19L5 12L12 5" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    EXIT:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="128" height="128">' +
      '<path d="M18 6L6 18M6 6L18 18" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    CHECK:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="128" height="128">' +
      '<path d="M20 6L9 17L4 12" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    GEAR:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="128" height="128" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/>' +
      '<circle cx="12" cy="12" r="3"/></svg>',
    CHEVRON_DOWN:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="128" height="128">' +
      '<path d="M6 9L12 15L18 9" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    CHEVRON_UP:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="128" height="128">' +
      '<path d="M18 15L12 9L6 15" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    USER:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="128" height="128" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="12" cy="8" r="4"/>' +
      '<path d="M20 21a8 8 0 0 0-16 0"/></svg>',
    SPEAKER:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="128" height="128" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
      '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="#ffffff"/>' +
      '<path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>' +
      '<path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
  };

  static _iconCache = new Map();

  static getIconTexture(iconType, size, colorHex = '#ffffff') {
    if (!FailFast.requireNonEmptyStr(iconType, 'icon_type')) {
      return null;
    }
    if (!FailFast.requirePositiveInt(size, 'size')) {
      return null;
    }
    if (!Object.prototype.hasOwnProperty.call(UIWidgets.BUILTIN_SVGS, iconType)) {
      FailFast.fail(`CRITICAL: Unknown icon_type '${iconType}'.`);
      return null;
    }

    const hex = String(colorHex || '#ffffff').toLowerCase();
    const key = `${iconType}_${size}_${hex}`;
    if (UIWidgets._iconCache.has(key)) {
      return UIWidgets._iconCache.get(key);
    }

    const rawSvg = UIWidgets.BUILTIN_SVGS[iconType]
      .replace(/width="128"/g, `width="${size}"`)
      .replace(/height="128"/g, `height="${size}"`)
      .replace(/#ffffff/gi, hex);
    const dataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(rawSvg)}`;

    if (typeof Image !== 'undefined') {
      const img = new Image(size, size);
      img.src = dataUrl;
      UIWidgets._iconCache.set(key, img);
      return img;
    }

    const stub = { src: dataUrl, width: size, height: size, complete: true };
    UIWidgets._iconCache.set(key, stub);
    return stub;
  }

  static drawRoundedBox(ctx, rect, radius, bgColor, borderColor, borderWidth, shadowOffsetY) {
    if (!FailFast.requireNotNull(ctx, 'canvas')) {
      return;
    }
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      FailFast.fail('CRITICAL: Rect dimensions must be positive.');
      return;
    }

    ctx.save();
    if (shadowOffsetY > 0.0) {
      ctx.save();
      ctx.shadowColor = `rgba(0, 0, 0, ${(0.16 * bgColor.a).toFixed(3)})`;
      ctx.shadowBlur = 10;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = shadowOffsetY;
      buildRoundedRectPath(ctx, rect.x, rect.y, rect.width, rect.height, radius);
      ctx.fillStyle = bgColor.a > 0.01 ? bgColor.toCss() : 'rgba(0, 0, 0, 0.08)';
      ctx.fill();
      ctx.restore();
    }

    buildRoundedRectPath(ctx, rect.x, rect.y, rect.width, rect.height, radius);
    if (bgColor.a > 0.001) {
      ctx.fillStyle = bgColor.toCss();
      ctx.fill();
    }

    if (borderWidth > 0 && borderColor.a > 0.001) {
      const halfB = borderWidth * 0.5;
      buildRoundedRectPath(
        ctx,
        rect.x + halfB,
        rect.y + halfB,
        Math.max(1, rect.width - borderWidth),
        Math.max(1, rect.height - borderWidth),
        Math.max(0, radius - halfB)
      );
      ctx.strokeStyle = borderColor.toCss();
      ctx.lineWidth = borderWidth;
      ctx.stroke();
    }
    ctx.restore();
  }

  static computeButtonRect(rect, hoverScale, isPressed) {
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      FailFast.fail('CRITICAL: Button rect dimensions must be positive.');
      return new Rect();
    }
    if (!FailFast.requirePositiveFloat(hoverScale, 'hover_scale')) {
      return new Rect();
    }

    const extraW = rect.width * (hoverScale - 1.0);
    const extraH = rect.height * (hoverScale - 1.0);
    const out = new Rect(
      rect.x - extraW * 0.5,
      rect.y - extraH * 0.5,
      rect.width + extraW,
      rect.height + extraH
    );
    if (isPressed) {
      out.y += 2.0;
    }
    return out;
  }

  static drawImageSafe(ctx, img, x, y, w, h, alpha = 1.0) {
    if (!ctx || !img || typeof ctx.drawImage !== 'function') return;
    if ('complete' in img && !img.complete) return;
    if ('naturalWidth' in img && img.naturalWidth === 0 && img.src && !img.src.startsWith('data:')) {
      return;
    }
    ctx.save();
    if (alpha < 0.999) {
      ctx.globalAlpha *= clamp(alpha, 0, 1);
    }
    try {
      ctx.drawImage(img, x, y, w, h);
    } catch {
      // Image still decoding
    }
    ctx.restore();
  }
}

export class UIIconButton {
  constructor(
    rect,
    iconType,
    bgColor,
    hoverColor,
    iconColor,
    borderRadius,
    borderColor,
    borderWidth
  ) {
    this.rect = rect;
    this.iconType = iconType;
    this.bgColor = bgColor;
    this.hoverColor = hoverColor;
    this.iconColor = iconColor;
    this.borderRadius = borderRadius;
    this.borderColor = borderColor;
    this.borderWidth = borderWidth;
    this.hoverScale = 1.0;
    this.disabled = false;
    this.showShadow = true;
    this.disabledIconColor = Color.from8(145, 150, 160);
  }

  isHovered(pos) {
    return !this.disabled && this.rect.hasPoint(pos);
  }

  isClicked(pos) {
    return !this.disabled && this.rect.hasPoint(pos);
  }

  render(ctx, mousePos, isMouseDown, alpha = 1.0) {
    if (!FailFast.requireNotNull(ctx, 'canvas')) {
      return;
    }
    const hover = this.isHovered(mousePos);
    const targetScale = hover ? 1.05 : 1.0;
    this.hoverScale += (targetScale - this.hoverScale) * 0.35;
    if (Math.abs(this.hoverScale - targetScale) < 0.002) {
      this.hoverScale = targetScale;
    }

    const pressed = hover && isMouseDown;
    const drawRect = UIWidgets.computeButtonRect(this.rect, this.hoverScale, pressed);
    const isFlatTransparent =
      !this.showShadow && this.borderWidth <= 0 && this.bgColor.a <= 0.001;
    let col;
    if (this.disabled) {
      col = isFlatTransparent ? Color.TRANSPARENT : Color.from8(225, 227, 232);
    } else {
      col = (hover ? this.hoverColor : this.bgColor).clone();
    }
    col = col.withAlpha(alpha);

    const bCol = (this.disabled ? Color.from8(175, 180, 188) : this.borderColor).withAlpha(alpha);
    const shadowY = !this.showShadow ? 0.0 : this.disabled ? 1.0 : pressed ? 2.0 : 3.0;

    if (col.a > 0.001 || this.borderWidth > 0 || shadowY > 0.0) {
      UIWidgets.drawRoundedBox(
        ctx,
        drawRect,
        this.borderRadius,
        col,
        bCol,
        this.borderWidth,
        shadowY
      );
    }

    const baseSz = idiv(Math.min(Math.trunc(drawRect.width), Math.trunc(drawRect.height)), 2);
    const iconSz = Math.max(16, Math.round(baseSz * 1.3));
    const ic = this.disabled ? this.disabledIconColor : this.iconColor;
    const tex = UIWidgets.getIconTexture(this.iconType, iconSz, ic.toHexRgb());
    if (tex) {
      const center = drawRect.getCenter();
      const ox = this.iconType === 'PLAY' ? -iconSz * 0.045 : 0.0;
      UIWidgets.drawImageSafe(
        ctx,
        tex,
        center.x - iconSz * 0.5 + ox,
        center.y - iconSz * 0.5,
        iconSz,
        iconSz,
        ic.a * alpha
      );
    }
  }
}

export class UICheckbox {
  constructor(rect, label, checked) {
    this.rect = rect;
    this.label = label;
    this.checked = Boolean(checked);
  }

  toggle() {
    this.checked = !this.checked;
    return this.checked;
  }

  isClicked(pos) {
    return this.rect.hasPoint(pos);
  }

  render(ctx, font, fontSize, mousePos) {
    if (!FailFast.requireNotNull(ctx, 'canvas')) return;
    if (!FailFast.requireNotNull(font, 'font')) return;
    if (!FailFast.requirePositiveInt(fontSize, 'font_size')) return;

    const radius = Math.max(6, Math.min(14, idiv(this.rect.height, 4)));
    const offsetY = this.rect.width < 60 ? 2.0 : 3.0;
    const hover = this.rect.hasPoint(mousePos);

    let bg;
    let border;
    let textCol;
    if (this.checked) {
      bg = Color.from8(20, 20, 25);
      border = Color.from8(20, 20, 25);
      textCol = Color.WHITE;
    } else {
      bg = hover ? Color.from8(240, 240, 245) : Color.WHITE;
      border = Color.from8(140, 140, 150);
      textCol = Color.from8(20, 20, 25);
    }

    UIWidgets.drawRoundedBox(ctx, this.rect, radius, bg, border, 2, offsetY);

    const strSz = font.getStringSize(this.label, fontSize);
    const ascent = font.getAscent(fontSize);
    const baselineY = this.rect.y + this.rect.height * 0.5 + ascent * 0.35;

    ctx.save();
    ctx.font = font.toCssFont(fontSize);
    ctx.fillStyle = textCol.toCss();
    ctx.textBaseline = 'alphabetic';

    if (this.checked && this.rect.width >= 100) {
      const iconSz = Math.max(14, Math.round(this.rect.height * 0.42));
      const spacing = 8.0;
      const totalW = iconSz + spacing + strSz.x;
      const startX = this.rect.x + (this.rect.width - totalW) * 0.5;
      const checkTex = UIWidgets.getIconTexture('CHECK', iconSz, textCol.toHexRgb());
      if (checkTex) {
        const cy = this.rect.y + (this.rect.height - iconSz) * 0.5;
        UIWidgets.drawImageSafe(ctx, checkTex, startX, cy, iconSz, iconSz, 1.0);
      }
      ctx.fillText(this.label, startX + iconSz + spacing, baselineY);
    } else {
      const tx = this.rect.x + (this.rect.width - strSz.x) * 0.5;
      ctx.fillText(this.label, tx, baselineY);
    }
    ctx.restore();
  }
}

export class UISegmentedToggle {
  constructor(rect, labelLeft, labelRight, checkedLeft, checkedRight) {
    this.rect = rect;
    this.labelLeft = labelLeft;
    this.labelRight = labelRight;
    this.checkedLeft = Boolean(checkedLeft);
    this.checkedRight = Boolean(checkedRight);
  }

  getLeftRect() {
    return new Rect(this.rect.x, this.rect.y, idiv(this.rect.width, 2), this.rect.height);
  }

  getRightRect() {
    const halfW = idiv(this.rect.width, 2);
    return new Rect(this.rect.x + halfW, this.rect.y, this.rect.width - halfW, this.rect.height);
  }

  isLeftClicked(pos) {
    return this.getLeftRect().hasPoint(pos);
  }

  isRightClicked(pos) {
    return this.getRightRect().hasPoint(pos);
  }

  render(ctx, font, fontSize, mousePos) {
    if (
      !FailFast.requireNotNull(ctx, 'canvas') ||
      !FailFast.requireNotNull(font, 'font') ||
      !FailFast.requirePositiveInt(fontSize, 'font_size')
    ) {
      return;
    }

    const radius = Math.max(6, Math.min(14, idiv(this.rect.height, 4)));
    UIWidgets.drawRoundedBox(
      ctx,
      this.rect,
      radius,
      Color.WHITE,
      Color.from8(140, 140, 150),
      2,
      3.0
    );

    const lRect = this.getLeftRect();
    const rRect = this.getRightRect();
    this._renderHalf(
      ctx,
      font,
      fontSize,
      lRect,
      this.labelLeft,
      this.checkedLeft,
      lRect.hasPoint(mousePos),
      true,
      radius
    );
    this._renderHalf(
      ctx,
      font,
      fontSize,
      rRect,
      this.labelRight,
      this.checkedRight,
      rRect.hasPoint(mousePos),
      false,
      radius
    );

    const midX = lRect.x + lRect.width;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(midX, this.rect.y + 4.0);
    ctx.lineTo(midX, this.rect.y + this.rect.height - 4.0);
    ctx.strokeStyle = Color.from8(160, 160, 170).toCss();
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  _renderHalf(ctx, font, fontSize, hRect, text, checked, hover, isLeft, radius) {
    const radii = isLeft
      ? { tl: radius, bl: radius, tr: 0, br: 0 }
      : { tl: 0, bl: 0, tr: radius, br: radius };

    if (checked || hover) {
      ctx.save();
      buildRoundedRectPath(ctx, hRect.x, hRect.y, hRect.width, hRect.height, radii);
      ctx.fillStyle = checked ? Color.from8(20, 20, 25).toCss() : Color.from8(240, 240, 245).toCss();
      ctx.fill();
      ctx.restore();
    }

    const textCol = checked ? Color.WHITE : Color.from8(20, 20, 25);
    const strSz = font.getStringSize(text, fontSize);
    const baselineY = hRect.y + hRect.height * 0.5 + font.getAscent(fontSize) * 0.35;

    ctx.save();
    ctx.font = font.toCssFont(fontSize);
    ctx.fillStyle = textCol.toCss();
    ctx.textBaseline = 'alphabetic';

    if (checked) {
      const iconSz = Math.max(14, Math.round(hRect.height * 0.38));
      const spacing = 6.0;
      const totalW = iconSz + spacing + strSz.x;
      const sx = hRect.x + (hRect.width - totalW) * 0.5;
      const checkTex = UIWidgets.getIconTexture('CHECK', iconSz, textCol.toHexRgb());
      if (checkTex) {
        const cy = hRect.y + (hRect.height - iconSz) * 0.5;
        UIWidgets.drawImageSafe(ctx, checkTex, sx, cy, iconSz, iconSz, 1.0);
      }
      ctx.fillText(text, sx + iconSz + spacing, baselineY);
    } else {
      const tx = hRect.x + (hRect.width - strSz.x) * 0.5;
      ctx.fillText(text, tx, baselineY);
    }
    ctx.restore();
  }
}

export class UIDropdown {
  constructor(rect, items, selectedIndex, viewportH) {
    this.rect = new Rect();
    this.items = [];
    this.selectedIndex = 0;
    this.isOpen = false;
    this.viewportH = 1080;

    if (!rect || rect.width <= 0 || rect.height <= 0) {
      FailFast.fail('CRITICAL: UIDropdown rect dimensions must be positive.');
      return;
    }
    if (!FailFast.requirePositiveInt(viewportH, 'p_viewport_h')) {
      return;
    }
    if (!this._applyItems(items, selectedIndex)) {
      return;
    }
    this.rect = rect;
    this.viewportH = viewportH;
  }

  _applyItems(items, selectedIndex) {
    if (!Array.isArray(items) || items.length === 0) {
      FailFast.fail('CRITICAL: UIDropdown items must not be empty.');
      return false;
    }
    const cleaned = [];
    for (const rawItem of items) {
      if (!FailFast.requireNonEmptyStr(rawItem, 'dropdown_item')) {
        return false;
      }
      cleaned.push(rawItem);
    }
    if (!FailFast.requireInRangeInt(selectedIndex, 0, cleaned.length - 1, 'selected_index')) {
      return false;
    }
    this.items = cleaned;
    this.selectedIndex = selectedIndex;
    return true;
  }

  setItems(items, selectedIndex) {
    return this._applyItems(items, selectedIndex);
  }

  setSelectedIndex(idx) {
    if (this.items.length === 0) {
      FailFast.fail('CRITICAL: UIDropdown items must not be empty.');
      return false;
    }
    if (!FailFast.requireInRangeInt(idx, 0, this.items.length - 1, 'idx')) {
      return false;
    }
    this.selectedIndex = idx;
    return true;
  }

  stepSelection(deltaStep) {
    if (!FailFast.requireTrue(deltaStep !== 0, 'CRITICAL: delta_step must be non-zero.')) {
      return this.selectedIndex;
    }
    if (this.items.length === 0) {
      FailFast.fail('CRITICAL: UIDropdown items must not be empty.');
      return -1;
    }
    this.selectedIndex = posmod(this.selectedIndex + deltaStep, this.items.length);
    return this.selectedIndex;
  }

  getSelectedText() {
    if (this.selectedIndex >= 0 && this.selectedIndex < this.items.length) {
      return this.items[this.selectedIndex];
    }
    return '';
  }

  close() {
    this.isOpen = false;
  }

  getItemHeight() {
    const count = Math.max(1, this.items.length);
    const popupTop = this.rect.end.y + 6;
    const availH = Math.max(24 * count, this.viewportH - popupTop - 10);
    const targetH = Math.max(28, Math.round(this.rect.height * 0.9));
    return Math.max(24, Math.min(targetH, idiv(availH, count)));
  }

  getPopupRect() {
    if (!this.isOpen || this.items.length === 0) {
      return new Rect();
    }
    return new Rect(
      this.rect.x,
      this.rect.end.y + 6,
      this.rect.width,
      this.getItemHeight() * this.items.length
    );
  }

  getItemRect(idx) {
    if (!FailFast.requireInRangeInt(idx, 0, this.items.length - 1, 'idx')) {
      return new Rect();
    }
    const itemH = this.getItemHeight();
    return new Rect(this.rect.x, this.rect.end.y + 6 + idx * itemH, this.rect.width, itemH);
  }

  handleClick(pos) {
    if (this.rect.hasPoint(pos)) {
      this.isOpen = !this.isOpen;
      return { action: 'TOGGLE', is_open: this.isOpen, index: this.selectedIndex };
    }

    if (this.isOpen) {
      if (this.getPopupRect().hasPoint(pos)) {
        for (let i = 0; i < this.items.length; i += 1) {
          if (this.getItemRect(i).hasPoint(pos)) {
            this.selectedIndex = i;
            this.isOpen = false;
            return { action: 'SELECT', index: i };
          }
        }
      }
      this.isOpen = false;
      return { action: 'DISMISS', index: this.selectedIndex };
    }

    return { action: 'NONE' };
  }

  _truncateLabel(font, text, fontSize, maxWidth) {
    if (font.getStringSize(text, fontSize).x <= maxWidth) {
      return text;
    }
    let endLen = text.length - 1;
    while (endLen > 1) {
      const candidate = `${text.slice(0, endLen)}…`;
      if (font.getStringSize(candidate, fontSize).x <= maxWidth) {
        return candidate;
      }
      endLen -= 1;
    }
    return `${text.slice(0, 1)}…`;
  }

  render(ctx, font, fontSize, mousePos, isMouseDown) {
    if (!FailFast.requireNotNull(ctx, 'canvas')) return;
    if (!FailFast.requireNotNull(font, 'font')) return;
    if (!FailFast.requirePositiveInt(fontSize, 'font_size')) return;
    if (this.rect.width <= 0 || this.rect.height <= 0 || this.items.length === 0) {
      FailFast.fail('CRITICAL: UIDropdown must have valid rect and non-empty items before render.');
      return;
    }

    const hover = this.rect.hasPoint(mousePos);
    const pressed = hover && isMouseDown;
    const radius = Math.max(8, Math.min(16, idiv(this.rect.height, 3)));
    const bg = hover || this.isOpen ? Color.from8(240, 240, 245) : Color.WHITE;
    const ink = Color.from8(20, 20, 25);
    const borderW = this.rect.height >= 56 ? 3 : 2;
    const drawR = UIWidgets.computeButtonRect(this.rect, 1.0, pressed);
    UIWidgets.drawRoundedBox(ctx, drawR, radius, bg, ink, borderW, pressed ? 2.0 : 3.0);

    const iconSz = clampi(Math.round(this.rect.height * 0.42), 14, 30);
    const padX = clampi(Math.round(this.rect.height * 0.24), 10, 20);
    const inkHex = ink.toHexRgb();
    const userTex = UIWidgets.getIconTexture('USER', iconSz, inkHex);
    if (userTex) {
      const uy = drawR.y + (drawR.height - iconSz) * 0.5;
      UIWidgets.drawImageSafe(ctx, userTex, drawR.x + padX, uy, iconSz, iconSz, 1.0);
    }

    const chevName = this.isOpen ? 'CHEVRON_UP' : 'CHEVRON_DOWN';
    const chevTex = UIWidgets.getIconTexture(chevName, iconSz, inkHex);
    if (chevTex) {
      const cy = drawR.y + (drawR.height - iconSz) * 0.5;
      UIWidgets.drawImageSafe(ctx, chevTex, drawR.end.x - padX - iconSz, cy, iconSz, iconSz, 1.0);
    }

    const maxTextW = Math.max(24.0, this.rect.width - ((iconSz + padX) * 2 + 12));
    const label = this._truncateLabel(font, this.getSelectedText(), fontSize, maxTextW);
    const strSz = font.getStringSize(label, fontSize);
    const baselineY = drawR.y + drawR.height * 0.5 + font.getAscent(fontSize) * 0.35;
    const tx = drawR.x + (drawR.width - strSz.x) * 0.5;

    ctx.save();
    ctx.font = font.toCssFont(fontSize);
    ctx.fillStyle = ink.toCss();
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(label, tx, baselineY);
    ctx.restore();

    if (this.isOpen) {
      this._renderPopup(ctx, font, fontSize, mousePos, radius);
    }
  }

  _renderPopup(ctx, font, fontSize, mousePos, radius) {
    const popupR = this.getPopupRect();
    const ink = Color.from8(20, 20, 25);
    UIWidgets.drawRoundedBox(ctx, popupR, radius, Color.WHITE, ink, 2, 5.0);

    const itemFsize = clampi(Math.round(fontSize * 0.9), 14, fontSize);
    const ascent = font.getAscent(itemFsize);

    for (let i = 0; i < this.items.length; i += 1) {
      const itemR = this.getItemRect(i);
      const isActive = i === this.selectedIndex;
      const itemHover = itemR.hasPoint(mousePos);

      if (isActive || itemHover) {
        const rowRad = Math.max(4, radius - 2);
        const radii = {
          tl: i === 0 ? rowRad : 0,
          tr: i === 0 ? rowRad : 0,
          bl: i === this.items.length - 1 ? rowRad : 0,
          br: i === this.items.length - 1 ? rowRad : 0,
        };
        const insetTop = i === 0 ? 2.0 : 0.0;
        const insetBot = i === this.items.length - 1 ? 2.0 : 0.0;
        ctx.save();
        buildRoundedRectPath(
          ctx,
          itemR.x + 2.0,
          itemR.y + insetTop,
          itemR.width - 4.0,
          itemR.height - insetTop - insetBot,
          radii
        );
        ctx.fillStyle = isActive ? ink.toCss() : Color.from8(240, 240, 245).toCss();
        ctx.fill();
        ctx.restore();
      }

      if (i > 0 && !isActive && i - 1 !== this.selectedIndex) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(itemR.x + 12.0, itemR.y);
        ctx.lineTo(itemR.end.x - 12.0, itemR.y);
        ctx.strokeStyle = Color.from8(230, 230, 236).toCss();
        ctx.lineWidth = 1.0;
        ctx.stroke();
        ctx.restore();
      }

      const checkSz = clampi(Math.round(itemR.height * 0.4), 14, 24);
      const padX = clampi(Math.round(itemR.height * 0.24), 10, 20);
      const maxItemW = Math.max(24.0, itemR.width - 2.0 * (checkSz + padX + 6));
      const itemLabel = this._truncateLabel(font, this.items[i], itemFsize, maxItemW);
      const strSz = font.getStringSize(itemLabel, itemFsize);
      const textCol = isActive ? Color.WHITE : ink;
      const baselineY = itemR.y + itemR.height * 0.5 + ascent * 0.35;
      const tx = itemR.x + (itemR.width - strSz.x) * 0.5;

      ctx.save();
      ctx.font = font.toCssFont(itemFsize);
      ctx.fillStyle = textCol.toCss();
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(itemLabel, tx, baselineY);
      ctx.restore();

      if (isActive) {
        const checkTex = UIWidgets.getIconTexture('CHECK', checkSz, '#ffffff');
        if (checkTex) {
          const cy = itemR.y + (itemR.height - checkSz) * 0.5;
          UIWidgets.drawImageSafe(
            ctx,
            checkTex,
            itemR.end.x - padX - checkSz,
            cy,
            checkSz,
            checkSz,
            1.0
          );
        }
      }
    }
  }
}

UIWidgets.UIIconButton = UIIconButton;
UIWidgets.UICheckbox = UICheckbox;
UIWidgets.UISegmentedToggle = UISegmentedToggle;
UIWidgets.UIDropdown = UIDropdown;
