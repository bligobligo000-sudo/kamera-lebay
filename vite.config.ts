import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const versiMediapipe: string = JSON.parse(
  readFileSync('node_modules/@mediapipe/tasks-vision/package.json', 'utf8'),
).version;

export default defineConfig({
  // Relatif supaya jalan di GitHub Pages (/kamera-lebay/) maupun domain sendiri.
  base: './',
  define: { __VERSI_MEDIAPIPE__: JSON.stringify(versiMediapipe) },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1500,
    rolldownOptions: { input: { utama: 'index.html', studio: 'studio.html', remote: 'remote.html', output: 'output.html' } },
  },
  server: { host: true },
});
