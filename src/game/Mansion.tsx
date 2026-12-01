import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { sfx } from '../audio/sound';
import { CaseContent } from './CaseContent';
import { FrontDoor, Porch } from './Entrance';
import { Interactable } from './Interactable';
import { lightning, occluders } from './registry';
import { useGame } from './store';
import { paintingTexture, photoTexture, screenTexture } from './textures';
import { addCollider, LINTELS, ROOMS, WALL_H, WALLS } from './world';
import { CeilingRose, DecoWindow, DoorCasings, Pilaster, Wainscoting } from './art/Architecture';
import {
  BankersLamp,
  Bookcase,
  Bx,
  CoatStand,
  CoffeeTable,
  DecoConsole,
  DecoTableLamp,
  EnamelPendant,
  FanSconce,
  FloorLamp,
  Lathe,
  Lockers,
  MahoganyDesk,
  MarbleFireplace,
  PedestalVase,
  Secretary,
  SideCabinet,
  Telephone,
  UmbrellaStand,
} from './art/Furniture';
import { MAT } from './art/materials';
import { Model, MODELS } from './art/Models';
import { carpet, damask, decoMarble, parquet, slateTiles } from './art/textures';

// Furniture colliders (registered once at module load). Unchanged footprints keep gameplay identical.
[
  [9.55, 5, 0.6, 1.9], // hall console
  [1.0, 8.6, 0.5, 0.5], // umbrella stand
  [9, 9, 0.5, 0.5], // coat stand
  [9.5, 1.3, 0.55, 0.7], // grandfather clock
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
].forEach(([x, z, w, d]) => addCollider(x, z, w, d));

/** Simple box helper (kept for case props and the entrance). */
export function B({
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
  const floors = useMemo(
    () => ({
      hall: { map: decoMarble(5), roughness: 0.18, metalness: 0.05 },
      living: { ...parquet('living', [118, 64, 38], 7), roughness: 0.6 },
      office: { ...parquet('office', [92, 48, 28], 7), roughness: 0.55 },
      security: { map: slateTiles(7), roughness: 0.45 },
    }),
    [],
  );
  // Wallpaper repeats with the real length of each wall so the pattern keeps its scale.
  const wallMats = useMemo(() => {
    const base = damask('wall', '#232733', 'rgba(200,155,85,0.16)');
    const mk = (len: number) => {
      const t = base.clone();
      t.needsUpdate = true;
      t.repeat.set(Math.max(0.5, len / 2.2), WALL_H / 1.6);
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
    };
    return [...WALLS, ...LINTELS].map((w) => mk(Math.max(w.size[0], w.size[2])));
  }, []);
  const wallRefs = useRef<THREE.Group>(null);

  useEffect(() => {
    const g = wallRefs.current!;
    g.children.forEach((c) => occluders.add(c));
    return () => g.children.forEach((c) => occluders.delete(c));
  }, []);

  return (
    <>
      {ROOMS.map((r) => {
        const f = floors[r.id];
        return (
          <mesh key={r.id} rotation={[-Math.PI / 2, 0, 0]} position={[(r.x[0] + r.x[1]) / 2, 0, (r.z[0] + r.z[1]) / 2]}>
            <planeGeometry args={[10, 10]} />
            <meshStandardMaterial {...f} />
          </mesh>
        );
      })}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, WALL_H, 0]} material={MAT.plasterCeiling()}>
        <planeGeometry args={[20, 20]} />
      </mesh>
      <group ref={wallRefs}>
        {WALLS.map((w, i) => (
          <mesh key={i} position={w.pos} material={wallMats[i]}>
            <boxGeometry args={w.size} />
          </mesh>
        ))}
        {LINTELS.map((w, i) => (
          <mesh key={'l' + i} position={w.pos} material={wallMats[WALLS.length + i]}>
            <boxGeometry args={w.size} />
          </mesh>
        ))}
      </group>
      <Wainscoting />
      <DoorCasings />
    </>
  );
}

/** Rug lying on the floor (texture has its own border and alpha fringes). */
function Rug({ pos, w, d, rotY = 0, colors }: { pos: [number, number]; w: number; d: number; rotY?: number; colors?: [string, string, string] }) {
  const tex = useMemo(() => carpet(`${pos.join('_')}`, w, d, ...(colors ?? [])), [pos, w, d, colors]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, rotY]} position={[pos[0], 0.012, pos[1]]}>
      <planeGeometry args={[w, d]} />
      <meshStandardMaterial map={tex} transparent alphaTest={0.4} roughness={0.95} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
}

/** Light source without a visible bulb (fixtures provide the visuals). */
function RoomLight({ pos, color = '#ffcf8a', intensity = 6, distance = 9 }: { pos: [number, number, number]; color?: string; intensity?: number; distance?: number }) {
  return <pointLight position={pos} color={color} intensity={intensity * 3} distance={distance * 1.3} decay={1.4} />;
}

/** Brass chandelier (Poly Haven CC0) hanging from a ceiling rose, with its light. */
function Chandelier({ x, z, intensity, distance }: { x: number; z: number; intensity: number; distance: number }) {
  const s = 1.25;
  return (
    <group>
      <CeilingRose pos={[x, WALL_H, z]} />
      <Model
        name={MODELS.chandelier}
        position={[x, WALL_H - 0.91 * s, z]}
        scale={s}
        fallback={
          <mesh position={[0, 0.5, 0]} material={MAT.glassFrosted()}>
            <sphereGeometry args={[0.15, 16, 12]} />
          </mesh>
        }
      />
      <RoomLight pos={[x, WALL_H - 0.75, z]} intensity={intensity} distance={distance} />
    </group>
  );
}

/** Painting in a gilt frame (Poly Haven CC0 frame) — procedural frame as fallback. */
function FramedPainting({ pos, rotY, hue, scale = 2 }: { pos: [number, number, number]; rotY: number; hue: number; scale?: number }) {
  const tex = useMemo(() => paintingTexture(String(hue), hue), [hue]);
  return (
    <Model
      name={MODELS.frame}
      position={pos}
      rotation={[0, rotY, 0]}
      scale={scale}
      fallback={
        <group>
          <Bx p={[0, 0, 0]} s={[0.6 * scale + 0.16, 0.46 * scale + 0.16, 0.05]} m={MAT.brass()} />
          <mesh position={[0, 0, 0.03]}>
            <planeGeometry args={[0.6 * scale, 0.46 * scale]} />
            <meshStandardMaterial map={tex} roughness={0.8} />
          </mesh>
        </group>
      }
    />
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
    <group position={[-9.78, 0, 5]}>
      <pointLight ref={light} position={[0.7, 0.6, 0]} color="#ff8a3a" intensity={5} distance={7} decay={1.6} />
      <mesh ref={flame} position={[0.12, 0.38, 0]}>
        <coneGeometry args={[0.24, 0.55, 10]} />
        <meshStandardMaterial color="#ff7a20" emissive="#ff6a10" emissiveIntensity={2.5} transparent opacity={0.88} />
      </mesh>
    </group>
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

/** Steel office chair with a five-star base. */
function OfficeChair({ p, rotY = 0 }: { p: [number, number, number]; rotY?: number }) {
  return (
    <group position={p} rotation={[0, rotY, 0]}>
      {[0, 1, 2, 3, 4].map((i) => (
        <Bx key={i} p={[Math.sin((i / 5) * Math.PI * 2) * 0.16, 0.05, Math.cos((i / 5) * Math.PI * 2) * 0.16]} s={[0.04, 0.03, 0.32]} r={[0, (i / 5) * Math.PI * 2, 0]} m={MAT.chrome()} />
      ))}
      <Bx p={[0, 0.25, 0]} s={[0.04, 0.4, 0.04]} m={MAT.chrome()} />
      <Bx p={[0, 0.47, 0]} s={[0.46, 0.07, 0.44]} m={MAT.leather()} />
      <Bx p={[0, 0.8, -0.2]} s={[0.42, 0.42, 0.06]} m={MAT.leather()} />
      <Bx p={[0, 0.62, -0.2]} s={[0.04, 0.2, 0.03]} m={MAT.chrome()} />
    </group>
  );
}

export function Mansion() {
  const camTexs = useMemo(
    () =>
      ['CAM 01 HALL', 'CAM 02 SALON', 'CAM 03 PORTAIL', 'CAM 04 BUREAU', 'CAM 05 SERVICE', 'CAM 06 JARDIN'].map((n, i) =>
        screenTexture('cam' + i, n, i === 3 ? ['', '  SIGNAL DÉSACTIVÉ'] : ['', '  ● REC', '  pluie forte'], i === 3 ? '#ff5d5d' : '#9fd0ff'),
      ),
    [],
  );
  const photoTex = useMemo(photoTexture, []);

  return (
    <>
      <Structure />
      <Lightning />
      <hemisphereLight args={['#4a6488', '#1a120c', 0.9]} />
      <fog attach="fog" args={['#101216', 7, 24]} />

      {/* ============ HALL ============ */}
      <Chandelier x={5} z={5} intensity={9} distance={11} />
      <Rug pos={[5, 5]} w={2.2} d={7} />
      <FrontDoor />
      <Porch />
      <DecoWindow pos={[2.2, 2.05, 9.86]} rotY={Math.PI} w={1.0} h={1.6} />
      <DecoWindow pos={[7.8, 2.05, 9.86]} rotY={Math.PI} w={1.0} h={1.6} />
      {[3.35, 6.65].map((x) => (
        <Pilaster key={'n' + x} pos={[x, 0, 0.12]} rotY={0} />
      ))}
      {[3.35, 6.65].map((x) => (
        <Pilaster key={'s' + x} pos={[x, 0, 9.88]} rotY={Math.PI} />
      ))}
      {[3.3, 6.7].map((z) => (
        <FanSconce key={z} p={[0.12, 2.05, z]} rotY={Math.PI / 2} />
      ))}
      <DecoConsole p={[9.55, 0, 5]} rotY={-Math.PI / 2} />
      <DecoTableLamp p={[9.55, 0.9, 5.6]} />
      <Model name={MODELS.mirror} position={[9.87, 1.98, 5]} rotation={[0, -Math.PI / 2, 0]} scale={1.7} fallback={<FramedPainting pos={[0, 0, 0]} rotY={0} hue={210} />} />
      <CoatStand p={[9, 0, 9]} />
      <Model
        name={MODELS.clock}
        position={[9.55, 0, 1.3]}
        rotation={[0, -Math.PI / 2, 0]}
        fallback={<Bx p={[0, 1.0, 0]} s={[0.5, 2.0, 0.4]} m={MAT.mahoganyDark()} />}
      />
      <PedestalVase p={[2.5, 0, 4.5]} />
      <UmbrellaStand p={[1.0, 0, 8.6]} />

      {/* ============ LIVING ROOM ============ */}
      <Chandelier x={-5} z={5} intensity={5} distance={10} />
      <Rug pos={[-6.5, 5]} w={4} d={4.5} rotY={Math.PI / 2} />
      <Fire />
      <Interactable id="obj:fireplace" position={[-9.88, 0, 5]}>
        <MarbleFireplace />
      </Interactable>
      <FramedPainting pos={[-9.86, 2.3, 5]} rotY={Math.PI / 2} hue={20} scale={2.1} />
      <Model
        name={MODELS.sofa}
        position={[-5.25, 0, 5]}
        rotation={[0, -Math.PI / 2, 0]}
        scale={0.9}
        fallback={
          <group>
            <Bx p={[-0.15, 0.25, 0]} s={[1, 0.5, 2.4]} m={MAT.leather()} />
            <Bx p={[0.3, 0.65, 0]} s={[0.25, 0.8, 2.4]} m={MAT.leather()} />
          </group>
        }
      />
      {(
        [
          [1.8, 0],
          [8.3, Math.PI],
        ] as const
      ).map(([z, ry]) => (
        <Model
          key={z}
          name={MODELS.armchair}
          position={[-7.6, 0, z]}
          rotation={[0, ry, 0]}
          fallback={<Bx p={[0, 0.25, 0]} s={[0.8, 0.5, 0.8]} m={MAT.velvetBurgundy()} />}
        />
      ))}
      <CoffeeTable p={[-7.2, 0, 5]} />
      <Secretary p={[-9.4, 0, 2.6]} rotY={Math.PI / 2} />
      <Interactable id="obj:photo" position={[-5.5, 1.8, 9.86]} rotation={[0, Math.PI, 0]}>
        <Bx p={[0, 0, 0]} s={[0.9, 0.72, 0.05]} m={MAT.brass()} />
        <Bx p={[0, 0, 0.012]} s={[0.8, 0.62, 0.04]} m={MAT.ebony()} />
        <mesh position={[0, 0, 0.034]}>
          <planeGeometry args={[0.7, 0.54]} />
          <meshStandardMaterial map={photoTex} roughness={0.6} />
        </mesh>
      </Interactable>
      <DecoWindow pos={[-2.2, 2.05, 9.86]} rotY={Math.PI} />
      <DecoWindow pos={[-9.86, 2.05, 8.4]} rotY={Math.PI / 2} w={1.1} />
      <FloorLamp p={[-1, 0, 9.2]} light={4} />

      {/* ============ OFFICE / LIBRARY ============ */}
      <Chandelier x={-5} z={-4.5} intensity={3} distance={9} />
      <Rug pos={[-5, -6]} w={4.5} d={3.5} colors={['#1d2a3a', '#c89b55', '#0e1218']} />
      <Interactable id="obj:desk" position={[-5, 0, -6.8]}>
        <MahoganyDesk />
      </Interactable>
      <BankersLamp p={[-4.25, 0.81, -7.05]} />
      <pointLight position={[-4.3, 1.05, -6.7]} intensity={4} distance={4} decay={1.6} color="#ffd59a" />
      <Model
        name={MODELS.deskChair}
        position={[-5, 0, -7.85]}
        fallback={<Bx p={[0, 0.45, 0]} s={[0.55, 0.08, 0.55]} m={MAT.velvetGreen()} />}
      />
      <Interactable id="obj:bookshelf" position={[0, 0, 0]}>
        {[-8.2, -5.5, -2.8].map((z, i) => (
          <Bookcase key={z} pos={[-9.65, 0, z]} rotY={Math.PI / 2} seed={i + 1} />
        ))}
      </Interactable>
      {[-8.2, -5.2].map((x, i) => (
        <Bookcase key={x} pos={[x, 0, -9.65]} rotY={0} seed={i + 7} />
      ))}
      <SideCabinet p={[-1.0, 0, -8.6]} />
      <DecoWindow pos={[-2.6, 2.05, -9.86]} rotY={0} w={1.2} />
      <FramedPainting pos={[-0.13, 2.1, -2.5]} rotY={-Math.PI / 2} hue={40} />

      {/* ============ SECURITY ROOM ============ */}
      <EnamelPendant p={[5, WALL_H - 0.7, -5]} light={12} />
      <EnamelPendant p={[5.5, WALL_H - 0.7, -8.4]} light={4} />
      {/* steel desk */}
      <group position={[5.5, 0, -9.25]}>
        <Bx p={[0, 0.78, 0]} s={[5.0, 0.05, 1.0]} m={MAT.ebony()} />
        <Bx p={[0, 0.75, 0]} s={[5.02, 0.02, 1.02]} m={MAT.chrome()} />
        <Bx p={[0, 0.38, -0.35]} s={[5.0, 0.74, 0.3]} m={MAT.steel()} />
        {[-2.1, 2.1].map((x) => (
          <group key={x} position={[x, 0, 0.05]}>
            <Bx p={[0, 0.38, 0]} s={[0.7, 0.74, 0.9]} m={MAT.steel()} />
            {[0, 1, 2].map((i) => (
              <group key={i} position={[0, 0.62 - i * 0.22, 0.455]}>
                <Bx p={[0, 0, 0]} s={[0.64, 0.19, 0.012]} m={MAT.steel()} />
                <Bx p={[0, 0, 0.012]} s={[0.16, 0.02, 0.02]} m={MAT.chrome()} />
              </group>
            ))}
          </group>
        ))}
      </group>
      <Telephone p={[6.9, 0.81, -9.0]} rotY={-0.3} />
      <Lathe p={[7.6, 0.81, -9.05]} profile={[[0, 0], [0.09, 0], [0.09, 0.12], [0.085, 0.12], [0.085, 0.01], [0, 0.01]]} m={MAT.chrome()} />
      <Interactable id="obj:monitors" position={[5.5, 0.12, -9.82]}>
        {camTexs.map((t, i) => (
          <group key={i} position={[(i % 3) * 1.25 - 1.25, 1.45 + Math.floor(i / 3) * 0.78, 0]}>
            <Bx p={[0, 0, 0]} s={[1.15, 0.7, 0.1]} m={MAT.ebony()} />
            <Bx p={[0, 0, 0.051]} s={[1.08, 0.64, 0.004]} m={MAT.chrome()} />
            <mesh position={[0, 0, 0.056]}>
              <planeGeometry args={[1.02, 0.6]} />
              <meshStandardMaterial map={t} emissive="#ffffff" emissiveMap={t} emissiveIntensity={0.9} />
            </mesh>
          </group>
        ))}
      </Interactable>
      <pointLight position={[5.5, 1.9, -8.6]} color="#7fb0ff" intensity={2.5} distance={5} />
      <OfficeChair p={[5.6, 0, -8.2]} rotY={Math.PI} />
      <Lockers p={[9.62, 0, -6.55]} rotY={-Math.PI / 2} count={4} />
      <DecoWindow pos={[9.86, 2.05, -3]} rotY={-Math.PI / 2} />

      <CaseContent />
    </>
  );
}
