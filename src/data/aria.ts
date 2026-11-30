// ARIA — the detective's AI assistant. Fixed, hand-written lines (no LLM): she only
// comments on evidence the player has already found, so she can never spoil or invent facts.
// Case-specific lines (briefing, clue comments, hints) live in each case file.
import { firstName, type CaseData, type SuspectId } from './mystery';

export const ARIA_NAME = 'ARIA';

export const ARIA = {
  contradiction: (c: CaseData, id: SuspectId) => {
    const s = c.suspects.find((x) => x.id === id);
    return `Contradiction détectée. La déclaration de ${s ? firstName(s) : 'ce suspect'} ne correspond pas aux preuves. Notez-le, inspecteur.`;
  },
  cleared: (c: CaseData, id: SuspectId) => `Alibi corroboré. Les preuves confirment la version de ${c.suspects.find((x) => x.id === id)?.name}.`,
  accuseReady: 'Nous avons assez d’éléments pour porter une accusation. Mais nous n’aurons qu’une seule chance, inspecteur.',
  objective: (text: string) => `Nouvel objectif. ${text}`,
  win: (c: CaseData, score: number, rank: string) => {
    const culprit = c.suspects.find((x) => x.id === c.culpritId)!;
    return `Affaire résolue, inspecteur. ${culprit.name} a été arrêté${culprit.look.female ? 'e' : ''} et a avoué. Score de l’enquête : ${score} sur cent. Rang : ${rank}. Ce fut un honneur de travailler avec vous.`;
  },
  lose: (c: CaseData, accusedId: SuspectId) => {
    const a = c.suspects.find((x) => x.id === accusedId)!;
    return `Je crains que nous ayons commis une erreur, inspecteur. ${a.name} était innocent${a.look.female ? 'e' : ''}. ${c.ending.lose}`;
  },
};
