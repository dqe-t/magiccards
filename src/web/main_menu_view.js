import { ConfigManager } from './config_manager.js';
import { FailFast } from './fail_fast.js';
import { Vec2, clampi, posmod } from './geometry.js';
import { Color, RainbowMath } from './rainbow_math.js';
import { ResponsiveLayout } from './responsive_layout.js';
import { UIDropdown, UIIconButton } from './ui_widgets.js';

export const KEY_UP = 'ArrowUp';
export const KEY_DOWN = 'ArrowDown';
export const KEY_ESCAPE = 'Escape';
export const KEY_ENTER = 'Enter';
export const KEY_SPACE = ' ';

export class MainMenuView {
  constructor(
    screenW,
    screenH,
    systemDpi,
    overrideDiagInches = 0.0,
    config = null,
    configSavePath = ''
  ) {
    this.screenW = 0;
    this.screenH = 0;
    this.systemDpi = 96;
    this.overrideDiagInches = 0.0;

    this.btnPlay = null;
    this.btnConfig = null;
    this.btnQuit = null;
    this.profileDropdown = null;
    this.metrics = null;
    this.animTime = 0.0;
    this.customTitle = '';
    this.config = null;
    this.configSavePath = '';

    if (!FailFast.requirePositiveInt(screenW, 'p_screen_w')) return;
    if (!FailFast.requirePositiveInt(screenH, 'p_screen_h')) return;
    if (!FailFast.requirePositiveInt(systemDpi, 'p_system_dpi')) return;

    if (config === null || config === undefined) {
      if (configSavePath !== '') {
        FailFast.fail('CRITICAL: p_config must not be null when p_config_save_path is provided.');
        return;
      }
      this.config = ConfigManager.createDefaultConfig();
      this.configSavePath = '';
    } else {
      this.config = config;
      if (configSavePath !== '') {
        if (!FailFast.requireNonEmptyStr(configSavePath, 'p_config_save_path')) {
          return;
        }
        this.configSavePath = configSavePath;
      }
    }

    this.screenW = screenW;
    this.screenH = screenH;
    this.systemDpi = systemDpi;
    this.overrideDiagInches = overrideDiagInches;
    this._rebuildLayout();
  }

  resize(screenW, screenH, systemDpi, overrideDiagInches = 0.0) {
    if (!FailFast.requirePositiveInt(screenW, 'p_screen_w')) return;
    if (!FailFast.requirePositiveInt(screenH, 'p_screen_h')) return;
    if (!FailFast.requirePositiveInt(systemDpi, 'p_system_dpi')) return;

    this.screenW = screenW;
    this.screenH = screenH;
    this.systemDpi = systemDpi;
    this.overrideDiagInches = overrideDiagInches;
    this._rebuildLayout();
  }

  _rebuildLayout() {
    this.metrics = ResponsiveLayout.computeMenuMetrics(
      this.screenW,
      this.screenH,
      this.systemDpi,
      this.overrideDiagInches
    );
    const playR = this.metrics.playRect;
    const cfgR = this.metrics.configRect;
    const quitR = this.metrics.quitRect;

    this.btnPlay = new UIIconButton(
      playR,
      'PLAY',
      Color.from8(20, 20, 25),
      Color.from8(50, 50, 60),
      Color.WHITE,
      Math.max(18, Math.round(playR.width * 0.22)),
      Color.from8(20, 20, 25),
      0
    );
    this.btnConfig = new UIIconButton(
      cfgR,
      'GEAR',
      Color.WHITE,
      Color.from8(240, 240, 245),
      Color.from8(20, 20, 25),
      Math.max(12, Math.round(cfgR.width * 0.22)),
      Color.from8(20, 20, 25),
      3
    );
    this.btnQuit = new UIIconButton(
      quitR,
      'EXIT',
      Color.WHITE,
      Color.from8(240, 240, 245),
      Color.from8(20, 20, 25),
      Math.max(12, Math.round(quitR.width * 0.22)),
      Color.from8(20, 20, 25),
      3
    );

    const wasOpen = this.profileDropdown ? this.profileDropdown.isOpen : false;
    const names = this._getProfileNames();
    const activeIdx = this.config
      ? clampi(this.config.activeProfileIndex, 0, Math.max(0, names.length - 1))
      : 0;
    this.profileDropdown = new UIDropdown(
      this.metrics.profileDropdownRect,
      names,
      activeIdx,
      this.screenH
    );
    this.profileDropdown.isOpen = wasOpen;
  }

  _getProfileNames() {
    if (!this.config) return [];
    return this.config.profiles.map((p) => p.name);
  }

  bindConfig(config, configSavePath) {
    if (!FailFast.requireNotNull(config, 'p_config')) return false;
    if (!FailFast.requireNonEmptyStr(configSavePath, 'p_config_save_path')) return false;
    this.config = config;
    this.configSavePath = configSavePath;
    this.syncFromConfig();
    return true;
  }

  syncFromConfig() {
    if (!FailFast.requireNotNull(this.config, 'config')) return;
    if (this.profileDropdown) {
      const names = this._getProfileNames();
      const idx = clampi(this.config.activeProfileIndex, 0, Math.max(0, names.length - 1));
      this.profileDropdown.setItems(names, idx);
      this.profileDropdown.close();
    }
    this.setCustomTitle(MainMenuView.getTitleForProfileOrSystem(this.config.getActiveProfile()));
  }

  selectProfile(idx) {
    if (!FailFast.requireNotNull(this.config, 'config')) return false;
    if (!this.config.setActiveProfileIndex(idx)) return false;
    if (this.profileDropdown) {
      this.profileDropdown.setSelectedIndex(idx);
    }
    if (this.configSavePath) {
      if (!ConfigManager.saveConfig(this.config, this.configSavePath)) {
        return false;
      }
    }
    this.setCustomTitle(MainMenuView.getTitleForProfileOrSystem(this.config.getActiveProfile()));
    return true;
  }

  handleKey(key) {
    if (!this.profileDropdown) return false;
    if (key === KEY_DOWN || key === 'Down') {
      const nextIdx = this.profileDropdown.stepSelection(1);
      return this.selectProfile(nextIdx);
    }
    if (key === KEY_UP || key === 'Up') {
      const prevIdx = this.profileDropdown.stepSelection(-1);
      return this.selectProfile(prevIdx);
    }
    if (
      this.profileDropdown.isOpen &&
      (key === KEY_ESCAPE || key === KEY_ENTER || key === 'NumpadEnter' || key === KEY_SPACE)
    ) {
      this.profileDropdown.close();
      return true;
    }
    return false;
  }

  update(dt) {
    if (!FailFast.requireNonNegativeFloat(dt, 'dt')) return;
    this.animTime += dt;
  }

  handleClick(pos) {
    if (this.profileDropdown) {
      const ddRes = this.profileDropdown.handleClick(pos);
      const ddAction = String(ddRes.action ?? 'NONE');
      if (ddAction === 'SELECT') {
        this.selectProfile(Number(ddRes.index ?? 0));
        return '';
      }
      if (ddAction === 'TOGGLE' || ddAction === 'DISMISS') {
        return '';
      }
    }

    if (this.btnPlay && this.btnPlay.isClicked(pos)) return 'PLAY';
    if (this.btnConfig && this.btnConfig.isClicked(pos)) return 'CONFIG';
    if (this.btnQuit && this.btnQuit.isClicked(pos)) return 'QUIT';
    return '';
  }

  static computeTitleCharColor(charX, totalW, animT) {
    if (typeof animT !== 'number' || Number.isNaN(animT) || !Number.isFinite(animT)) {
      FailFast.fail('CRITICAL: anim_t must be a valid number.');
      return Color.from8(20, 20, 25);
    }
    if (typeof totalW !== 'number' || totalW <= 0.0) {
      FailFast.fail('CRITICAL: total_w must be positive.');
      return Color.from8(20, 20, 25);
    }

    const baseCol = Color.from8(20, 20, 25);
    const cycle = 4.5;
    const prog = posmod(animT, cycle) / cycle;
    const sweepSpan = totalW + 320.0;
    const centerU = prog * (sweepSpan + 280.0) - 140.0;
    const dist = Math.abs(charX - centerU) / 160.0;
    if (dist < 1.0) {
      const blend = 0.5 * (1.0 + Math.cos(dist * Math.PI));
      const rb = RainbowMath.sampleRainbowBandColor(
        charX / 42.0 - animT * 2.5,
        0.85,
        0.92,
        0.35
      );
      return baseCol.lerp(rb, blend);
    }
    return baseCol;
  }

  static getDefaultTitle() {
    return ConfigManager.isSystemFrench() ? 'LES CARTES MAGIQUES' : 'MAGIC CARDS';
  }

  static getTitleForProfileOrSystem(_profile = null) {
    return MainMenuView.getDefaultTitle();
  }

  setCustomTitle(title) {
    this.customTitle = String(title ?? '');
  }

  getTitleText() {
    if (this.customTitle.length > 0) {
      return this.customTitle;
    }
    return MainMenuView.getDefaultTitle();
  }

  render(ctx, fm, mousePos, isMouseDown) {
    if (!FailFast.requireNotNull(ctx, 'canvas')) return;
    if (!FailFast.requireNotNull(fm, 'fm')) return;

    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, this.screenW, this.screenH);

    const titleText = this.getTitleText();
    const titleFont = fm.getTitleFont();
    const fsize = this.metrics.titleFontSize;
    const fullSz = titleFont.getStringSize(titleText, fsize);
    const ascent = titleFont.getAscent(fsize);
    const startX = this.metrics.titleCenter.x - fullSz.x * 0.5;
    const baselineY = this.metrics.titleCenter.y + ascent * 0.36;

    ctx.font = titleFont.toCssFont(fsize);
    ctx.textBaseline = 'alphabetic';

    let cursorX = startX;
    for (let i = 0; i < titleText.length; i += 1) {
      const ch = titleText[i];
      const chW = titleFont.getStringSize(ch, fsize).x;
      const col = MainMenuView.computeTitleCharColor(
        cursorX - startX + chW * 0.5,
        Math.max(1.0, fullSz.x),
        this.animTime
      );
      ctx.fillStyle = col.toCss();
      ctx.fillText(ch, cursorX, baselineY);
      cursorX += chW;
    }
    ctx.restore();

    const ddOpen = Boolean(this.profileDropdown && this.profileDropdown.isOpen);
    const btnMouse = ddOpen ? new Vec2(-1000, -1000) : mousePos;
    const btnDown = ddOpen ? false : isMouseDown;

    this.btnPlay.render(ctx, btnMouse, btnDown, 1.0);
    this.btnConfig.render(ctx, btnMouse, btnDown, 1.0);
    this.btnQuit.render(ctx, btnMouse, btnDown, 1.0);

    if (this.profileDropdown) {
      this.profileDropdown.render(
        ctx,
        fm.getUiFont(true),
        this.metrics.profileDropdownFontSize,
        mousePos,
        isMouseDown
      );
    }
  }
}
