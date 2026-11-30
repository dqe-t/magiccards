import { AnimalManager } from './animal_manager.js';
import { FailFast } from './fail_fast.js';
import { Rect, Vec2, clamp, clampi, idiv } from './geometry.js';
import { Color, RainbowMath } from './rainbow_math.js';
import { ResponsiveLayout } from './responsive_layout.js';
import { StarRenderer } from './star_renderer.js';
import { UIIconButton, UIWidgets } from './ui_widgets.js';

export class ScoreView {
  static VIDEO_ASPECT_RATIO = 1280.0 / 720.0;

  constructor(
    screenW,
    screenH,
    systemDpi,
    overrideDiagInches,
    score,
    roundResults,
    animalMgr,
    audioMgr,
    hostContext = null
  ) {
    this.screenW = 0;
    this.screenH = 0;
    this.systemDpi = 96;
    this.overrideDiagInches = 0.0;
    this.score = 0;
    this.roundResults = [];
    this.maxScore = 10;
    this.animalMgr = null;
    this.audioMgr = null;
    this.hostContext = null;

    this.animTime = 0.0;
    this.fadeDuration = 0.45;
    this.bounceAnimTime = 1.0;
    this.bounceDuration = 0.45;

    this.metrics = null;
    this.btnReplay = null;
    this.videoPlayer = null;
    this.overlayCtrl = null;
    this.videoFinished = false;
    this.videoPlayingReady = false;
    this.animalAspect = 1.0;

    if (
      !FailFast.requirePositiveInt(screenW, 'p_screen_w') ||
      !FailFast.requirePositiveInt(screenH, 'p_screen_h') ||
      !FailFast.requirePositiveInt(systemDpi, 'p_system_dpi')
    ) {
      return;
    }
    if (!FailFast.requireNotNull(animalMgr, 'p_animal_mgr')) {
      return;
    }

    this.screenW = screenW;
    this.screenH = screenH;
    this.systemDpi = systemDpi;
    this.overrideDiagInches = overrideDiagInches;
    this.score = clampi(score, 0, this.maxScore);
    this.roundResults = Array.isArray(roundResults) ? [...roundResults] : [];
    this.animalMgr = animalMgr;
    this.audioMgr = audioMgr;
    this.hostContext = hostContext;

    const img = this.animalMgr.getAnimalImage(this.score);
    if (img && img.height > 0 && img.width > 0) {
      this.animalAspect = img.width / img.height;
    }

    this._rebuildLayout();

    if (this.audioMgr) {
      this.audioMgr.playAnimalSound(this.score);
    }

    this._onVideoEnded = () => {
      this.videoFinished = true;
      this.videoPlayingReady = false;
      if (this.videoPlayer) {
        this.videoPlayer.classList.add('hidden');
      }
    };

    this._onVideoPlaying = () => {
      if (!this.videoFinished) {
        this.videoPlayingReady = true;
      }
    };

    this._onVideoError = () => {
      this.videoFinished = true;
      this.videoPlayingReady = false;
      if (this.videoPlayer) {
        this.videoPlayer.classList.add('hidden');
      }
    };

    if (hostContext !== null && hostContext !== undefined) {
      this.overlayCtrl = { scoreView: this };
      if (this.animalMgr.hasVideo(this.score)) {
        this._setupVideoPlayer(hostContext);
      }
    }
  }

  _setupVideoPlayer(hostContext) {
    const videoEl =
      hostContext?.videoElement ??
      (typeof document !== 'undefined' ? document.getElementById('reward-video') : null);
    if (!videoEl) {
      this.videoFinished = true;
      return;
    }

    this.videoPlayer = videoEl;
    this.videoFinished = false;
    this.videoPlayingReady = false;

    videoEl.muted = true;
    videoEl.playsInline = true;
    videoEl.loop = false;
    videoEl.addEventListener('ended', this._onVideoEnded);
    videoEl.addEventListener('playing', this._onVideoPlaying);
    videoEl.addEventListener('loadeddata', this._onVideoPlaying);
    videoEl.addEventListener('error', this._onVideoError);

    this.animalMgr.resolvePlayableVideoUrl(this.score).then((playableUrl) => {
      if (!this.videoPlayer || this.videoFinished) return;
      this.videoPlayer.src = playableUrl;
      this.videoPlayer.classList.remove('hidden');
      this._updateVideoPlayerTransform();
      try {
        const p = this.videoPlayer.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            this._onVideoError();
          });
        }
      } catch {
        this._onVideoError();
      }
    });
  }

  resize(screenW, screenH, systemDpi, overrideDiagInches = 0.0) {
    if (
      !FailFast.requirePositiveInt(screenW, 'p_screen_w') ||
      !FailFast.requirePositiveInt(screenH, 'p_screen_h') ||
      !FailFast.requirePositiveInt(systemDpi, 'p_system_dpi')
    ) {
      return;
    }
    this.screenW = screenW;
    this.screenH = screenH;
    this.systemDpi = systemDpi;
    this.overrideDiagInches = overrideDiagInches;
    this._rebuildLayout();
    this._updateVideoPlayerTransform();
  }

  _rebuildLayout() {
    this.metrics = ResponsiveLayout.computeScoreMetrics(
      this.screenW,
      this.screenH,
      this.systemDpi,
      this.overrideDiagInches
    );
    const rRect = this.metrics.replayRect;
    this.btnReplay = new UIIconButton(
      rRect,
      'PLAY',
      Color.from8(20, 20, 25),
      Color.from8(50, 50, 60),
      Color.WHITE,
      Math.max(16, Math.round(rRect.width * 0.22)),
      Color.from8(20, 20, 25),
      0
    );
  }

  getAnimalRect() {
    const img = this.animalMgr.getAnimalImage(this.score);
    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
      this.animalAspect = img.naturalWidth / img.naturalHeight;
    }
    const h = this.metrics.animalSize;
    const w = Math.max(1, Math.round(h * this.animalAspect));
    const c = this.metrics.animalCenter;
    return new Rect(c.x - idiv(w, 2), c.y - idiv(h, 2), w, h);
  }

  getVideoRect() {
    const h = this.metrics.animalSize;
    const w = Math.max(1, Math.round(h * ScoreView.VIDEO_ASPECT_RATIO));
    const c = this.metrics.animalCenter;
    return new Rect(c.x - idiv(w, 2), c.y - idiv(h, 2), w, h);
  }

  isAnimalClicked(pos) {
    if (this.videoPlayer && !this.videoFinished) {
      return this.getVideoRect().hasPoint(pos);
    }
    return this.getAnimalRect().hasPoint(pos);
  }

  isAnimalAnimationFinished() {
    if (this.animTime < this.fadeDuration) return false;
    if (this.videoPlayer && !this.videoFinished) return false;
    return this.bounceAnimTime >= this.bounceDuration;
  }

  replayAnimalAnimation() {
    if (!this.isAnimalAnimationFinished()) return;
    if (this.videoPlayer && this.videoPlayer.src) {
      this.videoFinished = false;
      this.videoPlayingReady = true;
      this.videoPlayer.classList.remove('hidden');
      try {
        this.videoPlayer.currentTime = 0;
        const p = this.videoPlayer.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => this._onVideoError());
        }
      } catch {
        this._onVideoError();
      }
    } else {
      this.bounceAnimTime = 0.0;
    }
    if (this.audioMgr) {
      this.audioMgr.playAnimalSound(this.score);
    }
  }

  _computeCurrentAnimalScale() {
    let totalScale = RainbowMath.computeAnimalEntranceScale(this.animTime, this.fadeDuration);
    if (this.bounceAnimTime < this.bounceDuration) {
      const p = this.bounceAnimTime / this.bounceDuration;
      totalScale *= 1.0 + 0.12 * Math.sin(p * Math.PI);
    }
    return totalScale;
  }

  _updateVideoPlayerTransform() {
    if (!this.videoPlayer || !this.videoPlayer.style) return;
    const fadeT = clamp(this.animTime / this.fadeDuration, 0.0, 1.0);
    const totalScale = this._computeCurrentAnimalScale();
    const baseRect = this.getVideoRect();
    const sw = baseRect.width * totalScale;
    const sh = baseRect.height * totalScale;
    const cx = this.metrics.animalCenter.x;
    const cy = this.metrics.animalCenter.y;

    const cssScaleX =
      this.hostContext && this.hostContext.cssWidth > 0
        ? this.hostContext.cssWidth / this.screenW
        : 1.0;
    const cssScaleY =
      this.hostContext && this.hostContext.cssHeight > 0
        ? this.hostContext.cssHeight / this.screenH
        : 1.0;

    this.videoPlayer.style.left = `${((cx - sw * 0.5) * cssScaleX).toFixed(2)}px`;
    this.videoPlayer.style.top = `${((cy - sh * 0.5) * cssScaleY).toFixed(2)}px`;
    this.videoPlayer.style.width = `${(sw * cssScaleX).toFixed(2)}px`;
    this.videoPlayer.style.height = `${(sh * cssScaleY).toFixed(2)}px`;
    this.videoPlayer.style.opacity = fadeT.toFixed(3);
  }

  update(dt) {
    if (!FailFast.requireNonNegativeFloat(dt, 'dt')) return;
    this.animTime += dt;
    if (this.bounceAnimTime < this.bounceDuration) {
      this.bounceAnimTime += dt;
    }
    this._updateVideoPlayerTransform();
  }

  handleClick(pos) {
    if (this.btnReplay && this.btnReplay.isClicked(pos)) {
      return 'PLAY';
    }
    if (this.isAnimalClicked(pos) && this.isAnimalAnimationFinished()) {
      this.replayAnimalAnimation();
    }
    return '';
  }

  render(ctx, fm, mousePos, isMouseDown) {
    if (!FailFast.requireNotNull(ctx, 'canvas')) return;
    if (!FailFast.requireNotNull(fm, 'fm')) return;

    const showVideoLayer = Boolean(
      this.videoPlayer && !this.videoFinished && this.videoPlayingReady
    );

    ctx.save();
    if (showVideoLayer && typeof ctx.clearRect === 'function') {
      ctx.clearRect(0, 0, this.screenW, this.screenH);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, this.screenW, this.screenH);
    }
    ctx.restore();

    const fadeT = clamp(this.animTime / this.fadeDuration, 0.0, 1.0);
    const img = this.animalMgr.getAnimalImage(this.score);
    if (img && !showVideoLayer) {
      const totalScale = this._computeCurrentAnimalScale();
      const baseRect = this.getAnimalRect();
      const sw = baseRect.width * totalScale;
      const sh = baseRect.height * totalScale;
      const cx = this.metrics.animalCenter.x;
      const cy = this.metrics.animalCenter.y;
      UIWidgets.drawImageSafe(ctx, img, cx - sw * 0.5, cy - sh * 0.5, sw, sh, fadeT);
    }

    this._drawForeground(ctx, fm, mousePos, isMouseDown);
  }

  _drawForeground(targetCtx, fm, mousePos, isMouseDown) {
    if (!FailFast.requireNotNull(targetCtx, 'target_canvas')) return;
    if (!FailFast.requireNotNull(fm, 'fm')) return;

    const starOffsets = [];
    const starScales = [];
    const starRainbows = [];
    for (let i = 0; i < this.maxScore; i += 1) {
      const drop = RainbowMath.computeStarDropState(
        this.animTime,
        i,
        this.metrics.starsStartY,
        this.metrics.starsCenterY
      );
      starOffsets.push(drop.offsetY);
      starScales.push(drop.scale);
      const earned = i < this.roundResults.length && Boolean(this.roundResults[i]);
      starRainbows.push(RainbowMath.computeStarRainbowWave(this.animTime, i, earned));
    }

    StarRenderer.drawProgressStars(
      targetCtx,
      new Vec2(idiv(this.screenW, 2), this.metrics.starsCenterY),
      this.roundResults,
      this.maxScore,
      this.metrics.starRadius,
      this.metrics.starSpacing,
      this.animTime,
      -1,
      -1.0,
      -1.0,
      starOffsets,
      starScales,
      starRainbows
    );

    const btnAlpha = clamp(this.animTime / 0.4, 0.0, 1.0);
    this.btnReplay.render(targetCtx, mousePos, isMouseDown, btnAlpha);

    const fadeT = clamp(this.animTime / this.fadeDuration, 0.0, 1.0);
    const msgText = AnimalManager.getScoreSubtitle(this.score);
    const uiFont = fm.getUiFont(false);
    const fsize = this.metrics.subtitleFontSize;
    const msgSz = uiFont.getStringSize(msgText, fsize);
    const msgX = this.metrics.subtitleCenter.x - msgSz.x * 0.5;
    const msgY = this.metrics.subtitleCenter.y;
    const subCol = new Color(190.0 / 255.0, 190.0 / 255.0, 200.0 / 255.0, fadeT);

    targetCtx.save();
    targetCtx.font = uiFont.toCssFont(fsize);
    targetCtx.fillStyle = subCol.toCss();
    targetCtx.textBaseline = 'alphabetic';
    targetCtx.fillText(msgText, msgX, msgY);
    targetCtx.restore();
  }

  close() {
    if (this.videoPlayer) {
      this.videoPlayer.removeEventListener('ended', this._onVideoEnded);
      this.videoPlayer.removeEventListener('playing', this._onVideoPlaying);
      this.videoPlayer.removeEventListener('loadeddata', this._onVideoPlaying);
      this.videoPlayer.removeEventListener('error', this._onVideoError);
      try {
        this.videoPlayer.pause();
        this.videoPlayer.removeAttribute('src');
        this.videoPlayer.load();
      } catch {
        // Ignore in headless tests
      }
      this.videoPlayer.classList.add('hidden');
      this.videoPlayer = null;
    }
    this.overlayCtrl = null;
  }
}
