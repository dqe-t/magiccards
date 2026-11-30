export class FailFast {
  static testCaptureMode = false;
  static lastErrorMessage = '';

  static clearLastError() {
    FailFast.lastErrorMessage = '';
  }

  static hasError() {
    return FailFast.lastErrorMessage !== '';
  }

  static fail(message) {
    const str = String(message ?? '');
    const fullMsg = str.startsWith('CRITICAL:') ? str : `CRITICAL: ${str}`;
    FailFast.lastErrorMessage = fullMsg;
    if (FailFast.testCaptureMode) {
      return;
    }
    console.error(fullMsg);
    throw new Error(fullMsg);
  }

  static requireTrue(condition, message) {
    if (!condition) {
      FailFast.fail(message);
      return false;
    }
    return true;
  }

  static requirePositiveInt(val, name) {
    if (typeof val !== 'number' || !Number.isInteger(val) || val <= 0) {
      FailFast.fail(`CRITICAL: ${name} must be positive, got ${val}.`);
      return false;
    }
    return true;
  }

  static requireNonNegativeInt(val, name) {
    if (typeof val !== 'number' || !Number.isInteger(val) || val < 0) {
      FailFast.fail(`CRITICAL: ${name} must be non-negative, got ${val}.`);
      return false;
    }
    return true;
  }

  static requireInRangeInt(val, minVal, maxVal, name) {
    if (typeof val !== 'number' || !Number.isInteger(val) || val < minVal || val > maxVal) {
      FailFast.fail(`CRITICAL: ${name} must be in [${minVal}, ${maxVal}], got ${val}.`);
      return false;
    }
    return true;
  }

  static requirePositiveFloat(val, name) {
    if (typeof val !== 'number' || Number.isNaN(val) || !Number.isFinite(val) || val <= 0.0) {
      FailFast.fail(`CRITICAL: ${name} must be a positive number, got ${val}.`);
      return false;
    }
    return true;
  }

  static requireNonNegativeFloat(val, name) {
    if (typeof val !== 'number' || Number.isNaN(val) || !Number.isFinite(val) || val < 0.0) {
      FailFast.fail(`CRITICAL: ${name} must be a non-negative number, got ${val}.`);
      return false;
    }
    return true;
  }

  static requireInRangeFloat(val, minVal, maxVal, name) {
    if (typeof val !== 'number' || Number.isNaN(val) || !Number.isFinite(val) || val < minVal || val > maxVal) {
      FailFast.fail(`CRITICAL: ${name} must be in [${minVal}, ${maxVal}], got ${val}.`);
      return false;
    }
    return true;
  }

  static requireNonEmptyStr(val, name) {
    if (typeof val !== 'string' || val.trim().length === 0) {
      FailFast.fail(`CRITICAL: ${name} must not be empty.`);
      return false;
    }
    return true;
  }

  static requireNotNull(val, name) {
    if (val === null || val === undefined) {
      FailFast.fail(`CRITICAL: ${name} must not be null.`);
      return false;
    }
    return true;
  }
}
