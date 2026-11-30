import { getCase } from '../data/mystery';
import { endCinematic } from '../game/cinematic';
import { useGame } from '../game/store';

/** Letterbox bars + case title card during the entrance cinematic. */
export function CinematicOverlay() {
  const cinematic = useGame((s) => s.cinematic);
  const caseId = useGame((s) => s.caseId);
  const touch = useGame((s) => s.touch);
  if (!cinematic) return null;
  const c = getCase(caseId);
  return (
    <div className="cine">
      <div className="cine-bar top" />
      <div className="cine-bar bottom" />
      <div className="cine-title">
        <div className="cine-kicker">Affaire n°{c.order}</div>
        <div className="cine-name">{c.title}</div>
        <div className="cine-place">{c.location}</div>
      </div>
      <button className="cine-skip" onClick={() => endCinematic(true)}>
        Passer › <small>{touch ? 'touchez' : 'n’importe quelle touche'}</small>
      </button>
    </div>
  );
}
