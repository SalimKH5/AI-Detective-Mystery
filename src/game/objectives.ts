import { ACCUSATION_MIN_CLUES, CLUE_ORDER, SUSPECT_ORDER } from '../data/mystery';
import type { useGame } from './store';

type S = ReturnType<typeof useGame.getState>;

export function getObjective(s: Pick<S, 'discovered' | 'asked' | 'contradictions'>) {
  const d = s.discovered;
  const alibis = SUSPECT_ORDER.filter((id) => s.asked[id].includes('alibi')).length;
  if (!d.includes('clock'))
    return { step: 1, text: 'Fouillez le bureau d’Edward (traversez le salon, à gauche) pour établir l’heure du crime.' };
  if (alibis < 3) return { step: 2, text: `Le crime a eu lieu à 22h42. Demandez à chaque suspect où il était (${alibis}/3).` };
  if (d.length < ACCUSATION_MIN_CLUES)
    return { step: 3, text: `Vérifiez les alibis : salle de sécurité, hall, salon. Preuves : ${d.length}/${CLUE_ORDER.length}.` };
  if (s.contradictions.length === 0)
    return { step: 4, text: 'Confrontez les suspects à vos preuves pour relever une contradiction. L’accusation est possible [I].' };
  if (d.length < CLUE_ORDER.length)
    return { step: 5, text: `Un suspect se contredit. Accusez-le [I], ou trouvez les preuves restantes (${d.length}/${CLUE_ORDER.length}).` };
  return { step: 6, text: 'Toutes les preuves sont réunies. Ouvrez le dossier [I] et portez votre accusation.' };
}
