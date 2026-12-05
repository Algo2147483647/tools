import { defineConfig } from 'vite';

export default defineConfig({ base: './', build: { rollupOptions: { output: { manualChunks: { globe: ['three', '@react-three/fiber'], react: ['react', 'react-dom'] } } } } });
