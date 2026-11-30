# Le kit du soir

Ce kit ne contient aucun code : le jeu, c'est vous et votre IA qui le
construisez.

| Fichier | À quoi il sert |
| --- | --- |
| `fiche-identite.md` | La fiche à remplir au palier 1, en quinze minutes. |
| `prompts-paliers.md` | Un prompt de départ par palier, et les phrases de correction qui marchent. |
| `kit-101.md` | Le game design en quelques pages, le vocabulaire, les outils et les pièges. |
| `ressources.md` | Images, sons, palettes et hébergements gratuits, avec leurs liens. |
| `AGENTS.md` | Les consignes que votre agent lit en arrivant. Codex et Cursor le lisent seuls. |
| `CLAUDE.md` | Une ligne qui renvoie Claude Code vers `AGENTS.md`. |

## Par où commencer

**Avec un agent sur votre ordinateur** (Claude Code, Codex, Cursor) :

1. Renommez ce dossier au nom de votre jeu et ouvrez votre agent dedans.
2. Dites-lui : « Lis AGENTS.md, puis aide-moi à remplir fiche-identite.md
   en me posant les questions une par une. »
3. Donnez-lui la version Markdown du brief, puis demandez le palier 2, ou
   davantage d'un coup si vous préférez.

**Avec une IA en conversation** (Claude, ChatGPT dans le navigateur) :

1. Collez le premier prompt de `prompts-paliers.md` et répondez à ses
   questions : il remplit la fiche avec vous.
2. Collez la version Markdown du brief, puis le prompt du palier 2.
3. Enregistrez la page qu'il vous rend dans un fichier `.html` et
   ouvrez-le dans votre navigateur. À chaque version qui marche, gardez une
   copie (`jeu-v1.html`, `jeu-v2.html`…).

## Les phrases qui marchent

- « Garde une copie de la version qui marche avant de continuer. »
- « Quand je fais [ceci], il se passe [cela]. J'attendais [autre chose]. »
- « Ajoute un retour à chaque action, sans changer les règles. »
- « Reviens à la version d'avant. »
- « Mon voisin n'a pas compris quoi faire. Ajoute un tutoriel de dix secondes. »
