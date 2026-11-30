// Mansion layout (meters). 2×2 grid of rooms, 10×10 each.
//   Office   (x -10..0, z -10..0)   |  Security (x 0..10, z -10..0)
//   Living   (x -10..0, z 0..10)    |  Hall     (x 0..10, z 0..10)  ← spawn
import type { ClueId, RoomId, SuspectId } from '../data/mystery';
import { CLUES } from '../data/mystery';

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
  { axis: 'x', at: 10, from: -10, to: 10, doors: [], exterior: true },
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

/** Furniture colliders are registered by the scene (center + footprint). */
export function addCollider(x: number, z: number, w: number, d: number) {
  COLLIDERS.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
}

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

const clue = (id: ClueId, verb = 'examiner'): Interactable => ({
  id: `clue:${id}`,
  title: CLUES[id].name,
  description: CLUES[id].short,
  interactionLabel: verb,
  type: 'clue',
  clueId: id,
});

export const INTERACTABLES: Record<string, Interactable> = Object.fromEntries(
  [
    clue('clock'),
    clue('letter', 'lire'),
    clue('badgeLog', 'consulter'),
    clue('umbrella'),
    clue('will', 'lire'),
    {
      id: 'suspect:victoria',
      title: 'Victoria Blackwood',
      description: 'L’épouse. Élégante, glaciale, elle observe la pluie.',
      interactionLabel: 'interroger',
      type: 'suspect',
      suspectId: 'victoria',
    },
    {
      id: 'suspect:thomas',
      title: 'Thomas Reed',
      description: 'Le garde de sécurité. Il ne quitte pas ses écrans des yeux.',
      interactionLabel: 'interroger',
      type: 'suspect',
      suspectId: 'thomas',
    },
    {
      id: 'suspect:eleanor',
      title: 'Eleanor Hayes',
      description: 'L’assistante. Calme, manteau encore sur les épaules.',
      interactionLabel: 'interroger',
      type: 'suspect',
      suspectId: 'eleanor',
    },
    {
      id: 'obj:desk',
      title: 'Bureau d’Edward',
      description: 'Un bureau en acajou. Des documents y sont éparpillés.',
      interactionLabel: 'fouiller',
      type: 'object',
      flavor: 'Relevés bancaires, agenda, stylo-plume renversé. Une feuille manuscrite attire votre œil sur le sous-main.',
    },
    {
      id: 'obj:statue',
      title: 'Statuette en bronze',
      description: 'L’arme du crime, laissée au sol par la police scientifique.',
      interactionLabel: 'examiner',
      type: 'object',
      flavor: 'Lourde, tachée de sang. Essuyée à la hâte : aucune empreinte exploitable. Quiconque l’a utilisée connaissait le bureau.',
    },
    {
      id: 'obj:outline',
      title: 'Silhouette à la craie',
      description: 'L’endroit où Edward a été retrouvé.',
      interactionLabel: 'examiner',
      type: 'object',
      flavor: 'Edward est tombé face à la porte : il connaissait son agresseur et ne s’est pas méfié.',
    },
    {
      id: 'obj:photo',
      title: 'Photographie de famille',
      description: 'Edward, Victoria et une jeune femme en retrait.',
      interactionLabel: 'regarder',
      type: 'object',
      flavor: 'Gala de charité, il y a cinq ans. La jeune femme en retrait, carnet à la main : Eleanor, à ses débuts.',
    },
    {
      id: 'obj:fireplace',
      title: 'Cheminée',
      description: 'Le feu crépite encore. Rien n’y a été brûlé.',
      interactionLabel: 'examiner',
      type: 'object',
      flavor: 'Des cendres de bûches, rien d’autre. Personne n’a tenté de détruire des documents ici.',
    },
    {
      id: 'obj:monitors',
      title: 'Écrans de surveillance',
      description: 'Six caméras. L’écran du bureau est noir.',
      interactionLabel: 'regarder',
      type: 'object',
      flavor: 'CAM 04 — BUREAU : « SIGNAL DÉSACTIVÉ ». Les autres caméras tournent normalement. Le journal des badges est sur le terminal.',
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
      flavor: 'Droit des affaires, fiscalité offshore, et un vieux roman policier corné. Edward lisait plus qu’il ne le laissait paraître.',
    },
  ].map((i) => [i.id, i as Interactable]),
);

/** Uncollected clue markers + objective helpers. */
export const CLUE_POSITIONS: Record<ClueId, [number, number, number]> = {
  clock: [-1.6, 0.25, -7.6],
  letter: [-5, 0.95, -6.4],
  badgeLog: [5, 1.05, -8.9],
  umbrella: [1.0, 0.6, 8.6],
  will: [-9.2, 1.1, 2.6],
};
