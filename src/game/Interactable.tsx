import { useEffect, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { useGame } from './store';
import { interactTargets } from './registry';

const AMBER = new THREE.Color('#C89B55');

/** Wraps 3D children, registers them for raycasting, and highlights them when targeted. */
export function Interactable({
  id,
  children,
  position,
  rotation,
}: {
  id: string;
  children: ReactNode;
  position?: [number, number, number];
  rotation?: [number, number, number];
}) {
  const ref = useRef<THREE.Group>(null);
  const targeted = useGame((s) => s.targetId === id);

  useEffect(() => {
    const g = ref.current!;
    g.userData.interactId = id;
    interactTargets.add(g);
    return () => {
      interactTargets.delete(g);
    };
  }, [id]);

  useEffect(() => {
    ref.current?.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (!m || !('emissive' in m)) return;
      if (o.userData.baseEmissive === undefined) {
        o.userData.baseEmissive = m.emissive.clone();
        o.userData.baseEmissiveIntensity = m.emissiveIntensity;
      }
      if (targeted) {
        m.emissive.copy(AMBER);
        m.emissiveIntensity = 0.45;
      } else {
        m.emissive.copy(o.userData.baseEmissive);
        m.emissiveIntensity = o.userData.baseEmissiveIntensity;
      }
    });
  }, [targeted]);

  return (
    <group ref={ref} position={position} rotation={rotation}>
      {children}
    </group>
  );
}
