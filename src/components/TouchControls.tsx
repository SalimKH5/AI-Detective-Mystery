// On-screen controls for phones and tablets:
//  - left half: floating virtual joystick (walk)
//  - right half: drag to look around
//  - buttons: examine/talk (when something is targeted), case file, ARIA hint, pause
import { useRef, useState } from 'react';
import { getCase } from '../data/mystery';
import { sfx } from '../audio/sound';
import { interact } from '../game/Player';
import { controlsApi, touchInput } from '../game/registry';
import { useGame } from '../game/store';
import { interactablesFor } from '../game/world';
import { askAria } from './Narrator';

const RADIUS = 55;

export function TouchControls() {
  const phase = useGame((s) => s.phase);
  const panel = useGame((s) => s.panel);
  const locked = useGame((s) => s.locked);
  const targetId = useGame((s) => s.targetId);
  const caseId = useGame((s) => s.caseId);
  const set = useGame((s) => s.set);
  const [stick, setStick] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const stickId = useRef<number | null>(null);
  const look = useRef<{ id: number; x: number; y: number } | null>(null);

  const cinematic = useGame((s) => s.cinematic);
  if (phase !== 'playing' || panel || !locked || cinematic) return null;
  const target = targetId ? interactablesFor(getCase(caseId))[targetId] : null;

  const onDown = (e: React.PointerEvent) => {
    const leftSide = e.clientX < window.innerWidth * 0.45;
    if (leftSide && stickId.current === null) {
      stickId.current = e.pointerId;
      setStick({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
    } else if (!leftSide && !look.current) {
      look.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    }
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (e.pointerId === stickId.current && stick) {
      let dx = e.clientX - stick.x;
      let dy = e.clientY - stick.y;
      const len = Math.hypot(dx, dy);
      if (len > RADIUS) {
        dx = (dx / len) * RADIUS;
        dy = (dy / len) * RADIUS;
      }
      touchInput.mx = dx / RADIUS;
      touchInput.my = dy / RADIUS;
      setStick({ ...stick, dx, dy });
    } else if (look.current && e.pointerId === look.current.id) {
      touchInput.lookDX += e.clientX - look.current.x;
      touchInput.lookDY += e.clientY - look.current.y;
      look.current.x = e.clientX;
      look.current.y = e.clientY;
    }
  };
  const onUp = (e: React.PointerEvent) => {
    if (e.pointerId === stickId.current) {
      stickId.current = null;
      touchInput.mx = 0;
      touchInput.my = 0;
      setStick(null);
    }
    if (look.current && e.pointerId === look.current.id) look.current = null;
  };

  return (
    <div className="touch-layer" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      {stick ? (
        <div className="stick-base" style={{ left: stick.x - 70, top: stick.y - 70 }}>
          <div className="stick-knob" style={{ transform: `translate(${stick.dx}px, ${stick.dy}px)` }} />
        </div>
      ) : (
        <div className="stick-hint">
          <div className="stick-base ghost">
            <div className="stick-knob" />
          </div>
          <span>Glissez pour marcher</span>
        </div>
      )}
      <div className="look-hint">Glissez pour regarder</div>

      <div className="touch-buttons" onPointerDown={(e) => e.stopPropagation()}>
        <button className="tbtn tbtn-small" aria-label="Pause" onClick={() => controlsApi.unlock()}>
          ⏸
        </button>
        <button className="tbtn tbtn-small" aria-label="Aide d’ARIA" onClick={askAria}>
          🤖
        </button>
        <button
          className="tbtn tbtn-small"
          aria-label="Dossier"
          onClick={() => {
            sfx.open();
            set({ panel: 'inventory' });
          }}
        >
          🗂️
        </button>
        <button className={`tbtn tbtn-action ${target ? 'ready' : ''}`} disabled={!target} aria-label="Examiner" onClick={() => interact()}>
          <span className="tbtn-icon">{target?.type === 'suspect' ? '💬' : '🔎'}</span>
          <span className="tbtn-label">{target ? target.interactionLabel : 'Visez un objet'}</span>
        </button>
      </div>
    </div>
  );
}
