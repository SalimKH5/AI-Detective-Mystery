// Standalone game API for the deployed (Vercel) site.
// Run on your PC with `npm run api`, then expose it with Tailscale Funnel:
//   tailscale funnel --bg 8787
// Only the game routes are reachable (never raw Ollama/Kokoro), restricted to the
// allowed origins below and rate-limited per visitor.
import { createServer } from 'node:http';
import { handleApi } from './api';

try {
  process.loadEnvFile('.env');
} catch {
  /* .env is optional */
}

const PORT = Number(process.env.API_PORT || 8787);
const allowedOrigins: (string | RegExp)[] = [
  'https://ai-detective-mystery-six.vercel.app',
  /^https:\/\/ai-detective-mystery-[a-z0-9-]+\.vercel\.app$/, // preview deployments
  /^http:\/\/localhost:\d+$/,
  ...(process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
];

createServer((req, res) => {
  if (!req.url?.startsWith('/api/')) {
    res.statusCode = 404;
    res.end('AI Detective API');
    return;
  }
  handleApi(req, res, { allowedOrigins, rateLimit: true });
}).listen(PORT, '127.0.0.1', () => {
  console.log(`[api] AI Detective API on http://127.0.0.1:${PORT} (expose with: tailscale funnel --bg ${PORT})`);
});
