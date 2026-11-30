import { initAudio, setSoundEnabled } from '../audio/sound';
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
