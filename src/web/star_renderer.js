import { FailFast } from './fail_fast.js';
import { Vec2, clamp, idiv, posmod } from './geometry.js';
import { Color, RainbowMath } from './rainbow_math.js';
import { UIWidgets } from './ui_widgets.js';

export class StarRenderer {
  static BUILTIN_STAR_SVGS = {
    FILLED:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200">' +
      '<defs>' +
      '<linearGradient id="goldGrad" x1="0%" y1="0%" x2="0%" y2="100%">' +
      '<stop offset="0%" stop-color="#FFF275" />' +
      '<stop offset="35%" stop-color="#FFCE00" />' +
      '<stop offset="100%" stop-color="#FF8A00" />' +
      '</linearGradient>' +
      '<linearGradient id="highlightGrad" x1="0%" y1="0%" x2="0%" y2="100%">' +
      '<stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.75" />' +
      '<stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.0" />' +
      '</linearGradient>' +
      '</defs>' +
      '<polygon points="50,6 63,34 94,39 71,62 77,93 50,78 23,93 29,62 6,39 37,34" ' +
      'fill="url(#goldGrad)" stroke="#D87800" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<polygon points="50,11 61,35 88,39 68,59 50,48 32,59 12,39 39,35" fill="url(#highlightGrad)"/>' +
      '</svg>',
    WRONG:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200">' +
      '<polygon points="50,6 63,34 94,39 71,62 77,93 50,78 23,93 29,62 6,39 37,34" ' +
      'fill="#EAEAEA" stroke="#2D3142" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round"/>' +
      '</svg>',
    UNPLAYED:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200">' +
      '<polygon points="50,6 63,34 94,39 71,62 77,93 50,78 23,93 29,62 6,39 37,34" ' +
      'fill="#FFFFFF" stroke="#C5C8D4" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>' +
      '</svg>',
    SHADOW:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200">' +
      '<polygon points="50,6 63,34 94,39 71,62 77,93 50,78 23,93 29,62 6,39 37,34" ' +
      'fill="#000000" stroke="#000000" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>' +
      '</svg>',
  };

  static _textureCache = new Map();

  static getStarSvgContent(state) {
    if (!Object.prototype.hasOwnProperty.call(StarRenderer.BUILTIN_STAR_SVGS, state) || state === 'SHADOW') {
      FailFast.fail(`CRITICAL: Unknown star state '${state}'.`);
      return '';
    }
    return StarRenderer.BUILTIN_STAR_SVGS[state];
  }

  static _getInternalTexture(radius, stateKey, customHex = '') {
    const targetSz = Math.max(12, Math.round(radius * 2.3));
    const cacheKey = `${radius}_${stateKey}_${customHex}`;
    if (StarRenderer._textureCache.has(cacheKey)) {
      return StarRenderer._textureCache.get(cacheKey);
    }

    let svgStr = StarRenderer.BUILTIN_STAR_SVGS[stateKey]
      .replace(/width="200"/g, `width="${targetSz}"`)
      .replace(/height="200"/g, `height="${targetSz}"`);
    if (customHex) {
      svgStr = svgStr.replace(/#000000/g, customHex);
    }
    const dataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(svgStr)}`;

    if (typeof Image !== 'undefined') {
      const img = new Image(targetSz, targetSz);
      img.src = dataUrl;
      StarRenderer._textureCache.set(cacheKey, img);
      return img;
    }

    const stub = { src: dataUrl, width: targetSz, height: targetSz, complete: true };
    StarRenderer._textureCache.set(cacheKey, stub);
    return stub;
  }

  static getStarTexture(radius, state) {
    if (!FailFast.requirePositiveInt(radius, 'radius')) {
      return null;
    }
    if (!StarRenderer.getStarSvgContent(state)) {
      return null;
    }
    return StarRenderer._getInternalTexture(radius, state);
  }

  static computeStarPoints(center, outerRadius, innerRadius) {
    const pts = [];
    if (!FailFast.requirePositiveFloat(outerRadius, 'outer_radius')) return pts;
    if (!FailFast.requirePositiveFloat(innerRadius, 'inner_radius')) return pts;
    if (innerRadius >= outerRadius) {
      FailFast.fail('CRITICAL: inner_radius must be smaller than outer_radius.');
      return pts;
    }

    const startAngle = -Math.PI / 2.0;
    const step = Math.PI / 5.0;
    for (let i = 0; i < 10; i += 1) {
      const angle = startAngle + i * step;
      const r = i % 2 === 0 ? outerRadius : innerRadius;
      pts.push(new Vec2(center.x + r * Math.cos(angle), center.y + r * Math.sin(angle)));
    }
    return pts;
  }

  static drawSubtleSparkle(ctx, center, radius, progress) {
    if (!FailFast.requireNotNull(ctx, 'canvas')) return;
    if (progress < 0.0 || progress > 1.0) return;

    const intensity = Math.sin(progress * Math.PI);
    const alpha = 0.67 * intensity;
    if (alpha <= 0.01) return;

    const rayLen = Math.max(2.5, radius * (0.24 + 0.12 * intensity));
    const rayThick = Math.max(1.0, rayLen * 0.16);
    const colCss = new Color(1.0, 1.0, 1.0, alpha).toCss();

    ctx.save();
    ctx.fillStyle = colCss;

    ctx.beginPath();
    ctx.moveTo(center.x, center.y - rayLen);
    ctx.lineTo(center.x + rayThick, center.y);
    ctx.lineTo(center.x, center.y + rayLen);
    ctx.lineTo(center.x - rayThick, center.y);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(center.x - rayLen, center.y);
    ctx.lineTo(center.x, center.y - rayThick);
    ctx.lineTo(center.x + rayLen, center.y);
    ctx.lineTo(center.x, center.y + rayThick);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.arc(center.x, center.y, Math.max(1.0, rayLen * 0.2), 0, Math.PI * 2);
    ctx.fillStyle = new Color(1.0, 1.0, 1.0, Math.min(1.0, alpha * 1.25)).toCss();
    ctx.fill();
    ctx.restore();
  }

  static drawProgressStars(
    ctx,
    centerPos,
    roundResults,
    totalRounds,
    radius,
    spacing,
    animTime,
    activeRoundIndex,
    latestPopProgress,
    latestRainbowProgress,
    starYOffsets = [],
    starScales = [],
    starRainbowProgresses = []
  ) {
    if (!FailFast.requireNotNull(ctx, 'canvas')) return;
    if (!FailFast.requirePositiveInt(totalRounds, 'total_rounds')) return;
    if (!FailFast.requirePositiveInt(radius, 'radius')) return;
    if (!FailFast.requirePositiveInt(spacing, 'spacing')) return;

    const totalW = (totalRounds - 1) * spacing;
    const startX = centerPos.x - idiv(totalW, 2);
    const cyclePeriod = 4.0;
    const sparkleDur = 0.8;

    for (let i = 0; i < totalRounds; i += 1) {
      const x = startX + i * spacing;
      const yOff = i < starYOffsets.length ? starYOffsets[i] : 0;
      const y = centerPos.y + yOff;

      let state = 'UNPLAYED';
      if (i < roundResults.length) {
        state = roundResults[i] ? 'FILLED' : 'WRONG';
      }

      const isLatestFilled =
        roundResults.length > 0 && i === roundResults.length - 1 && state === 'FILLED';
      let starRb = -1.0;
      if (i < starRainbowProgresses.length) {
        starRb = starRainbowProgresses[i];
      } else if (isLatestFilled) {
        starRb = latestRainbowProgress;
      }

      let starScale = i < starScales.length ? starScales[i] : 1.0;

      if (activeRoundIndex >= 0 && i === activeRoundIndex && state === 'UNPLAYED') {
        const pulse = 0.5 + 0.5 * Math.sin(animTime * 4.5);
        starScale = 1.0 + 0.1 * pulse;
        const haloR = Math.max(4.0, radius * (1.28 + 0.14 * pulse));
        const haloAlpha = (38.0 + 26.0 * pulse) / 255.0;
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, haloR, 0, Math.PI * 2);
        ctx.fillStyle = new Color(1.0, 205.0 / 255.0, 40.0 / 255.0, haloAlpha).toCss();
        ctx.fill();
        ctx.restore();
      }

      if (isLatestFilled && latestPopProgress >= 0.0 && latestPopProgress <= 1.0) {
        starScale = RainbowMath.computeStarPopScale(latestPopProgress);
      }

      const tex = StarRenderer.getStarTexture(radius, state);
      const shadowTex = StarRenderer._getInternalTexture(radius, 'SHADOW');
      if (tex) {
        const baseSz = Math.max(12, Math.round(radius * 2.3));
        const drawW = baseSz * starScale;
        const drawH = baseSz * starScale;
        const dx = x - drawW * 0.5;
        const dy = y - drawH * 0.5;

        const shDy = Math.max(1.5, radius * 0.14);
        const shAlpha = state === 'FILLED' ? 0.22 : 0.12;
        if (shadowTex) {
          UIWidgets.drawImageSafe(ctx, shadowTex, dx, dy + shDy, drawW, drawH, shAlpha);
        }

        UIWidgets.drawImageSafe(ctx, tex, dx, dy, drawW, drawH, 1.0);

        if (state === 'FILLED' && starRb >= 0.0 && starRb < 1.0) {
          const rbCol = RainbowMath.sampleRainbowBandColor(starRb * 12.0, 0.85, 1.0, 0.35);
          let blend = 1.0;
          if (starRb > 0.7) {
            blend = 1.0 - (starRb - 0.7) / 0.3;
          }
          const tintTex = StarRenderer._getInternalTexture(radius, 'SHADOW', rbCol.toHexRgb());
          if (tintTex) {
            UIWidgets.drawImageSafe(ctx, tintTex, dx, dy, drawW, drawH, clamp(blend * 0.72, 0, 1));
          }
        }
      }

      if (state === 'FILLED') {
        const stagger = posmod(i * 0.85, cyclePeriod);
        const localT = posmod(animTime + stagger, cyclePeriod);
        if (localT < sparkleDur) {
          const spProg = localT / sparkleDur;
          const spCenter = new Vec2(x + radius * 0.35, y - radius * 0.35);
          StarRenderer.drawSubtleSparkle(ctx, spCenter, radius, spProg);
        }
      }
    }
  }
}
