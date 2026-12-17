import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  // Relative paths, so the build works at any URL (e.g. GitHub Pages at /apple-vinci/).
  base: './',
  build: {
    // three.js alone is ~600 kB minified; one vendor bundle is fine for this app.
    chunkSizeWarningLimit: 1500,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
