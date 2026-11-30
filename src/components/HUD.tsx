import { useEffect, useRef, useState } from 'react';
import { getCase } from '../data/mystery';
import { sfx } from '../audio/sound';
import { getObjective } from '../game/objectives';
import { controlsApi, player } from '../game/registry';
import { activeCase, useGame } from '../game/store';
import { interactablesFor, ROOMS, roomAt, SLOTS } from '../game/world';
import { RainToggle, SoundToggle, VoiceToggle } from './SoundToggle';
import { askAria } from './Narrator';

const TYPE_LABEL = { clue: 'Indice', suspect: 'Suspect', door: 'Porte', object: 'Objet' } as const;

/** Reusable contextual tooltip driven by the targeted interactable's metadata. */
export function InteractionTooltip() {
  const targetId = useGame((s) => s.targetId);
  const discovered = useGame((s) => s.discovered);
  const caseId = useGame((s) => s.caseId);
  const touch = useGame((s) => s.touch);
  const it = targetId ? interactablesFor(getCase(caseId))[targetId] : null;
  if (!it) return null;
  const collected = it.clueId && discovered.includes(it.clueId);
  return (
    <div className="tooltip" key={it.id} role="status">
      <div className="tooltip-head">
        <span className={`chip chip-${it.type}`}>{collected ? 'Déjà relevé' : TYPE_LABEL[it.type]}</span>
        <span className="tooltip-title">{it.title}</span>
      </div>
      <p className="tooltip-desc">{it.description}</p>
      <div className="tooltip-key">
        {touch ? <span>Touchez 🔎 pour {it.interactionLabel}</span> : <><kbd>E</kbd> <span>ou clic pour {it.interactionLabel}</span></>}
      </div>
    </div>
  );
}

function Objective() {
  const discovered = useGame((s) => s.discovered);
  const asked = useGame((s) => s.asked);
  const contradictions = useGame((s) => s.contradictions);
  const caseId = useGame((s) => s.caseId);
  const o = getObjective(getCase(caseId), { discovered, asked, contradictions });
  return (
    <div className="objective glass" key={o.step}>
      <div className="eyebrow">Objectif actuel</div>
      <div className="objective-text">{o.text}</div>
    </div>
  );
}

function Counter() {
  const discovered = useGame((s) => s.discovered);
  const contradictions = useGame((s) => s.contradictions);
  const aiOnline = useGame((s) => s.aiOnline);
  const c = getCase(useGame((s) => s.caseId));
  const ready = discovered.length >= c.accusationMinClues;
  return (
    <div className="counter glass">
      <div className="counter-row">
        <span className="counter-icon">🔎</span>
        <div>
          <div className="eyebrow">Preuves</div>
          <div className="counter-val">
            {discovered.length}
            <small>/{c.clues.length}</small>
          </div>
        </div>
        <div className="pips">
          {c.clues.map((x) => (
            <span key={x.id} className={discovered.includes(x.id) ? 'pip on' : 'pip'} />
          ))}
        </div>
      </div>
      <div className="counter-sub">
        <span>⚠️ {contradictions.length} contradiction{contradictions.length > 1 ? 's' : ''}</span>
        <span className={ready ? 'ready' : ''}>{ready ? '⚖️ Accusation possible' : `⚖️ ${c.accusationMinClues - discovered.length} preuve(s) avant accusation`}</span>
      </div>
      <div className={`ai-badge ${aiOnline ? 'on' : ''}`} title={aiOnline ? 'Dialogues reformulés par Ollama' : 'Ollama indisponible : dialogues scriptés'}>
        {aiOnline ? '● IA locale active' : '○ Mode scripté (sans IA)'}
      </div>
    </div>
  );
}

function Toasts() {
  const toasts = useGame((s) => s.toasts);
  const dismiss = useGame((s) => s.dismissToast);
  return (
    <div className="toasts">
      {toasts.map((t) => (
        <div key={t.id} className={`toast glass toast-${t.kind}`} onClick={() => dismiss(t.id)}>
          <span className="toast-icon">{t.icon}</span>
          <div>
            <div className="toast-title">{t.title}</div>
            <div className="toast-text">{t.text}</div>
          </div>
        </div>
      ))}
    </div>
  );
}


function Minimap() {
  const ref = useRef<HTMLCanvasElement>(null);
  const roomLabel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const c = ref.current!.getContext('2d')!;
    const S = 150;
    const toPx = (x: number, z: number) => [((x + 10) / 20) * (S - 20) + 10, ((z + 10) / 20) * (S - 20) + 10];
    const draw = () => {
      const { discovered } = useGame.getState();
      c.clearRect(0, 0, S, S);
      for (const r of ROOMS) {
        const [x0, y0] = toPx(r.x[0], r.z[0]);
        const [x1, y1] = toPx(r.x[1], r.z[1]);
        const here = roomAt(player.x, player.z) === r.id;
        c.fillStyle = here ? 'rgba(200,155,85,0.22)' : 'rgba(52,73,94,0.35)';
        c.strokeStyle = 'rgba(232,227,216,0.35)';
        c.lineWidth = 1;
        c.fillRect(x0 + 1, y0 + 1, x1 - x0 - 2, y1 - y0 - 2);
        c.strokeRect(x0 + 1, y0 + 1, x1 - x0 - 2, y1 - y0 - 2);
        c.fillStyle = 'rgba(232,227,216,0.55)';
        c.font = '9px Inter, sans-serif';
        c.textAlign = 'center';
        c.fillText(r.name.split(' ')[0], (x0 + x1) / 2, y0 + 14);
      }
      // doorways
      c.fillStyle = '#101216';
      for (const [x, z] of [[-5, 0], [5, 0], [0, -5], [0, 5]]) {
        const [px, py] = toPx(x, z);
        c.fillRect(px - 5, py - 5, 10, 10);
      }
      // suspects
      for (const sus of activeCase().suspects) {
        const [px, py] = toPx(SLOTS[sus.slot][0], SLOTS[sus.slot][1]);
        c.fillStyle = '#9fb7d0';
        c.beginPath();
        c.arc(px, py, 3.2, 0, Math.PI * 2);
        c.fill();
      }
      // player arrow
      const [px, py] = toPx(player.x, player.z);
      c.save();
      c.translate(px, py);
      c.rotate(-player.yaw + Math.PI);
      c.fillStyle = '#C89B55';
      c.beginPath();
      c.moveTo(0, -7);
      c.lineTo(5, 5);
      c.lineTo(0, 2);
      c.lineTo(-5, 5);
      c.closePath();
      c.fill();
      c.restore();
      const room = ROOMS.find((r) => r.id === roomAt(player.x, player.z));
      if (roomLabel.current) roomLabel.current.textContent = `${room?.name ?? ''} · ${discovered.length}/${activeCase().clues.length}`;
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="minimap glass">
      <canvas ref={ref} width={150} height={150} />
      <div className="minimap-label" ref={roomLabel} />
    </div>
  );
}

function PauseOverlay() {
  const s = useGame();
  if (s.locked || s.panel || s.phase !== 'playing') return null;
  const ready = s.discovered.length >= activeCase().accusationMinClues;
  return (
    <div className="overlay pause-overlay">
      <div className="glass pause-card">
        <div className="eyebrow">Enquête en pause</div>
        <h2>Manoir Blackwood</h2>
        <button className="btn btn-primary" onClick={() => controlsApi.lock()}>
          ▶ Reprendre l’enquête
        </button>
        <div className="pause-grid">
          <button className="btn" onClick={() => { sfx.open(); s.set({ panel: 'inventory' }); }}>
            🗂️ Dossier &amp; preuves
          </button>
          <button className="btn" disabled={!ready} onClick={() => { sfx.open(); s.set({ panel: 'accuse' }); }}>
            ⚖️ Accuser
          </button>
          <SoundToggle className="btn" />
          <VoiceToggle className="btn" />
          <RainToggle className="btn" />
          <button className="btn" onClick={askAria}>
            🤖 Demander à ARIA
          </button>
          <button className="btn" onClick={() => s.replay()}>
            ↺ Recommencer
          </button>
        </div>
        <div className="controls-hint">
          <span><kbd>WASD</kbd> se déplacer</span>
          <span><kbd>Souris</kbd> regarder</span>
          <span><kbd>E</kbd> interagir</span>
          <span><kbd>I</kbd> dossier</span>
          <span><kbd>Maj</kbd> courir</span>
          <span><kbd>H</kbd> aide d’ARIA</span>
          <span><kbd>Échap</kbd> pause</span>
        </div>
      </div>
    </div>
  );
}

const ROOM_SUB: Record<string, string> = {
  hall: 'Rez-de-chaussée · Entrée principale',
  living: 'Aile ouest · Pièce de réception',
  office: 'Aile nord-ouest · Bureau privé',
  security: 'Aile nord-est · Accès restreint',
};

/** Room name slides in when the player walks into a new room. */
function RoomBanner() {
  const [room, setRoom] = useState<{ id: string; n: number } | null>(null);
  useEffect(() => {
    let last: string | null = null;
    let n = 0;
    const timer = setInterval(() => {
      const r = roomAt(player.x, player.z);
      if (r && r !== last) {
        last = r;
        n++;
        setRoom({ id: r, n });
        sfx.room();
      }
    }, 200);
    return () => clearInterval(timer);
  }, []);
  if (!room) return null;
  const r = ROOMS.find((x) => x.id === room.id)!;
  return (
    <div className="room-banner" key={room.n}>
      <div className="rb-line" />
      <div className="rb-name">{r.name}</div>
      <div className="rb-sub">{ROOM_SUB[r.id]}</div>
      <div className="rb-line" />
    </div>
  );
}

/** Evidence card that pops in the middle of the screen and flies into the evidence counter. */
function PickupFlyer() {
  const discovered = useGame((s) => s.discovered);
  const caseId = useGame((s) => s.caseId);
  const last = discovered[discovered.length - 1];
  if (!last) return null;
  const clue = getCase(caseId).clues.find((x) => x.id === last);
  if (!clue) return null;
  return (
    <div className="flyer" key={last}>
      <div className="flyer-card">
        <div className="flyer-glow" />
        <div className="flyer-icon">{clue.icon}</div>
        <div className="flyer-label">Nouvelle preuve</div>
        <div className="flyer-name">{clue.name}</div>
      </div>
    </div>
  );
}

function Flash() {
  const flash = useGame((s) => s.flash);
  return flash ? <div className="flash" key={flash} /> : null;
}

export function HUD() {
  const phase = useGame((s) => s.phase);
  const locked = useGame((s) => s.locked);
  const cinematic = useGame((s) => s.cinematic);
  if (phase !== 'playing' || cinematic) return null;
  return (
    <>
      <Flash />
      <RoomBanner />
      <PickupFlyer />
      <div className="hud-top">
        <Objective />
        <div className="hud-right">
          <Counter />
          <Minimap />
        </div>
      </div>
      {locked && <div className="crosshair" />}
      <InteractionTooltip />
      <Toasts />
      <div className="hud-bottom-left">
        <kbd>I</kbd> Dossier · <kbd>H</kbd> ARIA · <kbd>Échap</kbd> Pause · <kbd>Maj</kbd> Courir
      </div>
      <PauseOverlay />
    </>
  );
}
