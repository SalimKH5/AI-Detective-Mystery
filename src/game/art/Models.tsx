// Loads the CC0 Poly Haven models (public/models/*.glb, optimized with gltf-transform:
// 512 px textures, quantized geometry). Every model has a procedural fallback so the game
// never breaks if a file is missing or fails to load.
import { Component, Suspense, useMemo, type ReactNode } from 'react';
import { useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const MODELS = {
  chandelier: 'Chandelier_02',
  sofa: 'sofa_03',
  armchair: 'ArmChair_01',
  deskChair: 'GreenChair_01',
  mirror: 'ornate_mirror_01',
  frame: 'fancy_picture_frame_01',
  clock: 'vintage_grandfather_clock_01',
} as const;

const url = (name: string) => `${import.meta.env.BASE_URL}models/${name}.glb`;

class ModelBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.warn('[models] falling back to procedural geometry', err);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Loaded({ name, onReady }: { name: string; onReady?: (o: THREE.Object3D) => void }) {
  const gltf = useLoader(GLTFLoader, url(name));
  // Clone so the same file can be placed several times (geometry & textures stay shared).
  const obj = useMemo(() => {
    const o = gltf.scene.clone(true);
    o.traverse((c) => {
      const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && 'envMapIntensity' in m) m.envMapIntensity = 0.6;
    });
    onReady?.(o);
    return o;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltf]);
  return <primitive object={obj} />;
}

/** Place a model; `fallback` renders while loading and if loading fails. */
export function Model({
  name,
  position,
  rotation,
  scale = 1,
  fallback = null,
  onReady,
}: {
  name: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  fallback?: ReactNode;
  onReady?: (o: THREE.Object3D) => void;
}) {
  return (
    <group position={position} rotation={rotation}>
      <ModelBoundary fallback={fallback}>
        <Suspense fallback={fallback}>
          {/* scale applies to the model only: the fallback is authored in real-world units */}
          <group scale={scale}>
            <Loaded name={name} onReady={onReady} />
          </group>
        </Suspense>
      </ModelBoundary>
    </group>
  );
}

/** Start downloading every model as soon as the game loads. */
export function preloadModels() {
  Object.values(MODELS).forEach((n) => useLoader.preload(GLTFLoader, url(n)));
}
