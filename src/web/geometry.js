export function idiv(a, b) {
  return Math.trunc(a / b);
}

export function clamp(val, minVal, maxVal) {
  return Math.max(minVal, Math.min(maxVal, val));
}

export function clampi(val, minVal, maxVal) {
  return Math.max(minVal, Math.min(maxVal, Math.trunc(val)));
}

export function posmod(a, b) {
  return ((a % b) + b) % b;
}

export class Vec2 {
  constructor(x = 0, y = 0) {
    this.x = x;
    this.y = y;
  }

  clone() {
    return new Vec2(this.x, this.y);
  }

  length() {
    return Math.hypot(this.x, this.y);
  }
}

export class Rect {
  constructor(x = 0, y = 0, width = 0, height = 0) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
  }

  get position() {
    return new Vec2(this.x, this.y);
  }

  get size() {
    return new Vec2(this.width, this.height);
  }

  get end() {
    return new Vec2(this.x + this.width, this.y + this.height);
  }

  getCenter() {
    return new Vec2(this.x + this.width * 0.5, this.y + this.height * 0.5);
  }

  getCenterInt() {
    return new Vec2(this.x + idiv(this.width, 2), this.y + idiv(this.height, 2));
  }

  hasPoint(pos) {
    if (!pos) return false;
    return (
      pos.x >= this.x &&
      pos.x < this.x + this.width &&
      pos.y >= this.y &&
      pos.y < this.y + this.height
    );
  }

  equals(other) {
    if (!other) return false;
    return (
      this.x === other.x &&
      this.y === other.y &&
      this.width === other.width &&
      this.height === other.height
    );
  }

  clone() {
    return new Rect(this.x, this.y, this.width, this.height);
  }
}
