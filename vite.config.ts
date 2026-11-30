import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Local API (dev only): /api/health, /api/game/start, /api/dialogue, /api/tts.
// The deployed site calls VITE_API_URL (your PC through Tailscale Funnel) or falls back to scripted mode.
function apiPlugin(): Plugin {
  return {
    name: 'detective-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next();
        const { handleApi } = await import('./server/api');
        await handleApi(req, res);
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''));
  return { plugins: [react(), apiPlugin()], build: { chunkSizeWarningLimit: 1500 } };
});
