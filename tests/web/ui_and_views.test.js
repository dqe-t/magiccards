import { beforeEach, describe, expect, it } from 'vitest';

import { AnimalManager } from '../../src/web/animal_manager.js';
import { AudioManager } from '../../src/web/audio_manager.js';
import { CardItem } from '../../src/web/card_node.js';
import { ConfigManager } from '../../src/web/config_manager.js';
import { ConfigScrollController } from '../../src/web/config_scroll_controller.js';
import { ConfigView } from '../../src/web/config_view.js';
import { FailFast } from '../../src/web/fail_fast.js';
import { FontManager } from '../../src/web/font_manager.js';
import { GameSession } from '../../src/web/game_session.js';
import { GameView } from '../../src/web/game_view.js';
import { Rect, Vec2 } from '../../src/web/geometry.js';
import { MainController } from '../../src/web/main_controller.js';
import { KEY_DOWN, KEY_ESCAPE, KEY_UP, MainMenuView } from '../../src/web/main_menu_view.js';
import { ProfileBar } from '../../src/web/profile_bar.js';
import { ProfileRenameDialog } from '../../src/web/profile_rename_dialog.js';
import { Color } from '../../src/web/rainbow_math.js';
import { ResponsiveLayout } from '../../src/web/responsive_layout.js';
import { RandomNumberGenerator } from '../../src/web/rng.js';
import { ScoreView } from '../../src/web/score_view.js';
import { StarRenderer } from '../../src/web/star_renderer.js';
import { UICheckbox, UIDropdown, UIIconButton, UISegmentedToggle, UIWidgets } from '../../src/web/ui_widgets.js';
import { WeightedSelector } from '../../src/web/weighted_selector.js';

function createMockCanvas2d() {
  return {
    font: '',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    shadowColor: '',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    save() {},
    restore() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    arc() {},
    fill() {},
    stroke() {},
    clip() {},
    fillRect() {},
    clearRect() {},
    fillText() {},
    drawImage() {},
    translate() {},
    measureText(str) {
      return { width: String(str).length * 14, actualBoundingBoxAscent: 18 };
    },
    createLinearGradient() {
      return { addColorStop() {} };
    },
  };
}

class MockVoiceAudioManager extends AudioManager {
  constructor() {
    super('assets/audio', { muted: true });
    this.mockBusy = false;
    this.questionPlayCount = 0;
    this.lastUtteranceType = '';
    this.lastSymbol = '';
  }

  isVoiceBusy() {
    return this.mockBusy;
  }

  playVoice(symbol, utteranceType, _promptMode) {
    this.lastSymbol = symbol;
    this.lastUtteranceType = utteranceType;
    if (utteranceType === 'question') {
      this.questionPlayCount += 1;
    }
    this.mockBusy = true;
    return true;
  }
}

beforeEach(() => {
  FailFast.testCaptureMode = true;
  FailFast.clearLastError();
  ConfigManager.setTestLocaleOverride('en_US');
});

describe('FontManager, StarRenderer, UIWidgets, and CardItem', () => {
  it('loads bundled font descriptors, SVG stars/icons, widgets, and card animations', () => {
    const fm = new FontManager([]);
    const fRound = fm.getRoundFont(1);
    expect(fRound).not.toBeNull();
    expect(fm.getCapBaselineOffset(fRound, 100)).toBeGreaterThan(10.0);

    expect(StarRenderer.getStarTexture(16, 'FILLED')).not.toBeNull();
    expect(StarRenderer.getStarTexture(16, 'WRONG')).not.toBeNull();
    expect(StarRenderer.getStarTexture(16, 'UNPLAYED')).not.toBeNull();
    expect(StarRenderer.computeStarPoints(new Vec2(50, 50), 20, 10).length).toBe(10);

    expect(UIWidgets.getIconTexture('PLAY', 48)).not.toBeNull();
    expect(UIWidgets.getIconTexture('GEAR', 48)).not.toBeNull();
    expect(UIWidgets.getIconTexture('SPEAKER', 48)).not.toBeNull();

    const btn = new UIIconButton(
      new Rect(100, 100, 80, 80),
      'PLAY',
      Color.BLACK,
      Color.GRAY,
      Color.WHITE,
      16,
      Color.BLACK,
      0
    );
    expect(btn.isClicked(new Vec2(140, 140))).toBe(true);
    expect(btn.isClicked(new Vec2(10, 10))).toBe(false);
    btn.disabled = true;
    expect(btn.isClicked(new Vec2(140, 140))).toBe(false);

    const cb = new UICheckbox(new Rect(50, 50, 40, 40), 'A', false);
    expect(cb.toggle()).toBe(true);

    const seg = new UISegmentedToggle(new Rect(200, 200, 200, 50), 'Français', 'English', true, false);
    expect(seg.isLeftClicked(new Vec2(250, 225))).toBe(true);
    expect(seg.isRightClicked(new Vec2(350, 225))).toBe(true);

    const card = new CardItem('A', 0, new Rect(200, 300, 210, 290), 1920, 0.08);
    expect(card.state).toBe('FLYING_IN');
    card.update(0.6);
    expect(card.state).toBe('IDLE');
    expect(card.isClicked(new Vec2(250, 350))).toBe(true);
    card.triggerRedFlash();
    expect(card.state).toBe('RED_FLASH');
    expect(card.isClicked(new Vec2(250, 350))).toBe(false);

    const card2 = new CardItem('B', 1, new Rect(450, 300, 210, 290), 1920, 0.08);
    card2.update(0.7);
    card2.triggerRainbow();
    expect(card2.state).toBe('RAINBOW_FLASH');
    const ctx = createMockCanvas2d();
    card2.render(ctx, fRound, 100, 34, new Vec2(0, 0), true);
    card2.triggerFlyOut();
    card2.update(0.7);
    expect(card2.currentX).toBeGreaterThan(1920);
  });
});

describe('ProfileBar, ProfileRenameDialog, UIDropdown, and MainMenuView', () => {
  it('handles profile selection, rename modal validation, dropdown popup, and keyboard cycling', () => {
    const cfg = ConfigManager.createDefaultConfig();
    const pbar = new ProfileBar(1920, 1080, new Rect(36, 24, 56, 56), cfg);
    expect(pbar.buttonRects.length).toBe(6);
    expect(pbar.buttonRects[0].width).toBeGreaterThanOrEqual(220);

    const clickP3 = pbar.handleClick(pbar.buttonRects[3].getCenterInt());
    expect(clickP3).toEqual({ action: 'SELECT', index: 3 });

    pbar.setActiveIndex(3);
    expect(pbar.handleClick(pbar.pencilRect.getCenterInt())).toEqual({ action: 'RENAME', index: 3 });

    let renamed = '';
    const dlg = new ProfileRenameDialog({});
    dlg.open('Profile 4', (val) => {
      renamed = val;
    });
    expect(dlg.isOpen()).toBe(true);
    expect(dlg.btnOk.text).toBe('');
    expect(dlg.btnCancel.text).toBe('');

    dlg.lineEdit.text = '   ';
    dlg._onOkPressed();
    expect(dlg.isOpen()).toBe(true);
    expect(dlg.errLabel.visible).toBe(true);

    dlg.lineEdit.text = 'Luka';
    dlg._onOkPressed();
    expect(dlg.isOpen()).toBe(false);
    expect(renamed).toBe('Luka');

    // Menu dropdown & keyboard navigation
    const menuCfgPath = 'user://test_menu_profile_selector.json';
    ConfigManager.removeConfig(menuCfgPath);
    const menu = new MainMenuView(1920, 1080, 96, 27.0, cfg, menuCfgPath);
    expect(menu.handleClick(menu.profileDropdown.rect.getCenterInt())).toBe('');
    expect(menu.profileDropdown.isOpen).toBe(true);
    expect(menu.handleClick(menu.btnPlay.rect.getCenterInt())).toBe('');
    expect(menu.profileDropdown.isOpen).toBe(false);

    menu.handleClick(menu.profileDropdown.rect.getCenterInt());
    menu.handleClick(menu.profileDropdown.getItemRect(2).getCenterInt());
    expect(cfg.activeProfileIndex).toBe(2);
    expect(ConfigManager.loadConfig(menuCfgPath).activeProfileIndex).toBe(2);

    expect(menu.handleKey(KEY_DOWN)).toBe(true);
    expect(cfg.activeProfileIndex).toBe(3);
    menu.handleKey(KEY_DOWN);
    menu.handleKey(KEY_DOWN);
    menu.handleKey(KEY_DOWN);
    expect(cfg.activeProfileIndex).toBe(0);
    menu.handleKey(KEY_UP);
    expect(cfg.activeProfileIndex).toBe(5);

    ConfigManager.removeConfig(menuCfgPath);
  });
});

describe('ConfigView, GameView (Repeat Button), ScoreView, and MainController', () => {
  it('supports config scrolling, bilingual titles, repeat question button lifecycle, score view, and state machine', () => {
    const ctx = createMockCanvas2d();
    const fm = new FontManager([]);

    // Config scrolling
    const sCtrl = new ConfigScrollController();
    sCtrl.updateContentBounds(800, 400);
    expect(sCtrl.maxScrollY).toBeGreaterThan(400);
    sCtrl.onDragStart();
    expect(sCtrl.onDrag(new Vec2(0, -5))).toBe(false);
    expect(sCtrl.onDrag(new Vec2(0, -25))).toBe(true);
    expect(sCtrl.onDragEnd()).toBe(true);

    // Repeat question button lifecycle
    const mockAm = new MockVoiceAudioManager();
    const cfg = ConfigManager.createDefaultConfig();
    const prof = cfg.getActiveProfile();
    const ws = new WeightedSelector(prof.symbolMemory, new RandomNumberGenerator(42));
    const session = new GameSession(prof.selectedSymbols, true, false, true, false, ws);
    const gv = new GameView(1920, 1080, 96, 27.0, session, mockAm);

    expect(gv.btnRepeat).not.toBeNull();
    expect(gv.btnRepeat.disabled).toBe(true);

    const repeatCenter = gv.btnRepeat.rect.getCenterInt();
    gv.handleClick(repeatCenter);
    expect(mockAm.questionPlayCount).toBe(0);

    gv.update(0.25);
    expect(mockAm.questionPlayCount).toBe(1);
    gv.update(0.45);
    expect(gv.phase).toBe('WAITING_GUESS');
    expect(gv.btnRepeat.disabled).toBe(true);

    mockAm.mockBusy = false;
    gv.update(0.02);
    expect(gv.btnRepeat.disabled).toBe(false);

    gv.handleClick(repeatCenter);
    expect(mockAm.questionPlayCount).toBe(2);
    expect(gv.btnRepeat.disabled).toBe(true);

    mockAm.mockBusy = false;
    gv.update(0.02);
    expect(gv.btnRepeat.disabled).toBe(false);

    const wrongCard = gv.cards.find((c) => c.symbol !== session.currentRound.targetSymbol);
    const targetCard = gv.cards.find((c) => c.symbol === session.currentRound.targetSymbol);
    gv.handleClick(wrongCard.targetRect.getCenterInt());
    expect(mockAm.lastUtteranceType).toBe('ans_neg');
    expect(gv.btnRepeat.disabled).toBe(true);

    mockAm.mockBusy = false;
    gv.update(0.02);
    expect(gv.btnRepeat.disabled).toBe(false);

    gv.handleClick(targetCard.targetRect.getCenterInt());
    expect(gv.phase).toBe('SOLVED_FEEDBACK');
    expect(gv.btnRepeat.disabled).toBe(true);
    gv.render(ctx, fm, new Vec2(0, 0), false, true);

    // ScoreView
    const animalMgr = new AnimalManager('assets/images/animals', 'assets/videos/animals');
    const results = [true, true, true, true, true, true, true, true, true, true];
    const sv = new ScoreView(1920, 1080, 96, 27.0, 10, results, animalMgr, mockAm, {});
    sv.update(0.5);
    sv.render(ctx, fm, new Vec2(0, 0), false);
    expect(sv.handleClick(sv.btnReplay.rect.getCenterInt())).toBe('PLAY');
    const vRect = sv.getVideoRect();
    expect(vRect.width / vRect.height).toBeCloseTo(16 / 9, 1);
    sv.close();

    // Localization FR vs EN
    ConfigManager.setTestLocaleOverride('fr_FR');
    expect(MainMenuView.getDefaultTitle()).toBe('LES CARTES MAGIQUES');
    const cvFr = new ConfigView(1920, 1080, 96, 27.0, cfg, 'user://loc_test.json');
    expect(cvFr.btnModeToggle.labelLeft).toBe('Nom des lettres');
    expect(cvFr.btnModeToggle.labelRight).toBe('Son des lettres');
    cvFr.render(ctx, fm, new Vec2(0, 0), false);

    ConfigManager.setTestLocaleOverride('en_US');
    expect(MainMenuView.getDefaultTitle()).toBe('MAGIC CARDS');
    ConfigManager.removeConfig('user://loc_test.json');

    // MainController end-to-end state transitions
    const ctrlCfgPath = 'user://ctrl_test.json';
    ConfigManager.removeConfig(ctrlCfgPath);
    const mockCanvasEl = {
      width: 1920,
      height: 1080,
      style: {},
      getContext: () => ctx,
      addEventListener() {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 1920, height: 1080 }),
    };
    const ctrl = new MainController({
      canvas: mockCanvasEl,
      configPath: ctrlCfgPath,
      muted: true,
      renameDialog: new ProfileRenameDialog({}),
    }).init();

    expect(ctrl.currentState).toBe('MENU');
    ctrl.handleKeyDown(KEY_DOWN, false);
    expect(ctrl.config.activeProfileIndex).toBe(1);
    ctrl.transitionTo('CONFIG');
    expect(ctrl.currentState).toBe('CONFIG');
    ctrl.handleKeyDown(KEY_ESCAPE, false);
    expect(ctrl.currentState).toBe('MENU');
    ctrl.transitionTo('PLAY');
    expect(ctrl.currentState).toBe('PLAY');
    ctrl.draw();
    ConfigManager.removeConfig(ctrlCfgPath);
  });
});
