import { useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Suspect, SuspectLook } from '../data/mystery';
import { Interactable } from './Interactable';
import { reactions, speech } from './registry';

const SKIN = '#d6b394';
const NOTICE_DIST = 6; // suspects turn toward the detective within this distance

const bump = (t: number, rise: number, fall: number) => (t < 0 ? 0 : t < rise ? t / rise : Math.max(0, 1 - (t - rise) / fall));

/**
 * Stylized low-poly suspect built from its look config.
 * Idle: breathes and glances around. Notices the detective when close and turns to face them.
 * Talking: gestures with the right arm and nods. Contradiction: flinches and steps back. Cleared: nods.
 */
export function Character({ suspect, position }: { suspect: Suspect; position: [number, number, number] }) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const h = suspect.look.height ?? 1;
  // Default facing: toward the middle of the mansion.
  const homeYaw = useMemo(() => Math.atan2(0 - position[0], 0 - position[2]), [position]);
  const seed = position[0] * 1.7 + position[2];

  useFrame((state, dt) => {
    const g = root.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    const now = performance.now();
    const cam = state.camera.position;
    const dist = Math.hypot(cam.x - position[0], cam.z - position[2]);
    const talking = speech.speaker === suspect.id;

    // --- turning: face the detective when near, otherwise idle glances
    const target = dist < NOTICE_DIST || talking ? Math.atan2(cam.x - position[0], cam.z - position[2]) : homeYaw + Math.sin(t * 0.25 + seed) * 0.6;
    let d = target - g.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    g.rotation.y += d * Math.min(1, dt * (dist < NOTICE_DIST ? 4 : 1.2));

    // --- reaction (flinch / nod)
    const r = reactions[suspect.id];
    const age = r ? (now - r.at) / 1000 : 99;
    const flinch = r?.kind === 'flinch' ? bump(age, 0.15, 1.3) : 0;
    const nod = r?.kind === 'nod' && age < 1.2 ? Math.sin(age * 12) * (1 - age / 1.2) : 0;

    if (body.current) {
      body.current.scale.set(h, h * (1 + Math.sin(t * 1.6 + seed) * 0.012), h);
      body.current.position.z = -0.3 * flinch;
      body.current.rotation.x = -0.12 * flinch;
      body.current.rotation.z = flinch > 0 ? Math.sin(age * 38) * 0.035 * flinch : 0;
    }
    if (head.current) {
      const talkNod = talking ? Math.sin(t * 6.5) * 0.06 : 0;
      head.current.rotation.x = talkNod + nod * 0.25 - flinch * 0.3;
      head.current.rotation.y = talking ? Math.sin(t * 1.3) * 0.12 : Math.sin(t * 0.5 + seed) * 0.08;
    }
    // --- arms: hang, gesture while talking, raise defensively on a flinch
    const raise = flinch * 1.3;
    if (armR.current) {
      const gesture = talking ? 0.55 + Math.sin(t * 4.2) * 0.35 : 0;
      armR.current.rotation.x = -(gesture + raise) + Math.sin(t * 1.6 + seed) * 0.03;
      armR.current.rotation.z = talking ? -0.2 - Math.sin(t * 2.1) * 0.12 : -0.08;
    }
    if (armL.current) {
      const gesture = talking ? 0.15 + Math.sin(t * 3.1 + 1) * 0.12 : 0;
      armL.current.rotation.x = -(gesture + raise * 0.9) + Math.sin(t * 1.6 + seed + 1) * 0.03;
      armL.current.rotation.z = 0.08;
    }
  });

  return (
    <Interactable id={`suspect:${suspect.id}`} position={position}>
      <group ref={root}>
        <group ref={body} scale={[h, h, h]}>
          <Figure look={suspect.look} head={head} armL={armL} armR={armR} />
        </group>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
          <circleGeometry args={[0.45, 20]} />
          <meshBasicMaterial color="#000" transparent opacity={0.45} />
        </mesh>
      </group>
    </Interactable>
  );
}

function M({ color, rough = 0.6, metal = 0, side }: { color: string; rough?: number; metal?: number; side?: THREE.Side }) {
  return <meshStandardMaterial color={color} roughness={rough} metalness={metal} side={side} />;
}

function Arm({ side, x, y, color, refObj }: { side: 1 | -1; x: number; y: number; color: string; refObj: RefObject<THREE.Group> }) {
  return (
    <group ref={refObj} position={[x * side, y, 0]}>
      <mesh position={[0, -0.26, 0]}>
        <capsuleGeometry args={[0.055, 0.4, 4, 8]} />
        <M color={color} />
      </mesh>
      <mesh position={[0, -0.53, 0.01]}>
        <sphereGeometry args={[0.05, 10, 8]} />
        <M color={SKIN} rough={0.7} />
      </mesh>
    </group>
  );
}

function Figure({
  look,
  head,
  armL,
  armR,
}: {
  look: SuspectLook;
  head: RefObject<THREE.Group>;
  armL: RefObject<THREE.Group>;
  armR: RefObject<THREE.Group>;
}) {
  const { outfit, color, hair, hairStyle, accessory } = look;
  const broad = outfit === 'uniform' || outfit === 'suit';
  const headY = broad ? 1.72 : 1.64;
  const shoulderX = broad ? 0.29 : outfit === 'coat' ? 0.25 : 0.21;
  const shoulderY = headY - 0.27;
  return (
    <>
      {(outfit === 'gown' || outfit === 'apron') && (
        <>
          <mesh position={[0, 0.55, 0]}>
            <cylinderGeometry args={[0.17, 0.42, 1.1, 14]} />
            <M color={color} rough={0.45} />
          </mesh>
          <mesh position={[0, 1.25, 0]}>
            <capsuleGeometry args={[0.17, 0.3, 4, 12]} />
            <M color={color} rough={0.45} />
          </mesh>
          {outfit === 'apron' && (
            <mesh position={[0, 0.75, 0.22]} rotation={[-0.2, 0, 0]}>
              <planeGeometry args={[0.36, 0.9]} />
              <M color="#e8e3d8" rough={0.9} side={THREE.DoubleSide} />
            </mesh>
          )}
        </>
      )}
      {outfit === 'coat' && (
        <>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.09, 0.12, 0.6, 10]} />
            <M color="#1a1a1e" />
          </mesh>
          <mesh position={[0, 0.72, 0]}>
            <cylinderGeometry args={[0.2, 0.24, 0.4, 12]} />
            <M color={color} />
          </mesh>
          <mesh position={[0, 1.2, 0]}>
            <capsuleGeometry args={[0.2, 0.38, 4, 12]} />
            <M color={color} rough={0.55} />
          </mesh>
        </>
      )}
      {broad && (
        <>
          {[-0.1, 0.1].map((x) => (
            <mesh key={x} position={[x, 0.45, 0]}>
              <cylinderGeometry args={[0.08, 0.07, 0.9, 8]} />
              <M color={outfit === 'suit' ? color : '#141c28'} />
            </mesh>
          ))}
          <mesh position={[0, 1.2, 0]}>
            <capsuleGeometry args={[0.24, 0.42, 4, 12]} />
            <M color={color} />
          </mesh>
          {outfit === 'suit' && (
            <mesh position={[0, 1.3, 0.22]}>
              <boxGeometry args={[0.1, 0.32, 0.04]} />
              <M color="#e8e3d8" />
            </mesh>
          )}
          {outfit === 'uniform' && (
            <mesh position={[0.12, 1.32, 0.23]}>
              <boxGeometry args={[0.07, 0.05, 0.02]} />
              <M color="#C89B55" metal={0.8} rough={0.3} />
            </mesh>
          )}
        </>
      )}

      <Arm side={-1} x={shoulderX} y={shoulderY} color={color} refObj={armL} />
      <Arm side={1} x={shoulderX} y={shoulderY} color={color} refObj={armR} />

      <group ref={head} position={[0, headY, 0]}>
        <mesh>
          <sphereGeometry args={[0.14, 16, 12]} />
          <M color={SKIN} rough={0.7} />
        </mesh>
        <mesh position={[0, -0.18, 0]}>
          <cylinderGeometry args={[0.05, 0.06, 0.1, 8]} />
          <M color={SKIN} />
        </mesh>
        {hairStyle !== 'bald' && (
          <mesh position={[0, 0.03, -0.035]} rotation={[-0.45, 0, 0]} scale={[1.06, 1, 1.06]}>
            <sphereGeometry args={[0.145, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <M color={hair} rough={0.8} />
          </mesh>
        )}
        {hairStyle === 'bun' && (
          <mesh position={[0, 0.1, -0.12]}>
            <sphereGeometry args={[0.08, 12, 10]} />
            <M color={hair} />
          </mesh>
        )}
        {(hairStyle === 'bob' || hairStyle === 'long') && (
          <mesh position={[0, hairStyle === 'long' ? -0.1 : -0.04, -0.02]}>
            <cylinderGeometry
              args={[0.16, hairStyle === 'long' ? 0.19 : 0.16, hairStyle === 'long' ? 0.36 : 0.16, 14, 1, true, Math.PI * 0.35, Math.PI * 1.3]}
            />
            <M color={hair} side={THREE.DoubleSide} />
          </mesh>
        )}
        {/* eyes, so the facing direction reads clearly */}
        {[-0.05, 0.05].map((x) => (
          <mesh key={x} position={[x, 0.02, 0.128]}>
            <sphereGeometry args={[0.016, 8, 6]} />
            <M color="#1a1412" rough={0.3} />
          </mesh>
        ))}
        {accessory === 'glasses' &&
          [-0.055, 0.055].map((x) => (
            <mesh key={x} position={[x, 0.02, 0.135]}>
              <torusGeometry args={[0.035, 0.007, 6, 16]} />
              <M color="#111" metal={0.6} />
            </mesh>
          ))}
        {accessory === 'cap' && (
          <>
            <mesh position={[0, 0.13, 0]}>
              <cylinderGeometry args={[0.15, 0.15, 0.08, 14]} />
              <M color="#111821" />
            </mesh>
            <mesh position={[0, 0.1, 0.12]}>
              <boxGeometry args={[0.22, 0.02, 0.12]} />
              <M color="#111821" />
            </mesh>
          </>
        )}
        {accessory === 'mustache' && (
          <mesh position={[0, -0.05, 0.13]}>
            <boxGeometry args={[0.1, 0.025, 0.03]} />
            <M color={hair} />
          </mesh>
        )}
      </group>

      {accessory === 'pearls' && (
        <mesh position={[0, headY - 0.22, 0.02]} rotation={[Math.PI / 2.3, 0, 0]}>
          <torusGeometry args={[0.1, 0.018, 8, 20]} />
          <M color="#f3eee2" rough={0.2} metal={0.3} />
        </mesh>
      )}
      {accessory === 'scarf' && (
        <mesh position={[0, headY - 0.24, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.13, 0.04, 8, 20]} />
          <M color="#C89B55" rough={0.9} />
        </mesh>
      )}
      {accessory === 'bowtie' && (
        <mesh position={[0, headY - 0.26, 0.22]}>
          <boxGeometry args={[0.14, 0.05, 0.03]} />
          <M color="#111" />
        </mesh>
      )}
    </>
  );
}
