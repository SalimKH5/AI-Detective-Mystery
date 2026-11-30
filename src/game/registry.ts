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
