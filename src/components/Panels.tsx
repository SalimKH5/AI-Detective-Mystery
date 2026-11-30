import { useEffect, useRef, useState } from 'react';
import { CASES, computeScore, firstName, getCase, isCorrectAccusation, type Clue, type ClueId, type SuspectId } from '../data/mystery';
import { initAudio, sfx } from '../audio/sound';
import { speak, stopVoice } from '../audio/voice';
import { ask } from '../services/api';
import { controlsApi } from '../game/registry';
import { startCinematic } from '../game/cinematic';
import { isUnlocked, useGame } from '../game/store';
import { ROOMS } from '../game/world';
import { Portrait } from './Portrait';
import { RainToggle, SoundToggle, VoiceToggle } from './SoundToggle';

const roomOf = (clue: Clue) => ROOMS.find((r) => r.id === clue.spot.split('-')[0])?.name ?? '';
const useCase = () => getCase(useGame((s) => s.caseId));
const STARS = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);

function closePanel() {
  sfx.close();
  const st = useGame.getState();
  if (st.panel === 'dialogue' && st.activeSuspect) stopVoice(st.activeSuspect);
  useGame.getState().set({ panel: null });
  controlsApi.lock();
}

function PanelShell({
  title,
  eyebrow,
  children,
  wide,
  dock,
}: {
  title: string;
  eyebrow: string;
  children: React.ReactNode;
  wide?: boolean;
  dock?: boolean;
}) {
  return (
    <div className={`overlay panel-overlay ${dock ? 'dock' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && closePanel()}>
      <div className={`glass panel ${wide ? 'panel-wide' : ''} ${dock ? 'panel-dock' : ''}`}>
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
  const c = useCase();
  const discovered = useGame((s) => s.discovered);
  const asked = useGame((s) => s.asked);
  const cleared = useGame((s) => s.cleared);
  const contradictions = useGame((s) => s.contradictions);
  const set = useGame((s) => s.set);
  const [sel, setSel] = useState<ClueId | null>(discovered[discovered.length - 1] ?? null);
  const clue = sel && discovered.includes(sel) ? c.clues.find((x) => x.id === sel) : null;
  const ready = discovered.length >= c.accusationMinClues;

  return (
    <PanelShell title="Dossier d’enquête" eyebrow={`${c.title} · ${discovered.length}/${c.clues.length} preuves`} wide>
      <div className="inv-layout">
        <div className="inv-feature">
          {clue ? (
            <div className="feature-card" key={clue.id}>
              <div className="feature-icon">{clue.icon}</div>
              <div className="feature-name">{clue.name}</div>
              <div className="feature-meta">
                <span className={`chip ${clue.importance === 'clé' ? 'chip-clue' : 'chip-object'}`}>{clue.importance === 'clé' ? 'Preuve clé' : 'Secondaire'}</span>
                <span className="chip chip-room">{roomOf(clue)}</span>
              </div>
              <p className="doc-text">{clue.description}</p>
              <div className="feature-time">⏱ {clue.timelineRelevance}</div>
            </div>
          ) : (
            <div className="feature-card empty">
              <div className="feature-icon">🗂️</div>
              <p>Aucune preuve sélectionnée. Explorez le manoir et examinez les objets marqués d’un losange doré.</p>
            </div>
          )}
        </div>
        <div className="inv-side">
          <div className="section-label">Preuves</div>
          <div className="item-grid" style={{ gridTemplateColumns: `repeat(${Math.min(c.clues.length, 6)}, 1fr)` }}>
            {c.clues.map((x) => {
              const found = discovered.includes(x.id);
              return (
                <button key={x.id} className={`item-card ${found ? '' : 'locked'} ${sel === x.id ? 'selected' : ''}`} disabled={!found} onClick={() => setSel(x.id)}>
                  <span className="item-icon">{found ? x.icon : '?'}</span>
                  <span className="item-name">{found ? x.name : 'Non découvert'}</span>
                  <span className="item-meta">{roomOf(x)}</span>
                </button>
              );
            })}
          </div>
          <div className="section-label">Suspects</div>
          <div className="suspect-strip">
            {c.suspects.map((s) => {
              const contra = contradictions.filter((k) => k.startsWith(s.id + '.')).length;
              return (
                <div key={s.id} className="suspect-mini">
                  <Portrait suspect={s} size={44} />
                  <div>
                    <div className="sm-name">{s.name}</div>
                    <div className="sm-role">{s.role}</div>
                    <div className="sm-tags">
                      {(asked[s.id] || []).includes('alibi') ? <span className="tag">Alibi : {s.alibi}</span> : <span className="tag dim">Alibi non recueilli</span>}
                      {cleared.includes(s.id) && <span className="tag ok">✔ Version confirmée</span>}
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
        <span className="muted">
          {ready ? 'Vous avez assez de preuves pour accuser. Êtes-vous sûr de vous ?' : `Encore ${c.accusationMinClues - discovered.length} preuve(s) pour pouvoir accuser.`}
        </span>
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
  const c = useCase();
  const id = useGame((s) => s.activeSuspect) as SuspectId;
  const chat = useGame((s) => s.chats[id]) || [];
  const asked = useGame((s) => s.asked[id]) || [];
  const discovered = useGame((s) => s.discovered);
  const aiOnline = useGame((s) => s.aiOnline);
  const [pending, setPending] = useState(false);
  const [q, setQ] = useState('');
  const scroller = useRef<HTMLDivElement>(null);
  const s = c.suspects.find((x) => x.id === id)!;
  const last = [...chat].reverse().find((m) => m.role === 'suspect');

  // Suspect greets the detective out loud when the interrogation opens.
  useEffect(() => {
    const first = useGame.getState().chats[id] || [];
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
    const reply = await ask(c.id, id, opts, st.discovered, st.chats[id] || [], st.aiOnline);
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
    <PanelShell title={s.name} eyebrow={`Interrogatoire · ${s.role}`} wide dock>
      <div className="dlg-layout">
        <aside className="dlg-profile">
          <div className="dlg-portrait">
            <Portrait suspect={s} size={150} />
            <div className={`emotion emo-${last?.emotion ?? 'calme'}`}>
              {EMO_ICON[last?.emotion ?? 'calme']} {last?.emotion ?? 'calme'}
            </div>
          </div>
          <p className="muted small">{s.publicBiography}</p>
          <div className="profile-row"><span>Âge</span><b>{s.age} ans</b></div>
          <div className="profile-row"><span>Personnalité</span><b>{s.personality}</b></div>
          <div className="profile-row"><span>Mobile apparent</span><b>{s.motive}</b></div>
          <div className={`ai-badge ${aiOnline ? 'on' : ''}`}>{aiOnline ? '● Réponses reformulées par IA locale' : '○ Mode scripté (IA indisponible)'}</div>
        </aside>
        <section className="dlg-chat">
          <div className="chat-scroll" ref={scroller}>
            {chat.map((m, i) => (
              <div key={i} className={`msg msg-${m.role}`}>
                {m.role === 'suspect' && <Portrait suspect={s} size={30} />}
                <div className="bubble">
                  <div className="bubble-name">{m.role === 'player' ? 'Det. Alex Morgan' : firstName(s)}</div>
                  {m.text}
                  {m.source === 'ai' && <span className="src">IA</span>}
                </div>
              </div>
            ))}
            {pending && (
              <div className="msg msg-suspect">
                <Portrait suspect={s} size={30} />
                <div className="bubble typing"><span /><span /><span /></div>
              </div>
            )}
          </div>
          <div className="section-label">Questions</div>
          <div className="topics">
            {s.topics.map((t) => {
              const lockedClue = t.requiresClue && !discovered.includes(t.requiresClue) ? c.clues.find((x) => x.id === t.requiresClue) : null;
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
              <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={200} placeholder="Posez votre propre question… (IA)" disabled={pending} />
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
  const c = useCase();
  const [sel, setSel] = useState<SuspectId | null>(null);
  const [confirm, setConfirm] = useState(false);
  const contradictions = useGame((s) => s.contradictions);
  const cleared = useGame((s) => s.cleared);
  const accuse = useGame((s) => s.accuse);
  const selected = c.suspects.find((x) => x.id === sel);
  return (
    <PanelShell title={`Qui a tué ${c.victim.split(',')[0]} ?`} eyebrow="Accusation finale — une seule chance" wide>
      <div className="accuse-arc">
        {c.suspects.map((s, i) => {
          const contra = contradictions.filter((k) => k.startsWith(s.id + '.')).length;
          return (
            <button key={s.id} className={`accuse-card ${sel === s.id ? 'selected' : ''} pos-${i}`} onClick={() => { setSel(s.id); setConfirm(false); sfx.interact(); }}>
              <Portrait suspect={s} size={120} />
              <div className="ac-name">{s.name}</div>
              <div className="ac-role">{s.role}</div>
              <div className="ac-motive">Mobile : {s.motive}</div>
              <div className="sm-tags center">
                {cleared.includes(s.id) && <span className="tag ok">✔ Version confirmée</span>}
                {contra > 0 && <span className="tag warn">⚠ {contra} contradiction{contra > 1 ? 's' : ''}</span>}
              </div>
            </button>
          );
        })}
      </div>
      <footer className="panel-foot">
        <span className="muted">{selected ? (confirm ? 'Cette décision est définitive.' : `Vous accusez ${selected.name}.`) : 'Sélectionnez un suspect.'}</span>
        {!confirm ? (
          <button className="btn btn-primary" disabled={!sel} onClick={() => setConfirm(true)}>
            Accuser {selected ? firstName(selected) : ''}
          </button>
        ) : (
          <button
            className="btn btn-danger"
            onClick={() => {
              if (!sel) return;
              (isCorrectAccusation(c, sel) ? sfx.win : sfx.lose)();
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
  const c = useCase();
  const accused = useGame((s) => s.accused) as SuspectId;
  const discovered = useGame((s) => s.discovered);
  const contradictions = useGame((s) => s.contradictions);
  const replay = useGame((s) => s.replay);
  const startCase = useGame((s) => s.startCase);
  const set = useGame((s) => s.set);
  const correct = isCorrectAccusation(c, accused);
  const { score, rank } = computeScore(c, correct, discovered, contradictions);
  const culprit = c.suspects.find((x) => x.id === c.culpritId)!;
  const accusedS = c.suspects.find((x) => x.id === accused)!;
  const keyClues = c.clues.filter((x) => x.importance === 'clé');
  const missed = c.clues.filter((x) => !discovered.includes(x.id));
  const next = CASES[CASES.findIndex((x) => x.id === c.id) + 1];

  return (
    <div className="overlay end-overlay">
      <div className="glass end-card">
        <div className={`verdict ${correct ? 'win' : 'lose'}`}>
          <div className="eyebrow">{correct ? `Affaire résolue · ${c.title}` : `Erreur judiciaire · ${c.title}`}</div>
          <h1>
            {correct
              ? `${culprit.name} est arrêté${culprit.look.female ? 'e' : ''}.`
              : `${accusedS.name} était innocent${accusedS.look.female ? 'e' : ''}.`}
          </h1>
          <p className="lead">{correct ? c.ending.win : c.ending.lose}</p>
        </div>
        <div className="end-grid">
          <section>
            <div className="section-label">Ce qui s’est vraiment passé</div>
            <p className="doc-text">{c.explanation}</p>
            <div className="section-label">Chronologie</div>
            <ol className="timeline">
              {c.timeline.map((e) => (
                <li key={e.time} className={e.time === c.murderTime ? 'crime' : ''}>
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
              {keyClues.map((x) => (
                <li key={x.id} className={discovered.includes(x.id) ? 'ok' : 'miss'}>
                  {discovered.includes(x.id) ? '✔' : '✘'} {x.icon} {x.name}
                </li>
              ))}
            </ul>
            <div className="muted small">
              {missed.length ? `Preuves manquées : ${missed.map((x) => x.name).join(', ')}.` : 'Aucune preuve manquée.'} · Contradictions relevées : {contradictions.length}
            </div>
            <div className="end-actions">
              {correct && next && (
                <button className="btn btn-primary" onClick={() => { initAudio(); startCase(next.id); }}>
                  ▶ Affaire suivante : {next.title}
                </button>
              )}
              <button className={`btn ${correct && next ? '' : 'btn-primary'}`} onClick={() => { initAudio(); replay(); }}>
                ↺ Rejouer l’enquête
              </button>
              <button className="btn" onClick={() => set({ phase: 'cases' })}>
                🗂️ Choix de l’affaire
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Title, case select & intro
export function TitleScreen() {
  const set = useGame((s) => s.set);
  const aiOnline = useGame((s) => s.aiOnline);
  const aiModel = useGame((s) => s.aiModel);
  const kokoroOnline = useGame((s) => s.kokoroOnline);
  const touch = useGame((s) => s.touch);
  return (
    <div className="overlay title-overlay">
      <div className="title-wrap">
        <div className="title-badge">🕵️ Les enquêtes de l’inspecteur Alex Morgan</div>
        <h1 className="game-title">
          AI Detective
          <span>Les Affaires Blackwood</span>
        </h1>
        <p className="premise">
          Trois crimes, un même manoir. Fouillez les pièces, interrogez les suspects, relevez leurs contradictions — et n’accusez qu’à coup sûr : vous n’aurez qu’une
          chance par affaire.
        </p>
        <p className="instruction">Résolvez une affaire pour débloquer la suivante.</p>
        <div className="title-actions">
          <button
            className="btn btn-primary btn-lg"
            onClick={() => {
              initAudio();
              sfx.open();
              set({ phase: 'cases' });
            }}
          >
            Commencer
          </button>
          <SoundToggle />
          <VoiceToggle />
          <RainToggle />
        </div>
        <div className="title-meta">
          <span className={`ai-badge ${aiOnline ? 'on' : ''}`}>{aiOnline ? `● IA : ${aiModel}` : '○ Dialogues scriptés'}</span>
          <span className={`ai-badge ${kokoroOnline ? 'on' : ''}`}>{kokoroOnline ? '● Voix ARIA : Kokoro TTS' : '○ Voix ARIA : navigateur'}</span>
          <span className="muted">≈ 5 minutes par affaire · {touch ? 'écran tactile' : 'clavier + souris'}</span>
        </div>
      </div>
    </div>
  );
}

export function CaseSelect() {
  const progress = useGame((s) => s.progress);
  const startCase = useGame((s) => s.startCase);
  const set = useGame((s) => s.set);
  return (
    <div className="overlay cases-overlay">
      <div className="cases-wrap">
        <div className="cases-head">
          <div>
            <div className="eyebrow">Dossiers de l’inspecteur Morgan</div>
            <h2>Choisissez une affaire</h2>
          </div>
          <button className="btn btn-ghost" onClick={() => set({ phase: 'title' })}>
            ← Retour
          </button>
        </div>
        <div className="case-grid">
          {CASES.map((c) => {
            const unlocked = isUnlocked(progress, c);
            const best = progress[c.id];
            return (
              <button
                key={c.id}
                className={`case-card ${unlocked ? '' : 'locked'} ${best !== undefined ? 'solved' : ''}`}
                disabled={!unlocked}
                onClick={() => {
                  initAudio();
                  sfx.open();
                  startCase(c.id);
                }}
              >
                <div className="case-num">Affaire n°{c.order}</div>
                <div className="case-title">{unlocked ? c.title : 'Dossier scellé'}</div>
                <div className="case-diff" title="Difficulté">
                  {STARS(c.difficulty)}
                </div>
                <p className="case-tag">{unlocked ? c.tagline : 'Résolvez l’affaire précédente pour ouvrir ce dossier.'}</p>
                <div className="case-foot">
                  {!unlocked ? '🔒 Verrouillée' : best !== undefined ? `✔ Résolue · meilleur score ${best}/100` : '▶ Nouvelle enquête'}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function IntroScreen() {
  const c = useCase();
  const set = useGame((s) => s.set);
  const touch = useGame((s) => s.touch);
  return (
    <div className="overlay intro-overlay">
      <div className="glass intro-card">
        <div className="eyebrow">
          Rapport de police · {c.report.time} · Affaire n°{c.order}
        </div>
        <h2>{c.title}</h2>
        <div className="report">
          <p>{c.introduction}</p>
          <p><b>Victime :</b> {c.victim}.</p>
          <p><b>Lieu :</b> {c.report.place}</p>
          <p><b>Présents :</b> {c.report.present}</p>
          <p><b>Votre mission :</b> {c.report.mission}</p>
        </div>
        {touch ? (
          <div className="intro-controls">
            <div><kbd>🕹️</kbd><span>Joystick : se déplacer</span></div>
            <div><kbd>👆</kbd><span>Glisser : regarder</span></div>
            <div><kbd>🔎</kbd><span>Bouton : examiner / parler</span></div>
            <div><kbd>🗂️</kbd><span>Dossier &amp; accusation</span></div>
            <div><kbd>🤖</kbd><span>Aide d’ARIA</span></div>
            <div><kbd>⏸</kbd><span>Pause</span></div>
          </div>
        ) : (
          <div className="intro-controls">
            <div><kbd>WASD</kbd><span>Se déplacer</span></div>
            <div><kbd>Souris</kbd><span>Regarder</span></div>
            <div><kbd>E</kbd><span>Examiner / parler</span></div>
            <div><kbd>I</kbd><span>Dossier &amp; accusation</span></div>
            <div><kbd>H</kbd><span>Aide d’ARIA</span></div>
            <div><kbd>Échap</kbd><span>Pause</span></div>
          </div>
        )}
        <button
          className="btn btn-primary btn-lg"
          onClick={() => {
            initAudio();
            set({ phase: 'playing', panel: null });
            controlsApi.lock();
            startCinematic();
          }}
        >
          Entrer dans le manoir
        </button>
        <p className="muted small">Astuce : les objets importants sont signalés par un losange doré.</p>
      </div>
    </div>
  );
}
