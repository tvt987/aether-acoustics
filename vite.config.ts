import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 700,
    modulePreload: {
      resolveDependencies(_filename, deps) {
        return deps.filter((dep) => !dep.includes('workbench-'));
      }
    },
    rollupOptions: {
      output: {
        manualChunks(rawId) {
          const id = rawId.split('\\').join('/');

          if (id.includes('/node_modules/three')) {
            return 'vendor-three';
          }

          if (
            id.includes('/node_modules/react/') ||
            id.includes('/node_modules/react-dom/') ||
            id.includes('/node_modules/scheduler/') ||
            id.includes('/node_modules/lucide-react')
          ) {
            return 'vendor-react';
          }

          if (
            id.includes('/src/components/WorkbenchDeep') ||
            id.includes('/src/components/AcousticAnatomy')
          ) {
            return 'workbench-deep';
          }

          if (id.includes('/src/components/RoomAcousticsLab')) {
            return 'workbench-room';
          }

          if (
            id.includes('/src/components/SpeakerPlacementLab') ||
            id.includes('/src/engines/speakerPlacementEngine')
          ) {
            return 'workbench-placement';
          }

          if (id.includes('/src/components/SpatialAuditionLab')) {
            return 'workbench-audition';
          }

          if (
            id.includes('/src/components/SpatialRadarAndRoomLab') ||
            id.includes('/src/engines/spatialAcoustics')
          ) {
            return 'workbench-radar';
          }

          if (id.includes('/src/components/AcousticMeasurementSuite')) {
            return 'workbench-measure';
          }

          if (
            id.includes('/node_modules/zod') ||
            id.includes('/src/components/CollectionGallery') ||
            id.includes('/src/components/ProductArtwork') ||
            id.includes('/src/components/ProductQuickView') ||
            id.includes('/src/components/HardwareCompareDrawer') ||
            id.includes('/src/components/CartDrawer') ||
            id.includes('/src/components/CheckoutModal') ||
            id.includes('/src/engines/checkout')
          ) {
            return 'workbench-commerce';
          }

          if (
            id.includes('/src/components/AetherSanctuary') ||
            id.includes('/src/graphics/') ||
            id.includes('/src/telemetry/') ||
            id.includes('/src/engines/') ||
            id.includes('/src/data/') ||
            id.includes('/src/i18n/') ||
            id.includes('/src/utils/')
          ) {
            return 'aether-stage';
          }

          return undefined;
        }
      }
    }
  }
});
