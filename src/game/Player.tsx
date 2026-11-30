import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { sfx } from '../audio/sound';
import { askAria } from '../components/Narrator';
import { controlsApi, interactTargets, occluders, player, touchInput } from './registry';
import { useGame } from './store';
import { bindCinematicCamera, endCinematic, updateCinematicCamera } from './cinematic';
import { cine, focus } from './registry';
import { COLLIDERS, DYNAMIC_COLLIDERS, interactablesFor } from './world';
import { activeCase } from './store';

const EYE = 1.65;
const RADIUS = 0.32;
const SPEED = 3.6;
const RUN = 6.0;
const REACH = 3.2;

function collides(x: number, z: number) {
  for (const list of [COLLIDERS, DYNAMIC_COLLIDERS])
    for (const b of list) {
      if (x + RADIUS > b.minX && x - RADIUS < b.maxX && z + RADIUS > b.minZ && z - RADIUS < b.maxZ) return true;
    }
  return false;
}

/** Triggers the action for whatever the player is looking at. */
export function interact() {
  const s = useGame.getState();
  if (cine.active || !s.targetId || s.panel || s.phase !== 'playing') return;
  const it = interactablesFor(activeCase())[s.targetId];
  if (!it) return;
  if (it.type === 'clue' && it.clueId) {
    if (s.collect(it.clueId)) {
      sfx.discover();
      sfx.pickup();
    }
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
    bindCinematicCamera(camera);
    // A new run: cancel any cinematic left over from a previous one.
    if (cine.active) endCinematic(true);
    cine.doorStart = -1;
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
    const touch = useGame.getState().touch;
    if (touch) {
      // No pointer lock on touch screens: "locked" simply means the on-screen controls are active.
      controlsApi.lock = () => useGame.getState().set({ locked: true });
      controlsApi.unlock = () => {
        touchInput.mx = touchInput.my = touchInput.lookDX = touchInput.lookDY = 0;
        useGame.getState().set({ locked: false });
      };
    } else controlsApi.lock = () => {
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
      if (cine.active) {
        if (e.code !== 'Escape') endCinematic(true);
        return;
      }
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
      if (cine.active && s.phase === 'playing' && !(e.target as HTMLElement)?.closest?.('button')) {
        endCinematic(true);
        return;
      }
      if (e.button === 0 && !s.touch && s.locked && !s.panel && s.phase === 'playing') interact();
    };
    const onCanvasClick = () => {
      const s = useGame.getState();
      if (!s.touch && !s.locked && !s.panel && s.phase === 'playing') controlsApi.lock();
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
  const euler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));
  const lookM = useRef(new THREE.Matrix4());
  const focusV = useRef(new THREE.Vector3());
  const focusQ = useRef(new THREE.Quaternion());
  const yawQ = useRef(new THREE.Quaternion());

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const s = useGame.getState();
    if (updateCinematicCamera(camera)) {
      player.x = camera.position.x;
      player.z = camera.position.z;
      s.setTarget(null);
      return;
    }
    const k = keys.current;
    let moving = false;
    if (s.locked && !s.panel && s.phase === 'playing') {
      if (s.touch && (touchInput.lookDX || touchInput.lookDY)) {
        euler.current.setFromQuaternion(camera.quaternion, 'YXZ');
        euler.current.y -= touchInput.lookDX * 0.0055;
        euler.current.x = Math.max(-1.35, Math.min(1.35, euler.current.x - touchInput.lookDY * 0.0045));
        camera.quaternion.setFromEuler(euler.current);
        touchInput.lookDX = touchInput.lookDY = 0;
      }
      let f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
      let r = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
      if (s.touch && (touchInput.mx || touchInput.my)) {
        f = -touchInput.my;
        r = touchInput.mx;
      }
      const analog = Math.min(1, Math.hypot(f, r));
      if (f || r) {
        camera.getWorldDirection(fwd.current);
        fwd.current.y = 0;
        fwd.current.normalize();
        right.current.crossVectors(fwd.current, camera.up).normalize();
        const v = fwd.current.multiplyScalar(f).add(right.current.multiplyScalar(r)).normalize();
        const sp = (k.ShiftLeft || k.ShiftRight ? RUN : SPEED) * dt * (s.touch ? Math.max(0.35, analog) : 1);
        const nx = camera.position.x + v.x * sp;
        if (!collides(nx, camera.position.z)) camera.position.x = nx;
        const nz = camera.position.z + v.z * sp;
        if (!collides(camera.position.x, nz)) camera.position.z = nz;
        moving = true;
      }
    }
    const prevStep = Math.floor(bob.current / Math.PI);
    // Interrogation: smoothly turn the camera so the suspect sits on the left of the screen
    // (the dialogue panel is docked on the right on large screens).
    if (s.panel === 'dialogue' && focus.active) {
      lookM.current.lookAt(camera.position, focusV.current.set(focus.x, focus.y, focus.z), camera.up);
      focusQ.current.setFromRotationMatrix(lookM.current);
      const wide = window.innerWidth > 1000;
      if (wide) focusQ.current.multiply(yawQ.current.setFromAxisAngle(camera.up, -0.32));
      camera.quaternion.slerp(focusQ.current, Math.min(1, dt * 3.5));
    }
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
