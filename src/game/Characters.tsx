// Stylized-realistic 1930s–40s characters, modelled procedurally:
// sculpted torso (lathe profiles), jointed arms with hands and fingers, legs with knees,
// leather shoes, a face (nose, eyes, brows, ears, lips) and period clothing & hair.
// Animation hooks (body / head / arms) are unchanged: idle, notice, talk, flinch, nod.
import { useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Suspect, SuspectLook } from '../data/mystery';
import { Interactable } from './Interactable';
import { reactions, speech } from './registry';

const NOTICE_DIST = 6; // suspects turn toward the detective within this distance

const bump = (t: number, rise: number, fall: number) => (t < 0 ? 0 : t < rise ? t / rise : Math.max(0, 1 - (t - rise) / fall));

export function Character({ suspect, position }: { suspect: Suspect; position: [number, number, number] }) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const h = suspect.look.height ?? 1;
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

    const target = dist < NOTICE_DIST || talking ? Math.atan2(cam.x - position[0], cam.z - position[2]) : homeYaw + Math.sin(t * 0.25 + seed) * 0.6;
    let d = target - g.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    g.rotation.y += d * Math.min(1, dt * (dist < NOTICE_DIST ? 4 : 1.2));

    const r = reactions[suspect.id];
    const age = r ? (now - r.at) / 1000 : 99;
    const flinch = r?.kind === 'flinch' ? bump(age, 0.15, 1.3) : 0;
    const nod = r?.kind === 'nod' && age < 1.2 ? Math.sin(age * 12) * (1 - age / 1.2) : 0;

    if (body.current) {
      body.current.scale.set(h, h * (1 + Math.sin(t * 1.6 + seed) * 0.008), h);
      body.current.position.z = -0.3 * flinch;
      body.current.rotation.x = -0.12 * flinch;
      body.current.rotation.z = flinch > 0 ? Math.sin(age * 38) * 0.035 * flinch : 0;
    }
    if (head.current) {
      const talkNod = talking ? Math.sin(t * 6.5) * 0.05 : 0;
      head.current.rotation.x = talkNod + nod * 0.25 - flinch * 0.3;
      head.current.rotation.y = talking ? Math.sin(t * 1.3) * 0.12 : Math.sin(t * 0.5 + seed) * 0.08;
    }
    const raise = flinch * 1.3;
    if (armR.current) {
      const gesture = talking ? 0.55 + Math.sin(t * 4.2) * 0.35 : 0;
      armR.current.rotation.x = -(gesture + raise) + Math.sin(t * 1.6 + seed) * 0.03;
      armR.current.rotation.z = talking ? -0.12 - Math.sin(t * 2.1) * 0.1 : -0.06;
    }
    if (armL.current) {
      const gesture = talking ? 0.15 + Math.sin(t * 3.1 + 1) * 0.12 : 0;
      armL.current.rotation.x = -(gesture + raise * 0.9) + Math.sin(t * 1.6 + seed + 1) * 0.03;
      armL.current.rotation.z = 0.06;
    }
  });

  return (
    <Interactable id={`suspect:${suspect.id}`} position={position}>
      <group ref={root}>
        <group ref={body} scale={[h, h, h]}>
          <Figure look={suspect.look} head={head} armL={armL} armR={armR} />
        </group>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
          <circleGeometry args={[0.42, 24]} />
          <meshBasicMaterial color="#000" transparent opacity={0.4} depthWrite={false} />
        </mesh>
      </group>
    </Interactable>
  );
}

// ---------------------------------------------------------------------------- geometry helpers

type P = [number, number][];

/** Revolved surface from a [radius, y] profile. */
function lathe(profile: P, seg = 28) {
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    seg,
  );
}

/** Open, flared skirt / coat tail with soft vertical folds that deepen toward the hem. */
function foldedTube(rTop: number, rBottom: number, height: number, folds: number, depth: number, thetaLen = Math.PI * 2, thetaStart = 0) {
  const g = new THREE.CylinderGeometry(rTop, rBottom, height, 64, 8, true, thetaStart, thetaLen);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = 0.5 - y / height; // 0 at top, 1 at hem
    const a = Math.atan2(x, z);
    const k = 1 + Math.sin(a * folds) * depth * t * t;
    pos.setX(i, x * k);
    pos.setZ(i, z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** Tapered limb segment (top radius → bottom radius), origin at the top joint. */
function Limb({ len, r0, r1, mat, y = 0 }: { len: number; r0: number; r1: number; mat: THREE.Material; y?: number }) {
  return (
    <mesh position={[0, y - len / 2, 0]} material={mat}>
      <cylinderGeometry args={[r0, r1, len, 14]} />
    </mesh>
  );
}

function Sphere({ p, s, mat, r = 1, seg = 14 }: { p: [number, number, number]; s?: [number, number, number]; mat: THREE.Material; r?: number; seg?: number }) {
  return (
    <mesh position={p} scale={s} material={mat}>
      <sphereGeometry args={[r, seg, Math.max(8, Math.round(seg * 0.75))]} />
    </mesh>
  );
}

// ---------------------------------------------------------------------------- materials

function useMaterials(look: SuspectLook) {
  return useMemo(() => {
    const fabric = (color: string, rough = 0.82) => new THREE.MeshStandardMaterial({ color, roughness: rough });
    const c = new THREE.Color(look.color);
    const dark = c.clone().multiplyScalar(0.62);
    return {
      skin: new THREE.MeshStandardMaterial({ color: look.female ? '#d8ae91' : '#c99a7a', roughness: 0.55 }),
      skinShade: new THREE.MeshStandardMaterial({ color: look.female ? '#c4957a' : '#b5866a', roughness: 0.6 }),
      lips: new THREE.MeshStandardMaterial({ color: look.female ? '#8a2632' : '#9a6a5a', roughness: 0.45 }),
      eyeWhite: new THREE.MeshStandardMaterial({ color: '#ece6dc', roughness: 0.25 }),
      iris: new THREE.MeshStandardMaterial({ color: '#2a1c14', roughness: 0.15 }),
      hair: new THREE.MeshStandardMaterial({ color: look.hair, roughness: 0.55, metalness: 0.05 }),
      cloth:
        look.outfit === 'gown'
          ? new THREE.MeshPhysicalMaterial({ color: look.color, roughness: 0.6, sheen: 1, sheenColor: new THREE.Color(look.color).offsetHSL(0, 0, 0.25), sheenRoughness: 0.35 })
          : fabric(look.color),
      clothDark: fabric(`#${dark.getHexString()}`, 0.75),
      shirt: fabric('#e6e0d3', 0.7),
      tie: fabric('#5a1520', 0.5),
      trousers: fabric(look.outfit === 'uniform' ? '#141a24' : `#${dark.getHexString()}`, 0.8),
      shoe: new THREE.MeshStandardMaterial({ color: '#0e0b0a', roughness: 0.25, metalness: 0.1 }),
      stocking: new THREE.MeshStandardMaterial({ color: '#7a5a4a', roughness: 0.45, transparent: false }),
      glove: new THREE.MeshStandardMaterial({ color: '#101012', roughness: 0.3, metalness: 0.05 }),
      brass: new THREE.MeshStandardMaterial({ color: '#c89b55', roughness: 0.3, metalness: 0.9 }),
      pearl: new THREE.MeshStandardMaterial({ color: '#f1ece0', roughness: 0.18, metalness: 0.15 }),
      apron: fabric('#e8e3d8', 0.85),
      black: new THREE.MeshStandardMaterial({ color: '#0d0d10', roughness: 0.35, metalness: 0.4 }),
    };
  }, [look]);
}

type Mats = ReturnType<typeof useMaterials>;

// ---------------------------------------------------------------------------- body parts

const SHOULDER_Y = 1.43;

function torsoProfile(female: boolean, bottom: number): P {
  return female
    ? [
        [0.0, bottom],
        [0.165, bottom],
        [0.175, 0.9],
        [0.15, 1.0],
        [0.118, 1.09],
        [0.135, 1.2],
        [0.16, 1.29],
        [0.155, 1.36],
        [0.15, 1.42],
        [0.1, 1.47],
        [0.055, 1.5],
        [0.0, 1.5],
      ]
    : [
        [0.0, bottom],
        [0.17, bottom],
        [0.175, 0.92],
        [0.16, 1.02],
        [0.155, 1.1],
        [0.18, 1.24],
        [0.19, 1.34],
        [0.185, 1.41],
        [0.13, 1.47],
        [0.062, 1.5],
        [0.0, 1.5],
      ];
}

/** Shoe: leather sole, rounded toe cap and heel. Women's pumps get a raised heel. */
function Shoe({ m, x, female }: { m: Mats; x: number; female: boolean }) {
  return (
    <group position={[x, 0, 0.02]}>
      <mesh position={[0, female ? 0.035 : 0.015, 0.05]} material={m.shoe}>
        <boxGeometry args={[female ? 0.07 : 0.095, female ? 0.012 : 0.028, female ? 0.17 : 0.24]} />
      </mesh>
      <Sphere p={[0, female ? 0.05 : 0.05, female ? 0.08 : 0.1]} s={female ? [0.034, 0.025, 0.06] : [0.048, 0.04, 0.09]} mat={m.shoe} />
      <mesh position={[0, female ? 0.05 : 0.055, -0.02]} material={m.shoe}>
        <boxGeometry args={[female ? 0.062 : 0.09, female ? 0.04 : 0.07, female ? 0.08 : 0.11]} />
      </mesh>
      {female && (
        <mesh position={[0, 0.025, -0.05]} material={m.shoe}>
          <cylinderGeometry args={[0.012, 0.008, 0.05, 8]} />
        </mesh>
      )}
    </group>
  );
}

/** Leg from hip joint to ankle, with a knee. */
function Leg({ x, female, legMat }: { x: number; female: boolean; legMat: THREE.Material }) {
  const hip = female ? 0.9 : 0.92;
  const thigh = hip - 0.5;
  return (
    <group position={[x, hip, 0]}>
      <Limb len={thigh} r0={female ? 0.075 : 0.082} r1={female ? 0.05 : 0.058} mat={legMat} />
      <Sphere p={[0, -thigh, 0.004]} r={female ? 0.05 : 0.058} mat={legMat} seg={10} />
      <Limb y={-thigh} len={0.42} r0={female ? 0.05 : 0.056} r1={female ? 0.032 : 0.045} mat={legMat} />
    </group>
  );
}

/** Hand with palm, four fingers and a thumb (relaxed, slightly curled). */
function Hand({ m, side, mat }: { m: Mats; side: 1 | -1; mat: THREE.Material }) {
  return (
    <group rotation={[0.15, 0, 0]}>
      <Sphere p={[0, -0.045, 0.004]} s={[0.04, 0.052, 0.018]} mat={mat} seg={12} />
      {[-0.024, -0.008, 0.008, 0.024].map((fx, i) => (
        <mesh key={i} position={[fx, -0.11 + Math.abs(fx) * 0.5, 0.01]} rotation={[0.35, 0, 0]} material={mat}>
          <capsuleGeometry args={[0.0075, i === 0 || i === 3 ? 0.035 : 0.045, 3, 6]} />
        </mesh>
      ))}
      <mesh position={[side * -0.036, -0.055, 0.018]} rotation={[0.5, 0, side * 0.6]} material={mat}>
        <capsuleGeometry args={[0.009, 0.03, 3, 6]} />
      </mesh>
      {mat === m.skin && <Sphere p={[0, -0.04, 0.02]} s={[0.032, 0.03, 0.004]} mat={m.skinShade} seg={8} />}
    </group>
  );
}

/** Arm hanging from the shoulder pivot: sleeve, elbow, forearm, cuff and hand. */
function Arm({
  m,
  side,
  x,
  refObj,
  sleeve,
  forearm,
  hand,
  cuff,
}: {
  m: Mats;
  side: 1 | -1;
  x: number;
  refObj: RefObject<THREE.Group>;
  sleeve: THREE.Material;
  forearm: THREE.Material;
  hand: THREE.Material;
  cuff?: boolean;
}) {
  return (
    <group ref={refObj} position={[x * side, SHOULDER_Y - 0.02, -0.01]}>
      <Sphere p={[0, -0.01, 0]} r={0.05} mat={sleeve} seg={12} />
      <Limb len={0.29} r0={0.05} r1={0.045} mat={sleeve} />
      <group position={[0, -0.29, 0]} rotation={[-0.18, 0, 0]}>
        <Sphere p={[0, 0, 0]} r={0.045} mat={forearm} seg={10} />
        <Limb len={0.26} r0={0.044} r1={0.034} mat={forearm} />
        {cuff && (
          <mesh position={[0, -0.235, 0]} material={m.shirt}>
            <cylinderGeometry args={[0.037, 0.037, 0.035, 12]} />
          </mesh>
        )}
        <group position={[0, -0.255, 0]}>
          <Hand m={m} side={side} mat={hand} />
        </group>
      </group>
    </group>
  );
}

/** Head with face features and period hair. Origin at the centre of the skull. */
function Head({ look, m, refObj, y }: { look: SuspectLook; m: Mats; refObj: RefObject<THREE.Group>; y: number }) {
  const { female, hairStyle, accessory } = look;
  const bobGeo = useMemo(() => (hairStyle === 'bob' || hairStyle === 'long' ? foldedTube(0.098, hairStyle === 'long' ? 0.13 : 0.112, hairStyle === 'long' ? 0.3 : 0.15, 18, 0.1, Math.PI * 1.36, Math.PI * 0.32) : null), [hairStyle]);
  return (
    <group ref={refObj} position={[0, y, 0]}>
      {/* skull + jaw */}
      <Sphere p={[0, 0.01, 0]} s={[0.094, 0.11, 0.104]} mat={m.skin} seg={20} />
      <Sphere p={[0, -0.05, 0.018]} s={female ? [0.07, 0.062, 0.08] : [0.078, 0.068, 0.085]} mat={m.skin} seg={16} />
      {/* ears */}
      {[-1, 1].map((s) => (
        <Sphere key={s} p={[s * 0.093, 0.0, -0.005]} s={[0.012, 0.03, 0.02]} mat={m.skinShade} seg={10} />
      ))}
      {/* nose */}
      <mesh position={[0, -0.008, 0.098]} rotation={[-0.35, 0, 0]} material={m.skin}>
        <coneGeometry args={[female ? 0.014 : 0.017, 0.05, 8]} />
      </mesh>
      <Sphere p={[0, -0.03, 0.108]} r={female ? 0.012 : 0.015} mat={m.skin} seg={10} />
      {/* eyes: white, iris, upper lid; brows */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.036, 0.018, 0.082]}>
          <Sphere p={[0, 0, 0]} s={[0.017, 0.012, 0.012]} mat={m.eyeWhite} seg={12} />
          <Sphere p={[0, -0.0005, 0.0095]} r={0.0068} mat={m.iris} seg={10} />
          <Sphere p={[0.002, 0.0025, 0.0158]} r={0.0016} mat={m.eyeWhite} seg={6} />
          <mesh position={[0, 0.0105, 0.006]} rotation={[0.5, 0, 0]} material={m.skinShade}>
            <boxGeometry args={[0.034, 0.004, 0.014]} />
          </mesh>
          <mesh position={[0, 0.026, 0.008]} rotation={[0, 0, s * (female ? -0.18 : -0.08)]} material={m.hair}>
            <boxGeometry args={[0.032, female ? 0.005 : 0.008, 0.008]} />
          </mesh>
        </group>
      ))}
      {/* lips */}
      <Sphere p={[0, -0.057, 0.088]} s={female ? [0.022, 0.0075, 0.01] : [0.024, 0.005, 0.009]} mat={m.lips} seg={12} />
      {/* hair */}
      {hairStyle !== 'bald' && (
        <Sphere p={[0, 0.028, -0.008]} s={female ? [0.1, 0.098, 0.11] : [0.099, 0.095, 0.108]} mat={m.hair} seg={20} />
      )}
      {hairStyle === 'short' && (
        <>
          {/* side part + sideburns */}
          <mesh position={[0.03, 0.12, 0.02]} rotation={[0, 0, 0.2]} material={m.hair}>
            <boxGeometry args={[0.07, 0.012, 0.09]} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.09, -0.005, 0.03]} material={m.hair}>
              <boxGeometry args={[0.01, 0.04, 0.025]} />
            </mesh>
          ))}
        </>
      )}
      {hairStyle === 'bun' && (
        <>
          <Sphere p={[0, 0.03, -0.11]} s={[0.055, 0.05, 0.045]} mat={m.hair} seg={14} />
          <mesh position={[0, 0.03, -0.09]} rotation={[0, 0, 0]} material={m.hair}>
            <torusGeometry args={[0.048, 0.012, 8, 20]} />
          </mesh>
        </>
      )}
      {bobGeo && <mesh geometry={bobGeo} position={[0, hairStyle === 'long' ? -0.07 : -0.018, -0.008]} scale={[1, 1, 1.08]} material={m.hair} />}
      {(hairStyle === 'bob' || hairStyle === 'long') && (
        // finger waves across the crown
        [0, 1, 2].map((i) => (
          <mesh key={i} position={[-0.02 + i * 0.03, 0.11 - i * 0.012, 0.03 - i * 0.01]} rotation={[0.3, 0, 0.5]} material={m.hair}>
            <torusGeometry args={[0.035, 0.008, 6, 12, Math.PI]} />
          </mesh>
        ))
      )}
      {/* accessories on the head */}
      {accessory === 'glasses' && (
        <group position={[0, 0.018, 0.1]}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.036, 0, 0]} material={m.black}>
              <torusGeometry args={[0.022, 0.0028, 6, 20]} />
            </mesh>
          ))}
          <mesh position={[0, 0.004, 0]} material={m.black}>
            <boxGeometry args={[0.028, 0.004, 0.004]} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={'t' + s} position={[s * 0.07, 0, -0.045]} material={m.black}>
              <boxGeometry args={[0.004, 0.004, 0.1]} />
            </mesh>
          ))}
        </group>
      )}
      {accessory === 'cap' && (
        <group position={[0, 0.085, 0.005]} rotation={[-0.08, 0, 0]}>
          <mesh material={m.clothDark}>
            <cylinderGeometry args={[0.118, 0.105, 0.07, 24]} />
          </mesh>
          <mesh position={[0, 0.04, 0]} material={m.clothDark}>
            <cylinderGeometry args={[0.125, 0.118, 0.02, 24]} />
          </mesh>
          <mesh position={[0, -0.026, 0]} material={m.black}>
            <cylinderGeometry args={[0.107, 0.107, 0.02, 24]} />
          </mesh>
          <mesh position={[0, -0.035, 0.1]} rotation={[0.25, 0, 0]} scale={[1, 0.15, 0.55]} material={m.black}>
            <sphereGeometry args={[0.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
          <mesh position={[0, 0.005, 0.11]} material={m.brass}>
            <boxGeometry args={[0.03, 0.03, 0.006]} />
          </mesh>
        </group>
      )}
      {accessory === 'mustache' && (
        <group position={[0, -0.042, 0.1]}>
          {[-1, 1].map((s) => (
            <Sphere key={s} p={[s * 0.016, 0, 0]} s={[0.019, 0.006, 0.008]} mat={m.hair} seg={10} />
          ))}
        </group>
      )}
    </group>
  );
}

/** Jacket front details: shirt V, lapels, tie or bow tie, buttons, pocket square. */
function JacketFront({ m, female, bowtie, tie }: { m: Mats; female: boolean; bowtie: boolean; tie: boolean }) {
  const z = female ? 0.105 : 0.122;
  return (
    <group>
      {/* shirt V */}
      <mesh position={[0, 1.4, z - 0.004]} rotation={[Math.PI - 0.15, 0, 0]} scale={[1, 1, 0.3]} material={m.shirt}>
        <coneGeometry args={[0.045, 0.15, 3, 1]} />
      </mesh>
      {/* lapels */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.052, 1.36, z + 0.008]} rotation={[-0.12, 0, s * 0.36]} material={m.clothDark}>
          <boxGeometry args={[0.032, 0.19, 0.01]} />
        </mesh>
      ))}
      {tie && !bowtie && (
        <>
          <mesh position={[0, 1.44, z + 0.02]} material={m.tie}>
            <boxGeometry args={[0.026, 0.026, 0.014]} />
          </mesh>
          <mesh position={[0, 1.33, z + 0.016]} rotation={[-0.12, 0, 0]} material={m.tie}>
            <boxGeometry args={[0.03, 0.2, 0.008]} />
          </mesh>
        </>
      )}
      {bowtie && (
        <group position={[0, 1.45, z + 0.02]}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.025, 0, 0]} rotation={[0, 0, s * Math.PI / 2]} material={m.black}>
              <coneGeometry args={[0.018, 0.04, 4]} />
            </mesh>
          ))}
          <Sphere p={[0, 0, 0.004]} r={0.01} mat={m.black} seg={8} />
        </group>
      )}
      {/* buttons */}
      {[1.12, 1.03].map((y) => (
        <Sphere key={y} p={[0.012, y, z + 0.018]} r={0.009} mat={m.black} seg={8} />
      ))}
      {!female && (
        <mesh position={[-0.11, 1.32, z - 0.008]} rotation={[0, 0, 0.1]} material={m.shirt}>
          <boxGeometry args={[0.05, 0.02, 0.01]} />
        </mesh>
      )}
    </group>
  );
}

function Figure({ look, head, armL, armR }: { look: SuspectLook; head: RefObject<THREE.Group>; armL: RefObject<THREE.Group>; armR: RefObject<THREE.Group> }) {
  const m = useMaterials(look);
  const { female, outfit, accessory } = look;
  const longSkirt = outfit === 'gown';
  const dress = outfit === 'apron';
  const coat = outfit === 'coat';
  const jacket = outfit === 'suit' || outfit === 'uniform';

  const geo = useMemo(() => {
    const torsoBottom = jacket ? 0.8 : coat ? 0.86 : 0.98;
    return {
      torso: lathe(torsoProfile(female, torsoBottom)),
      skirt: longSkirt ? foldedTube(0.13, 0.36, 1.06, 11, 0.09) : dress ? foldedTube(0.13, 0.27, 0.72, 9, 0.06) : null,
      coatTail: coat ? foldedTube(0.166, 0.25, 0.54, 8, 0.05) : null,
      hips: jacket ? lathe([[0, 0.78], [0.17, 0.78], [0.175, 0.82]]) : null,
      neck: lathe([[0.052, 0], [0.05, 0.08], [0.048, 0.12]], 16),
      apronFront: dress ? foldedTube(0.14, 0.24, 0.62, 6, 0.04, Math.PI * 0.62, -Math.PI * 0.31) : null,
    };
  }, [female, jacket, coat, longSkirt, dress]);

  const shoulderX = female ? 0.172 : 0.222;
  const headY = 1.655;
  // sleeves: gown = bare upper arm + long satin gloves; others = fabric sleeves
  const sleeve = longSkirt ? m.skin : m.cloth;
  const forearm = longSkirt ? m.glove : m.cloth;
  const hand = longSkirt ? m.glove : m.skin;
  const legMat = female ? m.stocking : m.trousers;

  return (
    <>
      {/* legs + shoes (hidden under floor-length gowns except the toes) */}
      {!longSkirt && (
        <>
          <Leg x={-0.09} female={female} legMat={legMat} />
          <Leg x={0.09} female={female} legMat={legMat} />
        </>
      )}
      <Shoe m={m} x={-0.09} female={female} />
      <Shoe m={m} x={0.09} female={female} />

      {/* torso */}
      <mesh geometry={geo.torso} scale={[female ? 1.08 : 1.16, 1, female ? 0.7 : 0.68]} material={m.cloth} />
      {geo.hips && <mesh geometry={geo.hips} scale={[1.16, 1, 0.7]} material={m.cloth} />}
      {geo.skirt && <mesh geometry={geo.skirt} position={[0, longSkirt ? 0.56 : 0.68, 0]} scale={[1.05, 1, 0.85]} material={m.cloth} />}
      {geo.coatTail && <mesh geometry={geo.coatTail} position={[0, 0.6, 0]} scale={[1.08, 1, 0.72]} material={m.cloth} />}
      {geo.apronFront && <mesh geometry={geo.apronFront} position={[0, 0.72, 0.012]} scale={[1.06, 1, 0.88]} material={m.apron} />}
      {dress && (
        <>
          <mesh position={[0, 1.24, 0.11]} rotation={[-0.08, 0, 0]} material={m.apron}>
            <boxGeometry args={[0.2, 0.26, 0.008]} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.1, 1.33, 0.06]} rotation={[0.4, 0, 0]} material={m.apron}>
              <boxGeometry args={[0.03, 0.006, 0.18]} />
            </mesh>
          ))}
          <mesh position={[0, 1.08, 0]} scale={[1.08, 1, 0.75]} material={m.apron}>
            <cylinderGeometry args={[0.128, 0.128, 0.04, 24, 1, true]} />
          </mesh>
        </>
      )}

      {/* jacket / coat details */}
      {(jacket || coat) && <JacketFront m={m} female={female} bowtie={accessory === 'bowtie'} tie={outfit === 'suit' || outfit === 'uniform'} />}
      {(outfit === 'uniform' || coat) && (
        <>
          <mesh position={[0, coat ? 1.06 : 1.05, 0]} scale={[1.16, 1, 0.72]} material={coat ? m.clothDark : m.black}>
            <cylinderGeometry args={[0.162, 0.162, 0.05, 28, 1, true]} />
          </mesh>
          <mesh position={[0, coat ? 1.06 : 1.05, 0.118]} material={m.brass}>
            <boxGeometry args={[0.05, 0.04, 0.01]} />
          </mesh>
        </>
      )}
      {outfit === 'uniform' &&
        [-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.16, 1.47, 0]} rotation={[0, 0, s * -0.2]} material={m.clothDark}>
            <boxGeometry args={[0.1, 0.014, 0.1]} />
          </mesh>
        ))}
      {outfit === 'uniform' && (
        <mesh position={[0.1, 1.3, 0.13]} material={m.brass}>
          <boxGeometry args={[0.04, 0.05, 0.006]} />
        </mesh>
      )}
      {longSkirt && (
        // gown neckline: bare shoulders + collarbone
        <mesh position={[0, 1.43, 0]} scale={[1.08, 1, 0.68]} material={m.skin}>
          <cylinderGeometry args={[0.1, 0.15, 0.07, 24]} />
        </mesh>
      )}

      {/* neck */}
      <mesh geometry={geo.neck} position={[0, 1.47, 0.005]} material={m.skin} />
      {/* shirt collar for jackets */}
      {jacket && (
        <mesh position={[0, 1.515, 0.005]} material={m.shirt}>
          <cylinderGeometry args={[0.058, 0.064, 0.05, 16, 1, true]} />
        </mesh>
      )}

      {/* arms */}
      <Arm m={m} side={-1} x={shoulderX} refObj={armL} sleeve={sleeve} forearm={forearm} hand={hand} cuff={jacket} />
      <Arm m={m} side={1} x={shoulderX} refObj={armR} sleeve={sleeve} forearm={forearm} hand={hand} cuff={jacket} />

      <Head look={look} m={m} refObj={head} y={headY} />

      {/* neck jewellery & scarves */}
      {accessory === 'pearls' &&
        Array.from({ length: 22 }).map((_, i) => {
          const a = (i / 22) * Math.PI * 2;
          return <Sphere key={i} p={[Math.sin(a) * 0.085, 1.455 - Math.max(0, Math.cos(a)) * 0.06, Math.cos(a) * 0.065 + 0.01]} r={0.0085} mat={m.pearl} seg={8} />;
        })}
      {accessory === 'scarf' && (
        <>
          <mesh position={[0, 1.49, 0.005]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.85, 1]} material={m.tie}>
            <torusGeometry args={[0.075, 0.03, 10, 24]} />
          </mesh>
          <mesh position={[0.05, 1.34, 0.11]} rotation={[-0.1, 0, -0.12]} material={m.tie}>
            <boxGeometry args={[0.06, 0.22, 0.015]} />
          </mesh>
        </>
      )}
    </>
  );
}
