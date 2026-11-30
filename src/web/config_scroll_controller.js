import { FailFast } from './fail_fast.js';
import { Rect, Vec2, clamp, idiv } from './geometry.js';
import { Color } from './rainbow_math.js';
import { UIWidgets } from './ui_widgets.js';

export class ConfigScrollController {
  static DRAG_THRESHOLD = 8.0;

  constructor() {
    this.scrollY = 0.0;
    this.maxScrollY = 0.0;
    this.dragAccum = new Vec2(0, 0);
    this.isDragging = false;
    this.chevronAnimTime = 0.0;
    this.chevronRect = new Rect();
    this.reset();
  }

  reset() {
    this.scrollY = 0.0;
    this.maxScrollY = 0.0;
    this.dragAccum = new Vec2(0, 0);
    this.isDragging = false;
  }

  updateContentBounds(contentBottom, screenH) {
    if (typeof screenH !== 'number' || screenH <= 0) {
      FailFast.fail('CRITICAL: screen_h must be positive in ConfigScrollController.');
      return;
    }
    this.maxScrollY = Math.max(0.0, contentBottom - screenH + 30);
    this.scrollY = clamp(this.scrollY, 0.0, this.maxScrollY);
  }

  onDragStart() {
    this.dragAccum = new Vec2(0, 0);
    this.isDragging = false;
  }

  onDrag(relative) {
    this.dragAccum.x += relative.x;
    this.dragAccum.y += relative.y;
    if (this.dragAccum.length() > ConfigScrollController.DRAG_THRESHOLD) {
      this.isDragging = true;
      this.scrollY = clamp(this.scrollY - relative.y, 0.0, this.maxScrollY);
      return true;
    }
    return false;
  }

  onDragEnd() {
    const wasDragging = this.isDragging;
    this.dragAccum = new Vec2(0, 0);
    this.isDragging = false;
    return wasDragging;
  }

  onWheel(direction) {
    this.scrollY = clamp(this.scrollY + direction * 50, 0.0, this.maxScrollY);
  }

  screenToContent(pos) {
    return new Vec2(pos.x, Math.round(pos.y + this.scrollY));
  }

  update(dt, screenW, screenH) {
    if (!FailFast.requireNonNegativeFloat(dt, 'dt')) return;
    if (!FailFast.requirePositiveInt(screenW, 'screen_w') || !FailFast.requirePositiveInt(screenH, 'screen_h')) {
      return;
    }
    this.chevronAnimTime += dt;
    if (this.maxScrollY > 0.0 && this.maxScrollY - this.scrollY > 8.0) {
      const bounceY = Math.sin(this.chevronAnimTime * 4.5) * 3.5;
      const pillW = 54;
      const pillH = 30;
      const pillX = idiv(screenW - pillW, 2);
      const pillY = Math.round(screenH - pillH - 10.0 + bounceY);
      this.chevronRect = new Rect(pillX, pillY, pillW, pillH);
    } else {
      this.chevronRect = new Rect();
    }
  }

  handleIndicatorClick(pos) {
    if (this.maxScrollY > 0.0 && this.chevronRect.width > 0 && this.chevronRect.hasPoint(pos)) {
      this.scrollY = Math.min(this.maxScrollY, this.scrollY + 140.0);
      return true;
    }
    return false;
  }

  renderIndicator(ctx, screenW, screenH, mousePos) {
    if (!FailFast.requireNotNull(ctx, 'canvas')) return;
    if (!FailFast.requirePositiveInt(screenW, 'screen_w') || !FailFast.requirePositiveInt(screenH, 'screen_h')) {
      return;
    }
    if (this.chevronRect.width <= 0) return;

    const remainingScroll = this.maxScrollY - this.scrollY;
    const fadeAlpha = clamp(remainingScroll / 24.0, 0.0, 1.0);
    const gradH = 46.0;
    const topY = screenH - gradH;

    ctx.save();
    if (typeof ctx.createLinearGradient === 'function') {
      const grad = ctx.createLinearGradient(0, topY, 0, screenH);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      grad.addColorStop(1, `rgba(255, 255, 255, ${(0.95 * fadeAlpha).toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, topY, screenW, gradH);
    }

    const isChevHover = this.chevronRect.hasPoint(mousePos);
    const bgCol = new Color(1.0, 1.0, 1.0, 0.95 * fadeAlpha);
    const borderCol = Color.from8(170, 170, 180, Math.round(255.0 * fadeAlpha));
    UIWidgets.drawRoundedBox(
      ctx,
      this.chevronRect,
      14,
      bgCol,
      borderCol,
      1.5,
      isChevHover ? 2.0 : 3.0
    );

    const chevCx = this.chevronRect.x + this.chevronRect.width * 0.5;
    const chevCy = this.chevronRect.y + this.chevronRect.height * 0.5 - 1.0;
    const chevCol = Color.from8(40, 40, 50, Math.round(255.0 * fadeAlpha));

    ctx.beginPath();
    ctx.moveTo(chevCx - 7.0, chevCy - 3.0);
    ctx.lineTo(chevCx, chevCy + 3.5);
    ctx.lineTo(chevCx + 7.0, chevCy - 3.0);
    ctx.strokeStyle = chevCol.toCss();
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }
}
