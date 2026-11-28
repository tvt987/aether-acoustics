import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) {
            return 'three';
          }
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'react';
          }
          if (id.includes('node_modules/gsap') || id.includes('node_modules/lenis')) {
            return 'motion';
          }
          if (id.includes('node_modules/lucide-react') || id.includes('node_modules/zod')) {
            return 'ui';
          }
          if (
            (id.includes('/src/engines/') || id.includes('\\src\\engines\\')) &&
            !id.includes('speakerPlacementEngine') &&
            !id.includes('acousticRayTracerEngine')
          ) {
            return 'engines';
          }
          return undefined;
        }
      }
    }
  }
});
