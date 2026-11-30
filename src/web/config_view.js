import { ConfigManager } from './config_manager.js';
import { ConfigScrollController } from './config_scroll_controller.js';
import { FailFast } from './fail_fast.js';
import { Rect, clampi, idiv } from './geometry.js';
import { ProfileBar } from './profile_bar.js';
import { ProfileRenameDialog } from './profile_rename_dialog.js';
import { Color } from './rainbow_math.js';
import { ResponsiveLayout } from './responsive_layout.js';
import { UICheckbox, UIIconButton, UISegmentedToggle } from './ui_widgets.js';

export class ConfigView {
  constructor(
    screenW,
    screenH,
    systemDpi,
    overrideDiagInches,
    config,
    configSavePath,
    hostControl = null
  ) {
    this.screenW = 0;
    this.screenH = 0;
    this.systemDpi = 96;
    this.overrideDiagInches = 0.0;
    this.config = null;
    this.configSavePath = '';
    this.hostControl = null;

    this.checkboxes = [];
    this.btnBack = null;
    this.profileBar = null;
    this.renameDialog = null;
    this.btnLangToggle = null;
    this.btnModeToggle = null;
    this.gridMetrics = null;
    this.scrollCtrl = new ConfigScrollController();
    this.headerBottom = 100;
    this.errorY = 0;
    this.errorMessage = '';
    this.errorRemainingTime = 0.0;

    if (
      !FailFast.requirePositiveInt(screenW, 'p_screen_w') ||
      !FailFast.requirePositiveInt(screenH, 'p_screen_h')
    ) {
      return;
    }
    if (
      !FailFast.requirePositiveInt(systemDpi, 'p_system_dpi') ||
      !FailFast.requireNotNull(config, 'p_config')
    ) {
      return;
    }
    if (!FailFast.requireNonEmptyStr(configSavePath, 'p_config_save_path')) {
      return;
    }

    this.screenW = screenW;
    this.screenH = screenH;
    this.systemDpi = systemDpi;
    this.overrideDiagInches = overrideDiagInches;
    this.config = config;
    this.configSavePath = configSavePath;
    this.hostControl = hostControl;
    this._rebuildLayout();
  }

  resize(screenW, screenH, systemDpi, overrideDiagInches = 0.0) {
    if (
      !FailFast.requirePositiveInt(screenW, 'p_screen_w') ||
      !FailFast.requirePositiveInt(screenH, 'p_screen_h')
    ) {
      return;
    }
    this.screenW = screenW;
    this.screenH = screenH;
    this.systemDpi = systemDpi;
    this.overrideDiagInches = overrideDiagInches;
    this._rebuildLayout();
  }

  _rebuildLayout() {
    const header = ResponsiveLayout.computeHeaderMetrics(
      this.screenW,
      this.screenH,
      this.systemDpi,
      this.overrideDiagInches
    );
    let bRect = header.backBtnRect;
    const isDesktopLarge = this.screenW >= 1600 && this.screenH >= 900;
    if (isDesktopLarge) {
      const deskBackSz = clampi(Math.round(bRect.width * 1.6), 80, 96);
      bRect = new Rect(bRect.x, bRect.y, deskBackSz, deskBackSz);
    }

    this.headerBottom = bRect.end.y + 12;
    this.btnBack = new UIIconButton(
      bRect,
      'ARROW_LEFT',
      Color.WHITE,
      Color.from8(240, 240, 245),
      Color.from8(20, 20, 25),
      Math.max(12, Math.round(bRect.width * 0.22)),
      Color.from8(20, 20, 25),
      2
    );
    this.profileBar = new ProfileBar(this.screenW, this.screenH, bRect, this.config);

    this.gridMetrics = ResponsiveLayout.computeConfigGridMetrics(
      this.screenW,
      this.screenH,
      this.systemDpi,
      this.overrideDiagInches
    );
    this.checkboxes = [];

    const activeProf = this.config.getActiveProfile();
    const selectedSet = new Set(activeProf.selectedSymbols);

    const startUpperY = Math.max(this.headerBottom + 16, this.gridMetrics.upperY);
    const diffY = startUpperY - this.gridMetrics.upperY;
    this._addSymbolGroup(ConfigManager.getAllUppercase(), startUpperY, selectedSet);
    this._addSymbolGroup(
      ConfigManager.getAllLowercase(),
      this.gridMetrics.lowerY + diffY,
      selectedSet
    );
    this._addSymbolGroup(
      ConfigManager.getAllNumbers(),
      this.gridMetrics.numbersY + diffY,
      selectedSet
    );

    const mw = this.gridMetrics.modeBtnWidth;
    const mh = this.gridMetrics.modeBtnHeight;
    const lw = this.gridMetrics.langBtnWidth;
    const langY = this.gridMetrics.langY + diffY;
    const modeY = this.gridMetrics.modeY + diffY;

    let langRect;
    let modeRect;
    if (this.gridMetrics.isStacked) {
      langRect = new Rect(idiv(this.screenW - lw, 2), langY, lw, mh);
      modeRect = new Rect(idiv(this.screenW - mw, 2), modeY, mw, mh);
    } else {
      const totalW = lw + this.gridMetrics.modeSpacing + mw;
      const startX = idiv(this.screenW - totalW, 2);
      langRect = new Rect(startX, langY, lw, mh);
      modeRect = new Rect(startX + lw + this.gridMetrics.modeSpacing, modeY, mw, mh);
    }

    const isFr = ConfigManager.isSystemFrench();
    const modeLeft = isFr ? 'Nom des lettres' : 'Letter names';
    const modeRight = isFr ? 'Son des lettres' : 'Letter sounds';
    this.btnLangToggle = new UISegmentedToggle(
      langRect,
      'Français',
      'English',
      activeProf.langFrench,
      activeProf.langEnglish
    );
    this.btnModeToggle = new UISegmentedToggle(
      modeRect,
      modeLeft,
      modeRight,
      activeProf.askLetterNames,
      activeProf.askLetterSounds
    );

    this.errorY = this.gridMetrics.errorY + diffY;
    const contentBottom = Math.max(modeRect.end.y + 36, this.errorY + 40);
    this.scrollCtrl.updateContentBounds(contentBottom, this.screenH);
  }

  _syncUiWithActiveProfile() {
    const prof = this.config.getActiveProfile();
    const selectedSet = new Set(prof.selectedSymbols);
    for (const box of this.checkboxes) {
      box.checked = selectedSet.has(box.label);
    }
    if (this.btnLangToggle) {
      this.btnLangToggle.checkedLeft = prof.langFrench;
      this.btnLangToggle.checkedRight = prof.langEnglish;
    }
    if (this.btnModeToggle) {
      this.btnModeToggle.checkedLeft = prof.askLetterNames;
      this.btnModeToggle.checkedRight = prof.askLetterSounds;
    }
    if (this.profileBar) {
      this.profileBar.setActiveIndex(this.config.activeProfileIndex);
    }
  }

  _startRenameProfile(idx) {
    if (!this.renameDialog) {
      this.renameDialog =
        this.hostControl && this.hostControl.renameDialog
          ? this.hostControl.renameDialog
          : new ProfileRenameDialog();
    }
    const currentName = idx < this.config.profiles.length ? this.config.profiles[idx].name : '';
    this.renameDialog.open(currentName, (newName) => {
      this.config.renameProfile(idx, newName);
      ConfigManager.saveConfig(this.config, this.configSavePath);
      if (this.profileBar) {
        this.profileBar.updateProfiles(this.config);
      }
    });
  }

  _addSymbolGroup(symbols, startY, selectedSet) {
    const maxCols = this.gridMetrics.columnsPerRow;
    const boxSz = this.gridMetrics.boxSize;
    const pad = this.gridMetrics.pad;
    const totalCount = symbols.length;
    const colsInGroup = totalCount === 20 && maxCols < 20 ? 10 : maxCols;

    let idx = 0;
    let row = 0;
    while (idx < totalCount) {
      const countThisRow = Math.min(colsInGroup, totalCount - idx);
      const rowW = countThisRow * boxSz + (countThisRow - 1) * pad;
      const startX = idiv(this.screenW - rowW, 2);
      const y = startY + row * (boxSz + pad);
      for (let c = 0; c < countThisRow; c += 1) {
        const sym = symbols[idx + c];
        const r = new Rect(startX + c * (boxSz + pad), y, boxSz, boxSz);
        this.checkboxes.push(new UICheckbox(r, sym, selectedSet.has(sym)));
      }
      idx += countThisRow;
      row += 1;
    }
  }

  showError(message, duration) {
    if (
      !FailFast.requireNonEmptyStr(message, 'message') ||
      !FailFast.requirePositiveFloat(duration, 'duration')
    ) {
      return;
    }
    this.errorMessage = message;
    this.errorRemainingTime = duration;
  }

  update(dt) {
    if (!FailFast.requireNonNegativeFloat(dt, 'dt')) return;
    if (this.errorRemainingTime > 0.0) {
      this.errorRemainingTime = Math.max(0.0, this.errorRemainingTime - dt);
    }
    this.scrollCtrl.update(dt, this.screenW, this.screenH);
  }

  handleDrag(relative, mousePos) {
    if (mousePos.y <= this.headerBottom && this.profileBar) {
      return this.profileBar.onDrag(relative);
    }
    return this.scrollCtrl.onDrag(relative);
  }

  handleDragEnd() {
    const pDrag = this.profileBar ? this.profileBar.onDragEnd() : false;
    const cDrag = this.scrollCtrl.onDragEnd();
    return pDrag || cDrag;
  }

  handleWheel(direction, mousePos) {
    if (mousePos.y <= this.headerBottom && this.profileBar) {
      this.profileBar.onWheel(direction);
    } else {
      this.scrollCtrl.onWheel(direction);
    }
  }

  handleClick(pos) {
    if (this.renameDialog && this.renameDialog.isOpen()) {
      return '';
    }

    if (pos.y <= this.headerBottom) {
      if (this.btnBack && this.btnBack.isClicked(pos)) {
        return 'MENU';
      }
      if (this.profileBar) {
        const pAct = this.profileBar.handleClick(pos);
        const actType = String(pAct.action ?? 'NONE');
        if (actType === 'SELECT') {
          const idx = Number(pAct.index ?? 0);
          if (idx !== this.config.activeProfileIndex) {
            this.config.setActiveProfileIndex(idx);
            ConfigManager.saveConfig(this.config, this.configSavePath);
            this._syncUiWithActiveProfile();
          }
          return '';
        }
        if (actType === 'RENAME') {
          this._startRenameProfile(Number(pAct.index ?? 0));
          return '';
        }
      }
      return '';
    }

    if (this.scrollCtrl.handleIndicatorClick(pos)) {
      return '';
    }

    const isFr = ConfigManager.isSystemFrench();
    const errLang = isFr ? 'Choisis au moins une langue !' : 'Select at least one language!';
    const errMode = isFr ? 'Choisis au moins un mode de jeu !' : 'Select at least one game mode!';
    const errSym = isFr
      ? `Choisis au moins ${ConfigManager.MIN_SELECTED_SYMBOLS} lettres ou chiffres !`
      : `Select at least ${ConfigManager.MIN_SELECTED_SYMBOLS} letters or numbers!`;

    const cPos = this.scrollCtrl.screenToContent(pos);
    if (this.btnLangToggle) {
      if (this.btnLangToggle.isLeftClicked(cPos)) {
        if (this.btnLangToggle.checkedLeft && !this.btnLangToggle.checkedRight) {
          this.showError(errLang, 2.5);
          return '';
        }
        this.btnLangToggle.checkedLeft = !this.btnLangToggle.checkedLeft;
        this.config.langFrench = this.btnLangToggle.checkedLeft;
        ConfigManager.saveConfig(this.config, this.configSavePath);
        return '';
      }
      if (this.btnLangToggle.isRightClicked(cPos)) {
        if (this.btnLangToggle.checkedRight && !this.btnLangToggle.checkedLeft) {
          this.showError(errLang, 2.5);
          return '';
        }
        this.btnLangToggle.checkedRight = !this.btnLangToggle.checkedRight;
        this.config.langEnglish = this.btnLangToggle.checkedRight;
        ConfigManager.saveConfig(this.config, this.configSavePath);
        return '';
      }
    }

    if (this.btnModeToggle) {
      if (this.btnModeToggle.isLeftClicked(cPos)) {
        if (this.btnModeToggle.checkedLeft && !this.btnModeToggle.checkedRight) {
          this.showError(errMode, 2.5);
          return '';
        }
        this.btnModeToggle.checkedLeft = !this.btnModeToggle.checkedLeft;
        this.config.askLetterNames = this.btnModeToggle.checkedLeft;
        ConfigManager.saveConfig(this.config, this.configSavePath);
        return '';
      }
      if (this.btnModeToggle.isRightClicked(cPos)) {
        if (this.btnModeToggle.checkedRight && !this.btnModeToggle.checkedLeft) {
          this.showError(errMode, 2.5);
          return '';
        }
        this.btnModeToggle.checkedRight = !this.btnModeToggle.checkedRight;
        this.config.askLetterSounds = this.btnModeToggle.checkedRight;
        ConfigManager.saveConfig(this.config, this.configSavePath);
        return '';
      }
    }

    for (const box of this.checkboxes) {
      if (box.isClicked(cPos)) {
        if (box.checked) {
          const remainingDistinct = new Set();
          for (const b of this.checkboxes) {
            if (b.checked && b !== box) {
              remainingDistinct.add(b.label.toUpperCase());
            }
          }
          if (remainingDistinct.size < ConfigManager.MIN_SELECTED_SYMBOLS) {
            this.showError(errSym, 2.5);
            return '';
          }
        }

        box.toggle();
        const updatedSymbols = this.checkboxes.filter((b) => b.checked).map((b) => b.label);
        this.config.selectedSymbols = updatedSymbols;
        ConfigManager.saveConfig(this.config, this.configSavePath);
        return '';
      }
    }

    return '';
  }

  close() {
    if (this.renameDialog && this.renameDialog.isOpen()) {
      this.renameDialog.close();
    }
  }

  render(ctx, fm, mousePos, isMouseDown) {
    if (!FailFast.requireNotNull(ctx, 'canvas') || !FailFast.requireNotNull(fm, 'fm')) {
      return;
    }

    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, this.screenW, this.screenH);
    ctx.restore();

    const boldFont = fm.getUiFont(true);

    // 1. Scrollable symbol checkboxes & toggles
    ctx.save();
    if (typeof ctx.translate === 'function') {
      ctx.translate(0.0, -this.scrollCtrl.scrollY);
    }
    const cMouse = this.scrollCtrl.screenToContent(mousePos);
    for (const box of this.checkboxes) {
      box.render(ctx, boldFont, this.gridMetrics.boxFontSize, cMouse);
    }

    if (this.btnLangToggle) {
      this.btnLangToggle.render(ctx, boldFont, this.gridMetrics.modeFontSize, cMouse);
    }
    if (this.btnModeToggle) {
      this.btnModeToggle.render(ctx, boldFont, this.gridMetrics.modeFontSize, cMouse);
    }

    if (this.errorRemainingTime > 0.0 && this.errorMessage.length > 0) {
      const alpha =
        this.errorRemainingTime < 0.4 ? Math.min(1.0, this.errorRemainingTime / 0.4) : 1.0;
      const errFsize = this.gridMetrics.modeFontSize;
      const errSz = boldFont.getStringSize(this.errorMessage, errFsize);
      const errX = this.screenW * 0.5 - errSz.x * 0.5;
      const errCol = new Color(215.0 / 255.0, 45.0 / 255.0, 45.0 / 255.0, alpha);

      ctx.font = boldFont.toCssFont(errFsize);
      ctx.fillStyle = errCol.toCss();
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(this.errorMessage, errX, this.errorY);
    }
    ctx.restore();

    // 2. Top fixed header bar + masks + profile bar + back button
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, this.screenW, this.headerBottom);
    ctx.restore();

    if (this.profileBar) {
      this.profileBar.render(ctx, boldFont, mousePos, isMouseDown);
    }

    const leftMaskW = this.btnBack ? this.btnBack.rect.end.x + 8 : this.headerBottom;
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, leftMaskW, this.headerBottom);
    if (this.profileBar) {
      const rightMaskX = this.profileBar.barRect.end.x;
      if (rightMaskX < this.screenW) {
        ctx.fillRect(rightMaskX, 0, this.screenW - rightMaskX, this.headerBottom);
      }
    }
    ctx.restore();

    this.btnBack.render(ctx, mousePos, isMouseDown, 1.0);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, this.headerBottom);
    ctx.lineTo(this.screenW, this.headerBottom);
    ctx.strokeStyle = Color.from8(230, 230, 235).toCss();
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // 3. Scroll indicator chevron
    this.scrollCtrl.renderIndicator(ctx, this.screenW, this.screenH, mousePos);
  }
}
