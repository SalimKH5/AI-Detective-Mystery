import { useEffect, useState } from 'react';
import { ARIA, ARIA_NAME } from '../data/aria';
import { computeScore, getCase, isCorrectAccusation, type SuspectId } from '../data/mystery';
import { onSpeech, registerSuspectVoices, speak, type Speaker } from '../audio/voice';
import { getObjective } from '../game/objectives';
import { activeCase, useGame } from '../game/store';

/** Ask ARIA for a hint about the current objective. */
export function askAria() {
  const c = activeCase();
  const step = getObjective(c, useGame.getState()).step;
  speak('aria', c.aria.hints[Math.min(step, c.aria.hints.length) - 1], true);
}

/** Listens to game events and makes ARIA comment on them. */
export function useNarrator() {
  useEffect(() => {
    registerSuspectVoices(activeCase());
    return useGame.subscribe((s, prev) => {
      const c = getCase(s.caseId);
      if (s.caseId !== prev.caseId) registerSuspectVoices(c);

      // Briefing when entering the mansion.
      if (prev.phase === 'intro' && s.phase === 'playing') speak('aria', c.aria.briefing, true);
      if (s.phase !== 'playing' && s.phase !== 'ended') return;

      // New evidence.
      for (const id of s.discovered) if (!prev.discovered.includes(id)) speak('aria', c.aria.clue[id]);

      // Contradictions & confirmed alibis.
      for (const k of s.contradictions) if (!prev.contradictions.includes(k)) speak('aria', ARIA.contradiction(c, k.split('.')[0] as SuspectId));
      for (const id of s.cleared) if (!prev.cleared.includes(id)) speak('aria', ARIA.cleared(c, id));

      // Accusation unlocked (replaces the objective announcement for this update).
      const min = c.accusationMinClues;
      const unlocked = prev.discovered.length < min && s.discovered.length >= min;
      if (unlocked) speak('aria', ARIA.accuseReady);

      // Objective change (step 1 is covered by the briefing).
      if (!unlocked && s.phase === 'playing' && prev.phase === 'playing') {
        const a = getObjective(c, prev);
        const b = getObjective(c, s);
        if (a.step !== b.step && b.step > 2) speak('aria', ARIA.objective(b.text));
      }

      // Flavor text from inspected objects.
      const t = s.toasts[s.toasts.length - 1];
      if (t && t.kind === 'info' && !prev.toasts.some((p) => p.id === t.id)) speak('aria', t.text, true);

      // Verdict.
      if (prev.phase !== 'ended' && s.phase === 'ended' && s.accused) {
        const correct = isCorrectAccusation(c, s.accused);
        const { score, rank } = computeScore(c, correct, s.discovered, s.contradictions);
        speak('aria', correct ? ARIA.win(c, score, rank) : ARIA.lose(c, s.accused), true);
      }
    });
  }, []);
}

/** Subtitle bar with a pulsing AI orb — every spoken line is also written on screen. */
export function VoiceSubtitles() {
  const [line, setLine] = useState<{ speaker: Speaker; text: string } | null>(null);
  const panel = useGame((s) => s.panel);
  const caseId = useGame((s) => s.caseId);
  useEffect(() => onSpeech(setLine), []);
  if (!line) return null;
  // Suspect lines are already visible in the dialogue chat.
  if (line.speaker !== 'aria' && panel === 'dialogue') return null;
  const isAria = line.speaker === 'aria';
  const name = isAria ? `${ARIA_NAME} · IA d’enquête` : getCase(caseId).suspects.find((s) => s.id === line.speaker)?.name ?? '';
  return (
    <div className={`subtitle ${isAria ? 'subtitle-aria' : ''}`} key={line.text} role="status" aria-live="polite">
      <div className={`orb ${isAria ? '' : 'orb-suspect'}`}>
        <span />
        <span />
        <span />
      </div>
      <div>
        <div className="subtitle-name">{name}</div>
        <div className="subtitle-text">{line.text}</div>
      </div>
    </div>
  );
}
