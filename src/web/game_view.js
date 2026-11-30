import { CardItem } from './card_node.js';
import { FailFast } from './fail_fast.js';
import { Rect, idiv } from './geometry.js';
import { Color } from './rainbow_math.js';
import { ResponsiveLayout } from './responsive_layout.js';
import { StarRenderer } from './star_renderer.js';
import { UIIconButton } from './ui_widgets.js';

export class GameView {
  constructor(screenW, screenH, systemDpi, overrideDiagInches, session, audioMgr) {
    this.screenW = 0;
    this.screenH = 0;
    this.systemDpi = 96;
    this.overrideDiagInches = 0.0;
    this.session = null;
    this.audioMgr = null;

    this.cards = [];
    this.phase = 'FLYING_IN';
    this.phaseTime = 0.0;
    this.totalElapsed = 0.0;
    this.hasPlayedQuestion = false;

    this.headerMetrics = null;
    this.cardMetrics = null;
    this.btnMenu = null;
    this.btnRepeat = null;

    if (!FailFast.requirePositiveInt(screenW, 'p_screen_w')) return;
    if (!FailFast.requirePositiveInt(screenH, 'p_screen_h')) return;
    if (!FailFast.requirePositiveInt(systemDpi, 'p_system_dpi')) return;
    if (!FailFast.requireNotNull(session, 'p_session')) return;
    if (!FailFast.requireNotNull(audioMgr, 'p_audio_mgr')) return;

    this.screenW = screenW;
    this.screenH = screenH;
    this.systemDpi = systemDpi;
    this.overrideDiagInches = overrideDiagInches;
    this.session = session;
    this.audioMgr = audioMgr;

    this._rebuildHeader();
    this._setupRound();
  }

  _rebuildHeader() {
    this.headerMetrics = ResponsiveLayout.computeHeaderMetrics(
      this.screenW,
      this.screenH,
      this.systemDpi,
      this.overrideDiagInches
    );
    const bRect = this.headerMetrics.backBtnRect;
    this.btnMenu = new UIIconButton(
      bRect,
      'ARROW_LEFT',
      Color.WHITE,
      Color.from8(240, 240, 245),
      Color.from8(20, 20, 25),
      Math.max(12, Math.round(bRect.width * 0.22)),
      Color.from8(20, 20, 25),
      2
    );
  }

  _rebuildRepeatButton() {
    if (!this.cardMetrics) return;
    const rRect = this.cardMetrics.repeatBtnRect;
    if (!rRect || rRect.width <= 0 || rRect.height <= 0) return;

    this.btnRepeat = new UIIconButton(
      rRect,
      'SPEAKER',
      new Color(0.0, 0.0, 0.0, 0.0),
      new Color(0.0, 0.0, 0.0, 0.06),
      Color.from8(82, 88, 100),
      idiv(rRect.width, 2),
      new Color(0.0, 0.0, 0.0, 0.0),
      0
    );
    this.btnRepeat.showShadow = false;
    this.btnRepeat.disabledIconColor = Color.from8(205, 209, 217);
    this._syncRepeatButtonState();
  }

  _isRepeatButtonEnabled() {
    return this.phase === 'WAITING_GUESS' && !this.audioMgr.isVoiceBusy();
  }

  _syncRepeatButtonState() {
    if (this.btnRepeat) {
      this.btnRepeat.disabled = !this._isRepeatButtonEnabled();
    }
  }

  _replayQuestion() {
    if (!this._isRepeatButtonEnabled()) return;
    this.audioMgr.playVoice(
      this.session.currentRound.targetSymbol,
      'question',
      this.session.currentRound.promptMode
    );
    this._syncRepeatButtonState();
  }

  resize(screenW, screenH, systemDpi, overrideDiagInches = 0.0) {
    if (!FailFast.requirePositiveInt(screenW, 'p_screen_w')) return;
    if (!FailFast.requirePositiveInt(screenH, 'p_screen_h')) return;
    if (!FailFast.requirePositiveInt(systemDpi, 'p_system_dpi')) return;

    this.screenW = screenW;
    this.screenH = screenH;
    this.systemDpi = systemDpi;
    this.overrideDiagInches = overrideDiagInches;
    this._rebuildHeader();

    if (this.cards.length > 0) {
      this.cardMetrics = ResponsiveLayout.computeCardMetrics(
        this.screenW,
        this.screenH,
        this.systemDpi,
        this.cards.length,
        this.overrideDiagInches
      );
      for (let i = 0; i < this.cards.length; i += 1) {
        const r = new Rect(
          this.cardMetrics.startX + i * (this.cardMetrics.cardWidth + this.cardMetrics.spacing),
          this.cardMetrics.cardY,
          this.cardMetrics.cardWidth,
          this.cardMetrics.cardHeight
        );
        this.cards[i].updateLayoutTarget(r, this.screenW);
      }
      this._rebuildRepeatButton();
    }
  }

  _setupRound() {
    this.cards = [];
    this.phase = 'FLYING_IN';
    this.phaseTime = 0.0;
    this.hasPlayedQuestion = false;

    const roundData = this.session.currentRound;
    this.audioMgr.setLanguage(roundData.language);
    this.audioMgr.setVoice(roundData.voiceType);

    const symbols = roundData.displayedSymbols;
    const n = symbols.length;
    this.cardMetrics = ResponsiveLayout.computeCardMetrics(
      this.screenW,
      this.screenH,
      this.systemDpi,
      n,
      this.overrideDiagInches
    );

    for (let i = 0; i < n; i += 1) {
      const r = new Rect(
        this.cardMetrics.startX + i * (this.cardMetrics.cardWidth + this.cardMetrics.spacing),
        this.cardMetrics.cardY,
        this.cardMetrics.cardWidth,
        this.cardMetrics.cardHeight
      );
      this.cards.push(new CardItem(symbols[i], i, r, this.screenW, 0.08));
    }

    this._rebuildRepeatButton();
  }

  handleClick(pos) {
    if (this.btnMenu && this.btnMenu.isClicked(pos)) {
      this.audioMgr.stopAll();
      return 'MENU';
    }

    this._syncRepeatButtonState();
    if (this.btnRepeat && this.btnRepeat.isClicked(pos)) {
      this._replayQuestion();
      return '';
    }

    if (this.phase === 'WAITING_GUESS') {
      for (const card of this.cards) {
        if (card.isClicked(pos)) {
          this._handleCardClick(card);
          break;
        }
      }
    }
    return '';
  }

  _handleCardClick(card) {
    if (card.isWrong) return;
    const isCorrect = this.session.processGuess(card.symbol);
    if (isCorrect) {
      this.audioMgr.playSfxCorrect();
      card.triggerRainbow();
      this.audioMgr.playVoice(card.symbol, 'ans_pos', this.session.currentRound.promptMode);
      this.phase = 'SOLVED_FEEDBACK';
      this.phaseTime = 0.0;
    } else {
      this.audioMgr.playSfxWrong();
      card.triggerRedFlash();
      this.audioMgr.playVoice(card.symbol, 'ans_neg', this.session.currentRound.promptMode);
    }
    this._syncRepeatButtonState();
  }

  update(dt) {
    if (!FailFast.requireNonNegativeFloat(dt, 'dt')) return '';
    this.phaseTime += dt;
    this.totalElapsed += dt;

    for (const card of this.cards) {
      card.update(dt);
    }

    if (this.phase === 'FLYING_IN') {
      if (!this.hasPlayedQuestion && this.phaseTime >= 0.2) {
        this.audioMgr.playVoice(
          this.session.currentRound.targetSymbol,
          'question',
          this.session.currentRound.promptMode
        );
        this.hasPlayedQuestion = true;
      }

      const allIdle = this.cards.every((c) => c.state === 'IDLE');
      if (allIdle && this.phaseTime >= 0.6) {
        this.phase = 'WAITING_GUESS';
        this.phaseTime = 0.0;
      }
    } else if (this.phase === 'SOLVED_FEEDBACK') {
      if (!this.audioMgr.isVoiceBusy() && this.phaseTime >= 0.9) {
        for (const c of this.cards) {
          c.triggerFlyOut();
        }
        this.phase = 'FLYING_OUT';
        this.phaseTime = 0.0;
      }
    } else if (this.phase === 'FLYING_OUT') {
      if (this.phaseTime >= 0.8) {
        if (this.session.advanceToNextRound()) {
          this._setupRound();
        } else {
          return 'SCORE';
        }
      }
    }

    this._syncRepeatButtonState();
    return '';
  }

  render(ctx, fm, mousePos, isMouseDown, enableHover = true) {
    if (!FailFast.requireNotNull(ctx, 'canvas')) return;
    if (!FailFast.requireNotNull(fm, 'fm')) return;

    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, this.screenW, this.screenH);
    ctx.restore();

    this.btnMenu.render(ctx, mousePos, isMouseDown, 1.0);
    if (this.btnRepeat) {
      this.btnRepeat.render(ctx, mousePos, isMouseDown, 1.0);
    }

    const activeIdx = this.session.currentRoundNum - 1;
    const popProg = this.phase === 'SOLVED_FEEDBACK' ? Math.min(1.0, this.phaseTime / 0.35) : -1.0;
    const rbProg = this.phase === 'SOLVED_FEEDBACK' ? Math.min(1.0, this.phaseTime / 0.8) : -1.0;

    StarRenderer.drawProgressStars(
      ctx,
      this.headerMetrics.starsCenter,
      this.session.roundResults,
      10,
      this.headerMetrics.starRadius,
      this.headerMetrics.starSpacing,
      this.totalElapsed,
      activeIdx,
      popProg,
      rbProg
    );

    const roundFont = fm.getRoundFont(this.session.currentRoundNum);
    const fontSz = this.cardMetrics.fontSize;
    const capOffset = fm.getCapBaselineOffset(roundFont, fontSz);

    for (let passIdx = 0; passIdx < 3; passIdx += 1) {
      for (const card of this.cards) {
        let layer = 0;
        if (card.isCorrect) {
          layer = 2;
        } else if (enableHover && card.isClicked(mousePos)) {
          layer = 1;
        }
        if (layer === passIdx) {
          card.render(ctx, roundFont, fontSz, capOffset, mousePos, enableHover);
        }
      }
    }
  }
}
