import { FailFast } from './fail_fast.js';
import { Rect, Vec2, clamp, clampi, idiv } from './geometry.js';

export class CardMetrics {
  constructor() {
    this.cardWidth = 0;
    this.cardHeight = 0;
    this.spacing = 0;
    this.startX = 0;
    this.cardY = 0;
    this.fontSize = 0;
    this.cornerRadius = 0;
    this.physicalWidthInches = 0.0;
    this.screenWidthRatio = 0.0;
    this.repeatBtnRect = new Rect();
  }
}

export class HeaderMetrics {
  constructor() {
    this.backBtnRect = new Rect();
    this.starsCenter = new Vec2();
    this.starRadius = 0;
    this.starSpacing = 0;
    this.uiScale = 1.0;
  }
}

export class ConfigGridMetrics {
  constructor() {
    this.boxSize = 0;
    this.pad = 0;
    this.columnsPerRow = 26;
    this.upperY = 0;
    this.lowerY = 0;
    this.numbersY = 0;
    this.modeBtnWidth = 0;
    this.modeBtnHeight = 0;
    this.modeSpacing = 0;
    this.modeY = 0;
    this.langBtnWidth = 0;
    this.langY = 0;
    this.isStacked = false;
    this.errorY = 0;
    this.boxFontSize = 0;
    this.modeFontSize = 0;
  }
}

export class MenuMetrics {
  constructor() {
    this.profileDropdownRect = new Rect();
    this.profileDropdownFontSize = 0;
    this.titleCenter = new Vec2();
    this.titleFontSize = 0;
    this.playRect = new Rect();
    this.configRect = new Rect();
    this.quitRect = new Rect();
  }
}

export class ScoreMetrics {
  constructor() {
    this.starsCenterY = 0;
    this.starsStartY = 0;
    this.starRadius = 0;
    this.starSpacing = 0;
    this.animalCenter = new Vec2();
    this.animalSize = 0;
    this.replayRect = new Rect();
    this.subtitleCenter = new Vec2();
    this.subtitleFontSize = 0;
  }
}

export class ResponsiveLayout {
  static REF_MONITOR_DIAG_INCHES = 27.0;
  static REF_DESKTOP_PPI = 81.5891;
  static MAX_ROUND_CARDS = 5;
  static CARD_MAX_INCHES_W = 210.0 / ResponsiveLayout.REF_DESKTOP_PPI;
  static CARD_MAX_INCHES_H = 290.0 / ResponsiveLayout.REF_DESKTOP_PPI;
  static CARD_MAX_INCHES_W_4 = ResponsiveLayout.CARD_MAX_INCHES_W;
  static CARD_MAX_INCHES_W_5 = ResponsiveLayout.CARD_MAX_INCHES_W;

  static computeEffectivePpi(viewportW, viewportH, systemDpi, overrideDiagInches = 0.0) {
    if (!FailFast.requirePositiveInt(viewportW, 'viewport_w')) {
      return ResponsiveLayout.REF_DESKTOP_PPI;
    }
    if (!FailFast.requirePositiveInt(viewportH, 'viewport_h')) {
      return ResponsiveLayout.REF_DESKTOP_PPI;
    }
    if (!FailFast.requirePositiveInt(systemDpi, 'system_dpi')) {
      return ResponsiveLayout.REF_DESKTOP_PPI;
    }
    if (
      typeof overrideDiagInches !== 'number' ||
      Number.isNaN(overrideDiagInches) ||
      !Number.isFinite(overrideDiagInches) ||
      overrideDiagInches < 0.0
    ) {
      FailFast.fail('CRITICAL: override_diag_inches must be non-negative.');
      return ResponsiveLayout.REF_DESKTOP_PPI;
    }

    const diagPx = Math.hypot(viewportW, viewportH);
    if (overrideDiagInches > 0.0) {
      return diagPx / overrideDiagInches;
    }

    if (systemDpi <= 110) {
      if (viewportW >= 1600) {
        return diagPx / ResponsiveLayout.REF_MONITOR_DIAG_INCHES;
      }
      return ResponsiveLayout.REF_DESKTOP_PPI;
    }

    return systemDpi;
  }

  static computeCardMetrics(viewportW, viewportH, systemDpi, cardCount, overrideDiagInches = 0.0) {
    const metrics = new CardMetrics();
    if (!FailFast.requirePositiveInt(viewportW, 'viewport_w')) return metrics;
    if (!FailFast.requirePositiveInt(viewportH, 'viewport_h')) return metrics;
    if (!FailFast.requirePositiveInt(systemDpi, 'system_dpi')) return metrics;
    if (!FailFast.requireInRangeInt(cardCount, 1, 10, 'card_count')) return metrics;

    const ppi = ResponsiveLayout.computeEffectivePpi(viewportW, viewportH, systemDpi, overrideDiagInches);
    const aspect = ResponsiveLayout.CARD_MAX_INCHES_W / ResponsiveLayout.CARD_MAX_INCHES_H;

    const maxPhysWPx = ResponsiveLayout.CARD_MAX_INCHES_W * ppi;
    const layoutCards = Math.max(cardCount, ResponsiveLayout.MAX_ROUND_CARDS);
    const spacingRatio = 0.133333;
    const usableW = viewportW * 0.92;
    const headerReserve = Math.max(68.0, viewportH * 0.15);
    const bottomMargin = Math.max(20.0, viewportH * 0.05);
    const usableH = Math.max(100.0, viewportH - headerReserve - bottomMargin);

    const maxScreenWByWidth = usableW / (layoutCards + (layoutCards - 1) * spacingRatio);
    const maxScreenWByHeight = usableH * aspect;
    const maxScreenWPx = Math.min(maxScreenWByWidth, maxScreenWByHeight);

    let finalWF = Math.max(64.0, Math.min(maxPhysWPx, maxScreenWPx));
    let finalHF = finalWF / aspect;
    let spacingF = Math.max(10.0, finalWF * spacingRatio);

    const maxTotalF = layoutCards * finalWF + (layoutCards - 1) * spacingF;
    if (maxTotalF > viewportW * 0.95) {
      const shrink = (viewportW * 0.95) / maxTotalF;
      finalWF *= shrink;
      finalHF *= shrink;
      spacingF *= shrink;
    }

    metrics.cardWidth = Math.max(60, Math.round(finalWF));
    metrics.cardHeight = Math.max(80, Math.round(finalHF));
    metrics.spacing = Math.max(8, Math.round(spacingF));

    const totalW = cardCount * metrics.cardWidth + (cardCount - 1) * metrics.spacing;
    metrics.startX = idiv(viewportW - totalW, 2);

    const cardScale = metrics.cardHeight / 290.0;
    metrics.fontSize = Math.max(28, Math.round(110.0 * cardScale));
    metrics.cornerRadius = Math.min(Math.round(28.0 * cardScale), idiv(metrics.cardWidth, 6));

    const minTopY = Math.round(headerReserve);
    const centeredY = idiv(viewportH - metrics.cardHeight, 2) - Math.round(20.0 * (viewportH / 1080.0));
    metrics.cardY = Math.max(minTopY, centeredY);
    if (metrics.cardY + metrics.cardHeight > viewportH - Math.trunc(bottomMargin * 0.5)) {
      metrics.cardY = Math.max(minTopY, idiv(viewportH + minTopY - metrics.cardHeight, 2));
    }

    metrics.physicalWidthInches = metrics.cardWidth / ppi;
    const fiveCardTotalW = layoutCards * metrics.cardWidth + (layoutCards - 1) * metrics.spacing;
    metrics.screenWidthRatio = fiveCardTotalW / viewportW;

    const btnSize = clampi(Math.round(metrics.cardHeight * 0.34), 56, 108);
    const cardBottom = metrics.cardY + metrics.cardHeight;
    const remainingH = Math.max(0, viewportH - cardBottom);
    const availablePad = Math.max(0, remainingH - btnSize);
    const gap = clampi(Math.round(availablePad * 0.36), 14, 96);
    let btnY = Math.min(cardBottom + gap, viewportH - btnSize - 12);
    if (btnY <= cardBottom + 4 && cardBottom + 4 + btnSize <= viewportH) {
      btnY = cardBottom + 4;
    }
    const btnX = idiv(viewportW - btnSize, 2);
    metrics.repeatBtnRect = new Rect(btnX, btnY, btnSize, btnSize);

    return metrics;
  }

  static computeHeaderMetrics(viewportW, viewportH, systemDpi, overrideDiagInches = 0.0) {
    const m = new HeaderMetrics();
    if (!FailFast.requirePositiveInt(viewportW, 'viewport_w')) return m;
    if (!FailFast.requirePositiveInt(viewportH, 'viewport_h')) return m;
    if (!FailFast.requirePositiveInt(systemDpi, 'system_dpi')) return m;

    const ppi = ResponsiveLayout.computeEffectivePpi(viewportW, viewportH, systemDpi, overrideDiagInches);
    const diagIn = Math.hypot(viewportW, viewportH) / ppi;
    const baseScale = Math.min(viewportW / 1920.0, viewportH / 1080.0);
    const uiBoost = diagIn <= 12.0 ? clamp(18.0 / Math.max(6.0, diagIn), 1.0, 1.85) : 1.0;
    m.uiScale = baseScale * uiBoost;

    const btnSz = clampi(Math.round(64.0 * m.uiScale), 54, Math.round(viewportH * 0.14));
    const marginX = clampi(Math.round(36.0 * baseScale), 16, 60);
    const marginY = clampi(Math.round(24.0 * baseScale), 14, 50);
    m.backBtnRect = new Rect(marginX, marginY, btnSz, btnSz);

    const maxStarsSpan = viewportW - (marginX + btnSz + 24) * 2;
    const rawSpacing = Math.max(24, Math.round(46.0 * m.uiScale));
    m.starSpacing = Math.min(rawSpacing, Math.max(18, idiv(maxStarsSpan, 9)));
    m.starRadius = clampi(Math.round(m.starSpacing * 0.35), 10, 32);
    m.starsCenter = new Vec2(idiv(viewportW, 2), marginY + idiv(btnSz, 2));
    return m;
  }

  static computeConfigGridMetrics(viewportW, viewportH, systemDpi, overrideDiagInches = 0.0) {
    const g = new ConfigGridMetrics();
    if (!FailFast.requirePositiveInt(viewportW, 'viewport_w')) return g;
    if (!FailFast.requirePositiveInt(viewportH, 'viewport_h')) return g;
    if (!FailFast.requirePositiveInt(systemDpi, 'system_dpi')) return g;

    const ppi = ResponsiveLayout.computeEffectivePpi(viewportW, viewportH, systemDpi, overrideDiagInches);
    const diagIn = Math.hypot(viewportW, viewportH) / ppi;
    g.columnsPerRow = diagIn <= 12.5 || viewportW < 1440 ? 13 : 26;

    const rowsPerAlpha = g.columnsPerRow === 26 ? 1 : 2;
    const numRows = g.columnsPerRow >= 20 ? 1 : 2;
    const totalRows = rowsPerAlpha * 2 + numRows;

    if (diagIn <= 12.0) {
      const hdr = ResponsiveLayout.computeHeaderMetrics(viewportW, viewportH, systemDpi, overrideDiagInches);
      const sideClearance = hdr.backBtnRect.end.x + 16;
      const symUsableW = Math.max(400, viewportW - sideClearance * 2);
      const estPad = Math.max(6, Math.round(viewportH * 0.009));
      const maxBoxW = idiv(symUsableW - (g.columnsPerRow - 1) * estPad, g.columnsPerRow);
      const topPad = Math.max(20, Math.round(viewportH * 0.022));
      const botPad = Math.max(26, Math.round(viewportH * 0.03));
      const availH = Math.max(240, viewportH - topPad - botPad);
      const maxBoxH = Math.floor((availH - estPad * 8) / (totalRows + 0.88));
      g.boxSize = clampi(Math.min(maxBoxW, maxBoxH), 56, 144);
      g.pad = clampi(Math.round(g.boxSize * 0.08), 6, 14);
    } else {
      const deskScale = Math.min(viewportW / 1920.0, viewportH / 1080.0);
      const targetW = viewportW * 0.88;
      const targetPad = clampi(Math.round(8.0 * deskScale), 6, 12);
      const calcBox = Math.floor((targetW - (g.columnsPerRow - 1) * targetPad) / g.columnsPerRow);
      g.boxSize = clampi(calcBox, 56, 66);
      g.pad = targetPad;
    }

    const groupGap = Math.max(g.pad + 6, Math.round(g.boxSize * (diagIn <= 12.0 ? 0.16 : 0.35)));
    const alphaBlockH = rowsPerAlpha * g.boxSize + (rowsPerAlpha - 1) * g.pad;
    const numBlockH = numRows * g.boxSize + (numRows - 1) * g.pad;
    const totalGridH = alphaBlockH * 2 + numBlockH + groupGap * 2;

    const modeScale = g.boxSize / 46.0;
    g.modeBtnHeight = clampi(Math.round((diagIn <= 12.0 ? 42.0 : 48.0) * modeScale), 44, 118);
    g.langBtnWidth = Math.min(viewportW - 40, clampi(Math.round(260.0 * modeScale), 170, 620));
    g.modeBtnWidth = Math.min(viewportW - 40, clampi(Math.round(420.0 * modeScale), 240, 920));
    g.modeSpacing = clampi(Math.round(20.0 * modeScale), 12, 36);

    const totalDualW = g.langBtnWidth + g.modeSpacing + g.modeBtnWidth;
    g.isStacked = totalDualW + 40 > viewportW;

    const modeGap = Math.max(12, groupGap);
    const fullContentH = totalGridH + modeGap + (g.isStacked ? g.modeBtnHeight * 2 + 10 : g.modeBtnHeight);
    const minTop = diagIn <= 12.0 ? Math.max(20, Math.round(viewportH * 0.022)) : Math.max(56, Math.round(viewportH * 0.1));
    const gridTop = Math.max(minTop, idiv(viewportH - fullContentH, 2) - Math.round(viewportH * 0.01));
    g.upperY = gridTop;
    g.lowerY = g.upperY + alphaBlockH + groupGap;
    g.numbersY = g.lowerY + alphaBlockH + groupGap;

    if (g.isStacked) {
      g.langY = g.numbersY + numBlockH + modeGap;
      g.modeY = g.langY + g.modeBtnHeight + 10;
      g.errorY = g.modeY + g.modeBtnHeight + 12;
    } else {
      g.langY = g.numbersY + numBlockH + modeGap;
      g.modeY = g.langY;
      g.errorY = g.modeY + g.modeBtnHeight + Math.max(14, Math.round(18.0 * modeScale));
    }

    g.boxFontSize = Math.max(16, Math.round(g.boxSize * 0.5));
    g.modeFontSize = Math.max(14, Math.round(g.modeBtnHeight * 0.35));
    return g;
  }

  static computeMenuMetrics(viewportW, viewportH, systemDpi, overrideDiagInches = 0.0) {
    const m = new MenuMetrics();
    if (!FailFast.requirePositiveInt(viewportW, 'viewport_w')) return m;
    if (!FailFast.requirePositiveInt(viewportH, 'viewport_h')) return m;
    if (!FailFast.requirePositiveInt(systemDpi, 'system_dpi')) return m;

    const ppi = ResponsiveLayout.computeEffectivePpi(viewportW, viewportH, systemDpi, overrideDiagInches);
    const diagIn = Math.hypot(viewportW, viewportH) / ppi;
    const baseScale = Math.min(viewportW / 1920.0, viewportH / 1080.0);
    const uiBoost = diagIn <= 12.0 ? clamp(18.0 / Math.max(6.0, diagIn), 1.0, 1.7) : 1.0;
    const effScale = baseScale * uiBoost;

    const cx = idiv(viewportW, 2);

    const maxDdH = Math.min(108, Math.max(36, Math.round(viewportH * 0.095)));
    const ddH = clampi(Math.round(62.0 * effScale), 36, maxDdH);
    const maxDdW = Math.max(180, viewportW - 32);
    const ddW = Math.min(maxDdW, clampi(Math.round(320.0 * effScale), 190, 520));
    const ddTopY = clampi(Math.round(28.0 * baseScale), 10, 44);
    m.profileDropdownRect = new Rect(cx - idiv(ddW, 2), ddTopY, ddW, ddH);
    m.profileDropdownFontSize = clampi(Math.round(ddH * 0.42), 16, 36);

    const maxTitleSz = Math.max(28, Math.round(viewportH * 0.105));
    m.titleFontSize = clampi(Math.round(77.0 * effScale), 28, maxTitleSz);

    const maxPlaySz = Math.max(56, Math.round(viewportH * 0.22));
    const playSz = clampi(Math.round(130.0 * effScale), 56, maxPlaySz);

    const maxSubSz = Math.max(40, Math.round(viewportH * 0.14));
    const subSz = clampi(Math.round(80.0 * effScale), 40, maxSubSz);

    const titleGap = clampi(Math.round(44.0 * effScale), 12, 48);
    const gap = clampi(Math.round(26.0 * effScale), 10, 28);
    const subGap = clampi(Math.round(18.0 * effScale), 8, 20);

    const totalMenuH = m.titleFontSize + titleGap + playSz + gap + subSz + subGap + subSz;
    const minDdGap = clampi(Math.round(18.0 * baseScale), 12, 32);
    const minTopBelowDd = m.profileDropdownRect.end.y + minDdGap;
    const availTop = m.profileDropdownRect.end.y;
    const availH = Math.max(0, viewportH - availTop);
    const baseStartTopY = Math.max(12, availTop + Math.round((availH - totalMenuH) * 0.45));
    const startTopY = Math.max(minTopBelowDd, baseStartTopY);

    const titleY = startTopY + idiv(m.titleFontSize, 2);
    const playY = startTopY + m.titleFontSize + titleGap;
    const configY = playY + playSz + gap;
    const quitY = configY + subSz + subGap;

    m.titleCenter = new Vec2(cx, titleY);
    m.playRect = new Rect(cx - idiv(playSz, 2), playY, playSz, playSz);
    m.configRect = new Rect(cx - idiv(subSz, 2), configY, subSz, subSz);
    m.quitRect = new Rect(cx - idiv(subSz, 2), quitY, subSz, subSz);
    return m;
  }

  static computeScoreMetrics(viewportW, viewportH, systemDpi, overrideDiagInches = 0.0) {
    const s = new ScoreMetrics();
    if (!FailFast.requirePositiveInt(viewportW, 'viewport_w')) return s;
    if (!FailFast.requirePositiveInt(viewportH, 'viewport_h')) return s;
    if (!FailFast.requirePositiveInt(systemDpi, 'system_dpi')) return s;

    const ppi = ResponsiveLayout.computeEffectivePpi(viewportW, viewportH, systemDpi, overrideDiagInches);
    const diagIn = Math.hypot(viewportW, viewportH) / ppi;
    const baseScale = Math.min(viewportW / 1920.0, viewportH / 1080.0);
    const uiBoost = diagIn <= 12.0 ? clamp(18.0 / Math.max(6.0, diagIn), 1.0, 1.7) : 1.0;
    const effScale = baseScale * uiBoost;

    const cx = idiv(viewportW, 2);
    const cy = idiv(viewportH, 2);

    const maxSpan = Math.round(viewportW * 0.9);
    s.starSpacing = Math.min(Math.max(28, Math.round(52.0 * effScale)), idiv(maxSpan, 9));
    s.starRadius = clampi(Math.round(s.starSpacing * 0.35), 12, 34);
    const minStarsY = Math.max(s.starRadius + 48, Math.round(viewportH * 0.125));
    s.starsCenterY = Math.max(minStarsY, cy - Math.round(340.0 * baseScale));
    s.starsStartY = -Math.round(80.0 * effScale);

    s.subtitleFontSize = clampi(Math.round(20.0 * effScale), 15, 32);
    s.subtitleCenter = new Vec2(cx, viewportH - Math.max(24, Math.round(34.0 * baseScale)));

    const playSz = clampi(Math.round(95.0 * effScale), 76, Math.round(viewportH * 0.135));
    const subtitleTopY = s.subtitleCenter.y - s.subtitleFontSize;
    const minGapAboveSub = Math.max(20, Math.round(28.0 * baseScale));
    const maxBtnY = subtitleTopY - minGapAboveSub - playSz;
    const btnY = Math.min(maxBtnY, cy + Math.round(260.0 * baseScale));
    s.replayRect = new Rect(cx - idiv(playSz, 2), btnY, playSz, playSz);

    const topBand = s.starsCenterY + s.starRadius + Math.max(18, Math.round(24.0 * baseScale));
    const botBand = s.replayRect.y - Math.max(18, Math.round(24.0 * baseScale));
    const availAnimalH = Math.max(180, botBand - topBand);
    s.animalSize = clampi(Math.round(520.0 * effScale), 240, availAnimalH);
    s.animalCenter = new Vec2(cx, idiv(topBand + botBand, 2));
    return s;
  }
}
