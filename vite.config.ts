import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import type { IncomingMessage } from 'node:http';

// Local API (dev only): /api/health, /api/game/start, /api/dialogue.
// The deployed static build has no API → the game switches to scripted dialogue automatically.
function apiPlugin(): Plugin {
  const readBody = (req: IncomingMessage) =>
    new Promise<string>((resolve) => {
      let data = '';
      req.on('data', (c) => (data += c));
      req.on('end', () => resolve(data));
    });
  return {
    name: 'detective-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next();
        const { health, dialogue } = await import('./server/dialogue');
        const { validateMystery, CASE } = await import('./src/data/mystery');
        const { kokoroHealth, kokoroSpeech } = await import('./server/tts');
        res.setHeader('Content-Type', 'application/json');
        try {
          if (req.url === '/api/health' && req.method === 'GET') {
            const [h, kokoro] = await Promise.all([health(), kokoroHealth()]);
            res.end(JSON.stringify({ ...h, kokoro }));
          } else if (req.url === '/api/game/start' && req.method === 'POST') {
            const errors = validateMystery();
            res.end(JSON.stringify({ caseId: CASE.id, valid: errors.length === 0, errors }));
          } else if (req.url === '/api/tts' && req.method === 'POST') {
            const { text } = JSON.parse((await readBody(req)) || '{}');
            const mp3 = await kokoroSpeech(text);
            if (!mp3) {
              res.statusCode = 503;
              res.end(JSON.stringify({ error: 'kokoro-unavailable' }));
            } else {
              res.setHeader('Content-Type', 'audio/mpeg');
              res.end(mp3);
            }
          } else if (req.url === '/api/dialogue' && req.method === 'POST') {
            const body = JSON.parse((await readBody(req)) || '{}');
            res.end(JSON.stringify(await dialogue(body)));
          } else {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'not-found' }));
          }
        } catch (e) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: (e as Error).message }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''));
  return { plugins: [react(), apiPlugin()], build: { chunkSizeWarningLimit: 1500 } };
});
