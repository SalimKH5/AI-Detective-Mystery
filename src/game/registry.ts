import type { Object3D } from 'three';

// Module-level registries — avoids React re-renders inside the frame loop.
export const interactTargets = new Set<Object3D>();
export const occluders = new Set<Object3D>();
export const player = { x: 5, z: 8.5, yaw: 0 };
export const lightning = { value: 0 };
/** Touch input written by the on-screen controls, read by the player each frame. */
export const touchInput = { mx: 0, my: 0, lookDX: 0, lookDY: 0 };
export const controlsApi = {
  lock: () => {},
  unlock: () => {
    try {
      document.exitPointerLock();
    } catch {
      /* ignore */
    }
  },
};

// ---- Animation state (read inside useFrame, no React re-renders) ----
/** Entrance cinematic: `start` is a performance.now() timestamp; active while playing. */
export const cine = { active: false, start: 0, doorStart: -1 };
export const CINE_DURATION = 4.8; // seconds of camera move before control is handed over

/** Suspect reactions: timestamps (performance.now) of the last contradiction / confirmation. */
export const reactions: Record<string, { kind: 'flinch' | 'nod'; at: number }> = {};
/** Who is currently speaking (suspect id or 'aria'), set by the voice system. */
export const speech = { speaker: '' as string, since: 0 };
/** Clue pickups: clue id → performance.now() when collected (drives the lift & spin). */
export const pickups: Record<string, number> = {};
/** Where the camera should look while an interrogation is open. */
export const focus = { active: false, x: 0, y: 0, z: 0 };
