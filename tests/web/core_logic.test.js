import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

import { AnimalManager } from '../../src/web/animal_manager.js';
import { AudioManager } from '../../src/web/audio_manager.js';
import { ConfigManager, UserProfile } from '../../src/web/config_manager.js';
import { FailFast } from '../../src/web/fail_fast.js';
import { GameSession } from '../../src/web/game_session.js';
import { RainbowMath } from '../../src/web/rainbow_math.js';
import { ResponsiveLayout } from '../../src/web/responsive_layout.js';
import { RandomNumberGenerator } from '../../src/web/rng.js';
import { WeightedSelector } from '../../src/web/weighted_selector.js';

beforeEach(() => {
  FailFast.testCaptureMode = true;
  FailFast.clearLastError();
  ConfigManager.setTestLocaleOverride('en_US');
});

describe('FailFast', () => {
  it('validates positive ints, floats, and non-empty strings', () => {
    expect(FailFast.requirePositiveInt(10, 'val')).toBe(true);
    expect(FailFast.requirePositiveFloat(1.5, 'val')).toBe(true);
    expect(FailFast.requireNonEmptyStr('abc', 'val')).toBe(true);
    expect(FailFast.hasError()).toBe(false);

    FailFast.clearLastError();
    expect(FailFast.requirePositiveInt(0, 'count')).toBe(false);
    expect(FailFast.hasError()).toBe(true);

    FailFast.clearLastError();
    expect(FailFast.requirePositiveFloat(Number.NaN, 'duration')).toBe(false);
    expect(FailFast.hasError()).toBe(true);

    FailFast.clearLastError();
    expect(FailFast.requireNonEmptyStr('   ', 'symbol')).toBe(false);
    expect(FailFast.hasError()).toBe(true);
  });
});

describe('ResponsiveLayout', () => {
  it('computes identical playing-card ceiling on 27-inch desktop and unified 5-card sizing on tablets and phones', () => {
    const m27_3 = ResponsiveLayout.computeCardMetrics(1920, 1080, 96, 3, 27.0);
    const m27_4 = ResponsiveLayout.computeCardMetrics(1920, 1080, 96, 4, 27.0);
    const m27_5 = ResponsiveLayout.computeCardMetrics(1920, 1080, 96, 5, 27.0);
    expect(m27_3.cardWidth).toBe(210);
    expect(m27_3.cardHeight).toBe(290);
    expect(m27_4.cardWidth).toBe(m27_5.cardWidth);
    expect(m27_3.cardWidth).toBe(m27_5.cardWidth);

    const m10_3 = ResponsiveLayout.computeCardMetrics(1920, 1200, 224, 3, 10.1);
    const m10_4 = ResponsiveLayout.computeCardMetrics(1920, 1200, 224, 4, 10.1);
    const m10_5 = ResponsiveLayout.computeCardMetrics(1920, 1200, 224, 5, 10.1);
    expect(m10_3.cardWidth).toBe(m10_5.cardWidth);
    expect(m10_4.cardWidth).toBe(m10_5.cardWidth);
    expect(m10_3.cardHeight).toBe(m10_5.cardHeight);
    expect(m10_3.fontSize).toBe(m10_5.fontSize);
    expect(m10_5.cardWidth).toBeGreaterThan(300);
    expect(m10_5.screenWidthRatio).toBeGreaterThan(m27_5.screenWidthRatio * 1.35);
    expect(m10_5.physicalWidthInches).toBeLessThanOrEqual(ResponsiveLayout.CARD_MAX_INCHES_W + 0.05);

    const m6_3 = ResponsiveLayout.computeCardMetrics(2400, 1080, 420, 3, 6.2);
    const m6_4 = ResponsiveLayout.computeCardMetrics(2400, 1080, 420, 4, 6.2);
    const m6_5 = ResponsiveLayout.computeCardMetrics(2400, 1080, 420, 5, 6.2);
    expect(m6_3.cardWidth).toBe(m6_5.cardWidth);
    expect(m6_4.cardWidth).toBe(m6_5.cardWidth);
    expect(m6_5.screenWidthRatio).toBeGreaterThanOrEqual(0.7);
    expect(m6_5.physicalWidthInches).toBeLessThanOrEqual(ResponsiveLayout.CARD_MAX_INCHES_W + 0.05);
  });

  it('adapts config grid columns, menu dropdowns, and score bounds across desktop, tablet, and Samsung S23', () => {
    const cg27 = ResponsiveLayout.computeConfigGridMetrics(1920, 1080, 96, 27.0);
    const cg10 = ResponsiveLayout.computeConfigGridMetrics(1920, 1200, 224, 10.1);
    const cgS23 = ResponsiveLayout.computeConfigGridMetrics(2340, 1080, 480, 0.0);

    expect(cg27.columnsPerRow).toBe(26);
    expect(cg10.columnsPerRow).toBe(13);
    expect(cg10.langBtnWidth).toBeGreaterThanOrEqual(480);
    expect(cg10.modeBtnWidth).toBeGreaterThanOrEqual(750);
    expect(cgS23.columnsPerRow).toBe(13);
    expect(cgS23.boxSize).toBeGreaterThanOrEqual(115);
    expect(cgS23.modeBtnHeight).toBeGreaterThanOrEqual(90);

    const menuS23 = ResponsiveLayout.computeMenuMetrics(2340, 1080, 480, 0.0);
    expect(menuS23.profileDropdownRect.width).toBeGreaterThanOrEqual(200);
    expect(menuS23.profileDropdownRect.height).toBeGreaterThanOrEqual(40);
    expect(menuS23.profileDropdownFontSize).toBeGreaterThanOrEqual(16);
    expect(menuS23.profileDropdownRect.y).toBeGreaterThanOrEqual(10);
    expect(Math.abs(menuS23.profileDropdownRect.getCenterInt().x - 1170)).toBeLessThanOrEqual(1);
    expect(menuS23.profileDropdownRect.end.y).toBeLessThan(
      menuS23.titleCenter.y - Math.trunc(menuS23.titleFontSize / 2)
    );
    expect(menuS23.titleCenter.y - Math.trunc(menuS23.titleFontSize / 2)).toBeGreaterThanOrEqual(120);

    const scoreS23 = ResponsiveLayout.computeScoreMetrics(2340, 1080, 480, 0.0);
    expect(scoreS23.starsCenterY - scoreS23.starRadius).toBeGreaterThanOrEqual(90);
    const subtitleTopY = scoreS23.subtitleCenter.y - scoreS23.subtitleFontSize;
    expect(scoreS23.replayRect.end.y).toBeLessThanOrEqual(subtitleTopY - 20);
  });

  it('fails fast on invalid layout inputs', () => {
    FailFast.clearLastError();
    ResponsiveLayout.computeCardMetrics(0, 1080, 96, 3, 0.0);
    expect(FailFast.hasError()).toBe(true);

    FailFast.clearLastError();
    ResponsiveLayout.computeMenuMetrics(2340, 0, 480, 0.0);
    expect(FailFast.hasError()).toBe(true);

    FailFast.clearLastError();
    ResponsiveLayout.computeEffectivePpi(1920, 1080, 96, -5.0);
    expect(FailFast.hasError()).toBe(true);
  });
});

describe('WeightedSelector', () => {
  it('tracks 8-bit memory, computes exponential weights, permutes r schedule, and favors unlearned symbols', () => {
    const seededRng = new RandomNumberGenerator(42);
    const ws = new WeightedSelector({}, seededRng);
    expect(FailFast.hasError()).toBe(false);
    expect(ws.getMemoryForSymbol('A')).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(ws.getMemoryForSymbol('a')).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(ws.getMemoryForSymbol('1')).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);

    expect(WeightedSelector.computeBaseWeightFromHistory([0, 0, 0, 0, 0, 0, 0, 0])).toBe(255);
    expect(WeightedSelector.computeBaseWeightFromHistory([1, 1, 1, 1, 0, 0, 0, 0])).toBe(240);
    expect(WeightedSelector.computeBaseWeightFromHistory([0, 0, 0, 0, 1, 1, 1, 1])).toBe(15);
    expect(WeightedSelector.computeBaseWeightFromHistory([1, 1, 1, 1, 1, 1, 1, 1])).toBe(0);

    for (let i = 0; i < 4; i += 1) ws.recordGuess('A', true);
    for (let i = 0; i < 4; i += 1) ws.recordGuess('A', false);
    for (let i = 0; i < 4; i += 1) ws.recordGuess('a', false);
    for (let i = 0; i < 4; i += 1) ws.recordGuess('a', true);

    expect(ws.getMemoryForSymbol('A')).toEqual([1, 1, 1, 1, 0, 0, 0, 0]);
    expect(ws.getMemoryForSymbol('a')).toEqual([0, 0, 0, 0, 1, 1, 1, 1]);
    expect(ws.computeWeight('A', 1)).toBe(241);
    expect(ws.computeWeight('a', 1)).toBe(16);
    expect(ws.computeWeight('a', 256)).toBe(271);
    expect(ws.computeWeight('a', 1024)).toBe(1039);

    ws.recordGuess('a', true);
    expect(ws.getMemoryForSymbol('a')).toEqual([0, 0, 0, 1, 1, 1, 1, 1]);

    for (let cycle = 0; cycle < 3; cycle += 1) {
      const seenR = new Set();
      for (let step = 0; step < 4; step += 1) {
        const rVal = ws.nextRoundR();
        expect([1, 128, 256, 1024]).toContain(rVal);
        seenR.add(rVal);
      }
      expect(seenR.size).toBe(4);
    }

    const distRng = new RandomNumberGenerator(2026);
    const distMem = {
      A: [1, 1, 1, 1, 1, 1, 1, 1],
      B: [1, 1, 1, 1, 1, 1, 1, 1],
      C: [1, 1, 1, 1, 1, 1, 1, 1],
      D: [1, 1, 1, 1, 1, 1, 1, 1],
      '1': [1, 1, 1, 1, 1, 1, 1, 1],
    };
    const distWs = new WeightedSelector(distMem, distRng);

    let aLowerR1Hits = 0;
    for (let t = 0; t < 1000; t += 1) {
      if (distWs.selectTarget(['A', 'a'], 1) === 'a') aLowerR1Hits += 1;
    }
    expect(aLowerR1Hits).toBeGreaterThanOrEqual(980);

    let aUpperR1024Hits = 0;
    for (let t = 0; t < 1000; t += 1) {
      if (distWs.selectTarget(['A', 'a'], 1024) === 'A') aUpperR1024Hits += 1;
    }
    expect(aUpperR1024Hits).toBeGreaterThanOrEqual(350);

    let bLowerDistHits = 0;
    let bUpperDistHits = 0;
    let noCaseCollision = true;
    for (let t = 0; t < 600; t += 1) {
      const picks = distWs.selectDistractors(['B', 'b', 'C', 'D', '1'], 3);
      expect(picks.length).toBe(3);
      if (picks.includes('B') && picks.includes('b')) noCaseCollision = false;
      if (picks.includes('b')) bLowerDistHits += 1;
      if (picks.includes('B')) bUpperDistHits += 1;
    }
    expect(noCaseCollision).toBe(true);
    expect(bLowerDistHits).toBeGreaterThan(bUpperDistHits);
  });

  it('rejects malformed history arrays and invalid arguments', () => {
    FailFast.clearLastError();
    WeightedSelector.computeBaseWeightFromHistory([0, 0, 0, 0, 0, 0, 0]);
    expect(FailFast.hasError()).toBe(true);

    FailFast.clearLastError();
    WeightedSelector.validateHistoryArray([true, 0, 0, 0, 0, 0, 0, 0], 'bad_bool');
    expect(FailFast.hasError()).toBe(true);

    FailFast.clearLastError();
    const ws = new WeightedSelector({});
    ws.selectDistractors(['B', 'b'], 2);
    expect(FailFast.hasError()).toBe(true);
  });
});

describe('ConfigManager', () => {
  it('supports 6 profiles, active switching, renaming, symbol memory persistence, and legacy migration', () => {
    const testPath = 'user://test_config_unit.json';
    ConfigManager.removeConfig(testPath);

    const defaultCfg = ConfigManager.createDefaultConfig();
    expect(defaultCfg.validate()).toBe(true);
    expect(defaultCfg.profiles.length).toBe(6);
    expect(defaultCfg.activeProfileIndex).toBe(0);
    expect(defaultCfg.profiles[0].name).toBe('Profile 1');
    expect(defaultCfg.profiles[5].name).toBe('Profile 6');

    expect(defaultCfg.setActiveProfileIndex(2)).toBe(true);
    expect(defaultCfg.renameProfile(2, 'Luka')).toBe(true);
    expect(defaultCfg.getActiveProfile().name).toBe('Luka');

    defaultCfg.selectedSymbols = ['A', 'B', 'C', 'D', 'E', '1', '2'];
    defaultCfg.askLetterSounds = true;
    defaultCfg.langEnglish = true;
    defaultCfg.getActiveProfile().symbolMemory = {
      A: [1, 1, 1, 1, 1, 1, 1, 1],
      a: [0, 0, 0, 0, 1, 1, 1, 1],
      '1': [1, 0, 1, 0, 1, 0, 1, 0],
    };
    expect(ConfigManager.saveConfig(defaultCfg, testPath)).toBe(true);

    const loaded = ConfigManager.loadConfig(testPath);
    expect(loaded.profiles.length).toBe(6);
    expect(loaded.activeProfileIndex).toBe(2);
    expect(loaded.getActiveProfile().name).toBe('Luka');
    expect(loaded.selectedSymbols.length).toBe(7);
    expect(loaded.askLetterSounds).toBe(true);
    expect(loaded.langEnglish).toBe(true);
    expect(loaded.getActiveProfile().symbolMemory.A).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
    expect(loaded.getActiveProfile().symbolMemory.a).toEqual([0, 0, 0, 0, 1, 1, 1, 1]);
    expect(loaded.getActiveProfile().symbolMemory['1']).toEqual([1, 0, 1, 0, 1, 0, 1, 0]);
    expect(Object.keys(loaded.profiles[0].symbolMemory).length).toBe(0);

    const dupP = loaded.getActiveProfile().duplicateProfile();
    dupP.symbolMemory.A[0] = 0;
    expect(loaded.getActiveProfile().symbolMemory.A[0]).toBe(1);
    ConfigManager.removeConfig(testPath);

    // Legacy single-profile migration
    const legacyPath = 'user://test_legacy_config.json';
    ConfigManager.writeRawConfig(
      legacyPath,
      JSON.stringify({
        selected_symbols: ['A', 'O', 'U', 'I', 'E'],
        ask_letter_names: true,
        ask_letter_sounds: false,
        lang_french: true,
        lang_english: false,
      })
    );
    const migrated = ConfigManager.loadConfig(legacyPath);
    expect(migrated.profiles.length).toBe(6);
    expect(migrated.profiles[0].selectedSymbols.length).toBe(5);
    expect(migrated.profiles[1].name).toBe('Profile 2');
    ConfigManager.removeConfig(legacyPath);
  });

  it('rejects invalid profile names, insufficient distinct symbols, and malformed symbol memory', () => {
    const symbols = ['A', 'B', 'C', 'D', 'E'];
    FailFast.clearLastError();
    expect(new UserProfile('   ', symbols, true, false).validate()).toBe(false);
    expect(FailFast.hasError()).toBe(true);

    FailFast.clearLastError();
    expect(new UserProfile('P1', ['A', 'a', 'B', 'b', 'C', 'c'], true, false).validate()).toBe(false);
    expect(FailFast.hasError()).toBe(true);

    FailFast.clearLastError();
    UserProfile.fromDict({ name: 'BadBit', symbol_memory: { A: [0, 1.5, 0, 0, 0, 0, 0, 0] } }, 'BadBit');
    expect(FailFast.hasError()).toBe(true);
  });
});

describe('GameSession', () => {
  it('runs 10 rounds with 3/4/5 cards, phonetic K-sound disambiguation, and first-attempt memory recording', () => {
    expect(GameSession.getSymbolCountForRound(1)).toBe(3);
    expect(GameSession.getSymbolCountForRound(4)).toBe(3);
    expect(GameSession.getSymbolCountForRound(5)).toBe(4);
    expect(GameSession.getSymbolCountForRound(7)).toBe(4);
    expect(GameSession.getSymbolCountForRound(8)).toBe(5);
    expect(GameSession.getSymbolCountForRound(10)).toBe(5);

    const pool = ['A', 'B', 'C', 'K', 'Q', 'D', 'E', 'F', '1', '2'];
    const session = new GameSession(pool, false, true);
    expect(FailFast.hasError()).toBe(false);
    expect(session.currentRound.language).toBe('FR');

    for (let r = 1; r <= 10; r += 1) {
      const target = session.currentRound.targetSymbol;
      expect(session.processGuess(target)).toBe(true);
      const hasNext = session.advanceToNextRound();
      if (r < 10) expect(hasNext).toBe(true);
      else expect(hasNext).toBe(false);
    }
    expect(session.score).toBe(10);
    expect(session.getStarRating()).toBe(3);

    const mem = {};
    const sharedWs = new WeightedSelector(mem, new RandomNumberGenerator(99));
    const wsSession = new GameSession(['A', 'a', 'B', 'C', 'D', '1', '2'], true, false, true, false, sharedWs);
    const r1Target = wsSession.currentRound.targetSymbol;
    const r1Wrong = wsSession.currentRound.displayedSymbols.find((s) => s !== r1Target);
    expect(wsSession.processGuess(r1Wrong)).toBe(false);
    expect(mem[r1Target][7]).toBe(0);
    expect(wsSession.processGuess(r1Target)).toBe(true);
    expect(mem[r1Target][7]).toBe(0);
    expect(wsSession.score).toBe(0);
  });
});

describe('RainbowMath, AudioManager, and AnimalManager (.mp4)', () => {
  it('computes animations, resolves audio paths, and maps all 11 reward videos to .mp4 files', () => {
    expect(RainbowMath.easeOutCubic(0.0)).toBeCloseTo(0.0, 4);
    expect(RainbowMath.easeOutCubic(1.0)).toBeCloseTo(1.0, 4);
    expect(RainbowMath.computeStarDropState(0.5, 0, -80.0, 200.0).offsetY).toBe(0);
    expect(RainbowMath.computeAnimalEntranceScale(0.5, 0.45)).toBeCloseTo(1.0, 4);

    const am = new AudioManager('assets/audio', { muted: true });
    am.setVoice('FEMALE');
    expect(am.resolveAudioPath('a', 'question', 'NAME')).toBe('assets/audio/voice_female/q_letter_A.mp3');
    expect(am.resolveAudioPath('b', 'ans_pos', 'PHONETIC')).toBe(
      'assets/audio/voice_female/ans_pos_phonetic_B.mp3'
    );
    am.setLanguage('EN');
    expect(am.resolveAudioPath('c', 'question', 'NAME')).toBe(
      'assets/audio/en/voice_female/q_letter_C.mp3'
    );

    const animalMgr = new AnimalManager('assets/images/animals', 'assets/videos/animals');
    expect(AnimalManager.getScoreSubtitle(10)).toBe('Parfait ! - Perfect!');

    const projectRoot = process.cwd();
    for (let s = 0; s <= 10; s += 1) {
      const vPath = animalMgr.getVideoPath(s);
      expect(vPath.endsWith('.mp4')).toBe(true);
      expect(fs.existsSync(path.join(projectRoot, vPath))).toBe(true);

      const imgPath = animalMgr.getImagePath(s);
      expect(fs.existsSync(path.join(projectRoot, imgPath))).toBe(true);
    }
  });
});
