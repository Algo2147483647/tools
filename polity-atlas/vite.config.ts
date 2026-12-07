import { defineConfig } from 'vite';

export default defineConfig({
  optimizeDeps: { exclude: ['geos-wasm', 'geos-wasm/helpers'] },
  base: './',
  build: { rollupOptions: {
    input: { main: 'index.html', events: 'events.html' },
    output: {
      onlyExplicitManualChunks: true,
      manualChunks(id) {
        const path = id.replaceAll('\\', '/');
        if (/\/node_modules\/(react|react-dom|scheduler)\//.test(path)) return 'react';
        if (/\/node_modules\/(three|@react-three\/fiber)\//.test(path)) return 'globe';
      },
    },
  } },
});
