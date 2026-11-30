// ARIA — the detective's AI assistant. Fixed, hand-written lines (no LLM): she only
// comments on evidence the player has already found, so she can never spoil or invent facts.
import { SUSPECTS, type ClueId, type SuspectId } from './mystery';

export const ARIA_NAME = 'ARIA';

export const ARIA = {
  briefing:
    'Bonsoir, inspecteur Morgan. Ici ARIA, votre assistante d’enquête. Edward Blackwood a été retrouvé mort dans son bureau, frappé avec une statuette en bronze. Trois personnes se trouvaient au manoir cette nuit. L’une d’elles ment. Je vous suggère de commencer par le bureau de la victime, au fond du salon.',
  clue: {
    clock: 'Horloge enregistrée. Les aiguilles sont figées sur vingt-deux heures quarante-deux. Nous tenons l’heure du crime.',
    letter: 'Lettre analysée. Edward accusait Eleanor Hayes d’avoir détourné deux millions, et comptait prévenir la police dès le lendemain. Voilà un mobile sérieux.',
    badgeLog:
      'Journal des badges récupéré. Victoria et Thomas apparaissent sur les caméras au moment du crime. Et le badge d’Eleanor a rouvert la porte de service à vingt-deux heures trente-cinq.',
    umbrella: 'Parapluie enregistré. Initiales E. H. Il ruisselle encore : son propriétaire est rentré de dehors il y a moins d’une heure.',
    will: 'Testament enregistré. Victoria est presque déshéritée, mais le document est déjà chez le notaire. La mort d’Edward ne lui rapporte rien de plus.',
  } satisfies Record<ClueId, string>,
  contradiction: (id: SuspectId) =>
    `Contradiction détectée. La déclaration de ${SUSPECTS[id].name.split(' ')[0]} ne correspond pas aux preuves. Notez-le, inspecteur.`,
  cleared: (id: SuspectId) => `Alibi corroboré. Les preuves confirment la version de ${SUSPECTS[id].name}.`,
  accuseReady: 'Nous avons assez d’éléments pour porter une accusation. Mais nous n’aurons qu’une seule chance, inspecteur.',
  objective: (text: string) => `Nouvel objectif. ${text}`,
  win: (score: number, rank: string) =>
    `Affaire résolue, inspecteur. Eleanor Hayes a été arrêtée et a avoué. Score de l’enquête : ${score} sur cent. Rang : ${rank}. Ce fut un honneur de travailler avec vous.`,
  lose: (name: string) =>
    `Je crains que nous ayons commis une erreur, inspecteur. ${name} était innocent. La véritable coupable, Eleanor Hayes, a quitté le pays pendant la nuit.`,
  hints: [
    'Le bureau d’Edward se trouve au nord-ouest : traversez le salon, puis la porte du fond. Cherchez ce qui a pu s’arrêter au moment du drame.',
    'Interrogez les trois suspects. Demandez à chacun où il se trouvait vers vingt-deux heures quarante. Approchez-vous et appuyez sur E.',
    'Les alibis doivent être vérifiés. La salle de sécurité enregistre les badges et les caméras. Le hall et le salon cachent aussi quelque chose.',
    'Ouvrez un interrogatoire : les questions marquées d’un éclair confrontent le suspect à vos preuves. Cherchez celui dont l’histoire s’effondre.',
    'Un suspect s’est contredit. Vous pouvez l’accuser depuis le dossier, touche I. Les preuves restantes renforceraient votre score.',
    'Toutes les preuves sont réunies. Ouvrez le dossier avec la touche I, et désignez le coupable.',
  ],
};
