import { FailFast } from './fail_fast.js';
import { Vec2 } from './geometry.js';

let sharedMeasureCtx = null;
let measureCtxInitialized = false;

function getMeasureCtx() {
  if (measureCtxInitialized) {
    return sharedMeasureCtx;
  }
  measureCtxInitialized = true;
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')) {
    return null;
  }
  if (typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (ctx && typeof ctx.measureText === 'function') {
        sharedMeasureCtx = ctx;
        return sharedMeasureCtx;
      }
    } catch {
      // Headless fallback
    }
  }
  return null;
}

export class FontDescriptor {
  constructor(name, cssFamily, weight, filePath) {
    this.name = name;
    this.cssFamily = cssFamily;
    this.weight = weight;
    this.filePath = filePath;
    this._ascentRatioCache = null;
  }

  toCssFont(fontSize) {
    return `${this.weight} ${Math.max(1, Math.round(fontSize))}px ${this.cssFamily}`;
  }

  getStringSize(text, fontSize) {
    const str = String(text ?? '');
    if (str.length === 0 || fontSize <= 0) {
      return new Vec2(0, fontSize);
    }
    const ctx = getMeasureCtx();
    if (ctx) {
      ctx.font = this.toCssFont(fontSize);
      const m = ctx.measureText(str);
      if (m && typeof m.width === 'number' && m.width > 0) {
        return new Vec2(m.width, fontSize * 1.2);
      }
    }
    // Deterministic proportional estimate for jsdom unit tests
    return new Vec2(str.length * fontSize * 0.56, fontSize * 1.2);
  }

  getAscent(fontSize) {
    if (fontSize <= 0) return 0.0;
    const ctx = getMeasureCtx();
    if (ctx) {
      ctx.font = this.toCssFont(fontSize);
      const m = ctx.measureText('H');
      if (m && typeof m.actualBoundingBoxAscent === 'number' && m.actualBoundingBoxAscent > 0) {
        // Map exact capital 'H' height so ascent * 0.36 === 0.5 * capHeight (optical vertical center)
        return m.actualBoundingBoxAscent / 0.72;
      }
    }
    return fontSize * 0.96;
  }
}

export class FontManager {
  static BUNDLED_FONT_FILES = {
    'Segoe UI': {
      path: 'assets/fonts/segoeuib.ttf',
      family: "'Bundled Segoe UI', 'Segoe UI', sans-serif",
      weight: 700,
    },
    'Segoe UI Regular': {
      path: 'assets/fonts/segoeui.ttf',
      family: "'Bundled Segoe UI', 'Segoe UI', sans-serif",
      weight: 400,
    },
    'Comic Sans MS': {
      path: 'assets/fonts/comicbd.ttf',
      family: "'Bundled Comic Sans MS', 'Comic Sans MS', cursive, sans-serif",
      weight: 700,
    },
    Calibri: {
      path: 'assets/fonts/calibrib.ttf',
      family: "'Bundled Calibri', 'Calibri', sans-serif",
      weight: 700,
    },
    Verdana: {
      path: 'assets/fonts/verdanab.ttf',
      family: "'Bundled Verdana', 'Verdana', sans-serif",
      weight: 700,
    },
    'Trebuchet MS': {
      path: 'assets/fonts/trebucbd.ttf',
      family: "'Bundled Trebuchet MS', 'Trebuchet MS', sans-serif",
      weight: 700,
    },
  };

  static DEFAULT_FONT_POOL = [
    'Segoe UI',
    'Comic Sans MS',
    'Calibri',
    'Verdana',
    'Trebuchet MS',
  ];

  constructor(customPool = []) {
    if (!Array.isArray(customPool) || customPool.length === 0) {
      this.fontPool = [...FontManager.DEFAULT_FONT_POOL];
    } else {
      this.fontPool = [...customPool];
    }
    this._fontCache = new Map();
  }

  static async preloadBundledFonts() {
    if (typeof document === 'undefined' || !document.fonts) {
      return;
    }
    const specs = [
      "400 24px 'Bundled Segoe UI'",
      "700 24px 'Bundled Segoe UI'",
      "700 24px 'Bundled Comic Sans MS'",
      "700 24px 'Bundled Calibri'",
      "700 24px 'Bundled Verdana'",
      "700 24px 'Bundled Trebuchet MS'",
    ];
    await Promise.allSettled(specs.map((spec) => document.fonts.load(spec)));
  }

  getFont(fontName, bold = true) {
    if (!FailFast.requireNonEmptyStr(fontName, 'font_name')) {
      return new FontDescriptor('Fallback', 'sans-serif', 700, '');
    }

    let lookupKey = fontName;
    if (fontName === 'Segoe UI' && !bold) {
      lookupKey = 'Segoe UI Regular';
    }

    if (this._fontCache.has(lookupKey)) {
      return this._fontCache.get(lookupKey);
    }

    const entry =
      FontManager.BUNDLED_FONT_FILES[lookupKey] || FontManager.BUNDLED_FONT_FILES['Segoe UI'];
    const descriptor = new FontDescriptor(lookupKey, entry.family, entry.weight, entry.path);
    this._fontCache.set(lookupKey, descriptor);
    return descriptor;
  }

  getUiFont(bold = true) {
    return this.getFont('Segoe UI', bold);
  }

  getTitleFont() {
    return this.getFont('Trebuchet MS', true);
  }

  getCardFont(cardIndex) {
    if (!FailFast.requireNonNegativeInt(cardIndex, 'card_index')) {
      return this.getFont('Segoe UI', true);
    }
    const fontName = this.fontPool[cardIndex % this.fontPool.length];
    return this.getFont(fontName, true);
  }

  getRoundFont(roundIndex) {
    if (!FailFast.requirePositiveInt(roundIndex, 'round_index')) {
      return this.getFont('Segoe UI', true);
    }
    const idx = Math.max(0, roundIndex - 1);
    const fontName = this.fontPool[idx % this.fontPool.length];
    return this.getFont(fontName, true);
  }

  getCapBaselineOffset(font, fontSize) {
    if (!FailFast.requireNotNull(font, 'font')) {
      return 0.0;
    }
    if (!FailFast.requirePositiveInt(fontSize, 'font_size')) {
      return 0.0;
    }
    return font.getAscent(fontSize) * 0.36;
  }
}
