import { FailFast } from './fail_fast.js';
import { WeightedSelector } from './weighted_selector.js';

export class RoundData {
  constructor(
    roundIndex,
    targetSymbol,
    displayedSymbols,
    voiceType,
    promptMode,
    language = 'FR',
    roundR = 1
  ) {
    this.roundIndex = roundIndex;
    this.targetSymbol = targetSymbol;
    this.displayedSymbols = [...displayedSymbols];
    this.voiceType = voiceType;
    this.promptMode = promptMode;
    this.language = language;
    this.roundR = roundR;
    this.firstAttemptSuccess = true;
    this.memoryRecorded = false;
    this.isSolved = false;
    this.attempts = 0;
  }
}

export class GameSession {
  static TOTAL_ROUNDS = 10;
  static SILENT_OR_AMBIGUOUS_LETTERS = new Set(['H', 'W', 'X', 'h', 'w', 'x']);
  static K_SOUND_LETTERS = new Set(['C', 'K', 'Q', 'c', 'k', 'q']);
  static RoundData = RoundData;

  static getSymbolCountForRound(roundNumber) {
    if (!FailFast.requireInRangeInt(roundNumber, 1, GameSession.TOTAL_ROUNDS, 'round_number')) {
      return 3;
    }
    if (roundNumber <= 4) return 3;
    if (roundNumber <= 7) return 4;
    return 5;
  }

  static isDigitSymbol(sym) {
    if (typeof sym !== 'string' || sym.trim().length === 0) {
      return false;
    }
    return /^-?\d+$/.test(sym.trim());
  }

  constructor(
    symbolPool,
    askLetterNames,
    askLetterSounds,
    langFrench = true,
    langEnglish = false,
    selector = null
  ) {
    this.symbolPool = [];
    this.askLetterNames = true;
    this.askLetterSounds = false;
    this.langFrench = true;
    this.langEnglish = false;
    this.selector = null;
    this.currentRoundNum = 1;
    this.score = 0;
    this.roundResults = [];
    this.currentRound = null;
    this.isGameOver = false;

    if (!askLetterNames && !askLetterSounds) {
      FailFast.fail('CRITICAL: At least one prompt mode (names or sounds) must be enabled.');
      return;
    }
    if (!langFrench && !langEnglish) {
      FailFast.fail('CRITICAL: At least one language must be enabled.');
      return;
    }
    if (!Array.isArray(symbolPool)) {
      FailFast.fail('CRITICAL: symbol_pool must be an Array.');
      return;
    }

    const seenSymbols = new Set();
    const dedupedPool = [];
    for (const s of symbolPool) {
      if (!FailFast.requireNonEmptyStr(s, 'symbol_pool entry')) {
        return;
      }
      if (!seenSymbols.has(s)) {
        seenSymbols.add(s);
        dedupedPool.push(s);
      }
    }

    if (dedupedPool.length < 5) {
      FailFast.fail(`CRITICAL: symbol_pool must have at least 5 distinct symbols, got ${dedupedPool.length}.`);
      return;
    }

    this.selector = selector !== null && selector !== undefined ? selector : new WeightedSelector();
    if (!FailFast.requireNotNull(this.selector.rng, 'selector.rng')) {
      return;
    }

    this.symbolPool = dedupedPool;
    this.askLetterNames = Boolean(askLetterNames);
    this.askLetterSounds = Boolean(askLetterSounds);
    this.langFrench = Boolean(langFrench);
    this.langEnglish = Boolean(langEnglish);
    this.currentRoundNum = 1;
    this.score = 0;
    this.roundResults = [];
    this.isGameOver = false;
    this.currentRound = this._initRound(1, '');
  }

  _initRound(roundNum, previousTarget) {
    const availableLangs = [];
    if (this.langFrench) availableLangs.push('FR');
    if (this.langEnglish) availableLangs.push('EN');
    const chosenLang = availableLangs[this.selector.rng.randiRange(0, availableLangs.length - 1)];

    if (!FailFast.requireInRangeInt(roundNum, 1, GameSession.TOTAL_ROUNDS, 'round_num')) {
      return new RoundData(1, 'A', ['A', 'B', 'C'], 'FEMALE', 'NAME', chosenLang);
    }

    const count = GameSession.getSymbolCountForRound(roundNum);
    const prevUpper = previousTarget ? previousTarget.toUpperCase() : '';

    const availableTargets = this.symbolPool.filter(
      (s) => prevUpper.length === 0 || s.toUpperCase() !== prevUpper
    );

    if (availableTargets.length === 0) {
      FailFast.fail('CRITICAL: No available targets after excluding previous target.');
      return new RoundData(roundNum, 'A', ['A', 'B', 'C'], 'FEMALE', 'NAME', chosenLang);
    }

    const roundR = this.selector.nextRoundR();
    const target = this.selector.selectTarget(availableTargets, roundR);
    let promptMode = 'NAME';
    const isSilent =
      chosenLang === 'EN'
        ? target.toUpperCase() === 'X'
        : GameSession.SILENT_OR_AMBIGUOUS_LETTERS.has(target);
    const isNum = GameSession.isDigitSymbol(target);

    if (this.askLetterSounds && !this.askLetterNames) {
      promptMode = isNum || isSilent ? 'NAME' : 'PHONETIC';
    } else if (this.askLetterSounds && this.askLetterNames) {
      if (!isNum && !isSilent) {
        promptMode = this.selector.rng.randiRange(0, 1) === 0 ? 'NAME' : 'PHONETIC';
      } else {
        promptMode = 'NAME';
      }
    } else {
      promptMode = 'NAME';
    }

    let byUpper = new Map();
    const targetUpper = target.toUpperCase();
    for (const s of this.symbolPool) {
      const u = s.toUpperCase();
      if (u !== targetUpper) {
        if (!byUpper.has(u)) {
          byUpper.set(u, []);
        }
        byUpper.get(u).push(s);
      }
    }

    if (promptMode === 'PHONETIC' && GameSession.K_SOUND_LETTERS.has(target)) {
      const nonKGroups = new Map();
      for (const [kStr, arr] of byUpper.entries()) {
        if (!GameSession.K_SOUND_LETTERS.has(kStr)) {
          nonKGroups.set(kStr, arr);
        }
      }
      if (nonKGroups.size >= count - 1) {
        byUpper = nonKGroups;
      } else if (byUpper.size >= count - 1 && nonKGroups.size > 0) {
        promptMode = 'NAME';
      } else {
        byUpper = nonKGroups;
      }
    }

    if (byUpper.size < count - 1) {
      FailFast.fail('CRITICAL: Not enough distractors in pool satisfying phonetic constraints.');
      return new RoundData(roundNum, target, [target], 'FEMALE', promptMode, chosenLang, roundR);
    }

    const distractorCandidates = this.symbolPool.filter((s) => byUpper.has(s.toUpperCase()));
    const symbols = this.selector.selectDistractors(distractorCandidates, count - 1);
    symbols.push(target);
    WeightedSelector.shuffleStringArray(symbols, this.selector.rng);

    const voice = this.selector.rng.randiRange(0, 1) === 0 ? 'FEMALE' : 'MALE';
    return new RoundData(roundNum, target, symbols, voice, promptMode, chosenLang, roundR);
  }

  processGuess(symbol) {
    if (!FailFast.requireNonEmptyStr(symbol, 'symbol')) {
      return false;
    }
    if (this.isGameOver) {
      FailFast.fail('CRITICAL: Cannot guess in a finished game session.');
      return false;
    }
    if (!this.currentRound || this.currentRound.isSolved) {
      FailFast.fail('CRITICAL: Current round is already solved.');
      return false;
    }

    const isCorrect = symbol === this.currentRound.targetSymbol;
    if (!this.currentRound.memoryRecorded) {
      this.selector.recordGuess(this.currentRound.targetSymbol, isCorrect);
      this.currentRound.memoryRecorded = true;
    }

    if (isCorrect) {
      this.currentRound.isSolved = true;
      if (this.currentRound.attempts === 0 && this.currentRound.firstAttemptSuccess) {
        this.score += 1;
      }
      if (this.roundResults.length < this.currentRoundNum) {
        this.roundResults.push(this.currentRound.firstAttemptSuccess);
      }
      return true;
    }

    this.currentRound.attempts += 1;
    this.currentRound.firstAttemptSuccess = false;
    return false;
  }

  advanceToNextRound() {
    if (!this.currentRound || !this.currentRound.isSolved) {
      FailFast.fail('CRITICAL: Cannot advance round before target is solved.');
      return false;
    }

    if (this.roundResults.length < this.currentRoundNum) {
      this.roundResults.push(this.currentRound.firstAttemptSuccess);
    }

    if (this.currentRoundNum >= GameSession.TOTAL_ROUNDS) {
      this.isGameOver = true;
      return false;
    }

    this.currentRoundNum += 1;
    this.currentRound = this._initRound(this.currentRoundNum, this.currentRound.targetSymbol);
    return true;
  }

  getStarRating() {
    if (this.score >= 8) return 3;
    if (this.score >= 5) return 2;
    if (this.score >= 1) return 1;
    return 0;
  }
}
