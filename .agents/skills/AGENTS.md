# Consignes pour l'agent

Ce jeu est construit pendant une soirée AI First, une game jam de deux
heures. La personne qui te parle n'est pas forcément développeuse. Elle te
donne un brief découpé en cinq paliers et une fiche d'identité de son jeu.

## Comment travailler

- Fais ce que la personne demande : un palier, plusieurs, ou tout le jeu
  d'un coup. C'est elle qui choisit le rythme.
- Le jeu doit tourner dans un navigateur sans que le joueur installe quoi
  que ce soit. Choisis la solution la plus simple qui tient les règles du
  palier, et dis en une phrase ce que tu as choisi.
- Jeu au tour par tour (quiz, cartes, plateau, aventure, gestion) : une
  seule page HTML avec son CSS et son JavaScript, sans dépendance, sauf
  demande contraire.
- Jeu en temps réel : Phaser ou KAPLAY chargés depuis un CDN, ou du Canvas
  pur. Pas d'étape de build, pas de `npm install`, sauf demande contraire.
- Quand le brief marque « À TRANCHER », pose la question à la personne avec
  les options et ce que chacune change. Ne tranche pas pour elle.
- Parle simplement. Un mot technique s'explique la première fois.
- Après chaque changement, dis comment ouvrir le jeu et quoi essayer pour
  vérifier.

## Les règles de la soirée

1. Avant chaque gros changement, garde une copie de la version qui marche. Si le
   projet est suivi par Git, pose un point de sauvegarde avec une légende en
   français. Sinon, copie le fichier (`jeu-v2.html`).
2. Au palier 3 (le ressenti), ne change aucune règle du jeu. Ajoute des
   retours, pas de la difficulté.
3. Les contrôles répondent au moment où le joueur appuie et s'arrêtent au
   moment où il relâche.
4. Tout ce que dit un son, l'écran le dit aussi. Un bouton visible coupe
   et rallume le son.
5. « Rejouer » remet tout à zéro : score, vies, position, chrono.
6. Images et sons : générés par le code, faits par la personne, ou sous
   licence libre (Kenney, CC0). Note leur source dans un commentaire.
7. Aucune clé d'API dans une page que le joueur charge. Si la personne veut
   un personnage piloté par une IA, explique-lui pourquoi et propose une
   solution qui garde la clé hors de la page.
8. Après le gel (palier 5), ne modifie plus rien sans que la personne te
   dise explicitement qu'elle reprend le travail.
