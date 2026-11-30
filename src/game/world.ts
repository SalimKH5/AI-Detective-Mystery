// Mansion layout (meters). 2×2 grid of rooms, 10×10 each.
//   Office   (x -10..0, z -10..0)   |  Security (x 0..10, z -10..0)
//   Living   (x -10..0, z 0..10)    |  Hall     (x 0..10, z 0..10)  ← spawn
import type { CaseData, ClueId, RoomId, SlotId, SpotId, SuspectId } from '../data/mystery';

export const WALL_H = 3.4;
export const WALL_T = 0.24;
export const DOOR_W = 1.8;
export const DOOR_H = 2.5;

export interface Box {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WallSeg {
  pos: [number, number, number];
  size: [number, number, number];
  exterior: boolean;
}

export const ROOMS: { id: RoomId; name: string; x: [number, number]; z: [number, number]; floor: string }[] = [
  { id: 'hall', name: 'Hall d’entrée', x: [0, 10], z: [0, 10], floor: '#2a2b31' },
  { id: 'living', name: 'Salon', x: [-10, 0], z: [0, 10], floor: '#3a281d' },
  { id: 'office', name: 'Bureau & bibliothèque', x: [-10, 0], z: [-10, 0], floor: '#2c2018' },
  { id: 'security', name: 'Salle de sécurité', x: [0, 10], z: [-10, 0], floor: '#262b33' },
];

export function roomAt(x: number, z: number): RoomId | null {
  const r = ROOMS.find((r) => x >= r.x[0] && x <= r.x[1] && z >= r.z[0] && z <= r.z[1]);
  return r ? r.id : null;
}

// Walls: axis = 'x' runs along x at fixed z; 'z' runs along z at fixed x. Doors are gap centers.
const WALL_DEFS: { axis: 'x' | 'z'; at: number; from: number; to: number; doors: number[]; exterior: boolean }[] = [
  { axis: 'x', at: -10, from: -10, to: 10, doors: [], exterior: true },
  { axis: 'x', at: 10, from: -10, to: 10, doors: [5], exterior: true }, // front door (opened in the entrance cinematic)
  { axis: 'z', at: -10, from: -10, to: 10, doors: [], exterior: true },
  { axis: 'z', at: 10, from: -10, to: 10, doors: [], exterior: true },
  { axis: 'x', at: 0, from: -10, to: 10, doors: [-5, 5], exterior: false },
  { axis: 'z', at: 0, from: -10, to: 10, doors: [-5, 5], exterior: false },
];

export const WALLS: WallSeg[] = [];
export const LINTELS: WallSeg[] = [];
export const COLLIDERS: Box[] = [];
export const DOORWAYS: { pos: [number, number, number]; axis: 'x' | 'z' }[] = [];

for (const w of WALL_DEFS) {
  const cuts = [...w.doors].sort((a, b) => a - b);
  let start = w.from;
  const pieces: [number, number][] = [];
  for (const d of cuts) {
    pieces.push([start, d - DOOR_W / 2]);
    start = d + DOOR_W / 2;
    const lintelLen = DOOR_W;
    const lintelH = WALL_H - DOOR_H;
    const c = d;
    LINTELS.push(
      w.axis === 'x'
        ? { pos: [c, DOOR_H + lintelH / 2, w.at], size: [lintelLen, lintelH, WALL_T], exterior: false }
        : { pos: [w.at, DOOR_H + lintelH / 2, c], size: [WALL_T, lintelH, lintelLen], exterior: false },
    );
    DOORWAYS.push({ pos: w.axis === 'x' ? [c, 0, w.at] : [w.at, 0, c], axis: w.axis });
  }
  pieces.push([start, w.to]);
  for (const [a, b] of pieces) {
    const len = b - a;
    const mid = (a + b) / 2;
    if (w.axis === 'x') {
      WALLS.push({ pos: [mid, WALL_H / 2, w.at], size: [len, WALL_H, WALL_T], exterior: w.exterior });
      COLLIDERS.push({ minX: a, maxX: b, minZ: w.at - WALL_T / 2, maxZ: w.at + WALL_T / 2 });
    } else {
      WALLS.push({ pos: [w.at, WALL_H / 2, mid], size: [WALL_T, WALL_H, len], exterior: w.exterior });
      COLLIDERS.push({ minX: w.at - WALL_T / 2, maxX: w.at + WALL_T / 2, minZ: a, maxZ: b });
    }
  }
}

// The front door stays shut during play: block its doorway.
COLLIDERS.push({ minX: 5 - DOOR_W / 2, maxX: 5 + DOOR_W / 2, minZ: 10 - WALL_T / 2, maxZ: 10 + 0.5 });

/** Per-case colliders (suspects), replaced when the case changes. */
export const DYNAMIC_COLLIDERS: Box[] = [];

/** Furniture colliders are registered by the scene (center + footprint). */
export function addCollider(x: number, z: number, w: number, d: number) {
  COLLIDERS.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
}

// ---- Case placement -----------------------------------------------------
/** Fixed spots where clue props are placed (y = surface height). */
export const SPOTS: Record<SpotId, { pos: [number, number, number]; rotY?: number; surface: 'floor' | 'table' | 'wall' }> = {
  'office-desk': { pos: [-5, 0.83, -6.6], surface: 'table' },
  'office-floor': { pos: [-1.6, 0, -7.6], surface: 'floor' },
  'security-desk': { pos: [4.3, 0.82, -9.05], surface: 'table' },
  'security-floor': { pos: [5.6, 0, -6.2], surface: 'floor' },
  'hall-stand': { pos: [1.0, 0.6, 8.6], surface: 'table' },
  'hall-console': { pos: [9.5, 0.91, 4.4], surface: 'table' },
  'hall-wall': { pos: [9.86, 1.9, 7.7], rotY: -Math.PI / 2, surface: 'wall' },
  'living-secretary': { pos: [-9.2, 1.02, 2.6], surface: 'table' },
  'living-table': { pos: [-7.2, 0.39, 5.0], surface: 'table' },
  'living-fireplace': { pos: [-8.75, 0, 6.6], surface: 'floor' },
};

/** Where suspects wait (x, z). */
export const SLOTS: Record<SlotId, [number, number]> = {
  hall: [7, 3.2],
  living: [-3, 7.5],
  security: [7.5, -4.5],
  office: [-7.2, -2.6],
};

// ---- Interactables -------------------------------------------------------
export type InteractType = 'clue' | 'suspect' | 'door' | 'object';

export interface Interactable {
  id: string;
  title: string;
  description: string;
  interactionLabel: string;
  type: InteractType;
  clueId?: ClueId;
  suspectId?: SuspectId;
  flavor?: string; // text shown when inspecting a non-clue object
}

const BASE_OBJECTS: Interactable[] = [
  {
    id: 'obj:desk',
    title: 'Bureau en acajou',
    description: 'Un bureau massif. Des documents y sont éparpillés.',
    interactionLabel: 'fouiller',
    type: 'object',
    flavor: 'Des dossiers, un agenda, un stylo-plume. Rien d’autre ne semble avoir été dérangé.',
  },
  {
    id: 'obj:photo',
    title: 'Photographie encadrée',
    description: 'Un cliché pris lors d’une réception.',
    interactionLabel: 'regarder',
    type: 'object',
    flavor: 'Des visages souriants, une époque plus heureuse.',
  },
  {
    id: 'obj:fireplace',
    title: 'Cheminée',
    description: 'Le feu crépite encore.',
    interactionLabel: 'examiner',
    type: 'object',
    flavor: 'Des cendres de bûches, rien d’autre. Personne n’a tenté de détruire des documents ici.',
  },
  {
    id: 'obj:monitors',
    title: 'Écrans de surveillance',
    description: 'Six caméras couvrent le manoir.',
    interactionLabel: 'regarder',
    type: 'object',
    flavor: 'Les caméras tournent normalement. Le registre est consultable sur le terminal du bureau.',
  },
  {
    id: 'door:front',
    title: 'Porte d’entrée',
    description: 'Gardée par la police. Personne ne sort.',
    interactionLabel: 'ouvrir',
    type: 'door',
    flavor: 'Un agent en faction secoue la tête : « Personne ne quitte le manoir avant la fin de votre enquête, inspecteur. »',
  },
  {
    id: 'obj:bookshelf',
    title: 'Bibliothèque',
    description: 'Des rangées de livres reliés de cuir.',
    interactionLabel: 'parcourir',
    type: 'object',
    flavor: 'Droit des affaires, histoire de l’art, et un vieux roman policier corné.',
  },
];

const cache = new Map<string, Record<string, Interactable>>();

/** All interactables for a case: its clues, suspects, crime scene, and the mansion's objects. */
export function interactablesFor(c: CaseData): Record<string, Interactable> {
  const hit = cache.get(c.id);
  if (hit) return hit;
  const list: Interactable[] = [
    ...c.clues.map<Interactable>((x) => ({
      id: `clue:${x.id}`,
      title: x.name,
      description: x.short,
      interactionLabel: x.prop.kind === 'paper' ? 'lire' : x.prop.kind === 'screen' ? 'consulter' : 'examiner',
      type: 'clue',
      clueId: x.id,
    })),
    ...c.suspects.map<Interactable>((s) => ({
      id: `suspect:${s.id}`,
      title: s.name,
      description: `${s.role}. ${s.personality.split('.')[0]}.`,
      interactionLabel: 'interroger',
      type: 'suspect',
      suspectId: s.id,
    })),
    {
      id: 'obj:outline',
      title: 'Silhouette à la craie',
      description: 'L’endroit où la victime a été retrouvée.',
      interactionLabel: 'examiner',
      type: 'object',
      flavor: c.crimeScene.outlineFlavor,
    },
    ...(c.crimeScene.weapon
      ? [
          {
            id: 'obj:weapon',
            title: c.crimeScene.weapon.title,
            description: c.crimeScene.weapon.description,
            interactionLabel: 'examiner',
            type: 'object' as const,
            flavor: c.crimeScene.weapon.flavor,
          },
        ]
      : []),
    ...BASE_OBJECTS.map((o) => ({ ...o, ...(c.objects?.[o.id] || {}) })),
  ];
  const map = Object.fromEntries(list.map((i) => [i.id, i]));
  cache.set(c.id, map);
  return map;
}
