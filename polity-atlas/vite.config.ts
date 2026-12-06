import { defineConfig } from 'vite';

export default defineConfig({ optimizeDeps: { exclude: ['geos-wasm', 'geos-wasm/helpers'] }, base: './', build: { rollupOptions: { output: { manualChunks: { globe: ['three', '@react-three/fiber'], react: ['react', 'react-dom'] } } } } });
