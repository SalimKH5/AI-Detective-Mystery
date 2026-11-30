import type { CaseData } from '../data/mystery';
import type { useGame } from './store';

type S = ReturnType<typeof useGame.getState>;

export function getObjective(c: CaseData, s: Pick<S, 'discovered' | 'asked' | 'contradictions'>) {
  const d = s.discovered;
  const total = c.clues.length;
  const alibis = c.suspects.filter((x) => (s.asked[x.id] || []).includes('alibi')).length;
  const crimeTime = c.murderTime.replace(':', 'h');
  if (!d.includes(c.timeClueId)) return { step: 1, text: c.objectives.time };
  if (alibis < 3) return { step: 2, text: `Le crime a eu lieu vers ${crimeTime}. Demandez à chaque suspect où il était (${alibis}/3).` };
  if (d.length < c.accusationMinClues) return { step: 3, text: `${c.objectives.verify} Preuves : ${d.length}/${total}.` };
  if (s.contradictions.length === 0)
    return { step: 4, text: 'Confrontez les suspects à vos preuves pour relever une contradiction. L’accusation est possible [I].' };
  if (d.length < total) return { step: 5, text: `Un suspect se contredit. Accusez-le [I], ou trouvez les preuves restantes (${d.length}/${total}).` };
  return { step: 6, text: 'Toutes les preuves sont réunies. Ouvrez le dossier [I] et portez votre accusation.' };
}
