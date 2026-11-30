import { create } from 'zustand';
import { CLUES, SUSPECTS, type ClueId, type Emotion, type SuspectId } from '../data/mystery';

export type Phase = 'title' | 'intro' | 'playing' | 'ended';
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
  playerPos: [number, number, number];
  playerYaw: number;
  flash: number; // lightning timestamp for UI flash

  set: (p: Partial<GameState>) => void;
  setTarget: (id: string | null) => void;
  collect: (id: ClueId) => boolean;
  toast: (t: Omit<Toast, 'id'>) => void;
  dismissToast: (id: number) => void;
  openDialogue: (id: SuspectId) => void;
  addMessage: (id: SuspectId, m: ChatMessage) => void;
  markAsked: (id: SuspectId, topicId: string) => void;
  accuse: (id: SuspectId) => void;
  replay: () => void;
}

const emptyAsked = (): Record<SuspectId, string[]> => ({ victoria: [], thomas: [], eleanor: [] });
const emptyChats = (): Record<SuspectId, ChatMessage[]> => ({ victoria: [], thomas: [], eleanor: [] });

function loadPref(key: string) {
  try {
    return localStorage.getItem(key) !== 'off';
  } catch {
    return true;
  }
}

function loadVoice() {
  try {
    return localStorage.getItem('detective.voice') !== 'off';
  } catch {
    return true;
  }
}

function loadSound() {
  try {
    return localStorage.getItem('detective.sound') !== 'off';
  } catch {
    return true;
  }
}

let toastId = 1;

export const useGame = create<GameState>((set, get) => ({
  phase: 'title',
  panel: null,
  locked: false,
  runId: 0,
  targetId: null,
  discovered: [],
  asked: emptyAsked(),
  contradictions: [],
  cleared: [],
  chats: emptyChats(),
  activeSuspect: null,
  toasts: [],
  soundOn: loadSound(),
  voiceOn: loadVoice(),
  rainOn: loadPref('detective.rain'),
  aiOnline: false,
  aiModel: '',
  kokoroOnline: false,
  accused: null,
  playerPos: [5, 0, 8.5],
  playerYaw: 0,
  flash: 0,

  set: (p) => set(p),
  setTarget: (id) => {
    if (get().targetId !== id) set({ targetId: id });
  },
  collect: (id) => {
    if (get().discovered.includes(id)) return false;
    set({ discovered: [...get().discovered, id] });
    const c = CLUES[id];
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
    if (chats[id].length === 0) {
      const s = SUSPECTS[id];
      chats[id] = [{ role: 'suspect', text: greeting(id), emotion: s.topics[0].emotion, source: 'script' }];
    }
    set({ panel: 'dialogue', activeSuspect: id, chats });
  },
  addMessage: (id, m) => set({ chats: { ...get().chats, [id]: [...get().chats[id], m] } }),
  markAsked: (id, topicId) => {
    const asked = get().asked;
    if (asked[id].includes(topicId)) return;
    set({ asked: { ...asked, [id]: [...asked[id], topicId] } });
    const topic = SUSPECTS[id].topics.find((t) => t.id === topicId);
    if (topic?.contradiction) {
      set({ contradictions: [...get().contradictions, `${id}.${topicId}`] });
      get().toast({ kind: 'contradiction', title: 'Contradiction relevée !', text: `${SUSPECTS[id].name} se contredit face aux preuves.`, icon: '⚠️' });
    }
    if (topic?.clears && !get().cleared.includes(id)) {
      set({ cleared: [...get().cleared, id] });
      get().toast({ kind: 'clear', title: 'Piste affaiblie', text: `Les preuves confirment la version de ${SUSPECTS[id].name}.`, icon: '✔️' });
    }
  },
  accuse: (id) => set({ accused: id, phase: 'ended', panel: null }),
  replay: () =>
    set({
      phase: 'intro',
      panel: null,
      runId: get().runId + 1,
      targetId: null,
      discovered: [],
      asked: emptyAsked(),
      contradictions: [],
      cleared: [],
      chats: emptyChats(),
      activeSuspect: null,
      toasts: [],
      accused: null,
      playerPos: [5, 0, 8.5],
      playerYaw: 0,
    }),
}));

function greeting(id: SuspectId) {
  switch (id) {
    case 'victoria':
      return 'Inspecteur. Faites vite, je vous prie. Cette nuit est déjà assez longue.';
    case 'thomas':
      return 'Inspecteur. Je suis à votre disposition. J’ai déjà tout dit aux agents, mais allez-y.';
    case 'eleanor':
      return 'Bonsoir, inspecteur. Je suis revenue dès que la police m’a appelée. Comment puis-je vous aider ?';
  }
}
