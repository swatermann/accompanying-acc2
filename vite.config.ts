import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [tailwindcss()],
  resolve: {
    alias: {
      '@core': resolve(__dirname, 'src/core'),
      '@styles': resolve(__dirname, 'src/styles'),
      '@pages': resolve(__dirname, 'src/pages'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    cssCodeSplit: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        checkin: resolve(__dirname, 'checkin.html'),
        parent: resolve(__dirname, 'parent.html'),
        dashboard: resolve(__dirname, 'dashboard.html'),
        challenge: resolve(__dirname, 'challenge.html'),
        countdown: resolve(__dirname, 'countdown.html'),
        pomodoro: resolve(__dirname, 'pomodoro.html'),
        diktat: resolve(__dirname, 'diktat.html'),
        chinese: resolve(__dirname, 'chinese_adventure_diktat.html'),
        math: resolve(__dirname, 'math_adventure.html'),
        guide: resolve(__dirname, 'guide.html'),
        migrate: resolve(__dirname, 'migrate.html'),
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/hanzi-writer')) return 'vendor-hanzi';
          if (id.includes('/src/core/themes')) return 'core-themes';
          if (id.includes('/src/core/')) return 'core-runtime';
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8788',
        changeOrigin: true,
      },
    },
  },
});
