import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CLUE_ORDER } from '../data/mystery';
import { sfx } from '../audio/sound';
import { Character } from './Characters';
import { Interactable } from './Interactable';
import { lightning, occluders } from './registry';
import { useGame } from './store';
import {
  checkerTexture,
  clockFaceTexture,
  outlineTexture,
  paintingTexture,
  paperTexture,
  photoTexture,
  rainTexture,
  screenTexture,
  woodTexture,
} from './textures';
import { addCollider, CLUE_POSITIONS, DOORWAYS, LINTELS, ROOMS, WALL_H, WALLS } from './world';

// Furniture colliders (registered once at module load).
[
  [9.55, 5, 0.6, 1.9], // hall console
  [1.0, 8.6, 0.5, 0.5], // umbrella stand
  [9, 9, 0.5, 0.5], // coat rack
  [-9.6, 5, 0.8, 2.4], // fireplace
  [-5.4, 5, 1.1, 2.5], // sofa
  [-7.2, 5, 0.9, 1.5], // coffee table
  [-7.6, 8.3, 0.9, 0.9], // armchair
  [-7.6, 1.8, 0.9, 0.9], // armchair
  [-9.4, 2.6, 0.7, 1.3], // secretary
  [-5, -6.8, 2.3, 1.1], // office desk
  [-9.65, -5, 0.6, 8.5], // bookshelves west
  [-6.5, -9.65, 5.5, 0.6], // bookshelves north
  [-1.0, -8.6, 1.1, 0.6], // side cabinet
  [5.5, -9.25, 5.2, 1.1], // security desk
  [9.6, -6.5, 0.6, 3.2], // lockers
  [2.5, 4.5, 0.9, 0.9], // hall pedestal
  [7, 3.2, 0.6, 0.6], // eleanor
  [-3, 7.5, 0.6, 0.6], // victoria
  [7.5, -4.5, 0.6, 0.6], // thomas
].forEach(([x, z, w, d]) => addCollider(x, z, w, d));

/** Simple box helper. */
function B({
  p,
  s,
  c,
  r = 0.7,
  m = 0,
  e,
  map,
  rot,
}: {
  p: [number, number, number];
  s: [number, number, number];
  c: string;
  r?: number;
  m?: number;
  e?: string;
  map?: THREE.Texture;
  rot?: [number, number, number];
}) {
  return (
    <mesh position={p} rotation={rot}>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} roughness={r} metalness={m} emissive={e || '#000'} emissiveIntensity={e ? 1 : 0} map={map} />
    </mesh>
  );
}

function Structure() {
  const checker = useMemo(checkerTexture, []);
  const wood1 = useMemo(() => woodTexture('a', '#3a281d'), []);
  const wood2 = useMemo(() => woodTexture('b', '#2c2018'), []);
  const wallRefs = useRef<THREE.Group>(null);

  useEffect(() => {
    const g = wallRefs.current!;
    g.children.forEach((c) => occluders.add(c));
    return () => g.children.forEach((c) => occluders.delete(c));
  }, []);

  return (
    <>
      {ROOMS.map((r) => (
        <mesh key={r.id} rotation={[-Math.PI / 2, 0, 0]} position={[(r.x[0] + r.x[1]) / 2, 0, (r.z[0] + r.z[1]) / 2]}>
          <planeGeometry args={[10, 10]} />
          <meshStandardMaterial
            color={r.id === 'hall' ? '#ffffff' : r.id === 'security' ? r.floor : '#ffffff'}
            map={r.id === 'hall' ? checker : r.id === 'living' ? wood1 : r.id === 'office' ? wood2 : undefined}
            roughness={r.id === 'hall' ? 0.35 : 0.8}
          />
        </mesh>
      ))}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, WALL_H, 0]}>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color="#141519" roughness={1} />
      </mesh>
      <group ref={wallRefs}>
        {WALLS.map((w, i) => (
          <mesh key={i} position={w.pos}>
            <boxGeometry args={w.size} />
            <meshStandardMaterial color={w.exterior ? '#4a4450' : '#55505c'} roughness={0.9} />
          </mesh>
        ))}
        {LINTELS.map((w, i) => (
          <mesh key={'l' + i} position={w.pos}>
            <boxGeometry args={w.size} />
            <meshStandardMaterial color="#2a2027" roughness={0.8} />
          </mesh>
        ))}
      </group>
      {/* wainscot strips along walls for depth */}
      {WALLS.map((w, i) => (
        <mesh key={'b' + i} position={[w.pos[0], 0.5, w.pos[2]]}>
          <boxGeometry args={[w.size[0] + (w.size[0] < 1 ? 0.06 : 0), 1, w.size[2] + (w.size[2] < 1 ? 0.06 : 0)]} />
          <meshStandardMaterial color="#1e1719" roughness={0.6} />
        </mesh>
      ))}
      {/* door frames */}
      {DOORWAYS.map((d, i) => (
        <group key={'d' + i} position={d.pos} rotation={[0, d.axis === 'x' ? 0 : Math.PI / 2, 0]}>
          {[-0.95, 0.95].map((x) => (
            <B key={x} p={[x, 1.25, 0]} s={[0.12, 2.5, 0.34]} c="#5a3d26" r={0.5} />
          ))}
          <B p={[0, 2.55, 0]} s={[2.0, 0.14, 0.34]} c="#5a3d26" r={0.5} />
        </group>
      ))}
    </>
  );
}

function Window({ pos, rotY, w = 1.6, h = 1.9 }: { pos: [number, number, number]; rotY: number; w?: number; h?: number }) {
  const tex = useMemo(() => {
    const t = rainTexture().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true;
    return t;
  }, []);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  useFrame((_, dt) => {
    tex.offset.y += dt * 1.6;
    if (mat.current) mat.current.emissiveIntensity = 0.55 + lightning.value * 3;
  });
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial ref={mat} map={tex} emissive="#4f7aa6" emissiveMap={tex} emissiveIntensity={0.6} roughness={0.1} />
      </mesh>
      <B p={[0, 0, 0.03]} s={[0.06, h, 0.06]} c="#1c1512" />
      <B p={[0, 0.15, 0.03]} s={[w, 0.06, 0.06]} c="#1c1512" />
      <B p={[0, h / 2 + 0.06, 0.04]} s={[w + 0.24, 0.12, 0.1]} c="#1c1512" />
      <B p={[0, -h / 2 - 0.06, 0.06]} s={[w + 0.24, 0.12, 0.18]} c="#1c1512" />
      <B p={[-w / 2 - 0.06, 0, 0.04]} s={[0.12, h, 0.1]} c="#1c1512" />
      <B p={[w / 2 + 0.06, 0, 0.04]} s={[0.12, h, 0.1]} c="#1c1512" />
      {/* curtains */}
      <B p={[-w / 2 - 0.35, 0.05, 0.12]} s={[0.4, h + 0.6, 0.06]} c="#4a1f26" r={0.95} />
      <B p={[w / 2 + 0.35, 0.05, 0.12]} s={[0.4, h + 0.6, 0.06]} c="#4a1f26" r={0.95} />
    </group>
  );
}

function Painting({ pos, rotY, hue, w = 1.3, h = 1 }: { pos: [number, number, number]; rotY: number; hue: number; w?: number; h?: number }) {
  const tex = useMemo(() => paintingTexture(String(hue), hue), [hue]);
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <B p={[0, 0, 0]} s={[w + 0.16, h + 0.16, 0.05]} c="#8a6a35" m={0.6} r={0.4} />
      <mesh position={[0, 0, 0.03]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={tex} roughness={0.8} />
      </mesh>
    </group>
  );
}

function Lamp({ pos, color = '#ffcf8a', intensity = 6, distance = 9 }: { pos: [number, number, number]; color?: string; intensity?: number; distance?: number }) {
  return (
    <group position={pos}>
      <mesh>
        <sphereGeometry args={[0.12, 12, 8]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2} />
      </mesh>
      <pointLight color={color} intensity={intensity * 3} distance={distance * 1.3} decay={1.4} />
    </group>
  );
}

function Fire() {
  const light = useRef<THREE.PointLight>(null);
  const flame = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const f = 0.8 + Math.sin(t * 13) * 0.1 + Math.sin(t * 7.3) * 0.12 + Math.random() * 0.05;
    if (light.current) light.current.intensity = 5 * f;
    if (flame.current) flame.current.scale.y = f;
  });
  return (
    <group position={[-9.55, 0, 5]}>
      <pointLight ref={light} position={[0.6, 0.6, 0]} color="#ff8a3a" intensity={5} distance={7} decay={1.6} />
      <mesh ref={flame} position={[0.1, 0.35, 0]}>
        <coneGeometry args={[0.28, 0.6, 8]} />
        <meshStandardMaterial color="#ff7a20" emissive="#ff6a10" emissiveIntensity={2.5} transparent opacity={0.9} />
      </mesh>
    </group>
  );
}

/** Pulsing amber marker above clues that are not yet collected. */
function ClueMarkers() {
  const discovered = useGame((s) => s.discovered);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    refs.current.forEach((m, i) => {
      if (!m) return;
      m.position.y = CLUE_POSITIONS[CLUE_ORDER[i]][1] + 0.55 + Math.sin(t * 2 + i) * 0.06;
      m.rotation.y = t * 1.5;
    });
  });
  return (
    <>
      {CLUE_ORDER.map((id, i) =>
        discovered.includes(id) ? null : (
          <mesh key={id} ref={(m) => (refs.current[i] = m)} position={CLUE_POSITIONS[id]}>
            <octahedronGeometry args={[0.07]} />
            <meshBasicMaterial color="#e8b964" transparent opacity={0.85} />
          </mesh>
        ),
      )}
    </>
  );
}

function Lightning() {
  const amb = useRef<THREE.AmbientLight>(null);
  const next = useRef(4 + Math.random() * 6);
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    if (t > next.current) {
      next.current = t + 9 + Math.random() * 14;
      lightning.value = 1;
      useGame.getState().set({ flash: Date.now() });
      setTimeout(() => sfx.thunder(), 400 + Math.random() * 900);
    }
    lightning.value = Math.max(0, lightning.value - dt * 2.2);
    const flicker = lightning.value > 0.3 ? (Math.random() > 0.5 ? 1 : 0.4) : 1;
    if (amb.current) amb.current.intensity = 0.9 + lightning.value * 2.2 * flicker;
  });
  return <ambientLight ref={amb} color="#5a7394" intensity={0.55} />;
}

export function Mansion() {
  const clockTex = useMemo(clockFaceTexture, []);
  const letterTex = useMemo(() => paperTexture('letter', ['Eleanor,', 'j’ai vérifié les', 'comptes moi-même.', 'Deux millions...', '', 'Demain, la police.', '         — E.B.']), []);
  const willTex = useMemo(() => paperTexture('will', ['TESTAMENT', '', 'Je soussigné', 'Edward Blackwood', '...', 'enregistré chez', 'Maître Dufresne']), []);
  const badgeTex = useMemo(() => screenTexture('badge', 'JOURNAL DES BADGES', ['22:00 E.HAYES  SORTIE', '22:30 CAM PORTAIL T.REED', '22:35 E.HAYES  ENTRÉE SERV.', '22:55 T.REED   POSTE', 'CAM BUREAU: OFF']), []);
  const camTexs = useMemo(
    () =>
      ['CAM 01 HALL', 'CAM 02 SALON', 'CAM 03 PORTAIL', 'CAM 04 BUREAU', 'CAM 05 SERVICE', 'CAM 06 JARDIN'].map((n, i) =>
        screenTexture('cam' + i, n, i === 3 ? ['', '  SIGNAL DÉSACTIVÉ'] : ['', '  ● REC', '  pluie forte'], i === 3 ? '#ff5d5d' : '#9fd0ff'),
      ),
    [],
  );
  const outlineTex = useMemo(outlineTexture, []);
  const photoTex = useMemo(photoTexture, []);

  return (
    <>
      <Structure />
      <Lightning />
      <hemisphereLight args={['#4a6488', '#1a120c', 0.9]} />
      <fog attach="fog" args={['#101216', 7, 24]} />

      {/* ============ HALL ============ */}
      <Lamp pos={[5, 3.0, 5]} intensity={9} distance={11} />
      <B p={[5, 3.25, 5]} s={[0.05, 0.3, 0.05]} c="#C89B55" m={0.8} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[5, 0.01, 5]}>
        <planeGeometry args={[2.2, 7]} />
        <meshStandardMaterial color="#5a1e24" roughness={1} />
      </mesh>
      <Interactable id="door:front" position={[5, 0, 9.85]}>
        <B p={[0, 1.3, 0]} s={[1.7, 2.6, 0.12]} c="#3b2416" r={0.5} />
        <B p={[0.6, 1.25, -0.08]} s={[0.08, 0.08, 0.08]} c="#C89B55" m={0.9} r={0.3} />
      </Interactable>
      <Window pos={[2.2, 1.7, 9.86]} rotY={Math.PI} w={1.1} />
      <Window pos={[7.8, 1.7, 9.86]} rotY={Math.PI} w={1.1} />
      <B p={[9.55, 0.45, 5]} s={[0.5, 0.9, 1.8]} c="#2c1e15" />
      <Lamp pos={[9.55, 1.25, 5.5]} intensity={2.5} distance={4} />
      <Painting pos={[9.86, 2.0, 5]} rotY={-Math.PI / 2} hue={210} />
      <B p={[9, 0.9, 9]} s={[0.08, 1.8, 0.08]} c="#2c1e15" />
      <B p={[9, 1.6, 9]} s={[0.25, 0.5, 0.25]} c="#1a1a1d" r={0.9} />
      <B p={[2.5, 0.5, 4.5]} s={[0.7, 1.0, 0.7]} c="#2e2a2c" r={0.4} />
      <mesh position={[2.5, 1.2, 4.5]}>
        <icosahedronGeometry args={[0.22, 0]} />
        <meshStandardMaterial color="#8a7d6b" roughness={0.3} metalness={0.4} />
      </mesh>
      {/* umbrella stand + umbrella (clue) */}
      <B p={[1.0, 0.3, 8.6]} s={[0.36, 0.6, 0.36]} c="#6d5532" m={0.7} r={0.35} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.0, 0.012, 8.6]}>
        <circleGeometry args={[0.55, 24]} />
        <meshStandardMaterial color="#1a2a3a" roughness={0.05} metalness={0.4} transparent opacity={0.8} />
      </mesh>
      <Interactable id="clue:umbrella" position={[1.0, 0.6, 8.6]} rotation={[0.18, 0, 0.12]}>
        <mesh position={[0, 0.35, 0]}>
          <coneGeometry args={[0.11, 0.9, 8]} />
          <meshStandardMaterial color="#0c0d10" roughness={0.15} />
        </mesh>
        <mesh position={[0, 0.85, 0]}>
          <torusGeometry args={[0.07, 0.015, 6, 12, Math.PI]} />
          <meshStandardMaterial color="#6d5532" />
        </mesh>
      </Interactable>
      <Character id="eleanor" position={[7, 0, 3.2]} />

      {/* ============ LIVING ROOM ============ */}
      <Lamp pos={[-5, 3.0, 5]} intensity={5} distance={10} />
      <Fire />
      <Interactable id="obj:fireplace" position={[-9.6, 0, 5]}>
        <B p={[0, 0.7, -0.95]} s={[0.7, 1.4, 0.3]} c="#3d3a3f" />
        <B p={[0, 0.7, 0.95]} s={[0.7, 1.4, 0.3]} c="#3d3a3f" />
        <B p={[0, 1.5, 0]} s={[0.8, 0.2, 2.4]} c="#3d3a3f" />
        <B p={[0, 2.3, 0]} s={[0.3, 1.4, 1.6]} c="#2e2b30" />
        <B p={[-0.2, 0.6, 0]} s={[0.2, 1.2, 1.6]} c="#0b0807" />
      </Interactable>
      <Painting pos={[-9.7, 2.4, 5]} rotY={Math.PI / 2} hue={20} w={1.1} h={0.8} />
      <B p={[-5.4, 0.25, 5]} s={[1, 0.5, 2.4]} c="#3e2a2a" r={0.95} />
      <B p={[-4.95, 0.65, 5]} s={[0.25, 0.8, 2.4]} c="#3e2a2a" r={0.95} />
      <B p={[-5.4, 0.45, 3.85]} s={[1, 0.4, 0.2]} c="#3e2a2a" r={0.95} />
      <B p={[-5.4, 0.45, 6.15]} s={[1, 0.4, 0.2]} c="#3e2a2a" r={0.95} />
      <B p={[-7.2, 0.35, 5]} s={[0.8, 0.08, 1.4]} c="#1f140e" r={0.3} />
      <B p={[-7.2, 0.17, 5]} s={[0.7, 0.34, 1.2]} c="#160f0b" />
      {[1.8, 8.3].map((z) => (
        <group key={z} position={[-7.6, 0, z]}>
          <B p={[0, 0.25, 0]} s={[0.8, 0.5, 0.8]} c="#5a3b25" r={0.9} />
          <B p={[-0.33, 0.7, 0]} s={[0.15, 0.6, 0.8]} c="#5a3b25" r={0.9} />
        </group>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-6.5, 0.01, 5]}>
        <planeGeometry args={[4, 4.5]} />
        <meshStandardMaterial color="#2c3b4a" roughness={1} />
      </mesh>
      <B p={[-9.4, 0.5, 2.6]} s={[0.6, 1.0, 1.2]} c="#3b2416" r={0.5} />
      <Interactable id="clue:will" position={[-9.2, 1.02, 2.6]} rotation={[-Math.PI / 2, 0, Math.PI / 2 + 0.2]}>
        <mesh>
          <planeGeometry args={[0.32, 0.42]} />
          <meshStandardMaterial map={willTex} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
        <B p={[0, 0, -0.02]} s={[0.36, 0.46, 0.02]} c="#3b2416" />
      </Interactable>
      <Interactable id="obj:photo" position={[-5.5, 1.8, 9.86]} rotation={[0, Math.PI, 0]}>
        <B p={[0, 0, 0]} s={[0.9, 0.72, 0.05]} c="#C89B55" m={0.7} r={0.35} />
        <mesh position={[0, 0, 0.03]}>
          <planeGeometry args={[0.78, 0.6]} />
          <meshStandardMaterial map={photoTex} />
        </mesh>
      </Interactable>
      <Window pos={[-2.2, 1.7, 9.86]} rotY={Math.PI} />
      <Window pos={[-9.86, 1.7, 8.4]} rotY={Math.PI / 2} w={1.2} />
      <B p={[-1, 0.8, 9.2]} s={[0.05, 1.6, 0.05]} c="#1a1a1a" />
      <Lamp pos={[-1, 1.7, 9.2]} intensity={2.5} distance={5} />
      <Character id="victoria" position={[-3, 0, 7.5]} />

      {/* ============ OFFICE / LIBRARY ============ */}
      <Lamp pos={[-5, 3.0, -4]} intensity={3} distance={9} color="#e8c48a" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-5, 0.01, -6]}>
        <planeGeometry args={[4.5, 3.5]} />
        <meshStandardMaterial color="#3d1d1f" roughness={1} />
      </mesh>
      <Interactable id="obj:desk" position={[-5, 0, -6.8]}>
        <B p={[0, 0.78, 0]} s={[2.2, 0.08, 1.0]} c="#4a2412" r={0.35} />
        <B p={[-0.85, 0.38, 0]} s={[0.45, 0.76, 0.9]} c="#3e1e10" />
        <B p={[0.85, 0.38, 0]} s={[0.45, 0.76, 0.9]} c="#3e1e10" />
      </Interactable>
      {/* banker's lamp */}
      <B p={[-4.2, 0.95, -7.05]} s={[0.05, 0.3, 0.05]} c="#C89B55" m={0.8} />
      <mesh position={[-4.2, 1.12, -7.0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.09, 0.09, 0.4, 12, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color="#1f5a3a" emissive="#1f5a3a" emissiveIntensity={0.4} side={THREE.DoubleSide} />
      </mesh>
      <pointLight position={[-4.3, 1.05, -6.7]} intensity={4} distance={4} decay={1.6} color="#ffd59a" />
      <Interactable id="clue:letter" position={[-5, 0.83, -6.6]} rotation={[-Math.PI / 2, 0, 0.15]}>
        <mesh>
          <planeGeometry args={[0.3, 0.4]} />
          <meshStandardMaterial map={letterTex} roughness={0.9} />
        </mesh>
      </Interactable>
      <B p={[-5, 0.45, -7.8]} s={[0.55, 0.08, 0.55]} c="#2a1a12" />
      <B p={[-5, 0.85, -8.05]} s={[0.55, 0.8, 0.08]} c="#5a1e24" r={0.9} />
      {/* bookshelves */}
      <Interactable id="obj:bookshelf" position={[0, 0, 0]}>
        {[-8.2, -5.5, -2.8].map((z) => (
          <Shelf key={z} pos={[-9.65, 0, z]} rotY={Math.PI / 2} />
        ))}
      </Interactable>
      {[-8.2, -5.2].map((x) => (
        <Shelf key={x} pos={[x, 0, -9.65]} rotY={0} />
      ))}
      {/* side cabinet & broken clock */}
      <B p={[-1.0, 0.5, -8.6]} s={[1.0, 1.0, 0.5]} c="#3b2416" />
      <Interactable id="clue:clock" position={[-1.6, 0.14, -7.6]} rotation={[-Math.PI / 2 + 0.25, 0, 0.6]}>
        <B p={[0, 0, -0.06]} s={[0.42, 0.5, 0.12]} c="#4a2a14" r={0.4} />
        <mesh position={[0, 0.03, 0.01]}>
          <circleGeometry args={[0.16, 24]} />
          <meshStandardMaterial map={clockTex} roughness={0.4} />
        </mesh>
      </Interactable>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, i * 1.3]} position={[-1.9 + Math.cos(i * 2) * 0.35, 0.012, -7.3 + Math.sin(i * 2) * 0.3]}>
          <circleGeometry args={[0.04 + (i % 2) * 0.02, 3]} />
          <meshStandardMaterial color="#cfe3ff" roughness={0.05} metalness={0.6} />
        </mesh>
      ))}
      <Interactable id="obj:outline" position={[-3.6, 0.015, -3.8]} rotation={[-Math.PI / 2, 0, 0.5]}>
        <mesh>
          <planeGeometry args={[1.9, 1.9]} />
          <meshBasicMaterial map={outlineTex} transparent opacity={0.85} depthWrite={false} />
        </mesh>
        <mesh position={[0.4, 0.5, 0.002]}>
          <circleGeometry args={[0.22, 16]} />
          <meshStandardMaterial color="#3a0c0c" roughness={0.2} transparent opacity={0.85} />
        </mesh>
      </Interactable>
      <Interactable id="obj:statue" position={[-2.7, 0.09, -3.2]} rotation={[0, 0.7, Math.PI / 2]}>
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry args={[0.07, 0.09, 0.35, 10]} />
          <meshStandardMaterial color="#7a5a2a" metalness={0.85} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.34, 0]}>
          <sphereGeometry args={[0.09, 12, 10]} />
          <meshStandardMaterial color="#7a5a2a" metalness={0.85} roughness={0.35} />
        </mesh>
      </Interactable>
      <Window pos={[-2.6, 1.8, -9.86]} rotY={0} />
      <Painting pos={[-0.14, 2.0, -2.5]} rotY={-Math.PI / 2} hue={40} />

      {/* ============ SECURITY ROOM ============ */}
      <Lamp pos={[5, 3.1, -5]} intensity={4} distance={10} color="#b9d4ff" />
      <B p={[5.5, 0.78, -9.25]} s={[5.0, 0.08, 1.0]} c="#2b2f36" m={0.3} r={0.5} />
      <B p={[5.5, 0.37, -9.6]} s={[5.0, 0.74, 0.3]} c="#1d2026" />
      <Interactable id="obj:monitors" position={[5.5, 0, -9.82]}>
        {camTexs.map((t, i) => (
          <group key={i} position={[(i % 3) * 1.25 - 1.25, 1.45 + Math.floor(i / 3) * 0.78, 0]}>
            <B p={[0, 0, 0]} s={[1.15, 0.7, 0.1]} c="#0b0c0e" />
            <mesh position={[0, 0, 0.06]}>
              <planeGeometry args={[1.02, 0.6]} />
              <meshStandardMaterial map={t} emissive="#ffffff" emissiveMap={t} emissiveIntensity={0.9} />
            </mesh>
          </group>
        ))}
      </Interactable>
      <pointLight position={[5.5, 1.8, -8.6]} color="#7fb0ff" intensity={2.5} distance={5} />
      <Interactable id="clue:badgeLog" position={[4.3, 0.82, -9.05]}>
        <B p={[0, 0.2, 0]} s={[0.6, 0.4, 0.06]} c="#121417" rot={[-0.25, 0, 0]} />
        <mesh position={[0, 0.21, 0.035]} rotation={[-0.25, 0, 0]}>
          <planeGeometry args={[0.54, 0.34]} />
          <meshStandardMaterial map={badgeTex} emissive="#ffffff" emissiveMap={badgeTex} emissiveIntensity={1} />
        </mesh>
        <B p={[0.45, 0.03, 0.15]} s={[0.18, 0.04, 0.12]} c="#C89B55" m={0.6} />
      </Interactable>
      <B p={[5.6, 0.45, -8.2]} s={[0.55, 0.08, 0.55]} c="#15171b" />
      <B p={[5.6, 0.85, -7.95]} s={[0.55, 0.8, 0.08]} c="#15171b" />
      {[-7.6, -6.9, -6.2, -5.5].map((z) => (
        <B key={z} p={[9.62, 1.0, z]} s={[0.5, 2.0, 0.66]} c="#3a4552" m={0.5} r={0.45} />
      ))}
      <Window pos={[9.86, 1.7, -3]} rotY={-Math.PI / 2} />
      <Character id="thomas" position={[7.5, 0, -4.5]} />

      <ClueMarkers />
    </>
  );
}

const BOOK_COLORS = ['#5a1e24', '#1f3550', '#2f4a2e', '#6d5532', '#3b2a1e', '#4a2a4a', '#7a6a4a'];

function Shelf({ pos, rotY }: { pos: [number, number, number]; rotY: number }) {
  const books = useMemo(() => {
    const out: { x: number; y: number; w: number; h: number; c: string }[] = [];
    for (let row = 0; row < 5; row++) {
      let x = -1.1;
      while (x < 1.05) {
        const w = 0.06 + Math.random() * 0.06;
        const h = 0.3 + Math.random() * 0.15;
        out.push({ x: x + w / 2, y: 0.3 + row * 0.6 + h / 2, w, h, c: BOOK_COLORS[(Math.random() * BOOK_COLORS.length) | 0] });
        x += w + 0.01;
      }
    }
    return out;
  }, []);
  // Instanced books: one draw call per shelf.
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = ref.current!;
    const o = new THREE.Object3D();
    const col = new THREE.Color();
    books.forEach((b, i) => {
      o.position.set(b.x, b.y, 0.05);
      o.scale.set(b.w, b.h, 0.3);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, col.set(b.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [books]);
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <B p={[0, 1.5, -0.12]} s={[2.4, 3.0, 0.08]} c="#24170f" />
      {[0, 1, 2, 3, 4, 5].map((r) => (
        <B key={r} p={[0, 0.27 + r * 0.6, 0]} s={[2.4, 0.05, 0.4]} c="#3b2416" />
      ))}
      <B p={[-1.2, 1.5, 0]} s={[0.06, 3.0, 0.4]} c="#3b2416" />
      <B p={[1.2, 1.5, 0]} s={[0.06, 3.0, 0.4]} c="#3b2416" />
      <instancedMesh ref={ref} args={[undefined, undefined, books.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
    </group>
  );
}
