import { useEffect, useRef, useState } from 'react';
import {
  ACCUSATION_MIN_CLUES,
  CASE,
  CLUE_ORDER,
  CLUES,
  SUSPECT_ORDER,
  SUSPECTS,
  TIMELINE,
  computeScore,
  isCorrectAccusation,
  type ClueId,
  type SuspectId,
} from '../data/mystery';
import { initAudio, sfx } from '../audio/sound';
import { speak, stopVoice } from '../audio/voice';
import { ask } from '../services/api';
import { controlsApi } from '../game/registry';
import { useGame } from '../game/store';
import { ROOMS } from '../game/world';
import { Portrait } from './Portrait';
import { RainToggle, SoundToggle, VoiceToggle } from './SoundToggle';

const roomName = (id: string) => ROOMS.find((r) => r.id === id)?.name ?? id;

function closePanel() {
  sfx.close();
  const st = useGame.getState();
  if (st.panel === 'dialogue' && st.activeSuspect) stopVoice(st.activeSuspect);
  useGame.getState().set({ panel: null });
  controlsApi.lock();
}

function PanelShell({ title, eyebrow, children, wide }: { title: string; eyebrow: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="overlay panel-overlay" onMouseDown={(e) => e.target === e.currentTarget && closePanel()}>
      <div className={`glass panel ${wide ? 'panel-wide' : ''}`}>
        <header className="panel-head">
          <div>
            <div className="eyebrow">{eyebrow}</div>
            <h2>{title}</h2>
          </div>
          <button className="btn btn-ghost close" onClick={closePanel} aria-label="Fermer">
            ✕ <small>Échap</small>
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Inventory
export function InventoryPanel() {
  const discovered = useGame((s) => s.discovered);
  const asked = useGame((s) => s.asked);
  const cleared = useGame((s) => s.cleared);
  const contradictions = useGame((s) => s.contradictions);
  const set = useGame((s) => s.set);
  const [sel, setSel] = useState<ClueId | null>(discovered[discovered.length - 1] ?? null);
  const clue = sel && discovered.includes(sel) ? CLUES[sel] : null;
  const ready = discovered.length >= ACCUSATION_MIN_CLUES;

  return (
    <PanelShell title="Dossier d’enquête" eyebrow={`Affaire Blackwood · ${discovered.length}/${CLUE_ORDER.length} preuves`} wide>
      <div className="inv-layout">
        <div className="inv-feature">
          {clue ? (
            <div className="feature-card" key={clue.id}>
              <div className="feature-icon">{clue.icon}</div>
              <div className="feature-name">{clue.name}</div>
              <div className="feature-meta">
                <span className={`chip ${clue.importance === 'clé' ? 'chip-clue' : 'chip-object'}`}>{clue.importance === 'clé' ? 'Preuve clé' : 'Secondaire'}</span>
                <span className="chip chip-room">{roomName(clue.roomId)}</span>
              </div>
              <p className="doc-text">{clue.description}</p>
              <div className="feature-time">⏱ {clue.timelineRelevance}</div>
            </div>
          ) : (
            <div className="feature-card empty">
              <div className="feature-icon">🗂️</div>
              <p>Aucune preuve sélectionnée. Explorez le manoir et appuyez sur <kbd>E</kbd> devant les objets marqués d’un losange doré.</p>
            </div>
          )}
        </div>
        <div className="inv-side">
          <div className="section-label">Preuves</div>
          <div className="item-grid">
            {CLUE_ORDER.map((id) => {
              const found = discovered.includes(id);
              const c = CLUES[id];
              return (
                <button key={id} className={`item-card ${found ? '' : 'locked'} ${sel === id ? 'selected' : ''}`} disabled={!found} onClick={() => setSel(id)}>
                  <span className="item-icon">{found ? c.icon : '?'}</span>
                  <span className="item-name">{found ? c.name : 'Non découvert'}</span>
                  <span className="item-meta">{roomName(c.roomId)}</span>
                </button>
              );
            })}
          </div>
          <div className="section-label">Suspects</div>
          <div className="suspect-strip">
            {SUSPECT_ORDER.map((id) => {
              const s = SUSPECTS[id];
              const contra = contradictions.filter((c) => c.startsWith(id)).length;
              return (
                <div key={id} className="suspect-mini">
                  <Portrait id={id} size={44} />
                  <div>
                    <div className="sm-name">{s.name}</div>
                    <div className="sm-role">{s.role}</div>
                    <div className="sm-tags">
                      {asked[id].includes('alibi') ? <span className="tag">Alibi : {s.alibi}</span> : <span className="tag dim">Alibi non recueilli</span>}
                      {cleared.includes(id) && <span className="tag ok">✔ Version confirmée</span>}
                      {contra > 0 && <span className="tag warn">⚠ {contra} contradiction{contra > 1 ? 's' : ''}</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <footer className="panel-foot">
        <span className="muted">{ready ? 'Vous avez assez de preuves pour accuser. Êtes-vous sûr de vous ?' : `Encore ${ACCUSATION_MIN_CLUES - discovered.length} preuve(s) pour pouvoir accuser.`}</span>
        <button className="btn btn-primary" disabled={!ready} onClick={() => { sfx.open(); set({ panel: 'accuse' }); }}>
          ⚖️ Porter l’accusation
        </button>
      </footer>
    </PanelShell>
  );
}

// ---------------------------------------------------------------- Dialogue
const EMO_ICON: Record<string, string> = { calme: '😐', nerveux: '😰', froid: '🧊', défensif: '🛡️', troublé: '😟', 'en colère': '😠' };

export function DialoguePanel() {
  const id = useGame((s) => s.activeSuspect) as SuspectId;
  const chat = useGame((s) => s.chats[id]);
  const asked = useGame((s) => s.asked[id]);
  const discovered = useGame((s) => s.discovered);
  const aiOnline = useGame((s) => s.aiOnline);
  const [pending, setPending] = useState(false);
  const [q, setQ] = useState('');
  const scroller = useRef<HTMLDivElement>(null);
  const s = SUSPECTS[id];
  const last = [...chat].reverse().find((m) => m.role === 'suspect');

  // Suspect greets the detective out loud when the interrogation opens.
  useEffect(() => {
    const first = useGame.getState().chats[id];
    if (first.length === 1) speak(id, first[0].text, true);
  }, [id]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' });
  }, [chat.length, pending]);

  const send = async (opts: { topicId?: string; question?: string }, label: string) => {
    if (pending) return;
    const st = useGame.getState();
    st.addMessage(id, { role: 'player', text: label });
    setPending(true);
    sfx.interact();
    const reply = await ask(id, opts, st.discovered, st.chats[id], st.aiOnline);
    useGame.getState().addMessage(id, { role: 'suspect', text: reply.dialogue, emotion: reply.emotion, source: reply.source });
    speak(id, reply.dialogue, true);
    if (opts.topicId) {
      const topic = s.topics.find((t) => t.id === opts.topicId);
      useGame.getState().markAsked(id, opts.topicId);
      if (topic?.contradiction) sfx.contradiction();
    }
    setPending(false);
  };

  return (
    <PanelShell title={s.name} eyebrow={`Interrogatoire · ${s.role}`} wide>
      <div className="dlg-layout">
        <aside className="dlg-profile">
          <div className="dlg-portrait">
            <Portrait id={id} size={150} />
            <div className={`emotion emo-${last?.emotion ?? 'calme'}`}>
              {EMO_ICON[last?.emotion ?? 'calme']} {last?.emotion ?? 'calme'}
            </div>
          </div>
          <p className="muted small">{s.publicBiography}</p>
          <div className="profile-row"><span>Âge</span><b>{s.age} ans</b></div>
          <div className="profile-row"><span>Personnalité</span><b>{s.personality}</b></div>
          <div className="profile-row"><span>Mobile apparent</span><b>{s.motive}</b></div>
          <div className={`ai-badge ${aiOnline ? 'on' : ''}`}>{aiOnline ? '● Réponses reformulées par IA locale' : '○ Mode scripté (Ollama indisponible)'}</div>
        </aside>
        <section className="dlg-chat">
          <div className="chat-scroll" ref={scroller}>
            {chat.map((m, i) => (
              <div key={i} className={`msg msg-${m.role}`}>
                {m.role === 'suspect' && <Portrait id={id} size={30} />}
                <div className="bubble">
                  <div className="bubble-name">{m.role === 'player' ? 'Det. Alex Morgan' : s.name.split(' ')[0]}</div>
                  {m.text}
                  {m.source === 'ai' && <span className="src">IA</span>}
                </div>
              </div>
            ))}
            {pending && (
              <div className="msg msg-suspect">
                <Portrait id={id} size={30} />
                <div className="bubble typing"><span /><span /><span /></div>
              </div>
            )}
          </div>
          <div className="section-label">Questions</div>
          <div className="topics">
            {s.topics.map((t) => {
              const lockedClue = t.requiresClue && !discovered.includes(t.requiresClue) ? CLUES[t.requiresClue] : null;
              if (lockedClue) {
                return (
                  <button key={t.id} className="topic locked" disabled title={`Nécessite : ${lockedClue.name}`}>
                    🔒 Preuve requise : {lockedClue.name}
                  </button>
                );
              }
              const done = asked.includes(t.id);
              return (
                <button key={t.id} className={`topic ${t.requiresClue ? 'confront' : ''} ${done ? 'done' : ''}`} disabled={pending} onClick={() => send({ topicId: t.id }, t.label)}>
                  {t.requiresClue ? '⚡ ' : ''}
                  {t.label}
                  {done && ' ✓'}
                </button>
              );
            })}
          </div>
          {aiOnline && (
            <form
              className="free-q"
              onSubmit={(e) => {
                e.preventDefault();
                const text = q.trim();
                if (!text) return;
                setQ('');
                send({ question: text }, text);
              }}
            >
              <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={200} placeholder="Posez votre propre question… (IA locale)" disabled={pending} />
              <button className="btn btn-primary" disabled={pending || !q.trim()}>
                Demander
              </button>
            </form>
          )}
        </section>
      </div>
    </PanelShell>
  );
}

// ---------------------------------------------------------------- Accusation
export function AccusePanel() {
  const [sel, setSel] = useState<SuspectId | null>(null);
  const [confirm, setConfirm] = useState(false);
  const contradictions = useGame((s) => s.contradictions);
  const cleared = useGame((s) => s.cleared);
  const accuse = useGame((s) => s.accuse);
  return (
    <PanelShell title="Qui a tué Edward Blackwood ?" eyebrow="Accusation finale — une seule chance" wide>
      <div className="accuse-arc">
        {SUSPECT_ORDER.map((id, i) => {
          const s = SUSPECTS[id];
          const contra = contradictions.filter((c) => c.startsWith(id)).length;
          return (
            <button key={id} className={`accuse-card ${sel === id ? 'selected' : ''} pos-${i}`} onClick={() => { setSel(id); setConfirm(false); sfx.interact(); }}>
              <Portrait id={id} size={120} />
              <div className="ac-name">{s.name}</div>
              <div className="ac-role">{s.role}</div>
              <div className="ac-motive">Mobile : {s.motive}</div>
              <div className="sm-tags center">
                {cleared.includes(id) && <span className="tag ok">✔ Version confirmée</span>}
                {contra > 0 && <span className="tag warn">⚠ {contra} contradiction{contra > 1 ? 's' : ''}</span>}
              </div>
            </button>
          );
        })}
      </div>
      <footer className="panel-foot">
        <span className="muted">{sel ? (confirm ? 'Cette décision est définitive.' : `Vous accusez ${SUSPECTS[sel].name}.`) : 'Sélectionnez un suspect.'}</span>
        {!confirm ? (
          <button className="btn btn-primary" disabled={!sel} onClick={() => setConfirm(true)}>
            Accuser {sel ? SUSPECTS[sel].name.split(' ')[0] : ''}
          </button>
        ) : (
          <button
            className="btn btn-danger"
            onClick={() => {
              if (!sel) return;
              (isCorrectAccusation(sel) ? sfx.win : sfx.lose)();
              accuse(sel);
            }}
          >
            ⚖️ Je confirme mon accusation
          </button>
        )}
      </footer>
    </PanelShell>
  );
}

// ---------------------------------------------------------------- Ending
export function EndingScreen() {
  const accused = useGame((s) => s.accused) as SuspectId;
  const discovered = useGame((s) => s.discovered);
  const contradictions = useGame((s) => s.contradictions);
  const replay = useGame((s) => s.replay);
  const set = useGame((s) => s.set);
  const correct = isCorrectAccusation(accused);
  const { score, rank } = computeScore(correct, discovered, contradictions);
  const culprit = SUSPECTS[CASE.culpritId];
  const keyClues = CLUE_ORDER.filter((c) => CLUES[c].importance === 'clé');
  const missed = CLUE_ORDER.filter((c) => !discovered.includes(c));

  return (
    <div className="overlay end-overlay">
      <div className="glass end-card">
        <div className={`verdict ${correct ? 'win' : 'lose'}`}>
          <div className="eyebrow">{correct ? 'Affaire résolue' : 'Erreur judiciaire'}</div>
          <h1>{correct ? `${culprit.name} est arrêtée.` : `${SUSPECTS[accused].name} était innocent${accused === 'thomas' ? '' : 'e'}.`}</h1>
          <p className="lead">
            {correct
              ? 'Confrontée au journal des badges et à son parapluie trempé, Eleanor craque. Elle avoue avoir frappé Edward pour l’empêcher de la dénoncer.'
              : `Pendant que vous arrêtiez la mauvaise personne, ${culprit.name} quittait discrètement le pays. Le vrai coupable court toujours.`}
          </p>
        </div>
        <div className="end-grid">
          <section>
            <div className="section-label">Ce qui s’est vraiment passé</div>
            <p className="doc-text">{CASE.explanation}</p>
            <div className="section-label">Chronologie</div>
            <ol className="timeline">
              {TIMELINE.map((e) => (
                <li key={e.time} className={e.time === CASE.murderTime ? 'crime' : ''}>
                  <b>{e.time}</b> {e.text}
                </li>
              ))}
            </ol>
          </section>
          <section>
            <div className="score-ring" style={{ ['--p' as string]: score }}>
              <div>
                <div className="score-val">{score}</div>
                <div className="score-lbl">/ 100</div>
              </div>
            </div>
            <div className="rank">{rank}</div>
            <div className="section-label">Preuves qui désignaient le coupable</div>
            <ul className="evidence-list">
              {keyClues.map((c) => (
                <li key={c} className={discovered.includes(c) ? 'ok' : 'miss'}>
                  {discovered.includes(c) ? '✔' : '✘'} {CLUES[c].icon} {CLUES[c].name}
                </li>
              ))}
            </ul>
            <div className="muted small">
              {missed.length ? `Preuves manquées : ${missed.map((c) => CLUES[c].name).join(', ')}.` : 'Aucune preuve manquée.'} · Contradictions relevées : {contradictions.length}
            </div>
            <div className="end-actions">
              <button className="btn btn-primary" onClick={() => { initAudio(); replay(); }}>
                ↺ Rejouer l’enquête
              </button>
              <button className="btn" onClick={() => { replay(); set({ phase: 'title' }); }}>
                Écran titre
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Title & intro
export function TitleScreen() {
  const set = useGame((s) => s.set);
  const aiOnline = useGame((s) => s.aiOnline);
  const aiModel = useGame((s) => s.aiModel);
  const kokoroOnline = useGame((s) => s.kokoroOnline);
  return (
    <div className="overlay title-overlay">
      <div className="title-wrap">
        <div className="title-badge">🕵️ Une enquête de l’inspecteur Alex Morgan</div>
        <h1 className="game-title">
          AI Detective
          <span>La Dernière Nuit</span>
        </h1>
        <p className="premise">{CASE.introduction}</p>
        <p className="instruction">Fouillez le manoir, interrogez les trois suspects et démasquez l’assassin.</p>
        <div className="title-actions">
          <button
            className="btn btn-primary btn-lg"
            onClick={() => {
              initAudio();
              sfx.open();
              set({ phase: 'intro' });
            }}
          >
            Commencer l’enquête
          </button>
          <SoundToggle />
          <VoiceToggle />
          <RainToggle />
        </div>
        <div className="title-meta">
          <span className={`ai-badge ${aiOnline ? 'on' : ''}`}>{aiOnline ? `● IA locale : ${aiModel}` : '○ Dialogues scriptés (IA locale non détectée)'}</span>
          <span className={`ai-badge ${kokoroOnline ? 'on' : ''}`}>{kokoroOnline ? '● Voix ARIA : Kokoro TTS' : '○ Voix ARIA : navigateur'}</span>
          <span className="muted">≈ 5 minutes · clavier + souris</span>
        </div>
      </div>
    </div>
  );
}

export function IntroScreen() {
  const set = useGame((s) => s.set);
  return (
    <div className="overlay intro-overlay">
      <div className="glass intro-card">
        <div className="eyebrow">Rapport de police · 23h12</div>
        <h2>Manoir Blackwood</h2>
        <div className="report">
          <p><b>Victime :</b> {CASE.victim}.</p>
          <p><b>Lieu :</b> son bureau, aile nord-ouest. Frappé avec une statuette en bronze.</p>
          <p><b>Présents :</b> Victoria Blackwood (épouse), Thomas Reed (sécurité), Eleanor Hayes (assistante, revenue à l’appel de la police).</p>
          <p><b>Votre mission :</b> établir l’heure du crime, vérifier chaque alibi, puis accuser le coupable. Vous n’aurez qu’une chance.</p>
        </div>
        <div className="intro-controls">
          <div><kbd>WASD</kbd><span>Se déplacer</span></div>
          <div><kbd>Souris</kbd><span>Regarder</span></div>
          <div><kbd>E</kbd><span>Examiner / parler</span></div>
          <div><kbd>I</kbd><span>Dossier &amp; accusation</span></div>
          <div><kbd>H</kbd><span>Aide d’ARIA</span></div>
          <div><kbd>Échap</kbd><span>Pause</span></div>
        </div>
        <button
          className="btn btn-primary btn-lg"
          onClick={() => {
            initAudio();
            set({ phase: 'playing', panel: null });
            controlsApi.lock();
          }}
        >
          Entrer dans le manoir
        </button>
        <p className="muted small">Astuce : les objets importants sont signalés par un losange doré.</p>
      </div>
    </div>
  );
}
