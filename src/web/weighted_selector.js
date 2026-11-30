import { FailFast } from './fail_fast.js';
import { RandomNumberGenerator } from './rng.js';

export class WeightedSelector {
  static MEMORY_LENGTH = 8;
  static R_SCHEDULE_VALUES = [1, 128, 256, 1024];
  static DISTRACTOR_R = 256;

  static createInitialHistory() {
    return [0, 0, 0, 0, 0, 0, 0, 0];
  }

  static validateHistoryArray(histVariant, contextName) {
    if (!FailFast.requireNonEmptyStr(contextName, 'context_name')) {
      return false;
    }
    if (!Array.isArray(histVariant)) {
      FailFast.fail(`CRITICAL: ${contextName} must be an Array.`);
      return false;
    }
    if (histVariant.length !== WeightedSelector.MEMORY_LENGTH) {
      FailFast.fail(
        `CRITICAL: ${contextName} must have length ${WeightedSelector.MEMORY_LENGTH}, got ${histVariant.length}.`
      );
      return false;
    }
    for (let i = 0; i < histVariant.length; i += 1) {
      const item = histVariant[i];
      if (typeof item !== 'number' || !Number.isInteger(item)) {
        FailFast.fail(`CRITICAL: ${contextName}[${i}] must be an integer (0 or 1).`);
        return false;
      }
      if (item !== 0 && item !== 1) {
        FailFast.fail(`CRITICAL: ${contextName}[${i}] must be 0 or 1, got ${item}.`);
        return false;
      }
    }
    return true;
  }

  static validateMemoryDict(mem) {
    if (mem === null || typeof mem !== 'object' || Array.isArray(mem)) {
      FailFast.fail('CRITICAL: memory must be a Dictionary.');
      return false;
    }
    for (const keyStr of Object.keys(mem)) {
      if (typeof keyStr !== 'string' || keyStr.trim().length === 0) {
        FailFast.fail(`CRITICAL: memory keys must be non-empty strings, got '${keyStr}'.`);
        return false;
      }
      if (!WeightedSelector.validateHistoryArray(mem[keyStr], `memory['${keyStr}']`)) {
        return false;
      }
    }
    return true;
  }

  static computeBaseWeightFromHistory(history) {
    if (!WeightedSelector.validateHistoryArray(history, 'history')) {
      return 0;
    }
    let total = 0;
    for (let i = 0; i < WeightedSelector.MEMORY_LENGTH; i += 1) {
      total += (1 - history[i]) * (1 << i);
    }
    return total;
  }

  static pickWeightedIndex(weights, rng) {
    if (!FailFast.requireNotNull(rng, 'p_rng')) {
      return -1;
    }
    if (!Array.isArray(weights) || weights.length === 0) {
      FailFast.fail('CRITICAL: weights must not be empty.');
      return -1;
    }
    let totalWeight = 0;
    for (let i = 0; i < weights.length; i += 1) {
      const w = weights[i];
      if (typeof w !== 'number' || !Number.isInteger(w) || w <= 0) {
        FailFast.fail(`CRITICAL: weights[${i}] must be positive, got ${w}.`);
        return -1;
      }
      totalWeight += w;
    }
    const roll = rng.randiRange(0, totalWeight - 1);
    let cumulative = 0;
    for (let i = 0; i < weights.length; i += 1) {
      cumulative += weights[i];
      if (roll < cumulative) {
        return i;
      }
    }
    return weights.length - 1;
  }

  static shuffleStringArray(items, rng) {
    if (!FailFast.requireNotNull(rng, 'p_rng')) {
      return;
    }
    if (!Array.isArray(items)) {
      return;
    }
    for (let i = items.length - 1; i > 0; i -= 1) {
      const j = rng.randiRange(0, i);
      if (i !== j) {
        const tmp = items[i];
        items[i] = items[j];
        items[j] = tmp;
      }
    }
  }

  constructor(memory = {}, rng = null) {
    this.memory = {};
    this.rng = null;
    this.rPermutation = [];
    this.rIndex = 0;

    if (!WeightedSelector.validateMemoryDict(memory)) {
      return;
    }
    // Retain shared object reference so profile.symbolMemory mutates in-place during play
    for (const keyStr of Object.keys(memory)) {
      memory[keyStr] = memory[keyStr].map((elem) => Math.trunc(elem));
    }
    this.memory = memory;
    this.rng = rng !== null && rng !== undefined ? rng : new RandomNumberGenerator();
    this._repermuteRSchedule();
  }

  _repermuteRSchedule() {
    this.rPermutation = [...WeightedSelector.R_SCHEDULE_VALUES];
    for (let i = this.rPermutation.length - 1; i > 0; i -= 1) {
      const j = this.rng.randiRange(0, i);
      if (i !== j) {
        const tmp = this.rPermutation[i];
        this.rPermutation[i] = this.rPermutation[j];
        this.rPermutation[j] = tmp;
      }
    }
    this.rIndex = 0;
  }

  getMemoryForSymbol(symbol) {
    if (!FailFast.requireNonEmptyStr(symbol, 'symbol')) {
      return [];
    }
    if (Object.prototype.hasOwnProperty.call(this.memory, symbol)) {
      const raw = this.memory[symbol];
      if (!WeightedSelector.validateHistoryArray(raw, `memory['${symbol}']`)) {
        return [];
      }
      return raw.map((elem) => Math.trunc(elem));
    }
    return WeightedSelector.createInitialHistory();
  }

  recordGuess(symbol, isCorrect) {
    if (!FailFast.requireNonEmptyStr(symbol, 'symbol')) {
      return [];
    }
    const current = this.getMemoryForSymbol(symbol);
    if (current.length !== WeightedSelector.MEMORY_LENGTH) {
      return [];
    }
    const nextHist = current.slice(1);
    nextHist.push(isCorrect ? 1 : 0);
    this.memory[symbol] = nextHist;
    return [...nextHist];
  }

  computeWeight(symbol, r) {
    if (!FailFast.requireNonEmptyStr(symbol, 'symbol')) {
      return 0;
    }
    if (!FailFast.requirePositiveInt(r, 'r')) {
      return 0;
    }
    const hist = this.getMemoryForSymbol(symbol);
    if (hist.length === 0) {
      return 0;
    }
    return WeightedSelector.computeBaseWeightFromHistory(hist) + r;
  }

  nextRoundR() {
    if (
      this.rPermutation.length !== WeightedSelector.R_SCHEDULE_VALUES.length ||
      this.rIndex >= this.rPermutation.length
    ) {
      this._repermuteRSchedule();
    }
    const val = this.rPermutation[this.rIndex];
    this.rIndex += 1;
    return val;
  }

  selectTarget(candidates, r) {
    if (!Array.isArray(candidates) || candidates.length === 0) {
      FailFast.fail('CRITICAL: candidates must not be empty.');
      return '';
    }
    if (!FailFast.requirePositiveInt(r, 'r')) {
      return '';
    }
    const weights = [];
    for (const sym of candidates) {
      if (!FailFast.requireNonEmptyStr(sym, 'candidate symbol')) {
        return '';
      }
      weights.push(this.computeWeight(sym, r));
    }
    const idx = WeightedSelector.pickWeightedIndex(weights, this.rng);
    if (idx < 0) {
      return '';
    }
    return candidates[idx];
  }

  selectDistractors(candidates, count) {
    if (!FailFast.requireNonNegativeInt(count, 'count')) {
      return [];
    }
    if (count === 0) {
      return [];
    }
    if (!Array.isArray(candidates)) {
      FailFast.fail('CRITICAL: candidates must be an Array.');
      return [];
    }

    const distinctUpper = new Set();
    for (const sym of candidates) {
      if (!FailFast.requireNonEmptyStr(sym, 'candidate symbol')) {
        return [];
      }
      distinctUpper.add(sym.toUpperCase());
    }
    if (distinctUpper.size < count) {
      FailFast.fail(
        `CRITICAL: Need at least ${count} distinct case-insensitive distractor groups, got ${distinctUpper.size}.`
      );
      return [];
    }

    let pool = [...candidates];
    const selected = [];
    for (let step = 0; step < count; step += 1) {
      const weights = pool.map((sym) => this.computeWeight(sym, WeightedSelector.DISTRACTOR_R));
      const idx = WeightedSelector.pickWeightedIndex(weights, this.rng);
      if (idx < 0) {
        return [];
      }
      const chosen = pool[idx];
      selected.push(chosen);
      const chosenUpper = chosen.toUpperCase();
      pool = pool.filter((sym) => sym.toUpperCase() !== chosenUpper);
    }
    return selected;
  }
}
