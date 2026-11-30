// Voice-over.
//  - ARIA uses Kokoro TTS (local server, French voice ff_siwis) through the dev API /api/tts.
//  - Suspects use the browser's speech synthesis (distinct French voices).
//  - If Kokoro is not running (or on the static Vercel deploy), ARIA falls back to the browser voice.
// Every spoken line is also shown as a subtitle (sound is never the only channel).
import type { SuspectId } from '../data/mystery';
import { duckAmbience } from './sound';
import { API_BASE } from '../services/api';

export type Speaker = 'aria' | SuspectId;

interface VoiceProfile {
  gender: 'm' | 'f';
  pitch: number;
  rate: number;
}

const PROFILES: Record<Speaker, VoiceProfile> = {
  aria: { gender: 'm', pitch: 0.8, rate: 1.05 }, // browser fallback: calm, low, precise
  victoria: { gender: 'f', pitch: 0.95, rate: 0.95 },
  eleanor: { gender: 'f', pitch: 1.15, rate: 1.05 },
  thomas: { gender: 'm', pitch: 0.65, rate: 0.95 },
};

const MALE = /paul|henri|claude|thomas|nicolas|daniel|guillaume|mathieu|antoine|remy|rémy|male|homme/i;
const FEMALE = /denise|julie|hortense|amelie|amélie|virginie|marie|audrey|aurelie|aurélie|eloise|éloïse|female|femme|google/i;

interface Item {
  speaker: Speaker;
  text: string;
  parts: string[];
  audio?: Promise<string | null>; // Kokoro blob URL (ARIA only)
}

let voices: SpeechSynthesisVoice[] = [];
let enabled = true;
let kokoro = false;
let listeners: ((s: { speaker: Speaker; text: string } | null) => void)[] = [];
let queue: Item[] = [];
let current: { speaker: Speaker; text: string } | null = null;
let busy = false;
let gen = 0; // bumps on stop so late events from cancelled playback are ignored
let audioEl: HTMLAudioElement | null = null;
const ttsCache = new Map<string, Promise<string | null>>();

const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;

function loadVoices() {
  if (synth) voices = synth.getVoices();
}
if (synth) {
  loadVoices();
  synth.addEventListener?.('voiceschanged', loadVoices);
}

export const voiceSupported = () => !!synth || kokoro;
export const setKokoroAvailable = (on: boolean) => {
  kokoro = on;
};
export const kokoroAvailable = () => kokoro;

function pickVoice(speaker: Speaker): SpeechSynthesisVoice | undefined {
  const fr = voices.filter((v) => v.lang?.toLowerCase().startsWith('fr'));
  const pool = fr.length ? fr : voices;
  const want = PROFILES[speaker].gender;
  const match = pool.filter((v) => (want === 'm' ? MALE.test(v.name) && !/google/i.test(v.name) : FEMALE.test(v.name)));
  const idx = speaker === 'eleanor' ? 1 : 0; // different suspects → different voices when possible
  return match[idx] || match[0] || pool[0];
}

function emit() {
  listeners.forEach((l) => l(current));
}

export function onSpeech(l: (s: { speaker: Speaker; text: string } | null) => void) {
  listeners.push(l);
  return () => {
    listeners = listeners.filter((x) => x !== l);
  };
}

function clean(text: string) {
  return text
    .replace(/\[[^\]]*\]/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Chrome cuts long browser utterances (~15 s): split into sentences.
function split(text: string) {
  return text.match(/[^.!?…]+[.!?…]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];
}

/** Fetch Kokoro audio for a line (cached). Resolves null on any failure → browser fallback. */
function kokoroAudio(text: string): Promise<string | null> {
  const hit = ttsCache.get(text);
  if (hit) return hit;
  const p = fetch(`${API_BASE}/api/tts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(20000),
  })
    .then(async (r) => {
      if (!r.ok || !(r.headers.get('content-type') || '').startsWith('audio')) return null;
      return URL.createObjectURL(await r.blob());
    })
    .catch(() => null)
    .then((url) => {
      if (!url) ttsCache.delete(text); // retry later
      return url;
    });
  ttsCache.set(text, p);
  return p;
}

function finishItem(g: number) {
  if (g !== gen) return;
  queue.shift();
  next();
}

function speakBrowser(item: Item, g: number) {
  if (!synth) return finishItem(g);
  const part = item.parts.shift();
  if (!part) return finishItem(g);
  const u = new SpeechSynthesisUtterance(part);
  const p = PROFILES[item.speaker];
  const v = pickVoice(item.speaker);
  if (v) u.voice = v;
  u.lang = v?.lang || 'fr-FR';
  u.pitch = p.pitch;
  u.rate = p.rate;
  u.onend = () => g === gen && speakBrowser(item, g);
  u.onerror = () => g === gen && speakBrowser(item, g);
  synth.speak(u);
}

async function next() {
  const item = queue[0];
  if (!item) {
    busy = false;
    current = null;
    duckAmbience(false);
    emit();
    return;
  }
  busy = true;
  const g = gen;
  current = { speaker: item.speaker, text: item.text };
  emit();
  duckAmbience(true);

  if (item.audio) {
    const url = await item.audio;
    if (g !== gen) return;
    if (url) {
      audioEl = new Audio(url);
      audioEl.volume = 1;
      audioEl.onended = () => finishItem(g);
      audioEl.onerror = () => speakBrowser(item, g);
      audioEl.play().catch(() => speakBrowser(item, g));
      return;
    }
  }
  speakBrowser(item, g);
}

/** Speak a line. `interrupt` clears anything queued (urgent lines and dialogue). */
export function speak(speaker: Speaker, text: string, interrupt = false) {
  const t = clean(text);
  if (!t) return;
  if (!enabled || (!synth && !kokoro)) {
    // Still show the subtitle so information is never sound-only.
    current = { speaker, text: t };
    emit();
    const shown = current;
    setTimeout(() => {
      if (current === shown) {
        current = null;
        emit();
      }
    }, Math.min(9000, 1800 + t.length * 45));
    return;
  }
  if (interrupt) stopVoice();
  // Prefetch Kokoro audio right away so queued lines play without gaps.
  const audio = speaker === 'aria' && kokoro ? kokoroAudio(t) : undefined;
  queue.push({ speaker, parts: split(t), text: t, audio });
  if (!busy) next();
}

export function stopVoice(speaker?: Speaker) {
  if (speaker && current?.speaker !== speaker) {
    queue = queue.filter((q) => q.speaker !== speaker);
    return;
  }
  queue = [];
  gen++;
  busy = false;
  synth?.cancel();
  if (audioEl) {
    audioEl.onended = null;
    audioEl.onerror = null;
    audioEl.pause();
    audioEl = null;
  }
  current = null;
  duckAmbience(false);
  emit();
}

export function setVoiceEnabled(on: boolean) {
  enabled = on;
  if (!on) stopVoice();
}
