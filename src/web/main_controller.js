import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

import { AnimalManager } from './animal_manager.js';
import { AudioManager } from './audio_manager.js';
import { ConfigManager } from './config_manager.js';
import { ConfigView } from './config_view.js';
import { FontManager } from './font_manager.js';
import { GameSession } from './game_session.js';
import { GameView } from './game_view.js';
import { Vec2 } from './geometry.js';
import { KEY_ESCAPE, MainMenuView } from './main_menu_view.js';
import { ProfileRenameDialog } from './profile_rename_dialog.js';
import { ScoreView } from './score_view.js';
import { WeightedSelector } from './weighted_selector.js';

export class MainController {
  constructor(options = {}) {
    this.currentState = 'MENU';
    this.fm = null;
    this.am = null;
    this.animalMgr = null;
    this.config = null;
    this.configPath = options.configPath || ConfigManager.DEFAULT_USER_CONFIG_PATH;

    this.menuView = null;
    this.configView = null;
    this.gameView = null;
    this.scoreView = null;
    this.renameDialog = options.renameDialog || null;

    this.canvas = options.canvas || null;
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    this.videoElement = options.videoElement || null;

    this.screenW = 1920;
    this.screenH = 1080;
    this.cssWidth = 1920;
    this.cssHeight = 1080;
    this.systemDpi = 96;
    this.overrideDiagInches = 0.0;
    this.overrideWidth = 0;
    this.overrideHeight = 0;
    this.overrideDpi = 0;

    this.mousePos = new Vec2(0, 0);
    this.isMouseDown = false;
    this.isTouchDevice = false;
    this.muted = Boolean(options.muted ?? false);

    this._rafId = 0;
    this._lastTimestamp = 0;
    this._activePointerId = null;
    this._lastPointerPos = null;
  }

  init() {
    this._parseUrlParams();
    this._detectPlatformAndTouch();
    this._updateViewportMetrics();

    this.fm = new FontManager([]);
    this.am = new AudioManager('assets/audio', { muted: this.muted });
    this.animalMgr = new AnimalManager('assets/images/animals', 'assets/videos/animals');
    this.config = ConfigManager.loadConfig(this.configPath);

    if (!this.renameDialog && typeof document !== 'undefined') {
      this.renameDialog = new ProfileRenameDialog();
    }

    if (!this.isTouchDevice && this.canvas && this.canvas.style) {
      this.canvas.style.cursor = "url('assets/images/icons/hand_cursor.svg') 8 4, pointer";
    }

    this.menuView = new MainMenuView(
      this.screenW,
      this.screenH,
      this.systemDpi,
      this.overrideDiagInches,
      this.config,
      this.configPath
    );
    this.menuView.syncFromConfig();

    this.configView = new ConfigView(
      this.screenW,
      this.screenH,
      this.systemDpi,
      this.overrideDiagInches,
      this.config,
      this.configPath,
      this
    );

    this._bindDomAndCapacitorEvents();
    this._applyScreenPreviewParam();
    return this;
  }

  _applyScreenPreviewParam() {
    if (typeof window === 'undefined' || !window.location || !window.location.search) {
      return;
    }
    const screenId = new URLSearchParams(window.location.search).get('screen');
    if (!screenId) return;

    if (screenId === '02_config_screen') {
      this.transitionTo('CONFIG');
    } else if (screenId === '03_gameplay_3cards') {
      this.transitionTo('PLAY');
      if (this.gameView) this.gameView.update(0.75);
    } else if (screenId === '04_gameplay_5cards') {
      this.transitionTo('PLAY');
      if (this.gameView) {
        for (let r = 1; r <= 7; r += 1) {
          this.gameView.session.processGuess(this.gameView.session.currentRound.targetSymbol);
          this.gameView.session.advanceToNextRound();
        }
        this.gameView._setupRound();
        this.gameView.update(0.9);
      }
    } else if (screenId === '05_gameplay_solved') {
      this.transitionTo('PLAY');
      if (this.gameView) {
        this.gameView.update(0.75);
        const target = this.gameView.session.currentRound.targetSymbol;
        const targetCard = this.gameView.cards.find((c) => c.symbol === target);
        if (targetCard) {
          this.gameView.handleClick(targetCard.targetRect.getCenterInt());
          this.gameView.update(0.25);
        }
      }
    } else if (screenId === '06_score_screen') {
      this.transitionTo('PLAY');
      if (this.gameView) {
        this.gameView.session.score = 10;
        this.gameView.session.roundResults = Array(10).fill(true);
        this.transitionTo('SCORE');
        if (this.scoreView) this.scoreView.update(0.6);
      }
    }
  }

  _parseUrlParams() {
    if (typeof window === 'undefined' || !window.location || !window.location.search) {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const w = parseInt(params.get('width') || '0', 10);
    const h = parseInt(params.get('height') || '0', 10);
    const dpi = parseInt(params.get('dpi') || '0', 10);
    const inches = parseFloat(params.get('inches') || params.get('screen-inches') || '0');
    if (w > 0 && h > 0) {
      this.overrideWidth = w;
      this.overrideHeight = h;
    }
    if (dpi > 0) {
      this.overrideDpi = dpi;
    }
    if (inches > 0 && Number.isFinite(inches)) {
      this.overrideDiagInches = inches;
    }
    if (params.get('muted') === '1' || params.get('muted') === 'true') {
      this.muted = true;
    }
  }

  _detectPlatformAndTouch() {
    if (typeof window === 'undefined') {
      this.isTouchDevice = false;
      return;
    }
    const isNative = Capacitor.isNativePlatform();
    const platform = Capacitor.getPlatform();
    const coarsePointer =
      typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    this.isTouchDevice = isNative || platform === 'android' || platform === 'ios' || coarsePointer;
  }

  _updateViewportMetrics() {
    if (typeof window === 'undefined') {
      this.screenW = this.overrideWidth > 0 ? this.overrideWidth : 1920;
      this.screenH = this.overrideHeight > 0 ? this.overrideHeight : 1080;
      this.cssWidth = this.screenW;
      this.cssHeight = this.screenH;
      this.systemDpi = this.overrideDpi > 0 ? this.overrideDpi : 96;
      return;
    }

    this.cssWidth = Math.max(320, Math.round(window.innerWidth || 1920));
    this.cssHeight = Math.max(240, Math.round(window.innerHeight || 1080));
    const dpr = Math.max(1.0, window.devicePixelRatio || 1.0);

    if (this.overrideWidth > 0 && this.overrideHeight > 0) {
      this.screenW = this.overrideWidth;
      this.screenH = this.overrideHeight;
    } else {
      this.screenW = Math.max(320, Math.round(this.cssWidth * dpr));
      this.screenH = Math.max(240, Math.round(this.cssHeight * dpr));
    }

    if (this.overrideDpi > 0) {
      this.systemDpi = this.overrideDpi;
    } else if (window.__ANDROID_DISPLAY_METRICS__ && window.__ANDROID_DISPLAY_METRICS__.densityDpi > 0) {
      this.systemDpi = Math.round(window.__ANDROID_DISPLAY_METRICS__.densityDpi);
    } else if (this.isTouchDevice) {
      // Android DisplayMetrics.density === densityDpi / 160
      this.systemDpi = Math.max(120, Math.round(160.0 * dpr));
    } else {
      this.systemDpi = Math.max(72, Math.round(96.0 * dpr));
    }

    if (this.canvas) {
      if (this.canvas.width !== this.screenW || this.canvas.height !== this.screenH) {
        this.canvas.width = this.screenW;
        this.canvas.height = this.screenH;
      }
    }
  }

  setViewportOverride(width, height, dpi, diagInches = 0.0) {
    this.overrideWidth = width;
    this.overrideHeight = height;
    this.overrideDpi = dpi;
    this.overrideDiagInches = diagInches;
    this.onViewportSizeChanged();
  }

  onViewportSizeChanged() {
    this._updateViewportMetrics();
    if (this.menuView) {
      this.menuView.resize(this.screenW, this.screenH, this.systemDpi, this.overrideDiagInches);
    }
    if (this.configView) {
      this.configView.resize(this.screenW, this.screenH, this.systemDpi, this.overrideDiagInches);
    }
    if (this.gameView) {
      this.gameView.resize(this.screenW, this.screenH, this.systemDpi, this.overrideDiagInches);
    }
    if (this.scoreView) {
      this.scoreView.resize(this.screenW, this.screenH, this.systemDpi, this.overrideDiagInches);
    }
    this.draw();
  }

  _persistProgress() {
    if (this.config) {
      ConfigManager.saveConfig(this.config, this.configPath);
    }
  }

  _quitApplication() {
    if (typeof window !== 'undefined' && typeof window.__nativeQuit === 'function') {
      try {
        window.__nativeQuit();
        return;
      } catch {
        // Fallback below
      }
    }
    if (Capacitor.isNativePlatform()) {
      CapApp.exitApp().catch(() => {});
    } else if (typeof window !== 'undefined' && typeof window.close === 'function') {
      try {
        window.close();
      } catch {
        // Browsers ignore window.close on non-popup tabs
      }
    }
  }

  handleBackOrEscape() {
    if (this.renameDialog && this.renameDialog.isOpen()) {
      this.renameDialog.close();
      return;
    }

    if (this.currentState === 'MENU') {
      if (this.menuView && this.menuView.profileDropdown && this.menuView.profileDropdown.isOpen) {
        this.menuView.profileDropdown.close();
        this.draw();
        return;
      }
      this._quitApplication();
      return;
    }

    if (this.currentState === 'PLAY') {
      this._persistProgress();
    }
    if (this.scoreView) {
      this.scoreView.close();
      this.scoreView = null;
    }
    if (this.configView) {
      this.configView.close();
    }
    if (this.am) {
      this.am.stopAll();
    }
    if (this.menuView && this.config) {
      this.menuView.syncFromConfig();
    }
    this.currentState = 'MENU';
    this.draw();
  }

  handleKeyDown(key, repeat = false) {
    if (repeat) return false;
    if (this.renameDialog && this.renameDialog.isOpen()) {
      if (key === KEY_ESCAPE) {
        this.renameDialog.close();
        return true;
      }
      return false;
    }

    if (this.currentState === 'MENU' && this.menuView) {
      if (this.menuView.handleKey(key)) {
        this.draw();
        return true;
      }
    }

    if (key === KEY_ESCAPE) {
      this.handleBackOrEscape();
      return true;
    }
    return false;
  }

  _clientToCanvasPos(clientX, clientY) {
    if (!this.canvas || typeof this.canvas.getBoundingClientRect !== 'function') {
      return new Vec2(Math.round(clientX), Math.round(clientY));
    }
    const rect = this.canvas.getBoundingClientRect();
    const w = rect.width > 0 ? rect.width : this.cssWidth;
    const h = rect.height > 0 ? rect.height : this.cssHeight;
    const x = ((clientX - rect.left) / w) * this.screenW;
    const y = ((clientY - rect.top) / h) * this.screenH;
    return new Vec2(Math.round(x), Math.round(y));
  }

  _bindDomAndCapacitorEvents() {
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', () => this.onViewportSizeChanged());
      window.addEventListener('keydown', (ev) => {
        if (this.am) this.am.unlockAudio();
        if (this.handleKeyDown(ev.key, ev.repeat)) {
          ev.preventDefault();
        }
      });
      window.addEventListener('beforeunload', () => {
        if (this.currentState === 'PLAY') {
          this._persistProgress();
        }
      });
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden' && this.currentState === 'PLAY') {
          this._persistProgress();
        }
      });
    }

    if (this.canvas) {
      this.canvas.addEventListener('pointerdown', (ev) => {
        if (ev.button !== 0 && ev.pointerType === 'mouse') return;
        if (ev.pointerType === 'touch') {
          this.isTouchDevice = true;
          this.canvas.style.cursor = 'default';
        }
        if (this.am) this.am.unlockAudio();

        this._activePointerId = ev.pointerId;
        const pos = this._clientToCanvasPos(ev.clientX, ev.clientY);
        this.mousePos = pos;
        this._lastPointerPos = pos.clone();
        this.isMouseDown = true;

        if (this.currentState === 'CONFIG' && this.configView) {
          this.configView.scrollCtrl.onDragStart();
        } else {
          this.dispatchClick(pos);
        }
        this.draw();
      });

      this.canvas.addEventListener('pointermove', (ev) => {
        const pos = this._clientToCanvasPos(ev.clientX, ev.clientY);
        const prev = this._lastPointerPos || pos;
        const rel = new Vec2(pos.x - prev.x, pos.y - prev.y);
        this.mousePos = pos;
        this._lastPointerPos = pos.clone();

        if (
          this.isMouseDown &&
          (this._activePointerId === null || ev.pointerId === this._activePointerId) &&
          this.currentState === 'CONFIG' &&
          this.configView
        ) {
          this.configView.handleDrag(rel, pos);
        }
      });

      const finishPointer = (ev) => {
        if (this._activePointerId !== null && ev.pointerId !== this._activePointerId) {
          return;
        }
        const pos = this._clientToCanvasPos(ev.clientX, ev.clientY);
        this.mousePos = pos;
        const wasDown = this.isMouseDown;
        this.isMouseDown = false;
        this._activePointerId = null;

        if (wasDown && this.currentState === 'CONFIG' && this.configView) {
          const wasDragging = this.configView.handleDragEnd();
          if (!wasDragging) {
            this.dispatchClick(pos);
          }
        }
        this.draw();
      };

      this.canvas.addEventListener('pointerup', finishPointer);
      this.canvas.addEventListener('pointercancel', () => {
        this.isMouseDown = false;
        this._activePointerId = null;
        if (this.currentState === 'CONFIG' && this.configView) {
          this.configView.handleDragEnd();
        }
      });

      this.canvas.addEventListener(
        'wheel',
        (ev) => {
          if (this.currentState === 'CONFIG' && this.configView) {
            ev.preventDefault();
            const pos = this._clientToCanvasPos(ev.clientX, ev.clientY);
            const dir = ev.deltaY > 0 ? 1 : -1;
            this.configView.handleWheel(dir, pos);
            this.draw();
          }
        },
        { passive: false }
      );
    }

    if (Capacitor.isNativePlatform()) {
      CapApp.addListener('backButton', () => {
        this.handleBackOrEscape();
      }).catch(() => {});

      CapApp.addListener('pause', () => {
        if (this.currentState === 'PLAY') {
          this._persistProgress();
        }
      }).catch(() => {});
    }
  }

  dispatchClick(pos) {
    let action = '';
    if (this.currentState === 'MENU' && this.menuView) {
      action = this.menuView.handleClick(pos);
    } else if (this.currentState === 'CONFIG' && this.configView) {
      action = this.configView.handleClick(pos);
    } else if (this.currentState === 'PLAY' && this.gameView) {
      action = this.gameView.handleClick(pos);
    } else if (this.currentState === 'SCORE' && this.scoreView) {
      action = this.scoreView.handleClick(pos);
    }

    if (action) {
      this.transitionTo(action);
    }
  }

  transitionTo(action) {
    if (action === 'QUIT') {
      if (this.currentState === 'PLAY') {
        this._persistProgress();
      }
      if (this.scoreView) {
        this.scoreView.close();
        this.scoreView = null;
      }
      if (this.am) {
        this.am.stopAll();
      }
      this._quitApplication();
    } else if (action === 'MENU') {
      if (this.currentState === 'PLAY') {
        this._persistProgress();
      }
      if (this.scoreView) {
        this.scoreView.close();
        this.scoreView = null;
      }
      if (this.am) {
        this.am.stopAll();
      }
      if (this.menuView && this.config) {
        this.menuView.syncFromConfig();
      }
      this.currentState = 'MENU';
    } else if (action === 'CONFIG') {
      if (this.scoreView) {
        this.scoreView.close();
        this.scoreView = null;
      }
      if (this.menuView && this.menuView.profileDropdown) {
        this.menuView.profileDropdown.close();
      }
      this.configView = new ConfigView(
        this.screenW,
        this.screenH,
        this.systemDpi,
        this.overrideDiagInches,
        this.config,
        this.configPath,
        this
      );
      this.currentState = 'CONFIG';
    } else if (action === 'PLAY') {
      if (this.scoreView) {
        this.scoreView.close();
        this.scoreView = null;
      }
      if (this.menuView && this.menuView.profileDropdown) {
        this.menuView.profileDropdown.close();
      }
      if (this.am) {
        this.am.stopAll();
      }

      const sessionLangs = [];
      if (this.config.langFrench) sessionLangs.push('FR');
      if (this.config.langEnglish) sessionLangs.push('EN');
      if (this.am) {
        this.am.setAvailableLanguages(sessionLangs);
      }

      const activeProf = this.config.getActiveProfile();
      const selector = new WeightedSelector(activeProf.symbolMemory);
      const session = new GameSession(
        this.config.selectedSymbols,
        this.config.askLetterNames,
        this.config.askLetterSounds,
        this.config.langFrench,
        this.config.langEnglish,
        selector
      );
      this.gameView = new GameView(
        this.screenW,
        this.screenH,
        this.systemDpi,
        this.overrideDiagInches,
        session,
        this.am
      );
      this.currentState = 'PLAY';
    } else if (action === 'SCORE' && this.gameView) {
      this._persistProgress();
      if (this.scoreView) {
        this.scoreView.close();
      }
      this.scoreView = new ScoreView(
        this.screenW,
        this.screenH,
        this.systemDpi,
        this.overrideDiagInches,
        this.gameView.session.score,
        this.gameView.session.roundResults,
        this.animalMgr,
        this.am,
        this
      );
      this.currentState = 'SCORE';
    }
  }

  step(delta) {
    if (this.currentState === 'MENU' && this.menuView) {
      this.menuView.update(delta);
    } else if (this.currentState === 'CONFIG' && this.configView) {
      this.configView.update(delta);
    } else if (this.currentState === 'PLAY' && this.gameView) {
      const res = this.gameView.update(delta);
      if (res === 'SCORE') {
        this.transitionTo('SCORE');
      }
    } else if (this.currentState === 'SCORE' && this.scoreView) {
      this.scoreView.update(delta);
    }
  }

  draw() {
    if (!this.ctx) return;
    const hoverEnabled = !this.isTouchDevice;
    const renderMouse = hoverEnabled ? this.mousePos : new Vec2(-1000, -1000);

    if (this.currentState === 'MENU' && this.menuView) {
      this.menuView.render(this.ctx, this.fm, renderMouse, this.isMouseDown);
    } else if (this.currentState === 'CONFIG' && this.configView) {
      this.configView.render(this.ctx, this.fm, renderMouse, this.isMouseDown);
    } else if (this.currentState === 'PLAY' && this.gameView) {
      this.gameView.render(this.ctx, this.fm, renderMouse, this.isMouseDown, hoverEnabled);
    } else if (this.currentState === 'SCORE' && this.scoreView) {
      this.scoreView.render(this.ctx, this.fm, renderMouse, this.isMouseDown);
    }
  }

  startLoop() {
    if (typeof requestAnimationFrame !== 'function') return;
    this._lastTimestamp = performance.now();
    const tick = (now) => {
      const rawDt = (now - this._lastTimestamp) / 1000.0;
      this._lastTimestamp = now;
      const dt = Math.min(0.1, Math.max(0.0, rawDt));
      this.step(dt);
      this.draw();
      this._rafId = requestAnimationFrame(tick);
    };
    this._rafId = requestAnimationFrame(tick);
  }

  stopLoop() {
    if (this._rafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this._rafId);
      this._rafId = 0;
    }
  }
}
