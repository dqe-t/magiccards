import { FailFast } from './fail_fast.js';
import { clampi } from './geometry.js';
import { WeightedSelector } from './weighted_selector.js';

const memoryStorageFallback = new Map();

function storageKey(configPath) {
  return `laroulettemagique:cfg:${configPath}`;
}

function getStorageItem(key) {
  try {
    if (typeof localStorage !== 'undefined' && localStorage !== null) {
      const val = localStorage.getItem(key);
      if (val !== null) {
        return val;
      }
    }
  } catch {
    // Fallback to native injection or in-memory map
  }
  if (
    key === storageKey('user://config.json') &&
    typeof window !== 'undefined' &&
    typeof window.__NATIVE_INITIAL_CONFIG__ === 'string' &&
    window.__NATIVE_INITIAL_CONFIG__.trim().length > 0
  ) {
    return window.__NATIVE_INITIAL_CONFIG__;
  }
  return memoryStorageFallback.has(key) ? memoryStorageFallback.get(key) : null;
}

function setStorageItem(key, value) {
  if (
    key === storageKey('user://config.json') &&
    typeof window !== 'undefined' &&
    typeof window.__nativeSaveConfig === 'function'
  ) {
    try {
      window.__nativeSaveConfig(value);
      window.__NATIVE_INITIAL_CONFIG__ = value;
    } catch {
      // Ignore native bridge error
    }
  }
  try {
    if (typeof localStorage !== 'undefined' && localStorage !== null) {
      localStorage.setItem(key, value);
      return true;
    }
  } catch {
    // Fallback to in-memory map
  }
  memoryStorageFallback.set(key, value);
  return true;
}

function removeStorageItem(key) {
  try {
    if (typeof localStorage !== 'undefined' && localStorage !== null) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore
  }
  memoryStorageFallback.delete(key);
}

export class UserProfile {
  constructor(
    name,
    symbols,
    askNames,
    askSounds,
    langFrench = true,
    langEnglish = false,
    symbolMemory = {}
  ) {
    this.name = String(name ?? '').trim();
    this.selectedSymbols = Array.isArray(symbols) ? [...symbols] : [];
    this.askLetterNames = Boolean(askNames);
    this.askLetterSounds = Boolean(askSounds);
    this.langFrench = Boolean(langFrench);
    this.langEnglish = Boolean(langEnglish);
    this.symbolMemory = UserProfile._cloneMemoryDict(symbolMemory);
  }

  static _cloneMemoryDict(rawMem) {
    if (rawMem === null || typeof rawMem !== 'object' || Array.isArray(rawMem)) {
      return {};
    }
    const cloned = {};
    for (const k of Object.keys(rawMem)) {
      const v = rawMem[k];
      if (Array.isArray(v)) {
        const allInts = v.every((elem) => typeof elem === 'number' && Number.isInteger(elem));
        cloned[k] = allInts ? v.map((elem) => Math.trunc(elem)) : [...v];
      } else {
        cloned[k] = v;
      }
    }
    return cloned;
  }

  validate() {
    if (this.name.length === 0) {
      FailFast.fail('CRITICAL: Profile name cannot be empty.');
      return false;
    }
    if (!this.askLetterNames && !this.askLetterSounds) {
      FailFast.fail('CRITICAL: At least one prompt mode (names or sounds) must be selected.');
      return false;
    }
    if (!this.langFrench && !this.langEnglish) {
      FailFast.fail('CRITICAL: At least one language (French or English) must be selected.');
      return false;
    }

    const distinctUpper = new Set();
    for (const s of this.selectedSymbols) {
      distinctUpper.add(String(s).toUpperCase());
    }

    if (distinctUpper.size < ConfigManager.MIN_SELECTED_SYMBOLS) {
      FailFast.fail(
        `CRITICAL: At least ${ConfigManager.MIN_SELECTED_SYMBOLS} symbols must be selected, got ${distinctUpper.size}.`
      );
      return false;
    }

    const validPool = ConfigManager.getValidSymbolSet();
    for (const sym of this.selectedSymbols) {
      if (!validPool.has(sym)) {
        FailFast.fail(`CRITICAL: Unknown symbol '${sym}' in selected_symbols.`);
        return false;
      }
    }

    if (this.symbolMemory === null || typeof this.symbolMemory !== 'object' || Array.isArray(this.symbolMemory)) {
      FailFast.fail('CRITICAL: symbol_memory must be a Dictionary.');
      return false;
    }

    for (const symKey of Object.keys(this.symbolMemory)) {
      if (!validPool.has(symKey)) {
        FailFast.fail(`CRITICAL: Unknown symbol '${symKey}' in symbol_memory.`);
        return false;
      }
      if (!WeightedSelector.validateHistoryArray(this.symbolMemory[symKey], `symbol_memory['${symKey}']`)) {
        return false;
      }
    }
    return true;
  }

  duplicateProfile() {
    return new UserProfile(
      this.name,
      this.selectedSymbols,
      this.askLetterNames,
      this.askLetterSounds,
      this.langFrench,
      this.langEnglish,
      this.symbolMemory
    );
  }

  toDict() {
    const serializedMemory = {};
    for (const k of Object.keys(this.symbolMemory)) {
      const val = this.symbolMemory[k];
      serializedMemory[k] = Array.isArray(val) ? [...val] : val;
    }
    return {
      name: this.name,
      selected_symbols: [...this.selectedSymbols],
      ask_letter_names: this.askLetterNames,
      ask_letter_sounds: this.askLetterSounds,
      lang_french: this.langFrench,
      lang_english: this.langEnglish,
      symbol_memory: serializedMemory,
    };
  }

  static _parseSymbolMemory(data) {
    const parsed = {};
    if (!data || !Object.prototype.hasOwnProperty.call(data, 'symbol_memory')) {
      return parsed;
    }
    const rawMem = data.symbol_memory;
    if (rawMem === null || typeof rawMem !== 'object' || Array.isArray(rawMem)) {
      FailFast.fail('CRITICAL: symbol_memory in config JSON must be a Dictionary.');
      return parsed;
    }

    const validPool = ConfigManager.getValidSymbolSet();
    for (const symKey of Object.keys(rawMem)) {
      if (!validPool.has(symKey)) {
        FailFast.fail(`CRITICAL: Unknown symbol '${symKey}' in symbol_memory.`);
        continue;
      }
      const rawArr = rawMem[symKey];
      if (!Array.isArray(rawArr)) {
        FailFast.fail(`CRITICAL: symbol_memory['${symKey}'] must be an Array.`);
        continue;
      }
      if (rawArr.length !== WeightedSelector.MEMORY_LENGTH) {
        FailFast.fail(
          `CRITICAL: symbol_memory['${symKey}'] must have length ${WeightedSelector.MEMORY_LENGTH}, got ${rawArr.length}.`
        );
        continue;
      }

      const typedHist = [];
      let validEntry = true;
      for (let idx = 0; idx < rawArr.length; idx += 1) {
        const bitVar = rawArr[idx];
        if (typeof bitVar === 'number' && Number.isFinite(bitVar) && (bitVar === 0 || bitVar === 1)) {
          typedHist.push(Math.trunc(bitVar));
        } else {
          FailFast.fail(`CRITICAL: symbol_memory['${symKey}'][${idx}] must be 0 or 1, got ${bitVar}.`);
          validEntry = false;
          break;
        }
      }
      if (validEntry) {
        parsed[symKey] = typedHist;
      }
    }
    return parsed;
  }

  static fromDict(data, fallbackName) {
    const obj = data && typeof data === 'object' ? data : {};
    let pName = String(obj.name ?? fallbackName).trim();
    if (pName.length === 0) {
      pName = fallbackName;
    }

    const rawList = Array.isArray(obj.selected_symbols)
      ? obj.selected_symbols
      : ConfigManager.getDefaultSymbols();
    const typedSymbols = rawList.map((item) => String(item));

    const askNames = obj.ask_letter_names !== undefined ? Boolean(obj.ask_letter_names) : true;
    const askSounds = obj.ask_letter_sounds !== undefined ? Boolean(obj.ask_letter_sounds) : false;
    const isFr = ConfigManager.isSystemFrench();
    const langFr = obj.lang_french !== undefined ? Boolean(obj.lang_french) : isFr;
    const langEn = obj.lang_english !== undefined ? Boolean(obj.lang_english) : !isFr;
    const mem = UserProfile._parseSymbolMemory(obj);

    return new UserProfile(pName, typedSymbols, askNames, askSounds, langFr, langEn, mem);
  }
}

export class GameConfigData {
  constructor(profiles, activeIndex = 0) {
    this.profiles = profiles;
    this.activeProfileIndex = activeIndex;
  }

  getActiveProfile() {
    if (this.activeProfileIndex < 0 || this.activeProfileIndex >= this.profiles.length) {
      FailFast.fail(`CRITICAL: active_profile_index ${this.activeProfileIndex} out of bounds.`);
      return this.profiles[0];
    }
    return this.profiles[this.activeProfileIndex];
  }

  setActiveProfileIndex(idx) {
    if (typeof idx !== 'number' || !Number.isInteger(idx) || idx < 0 || idx >= this.profiles.length) {
      FailFast.fail(`CRITICAL: Cannot set active_profile_index ${idx}, size is ${this.profiles.length}.`);
      return false;
    }
    this.activeProfileIndex = idx;
    return true;
  }

  renameProfile(idx, newName) {
    const trimmed = String(newName ?? '').trim();
    if (trimmed.length === 0) {
      FailFast.fail('CRITICAL: New profile name cannot be empty.');
      return false;
    }
    if (typeof idx !== 'number' || !Number.isInteger(idx) || idx < 0 || idx >= this.profiles.length) {
      FailFast.fail(`CRITICAL: Profile index ${idx} out of bounds for rename.`);
      return false;
    }
    this.profiles[idx].name = trimmed;
    return true;
  }

  get selectedSymbols() {
    return this.getActiveProfile().selectedSymbols;
  }

  set selectedSymbols(val) {
    this.getActiveProfile().selectedSymbols = val;
  }

  get askLetterNames() {
    return this.getActiveProfile().askLetterNames;
  }

  set askLetterNames(val) {
    this.getActiveProfile().askLetterNames = val;
  }

  get askLetterSounds() {
    return this.getActiveProfile().askLetterSounds;
  }

  set askLetterSounds(val) {
    this.getActiveProfile().askLetterSounds = val;
  }

  get langFrench() {
    return this.getActiveProfile().langFrench;
  }

  set langFrench(val) {
    this.getActiveProfile().langFrench = val;
  }

  get langEnglish() {
    return this.getActiveProfile().langEnglish;
  }

  set langEnglish(val) {
    this.getActiveProfile().langEnglish = val;
  }

  validate() {
    if (this.profiles.length !== ConfigManager.PROFILE_COUNT) {
      FailFast.fail(
        `CRITICAL: Expected ${ConfigManager.PROFILE_COUNT} profiles, got ${this.profiles.length}.`
      );
      return false;
    }
    if (this.activeProfileIndex < 0 || this.activeProfileIndex >= ConfigManager.PROFILE_COUNT) {
      FailFast.fail(
        `CRITICAL: active_profile_index ${this.activeProfileIndex} out of bounds [0, ${ConfigManager.PROFILE_COUNT}).`
      );
      return false;
    }
    for (const p of this.profiles) {
      if (!p.validate()) {
        return false;
      }
    }
    return true;
  }
}

export class ConfigManager {
  static DEFAULT_LETTERS = ['A', 'O', 'U', 'I', 'E'];
  static DEFAULT_NUMBERS = ['1', '2', '3', '4', '5', '6'];
  static MIN_SELECTED_SYMBOLS = 5;
  static DEFAULT_USER_CONFIG_PATH = 'user://config.json';
  static LEGACY_RES_CONFIG_PATH = 'res://config.json';
  static PROFILE_COUNT = 6;
  static UserProfile = UserProfile;
  static GameConfigData = GameConfigData;

  static _testLocaleOverride = '';

  static setTestLocaleOverride(locale) {
    ConfigManager._testLocaleOverride = String(locale ?? '');
  }

  static clearTestLocaleOverride() {
    ConfigManager._testLocaleOverride = '';
  }

  static isSystemFrench() {
    if (ConfigManager._testLocaleOverride.length > 0) {
      return ConfigManager._testLocaleOverride.toLowerCase().startsWith('fr');
    }
    if (typeof window !== 'undefined' && window.location && window.location.search) {
      const params = new URLSearchParams(window.location.search);
      const qLang = params.get('lang');
      if (qLang) {
        return qLang.toLowerCase().startsWith('fr');
      }
    }
    if (typeof navigator !== 'undefined' && navigator.language) {
      return navigator.language.toLowerCase().startsWith('fr');
    }
    return false;
  }

  static getAllUppercase() {
    const arr = [];
    for (let c = 65; c <= 90; c += 1) {
      arr.push(String.fromCharCode(c));
    }
    return arr;
  }

  static getAllLowercase() {
    const arr = [];
    for (let c = 97; c <= 122; c += 1) {
      arr.push(String.fromCharCode(c));
    }
    return arr;
  }

  static getAllNumbers() {
    const arr = [];
    for (let n = 1; n <= 20; n += 1) {
      arr.push(String(n));
    }
    return arr;
  }

  static getDefaultSymbols() {
    return [...ConfigManager.DEFAULT_LETTERS, ...ConfigManager.DEFAULT_NUMBERS];
  }

  static getValidSymbolSet() {
    const set = new Set();
    for (const s of ConfigManager.getAllUppercase()) set.add(s);
    for (const s of ConfigManager.getAllLowercase()) set.add(s);
    for (const s of ConfigManager.getAllNumbers()) set.add(s);
    return set;
  }

  static createDefaultProfile(index) {
    const isFr = ConfigManager.isSystemFrench();
    const prefix = isFr ? 'Profil' : 'Profile';
    const safeIdx = index > 0 ? index : 1;
    if (!FailFast.requirePositiveInt(index, 'index')) {
      return new UserProfile(`${prefix} ${safeIdx}`, ConfigManager.getDefaultSymbols(), true, false, isFr, !isFr);
    }
    return new UserProfile(`${prefix} ${index}`, ConfigManager.getDefaultSymbols(), true, false, isFr, !isFr);
  }

  static createDefaultConfig() {
    const profs = [];
    for (let i = 1; i <= ConfigManager.PROFILE_COUNT; i += 1) {
      profs.push(ConfigManager.createDefaultProfile(i));
    }
    return new GameConfigData(profs, 0);
  }

  static configExists(path) {
    if (typeof path !== 'string' || path.trim().length === 0) return false;
    return getStorageItem(storageKey(path)) !== null;
  }

  static removeConfig(path) {
    if (typeof path === 'string' && path.trim().length > 0) {
      removeStorageItem(storageKey(path));
    }
  }

  static writeRawConfig(path, rawJsonString) {
    setStorageItem(storageKey(path), rawJsonString);
  }

  static readConfigFromPath(path) {
    if (!FailFast.requireNonEmptyStr(path, 'path')) {
      return ConfigManager.createDefaultConfig();
    }
    const rawText = getStorageItem(storageKey(path));
    if (rawText === null) {
      FailFast.fail(`CRITICAL: Config file does not exist at ${path}.`);
      return ConfigManager.createDefaultConfig();
    }

    let data = null;
    try {
      data = JSON.parse(rawText);
    } catch {
      FailFast.fail(`CRITICAL: Invalid JSON in configuration file at ${path}.`);
      return ConfigManager.createDefaultConfig();
    }

    if (data === null || typeof data !== 'object' || Array.isArray(data)) {
      FailFast.fail(`CRITICAL: Config JSON root must be a Dictionary at ${path}.`);
      return ConfigManager.createDefaultConfig();
    }

    let loadedProfiles = [];
    let activeIdx = 0;

    if (Array.isArray(data.profiles)) {
      for (let i = 0; i < data.profiles.length; i += 1) {
        const pItem = data.profiles[i];
        if (pItem && typeof pItem === 'object' && !Array.isArray(pItem)) {
          loadedProfiles.push(UserProfile.fromDict(pItem, `Profile ${i + 1}`));
        }
      }
      activeIdx = clampi(Number(data.active_profile_index ?? 0), 0, ConfigManager.PROFILE_COUNT - 1);
    } else if (Object.prototype.hasOwnProperty.call(data, 'selected_symbols')) {
      loadedProfiles.push(UserProfile.fromDict(data, 'Profile 1'));
      activeIdx = 0;
    }

    while (loadedProfiles.length < ConfigManager.PROFILE_COUNT) {
      loadedProfiles.push(ConfigManager.createDefaultProfile(loadedProfiles.length + 1));
    }
    if (loadedProfiles.length > ConfigManager.PROFILE_COUNT) {
      loadedProfiles = loadedProfiles.slice(0, ConfigManager.PROFILE_COUNT);
    }

    const cfg = new GameConfigData(loadedProfiles, activeIdx);
    cfg.validate();
    return cfg;
  }

  static loadConfig(configPath = ConfigManager.DEFAULT_USER_CONFIG_PATH) {
    if (!FailFast.requireNonEmptyStr(configPath, 'config_path')) {
      return ConfigManager.createDefaultConfig();
    }

    if (ConfigManager.configExists(configPath)) {
      return ConfigManager.readConfigFromPath(configPath);
    }

    if (
      configPath === ConfigManager.DEFAULT_USER_CONFIG_PATH &&
      ConfigManager.configExists(ConfigManager.LEGACY_RES_CONFIG_PATH)
    ) {
      const migrated = ConfigManager.readConfigFromPath(ConfigManager.LEGACY_RES_CONFIG_PATH);
      ConfigManager.saveConfig(migrated, configPath);
      return migrated;
    }

    const defaultCfg = ConfigManager.createDefaultConfig();
    ConfigManager.saveConfig(defaultCfg, configPath);
    return defaultCfg;
  }

  static saveConfig(cfg, configPath = ConfigManager.DEFAULT_USER_CONFIG_PATH) {
    if (!FailFast.requireNotNull(cfg, 'cfg')) {
      return false;
    }
    if (!FailFast.requireNonEmptyStr(configPath, 'config_path')) {
      return false;
    }
    if (!cfg.validate()) {
      return false;
    }

    const payload = {
      active_profile_index: cfg.activeProfileIndex,
      profiles: cfg.profiles.map((p) => p.toDict()),
    };
    const jsonStr = JSON.stringify(payload, null, 2);
    return setStorageItem(storageKey(configPath), jsonStr);
  }
}
