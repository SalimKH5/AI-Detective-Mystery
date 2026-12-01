// Architectural detailing: wainscot panelling, dado rail, skirting, crown moulding,
// Art Deco door casings, fluted pilasters and detailed windows with velvet drapes.
// Repeated pieces are drawn with InstancedMesh (one draw call per material).
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { lightning } from '../registry';
import { rainTexture } from '../textures';
import { DOOR_H, DOOR_W, DOORWAYS, WALL_H, WALL_T, WALLS } from '../world';
import { MAT } from './materials';

export interface BoxSpec {
  p: [number, number, number];
  s: [number, number, number];
  ry?: number;
}

/** Many boxes, one material, one draw call. */
export function BoxBatch({ boxes, material }: { boxes: BoxSpec[]; material: THREE.Material }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    boxes.forEach((b, i) => {
      o.position.set(...b.p);
      o.rotation.set(0, b.ry ?? 0, 0);
      o.scale.set(...b.s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [boxes]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, boxes.length]} material={material}>
      <boxGeometry args={[1, 1, 1]} />
    </instancedMesh>
  );
}

const INSIDE = 9.999; // half-extent of the mansion footprint

/** Faces of every wall that look into a room: start/end along the wall, plane coordinate, normal. */
function roomFaces() {
  const faces: { axis: 'x' | 'z'; from: number; to: number; at: number; n: 1 | -1 }[] = [];
  for (const w of WALLS) {
    const alongX = w.size[0] >= w.size[2];
    const len = alongX ? w.size[0] : w.size[2];
    const c = alongX ? w.pos[0] : w.pos[2];
    for (const n of [1, -1] as const) {
      const at = (alongX ? w.pos[2] : w.pos[0]) + (n * WALL_T) / 2;
      if (Math.abs(at) > INSIDE) continue; // outside face of an exterior wall
      faces.push({ axis: alongX ? 'x' : 'z', from: c - len / 2, to: c + len / 2, at, n });
    }
  }
  return faces;
}

/** Box placed against a wall face: `u` along the wall, `y` height, `d` depth off the wall. */
function onFace(f: ReturnType<typeof roomFaces>[number], u: number, y: number, w: number, h: number, d: number, off = 0): BoxSpec {
  const depthCenter = f.at + f.n * (off + d / 2);
  return f.axis === 'x' ? { p: [u, y, depthCenter], s: [w, h, d] } : { p: [depthCenter, y, u], s: [d, h, w] };
}

export function Wainscoting() {
  const { panels, wainscot, trim } = useMemo(() => {
    const panels: BoxSpec[] = [];
    const wainscot: BoxSpec[] = [];
    const trim: BoxSpec[] = [];
    for (const f of roomFaces()) {
      const L = f.to - f.from;
      const mid = (f.from + f.to) / 2;
      // backing board, skirting, dado rail, crown moulding
      wainscot.push(onFace(f, mid, 0.55, L, 1.1, 0.018));
      trim.push(onFace(f, mid, 0.09, L, 0.18, 0.03, 0.018)); // skirting
      trim.push(onFace(f, mid, 0.185, L, 0.02, 0.045, 0.018)); // skirting cap
      trim.push(onFace(f, mid, 1.1, L, 0.06, 0.05, 0.018)); // dado rail
      trim.push(onFace(f, mid, 1.065, L, 0.02, 0.03, 0.018)); // dado bead
      trim.push(onFace(f, mid, WALL_H - 0.04, L, 0.08, 0.11)); // crown — top step
      trim.push(onFace(f, mid, WALL_H - 0.11, L, 0.07, 0.07)); // crown — middle step
      trim.push(onFace(f, mid, WALL_H - 0.165, L, 0.04, 0.035)); // crown — bottom bead
      // raised panels with a stile frame
      const n = Math.max(1, Math.round(L / 0.95));
      const pw = L / n;
      for (let i = 0; i < n; i++) {
        const u = f.from + pw * (i + 0.5);
        panels.push(onFace(f, u, 0.64, pw - 0.18, 0.62, 0.014, 0.018));
        panels.push(onFace(f, u, 0.64, pw - 0.26, 0.54, 0.024, 0.018));
      }
    }
    return { panels, wainscot, trim };
  }, []);
  return (
    <>
      <BoxBatch boxes={wainscot} material={MAT.wainscot()} />
      <BoxBatch boxes={panels} material={MAT.mahogany()} />
      <BoxBatch boxes={trim} material={MAT.trim()} />
    </>
  );
}

/** Stepped Art Deco casings on both faces of every doorway, plus jamb linings. */
export function DoorCasings() {
  const { wood, brass } = useMemo(() => {
    const wood: BoxSpec[] = [];
    const brass: BoxSpec[] = [];
    const hw = DOOR_W / 2;
    for (const d of DOORWAYS) {
      const toWorld = (lx: number, y: number, lz: number, sx: number, sy: number, sz: number): BoxSpec =>
        d.axis === 'x' ? { p: [d.pos[0] + lx, y, d.pos[2] + lz], s: [sx, sy, sz] } : { p: [d.pos[0] + lz, y, d.pos[2] - lx], s: [sz, sy, sx] };
      // jamb linings through the wall thickness
      for (const sx of [-1, 1]) wood.push(toWorld(sx * (hw - 0.02), DOOR_H / 2, 0, 0.04, DOOR_H, WALL_T + 0.02));
      wood.push(toWorld(0, DOOR_H - 0.02, 0, DOOR_W, 0.04, WALL_T + 0.02));
      for (const side of [-1, 1]) {
        const faceWorld = (d.axis === 'x' ? d.pos[2] : d.pos[0]) + side * (WALL_T / 2) * (d.axis === 'x' ? 1 : 1);
        if (Math.abs(faceWorld) > INSIDE) continue;
        const z = (dz: number) => side * (WALL_T / 2 + dz);
        for (const sx of [-1, 1]) {
          wood.push(toWorld(sx * (hw + 0.08), DOOR_H / 2 + 0.02, z(0.025), 0.16, DOOR_H + 0.04, 0.05)); // outer leg
          wood.push(toWorld(sx * (hw + 0.025), DOOR_H / 2, z(0.045), 0.05, DOOR_H, 0.03)); // inner step
          wood.push(toWorld(sx * (hw + 0.09), 0.12, z(0.04), 0.2, 0.24, 0.08)); // plinth block
        }
        // stepped head (ziggurat)
        wood.push(toWorld(0, DOOR_H + 0.1, z(0.03), DOOR_W + 0.42, 0.16, 0.06));
        wood.push(toWorld(0, DOOR_H + 0.22, z(0.04), DOOR_W + 0.2, 0.08, 0.08));
        wood.push(toWorld(0, DOOR_H + 0.3, z(0.05), DOOR_W - 0.3, 0.08, 0.1));
        brass.push(toWorld(0, DOOR_H + 0.1, z(0.062), DOOR_W + 0.1, 0.018, 0.01)); // brass inlay
        brass.push(toWorld(0, DOOR_H + 0.3, z(0.101), 0.18, 0.05, 0.01));
      }
    }
    return { wood, brass };
  }, []);
  return (
    <>
      <BoxBatch boxes={wood} material={MAT.trim()} />
      <BoxBatch boxes={brass} material={MAT.brass()} />
    </>
  );
}

/** Fluted Art Deco pilaster against a wall (rotY: 0 faces +z). */
export function Pilaster({ pos, rotY }: { pos: [number, number, number]; rotY: number }) {
  const h = WALL_H - 0.2;
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <mesh position={[0, h / 2 + 0.2, 0.04]} material={MAT.mahoganyDark()}>
        <boxGeometry args={[0.34, h - 0.2, 0.08]} />
      </mesh>
      {[-0.1, 0, 0.1].map((x) => (
        <mesh key={x} position={[x, h / 2 + 0.2, 0.085]} material={MAT.ebony()}>
          <boxGeometry args={[0.035, h - 0.6, 0.012]} />
        </mesh>
      ))}
      <mesh position={[0, 0.16, 0.05]} material={MAT.trim()}>
        <boxGeometry args={[0.42, 0.32, 0.1]} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, h - 0.02 + i * 0.07, 0.05 + i * 0.012]} material={i === 1 ? MAT.brass() : MAT.trim()}>
          <boxGeometry args={[0.4 + i * 0.06, 0.07, 0.1 + i * 0.024]} />
        </mesh>
      ))}
    </group>
  );
}

/** Pleated velvet drape (sinusoidal folds) with a tie-back. */
function Drape({ x, h, w }: { x: number; h: number; w: number }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(w, h, 24, 6);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      // folds, gathered (narrower) at tie-back height
      const tie = Math.exp(-Math.pow((py + h * 0.12) / (h * 0.12), 2));
      pos.setZ(i, Math.sin((px / w) * Math.PI * 7) * 0.035 + tie * 0.03);
      pos.setX(i, px * (1 - tie * 0.45));
    }
    g.computeVertexNormals();
    return g;
  }, [h, w]);
  return (
    <group position={[x, 0, 0.16]}>
      <mesh geometry={geo} material={MAT.velvetBurgundy()} />
      <mesh position={[0, -h * 0.12, 0.05]} rotation={[Math.PI / 2, 0, 0]} material={MAT.brass()}>
        <torusGeometry args={[w * 0.3, 0.012, 6, 16]} />
      </mesh>
    </group>
  );
}

/** Window with rain outside, deep casing, glazing bars, sill, brass rod and velvet drapes. */
export function DecoWindow({ pos, rotY, w = 1.4, h = 1.8 }: { pos: [number, number, number]; rotY: number; w?: number; h?: number }) {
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
  const bar = (p: [number, number, number], s: [number, number, number], k: string | number) => (
    <mesh key={k} position={p} material={MAT.trim()}>
      <boxGeometry args={s} />
    </mesh>
  );
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial ref={mat} map={tex} emissive="#4f7aa6" emissiveMap={tex} emissiveIntensity={0.6} roughness={0.1} />
      </mesh>
      {/* glazing bars: 2 columns × 3 rows */}
      {bar([0, 0, 0.02], [0.04, h, 0.04], 'v')}
      {[-h / 6, h / 6].map((y) => bar([0, y, 0.02], [w, 0.035, 0.035], 'h' + y))}
      {/* casing */}
      {bar([0, h / 2 + 0.07, 0.05], [w + 0.3, 0.14, 0.1], 'top')}
      {bar([0, h / 2 + 0.17, 0.07], [w + 0.42, 0.06, 0.14], 'cornice')}
      {bar([-w / 2 - 0.07, 0, 0.05], [0.14, h + 0.02, 0.1], 'l')}
      {bar([w / 2 + 0.07, 0, 0.05], [0.14, h + 0.02, 0.1], 'r')}
      {/* sill + apron */}
      <mesh position={[0, -h / 2 - 0.03, 0.1]} material={MAT.marbleBlack()}>
        <boxGeometry args={[w + 0.46, 0.06, 0.22]} />
      </mesh>
      {bar([0, -h / 2 - 0.13, 0.04], [w + 0.2, 0.14, 0.06], 'apron')}
      {/* brass curtain rod with finials */}
      <mesh position={[0, h / 2 + 0.32, 0.18]} rotation={[0, 0, Math.PI / 2]} material={MAT.brass()}>
        <cylinderGeometry args={[0.018, 0.018, w + 1.2, 10]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (w / 2 + 0.62), h / 2 + 0.32, 0.18]} material={MAT.brass()}>
          <sphereGeometry args={[0.045, 12, 10]} />
        </mesh>
      ))}
      <group position={[0, h / 2 + 0.3 - (h + 0.7) / 2, 0]}>
        <Drape x={-w / 2 - 0.32} h={h + 0.7} w={0.6} />
        <Drape x={w / 2 + 0.32} h={h + 0.7} w={0.6} />
      </group>
    </group>
  );
}

/** Plaster ceiling rose with a brass ring, mounted above a chandelier. */
export function CeilingRose({ pos }: { pos: [number, number, number] }) {
  return (
    <group position={pos}>
      <mesh position={[0, -0.02, 0]} material={MAT.trim()}>
        <cylinderGeometry args={[0.55, 0.6, 0.04, 40]} />
      </mesh>
      <mesh position={[0, -0.05, 0]} rotation={[Math.PI / 2, 0, 0]} material={MAT.brass()}>
        <torusGeometry args={[0.42, 0.015, 6, 40]} />
      </mesh>
      <mesh position={[0, -0.06, 0]} material={MAT.mahoganyDark()}>
        <cylinderGeometry args={[0.2, 0.26, 0.05, 32]} />
      </mesh>
    </group>
  );
}
