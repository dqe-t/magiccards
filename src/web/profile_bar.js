import { ConfigManager } from './config_manager.js';
import { FailFast } from './fail_fast.js';
import { Rect, Vec2, clamp, clampi, idiv } from './geometry.js';
import { Color } from './rainbow_math.js';
import { UIWidgets } from './ui_widgets.js';

export class ProfileBar {
  static PROFILE_COUNT = 6;
  static PENCIL_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="64" height="64" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
    '<g transform="translate(12, 12) rotate(-22) scale(0.85) translate(-12, -12)">' +
    '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>' +
    '<path d="m15 5 4 4"/></g></svg>';

  static _pencilTexCache = new Map();

  static getPencilTexture(size, colorHex = '#ffffff') {
    if (!FailFast.requirePositiveInt(size, 'size')) {
      return null;
    }
    const targetPx = Math.max(16, size * 2);
    const hex = String(colorHex || '#ffffff').toLowerCase();
    const key = `pencil_${targetPx}_${hex}`;
    if (ProfileBar._pencilTexCache.has(key)) {
      return ProfileBar._pencilTexCache.get(key);
    }

    const svgStr = ProfileBar.PENCIL_SVG
      .replace(/width="64"/g, `width="${targetPx}"`)
      .replace(/height="64"/g, `height="${targetPx}"`)
      .replace(/#ffffff/gi, hex);
    const dataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(svgStr)}`;

    if (typeof Image !== 'undefined') {
      const img = new Image(targetPx, targetPx);
      img.src = dataUrl;
      ProfileBar._pencilTexCache.set(key, img);
      return img;
    }

    const stub = { src: dataUrl, width: targetPx, height: targetPx, complete: true };
    ProfileBar._pencilTexCache.set(key, stub);
    return stub;
  }

  constructor(screenW, screenH, backBtnRect, config) {
    this.screenW = 1920;
    this.screenH = 1080;
    this.activeIndex = 0;
    this.profileNames = [];
    this.buttonRects = [];
    this.pencilRect = new Rect();
    this.fontSize = 15;
    this.scrollX = 0.0;
    this.maxScrollX = 0.0;
    this.barRect = new Rect();
    this.dragAccum = new Vec2(0, 0);
    this.isDragging = false;

    if (!FailFast.requirePositiveInt(screenW, 'p_screen_w')) return;
    if (!FailFast.requirePositiveInt(screenH, 'p_screen_h')) return;
    if (!FailFast.requireNotNull(config, 'p_config')) return;

    this.screenW = screenW;
    this.screenH = screenH;
    this.activeIndex = clampi(config.activeProfileIndex, 0, ProfileBar.PROFILE_COUNT - 1);
    this.profileNames = config.profiles.map((p) => p.name);
    const prefix = ConfigManager.isSystemFrench() ? 'Profil' : 'Profile';
    while (this.profileNames.length < ProfileBar.PROFILE_COUNT) {
      this.profileNames.push(`${prefix} ${this.profileNames.length + 1}`);
    }

    this.rebuildLayout(backBtnRect);
  }

  rebuildLayout(backBtnRect) {
    this.buttonRects = [];
    const isDesktopLarge = this.screenW >= 1600 && this.screenH >= 900;
    const maxW = isDesktopLarge ? 320 : 220;
    const minW = isDesktopLarge ? 160 : 145;

    const sideClearance = backBtnRect.end.x + 20;
    const availableSpan = Math.max(200, this.screenW - sideClearance - 16);

    const gap = isDesktopLarge
      ? clampi(Math.round(this.screenW * 0.008), 8, 16)
      : clampi(Math.round(this.screenW * 0.006), 6, 12);
    const totalGap = gap * (ProfileBar.PROFILE_COUNT - 1);
    const targetBtnW = idiv(availableSpan - totalGap, ProfileBar.PROFILE_COUNT);
    const btnW = clampi(targetBtnW, minW, maxW);
    const totalW = ProfileBar.PROFILE_COUNT * btnW + totalGap;

    const minH = isDesktopLarge ? 72 : 54;
    const btnH = clampi(Math.max(minH, Math.round(backBtnRect.height * 0.92)), minH, 108);
    const topY = backBtnRect.y + idiv(backBtnRect.height - btnH, 2);
    this.fontSize = clampi(Math.round(btnH * 0.44), 22, 46);

    let startX;
    if (totalW <= availableSpan) {
      this.maxScrollX = 0.0;
      startX = sideClearance + idiv(availableSpan - totalW, 2);
    } else {
      this.maxScrollX = totalW - availableSpan;
      startX = sideClearance;
    }
    this.scrollX = clamp(this.scrollX, 0.0, this.maxScrollX);
    this.barRect = new Rect(sideClearance, topY - 4, availableSpan, btnH + 8);

    for (let i = 0; i < ProfileBar.PROFILE_COUNT; i += 1) {
      this.buttonRects.push(new Rect(startX + i * (btnW + gap), topY, btnW, btnH));
    }

    this._updatePencilRect();
  }

  onDrag(relative) {
    this.dragAccum.x += relative.x;
    this.dragAccum.y += relative.y;
    if (this.dragAccum.length() > 8.0) {
      this.isDragging = true;
      this.scrollX = clamp(this.scrollX - relative.x, 0.0, this.maxScrollX);
      return true;
    }
    return false;
  }

  onDragEnd() {
    const was = this.isDragging;
    this.dragAccum = new Vec2(0, 0);
    this.isDragging = false;
    return was;
  }

  onWheel(direction) {
    this.scrollX = clamp(this.scrollX + direction * 40, 0.0, this.maxScrollX);
  }

  _updatePencilRect() {
    if (this.activeIndex < 0 || this.activeIndex >= this.buttonRects.length) {
      this.pencilRect = new Rect();
      return;
    }
    const activeRect = this.buttonRects[this.activeIndex];
    const pencilSz = clampi(Math.round(activeRect.height * 0.44), 16, 32);
    const padRight = clampi(Math.round(activeRect.height * 0.16), 8, 16);
    this.pencilRect = new Rect(
      activeRect.end.x - pencilSz - padRight,
      activeRect.y + idiv(activeRect.height - pencilSz, 2),
      pencilSz,
      pencilSz
    );
  }

  setActiveIndex(idx) {
    if (!FailFast.requireNonNegativeInt(idx, 'idx')) return;
    this.activeIndex = clampi(idx, 0, ProfileBar.PROFILE_COUNT - 1);
    this._updatePencilRect();
  }

  updateProfiles(config) {
    if (!FailFast.requireNotNull(config, 'p_config')) return;
    this.activeIndex = clampi(config.activeProfileIndex, 0, ProfileBar.PROFILE_COUNT - 1);
    this.profileNames = config.profiles.map((p) => p.name);
    const prefix = ConfigManager.isSystemFrench() ? 'Profil' : 'Profile';
    while (this.profileNames.length < ProfileBar.PROFILE_COUNT) {
      this.profileNames.push(`${prefix} ${this.profileNames.length + 1}`);
    }
    this._updatePencilRect();
  }

  updateProfileName(idx, newName) {
    const trimmed = String(newName ?? '').trim();
    if (idx >= 0 && idx < this.profileNames.length && trimmed.length > 0) {
      this.profileNames[idx] = trimmed;
    }
  }

  handleClick(pos) {
    if (!this.barRect.hasPoint(pos)) {
      return { action: 'NONE' };
    }
    const shiftedPos = new Vec2(Math.round(pos.x + this.scrollX), pos.y);
    if (this.pencilRect.width > 0 && this.pencilRect.hasPoint(shiftedPos)) {
      return { action: 'RENAME', index: this.activeIndex };
    }

    for (let i = 0; i < this.buttonRects.length; i += 1) {
      if (this.buttonRects[i].hasPoint(shiftedPos)) {
        return { action: 'SELECT', index: i };
      }
    }
    return { action: 'NONE' };
  }

  render(ctx, font, mousePos, isMouseDown) {
    if (!FailFast.requireNotNull(ctx, 'canvas')) return;
    if (!FailFast.requireNotNull(font, 'font')) return;

    const sx = Math.round(this.scrollX);
    for (let i = 0; i < this.buttonRects.length; i += 1) {
      const baseRect = this.buttonRects[i];
      const rect = new Rect(baseRect.x - sx, baseRect.y, baseRect.width, baseRect.height);
      if (rect.end.x < this.barRect.x || rect.x > this.barRect.end.x) {
        continue;
      }

      const isActive = i === this.activeIndex;
      const isHover = rect.hasPoint(mousePos);
      const isPressed = isHover && isMouseDown;

      let bg;
      let border;
      let textCol;
      if (isActive) {
        bg = Color.from8(20, 20, 25);
        border = Color.from8(20, 20, 25);
        textCol = Color.WHITE;
      } else {
        bg = isHover ? Color.from8(240, 240, 245) : Color.WHITE;
        border = Color.from8(140, 140, 150);
        textCol = Color.from8(20, 20, 25);
      }

      const drawR = UIWidgets.computeButtonRect(rect, isHover ? 1.02 : 1.0, isPressed);
      UIWidgets.drawRoundedBox(ctx, drawR, 8, bg, border, 2, isPressed ? 2.0 : 3.0);

      const nameStr = i < this.profileNames.length ? this.profileNames[i] : 'Profile';
      const maxTextW = rect.width - (isActive ? this.pencilRect.width + 16.0 : 12.0);
      let strSz = font.getStringSize(nameStr, this.fontSize);

      let displayStr = nameStr;
      if (strSz.x > maxTextW && nameStr.length > 4) {
        displayStr = `${nameStr.slice(0, 5)}…`;
        strSz = font.getStringSize(displayStr, this.fontSize);
      }

      const ascent = font.getAscent(this.fontSize);
      const baselineY = drawR.y + drawR.height * 0.5 + ascent * 0.35;
      const tx = drawR.x + (drawR.width - strSz.x) * 0.5;

      ctx.save();
      ctx.font = font.toCssFont(this.fontSize);
      ctx.fillStyle = textCol.toCss();
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(displayStr, tx, baselineY);
      ctx.restore();

      if (isActive && this.pencilRect.width > 0) {
        const pRect = new Rect(
          this.pencilRect.x - sx,
          this.pencilRect.y,
          this.pencilRect.width,
          this.pencilRect.height
        );
        const pHover = pRect.hasPoint(mousePos);
        const pPressed = pHover && isMouseDown;

        let penScale = 1.0;
        let penCol = Color.from8(230, 230, 240);
        if (pPressed) {
          penScale = 1.05;
          penCol = Color.from8(255, 185, 45);
        } else if (pHover) {
          penScale = 1.18;
          penCol = Color.from8(255, 218, 65);
        }

        const iconSz = pRect.width * penScale;
        const tex = ProfileBar.getPencilTexture(Math.round(iconSz), penCol.toHexRgb());
        if (tex) {
          const icX = pRect.x + (pRect.width - iconSz) * 0.5;
          const icY = pRect.y + (pRect.height - iconSz) * 0.5;
          UIWidgets.drawImageSafe(ctx, tex, icX, icY, iconSz, iconSz, 1.0);
        }
      }
    }
  }
}
