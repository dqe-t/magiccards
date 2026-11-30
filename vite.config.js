import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  publicDir: false,
  build: {
    outDir: 'www',
    assetsDir: '_bundled',
    emptyOutDir: true,
    assetsInlineLimit: 0,
    target: 'es2020',
  },
  server: {
    port: 5173,
    strictPort: false,
  },
  test: {
    environment: 'jsdom',
    include: ['tests/web/**/*.test.js'],
  },
});
