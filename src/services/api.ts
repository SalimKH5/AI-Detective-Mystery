import { getCase, type ClueId, type Emotion, type SuspectId } from '../data/mystery';
import type { ChatMessage } from '../game/store';

/** API origin: '' (same origin, dev server) or your PC via Tailscale Funnel on the deployed site. */
export const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export async function checkAi(): Promise<{ online: boolean; model: string; kokoro: boolean }> {
  try {
    const r = await fetch(`${API_BASE}/api/health`, { signal: AbortSignal.timeout(3000) });
    const data = await r.json();
    return { online: !!data.ollama, model: data.model || '', kokoro: !!data.kokoro };
  } catch {
    return { online: false, model: '', kokoro: false }; // static deploy / no backend → scripted mode
  }
}

export interface Reply {
  dialogue: string;
  emotion: Emotion;
  source: 'ai' | 'script';
}

/** Asks a suspect. Always resolves: falls back to the scripted line if the AI fails. */
export async function ask(
  caseId: string,
  suspectId: SuspectId,
  opts: { topicId?: string; question?: string },
  discovered: ClueId[],
  history: ChatMessage[],
  aiOnline: boolean,
): Promise<Reply> {
  const suspect = getCase(caseId).suspects.find((s) => s.id === suspectId)!;
  const topic = opts.topicId ? suspect.topics.find((t) => t.id === opts.topicId) : undefined;
  const scripted: Reply = topic
    ? { dialogue: topic.answer, emotion: topic.emotion, source: 'script' }
    : { dialogue: suspect.deflect, emotion: 'froid', source: 'script' };
  if (!aiOnline) {
    await new Promise((r) => setTimeout(r, 350)); // small "thinking" beat
    return scripted;
  }
  try {
    const r = await fetch(`${API_BASE}/api/dialogue`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        caseId,
        suspectId,
        topicId: opts.topicId,
        question: opts.question,
        discoveredClues: discovered,
        conversationHistory: history.slice(-6).map((m) => ({ role: m.role, text: m.text })),
      }),
    });
    if (!r.ok) return scripted;
    const d = await r.json();
    if (typeof d.dialogue !== 'string' || !d.dialogue) return scripted;
    return { dialogue: d.dialogue, emotion: d.emotion || scripted.emotion, source: d.source === 'ai' ? 'ai' : 'script' };
  } catch {
    return scripted;
  }
}
