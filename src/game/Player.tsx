import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { sfx } from '../audio/sound';
import { askAria } from '../components/Narrator';
import { controlsApi, interactTargets, occluders, player } from './registry';
import { useGame } from './store';
import { COLLIDERS, INTERACTABLES } from './world';

const EYE = 1.65;
const RADIUS = 0.32;
const SPEED = 3.6;
const RUN = 6.0;
const REACH = 3.2;

function collides(x: number, z: number) {
  for (const b of COLLIDERS) {
    if (x + RADIUS > b.minX && x - RADIUS < b.maxX && z + RADIUS > b.minZ && z - RADIUS < b.maxZ) return true;
  }
  return false;
}

/** Triggers the action for whatever the player is looking at. */
export function interact() {
  const s = useGame.getState();
  if (!s.targetId || s.panel || s.phase !== 'playing') return;
  const it = INTERACTABLES[s.targetId];
  if (!it) return;
  if (it.type === 'clue' && it.clueId) {
    if (s.collect(it.clueId)) sfx.discover();
    else {
      sfx.interact();
      s.toast({ kind: 'info', title: it.title, text: 'Déjà dans vos preuves. Consultez-les avec [I].', icon: '🔎' });
    }
  } else if (it.type === 'suspect' && it.suspectId) {
    sfx.open();
    s.openDialogue(it.suspectId);
    controlsApi.unlock();
  } else {
    sfx.interact();
    s.toast({ kind: 'info', title: it.title, text: it.flavor || it.description, icon: it.type === 'door' ? '🚪' : '🔎' });
  }
}

export function Player() {
  const { camera, gl } = useThree();
  const keys = useRef<Record<string, boolean>>({});
  const ray = useRef(new THREE.Raycaster());
  const frame = useRef(0);
  const bob = useRef(0);

  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { __cam: camera, __interact: interact });
    camera.position.set(5, EYE, 8.5);
    camera.rotation.set(0, 0, 0);
    player.x = 5;
    player.z = 8.5;
    const controls = new PointerLockControls(camera, gl.domElement);
    controls.pointerSpeed = 0.75;
    const onLock = () => useGame.getState().set({ locked: true });
    const onUnlock = () => {
      keys.current = {};
      useGame.getState().set({ locked: false });
    };
    controls.addEventListener('lock', onLock);
    controls.addEventListener('unlock', onUnlock);
    controlsApi.lock = () => {
      try {
        const p = gl.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
        p?.catch?.(() => {});
      } catch {
        /* the pause overlay lets the player click again */
      }
    };

    const onDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const s = useGame.getState();
      if (s.phase !== 'playing') return;
      if (e.code === 'Tab' || e.code === 'KeyI') {
        e.preventDefault();
        if (s.panel === 'inventory') {
          s.set({ panel: null });
          sfx.close();
          controlsApi.lock();
        } else if (!s.panel) {
          s.set({ panel: 'inventory' });
          sfx.open();
          controlsApi.unlock();
        }
        return;
      }
      if (e.code === 'KeyH' && !s.panel) {
        askAria();
        return;
      }
      if (e.code === 'Escape' && s.panel) {
        s.set({ panel: null });
        sfx.close();
        return;
      }
      if (!s.locked || s.panel) return;
      keys.current[e.code] = true;
      if (e.code === 'KeyE') interact();
    };
    const onUp = (e: KeyboardEvent) => {
      keys.current[e.code] = false;
    };
    const onMouse = (e: MouseEvent) => {
      const s = useGame.getState();
      if (e.button === 0 && s.locked && !s.panel && s.phase === 'playing') interact();
    };
    const onCanvasClick = () => {
      const s = useGame.getState();
      if (!s.locked && !s.panel && s.phase === 'playing') controlsApi.lock();
    };
    const onBlur = () => (keys.current = {});
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('mousedown', onMouse);
    gl.domElement.addEventListener('click', onCanvasClick);
    return () => {
      controls.removeEventListener('lock', onLock);
      controls.removeEventListener('unlock', onUnlock);
      controls.dispose();
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('mousedown', onMouse);
      gl.domElement.removeEventListener('click', onCanvasClick);
    };
  }, [camera, gl]);

  const fwd = useRef(new THREE.Vector3());
  const right = useRef(new THREE.Vector3());
  const center = useRef(new THREE.Vector2(0, 0));

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const s = useGame.getState();
    const k = keys.current;
    let moving = false;
    if (s.locked && !s.panel && s.phase === 'playing') {
      const f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
      const r = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
      if (f || r) {
        camera.getWorldDirection(fwd.current);
        fwd.current.y = 0;
        fwd.current.normalize();
        right.current.crossVectors(fwd.current, camera.up).normalize();
        const v = fwd.current.multiplyScalar(f).add(right.current.multiplyScalar(r)).normalize();
        const sp = (k.ShiftLeft || k.ShiftRight ? RUN : SPEED) * dt;
        const nx = camera.position.x + v.x * sp;
        if (!collides(nx, camera.position.z)) camera.position.x = nx;
        const nz = camera.position.z + v.z * sp;
        if (!collides(camera.position.x, nz)) camera.position.z = nz;
        moving = true;
      }
    }
    const prevStep = Math.floor(bob.current / Math.PI);
    bob.current = moving ? bob.current + dt * 9 : bob.current * 0.9;
    if (moving && Math.floor(bob.current / Math.PI) !== prevStep) sfx.step();
    camera.position.y = EYE + (moving ? Math.sin(bob.current) * 0.035 : 0);
    player.x = camera.position.x;
    player.z = camera.position.z;
    camera.getWorldDirection(fwd.current);
    player.yaw = Math.atan2(fwd.current.x, fwd.current.z);

    // Raycast every other frame.
    frame.current++;
    if (frame.current % 2) return;
    let found: string | null = null;
    if (s.phase === 'playing' && !s.panel) {
      ray.current.setFromCamera(center.current, camera);
      ray.current.far = REACH;
      const hits = ray.current.intersectObjects([...interactTargets, ...occluders], true);
      for (const h of hits) {
        let o: THREE.Object3D | null = h.object;
        while (o && !o.userData.interactId) o = o.parent;
        if (o) found = o.userData.interactId;
        break; // first hit wins: walls block the view
      }
    }
    s.setTarget(found);
  });

  return null;
}
