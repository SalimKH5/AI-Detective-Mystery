// Shared materials for the Art Deco noir mansion. Created lazily once and reused by every
// mesh (one shader program per material type, minimal GPU state changes).
// Note: Interactable clones the materials of its own meshes, so highlighting stays local.
import * as THREE from 'three';
import { damask, fabricNoise, woodGrain } from './textures';

const cache = new Map<string, THREE.Material>();
function once<T extends THREE.Material>(key: string, make: () => T): T {
  let m = cache.get(key) as T | undefined;
  if (!m) {
    m = make();
    cache.set(key, m);
  }
  return m;
}

export const MAT = {
  mahogany: () =>
    once('mahogany', () => new THREE.MeshStandardMaterial({ color: '#7a3a22', map: woodGrain('mahogany', '#5a2414', 'rgba(20,6,2,1)'), roughness: 0.38, metalness: 0.02 })),
  mahoganyDark: () =>
    once('mahoganyDark', () => new THREE.MeshStandardMaterial({ color: '#4a2214', map: woodGrain('mahogany', '#5a2414', 'rgba(20,6,2,1)'), roughness: 0.45 })),
  walnut: () => once('walnut', () => new THREE.MeshStandardMaterial({ color: '#6b4a32', map: woodGrain('walnut', '#4a3020', 'rgba(15,8,3,1)'), roughness: 0.5 })),
  ebony: () => once('ebony', () => new THREE.MeshStandardMaterial({ color: '#1a1412', roughness: 0.25, metalness: 0.05 })),
  brass: () => once('brass', () => new THREE.MeshStandardMaterial({ color: '#c89b55', roughness: 0.28, metalness: 0.92 })),
  brassDark: () => once('brassDark', () => new THREE.MeshStandardMaterial({ color: '#7a5a2a', roughness: 0.4, metalness: 0.85 })),
  chrome: () => once('chrome', () => new THREE.MeshStandardMaterial({ color: '#b8bcc4', roughness: 0.18, metalness: 1 })),
  velvetBurgundy: () =>
    once(
      'velvetBurgundy',
      () => new THREE.MeshPhysicalMaterial({ color: '#5a1520', roughness: 0.85, roughnessMap: fabricNoise('velvet'), sheen: 1, sheenColor: new THREE.Color('#c0506a'), sheenRoughness: 0.4 }),
    ),
  velvetGreen: () =>
    once('velvetGreen', () => new THREE.MeshPhysicalMaterial({ color: '#1f3d2e', roughness: 0.85, sheen: 1, sheenColor: new THREE.Color('#5aa080'), sheenRoughness: 0.45 })),
  leather: () => once('leather', () => new THREE.MeshStandardMaterial({ color: '#3a1a12', roughness: 0.55, roughnessMap: fabricNoise('leather') })),
  marbleBlack: () => once('marbleBlack', () => new THREE.MeshStandardMaterial({ color: '#16171b', roughness: 0.12, metalness: 0.1 })),
  marbleIvory: () => once('marbleIvory', () => new THREE.MeshStandardMaterial({ color: '#d9d2c3', roughness: 0.15 })),
  glassFrosted: () =>
    once('glassFrosted', () => new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffcf8a', emissiveIntensity: 1.4, roughness: 0.3, transparent: true, opacity: 0.92 })),
  bulb: () => once('bulb', () => new THREE.MeshStandardMaterial({ color: '#fff2d0', emissive: '#ffd59a', emissiveIntensity: 3 })),
  greenGlass: () =>
    once('greenGlass', () => new THREE.MeshStandardMaterial({ color: '#1f6a42', emissive: '#1f6a42', emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.1, side: THREE.DoubleSide })),
  wainscot: () => once('wainscot', () => new THREE.MeshStandardMaterial({ color: '#3a1d14', map: woodGrain('mahogany', '#5a2414', 'rgba(20,6,2,1)'), roughness: 0.42 })),
  trim: () => once('trim', () => new THREE.MeshStandardMaterial({ color: '#2a140c', map: woodGrain('walnut', '#4a3020', 'rgba(15,8,3,1)'), roughness: 0.35 })),
  plasterCeiling: () => once('ceiling', () => new THREE.MeshStandardMaterial({ color: '#1d1c22', roughness: 0.95 })),
  wallpaper: () => once('wallpaper', () => new THREE.MeshStandardMaterial({ color: '#ffffff', map: damask('wall', '#232733', 'rgba(200,155,85,0.16)', [5, 2]), roughness: 0.85 })),
  wallpaperExt: () => once('wallpaperExt', () => new THREE.MeshStandardMaterial({ color: '#ffffff', map: damask('wall', '#232733', 'rgba(200,155,85,0.16)', [5, 2]), roughness: 0.85 })),
  steel: () => once('steel', () => new THREE.MeshStandardMaterial({ color: '#3a4552', roughness: 0.45, metalness: 0.6 })),
  enamel: () => once('enamel', () => new THREE.MeshStandardMaterial({ color: '#1d2a22', roughness: 0.35, metalness: 0.2, side: THREE.DoubleSide })),
  paper: () => once('paper', () => new THREE.MeshStandardMaterial({ color: '#e8e3d8', roughness: 0.9 })),
};
