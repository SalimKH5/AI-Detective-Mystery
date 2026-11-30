import { Component, Suspense, useEffect, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { validateAllCases } from './data/mystery';
import { setRainEnabled, setSoundEnabled } from './audio/sound';
import { setKokoroAvailable, setVoiceEnabled } from './audio/voice';
import { useNarrator, VoiceSubtitles } from './components/Narrator';
import { checkAi } from './services/api';
import { Mansion } from './game/Mansion';
import { Player } from './game/Player';
import { useGame } from './game/store';
import { HUD } from './components/HUD';
import { AccusePanel, CaseSelect, DialoguePanel, EndingScreen, IntroScreen, InventoryPanel, TitleScreen } from './components/Panels';
import { TouchControls } from './components/TouchControls';
import { CinematicOverlay } from './components/CinematicOverlay';

if (import.meta.env.DEV) (window as unknown as { __game: typeof useGame }).__game = useGame;

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <div className="overlay">
          <div className="glass pause-card">
            <h2>La 3D n’a pas pu démarrer</h2>
            <p className="muted">Votre navigateur ne prend peut-être pas en charge WebGL. Essayez Chrome, Edge ou Firefox récents, puis rechargez la page.</p>
            <button className="btn btn-primary" onClick={() => location.reload()}>Recharger</button>
          </div>
        </div>
      );
    return this.props.children;
  }
}

export default function App() {
  const phase = useGame((s) => s.phase);
  const panel = useGame((s) => s.panel);
  const runId = useGame((s) => s.runId);
  const soundOn = useGame((s) => s.soundOn);
  const voiceOn = useGame((s) => s.voiceOn);
  const touch = useGame((s) => s.touch);
  const rainOn = useGame((s) => s.rainOn);
  useNarrator();
  useEffect(() => setRainEnabled(rainOn), [rainOn]);
  useEffect(() => setVoiceEnabled(soundOn && voiceOn), [soundOn, voiceOn]);

  useEffect(() => {
    const errors = validateAllCases();
    if (errors.length) console.error('[mystery] validation failed', errors);
    setSoundEnabled(soundOn);
    const refresh = () =>
      checkAi().then(({ online, model, kokoro }) => {
        setKokoroAvailable(kokoro);
        useGame.getState().set({ aiOnline: online, aiModel: model, kokoroOnline: kokoro });
      });
    refresh();
    // Services (Ollama, Kokoro) may start after the page: re-check periodically.
    const timer = setInterval(refresh, 20000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`app phase-${phase} ${touch ? 'is-touch' : ''}`}>
      <SceneBoundary>
        <Canvas
          className="scene"
          dpr={[1, 1.75]}
          camera={{ fov: 70, near: 0.05, far: 60, position: [5, 1.65, 8.5] }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.6;
          }}
        >
          <color attach="background" args={['#0a0b0e']} />
          <Suspense fallback={null}>
            <group key={'scene-' + runId}>
              <Mansion />
            </group>
            <Player key={'player-' + runId} />
          </Suspense>
        </Canvas>
      </SceneBoundary>
      <div className="vignette" />
      <HUD />
      <CinematicOverlay />
      {touch && <TouchControls />}
      <div className="portrait-warning">↻ Tournez votre téléphone pour plus de confort</div>
      <VoiceSubtitles />
      {phase === 'playing' && panel === 'inventory' && <InventoryPanel />}
      {phase === 'playing' && panel === 'dialogue' && <DialoguePanel />}
      {phase === 'playing' && panel === 'accuse' && <AccusePanel />}
      {phase === 'title' && <TitleScreen />}
      {phase === 'cases' && <CaseSelect />}
      {phase === 'intro' && <IntroScreen />}
      {phase === 'ended' && <EndingScreen />}
    </div>
  );
}
