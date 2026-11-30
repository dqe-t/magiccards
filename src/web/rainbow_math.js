import { FailFast } from './fail_fast.js';
import { clamp, posmod } from './geometry.js';

export class Color {
  constructor(r = 1.0, g = 1.0, b = 1.0, a = 1.0) {
    this.r = clamp(r, 0.0, 1.0);
    this.g = clamp(g, 0.0, 1.0);
    this.b = clamp(b, 0.0, 1.0);
    this.a = clamp(a, 0.0, 1.0);
  }

  static get WHITE() {
    return new Color(1.0, 1.0, 1.0, 1.0);
  }

  static get BLACK() {
    return new Color(0.0, 0.0, 0.0, 1.0);
  }

  static get GRAY() {
    return new Color(0.5, 0.5, 0.5, 1.0);
  }

  static get TRANSPARENT() {
    return new Color(0.0, 0.0, 0.0, 0.0);
  }

  static from8(r8, g8, b8, a8 = 255) {
    return new Color(r8 / 255.0, g8 / 255.0, b8 / 255.0, a8 / 255.0);
  }

  static fromHsv(h, s, v, a = 1.0) {
    const hue = posmod(h, 1.0) * 6.0;
    const i = Math.floor(hue);
    const f = hue - i;
    const p = v * (1.0 - s);
    const q = v * (1.0 - s * f);
    const t = v * (1.0 - s * (1.0 - f));
    let r = 0;
    let g = 0;
    let b = 0;
    switch (i % 6) {
      case 0:
        r = v; g = t; b = p;
        break;
      case 1:
        r = q; g = v; b = p;
        break;
      case 2:
        r = p; g = v; b = t;
        break;
      case 3:
        r = p; g = q; b = v;
        break;
      case 4:
        r = t; g = p; b = v;
        break;
      default:
        r = v; g = p; b = q;
        break;
    }
    return new Color(r, g, b, a);
  }

  lerp(to, weight) {
    const t = clamp(weight, 0.0, 1.0);
    return new Color(
      this.r + (to.r - this.r) * t,
      this.g + (to.g - this.g) * t,
      this.b + (to.b - this.b) * t,
      this.a + (to.a - this.a) * t
    );
  }

  withAlpha(alphaMultiplier) {
    return new Color(this.r, this.g, this.b, clamp(this.a * alphaMultiplier, 0.0, 1.0));
  }

  clone() {
    return new Color(this.r, this.g, this.b, this.a);
  }

  toCss() {
    const r = Math.round(this.r * 255);
    const g = Math.round(this.g * 255);
    const b = Math.round(this.b * 255);
    const a = Math.round(this.a * 1000) / 1000;
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }

  toHexRgb() {
    const to2 = (n) => Math.round(clamp(n, 0, 1) * 255).toString(16).padStart(2, '0');
    return `#${to2(this.r)}${to2(this.g)}${to2(this.b)}`;
  }
}

export class StarDropState {
  constructor() {
    this.offsetY = 0;
    this.scale = 1.0;
  }
}

export class RainbowMath {
  static RAINBOW_12_HUES = [
    0.00, 0.05, 0.09, 0.14, 0.22, 0.33, 0.45, 0.53, 0.60, 0.68, 0.78, 0.90,
  ];

  static easeOutCubic(t) {
    if (typeof t !== 'number' || Number.isNaN(t) || !Number.isFinite(t)) {
      FailFast.fail('CRITICAL: t must be a valid number.');
      return 0.0;
    }
    const clamped = clamp(t, 0.0, 1.0);
    const inv = 1.0 - clamped;
    return 1.0 - inv * inv * inv;
  }

  static computeShakeOffset(stateTime, duration) {
    if (!FailFast.requirePositiveFloat(duration, 'duration')) {
      return 0;
    }
    if (!FailFast.requireNonNegativeFloat(stateTime, 'state_time')) {
      return 0;
    }
    if (stateTime >= duration) {
      return 0;
    }
    const decay = 1.0 - stateTime / duration;
    return Math.round(10.0 * decay * Math.sin(stateTime * 45.0));
  }

  static sampleRainbowBandColor(bandPos, saturation, value, feather) {
    if (typeof bandPos !== 'number' || Number.isNaN(bandPos) || !Number.isFinite(bandPos)) {
      FailFast.fail('CRITICAL: band_pos must be a valid number.');
      return Color.WHITE;
    }
    if (!FailFast.requireInRangeFloat(saturation, 0.0, 1.0, 'saturation')) {
      return Color.WHITE;
    }
    if (!FailFast.requireInRangeFloat(value, 0.0, 1.0, 'value')) {
      return Color.WHITE;
    }
    if (typeof feather !== 'number' || Number.isNaN(feather) || feather < 0.0 || feather >= 1.0) {
      FailFast.fail('CRITICAL: feather must be in [0.0, 1.0).');
      return Color.WHITE;
    }

    const n = RainbowMath.RAINBOW_12_HUES.length;
    const floored = Math.floor(bandPos);
    const idx = posmod(floored, n);
    const frac = bandPos - floored;

    const col1 = Color.fromHsv(RainbowMath.RAINBOW_12_HUES[idx], saturation, value, 1.0);
    if (feather > 0.0 && frac > 1.0 - feather) {
      let t = (frac - (1.0 - feather)) / feather;
      t = t * t * (3.0 - 2.0 * t);
      const nextIdx = (idx + 1) % n;
      const col2 = Color.fromHsv(RainbowMath.RAINBOW_12_HUES[nextIdx], saturation, value, 1.0);
      return col1.lerp(col2, t);
    }
    return col1;
  }

  static computeStarDropState(animTime, starIndex, startY, targetY) {
    const res = new StarDropState();
    if (typeof animTime !== 'number' || Number.isNaN(animTime) || !Number.isFinite(animTime)) {
      FailFast.fail('CRITICAL: anim_time must be a valid number.');
      return res;
    }
    if (!FailFast.requireNonNegativeInt(starIndex, 'star_index')) {
      return res;
    }

    const stagger = starIndex * 0.025;
    const dropDur = 0.42;
    const starT = clamp((animTime - stagger) / dropDur, 0.0, 1.0);

    const u = starT - 1.0;
    const overshoot = 1.45;
    const easedFall = 1.0 + u * u * ((overshoot + 1.0) * u + overshoot);
    const currentY = startY + (targetY - startY) * easedFall;
    res.offsetY = Math.round(currentY - targetY);

    if (starT >= 0.65 && starT < 1.0) {
      const landP = (starT - 0.65) / 0.35;
      res.scale = 1.0 + 0.18 * Math.sin(landP * Math.PI);
    } else {
      res.scale = 1.0;
    }
    return res;
  }

  static computeStarRainbowWave(animTime, starIndex, isEarned) {
    if (typeof animTime !== 'number' || Number.isNaN(animTime) || !Number.isFinite(animTime)) {
      FailFast.fail('CRITICAL: anim_time must be a valid number.');
      return -1.0;
    }
    if (!FailFast.requireNonNegativeInt(starIndex, 'star_index')) {
      return -1.0;
    }
    if (!isEarned) {
      return -1.0;
    }

    const waveStart = starIndex * 0.05;
    const waveDur = 0.95;
    if (animTime < 0.0) {
      return 0.0;
    }
    const progress = Math.max(0.0, (animTime - waveStart) / waveDur);
    if (progress >= 1.0) {
      return -1.0;
    }
    return progress;
  }

  static computeStarPopScale(popProgress) {
    if (!FailFast.requireInRangeFloat(popProgress, 0.0, 1.0, 'pop_progress')) {
      return 1.0;
    }
    return 1.0 + 0.42 * Math.sin(popProgress * Math.PI);
  }

  static computeAnimalEntranceScale(animTime, fadeDuration) {
    if (typeof animTime !== 'number' || Number.isNaN(animTime) || !Number.isFinite(animTime)) {
      FailFast.fail('CRITICAL: anim_time must be a valid number.');
      return 1.0;
    }
    if (!FailFast.requirePositiveFloat(fadeDuration, 'fade_duration')) {
      return 1.0;
    }
    if (animTime <= 0.0) {
      return 0.86;
    }
    if (animTime >= fadeDuration) {
      return 1.0;
    }

    const t = animTime / fadeDuration;
    const u = t - 1.0;
    const overshoot = 2.2;
    const eased = 1.0 + u * u * ((overshoot + 1.0) * u + overshoot);
    return 0.86 + 0.14 * eased;
  }
}
