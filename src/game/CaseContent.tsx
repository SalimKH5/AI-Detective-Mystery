// Everything in the mansion that depends on the active case:
// clue props, suspects, the crime scene, and the gold markers above undiscovered clues.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getCase, type CaseData, type Clue } from '../data/mystery';
import { Character } from './Characters';
import { Interactable } from './Interactable';
import { B } from './Mansion';
import { useGame } from './store';
import { clockFaceTexture, outlineTexture, paintingTexture, paperTexture, screenTexture } from './textures';
import { DYNAMIC_COLLIDERS, SLOTS, SPOTS } from './world';
import { pickups } from './registry';

export function CaseContent() {
  const caseId = useGame((s) => s.caseId);
  const c = getCase(caseId);

  useEffect(() => {
    DYNAMIC_COLLIDERS.length = 0;
    for (const s of c.suspects) {
      const [x, z] = SLOTS[s.slot];
      DYNAMIC_COLLIDERS.push({ minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.3, maxZ: z + 0.3 });
    }
  }, [c]);

  return (
    <>
      {c.clues.map((clue) => (
        <PickupAnim key={clue.id} clue={clue}>
          <ClueProp caseId={c.id} clue={clue} />
        </PickupAnim>
      ))}
      {c.suspects.map((s) => (
        <Character key={s.id} suspect={s} position={[SLOTS[s.slot][0], 0, SLOTS[s.slot][1]]} />
      ))}
      <CrimeScene c={c} />
      <ClueMarkers c={c} />
    </>
  );
}

const PICKUP_DUR = 1.6;

/**
 * Evidence pickup: the prop lifts toward the detective, spins and flares with light,
 * then settles back in place (wall items only pulse). Pivot = the clue's spot.
 */
function PickupAnim({ clue, children }: { clue: Clue; children: React.ReactNode }) {
  const anim = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const ring = useRef<THREE.Mesh>(null);
  const spot = SPOTS[clue.spot];
  const [x, y, z] = spot.pos;
  const wall = spot.surface === 'wall';
  useFrame(() => {
    const g = anim.current;
    if (!g) return;
    const at = pickups[clue.id];
    const age = at ? (performance.now() - at) / 1000 : 99;
    const active = age < PICKUP_DUR;
    // up quickly, hold & spin, come back down
    const lift = !active ? 0 : age < 0.35 ? age / 0.35 : age > 1.15 ? Math.max(0, 1 - (age - 1.15) / 0.45) : 1;
    const e = lift * lift * (3 - 2 * lift);
    if (wall) {
      g.scale.setScalar(1 + 0.08 * e);
    } else {
      g.position.y = 0.45 * e;
      g.rotation.y = active ? Math.min(1, age / 1.3) * Math.PI * 2 : 0;
      g.scale.setScalar(1 + 0.35 * e);
    }
    if (light.current) light.current.intensity = 6 * e;
    if (ring.current) {
      const m = ring.current.material as THREE.MeshBasicMaterial;
      const p = active ? Math.min(1, age / 1.0) : 1;
      ring.current.scale.setScalar(0.3 + p * 1.6);
      m.opacity = active ? (1 - p) * 0.8 : 0;
    }
  });
  return (
    <group position={[x, y, z]}>
      <group ref={anim}>
        <group position={[-x, -y, -z]}>{children}</group>
        <pointLight ref={light} color="#ffd38a" intensity={0} distance={2.5} position={[0, 0.25, 0]} />
      </group>
      <mesh ref={ring} rotation={wall ? [0, spot.rotY ?? 0, 0] : [-Math.PI / 2, 0, 0]} position={wall ? [0, 0, 0] : [0, 0.03, 0]}>
        <ringGeometry args={[0.32, 0.38, 40]} />
        <meshBasicMaterial color="#ffd38a" transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/** Invisible, slightly larger hit box so small props are easy to target. */
function HitBox({ size }: { size: [number, number, number] }) {
  return (
    <mesh>
      <boxGeometry args={size} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

function ClueProp({ caseId, clue }: { caseId: string; clue: Clue }) {
  const spot = SPOTS[clue.spot];
  const { kind, lines = [], title = '', time = [0, 0], hue = 30 } = clue.prop;
  const tex = useMemo(() => {
    if (kind === 'paper') return paperTexture(`${caseId}-${clue.id}`, lines);
    if (kind === 'screen') return screenTexture(`${caseId}-${clue.id}`, title, lines, hue === 0 ? '#ff8a7a' : '#7CFFB2');
    if (kind === 'clock' || kind === 'watch') return clockFaceTexture(time[0], time[1]);
    if (kind === 'painting') return paintingTexture(`${caseId}-${clue.id}`, hue);
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId, clue.id]);
  const id = `clue:${clue.id}`;
  const [x, y, z] = spot.pos;

  switch (kind) {
    case 'clock':
      return (
        <>
          <Interactable id={id} position={[x, 0.14, z]} rotation={[-Math.PI / 2 + 0.25, 0, 0.6]}>
            <B p={[0, 0, -0.06]} s={[0.42, 0.5, 0.12]} c="#4a2a14" r={0.4} />
            <mesh position={[0, 0.03, 0.01]}>
              <circleGeometry args={[0.16, 24]} />
              <meshStandardMaterial map={tex} roughness={0.4} />
            </mesh>
          </Interactable>
          <Shards x={x - 0.3} z={z + 0.3} />
        </>
      );
    case 'watch':
      return (
        <>
          <Interactable id={id} position={[x, 0.02, z]} rotation={[-Math.PI / 2, 0, 0.8]}>
            <HitBox size={[0.4, 0.4, 0.2]} />
            <mesh>
              <torusGeometry args={[0.09, 0.018, 8, 24]} />
              <meshStandardMaterial color="#3b2a1e" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0, 0.012]}>
              <circleGeometry args={[0.055, 24]} />
              <meshStandardMaterial map={tex} roughness={0.3} metalness={0.2} />
            </mesh>
            <mesh position={[0, 0, 0.006]}>
              <torusGeometry args={[0.058, 0.008, 6, 24]} />
              <meshStandardMaterial color="#C89B55" metalness={0.8} roughness={0.3} />
            </mesh>
          </Interactable>
          <Shards x={x + 0.25} z={z - 0.2} small />
        </>
      );
    case 'paper':
      return (
        <Interactable id={id} position={[x, y + 0.005, z]} rotation={[-Math.PI / 2, 0, 0.15]}>
          <mesh>
            <planeGeometry args={[0.32, 0.42]} />
            <meshStandardMaterial map={tex} roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0, -0.012]}>
            <boxGeometry args={[0.36, 0.46, 0.02]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </Interactable>
      );
    case 'screen':
      return (
        <Interactable id={id} position={[x, y, z]}>
          <B p={[0, 0.2, 0]} s={[0.6, 0.4, 0.06]} c="#121417" rot={[-0.25, 0, 0]} />
          <mesh position={[0, 0.21, 0.035]} rotation={[-0.25, 0, 0]}>
            <planeGeometry args={[0.54, 0.34]} />
            <meshStandardMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={1} />
          </mesh>
          <B p={[0.45, 0.03, 0.15]} s={[0.18, 0.04, 0.12]} c="#C89B55" m={0.6} />
        </Interactable>
      );
    case 'umbrella':
      return (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.012, z]}>
            <circleGeometry args={[0.55, 24]} />
            <meshStandardMaterial color="#1a2a3a" roughness={0.05} metalness={0.4} transparent opacity={0.8} />
          </mesh>
          <Interactable id={id} position={[x, y, z]} rotation={[0.18, 0, 0.12]}>
            <mesh position={[0, 0.35, 0]}>
              <coneGeometry args={[0.11, 0.9, 8]} />
              <meshStandardMaterial color="#0c0d10" roughness={0.15} />
            </mesh>
            <mesh position={[0, 0.85, 0]}>
              <torusGeometry args={[0.07, 0.015, 6, 12, Math.PI]} />
              <meshStandardMaterial color="#6d5532" />
            </mesh>
          </Interactable>
        </>
      );
    case 'glass':
      return (
        <Interactable id={id} position={[x, y, z]}>
          <HitBox size={[0.3, 0.35, 0.3]} />
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.05, 0.035, 0.12, 16, 1, true]} />
            <meshStandardMaterial color="#cfe3ff" transparent opacity={0.35} roughness={0.05} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0.025, 0]}>
            <cylinderGeometry args={[0.042, 0.035, 0.04, 16]} />
            <meshStandardMaterial color="#a8641e" transparent opacity={0.85} roughness={0.1} />
          </mesh>
          <mesh position={[0, 0.002, 0]}>
            <cylinderGeometry args={[0.045, 0.045, 0.006, 16]} />
            <meshStandardMaterial color="#cfe3ff" transparent opacity={0.5} />
          </mesh>
        </Interactable>
      );
    case 'gloves':
      return (
        <Interactable id={id} position={[x, 0.02, z]} rotation={[0, 0.6, 0]}>
          <HitBox size={[0.5, 0.2, 0.5]} />
          {[-0.08, 0.1].map((dx, i) => (
            <group key={dx} position={[dx, 0, i * 0.08]} rotation={[0, i * 0.7, 0]}>
              <B p={[0, 0, 0]} s={[0.1, 0.03, 0.2]} c="#e8e3d8" r={0.95} />
              <B p={[0, 0.005, -0.12]} s={[0.1, 0.03, 0.06]} c="#1a1210" r={1} />
              <B p={[0.02, 0.02, 0.04]} s={[0.03, 0.005, 0.05]} c="#8a1c1c" r={0.6} />
            </group>
          ))}
        </Interactable>
      );
    case 'painting':
      return (
        <Interactable id={id} position={[x, y, z]} rotation={[0, spot.rotY ?? 0, 0]}>
          <B p={[0, 0, 0]} s={[1.0, 1.3, 0.06]} c="#8a6a35" m={0.6} r={0.4} />
          <mesh position={[0, 0, 0.035]}>
            <planeGeometry args={[0.84, 1.14]} />
            <meshStandardMaterial map={tex} roughness={0.5} />
          </mesh>
          <pointLight position={[0, 0.9, 0.5]} intensity={2} distance={2.5} color="#ffdca0" />
        </Interactable>
      );
    case 'vial':
      return (
        <Interactable id={id} position={[x, y, z]}>
          <HitBox size={[0.25, 0.3, 0.25]} />
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.025, 0.03, 0.12, 12]} />
            <meshStandardMaterial color="#3a6a4a" transparent opacity={0.7} roughness={0.1} />
          </mesh>
        </Interactable>
      );
  }
}

function Shards({ x, z, small }: { x: number; z: number; small?: boolean }) {
  return (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, i * 1.3]} position={[x + Math.cos(i * 2) * 0.3, 0.012, z + Math.sin(i * 2) * 0.25]}>
          <circleGeometry args={[(small ? 0.02 : 0.04) + (i % 2) * 0.02, 3]} />
          <meshStandardMaterial color="#cfe3ff" roughness={0.05} metalness={0.6} />
        </mesh>
      ))}
    </>
  );
}

function CrimeScene({ c }: { c: CaseData }) {
  const outlineTex = useMemo(outlineTexture, []);
  const [x, z] = c.crimeScene.pos;
  const rot = c.crimeScene.rot;
  const w = c.crimeScene.weapon;
  // Weapon lies just beside the outline.
  const wx = x + Math.cos(rot) * 0.9;
  const wz = z - Math.sin(rot) * 0.9 + 0.4;
  return (
    <>
      <Interactable id="obj:outline" position={[x, 0.015, z]} rotation={[-Math.PI / 2, 0, rot]}>
        <mesh>
          <planeGeometry args={[1.9, 1.9]} />
          <meshBasicMaterial map={outlineTex} transparent opacity={0.85} depthWrite={false} />
        </mesh>
        {w?.kind !== 'glassShards' && (
          <mesh position={[0.4, 0.5, 0.002]}>
            <circleGeometry args={[0.22, 16]} />
            <meshStandardMaterial color="#3a0c0c" roughness={0.2} transparent opacity={0.85} />
          </mesh>
        )}
      </Interactable>
      {w?.kind === 'statue' && (
        <Interactable id="obj:weapon" position={[wx, 0.09, wz]} rotation={[0, 0.7, Math.PI / 2]}>
          <mesh position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.07, 0.09, 0.35, 10]} />
            <meshStandardMaterial color="#7a5a2a" metalness={0.85} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.34, 0]}>
            <sphereGeometry args={[0.09, 12, 10]} />
            <meshStandardMaterial color="#7a5a2a" metalness={0.85} roughness={0.35} />
          </mesh>
        </Interactable>
      )}
      {w?.kind === 'cord' && (
        <Interactable id="obj:weapon" position={[wx, 0.03, wz]} rotation={[-Math.PI / 2, 0, 0]}>
          <HitBox size={[0.5, 0.5, 0.15]} />
          <mesh>
            <torusGeometry args={[0.15, 0.025, 8, 28]} />
            <meshStandardMaterial color="#8a1c1c" roughness={0.9} />
          </mesh>
          <mesh position={[0.25, 0.05, 0]} rotation={[0, 0, 0.4]}>
            <cylinderGeometry args={[0.025, 0.025, 0.3, 8]} />
            <meshStandardMaterial color="#8a1c1c" roughness={0.9} />
          </mesh>
          <mesh position={[0.42, 0.11, 0]}>
            <sphereGeometry args={[0.05, 10, 8]} />
            <meshStandardMaterial color="#C89B55" roughness={0.8} />
          </mesh>
        </Interactable>
      )}
      {w?.kind === 'glassShards' && (
        <Interactable id="obj:weapon" position={[wx, 0.01, wz]}>
          <HitBox size={[0.6, 0.15, 0.6]} />
          <mesh position={[0, 0.03, 0]} rotation={[0, 0, Math.PI / 2.2]}>
            <cylinderGeometry args={[0.06, 0.09, 0.22, 14, 1, true]} />
            <meshStandardMaterial color="#cfe3ff" transparent opacity={0.4} side={THREE.DoubleSide} />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <mesh key={i} rotation={[-Math.PI / 2, 0, i]} position={[Math.cos(i) * 0.22, 0.004, Math.sin(i * 1.7) * 0.2]}>
              <circleGeometry args={[0.035, 3]} />
              <meshStandardMaterial color="#cfe3ff" roughness={0.05} metalness={0.6} />
            </mesh>
          ))}
        </Interactable>
      )}
    </>
  );
}

/** Pulsing amber marker above clues that are not yet collected. */
function ClueMarkers({ c }: { c: CaseData }) {
  const discovered = useGame((s) => s.discovered);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const base = (clue: Clue) => {
    const [x, y, z] = SPOTS[clue.spot].pos;
    const wall = SPOTS[clue.spot].surface === 'wall';
    return [wall ? x - 0.25 : x, y + (wall ? 0.9 : 0.55), z] as const;
  };
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    refs.current.forEach((m, i) => {
      if (!m || !c.clues[i]) return;
      m.position.y = base(c.clues[i])[1] + Math.sin(t * 2 + i) * 0.06;
      m.rotation.y = t * 1.5;
    });
  });
  return (
    <>
      {c.clues.map((clue, i) =>
        discovered.includes(clue.id) ? null : (
          <mesh key={clue.id} ref={(m) => (refs.current[i] = m)} position={base(clue) as unknown as [number, number, number]}>
            <octahedronGeometry args={[0.07]} />
            <meshBasicMaterial color="#e8b964" transparent opacity={0.85} />
          </mesh>
        ),
      )}
    </>
  );
}
