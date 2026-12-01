// Shared HTTP handler for the game API. Used by:
//  - the Vite dev server (vite.config.ts) for `npm run dev`
//  - the standalone server (server/standalone.ts) exposed through Tailscale Funnel
// Only these routes exist; Ollama and Kokoro are never exposed directly.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { CASES, validateAllCases } from '../src/data/mystery';
import { dialogue, health } from './dialogue';
import { kokoroHealth, kokoroSpeech } from './tts';

const MAX_BODY = 8 * 1024;

function readBody(req: IncomingMessage) {
  return new Promise<string>((resolve, reject) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > MAX_BODY) {
        reject(new Error('body-too-large'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

// ---- simple per-IP rate limit (sliding 60 s window) ----
const LIMITS: Record<string, number> = { '/api/dialogue': 30, '/api/tts': 60, '/api/health': 30, '/api/game/start': 10 };
const hits = new Map<string, number[]>();

function clientIp(req: IncomingMessage) {
  const fwd = req.headers['x-forwarded-for'];
  return (Array.isArray(fwd) ? fwd[0] : fwd)?.split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
}

function rateLimited(req: IncomingMessage, route: string) {
  const limit = LIMITS[route];
  if (!limit) return false;
  const key = `${clientIp(req)} ${route}`;
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) hits.clear(); // memory guard
  return list.length > limit;
}

export interface ApiOptions {
  /** Allowed browser origins for CORS (standalone mode). Empty = same-origin only (dev server). */
  allowedOrigins?: (string | RegExp)[];
  rateLimit?: boolean;
}

export async function handleApi(req: IncomingMessage, res: ServerResponse, opts: ApiOptions = {}) {
  const url = (req.url || '').split('?')[0];
  const origin = req.headers.origin;

  if (opts.allowedOrigins && origin) {
    const ok = opts.allowedOrigins.some((o) => (typeof o === 'string' ? o === origin : o.test(origin)));
    if (!ok) {
      res.statusCode = 403;
      res.end(JSON.stringify({ error: 'origin-not-allowed' }));
      return;
    }
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '600');
    // Chrome Private/Local Network Access: on devices inside the tailnet the host resolves to a
    // private 100.x address, so the preflight asks for explicit permission.
    if (req.headers['access-control-request-private-network']) res.setHeader('Access-Control-Allow-Private-Network', 'true');
  }
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  res.setHeader('Content-Type', 'application/json');
  if (opts.rateLimit && rateLimited(req, url)) {
    res.statusCode = 429;
    res.end(JSON.stringify({ error: 'rate-limited' }));
    return;
  }

  try {
    if (url === '/api/health' && req.method === 'GET') {
      const [h, kokoro] = await Promise.all([health(), kokoroHealth()]);
      res.end(JSON.stringify({ ...h, kokoro }));
    } else if (url === '/api/game/start' && req.method === 'POST') {
      const errors = validateAllCases();
      res.end(JSON.stringify({ cases: CASES.map((c) => c.id), valid: errors.length === 0, errors }));
    } else if (url === '/api/tts' && req.method === 'POST') {
      const { text, voice, speed } = JSON.parse((await readBody(req)) || '{}');
      const mp3 = await kokoroSpeech(text, voice, speed);
      if (!mp3) {
        res.statusCode = 503;
        res.end(JSON.stringify({ error: 'kokoro-unavailable' }));
      } else {
        res.setHeader('Content-Type', 'audio/mpeg');
        res.end(mp3);
      }
    } else if (url === '/api/dialogue' && req.method === 'POST') {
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
}
