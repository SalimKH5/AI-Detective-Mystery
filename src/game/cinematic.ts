// Entrance cinematic: the camera waits on the rainy porch, the front door swings open,
// then the camera glides into the hall. Any key / tap skips it.
import * as THREE from 'three';
import { sfx } from '../audio/sound';
import { CINE_DURATION, cine, lightning } from './registry';
import { useGame } from './store';

const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (6 * x - 15) + 10)); // smootherstep
const timers: ReturnType<typeof setTimeout>[] = [];
let cam: THREE.Camera | null = null;

/** The player camera, so a skipped cinematic can put the detective inside the hall. */
export function bindCinematicCamera(c: THREE.Camera) {
  cam = c;
}

export const END_POS = new THREE.Vector3(5, 1.65, 8.5);
const END_LOOK = new THREE.Vector3(5, 1.6, 0);
const START_POS = new THREE.Vector3(5, 1.72, 14.6);
const DOOR_LOOK = new THREE.Vector3(5, 1.45, 10);

export function startCinematic() {
  const now = performance.now();
  cine.active = true;
  cine.start = now;
  cine.doorStart = now;
  useGame.getState().set({ cinematic: true });
  lightning.value = 1;
  timers.push(setTimeout(() => sfx.thunder(), 250));
  timers.push(setTimeout(() => sfx.creak(), 650));
  // footsteps while walking in
  for (let i = 0; i < 6; i++) timers.push(setTimeout(() => cine.active && sfx.step(), 1700 + i * 480));
}

export function endCinematic(skipped = false) {
  if (!cine.active) return;
  cine.active = false;
  timers.splice(0).forEach(clearTimeout);
  // Whether it finished or was skipped, the detective always ends up inside the hall.
  if (cam) {
    cam.position.copy(END_POS);
    cam.lookAt(END_LOOK);
  }
  if (skipped) cine.doorStart = -1; // door eases shut
  useGame.getState().set({ cinematic: false });
}

const pos = new THREE.Vector3();
const look = new THREE.Vector3();

/** Drives the camera; returns false when the cinematic is over. */
export function updateCinematicCamera(camera: THREE.Camera): boolean {
  if (!cine.active) return false;
  const t = (performance.now() - cine.start) / 1000;
  if (t >= CINE_DURATION) {
    camera.position.copy(END_POS);
    camera.lookAt(END_LOOK);
    endCinematic();
    return false;
  }
  // 0–1.4 s: slow push on the porch; 1.4–4.6 s: glide through the door into the hall.
  const k = ease((t - 1.4) / 3.2);
  pos.lerpVectors(START_POS, END_POS, k);
  pos.z += (1 - k) * -0.3 * ease(t / 1.4); // the slight push before the door opens
  pos.y += Math.sin(t * 7) * 0.012 * (k > 0 && k < 1 ? 1 : 0); // gentle walking bob
  look.lerpVectors(DOOR_LOOK, END_LOOK, ease((t - 1.8) / 2.6));
  camera.position.copy(pos);
  camera.lookAt(look);
  return true;
}
