import { FontManager } from './font_manager.js';
import { MainController } from './main_controller.js';

async function bootstrap() {
  const canvas = document.getElementById('app-canvas');
  const videoElement = document.getElementById('reward-video');

  await FontManager.preloadBundledFonts();

  const controller = new MainController({
    canvas,
    videoElement,
  }).init();

  // Warm animal PNG textures in background
  controller.animalMgr.preloadAllImages().catch(() => {});

  window.__APP_CONTROLLER__ = controller;
  controller.draw();
  controller.startLoop();
}

bootstrap();
