import { create } from 'zustand';
import {
  CASES,
  clueOf,
  computeScore,
  getCase,
  isCorrectAccusation,
  suspectOf,
  type CaseData,
  type ClueId,
  type Emotion,
  type SuspectId,
} from '../data/mystery';
import { focus, pickups, reactions } from './registry';
import { SLOTS } from './world';

export type Phase = 'title' | 'cases' | 'intro' | 'playing' | 'ended';
export type Panel = null | 'inventory' | 'dialogue' | 'accuse';

export interface ChatMessage {
  role: 'player' | 'suspect';
  text: string;
  emotion?: Emotion;
  source?: 'ai' | 'script';
}

export interface Toast {
  id: number;
  kind: 'clue' | 'info' | 'contradiction' | 'clear';
  title: string;
  text: string;
  icon?: string;
}

interface GameState {
  phase: Phase;
  panel: Panel;
  locked: boolean;
  runId: number;
  caseId: string;
  /** Best score per solved case (unlocks the next case). */
  progress: Record<string, number>;
  targetId: string | null;
  discovered: ClueId[];
  asked: Record<SuspectId, string[]>;
  contradictions: string[]; // "suspect.topic"
  cleared: SuspectId[];
  chats: Record<SuspectId, ChatMessage[]>;
  activeSuspect: SuspectId | null;
  toasts: Toast[];
  soundOn: boolean;
  voiceOn: boolean;
  rainOn: boolean;
  aiOnline: boolean;
  aiModel: string;
  kokoroOnline: boolean;
  accused: SuspectId | null;
  flash: number; // lightning timestamp for UI flash
  touch: boolean; // touch device → on-screen controls
  cinematic: boolean; // entrance cinematic playing

  set: (p: Partial<GameState>) => void;
  setTarget: (id: string | null) => void;
  collect: (id: ClueId) => boolean;
  toast: (t: Omit<Toast, 'id'>) => void;
  dismissToast: (id: number) => void;
  openDialogue: (id: SuspectId) => void;
  addMessage: (id: SuspectId, m: ChatMessage) => void;
  markAsked: (id: SuspectId, topicId: string) => void;
  accuse: (id: SuspectId) => void;
  startCase: (id: string) => void;
  replay: () => void;
}

function loadPref(key: string) {
  try {
    return localStorage.getItem(key) !== 'off';
  } catch {
    return true;
  }
}

function loadProgress(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem('detective.progress') || '{}') || {};
  } catch {
    return {};
  }
}

function saveProgress(p: Record<string, number>) {
  try {
    localStorage.setItem('detective.progress', JSON.stringify(p));
  } catch {
    /* storage optional */
  }
}

const isTouch = () => {
  try {
    return window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  } catch {
    return false;
  }
};

/** A case is unlocked when it's the first one or the previous case has been solved. */
export function isUnlocked(progress: Record<string, number>, c: CaseData) {
  const idx = CASES.findIndex((x) => x.id === c.id);
  return idx <= 0 || CASES[idx - 1].id in progress;
}

/** The case currently being played (non-hook access). */
export const activeCase = () => getCase(useGame.getState().caseId);

let toastId = 1;

const freshRun = () => ({
  panel: null as Panel,
  targetId: null,
  discovered: [] as ClueId[],
  asked: {} as Record<SuspectId, string[]>,
  contradictions: [] as string[],
  cleared: [] as SuspectId[],
  chats: {} as Record<SuspectId, ChatMessage[]>,
  activeSuspect: null,
  toasts: [] as Toast[],
  accused: null,
});

export const useGame = create<GameState>((set, get) => ({
  phase: 'title',
  locked: false,
  runId: 0,
  caseId: CASES[0].id,
  progress: loadProgress(),
  soundOn: loadPref('detective.sound'),
  voiceOn: loadPref('detective.voice'),
  rainOn: loadPref('detective.rain'),
  aiOnline: false,
  aiModel: '',
  kokoroOnline: false,
  flash: 0,
  touch: isTouch(),
  cinematic: false,
  ...freshRun(),

  set: (p) => set(p),
  setTarget: (id) => {
    if (get().targetId !== id) set({ targetId: id });
  },
  collect: (id) => {
    if (get().discovered.includes(id)) return false;
    set({ discovered: [...get().discovered, id] });
    pickups[id] = performance.now();
    const c = clueOf(activeCase(), id);
    get().toast({ kind: 'clue', title: `Preuve : ${c.name}`, text: c.description, icon: c.icon });
    return true;
  },
  toast: (t) => {
    const id = toastId++;
    set({ toasts: [...get().toasts.slice(-2), { ...t, id }] });
    setTimeout(() => get().dismissToast(id), t.kind === 'clue' ? 7000 : 4500);
  },
  dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
  openDialogue: (id) => {
    const chats = { ...get().chats };
    if (!chats[id]?.length) {
      const s0 = suspectOf(activeCase(), id);
      chats[id] = [{ role: 'suspect', text: s0.greeting, emotion: s0.topics[0].emotion, source: 'script' }];
    }
    // Camera turns toward the suspect while the interrogation is open.
    const s = suspectOf(activeCase(), id);
    const [fx, fz] = SLOTS[s.slot];
    Object.assign(focus, { active: true, x: fx, y: 1.55 * (s.look.height ?? 1), z: fz });
    set({ panel: 'dialogue', activeSuspect: id, chats });
  },
  addMessage: (id, m) => set({ chats: { ...get().chats, [id]: [...(get().chats[id] || []), m] } }),
  markAsked: (id, topicId) => {
    const asked = get().asked;
    const list = asked[id] || [];
    if (list.includes(topicId)) return;
    set({ asked: { ...asked, [id]: [...list, topicId] } });
    const s = suspectOf(activeCase(), id);
    const topic = s.topics.find((t) => t.id === topicId);
    if (topic?.contradiction) {
      reactions[id] = { kind: 'flinch', at: performance.now() };
      set({ contradictions: [...get().contradictions, `${id}.${topicId}`] });
      get().toast({ kind: 'contradiction', title: 'Contradiction relevée !', text: `${s.name} se contredit face aux preuves.`, icon: '⚠️' });
    }
    if (topic?.clears && !get().cleared.includes(id)) {
      reactions[id] = { kind: 'nod', at: performance.now() };
      set({ cleared: [...get().cleared, id] });
      get().toast({ kind: 'clear', title: 'Piste affaiblie', text: `Les preuves confirment la version de ${s.name}.`, icon: '✔️' });
    }
  },
  accuse: (id) => {
    const c = activeCase();
    if (isCorrectAccusation(c, id)) {
      const { score } = computeScore(c, true, get().discovered, get().contradictions);
      const progress = { ...get().progress, [c.id]: Math.max(score, get().progress[c.id] ?? 0) };
      saveProgress(progress);
      set({ progress });
    }
    set({ accused: id, phase: 'ended', panel: null });
  },
  startCase: (id) => set({ ...freshRun(), caseId: id, phase: 'intro', runId: get().runId + 1 }),
  replay: () => set({ ...freshRun(), phase: 'intro', runId: get().runId + 1 }),
}));
