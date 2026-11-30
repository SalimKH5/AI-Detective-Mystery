// Kokoro TTS proxy (dev server only). The browser never talks to Kokoro directly.
// Kokoro-FastAPI exposes an OpenAI-compatible endpoint: POST /v1/audio/speech
const KOKORO_URL = process.env.KOKORO_URL || 'http://localhost:8880';
const KOKORO_VOICE = process.env.KOKORO_VOICE || 'ff_siwis'; // Kokoro's French voice
const KOKORO_SPEED = Number(process.env.KOKORO_SPEED || 1.0);

export async function kokoroHealth(): Promise<boolean> {
  try {
    const r = await fetch(`${KOKORO_URL}/v1/audio/voices`, { signal: AbortSignal.timeout(1500) });
    if (!r.ok) return false;
    const data = (await r.json()) as { voices?: (string | { id?: string; name?: string })[] };
    return (data.voices || []).some((v) => (typeof v === 'string' ? v : v.id || v.name) === KOKORO_VOICE);
  } catch {
    return false;
  }
}

/** Returns MP3 bytes, or null if Kokoro is unavailable (client falls back to the browser voice). */
export async function kokoroSpeech(text: string): Promise<Buffer | null> {
  const input = String(text || '').slice(0, 800).trim();
  if (!input) return null;
  try {
    const r = await fetch(`${KOKORO_URL}/v1/audio/speech`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ model: 'kokoro', input, voice: KOKORO_VOICE, response_format: 'mp3', speed: KOKORO_SPEED, lang_code: 'f' }),
    });
    if (!r.ok) return null;
    return Buffer.from(await r.arrayBuffer());
  } catch {
    return null;
  }
}
