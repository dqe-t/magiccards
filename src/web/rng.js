/**
 * Deterministic PRNG matching Godot's RandomNumberGenerator contract (seed, randomize, randiRange).
 */
export class RandomNumberGenerator {
  constructor(seedValue = null) {
    this._state = 0x9e3779b9;
    if (seedValue !== null && seedValue !== undefined) {
      this.seed = seedValue;
    } else {
      this.randomize();
    }
  }

  get seed() {
    return this._seed;
  }

  set seed(val) {
    const n = Number(val) >>> 0;
    this._seed = n;
    // Mix initial seed so small integer seeds (e.g. 42, 77, 99, 2026) diffuse cleanly
    let z = (n + 0x9e3779b9) >>> 0;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
    this._state = (z ^ (z >>> 16)) >>> 0 || 0x6d2b79f5;
  }

  randomize() {
    const now = Date.now() >>> 0;
    const rand = Math.floor(Math.random() * 0xffffffff) >>> 0;
    this.seed = (now ^ rand) >>> 0;
  }

  nextUint32() {
    let t = (this._state += 0x6d2b79f5) >>> 0;
    t = Math.imul(t ^ (t >>> 15), t | 1) >>> 0;
    t ^= (t + Math.imul(t ^ (t >>> 7), t | 61)) >>> 0;
    return ((t ^ (t >>> 14)) >>> 0);
  }

  nextFloat() {
    return this.nextUint32() / 4294967296.0;
  }

  randiRange(from, to) {
    const lo = Math.min(Math.trunc(from), Math.trunc(to));
    const hi = Math.max(Math.trunc(from), Math.trunc(to));
    const span = hi - lo + 1;
    if (span <= 1) return lo;
    return lo + Math.floor(this.nextFloat() * span);
  }
}
