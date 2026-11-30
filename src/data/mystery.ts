// Mystery engine: shared types, the case registry, deterministic verdict and validation.
// Each case is a handcrafted, fixed truth. The AI only rephrases authorized lines from a case;
// it never decides facts or the culprit.
import { LAST_NIGHT } from './cases/lastNight';
import { LAST_TOAST } from './cases/lastToast';
import { MISSING_PAINTING } from './cases/missingPainting';

export type SuspectId = string;
export type ClueId = string;
export type Emotion = 'calme' | 'nerveux' | 'froid' | 'défensif' | 'troublé' | 'en colère';
export type RoomId = 'hall' | 'living' | 'office' | 'security';

/** Fixed places in the mansion where a clue prop can be placed. */
export type SpotId =
  | 'office-desk'
  | 'office-floor'
  | 'security-desk'
  | 'security-floor'
  | 'hall-stand'
  | 'hall-console'
  | 'hall-wall'
  | 'living-secretary'
  | 'living-table'
  | 'living-fireplace';

/** Where a suspect waits during the investigation. */
export type SlotId = 'hall' | 'living' | 'security' | 'office';

export type PropKind = 'clock' | 'watch' | 'paper' | 'screen' | 'umbrella' | 'glass' | 'gloves' | 'painting' | 'vial';

export interface Clue {
  id: ClueId;
  name: string;
  short: string; // tooltip line
  description: string; // full evidence text
  spot: SpotId;
  importance: 'clé' | 'secondaire';
  associatedSuspectIds: SuspectId[];
  timelineRelevance: string;
  icon: string;
  prop: { kind: PropKind; lines?: string[]; title?: string; time?: [number, number]; hue?: number };
}

export interface Topic {
  id: string;
  label: string; // question asked by the detective
  answer: string; // canonical scripted answer
  emotion: Emotion;
  requiresClue?: ClueId;
  contradiction?: boolean; // exposes a lie
  clears?: boolean; // confirms the suspect's alibi / removes a motive
}

export interface SuspectLook {
  female: boolean;
  outfit: 'gown' | 'uniform' | 'coat' | 'suit' | 'apron';
  color: string;
  hair: string;
  hairStyle: 'bun' | 'short' | 'bob' | 'long' | 'bald';
  accessory?: 'pearls' | 'badge' | 'glasses' | 'cap' | 'mustache' | 'bowtie' | 'scarf';
  height?: number; // scale, default 1
}

export interface Suspect {
  id: SuspectId;
  name: string;
  role: string;
  age: number;
  personality: string;
  dialogueStyle: string;
  publicBiography: string;
  alibi: string;
  secret: string; // never sent to the AI
  motive: string; // apparent motive shown to the player (must not spoil)
  publicFacts: string[]; // what the AI may use for free questions
  deflect: string; // scripted fallback for off-topic questions
  greeting: string;
  topics: Topic[];
  look: SuspectLook;
  slot: SlotId;
  voice: { pitch: number; rate: number };
}

export interface TimelineEvent {
  time: string; // HH:MM
  text: string;
}

export interface CaseData {
  id: string;
  order: number;
  title: string;
  tagline: string;
  difficulty: 1 | 2 | 3;
  location: string;
  victim: string;
  murderTime: string;
  culpritId: SuspectId;
  introduction: string;
  explanation: string;
  report: { time: string; place: string; present: string; mission: string };
  crimeScene: {
    pos: [number, number]; // x, z on the floor
    rot: number;
    outlineFlavor: string;
    weapon?: { kind: 'statue' | 'cord' | 'glassShards'; title: string; description: string; flavor: string };
  };
  timeline: TimelineEvent[];
  clues: Clue[];
  suspects: Suspect[];
  accusationMinClues: number;
  timeClueId: ClueId;
  objectives: { time: string; verify: string };
  aria: {
    briefing: string;
    clue: Record<ClueId, string>;
    hints: string[]; // 6 hints, one per objective step
  };
  ending: { win: string; lose: string };
  /** Optional overrides for the mansion's decorative objects (desk, monitors, photo...). */
  objects?: Record<string, { title?: string; description?: string; flavor?: string }>;
}

export const CASES: CaseData[] = [LAST_NIGHT, LAST_TOAST, MISSING_PAINTING].sort((a, b) => a.order - b.order);

export function getCase(id: string | undefined): CaseData {
  return CASES.find((c) => c.id === id) || CASES[0];
}

export const clueOf = (c: CaseData, id: ClueId) => c.clues.find((x) => x.id === id)!;
export const suspectOf = (c: CaseData, id: SuspectId) => c.suspects.find((x) => x.id === id)!;
export const firstName = (s: Suspect) => s.name.split(' ')[0];

/** Deterministic accusation check — the only place the verdict is decided. */
export function isCorrectAccusation(c: CaseData, id: SuspectId): boolean {
  return id === c.culpritId;
}

export function computeScore(c: CaseData, correct: boolean, discovered: ClueId[], contradictions: string[]) {
  const clueScore = Math.round((discovered.length / c.clues.length) * 30); // max 30
  const maxContra = c.suspects.find((s) => s.id === c.culpritId)!.topics.filter((t) => t.contradiction).length;
  const contraScore = Math.round((Math.min(contradictions.length, maxContra) / maxContra) * 20); // max 20
  const score = Math.min(100, (correct ? 50 : 0) + clueScore + contraScore);
  const rank = !correct
    ? 'Affaire classée sans suite'
    : score >= 95
      ? 'Légende de la Criminelle'
      : score >= 75
        ? 'Inspecteur chevronné'
        : 'Intuition payante';
  return { score, rank };
}

/** Validates a case is complete and solvable. Returns a list of problems (empty = OK). */
export function validateCase(c: CaseData): string[] {
  const errors: string[] = [];
  const p = (m: string) => errors.push(`[${c.id}] ${m}`);
  const ids = c.suspects.map((s) => s.id);
  const clueIds = c.clues.map((x) => x.id);
  if (c.suspects.length !== 3) p('Il faut exactement trois suspects.');
  if (new Set(ids).size !== ids.length) p('Identifiants de suspects dupliqués.');
  if (new Set(clueIds).size !== clueIds.length) p('Identifiants d’indices dupliqués.');
  if (new Set(c.suspects.map((s) => s.slot)).size !== 3) p('Deux suspects partagent le même emplacement.');
  if (new Set(c.clues.map((x) => x.spot)).size !== c.clues.length) p('Deux indices partagent le même emplacement.');
  if (!ids.includes(c.culpritId)) p('Le coupable doit être un suspect valide.');
  if (!clueIds.includes(c.timeClueId)) p('Indice horaire inconnu.');
  if (c.accusationMinClues > c.clues.length) p('Seuil d’accusation impossible.');
  if (c.aria.hints.length < 6) p('ARIA a besoin de 6 indices d’aide.');
  for (const clue of c.clues) {
    for (const s of clue.associatedSuspectIds) if (!ids.includes(s)) p(`Indice ${clue.id} : suspect inconnu ${s}`);
    if (!c.aria.clue[clue.id]) p(`ARIA n’a pas de commentaire pour ${clue.id}`);
  }
  for (const s of c.suspects) {
    for (const t of s.topics) if (t.requiresClue && !clueIds.includes(t.requiresClue)) p(`Sujet ${s.id}.${t.id} : indice inconnu`);
    if (!s.topics.some((t) => t.id === 'alibi')) p(`${s.name} n’a pas de sujet « alibi ».`);
  }
  const times = c.timeline.map((e) => e.time);
  if ([...times].sort().join() !== times.join()) p('La chronologie n’est pas ordonnée.');
  if (!times.includes(c.murderTime)) p('L’heure du crime manque dans la chronologie.');
  const culprit = c.suspects.find((s) => s.id === c.culpritId);
  if (culprit && culprit.topics.filter((t) => t.contradiction && t.requiresClue).length < 2)
    p('Le coupable doit être exposé par au moins deux contradictions.');
  for (const s of c.suspects) {
    if (s.id === c.culpritId) continue;
    if (!s.topics.some((t) => t.clears)) p(`${s.name} doit pouvoir être disculpé par une preuve.`);
    if (s.topics.some((t) => t.contradiction)) p(`${s.name} ne doit pas avoir de contradiction.`);
  }
  return errors;
}

export function validateAllCases(): string[] {
  return CASES.flatMap(validateCase);
}
