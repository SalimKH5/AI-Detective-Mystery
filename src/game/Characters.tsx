import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Suspect, SuspectLook } from '../data/mystery';
import { Interactable } from './Interactable';

const SKIN = '#d6b394';

/** Stylized low-poly suspect built from its look config. Turns to face the detective and breathes. */
export function Character({ suspect, position }: { suspect: Suspect; position: [number, number, number] }) {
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
    if (body.current) body.current.scale.y = (suspect.look.height ?? 1) * (1 + Math.sin(state.clock.elapsedTime * 1.6 + position[0]) * 0.012);
  });

  const h = suspect.look.height ?? 1;
  return (
    <Interactable id={`suspect:${suspect.id}`} position={position}>
      <group ref={ref}>
        <group ref={body} scale={[h, h, h]}>
          <Figure look={suspect.look} />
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

function Figure({ look }: { look: SuspectLook }) {
  const { outfit, color, hair, hairStyle, accessory } = look;
  const headY = outfit === 'uniform' || outfit === 'suit' ? 1.72 : 1.64;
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
      {(outfit === 'uniform' || outfit === 'suit') && (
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

      <group position={[0, headY, 0]}>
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
