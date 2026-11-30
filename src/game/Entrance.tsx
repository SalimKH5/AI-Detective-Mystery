// Front door (hinged, animated by the entrance cinematic) and the rainy porch outside.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Interactable } from './Interactable';
import { B } from './Mansion';
import { cine } from './registry';

const OPEN = 1.45; // radians, swings inward (toward the hall)
const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export function FrontDoor() {
  const hinge = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const g = hinge.current;
    if (!g) return;
    let target = 0;
    if (cine.doorStart >= 0) {
      const t = (performance.now() - cine.doorStart) / 1000;
      // open 0.6 → 1.8 s, stay open, close 5.0 → 6.0 s
      target = OPEN * (ease((t - 0.6) / 1.2) - ease((t - 5.0) / 1.0));
      if (t > 6.2) cine.doorStart = -1;
      g.rotation.y = target;
    } else {
      g.rotation.y += (0 - g.rotation.y) * Math.min(1, dt * 6);
    }
  });
  return (
    <group ref={hinge} position={[5 - 0.85, 0, 10]}>
      <Interactable id="door:front" position={[0.85, 0, 0]}>
        <B p={[0, 1.25, 0]} s={[1.7, 2.5, 0.1]} c="#3b2416" r={0.5} />
        {[-0.4, 0.4].map((x) => (
          <B key={x} p={[x, 1.6, -0.06]} s={[0.6, 1.0, 0.03]} c="#2e1b10" r={0.5} />
        ))}
        <B p={[0.6, 1.2, -0.09]} s={[0.08, 0.08, 0.08]} c="#C89B55" m={0.9} r={0.3} />
        <B p={[0.6, 1.2, 0.09]} s={[0.08, 0.08, 0.08]} c="#C89B55" m={0.9} r={0.3} />
      </Interactable>
    </group>
  );
}

/** Stone porch, steps, a lantern and falling rain — seen during the entrance cinematic. */
export function Porch() {
  const rain = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const n = 900;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = Math.random() * 14 - 2;
      pos[i * 3 + 1] = Math.random() * 6;
      pos[i * 3 + 2] = 10.6 + Math.random() * 7;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);
  useFrame((_, dt) => {
    const p = rain.current;
    if (!p) return;
    const a = p.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = a.array as Float32Array;
    for (let i = 1; i < arr.length; i += 3) {
      arr[i] -= dt * 9;
      if (arr[i] < 0) arr[i] += 6;
    }
    a.needsUpdate = true;
  });
  return (
    <group>
      {/* porch floor & steps */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[5, 0.0, 12.2]}>
        <planeGeometry args={[6, 4.4]} />
        <meshStandardMaterial color="#2a2b30" roughness={0.25} metalness={0.2} />
      </mesh>
      <B p={[5, -0.1, 14.7]} s={[6, 0.2, 0.6]} c="#3a3b40" r={0.6} />
      <B p={[5, -0.3, 15.3]} s={[6, 0.2, 0.6]} c="#3a3b40" r={0.6} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[5, -0.4, 19]}>
        <planeGeometry args={[30, 8]} />
        <meshStandardMaterial color="#14181c" roughness={0.9} />
      </mesh>
      {/* columns & lanterns */}
      {[2.3, 7.7].map((x) => (
        <group key={x}>
          <B p={[x, 1.6, 13.8]} s={[0.35, 3.2, 0.35]} c="#4a4450" r={0.8} />
          <mesh position={[x + (x < 5 ? 0.45 : -0.45), 2.3, 10.2]}>
            <boxGeometry args={[0.18, 0.3, 0.18]} />
            <meshStandardMaterial color="#ffcf8a" emissive="#ffb560" emissiveIntensity={2} />
          </mesh>
        </group>
      ))}
      <B p={[5, 3.3, 12]} s={[6.4, 0.2, 4.2]} c="#2d2b33" r={0.9} />
      <pointLight position={[5, 2.6, 11]} color="#ffbe78" intensity={10} distance={8} decay={1.5} />
      <points ref={rain} geometry={geo}>
        <pointsMaterial color="#a9c4e0" size={0.05} transparent opacity={0.55} depthWrite={false} />
      </points>
    </group>
  );
}
