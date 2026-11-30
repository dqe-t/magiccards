import { FailFast } from './fail_fast.js';
import { Rect, Vec2, clamp, clampi, idiv } from './geometry.js';
import { Color, RainbowMath } from './rainbow_math.js';
import { UIWidgets, buildRoundedRectPath } from './ui_widgets.js';

export class CardItem {
  constructor(symbol, index, targetRect, screenWidth, entryDelayStep) {
    this.symbol = '';
    this.index = 0;
    this.targetRect = new Rect();
    this.screenWidth = 1920;
    this.entryDelay = 0.0;

    this.currentX = 0.0;
    this.currentY = 0.0;
    this.width = 0;
    this.height = 0;

    this.state = 'FLYING_IN';
    this.isWrong = false;
    this.isCorrect = false;
    this.stateTime = 0.0;
    this.correctAnimTime = 0.0;
    this.hoverProgress = 0.0;

    this.flyInDuration = 0.5;
    this.flyOutDuration = 0.5;
    this.rainbowDuration = 0.8;
    this.redFlashDuration = 0.4;

    if (!FailFast.requireNonEmptyStr(symbol, 'p_symbol')) return;
    if (!FailFast.requireNonNegativeInt(index, 'p_index')) return;
    if (!targetRect || targetRect.width <= 0 || targetRect.height <= 0) {
      FailFast.fail('CRITICAL: p_target_rect dimensions must be positive.');
      return;
    }
    if (!FailFast.requirePositiveInt(screenWidth, 'p_screen_width')) return;
    if (!FailFast.requireNonNegativeFloat(entryDelayStep, 'p_entry_delay_step')) return;

    this.symbol = symbol;
    this.index = index;
    this.targetRect = targetRect.clone();
    this.screenWidth = screenWidth;
    this.entryDelay = index * entryDelayStep;

    this.width = targetRect.width;
    this.height = targetRect.height;
    this.currentX = -this.width - 20;
    this.currentY = targetRect.y;
  }

  updateLayoutTarget(newTarget, newScreenWidth) {
    if (!newTarget || newTarget.width <= 0 || newTarget.height <= 0) {
      FailFast.fail('CRITICAL: new_target dimensions must be positive.');
      return;
    }
    if (!FailFast.requirePositiveInt(newScreenWidth, 'new_screen_width')) {
      return;
    }
    this.targetRect = newTarget.clone();
    this.screenWidth = newScreenWidth;
    this.width = newTarget.width;
    this.height = newTarget.height;
    this.currentY = newTarget.y;
    if (this.state !== 'FLYING_IN' && this.state !== 'FLYING_OUT') {
      this.currentX = newTarget.x;
    }
  }

  update(dt) {
    if (!FailFast.requireNonNegativeFloat(dt, 'dt')) {
      return;
    }
    this.stateTime += dt;
    if (this.isCorrect) {
      this.correctAnimTime += dt;
      this.hoverProgress = 0.0;
    } else if (this.isWrong) {
      this.hoverProgress = 0.0;
    }

    if (this.state === 'FLYING_IN') {
      if (this.stateTime >= this.entryDelay) {
        const progress = (this.stateTime - this.entryDelay) / this.flyInDuration;
        if (progress >= 1.0) {
          this.currentX = this.targetRect.x;
          this.state = 'IDLE';
          this.stateTime = 0.0;
        } else {
          const t = RainbowMath.easeOutCubic(progress);
          const startX = -this.width - 20;
          this.currentX = startX + (this.targetRect.x - startX) * t;
        }
      }
    } else if (this.state === 'FLYING_OUT') {
      const delay = this.index * 0.08;
      if (this.stateTime >= delay) {
        const progress = (this.stateTime - delay) / this.flyOutDuration;
        if (progress >= 1.0) {
          this.currentX = this.screenWidth + this.width + 20;
        } else {
          const t = RainbowMath.easeOutCubic(progress);
          const endX = this.screenWidth + this.width + 20;
          this.currentX = this.targetRect.x + (endX - this.targetRect.x) * t;
        }
      }
    } else if (this.state === 'RAINBOW_FLASH') {
      if (this.stateTime >= this.rainbowDuration) {
        this.state = 'IDLE';
        this.stateTime = 0.0;
      }
    } else if (this.state === 'RED_FLASH') {
      if (this.stateTime >= this.redFlashDuration) {
        this.state = 'IDLE';
        this.stateTime = 0.0;
      }
    }
  }

  triggerRainbow() {
    this.isCorrect = true;
    this.state = 'RAINBOW_FLASH';
    this.stateTime = 0.0;
    this.correctAnimTime = 0.0;
    this.hoverProgress = 0.0;
  }

  triggerRedFlash() {
    this.isWrong = true;
    this.state = 'RED_FLASH';
    this.stateTime = 0.0;
    this.hoverProgress = 0.0;
  }

  triggerFlyOut() {
    this.state = 'FLYING_OUT';
    this.stateTime = 0.0;
  }

  getCurrentRect() {
    return new Rect(Math.round(this.currentX), Math.round(this.currentY), this.width, this.height);
  }

  isClicked(pos) {
    if (this.isWrong || (this.state !== 'IDLE' && this.state !== 'RED_FLASH')) {
      return false;
    }
    const rect = this.getCurrentRect();
    const raiseAmount = clampi(idiv(this.height, 26), 5, 10);
    const hitRect = new Rect(rect.x, rect.y - raiseAmount, rect.width, rect.height + raiseAmount);
    return hitRect.hasPoint(pos);
  }

  render(ctx, font, baseFontSize, capBaselineOffset, mousePos, enableHover) {
    if (!FailFast.requireNotNull(ctx, 'canvas')) return;
    if (!FailFast.requireNotNull(font, 'font')) return;
    if (!FailFast.requirePositiveInt(baseFontSize, 'base_font_size')) return;

    const rect = this.getCurrentRect();
    const raiseAmount = clampi(idiv(this.height, 26), 5, 10);
    const hitRect = new Rect(rect.x, rect.y - raiseAmount, rect.width, rect.height + raiseAmount);
    const isHovered = Boolean(enableHover) && hitRect.hasPoint(mousePos);
    const canHover = this.state === 'IDLE' && !this.isWrong && !this.isCorrect;

    const targetHover = isHovered && canHover ? 1.0 : 0.0;
    this.hoverProgress += (targetHover - this.hoverProgress) * 0.35;
    if (Math.abs(this.hoverProgress - targetHover) < 0.01) {
      this.hoverProgress = targetHover;
    }

    let scale = 1.0 + 0.02 * this.hoverProgress;
    if (this.isCorrect) {
      if (this.state === 'RAINBOW_FLASH') {
        const t = Math.min(1.0, this.stateTime / 0.15);
        const inv = 1.0 - t;
        scale = 1.0 + 0.1 * (1.0 - inv * inv * inv);
      } else if (this.state === 'IDLE') {
        scale = 1.06 + 0.02 * Math.sin(this.correctAnimTime * 4.0);
      } else if (this.state === 'FLYING_OUT') {
        scale = 1.1;
      }
    }

    let shakeX = 0;
    if (this.state === 'RED_FLASH') {
      shakeX = RainbowMath.computeShakeOffset(this.stateTime, this.redFlashDuration);
    }
    const elevY = -Math.round(raiseAmount * this.hoverProgress);
    const movedPos = new Vec2(rect.x + shakeX, rect.y + elevY);

    const extraW = rect.width * (scale - 1.0);
    const extraH = rect.height * (scale - 1.0);
    const drawRect = new Rect(
      movedPos.x - extraW * 0.5,
      movedPos.y - extraH * 0.5,
      rect.width + extraW,
      rect.height + extraH
    );

    const radius = Math.min(28, idiv(Math.trunc(drawRect.width), 6));
    const shadowOffY = this.isCorrect ? 6.0 : 4.0 + (raiseAmount + 1) * this.hoverProgress;

    const scaledFontSize = Math.max(16, Math.round(baseFontSize * scale));
    const strSz = font.getStringSize(this.symbol, scaledFontSize);
    const center = drawRect.getCenter();
    const textPos = new Vec2(center.x - strSz.x * 0.5, center.y + capBaselineOffset * scale);

    if (this.state === 'RAINBOW_FLASH' || this.isCorrect) {
      this._renderRainbowCard(ctx, drawRect, radius, shadowOffY, font, scaledFontSize, textPos);
      return;
    }

    let bgCol;
    let borderCol;
    let borderW;
    let textCol = Color.from8(34, 34, 34);

    if (this.isWrong && this.state !== 'RED_FLASH') {
      bgCol = Color.from8(235, 235, 238);
      borderCol = Color.from8(205, 205, 212);
      borderW = 3;
      textCol = Color.from8(170, 170, 175);
    } else if (isHovered && canHover) {
      bgCol = Color.from8(255, 252, 220);
      borderCol = Color.from8(220, 210, 160);
      borderW = 4;
    } else if (this.state === 'RED_FLASH') {
      const factor = clamp(1.0 - this.stateTime / this.redFlashDuration, 0.0, 1.0);
      bgCol = Color.from8(235, 235, 238).lerp(Color.from8(255, 77, 77), factor);
      borderCol = Color.from8(205, 205, 212).lerp(Color.from8(255, 77, 77), factor);
      textCol = Color.from8(170, 170, 175).lerp(Color.from8(34, 34, 34), factor);
      borderW = 4;
    } else {
      bgCol = Color.WHITE;
      borderCol = Color.from8(200, 200, 210);
      borderW = 4;
    }

    UIWidgets.drawRoundedBox(ctx, drawRect, radius, bgCol, borderCol, borderW, shadowOffY);
    ctx.save();
    ctx.font = font.toCssFont(scaledFontSize);
    ctx.fillStyle = textCol.toCss();
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(this.symbol, textPos.x, textPos.y);
    ctx.restore();
  }

  _renderRainbowCard(ctx, drawRect, radius, shadowOffY, font, fontSize, textPos) {
    const flashDur = this.rainbowDuration;
    const tAnim = this.correctAnimTime;
    let tone = 0.0;
    let phaseOffset = 0.0;
    if (tAnim <= flashDur) {
      tone = 0.0;
      phaseOffset = (tAnim / flashDur) * 12.0;
    } else {
      const extraT = tAnim - flashDur;
      tone = Math.min(1.0, extraT / 0.25);
      phaseOffset = 12.0 + extraT * 4.0;
    }

    const sat = 0.9 - (0.9 - 0.58) * tone;
    const val = 0.95 - (0.95 - 0.86) * tone;
    const bgOpacity = 0.12 - (0.12 - 0.07) * tone;
    const borderW = Math.round(7.0 - (7.0 - 5.0) * tone);

    const primaryRb = RainbowMath.sampleRainbowBandColor(2.0 - phaseOffset, sat, val, 0.35);
    const secondaryRb = RainbowMath.sampleRainbowBandColor(4.5 - phaseOffset, sat, val, 0.35);
    const baseBg = Color.WHITE.lerp(primaryRb, bgOpacity * 0.5);

    UIWidgets.drawRoundedBox(ctx, drawRect, radius, baseBg, primaryRb, borderW, shadowOffY);

    ctx.save();
    buildRoundedRectPath(ctx, drawRect.x, drawRect.y, drawRect.width, drawRect.height, radius);
    if (typeof ctx.clip === 'function') {
      ctx.clip();
    }

    const bandSpanPx = Math.max(1.0, drawRect.height * 0.3);
    const stepPx = 6.0;
    const totalSpan = drawRect.width + drawRect.height;
    for (let u = 0.0; u <= totalSpan; u += stepPx) {
      const bandPos = u / bandSpanPx - phaseOffset;
      const stripeCol = RainbowMath.sampleRainbowBandColor(bandPos, sat, val, 0.35);
      stripeCol.a = bgOpacity * 1.5;

      let p1x = drawRect.x + u;
      let p1y = drawRect.y;
      let p2x = drawRect.x;
      let p2y = drawRect.y + u;

      if (p1x > drawRect.end.x) {
        p1y = drawRect.y + (p1x - drawRect.end.x);
        p1x = drawRect.end.x;
      }
      if (p2y > drawRect.end.y) {
        p2x = drawRect.x + (p2y - drawRect.end.y);
        p2y = drawRect.end.y;
      }

      if (p1x >= drawRect.x && p1y <= drawRect.end.y && p2x <= drawRect.end.x && p2y >= drawRect.y) {
        ctx.beginPath();
        ctx.moveTo(p1x, p1y);
        ctx.lineTo(p2x, p2y);
        ctx.strokeStyle = stripeCol.toCss();
        ctx.lineWidth = stepPx;
        ctx.stroke();
      }
    }
    ctx.restore();

    ctx.save();
    const halfB = borderW * 0.5;
    buildRoundedRectPath(
      ctx,
      drawRect.x + halfB,
      drawRect.y + halfB,
      Math.max(1, drawRect.width - borderW),
      Math.max(1, drawRect.height - borderW),
      Math.max(0, radius - halfB)
    );
    ctx.strokeStyle = primaryRb.toCss();
    ctx.lineWidth = borderW;
    ctx.stroke();

    ctx.font = font.toCssFont(fontSize);
    ctx.fillStyle = secondaryRb.toCss();
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(this.symbol, textPos.x, textPos.y);
    ctx.restore();
  }
}
