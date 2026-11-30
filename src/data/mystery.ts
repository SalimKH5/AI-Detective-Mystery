// Canonical mystery data — the single source of truth.
// The AI only rephrases authorized lines from here; it never decides facts or the culprit.

export type SuspectId = 'victoria' | 'thomas' | 'eleanor';
export type ClueId = 'clock' | 'letter' | 'badgeLog' | 'umbrella' | 'will';
export type Emotion = 'calme' | 'nerveux' | 'froid' | 'défensif' | 'troublé' | 'en colère';
export type RoomId = 'hall' | 'living' | 'office' | 'security';

export interface Clue {
  id: ClueId;
  name: string;
  short: string; // tooltip line
  description: string; // full evidence text
  roomId: RoomId;
  importance: 'clé' | 'secondaire';
  associatedSuspectIds: SuspectId[];
  timelineRelevance: string;
  icon: string;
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
  motive: string;
  publicFacts: string[]; // what the AI may use for free questions
  deflect: string; // scripted fallback for off-topic questions
  topics: Topic[];
  color: string;
}

export interface TimelineEvent {
  time: string; // HH:MM
  text: string;
}

export const CASE = {
  id: 'last-night',
  title: 'La Dernière Nuit',
  location: 'Manoir Blackwood, nuit d’orage',
  victim: 'Edward Blackwood, 58 ans, magnat de l’immobilier',
  murderTime: '22:42',
  culpritId: 'eleanor' as SuspectId,
  introduction:
    'Cette nuit, pendant l’orage, Edward Blackwood a été retrouvé mort dans son bureau, frappé avec une statuette en bronze. Trois personnes se trouvaient au manoir. L’une d’elles ment.',
  explanation:
    'Edward avait découvert qu’Eleanor Hayes détournait l’argent de ses sociétés depuis deux ans. À 21h45, il rédige une lettre annonçant qu’il préviendra la police le lendemain. Eleanor quitte le manoir à 22h00 par la grande porte pour se créer un alibi, puis revient à 22h35 par la porte de service avec son propre badge, pendant que Thomas sécurise le portail sous la tempête. À 22h42, elle frappe Edward avec la statuette ; l’horloge tombe et se fige. Dans sa fuite, elle oublie son parapluie trempé dans le hall — celui qu’elle prétend avoir emporté à 22h00.',
};

export const TIMELINE: TimelineEvent[] = [
  { time: '21:30', text: 'Dispute entre Victoria et Edward au sujet du nouveau testament.' },
  { time: '21:45', text: 'Edward rédige une lettre accusant Eleanor de détournement.' },
  { time: '22:00', text: 'Eleanor sort par la grande porte (badge).' },
  { time: '22:20', text: 'Victoria s’installe au salon, au téléphone avec sa sœur (caméra salon).' },
  { time: '22:30', text: 'Thomas part sécuriser le portail arraché par la tempête (caméra portail).' },
  { time: '22:35', text: 'Le badge d’Eleanor ouvre la porte de service.' },
  { time: '22:42', text: 'Edward est tué dans son bureau. L’horloge tombe et s’arrête.' },
  { time: '22:55', text: 'Thomas revient au poste de sécurité.' },
  { time: '23:05', text: 'Thomas découvre le corps et appelle la police.' },
];

export const CLUES: Record<ClueId, Clue> = {
  clock: {
    id: 'clock',
    name: 'Horloge brisée',
    short: 'Tombée du bureau, le verre éclaté. Les aiguilles sont figées.',
    description:
      'L’horloge de cheminée d’Edward s’est brisée en tombant pendant la lutte. Ses aiguilles sont arrêtées sur 22h42 : l’heure exacte du meurtre.',
    roomId: 'office',
    importance: 'clé',
    associatedSuspectIds: [],
    timelineRelevance: '22:42 — heure du crime',
    icon: '🕰️',
  },
  letter: {
    id: 'letter',
    name: 'Lettre inachevée',
    short: 'Une feuille manuscrite, posée sur le sous-main.',
    description:
      '« Eleanor, j’ai vérifié les comptes moi-même. Deux millions ont disparu en deux ans, toujours par vos virements. Demain à la première heure, j’appelle la police. — E.B. » La lettre n’a jamais été envoyée.',
    roomId: 'office',
    importance: 'clé',
    associatedSuspectIds: ['eleanor'],
    timelineRelevance: '21:45 — mobile d’Eleanor',
    icon: '✉️',
  },
  badgeLog: {
    id: 'badgeLog',
    name: 'Journal des badges',
    short: 'Le terminal enregistre chaque passage de badge et les caméras.',
    description:
      '22:00 E. HAYES — SORTIE porte principale · 22:20–23:05 CAM SALON : V. Blackwood présente · 22:30–22:55 CAM PORTAIL : T. Reed · 22:35 E. HAYES — ENTRÉE porte de service · CAM BUREAU : désactivée.',
    roomId: 'security',
    importance: 'clé',
    associatedSuspectIds: ['eleanor', 'victoria', 'thomas'],
    timelineRelevance: '22:35 — Eleanor revient en secret',
    icon: '🗂️',
  },
  umbrella: {
    id: 'umbrella',
    name: 'Parapluie trempé',
    short: 'Un parapluie noir dans le porte-parapluie. Il goutte encore.',
    description:
      'Parapluie noir monogrammé « E.H. », encore ruisselant : une flaque s’est formée dessous. Il a été posé ici il y a moins d’une heure, sous l’orage.',
    roomId: 'hall',
    importance: 'clé',
    associatedSuspectIds: ['eleanor'],
    timelineRelevance: 'Après 22:30 — quelqu’un est rentré du dehors',
    icon: '☂️',
  },
  will: {
    id: 'will',
    name: 'Testament modifié',
    short: 'Un document notarié glissé dans le secrétaire.',
    description:
      'Nouveau testament daté d’hier, déjà enregistré chez le notaire : Victoria n’hérite plus que de la maison de campagne. La mort d’Edward ne lui rapporte donc rien de plus.',
    roomId: 'living',
    importance: 'secondaire',
    associatedSuspectIds: ['victoria'],
    timelineRelevance: '21:30 — mobile apparent de Victoria',
    icon: '📜',
  },
};

export const CLUE_ORDER: ClueId[] = ['clock', 'letter', 'badgeLog', 'umbrella', 'will'];

export const SUSPECTS: Record<SuspectId, Suspect> = {
  victoria: {
    id: 'victoria',
    name: 'Victoria Blackwood',
    role: 'L’épouse',
    age: 52,
    personality: 'Élégante, maîtresse d’elle-même, glaciale quand on la pousse.',
    dialogueStyle: 'Phrases courtes et soignées, ironie froide, jamais de familiarité.',
    publicBiography: 'Mariée à Edward depuis vingt ans. Un mariage de façade, selon les domestiques.',
    alibi: 'Au salon, au téléphone avec sa sœur, de 22h20 à 23h05.',
    secret: 'Elle savait qu’Edward l’avait déshéritée et comptait demander le divorce.',
    motive: 'Le nouveau testament la déshérite presque entièrement.',
    publicFacts: [
      'Tu étais au salon, au téléphone avec ta sœur, de 22h20 jusqu’à ce que Thomas vienne te prévenir vers 23h05.',
      'Ton mariage avec Edward était froid depuis des années.',
      'Tu as vu Eleanor partir vers 22h00, elle semblait pressée.',
      'Tu n’es pas entrée dans le bureau après 21h30.',
    ],
    deflect: 'Je n’ai rien d’autre à ajouter, inspecteur. Posez-moi des questions utiles.',
    color: '#7a2433',
    topics: [
      {
        id: 'alibi',
        label: 'Où étiez-vous vers 22h40 ?',
        answer:
          'Au salon, au téléphone avec ma sœur, de 22h20 jusqu’à ce que Thomas vienne me prévenir. La caméra du salon vous le confirmera.',
        emotion: 'calme',
      },
      {
        id: 'marriage',
        label: 'Comment allait votre mariage ?',
        answer: 'Comme tous les mariages de vingt ans, inspecteur. Froid, mais civilisé.',
        emotion: 'froid',
      },
      {
        id: 'seen',
        label: 'Avez-vous remarqué quelque chose ce soir ?',
        answer:
          'Eleanor est restée tard avec Edward. Elle est partie vers 22h00, l’air pressé. Je ne l’ai pas revue avant l’arrivée de la police.',
        emotion: 'calme',
      },
      {
        id: 'will',
        label: 'Ce testament vous déshérite.',
        answer:
          'Oui, je le savais. Nous nous sommes disputés à 21h30. Mais il est déjà enregistré chez le notaire : la mort d’Edward ne me rapporte rien. Je n’avais aucune raison de le tuer ce soir.',
        emotion: 'nerveux',
        requiresClue: 'will',
        clears: true,
      },
    ],
  },
  thomas: {
    id: 'thomas',
    name: 'Thomas Reed',
    role: 'Le garde de sécurité',
    age: 41,
    personality: 'Défensif, observateur, ancien militaire, n’aime pas qu’on doute de lui.',
    dialogueStyle: 'Rapport factuel, phrases sèches, appelle le détective « inspecteur ».',
    publicBiography: 'Garde du manoir depuis six ans. Connaît chaque porte et chaque caméra.',
    alibi: 'Dehors, à sécuriser le portail arraché par la tempête, de 22h30 à 22h55.',
    secret: 'Edward lui avait fait couper la caméra du bureau il y a un mois.',
    motive: 'Edward menaçait de le renvoyer pour des absences.',
    publicFacts: [
      'De 22h30 à 22h55 tu étais dehors à sécuriser le portail arraché par la tempête ; la caméra du portail t’a filmé.',
      'Edward t’avait fait désactiver la caméra de son bureau il y a un mois.',
      'Tu as vu Eleanor Hayes partir à 22h00 par la grande porte.',
      'Tu as découvert le corps à 23h05 et appelé la police aussitôt.',
    ],
    deflect: 'Je vous ai dit ce que je sais, inspecteur. Je fais mon travail, c’est tout.',
    color: '#1f3550',
    topics: [
      {
        id: 'alibi',
        label: 'Où étiez-vous vers 22h40 ?',
        answer:
          'Dehors. La tempête avait arraché le portail, je l’ai sécurisé de 22h30 à 22h55. La caméra du portail m’a filmé tout du long.',
        emotion: 'défensif',
      },
      {
        id: 'camera',
        label: 'Pourquoi aucune image du bureau ?',
        answer:
          'Monsieur Blackwood m’avait fait couper cette caméra il y a un mois. Il recevait des gens… discrètement. Je n’ai pas posé de questions.',
        emotion: 'nerveux',
      },
      {
        id: 'seen',
        label: 'Qui est entré ou sorti ce soir ?',
        answer:
          'Mademoiselle Hayes est partie à 22h00 par la grande porte. Après ça, personne à ma connaissance. Mais j’étais dehors une partie du temps.',
        emotion: 'calme',
      },
      {
        id: 'badge',
        label: 'Le journal indique une entrée à 22h35.',
        answer:
          'Porte de service, badge de mademoiselle Hayes ? J’étais au portail, je n’ai rien vu. Mais ce badge, elle ne le prête jamais. Jamais.',
        emotion: 'troublé',
        requiresClue: 'badgeLog',
        clears: true,
      },
    ],
  },
  eleanor: {
    id: 'eleanor',
    name: 'Eleanor Hayes',
    role: 'L’assistante personnelle',
    age: 34,
    personality: 'Intelligente, posée, précise. Perd pied quand les faits la rattrapent.',
    dialogueStyle: 'Vocabulaire professionnel, phrases mesurées, détourne l’attention vers les autres.',
    publicBiography: 'Assistante d’Edward depuis cinq ans. Gère son agenda, ses rendez-vous et ses comptes.',
    alibi: 'Prétend être partie à 22h00 avec son parapluie et n’être revenue qu’à l’appel de la police.',
    secret: 'Elle a détourné deux millions, est revenue à 22h35 et a tué Edward à 22h42.',
    motive: 'Aucun mobile apparent : une employée modèle, selon Edward lui-même.',
    publicFacts: [
      'Tu affirmes avoir quitté le manoir à 22h00 précises, avec ton parapluie, et n’être revenue qu’à l’appel de la police.',
      'Tu gérais l’agenda, les rendez-vous et les comptes d’Edward.',
      'Tu soupçonnes Victoria, car Edward venait de modifier son testament.',
      'Tu nies fermement être revenue au manoir avant l’appel de la police et toute implication dans la mort d’Edward.',
    ],
    deflect: 'Je vous ai dit tout ce que je savais. Vous perdez votre temps avec moi, inspecteur.',
    color: '#5b6470',
    topics: [
      {
        id: 'alibi',
        label: 'Où étiez-vous vers 22h40 ?',
        answer:
          'Chez moi. J’ai quitté le manoir à 22h00 précises, avec mon parapluie, et je ne suis revenue que lorsque la police m’a appelée.',
        emotion: 'calme',
      },
      {
        id: 'work',
        label: 'Quel était votre rôle auprès d’Edward ?',
        answer:
          'Je gérais son agenda, ses rendez-vous, ses comptes. Je connaissais ses affaires mieux que sa propre femme.',
        emotion: 'calme',
      },
      {
        id: 'suspicion',
        label: 'Qui aurait voulu sa mort ?',
        answer:
          'Victoria. Edward venait de modifier son testament. Je ne dis rien de plus, ce n’est pas à moi d’accuser.',
        emotion: 'froid',
      },
      {
        id: 'badge',
        label: 'Votre badge a ouvert la porte de service à 22h35.',
        answer: 'C’est… impossible. Quelqu’un a dû utiliser mon badge. Je l’ai peut-être perdu.',
        emotion: 'nerveux',
        requiresClue: 'badgeLog',
        contradiction: true,
      },
      {
        id: 'umbrella',
        label: 'Votre parapluie trempé est dans le hall.',
        answer:
          'Je… j’ai dû l’oublier en partant. Oui, c’est ça. Il pleuvait depuis des heures, c’est normal qu’il soit mouillé.',
        emotion: 'troublé',
        requiresClue: 'umbrella',
        contradiction: true,
      },
      {
        id: 'letter',
        label: 'Edward avait découvert vos détournements.',
        answer:
          'Il… il allait tout détruire. Cinq ans de ma vie. Je… je ne dirai plus rien sans mon avocat.',
        emotion: 'en colère',
        requiresClue: 'letter',
        contradiction: true,
      },
    ],
  },
};

export const SUSPECT_ORDER: SuspectId[] = ['victoria', 'thomas', 'eleanor'];

export const ACCUSATION_MIN_CLUES = 3;

/** Deterministic accusation check — the only place the verdict is decided. */
export function isCorrectAccusation(id: SuspectId): boolean {
  return id === CASE.culpritId;
}

export function computeScore(correct: boolean, discovered: ClueId[], contradictions: string[]) {
  const clueScore = discovered.length * 6; // max 30
  const contraScore = Math.min(contradictions.length, 3) * 7; // max 21 → capped below
  const raw = (correct ? 50 : 0) + clueScore + contraScore;
  const score = Math.min(100, raw);
  const rank =
    !correct ? 'Affaire classée sans suite' : score >= 95 ? 'Légende de la Criminelle' : score >= 75 ? 'Inspecteur chevronné' : 'Intuition payante';
  return { score, rank };
}

/** Validates the mystery is complete and solvable. Returns a list of problems (empty = OK). */
export function validateMystery(): string[] {
  const errors: string[] = [];
  const ids = Object.keys(SUSPECTS) as SuspectId[];
  if (ids.length !== 3) errors.push('Il faut exactement trois suspects.');
  if (!ids.includes(CASE.culpritId)) errors.push('Le coupable doit être un suspect valide.');
  for (const clue of Object.values(CLUES)) {
    for (const s of clue.associatedSuspectIds) if (!SUSPECTS[s]) errors.push(`Indice ${clue.id} : suspect inconnu ${s}`);
  }
  for (const s of Object.values(SUSPECTS)) {
    for (const t of s.topics) if (t.requiresClue && !CLUES[t.requiresClue]) errors.push(`Sujet ${s.id}.${t.id} : indice inconnu`);
  }
  const times = TIMELINE.map((e) => e.time);
  if ([...times].sort().join() !== times.join()) errors.push('La chronologie n’est pas ordonnée.');
  if (!times.includes(CASE.murderTime)) errors.push('L’heure du crime manque dans la chronologie.');
  const culprit = SUSPECTS[CASE.culpritId];
  const contra = culprit.topics.filter((t) => t.contradiction && t.requiresClue);
  if (contra.length < 2) errors.push('Le coupable doit être exposé par au moins deux contradictions.');
  for (const s of Object.values(SUSPECTS)) {
    if (s.id === CASE.culpritId) continue;
    if (!s.topics.some((t) => t.clears)) errors.push(`${s.name} doit pouvoir être disculpé par une preuve.`);
    if (s.topics.some((t) => t.contradiction)) errors.push(`${s.name} ne doit pas avoir de contradiction.`);
  }
  return errors;
}
