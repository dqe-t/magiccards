import { FailFast } from './fail_fast.js';

export class AudioManager {
  static SCORE_ANIMAL_AUDIO_MAP = {
    0: 'score_0_ant.mp3',
    1: 'score_1_fly.mp3',
    2: 'score_2_frog.mp3',
    3: 'score_3_duck.mp3',
    4: 'score_4_bunny.mp3',
    5: 'score_5_cat.mp3',
    6: 'score_6_dog.mp3',
    7: 'score_7_fox.mp3',
    8: 'score_8_sheep.mp3',
    9: 'score_9_lion.mp3',
    10: 'score_10_bear.mp3',
  };

  // Phonetic clips do not exist for X in EN or H/W/X in FR; fallback to NAME automatically
  static MISSING_PHONETIC_SYMBOLS_EN = new Set(['X']);
  static MISSING_PHONETIC_SYMBOLS_FR = new Set(['H', 'W', 'X']);

  constructor(customAssetsDir = 'assets/audio', options = {}) {
    this.assetsDir = 'assets/audio';
    this.sfxDir = 'assets/audio/sfx';
    this.femaleVoiceDir = 'assets/audio/voice_female';
    this.maleVoiceDir = 'assets/audio/voice_male';
    this.animalsDir = 'assets/audio/animals';

    this.currentVoice = 'FEMALE';
    this.currentLanguage = 'FR';
    this.availableLanguages = ['FR'];
    this.muted = Boolean(options.muted ?? false);

    this._audioCtx = null;
    this._bufferCache = new Map();
    this._activeSfxSource = null;
    this._activeVoiceSource = null;
    this._activeHtmlVoice = null;
    this._activeHtmlSfx = null;
    this._voicePlayToken = 0;
    this._voicePlaying = false;

    if (!FailFast.requireNonEmptyStr(customAssetsDir, 'custom_assets_dir')) {
      return;
    }
    this.assetsDir = customAssetsDir.replace(/\/+$/, '');
    this.sfxDir = `${this.assetsDir}/sfx`;
    this.femaleVoiceDir = `${this.assetsDir}/voice_female`;
    this.maleVoiceDir = `${this.assetsDir}/voice_male`;
    this.animalsDir = `${this.assetsDir}/animals`;
  }

  unlockAudio() {
    if (this.muted) return;
    const AudioCtx =
      typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
    if (!AudioCtx) return;
    if (!this._audioCtx) {
      this._audioCtx = new AudioCtx();
    }
    if (this._audioCtx.state === 'suspended') {
      this._audioCtx.resume().catch(() => {});
    }
    // Pre-warm SFX buffers asynchronously
    this._fetchDecodedBuffer(`${this.sfxDir}/correct.mp3`).catch(() => {});
    this._fetchDecodedBuffer(`${this.sfxDir}/wrong.wav`).catch(() => {});
  }

  async _fetchDecodedBuffer(url) {
    if (this._bufferCache.has(url)) {
      return this._bufferCache.get(url);
    }
    if (!this._audioCtx || typeof fetch !== 'function') {
      return null;
    }
    const resp = await fetch(url);
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} loading audio: ${url}`);
    }
    const arrBuf = await resp.arrayBuffer();
    const decoded = await this._audioCtx.decodeAudioData(arrBuf);
    // Bound cache size to ~64 clips (~1.5 MB decoded) so RAM stays low on phones
    if (this._bufferCache.size >= 64) {
      const oldestKey = this._bufferCache.keys().next().value;
      if (oldestKey && !oldestKey.includes('/sfx/')) {
        this._bufferCache.delete(oldestKey);
      }
    }
    this._bufferCache.set(url, decoded);
    return decoded;
  }

  _playSfxPath(path) {
    if (this.muted) return;
    this.unlockAudio();
    if (this._audioCtx) {
      this._fetchDecodedBuffer(path)
        .then((buffer) => {
          if (!buffer || !this._audioCtx) return;
          if (this._activeSfxSource) {
            try {
              this._activeSfxSource.stop();
            } catch {
              // Ignore already-stopped source
            }
          }
          const src = this._audioCtx.createBufferSource();
          src.buffer = buffer;
          src.connect(this._audioCtx.destination);
          this._activeSfxSource = src;
          src.start(0);
        })
        .catch(() => {
          this._playHtmlFallback(path, false);
        });
    } else {
      this._playHtmlFallback(path, false);
    }
  }

  _playVoicePath(path, fallbackPath = '') {
    if (this.muted) {
      this._voicePlaying = false;
      return true;
    }
    this.unlockAudio();
    this._stopVoiceOnly();

    const token = ++this._voicePlayToken;
    this._voicePlaying = true;

    if (this._audioCtx) {
      this._fetchDecodedBuffer(path)
        .catch((err) => {
          if (fallbackPath) {
            return this._fetchDecodedBuffer(fallbackPath);
          }
          throw err;
        })
        .then((buffer) => {
          if (token !== this._voicePlayToken) return;
          if (!buffer || !this._audioCtx) {
            this._voicePlaying = false;
            return;
          }
          const src = this._audioCtx.createBufferSource();
          src.buffer = buffer;
          src.connect(this._audioCtx.destination);
          src.onended = () => {
            if (token === this._voicePlayToken) {
              this._voicePlaying = false;
              this._activeVoiceSource = null;
            }
          };
          this._activeVoiceSource = src;
          src.start(0);
        })
        .catch(() => {
          if (token === this._voicePlayToken) {
            this._playHtmlFallback(path, true, token, fallbackPath);
          }
        });
      return true;
    }

    return this._playHtmlFallback(path, true, token, fallbackPath);
  }

  _playHtmlFallback(path, isVoice, token = 0, fallbackPath = '') {
    if (typeof Audio === 'undefined') {
      if (isVoice) this._voicePlaying = false;
      return true;
    }
    try {
      const el = new Audio(path);
      if (isVoice) {
        this._activeHtmlVoice = el;
        el.onended = () => {
          if (token === this._voicePlayToken) {
            this._voicePlaying = false;
          }
        };
        el.onerror = () => {
          if (fallbackPath && token === this._voicePlayToken) {
            this._playHtmlFallback(fallbackPath, true, token, '');
          } else if (token === this._voicePlayToken) {
            this._voicePlaying = false;
          }
        };
      } else {
        this._activeHtmlSfx = el;
      }
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (isVoice && token === this._voicePlayToken) {
            this._voicePlaying = false;
          }
        });
      }
    } catch {
      if (isVoice) this._voicePlaying = false;
    }
    return true;
  }

  setVoice(voice) {
    if (voice !== 'FEMALE' && voice !== 'MALE') {
      FailFast.fail(`CRITICAL: Unknown voice '${voice}'. Must be 'FEMALE' or 'MALE'.`);
      return;
    }
    this.currentVoice = voice;
  }

  setLanguage(lang) {
    if (lang !== 'FR' && lang !== 'EN') {
      FailFast.fail(`CRITICAL: Unknown language '${lang}'. Must be 'FR' or 'EN'.`);
      return;
    }
    this.currentLanguage = lang;
  }

  setAvailableLanguages(langs) {
    if (!Array.isArray(langs) || langs.length === 0) {
      FailFast.fail('CRITICAL: available_languages cannot be empty.');
      return;
    }
    this.availableLanguages = [...langs];
  }

  pickRandomVoice() {
    const chosen = Math.random() < 0.5 ? 'FEMALE' : 'MALE';
    this.setVoice(chosen);
    return chosen;
  }

  getActiveVoiceDir() {
    if (this.currentLanguage === 'EN') {
      const enDir = `${this.assetsDir}/en`;
      return this.currentVoice === 'FEMALE' ? `${enDir}/voice_female` : `${enDir}/voice_male`;
    }
    return this.currentVoice === 'FEMALE' ? this.femaleVoiceDir : this.maleVoiceDir;
  }

  resolveAudioPath(symbol, utteranceType, promptMode) {
    if (!FailFast.requireNonEmptyStr(symbol, 'symbol')) {
      return '';
    }
    if (promptMode !== 'NAME' && promptMode !== 'PHONETIC') {
      FailFast.fail(`CRITICAL: Unknown prompt_mode '${promptMode}'.`);
      return '';
    }

    const cleanSym = symbol.trim();
    const isDigit = /^-?\d+$/.test(cleanSym);
    const cat =
      promptMode === 'PHONETIC' && !isDigit ? 'phonetic' : isDigit ? 'number' : 'letter';

    const normalizedSym = isDigit ? cleanSym : cleanSym.toUpperCase();
    let prefix = '';
    if (utteranceType === 'question') {
      prefix = 'q';
    } else if (utteranceType === 'ans_pos') {
      prefix = 'ans_pos';
    } else if (utteranceType === 'ans_neg') {
      prefix = 'ans_neg';
    } else {
      FailFast.fail(`CRITICAL: Unknown utterance type '${utteranceType}'.`);
      return '';
    }

    const filename = `${prefix}_${cat}_${normalizedSym}.mp3`;
    return `${this.getActiveVoiceDir()}/${filename}`;
  }

  playSfxCorrect() {
    this._playSfxPath(`${this.sfxDir}/correct.mp3`);
  }

  playSfxWrong() {
    this._playSfxPath(`${this.sfxDir}/wrong.wav`);
  }

  playVoice(symbol, utteranceType, promptMode) {
    const path = this.resolveAudioPath(symbol, utteranceType, promptMode);
    if (!path) {
      return false;
    }

    let primaryPath = path;
    let fallbackPath = '';
    if (promptMode === 'PHONETIC') {
      fallbackPath = this.resolveAudioPath(symbol, utteranceType, 'NAME');
      const upper = symbol.trim().toUpperCase();
      const missingSet =
        this.currentLanguage === 'EN'
          ? AudioManager.MISSING_PHONETIC_SYMBOLS_EN
          : AudioManager.MISSING_PHONETIC_SYMBOLS_FR;
      if (missingSet.has(upper) && fallbackPath) {
        primaryPath = fallbackPath;
        fallbackPath = '';
      }
    }

    return this._playVoicePath(primaryPath, fallbackPath);
  }

  isVoiceBusy() {
    return this._voicePlaying;
  }

  playAnimalSound(score, language = '') {
    if (!FailFast.requireInRangeInt(score, 0, 10, 'score')) {
      return false;
    }
    const filename = AudioManager.SCORE_ANIMAL_AUDIO_MAP[score];
    let chosenLang = language;
    if (!chosenLang) {
      if (this.availableLanguages.length > 1) {
        const idx = Math.floor(Math.random() * this.availableLanguages.length);
        chosenLang = this.availableLanguages[idx];
      } else {
        chosenLang = this.currentLanguage;
      }
    }

    const subDir = chosenLang === 'FR' ? 'fr' : 'en';
    const path = `${this.animalsDir}/${subDir}/${filename}`;
    const fallbackPath = `${this.animalsDir}/${filename}`;
    return this._playVoicePath(path, fallbackPath);
  }

  _stopVoiceOnly() {
    this._voicePlayToken += 1;
    this._voicePlaying = false;
    if (this._activeVoiceSource) {
      try {
        this._activeVoiceSource.onended = null;
        this._activeVoiceSource.stop();
      } catch {
        // Ignore
      }
      this._activeVoiceSource = null;
    }
    if (this._activeHtmlVoice) {
      try {
        this._activeHtmlVoice.pause();
        this._activeHtmlVoice.currentTime = 0;
      } catch {
        // Ignore
      }
      this._activeHtmlVoice = null;
    }
  }

  stopAll() {
    this._stopVoiceOnly();
    if (this._activeSfxSource) {
      try {
        this._activeSfxSource.stop();
      } catch {
        // Ignore
      }
      this._activeSfxSource = null;
    }
    if (this._activeHtmlSfx) {
      try {
        this._activeHtmlSfx.pause();
        this._activeHtmlSfx.currentTime = 0;
      } catch {
        // Ignore
      }
      this._activeHtmlSfx = null;
    }
  }
}
