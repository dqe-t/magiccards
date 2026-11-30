import { FailFast } from './fail_fast.js';

export class AnimalManager {
  static SCORE_ANIMAL_MAP = {
    0: 'score_0_ant.png',
    1: 'score_1_fly.png',
    2: 'score_2_frog.png',
    3: 'score_3_duck.png',
    4: 'score_4_bunny.png',
    5: 'score_5_cat.png',
    6: 'score_6_dog.png',
    7: 'score_7_fox.png',
    8: 'score_8_sheep.png',
    9: 'score_9_lion.png',
    10: 'score_10_bear.png',
  };

  static SCORE_MOTIVATION_FRENCH = {
    0: 'Courage, réessaie !',
    1: 'Continue, tu peux le faire !',
    2: "C'est un bon début !",
    3: 'Tu apprends vite !',
    4: 'Continue comme ça !',
    5: "C'est super !",
    6: 'Tu y es presque !',
    7: 'Bien joué, petit malin !',
    8: 'Formidable !',
    9: 'Très bien !',
    10: 'Parfait !',
  };

  static SCORE_MOTIVATION_ENGLISH = {
    0: "Don't give up, try again!",
    1: 'Keep going, you can do it!',
    2: "That's a good start!",
    3: "You're learning fast!",
    4: "Keep it up, you're doing great!",
    5: "That's wonderful!",
    6: "You're getting there!",
    7: 'Well played, clever one!',
    8: 'Fantastic work!',
    9: 'Very good!',
    10: 'Perfect!',
  };

  constructor(
    customAnimalsDir = 'assets/images/animals',
    customVideosDir = 'assets/videos/animals'
  ) {
    this.animalsDir = 'assets/images/animals';
    this.videosDir = 'assets/videos/animals';
    this._imageCache = new Map();
    this._videoBlobCache = new Map();

    if (!FailFast.requireNonEmptyStr(customAnimalsDir, 'custom_animals_dir')) {
      return;
    }
    if (!FailFast.requireNonEmptyStr(customVideosDir, 'custom_videos_dir')) {
      return;
    }
    this.animalsDir = customAnimalsDir.replace(/\/+$/, '');
    this.videosDir = customVideosDir.replace(/\/+$/, '');
  }

  static getScoreSubtitle(score) {
    if (!FailFast.requireInRangeInt(score, 0, 10, 'score')) {
      return '';
    }
    const fr = AnimalManager.SCORE_MOTIVATION_FRENCH[score];
    const en = AnimalManager.SCORE_MOTIVATION_ENGLISH[score];
    return `${fr} - ${en}`;
  }

  getImagePath(score) {
    if (!FailFast.requireInRangeInt(score, 0, 10, 'score')) {
      return '';
    }
    return `${this.animalsDir}/${AnimalManager.SCORE_ANIMAL_MAP[score]}`;
  }

  getVideoPath(score) {
    if (!FailFast.requireInRangeInt(score, 0, 10, 'score')) {
      return '';
    }
    const imgName = AnimalManager.SCORE_ANIMAL_MAP[score];
    const stem = imgName.replace(/\.[^.]+$/, '');
    return `${this.videosDir}/${stem}.mp4`;
  }

  hasVideo(score) {
    if (!FailFast.requireInRangeInt(score, 0, 10, 'score')) {
      return false;
    }
    return this.getVideoPath(score).length > 0;
  }

  getAnimalImage(score) {
    if (!FailFast.requireInRangeInt(score, 0, 10, 'score')) {
      return null;
    }
    if (this._imageCache.has(score)) {
      return this._imageCache.get(score);
    }
    const path = this.getImagePath(score);
    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.src = path;
      this._imageCache.set(score, img);
      return img;
    }
    const stub = { src: path, width: 512, height: 512, complete: true };
    this._imageCache.set(score, stub);
    return stub;
  }

  async preloadAllImages() {
    if (typeof Image === 'undefined') return;
    const tasks = [];
    for (let s = 0; s <= 10; s += 1) {
      tasks.push(
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => resolve(img);
          img.src = this.getImagePath(s);
          this._imageCache.set(s, img);
        })
      );
    }
    await Promise.all(tasks);
  }

  async resolvePlayableVideoUrl(score) {
    const rawUrl = this.getVideoPath(score);
    if (!rawUrl) return '';
    if (this._videoBlobCache.has(score)) {
      return this._videoBlobCache.get(score);
    }
    if (typeof fetch !== 'function' || typeof URL === 'undefined' || !URL.createObjectURL) {
      return rawUrl;
    }
    try {
      const resp = await fetch(rawUrl);
      if (!resp.ok) return rawUrl;
      const blob = await resp.blob();
      // Keep at most 2 blob URLs cached so memory footprint remains tiny (<3 MB)
      if (this._videoBlobCache.size >= 2) {
        const oldestKey = this._videoBlobCache.keys().next().value;
        const oldBlobUrl = this._videoBlobCache.get(oldestKey);
        if (oldBlobUrl && oldBlobUrl.startsWith('blob:')) {
          URL.revokeObjectURL(oldBlobUrl);
        }
        this._videoBlobCache.delete(oldestKey);
      }
      const blobUrl = URL.createObjectURL(blob);
      this._videoBlobCache.set(score, blobUrl);
      return blobUrl;
    } catch {
      return rawUrl;
    }
  }
}
