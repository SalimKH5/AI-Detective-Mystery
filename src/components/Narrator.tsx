import { useEffect, useState } from 'react';
import { ARIA, ARIA_NAME } from '../data/aria';
import { ACCUSATION_MIN_CLUES, SUSPECTS, computeScore, isCorrectAccusation, type SuspectId } from '../data/mystery';
import { onSpeech, speak, type Speaker } from '../audio/voice';
import { getObjective } from '../game/objectives';
import { useGame } from '../game/store';

/** Ask ARIA for a hint about the current objective. */
export function askAria() {
  const s = useGame.getState();
  const step = getObjective(s).step;
  speak('aria', ARIA.hints[Math.min(step, ARIA.hints.length) - 1], true);
}

/** Listens to game events and makes ARIA comment on them. */
export function useNarrator() {
  useEffect(
    () =>
      useGame.subscribe((s, prev) => {
        // Briefing when entering the mansion.
        if (prev.phase === 'intro' && s.phase === 'playing') speak('aria', ARIA.briefing, true);

        // New evidence.
        for (const c of s.discovered) if (!prev.discovered.includes(c)) speak('aria', ARIA.clue[c]);

        // Contradictions & confirmed alibis.
        for (const c of s.contradictions)
          if (!prev.contradictions.includes(c)) speak('aria', ARIA.contradiction(c.split('.')[0] as SuspectId));
        for (const id of s.cleared) if (!prev.cleared.includes(id)) speak('aria', ARIA.cleared(id));

        // Accusation unlocked (replaces the objective announcement for this update).
        const unlocked = prev.discovered.length < ACCUSATION_MIN_CLUES && s.discovered.length >= ACCUSATION_MIN_CLUES;
        if (unlocked) speak('aria', ARIA.accuseReady);

        // Objective change (step 1 is covered by the briefing).
        if (!unlocked && s.phase === 'playing' && prev.phase === 'playing') {
          const a = getObjective(prev);
          const b = getObjective(s);
          if (a.step !== b.step && b.step > 2) speak('aria', ARIA.objective(b.text));
        }

        // Flavor text from inspected objects.
        const t = s.toasts[s.toasts.length - 1];
        if (t && t.kind === 'info' && !prev.toasts.some((p) => p.id === t.id)) speak('aria', t.text, true);

        // Verdict.
        if (prev.phase !== 'ended' && s.phase === 'ended' && s.accused) {
          const correct = isCorrectAccusation(s.accused);
          const { score, rank } = computeScore(correct, s.discovered, s.contradictions);
          speak('aria', correct ? ARIA.win(score, rank) : ARIA.lose(SUSPECTS[s.accused].name), true);
        }
      }),
    [],
  );
}

/** Subtitle bar with a pulsing AI orb — every spoken line is also written on screen. */
export function VoiceSubtitles() {
  const [line, setLine] = useState<{ speaker: Speaker; text: string } | null>(null);
  const panel = useGame((s) => s.panel);
  useEffect(() => onSpeech(setLine), []);
  if (!line) return null;
  // Suspect lines are already visible in the dialogue chat.
  if (line.speaker !== 'aria' && panel === 'dialogue') return null;
  const isAria = line.speaker === 'aria';
  return (
    <div className={`subtitle ${isAria ? 'subtitle-aria' : ''}`} key={line.text} role="status" aria-live="polite">
      <div className={`orb ${isAria ? '' : 'orb-suspect'}`}>
        <span />
        <span />
        <span />
      </div>
      <div>
        <div className="subtitle-name">{isAria ? `${ARIA_NAME} · IA d’enquête` : SUSPECTS[line.speaker as SuspectId].name}</div>
        <div className="subtitle-text">{line.text}</div>
      </div>
    </div>
  );
}
