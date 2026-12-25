import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { createWorldWeatherRouter } from './server/world-weather.mjs';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), {
    name: 'xchange-world-weather',
    configureServer(server) {
      server.middlewares.use(createWorldWeatherRouter({ ...loadEnv(mode, process.cwd(), ''), ...process.env }));
    },
    configurePreviewServer(server) {
      server.middlewares.use(createWorldWeatherRouter({ ...loadEnv(mode, process.cwd(), ''), ...process.env }));
    },
  }],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
}));
