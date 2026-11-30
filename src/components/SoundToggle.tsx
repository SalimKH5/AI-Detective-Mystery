import { initAudio, setRainEnabled, setSoundEnabled } from '../audio/sound';
import { speak, voiceSupported } from '../audio/voice';
import { useGame } from '../game/store';

export function SoundToggle({ className = 'btn btn-ghost' }: { className?: string }) {
  const soundOn = useGame((s) => s.soundOn);
  const set = useGame((s) => s.set);
  return (
    <button
      className={className}
      aria-pressed={soundOn}
      onClick={() => {
        const next = !soundOn;
        initAudio();
        setSoundEnabled(next);
        set({ soundOn: next });
        try {
          localStorage.setItem('detective.sound', next ? 'on' : 'off');
        } catch {
          /* storage optional */
        }
      }}
    >
      {soundOn ? '🔊 Son activé' : '🔇 Son coupé'}
    </button>
  );
}

export function VoiceToggle({ className = 'btn btn-ghost' }: { className?: string }) {
  const voiceOn = useGame((s) => s.voiceOn);
  const set = useGame((s) => s.set);
  if (!voiceSupported()) return null;
  return (
    <button
      className={className}
      aria-pressed={voiceOn}
      onClick={() => {
        const next = !voiceOn;
        set({ voiceOn: next });
        try {
          localStorage.setItem('detective.voice', next ? 'on' : 'off');
        } catch {
          /* storage optional */
        }
        if (next) setTimeout(() => speak('aria', 'Voix ARIA activée. Je suis à votre écoute, inspecteur.', true), 50);
      }}
    >
      {voiceOn ? '🎙️ Voix ARIA activée' : '🎙️ Voix ARIA coupée'}
    </button>
  );
}

export function RainToggle({ className = 'btn btn-ghost' }: { className?: string }) {
  const rainOn = useGame((s) => s.rainOn);
  const set = useGame((s) => s.set);
  return (
    <button
      className={className}
      aria-pressed={rainOn}
      onClick={() => {
        const next = !rainOn;
        setRainEnabled(next);
        set({ rainOn: next });
        try {
          localStorage.setItem('detective.rain', next ? 'on' : 'off');
        } catch {
          /* storage optional */
        }
      }}
    >
      {rainOn ? '🌧️ Pluie activée' : '🌤️ Pluie coupée'}
    </button>
  );
}
