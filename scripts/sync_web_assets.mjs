/**
 * Copies runtime assets into www/assets/ for Capacitor packaging,
 * strictly excluding legacy Godot .ogv / .uid / .import files so the
 * packaged webDir stays lean (~41 MB raw -> ~42-45 MB Android APK/AAB).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const srcAssets = path.join(projectRoot, 'assets');
const dstAssets = path.join(projectRoot, 'www', 'assets');

const EXCLUDED_EXTENSIONS = new Set(['.ogv', '.uid', '.import', '.ico']);
// Fonts are already bundled & content-hashed into www/assets/ by Vite via @font-face in index.html
const EXCLUDED_DIRS = new Set(['fonts']);

function copyFilteredDir(srcDir, dstDir) {
  if (!fs.existsSync(srcDir)) {
    throw new Error(`CRITICAL: Source assets directory missing: ${srcDir}`);
  }
  fs.mkdirSync(dstDir, { recursive: true });
  let copiedFiles = 0;
  let totalBytes = 0;

  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(dstDir, entry.name);

    if (entry.isDirectory()) {
      if (srcDir === srcAssets && EXCLUDED_DIRS.has(entry.name)) {
        continue;
      }
      const sub = copyFilteredDir(srcPath, dstPath);
      copiedFiles += sub.copiedFiles;
      totalBytes += sub.totalBytes;
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (EXCLUDED_EXTENSIONS.has(ext) || entry.name === '.gdignore') {
        continue;
      }
      fs.copyFileSync(srcPath, dstPath);
      copiedFiles += 1;
      totalBytes += fs.statSync(dstPath).size;
    }
  }
  return { copiedFiles, totalBytes };
}

if (fs.existsSync(dstAssets)) {
  fs.rmSync(dstAssets, { recursive: true, force: true });
}

const { copiedFiles, totalBytes } = copyFilteredDir(srcAssets, dstAssets);
const mb = (totalBytes / (1024 * 1024)).toFixed(2);
console.log(`[sync_web_assets] Copied ${copiedFiles} files (${mb} MB) to www/assets/`);
