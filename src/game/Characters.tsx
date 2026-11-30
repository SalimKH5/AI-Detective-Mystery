import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { SuspectId } from '../data/mystery';
import { Interactable } from './Interactable';

const SKIN = '#d6b394';

/** Stylized low-poly suspect. Turns to face the detective and breathes. */
export function Character({ id, position }: { id: SuspectId; position: [number, number, number] }) {
  const ref = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);

  useFrame((state) => {
    const g = ref.current;
    if (!g) return;
    const cam = state.camera.position;
    const target = Math.atan2(cam.x - position[0], cam.z - position[2]);
    let d = target - g.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    g.rotation.y += d * 0.06;
    if (body.current) body.current.scale.y = 1 + Math.sin(state.clock.elapsedTime * 1.6 + position[0]) * 0.012;
  });

  return (
    <Interactable id={`suspect:${id}`} position={position}>
      <group ref={ref}>
        <group ref={body}>
          {id === 'victoria' && <Victoria />}
          {id === 'thomas' && <Thomas />}
          {id === 'eleanor' && <Eleanor />}
        </group>
        {/* soft ground shadow */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
          <circleGeometry args={[0.45, 20]} />
          <meshBasicMaterial color="#000" transparent opacity={0.45} />
        </mesh>
      </group>
    </Interactable>
  );
}

function Head({ hair, y = 1.62 }: { hair: string; y?: number }) {
  return (
    <group position={[0, y, 0]}>
      <mesh>
        <sphereGeometry args={[0.14, 16, 12]} />
        <meshStandardMaterial color={SKIN} roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.18, 0]}>
        <cylinderGeometry args={[0.05, 0.06, 0.1, 8]} />
        <meshStandardMaterial color={SKIN} />
      </mesh>
      <mesh position={[0, 0.03, -0.035]} rotation={[-0.45, 0, 0]} scale={[1.06, 1, 1.06]}>
        <sphereGeometry args={[0.145, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={hair} roughness={0.8} />
      </mesh>
    </group>
  );
}

function Victoria() {
  return (
    <>
      {/* long burgundy gown */}
      <mesh position={[0, 0.55, 0]}>
        <cylinderGeometry args={[0.17, 0.42, 1.1, 14]} />
        <meshStandardMaterial color="#7a2433" roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.25, 0]}>
        <capsuleGeometry args={[0.17, 0.3, 4, 12]} />
        <meshStandardMaterial color="#7a2433" roughness={0.45} />
      </mesh>
      {/* pearl necklace */}
      <mesh position={[0, 1.42, 0.02]} rotation={[Math.PI / 2.3, 0, 0]}>
        <torusGeometry args={[0.1, 0.018, 8, 20]} />
        <meshStandardMaterial color="#f3eee2" roughness={0.2} metalness={0.3} />
      </mesh>
      <Head hair="#1b1210" />
      {/* hair bun */}
      <mesh position={[0, 1.74, -0.1]}>
        <sphereGeometry args={[0.08, 12, 10]} />
        <meshStandardMaterial color="#1b1210" />
      </mesh>
    </>
  );
}

function Thomas() {
  return (
    <>
      {[-0.1, 0.1].map((x) => (
        <mesh key={x} position={[x, 0.45, 0]}>
          <cylinderGeometry args={[0.08, 0.07, 0.9, 8]} />
          <meshStandardMaterial color="#141c28" />
        </mesh>
      ))}
      <mesh position={[0, 1.2, 0]}>
        <capsuleGeometry args={[0.24, 0.42, 4, 12]} />
        <meshStandardMaterial color="#1f3550" roughness={0.6} />
      </mesh>
      {/* badge */}
      <mesh position={[0.12, 1.32, 0.22]}>
        <boxGeometry args={[0.07, 0.05, 0.02]} />
        <meshStandardMaterial color="#C89B55" metalness={0.8} roughness={0.3} />
      </mesh>
      <Head hair="#3b2a1e" y={1.72} />
      {/* cap */}
      <mesh position={[0, 1.85, 0]}>
        <cylinderGeometry args={[0.15, 0.15, 0.08, 14]} />
        <meshStandardMaterial color="#111821" />
      </mesh>
      <mesh position={[0, 1.82, 0.12]}>
        <boxGeometry args={[0.22, 0.02, 0.12]} />
        <meshStandardMaterial color="#111821" />
      </mesh>
    </>
  );
}

function Eleanor() {
  return (
    <>
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[0.09, 0.12, 0.6, 10]} />
        <meshStandardMaterial color="#1a1a1e" />
      </mesh>
      <mesh position={[0, 0.72, 0]}>
        <cylinderGeometry args={[0.2, 0.24, 0.4, 12]} />
        <meshStandardMaterial color="#4a525d" roughness={0.6} />
      </mesh>
      {/* long grey coat */}
      <mesh position={[0, 1.2, 0]}>
        <capsuleGeometry args={[0.2, 0.38, 4, 12]} />
        <meshStandardMaterial color="#5b6470" roughness={0.55} />
      </mesh>
      <Head hair="#c9a86a" y={1.64} />
      {/* blond bob */}
      <mesh position={[0, 1.6, -0.02]}>
        <cylinderGeometry args={[0.16, 0.16, 0.16, 14, 1, true, Math.PI * 0.35, Math.PI * 1.3]} />
        <meshStandardMaterial color="#c9a86a" side={THREE.DoubleSide} />
      </mesh>
      {/* glasses */}
      {[-0.055, 0.055].map((x) => (
        <mesh key={x} position={[x, 1.66, 0.135]}>
          <torusGeometry args={[0.035, 0.007, 6, 16]} />
          <meshStandardMaterial color="#111" metalness={0.6} />
        </mesh>
      ))}
    </>
  );
}
