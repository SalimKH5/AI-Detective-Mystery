// Voice-over.
//  - When Kokoro TTS is available (local server via /api/tts), EVERY character uses a natural
//    neural voice: ARIA = ff_siwis (native French), suspects = distinct Kokoro voices speaking French.
//  - Without Kokoro (or if a request fails), the browser's speech synthesis is used instead.
// Every spoken line is also shown as a subtitle (sound is never the only channel).
import type { CaseData } from '../data/mystery';
import { audioGraph, duckAmbience } from './sound';
import { API_BASE } from '../services/api';
import { speech } from '../game/registry';

export type Speaker = string; // 'aria' or a suspect id

interface VoiceProfile {
  gender: 'm' | 'f';
  pitch: number;
  rate: number;
  idx: number; // which matching system voice to prefer (so suspects differ)
  kokoro: string; // Kokoro voice id
}

// Best-graded Kokoro voices; ARIA keeps the only native French voice.
const KOKORO_FEMALE = ['af_heart', 'af_bella', 'af_nicole'];
const KOKORO_MALE = ['am_michael', 'bm_george', 'am_fenrir'];
const ARIA_PROFILE: VoiceProfile = { gender: 'm', pitch: 0.8, rate: 1.05, idx: 0, kokoro: 'ff_siwis' };
let PROFILES: Record<string, VoiceProfile> = {};

/** Map the active case's suspects to distinct browser voices. */
export function registerSuspectVoices(c: CaseData) {
  let f = 0;
  let m = 1; // ARIA takes the first male voice
  PROFILES = Object.fromEntries(
    c.suspects.map((s) => {
      const idx = s.look.female ? f++ : m++;
      const kokoroVoice = s.look.female ? KOKORO_FEMALE[idx % KOKORO_FEMALE.length] : KOKORO_MALE[(idx - 1) % KOKORO_MALE.length];
      return [s.id, { gender: s.look.female ? 'f' : 'm', pitch: s.voice.pitch, rate: s.voice.rate, idx, kokoro: kokoroVoice } as VoiceProfile];
    }),
  );
}
const profileOf = (sp: Speaker) => (sp === 'aria' ? ARIA_PROFILE : PROFILES[sp] || ARIA_PROFILE);

const MALE = /paul|henri|claude|thomas|nicolas|daniel|guillaume|mathieu|antoine|remy|rémy|male|homme/i;
const FEMALE = /denise|julie|hortense|amelie|amélie|virginie|marie|audrey|aurelie|aurélie|eloise|éloïse|female|femme|google/i;

interface Item {
  speaker: Speaker;
  text: string;
  parts: string[];
  audio?: Promise<ArrayBuffer | null>; // Kokoro MP3 bytes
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
let bufferSrc: AudioBufferSourceNode | null = null;
const ttsCache = new Map<string, Promise<ArrayBuffer | null>>();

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
  const p = profileOf(speaker);
  const match = pool.filter((v) => (p.gender === 'm' ? MALE.test(v.name) && !/google/i.test(v.name) : FEMALE.test(v.name)));
  return match.length ? match[p.idx % match.length] : pool[0];
}

function emit() {
  speech.speaker = current?.speaker ?? '';
  speech.since = performance.now();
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
function kokoroAudio(text: string, voice: string, speed: number): Promise<ArrayBuffer | null> {
  const key = `${voice}|${speed}|${text}`;
  const hit = ttsCache.get(key);
  if (hit) return hit;
  const p = fetch(`${API_BASE}/api/tts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voice, speed }),
    signal: AbortSignal.timeout(20000),
  })
    .then(async (r) => {
      if (!r.ok || !(r.headers.get('content-type') || '').startsWith('audio')) return null;
      return r.arrayBuffer();
    })
    .catch(() => null)
    .then((buf) => {
      if (!buf) ttsCache.delete(key); // retry later
      return buf;
    });
  ttsCache.set(key, p);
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
  const p = profileOf(item.speaker);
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
    const bytes = await item.audio;
    if (g !== gen) return;
    if (bytes) {
      // Preferred: play through the game's WebAudio graph. It was unlocked by the player's first
      // tap/click, so mobile autoplay rules can't block it (an <audio> element started after a
      // network wait is often refused on phones, which caused the robotic fallback).
      const graph = audioGraph();
      if (graph) {
        try {
          if (graph.ctx.state !== 'running') await graph.ctx.resume();
          const buffer = await graph.ctx.decodeAudioData(bytes.slice(0));
          if (g !== gen) return;
          bufferSrc = graph.ctx.createBufferSource();
          bufferSrc.buffer = buffer;
          bufferSrc.connect(graph.master);
          bufferSrc.onended = () => finishItem(g);
          bufferSrc.start();
          return;
        } catch {
          /* fall through to <audio> */
        }
      }
      try {
        audioEl = new Audio(URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' })));
        audioEl.onended = () => finishItem(g);
        audioEl.onerror = () => speakBrowser(item, g);
        await audioEl.play();
        return;
      } catch {
        /* last resort: browser voice */
      }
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
  const prof = profileOf(speaker);
  const audio = kokoro ? kokoroAudio(t, prof.kokoro, speaker === 'aria' ? 1 : prof.rate) : undefined;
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
  if (bufferSrc) {
    bufferSrc.onended = null;
    try {
      bufferSrc.stop();
    } catch {
      /* already stopped */
    }
    bufferSrc = null;
  }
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
