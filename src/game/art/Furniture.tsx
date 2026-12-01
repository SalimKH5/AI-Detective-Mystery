// Procedural Art Deco furniture with real construction details: drawers, brass pulls, turned
// legs (lathe geometry), mouldings, marble tops. Shared materials keep it cheap to render.
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { MAT } from './materials';

type V3 = [number, number, number];

/** Box with a shared material. */
export function Bx({ p, s, m, r }: { p: V3; s: V3; m: THREE.Material; r?: V3 }) {
  return (
    <mesh position={p} rotation={r} material={m}>
      <boxGeometry args={s} />
    </mesh>
  );
}

/** Lathe (turned) solid from a [radius, height] profile. */
export function Lathe({ profile, m, p, segments = 24, r }: { profile: [number, number][]; m: THREE.Material; p?: V3; segments?: number; r?: V3 }) {
  const geo = useMemo(() => new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), segments), [profile, segments]);
  return <mesh geometry={geo} material={m} position={p} rotation={r} />;
}

// Common turned-leg profile (ball foot, taper, collar).
const LEG: [number, number][] = [
  [0, 0],
  [0.028, 0],
  [0.034, 0.025],
  [0.024, 0.05],
  [0.02, 0.32],
  [0.03, 0.36],
  [0.03, 0.4],
  [0.026, 0.42],
  [0, 0.42],
];
const scaledLeg = (h: number) => LEG.map(([r, y]) => [r, (y / 0.42) * h] as [number, number]);

function Pull({ p, w = 0.12, rotY = 0 }: { p: V3; w?: number; rotY?: number }) {
  return (
    <group position={p} rotation={[0, rotY, 0]}>
      <Bx p={[0, 0, 0.012]} s={[w, 0.018, 0.012]} m={MAT.brass()} />
      <Bx p={[-w / 2 + 0.008, 0, 0.006]} s={[0.014, 0.022, 0.012]} m={MAT.brass()} />
      <Bx p={[w / 2 - 0.008, 0, 0.006]} s={[0.014, 0.022, 0.012]} m={MAT.brass()} />
    </group>
  );
}

function Drawer({ p, w, h }: { p: V3; w: number; h: number }) {
  return (
    <group position={p}>
      <Bx p={[0, 0, 0.01]} s={[w, h, 0.02]} m={MAT.mahogany()} />
      <Bx p={[0, 0, 0.022]} s={[w - 0.05, h - 0.05, 0.008]} m={MAT.mahoganyDark()} />
      <Pull p={[0, 0, 0.026]} w={Math.min(0.14, w * 0.35)} />
    </group>
  );
}

/** Partner's desk: two pedestals with drawers, green leather writing surface, moulded top. */
export function MahoganyDesk() {
  const W = 2.2;
  const D = 1.0;
  const top = 0.78;
  return (
    <group>
      {/* top with moulded edge and leather inlay */}
      <Bx p={[0, top, 0]} s={[W, 0.05, D]} m={MAT.mahogany()} />
      <Bx p={[0, top - 0.035, 0]} s={[W + 0.03, 0.025, D + 0.03]} m={MAT.mahoganyDark()} />
      <Bx p={[0, top + 0.027, 0]} s={[W - 0.3, 0.004, D - 0.24]} m={MAT.velvetGreen()} />
      {/* pedestals */}
      {[-1, 1].map((sx) => (
        <group key={sx} position={[sx * 0.76, 0, 0]}>
          <Bx p={[0, 0.39, 0]} s={[0.62, 0.66, D - 0.08]} m={MAT.mahoganyDark()} />
          <Bx p={[0, 0.04, 0]} s={[0.68, 0.08, D - 0.02]} m={MAT.mahogany()} />
          {[0, 1, 2].map((i) => (
            <Drawer key={i} p={[0, 0.62 - i * 0.2, D / 2 - 0.04]} w={0.56} h={0.18} />
          ))}
          {[0, 1, 2].map((i) => (
            <Drawer key={'b' + i} p={[0, 0.62 - i * 0.2, -D / 2 + 0.04]} w={0.56} h={0.18} />
          ))}
        </group>
      ))}
      {/* central drawer + modesty panel */}
      <Drawer p={[0, top - 0.1, D / 2 - 0.04]} w={0.8} h={0.1} />
      <Bx p={[0, 0.45, -0.05]} s={[0.9, 0.55, 0.03]} m={MAT.mahoganyDark()} />
    </group>
  );
}

/** Brass banker's lamp with a green glass shade (local origin on the desk surface). */
export function BankersLamp({ p, rotY = 0 }: { p: V3; rotY?: number }) {
  const shade = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.1, 0.1, 0.36, 24, 1, true, 0, Math.PI);
    g.rotateZ(Math.PI / 2);
    return g;
  }, []);
  return (
    <group position={p} rotation={[0, rotY, 0]}>
      <Lathe profile={[[0, 0], [0.11, 0], [0.11, 0.015], [0.07, 0.03], [0.02, 0.05], [0, 0.05]]} m={MAT.brass()} />
      <Bx p={[0, 0.17, 0]} s={[0.022, 0.26, 0.022]} m={MAT.brass()} />
      <mesh geometry={shade} position={[0, 0.32, 0.03]} material={MAT.greenGlass()} />
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.18, 0.32, 0.03]} rotation={[0, Math.PI / 2, 0]} material={MAT.brass()}>
          <circleGeometry args={[0.1, 24, 0, Math.PI]} />
        </mesh>
      ))}
      <mesh position={[0, 0.27, 0.03]} rotation={[0, 0, Math.PI / 2]} material={MAT.bulb()}>
        <cylinderGeometry args={[0.025, 0.025, 0.25, 12]} />
      </mesh>
      <Bx p={[0.06, 0.18, 0.09]} s={[0.004, 0.1, 0.004]} m={MAT.brass()} />
      <mesh position={[0.06, 0.12, 0.09]} material={MAT.brass()}>
        <sphereGeometry args={[0.01, 8, 6]} />
      </mesh>
    </group>
  );
}

/** Hall console: black marble top, stepped mahogany body with fluted front, brass sabots. */
export function DecoConsole({ p, rotY = 0 }: { p: V3; rotY?: number }) {
  return (
    <group position={p} rotation={[0, rotY, 0]}>
      <Bx p={[0, 0.88, 0]} s={[1.85, 0.04, 0.5]} m={MAT.marbleBlack()} />
      <Bx p={[0, 0.84, 0]} s={[1.75, 0.04, 0.44]} m={MAT.brass()} />
      <Bx p={[0, 0.55, -0.02]} s={[1.6, 0.56, 0.38]} m={MAT.mahogany()} />
      {Array.from({ length: 11 }).map((_, i) => (
        <Bx key={i} p={[-0.7 + i * 0.14, 0.55, 0.175]} s={[0.05, 0.5, 0.014]} m={MAT.mahoganyDark()} />
      ))}
      <Pull p={[-0.4, 0.55, 0.19]} />
      <Pull p={[0.4, 0.55, 0.19]} />
      {[-0.72, 0.72].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <Bx p={[0, 0.14, 0]} s={[0.12, 0.28, 0.32]} m={MAT.mahoganyDark()} />
          <Bx p={[0, 0.02, 0]} s={[0.14, 0.04, 0.34]} m={MAT.brass()} />
        </group>
      ))}
    </group>
  );
}

/** Art Deco table lamp: stepped brass base, ivory glass fan shade, warm light. */
export function DecoTableLamp({ p, light = 2.5 }: { p: V3; light?: number }) {
  return (
    <group position={p}>
      {[0, 1, 2].map((i) => (
        <Bx key={i} p={[0, 0.015 + i * 0.03, 0]} s={[0.22 - i * 0.05, 0.03, 0.14 - i * 0.03]} m={MAT.brass()} />
      ))}
      <Bx p={[0, 0.2, 0]} s={[0.025, 0.25, 0.025]} m={MAT.brass()} />
      <Lathe p={[0, 0.3, 0]} profile={[[0.05, 0], [0.18, 0.02], [0.16, 0.14], [0.06, 0.18], [0.05, 0.18]]} m={MAT.glassFrosted()} segments={8} />
      <pointLight position={[0, 0.36, 0]} color="#ffcf8a" intensity={light} distance={4} decay={1.6} />
    </group>
  );
}

/** Fluted black-marble pedestal with a lacquered vase. */
export function PedestalVase({ p }: { p: V3 }) {
  return (
    <group position={p}>
      <Bx p={[0, 0.05, 0]} s={[0.5, 0.1, 0.5]} m={MAT.marbleBlack()} />
      <Lathe p={[0, 0.1, 0]} profile={[[0.17, 0], [0.17, 0.82], [0, 0.82]]} m={MAT.marbleBlack()} segments={16} />
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <Bx key={i} p={[Math.cos(a) * 0.168, 0.5, Math.sin(a) * 0.168]} s={[0.012, 0.66, 0.012]} m={MAT.brassDark()} />;
      })}
      <Bx p={[0, 0.95, 0]} s={[0.46, 0.06, 0.46]} m={MAT.marbleBlack()} />
      <Bx p={[0, 0.92, 0]} s={[0.42, 0.012, 0.42]} m={MAT.brass()} />
      <Lathe
        p={[0, 0.98, 0]}
        profile={[[0, 0], [0.07, 0], [0.12, 0.08], [0.15, 0.2], [0.12, 0.32], [0.055, 0.4], [0.05, 0.46], [0.075, 0.5], [0.07, 0.51], [0, 0.51]]}
        m={MAT.ebony()}
        segments={28}
      />
      <Lathe p={[0, 1.45, 0]} profile={[[0.05, 0], [0.078, 0.03], [0.072, 0.035]]} m={MAT.brass()} segments={28} />
      <Lathe p={[0, 1.17, 0]} profile={[[0.148, 0], [0.152, 0.02], [0.148, 0.04]]} m={MAT.brass()} segments={28} />
    </group>
  );
}

/** Oval coffee table with brass-trimmed edge, turned legs and a lower shelf. */
export function CoffeeTable({ p, rotY = 0 }: { p: V3; rotY?: number }) {
  return (
    <group position={p} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.37, 0]} scale={[0.45, 1, 0.75]} material={MAT.mahogany()}>
        <cylinderGeometry args={[1, 1, 0.04, 40]} />
      </mesh>
      <mesh position={[0, 0.348, 0]} scale={[0.46, 1, 0.76]} material={MAT.brass()}>
        <cylinderGeometry args={[1, 1, 0.012, 40]} />
      </mesh>
      <mesh position={[0, 0.1, 0]} scale={[0.36, 1, 0.62]} material={MAT.mahoganyDark()}>
        <cylinderGeometry args={[1, 1, 0.025, 32]} />
      </mesh>
      {[
        [0.28, 0.42],
        [-0.28, 0.42],
        [0.28, -0.42],
        [-0.28, -0.42],
      ].map(([x, z]) => (
        <Lathe key={`${x}${z}`} p={[x, 0, z]} profile={scaledLeg(0.35)} m={MAT.mahoganyDark()} segments={12} />
      ))}
    </group>
  );
}

/** Writing secretary (bureau) with three drawers; top at y = 1.0. */
export function Secretary({ p, rotY = 0 }: { p: V3; rotY?: number }) {
  return (
    <group position={p} rotation={[0, rotY, 0]}>
      <Bx p={[0, 0.98, 0]} s={[1.24, 0.04, 0.62]} m={MAT.mahogany()} />
      <Bx p={[0, 0.95, 0]} s={[1.2, 0.03, 0.6]} m={MAT.brass()} />
      <Bx p={[0, 0.52, -0.01]} s={[1.16, 0.84, 0.56]} m={MAT.mahoganyDark()} />
      {[0, 1, 2].map((i) => (
        <Drawer key={i} p={[0, 0.8 - i * 0.26, 0.27]} w={1.06} h={0.24} />
      ))}
      {[-0.55, 0.55].map((x) => (
        <Lathe key={x} p={[x, 0, 0.24]} profile={scaledLeg(0.1)} m={MAT.mahogany()} segments={10} />
      ))}
      <Bx p={[0, 0.06, -0.01]} s={[1.2, 0.08, 0.58]} m={MAT.mahogany()} />
    </group>
  );
}

/** Two-door side cabinet with inset panels, brass knobs and black marble top (height 1.0). */
export function SideCabinet({ p, rotY = 0 }: { p: V3; rotY?: number }) {
  return (
    <group position={p} rotation={[0, rotY, 0]}>
      <Bx p={[0, 0.98, 0]} s={[1.04, 0.04, 0.52]} m={MAT.marbleBlack()} />
      <Bx p={[0, 0.5, 0]} s={[0.98, 0.92, 0.46]} m={MAT.mahoganyDark()} />
      {[-0.24, 0.24].map((x) => (
        <group key={x} position={[x, 0.52, 0.235]}>
          <Bx p={[0, 0, 0]} s={[0.46, 0.8, 0.02]} m={MAT.mahogany()} />
          <Bx p={[0, 0, 0.014]} s={[0.36, 0.68, 0.01]} m={MAT.mahoganyDark()} />
          <mesh position={[x > 0 ? -0.18 : 0.18, 0, 0.03]} material={MAT.brass()}>
            <sphereGeometry args={[0.02, 12, 10]} />
          </mesh>
        </group>
      ))}
      <Bx p={[0, 0.02, 0]} s={[1.02, 0.04, 0.5]} m={MAT.ebony()} />
    </group>
  );
}

/** Brass umbrella stand (lathe) — the umbrella clue sits in it. */
export function UmbrellaStand({ p }: { p: V3 }) {
  return (
    <group position={p}>
      <Lathe
        profile={[[0, 0], [0.15, 0], [0.16, 0.02], [0.14, 0.05], [0.14, 0.52], [0.16, 0.56], [0.17, 0.6], [0.155, 0.6], [0.13, 0.56], [0.13, 0.06], [0, 0.06]]}
        m={MAT.brass()}
        segments={32}
      />
      {[0.18, 0.38].map((y) => (
        <Lathe key={y} p={[0, y, 0]} profile={[[0.142, 0], [0.152, 0.015], [0.142, 0.03]]} m={MAT.brassDark()} segments={32} />
      ))}
    </group>
  );
}

/** Turned coat stand with hooks, a fedora and a trench coat. */
export function CoatStand({ p }: { p: V3 }) {
  const hook = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.12, 0.02, 0), new THREE.Vector3(0.17, 0.1, 0)]);
    return new THREE.TubeGeometry(curve, 8, 0.01, 6, false);
  }, []);
  return (
    <group position={p}>
      <Lathe profile={[[0, 0], [0.22, 0], [0.22, 0.03], [0.05, 0.06], [0.03, 0.1], [0.025, 1.7], [0.04, 1.76], [0.03, 1.82], [0, 1.82]]} m={MAT.mahoganyDark()} segments={20} />
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} geometry={hook} position={[0, 1.62, 0]} rotation={[0, (i * Math.PI) / 2, 0]} material={MAT.brass()} />
      ))}
      {/* fedora */}
      <group position={[0.16, 1.74, 0]} rotation={[0, 0, -0.35]}>
        <Lathe profile={[[0, 0.11], [0.06, 0.12], [0.085, 0.1], [0.09, 0.03], [0.165, 0.02], [0.17, 0.005], [0.15, 0], [0, 0]]} m={MAT.ebony()} segments={28} />
        <Lathe p={[0, 0.03, 0]} profile={[[0.092, 0], [0.092, 0.025]]} m={MAT.velvetBurgundy()} segments={28} />
      </group>
      {/* trench coat hanging from a hook */}
      <Lathe
        p={[-0.13, 0.55, 0]}
        profile={[[0, 1.07], [0.06, 1.06], [0.12, 0.98], [0.15, 0.7], [0.18, 0.3], [0.2, 0], [0, 0]]}
        m={new THREE.MeshStandardMaterial({ color: '#6b5a44', roughness: 0.9 })}
        segments={14}
      />
    </group>
  );
}

/** Black marble fireplace with mantel, brass fender, andirons and logs (origin: wall face, facing +x). */
export function MarbleFireplace({ children }: { children?: ReactNode }) {
  return (
    <group>
      {/* surround */}
      <Bx p={[0.16, 0.7, -0.95]} s={[0.32, 1.4, 0.36]} m={MAT.marbleBlack()} />
      <Bx p={[0.16, 0.7, 0.95]} s={[0.32, 1.4, 0.36]} m={MAT.marbleBlack()} />
      <Bx p={[0.16, 1.28, 0]} s={[0.32, 0.24, 1.6]} m={MAT.marbleBlack()} />
      {/* stepped Art Deco mantel */}
      <Bx p={[0.22, 1.43, 0]} s={[0.46, 0.06, 2.4]} m={MAT.marbleBlack()} />
      <Bx p={[0.2, 1.47, 0]} s={[0.4, 0.02, 2.3]} m={MAT.brass()} />
      {[-0.75, 0.75].map((z) => (
        <Bx key={z} p={[0.34, 0.7, z]} s={[0.02, 1.2, 0.04]} m={MAT.brass()} />
      ))}
      {/* firebox */}
      <Bx p={[-0.05, 0.6, 0]} s={[0.1, 1.2, 1.6]} m={MAT.ebony()} />
      <Bx p={[0.32, 0.02, 0]} s={[0.7, 0.04, 2.3]} m={MAT.marbleBlack()} />
      {/* fender */}
      <Bx p={[0.62, 0.08, 0]} s={[0.02, 0.1, 1.5]} m={MAT.brass()} />
      {[-0.75, 0.75].map((z) => (
        <Bx key={z} p={[0.5, 0.08, z]} s={[0.26, 0.1, 0.02]} m={MAT.brass()} />
      ))}
      {/* andirons + logs */}
      {[-0.35, 0.35].map((z) => (
        <group key={z} position={[0.2, 0, z]}>
          <Bx p={[0, 0.12, 0]} s={[0.36, 0.03, 0.03]} m={MAT.brassDark()} />
          <mesh position={[0.17, 0.2, 0]} material={MAT.brass()}>
            <sphereGeometry args={[0.035, 10, 8]} />
          </mesh>
        </group>
      ))}
      {[0, 1].map((i) => (
        <mesh key={i} position={[0.12 + i * 0.06, 0.18 + i * 0.07, (i - 0.5) * 0.08]} rotation={[Math.PI / 2, 0, 0.1 * (i ? 1 : -1)]} material={MAT.mahoganyDark()}>
          <cylinderGeometry args={[0.07, 0.08, 0.85, 10]} />
        </mesh>
      ))}
      {children}
    </group>
  );
}

const BOOK_COLORS = ['#5a1e24', '#1f3550', '#2f4a2e', '#6d5532', '#3b2a1e', '#4a2a4a', '#7a6a4a', '#2a2420', '#6a2a1a'];

/** Library bookcase: plinth, fluted sides, crown, books (one instanced draw call). */
export function Bookcase({ pos, rotY, seed = 1 }: { pos: V3; rotY: number; seed?: number }) {
  const books = useMemo(() => {
    let s = seed * 9301 + 49297;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const out: { x: number; y: number; w: number; h: number; d: number; c: string; tilt: number }[] = [];
    for (let row = 0; row < 5; row++) {
      let x = -1.08;
      while (x < 1.02) {
        const w = 0.035 + rnd() * 0.05;
        const h = 0.26 + rnd() * 0.2;
        const gap = rnd() < 0.06;
        if (!gap) out.push({ x: x + w / 2, y: 0.32 + row * 0.56 + h / 2, w, h, d: 0.2 + rnd() * 0.08, c: BOOK_COLORS[(rnd() * BOOK_COLORS.length) | 0], tilt: rnd() < 0.05 ? 0.25 : 0 });
        x += w + (gap ? 0.12 : 0.004);
      }
    }
    return out;
  }, [seed]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = ref.current!;
    const o = new THREE.Object3D();
    const col = new THREE.Color();
    books.forEach((b, i) => {
      o.position.set(b.x, b.y, 0.02);
      o.rotation.set(0, 0, b.tilt);
      o.scale.set(b.w, b.h, b.d);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, col.set(b.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [books]);
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <Bx p={[0, 1.5, -0.14]} s={[2.4, 3.0, 0.04]} m={MAT.mahoganyDark()} />
      {[0, 1, 2, 3, 4, 5].map((r) => (
        <Bx key={r} p={[0, 0.28 + r * 0.56, 0]} s={[2.3, 0.035, 0.32]} m={MAT.mahogany()} />
      ))}
      {[-1.18, 1.18].map((x) => (
        <group key={x}>
          <Bx p={[x, 1.5, 0]} s={[0.07, 3.0, 0.34]} m={MAT.mahogany()} />
          {[-0.02, 0.02].map((dx) => (
            <Bx key={dx} p={[x + dx, 1.5, 0.172]} s={[0.012, 2.6, 0.006]} m={MAT.ebony()} />
          ))}
        </group>
      ))}
      <Bx p={[0, 0.12, 0.02]} s={[2.44, 0.24, 0.36]} m={MAT.mahoganyDark()} />
      <Bx p={[0, 3.02, 0.03]} s={[2.5, 0.08, 0.4]} m={MAT.mahogany()} />
      <Bx p={[0, 2.96, 0.03]} s={[2.44, 0.03, 0.37]} m={MAT.brass()} />
      <instancedMesh ref={ref} args={[undefined, undefined, books.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.75} />
      </instancedMesh>
    </group>
  );
}

/** 1940s steel lockers with louvres and handles. */
export function Lockers({ p, rotY = 0, count = 4 }: { p: V3; rotY?: number; count?: number }) {
  return (
    <group position={p} rotation={[0, rotY, 0]}>
      {Array.from({ length: count }).map((_, i) => (
        <group key={i} position={[(i - (count - 1) / 2) * 0.68, 0, 0]}>
          <Bx p={[0, 1.0, 0]} s={[0.64, 2.0, 0.5]} m={MAT.steel()} />
          {Array.from({ length: 5 }).map((__, k) => (
            <Bx key={k} p={[0, 1.7 - k * 0.04, 0.252]} s={[0.36, 0.012, 0.006]} m={MAT.ebony()} />
          ))}
          <Bx p={[0.22, 1.05, 0.26]} s={[0.025, 0.16, 0.02]} m={MAT.chrome()} />
          <Bx p={[0, 0.3, 0.252]} s={[0.4, 0.012, 0.006]} m={MAT.ebony()} />
        </group>
      ))}
    </group>
  );
}

/** Bakelite rotary telephone (origin on the desk surface). */
export function Telephone({ p, rotY = 0 }: { p: V3; rotY?: number }) {
  return (
    <group position={p} rotation={[0, rotY, 0]}>
      <Lathe profile={[[0, 0], [0.11, 0], [0.1, 0.06], [0.06, 0.1], [0, 0.1]]} m={MAT.ebony()} segments={20} />
      <mesh position={[0, 0.085, 0.06]} rotation={[-0.6, 0, 0]} material={MAT.paper()}>
        <circleGeometry args={[0.045, 20]} />
      </mesh>
      <group position={[0, 0.13, -0.01]}>
        <Bx p={[0, 0, 0]} s={[0.2, 0.03, 0.04]} m={MAT.ebony()} />
        {[-0.1, 0.1].map((x) => (
          <mesh key={x} position={[x, -0.01, 0]} material={MAT.ebony()}>
            <sphereGeometry args={[0.035, 12, 10]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Art Deco fan wall sconce (origin on wall, facing +z). */
export function FanSconce({ p, rotY = 0, light = 1.6 }: { p: V3; rotY?: number; light?: number }) {
  return (
    <group position={p} rotation={[0, rotY, 0]}>
      <Bx p={[0, 0, 0.01]} s={[0.12, 0.3, 0.02]} m={MAT.brass()} />
      <Bx p={[0, -0.05, 0.05]} s={[0.03, 0.03, 0.08]} m={MAT.brass()} />
      <mesh position={[0, 0.02, 0.09]} rotation={[Math.PI / 2, 0, 0]} material={MAT.glassFrosted()}>
        <cylinderGeometry args={[0.13, 0.07, 0.14, 16, 1, true, -Math.PI / 2, Math.PI]} />
      </mesh>
      <pointLight position={[0, 0.08, 0.15]} color="#ffcf8a" intensity={light} distance={3.5} decay={1.6} />
    </group>
  );
}

/** Brass floor lamp with a pleated silk shade. */
export function FloorLamp({ p, light = 3 }: { p: V3; light?: number }) {
  const shade = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const pleat = 1 + 0.04 * Math.cos(a * 16);
      pts.push(a, pleat);
    }
    const g = new THREE.CylinderGeometry(0.16, 0.26, 0.3, 32, 1, true);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const a = Math.atan2(z, x);
      const k = 1 + 0.05 * Math.cos(a * 16);
      pos.setX(i, x * k);
      pos.setZ(i, z * k);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  return (
    <group position={p}>
      <Lathe profile={[[0, 0], [0.18, 0], [0.17, 0.03], [0.04, 0.06], [0, 0.06]]} m={MAT.brass()} />
      <Bx p={[0, 0.8, 0]} s={[0.025, 1.5, 0.025]} m={MAT.brass()} />
      <mesh geometry={shade} position={[0, 1.62, 0]} material={new THREE.MeshStandardMaterial({ color: '#e9d8b4', emissive: '#ffb76a', emissiveIntensity: 0.9, side: THREE.DoubleSide, roughness: 0.9 })} />
      <pointLight position={[0, 1.55, 0]} color="#ffcf8a" intensity={light} distance={5} decay={1.5} />
    </group>
  );
}

/** Enamel industrial pendant for the security room. */
export function EnamelPendant({ p, light = 10 }: { p: V3; light?: number }) {
  return (
    <group position={p}>
      <Bx p={[0, 0.35, 0]} s={[0.012, 0.7, 0.012]} m={MAT.ebony()} />
      <Lathe profile={[[0.05, 0.02], [0.08, 0], [0.3, -0.18], [0.32, -0.2]]} m={MAT.enamel()} segments={28} />
      <mesh position={[0, -0.08, 0]} material={MAT.bulb()}>
        <sphereGeometry args={[0.055, 14, 10]} />
      </mesh>
      <pointLight position={[0, -0.3, 0]} color="#dfe8ff" intensity={light} distance={13} decay={1.4} />
    </group>
  );
}
