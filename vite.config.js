import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 3080,
    open: false,
  },
  build: {
    assetsInlineLimit: 0, // Keep images and assets as separate files for optimized lazy loading
  }
});
