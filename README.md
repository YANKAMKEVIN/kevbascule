# Bascule — l'ascension de l'Horloge-Monde

Plateformer de précision **original**, jouable au doigt, au clavier et à la manette.

Tic, un petit oiseau mécanique, gravit l'Horloge-Monde arrêtée pour la remettre en marche. Sa capacité : **la Bascule**. D'un appui, les blocs d'**Ambre** disparaissent et ceux d'**Azur** apparaissent (et inversement). Une bascule qui l'enfermerait dans un bloc est refusée.

## Contenu

| | |
|---|---|
| Salles | **88** : 8 mondes de 10 salles + 1 **Face cachée** par monde |
| Mondes | L'Atelier des Rouages (sauts, murs, pointes) · Le Beffroi d'Ambre (la Bascule) · Les Serres suspendues (fleurs-ressorts) · La Fonderie (passerelles friables) · Les Aqueducs de Lune (plateformes mobiles) · Le Carillon (bascule imposée au rythme des cloches) · L'Observatoire des Vents (courants d'air) · Le Grand Cadran (tout à la fois) |
| Défis | Un **rouage d'or** par salle, à rapporter jusqu'à la sortie (perdu si l'on tombe). Les 10 rouages d'un monde ouvrent sa Face cachée. |
| Chronos | Chrono par salle, **chrono d'or** à battre, meilleur temps et nombre de chutes sauvegardés |
| Aide | Démonstration fantôme dans chaque salle, mode Aide (vitesse 80 % / 60 %, ne compte pas pour les records) |
| Commandes | Flèches / ZQSD / WASD, Espace ou Z pour sauter, X ou Maj pour basculer, R pour recommencer, Échap pour la pause ; boutons tactiles ; manette |

La maniabilité est celle d'un plateformer exigeant : saut à hauteur variable, temps de grâce au bord, saut mémorisé juste avant l'atterrissage, glissade et saut mural.

## Jouer

```bash
npm install
npm run dev          # puis ouvrir l'adresse affichée (téléphone sur le même réseau : npm run dev -- --host)
```

Version en ligne : GitHub Pages (publiée automatiquement à chaque push sur `main`).

## Qualité

| Commande | Rôle |
|---|---|
| `npm run typecheck` | TypeScript strict (`noUncheckedIndexedAccess`, etc.) |
| `npm run lint` | ESLint, fichiers limités à 450 lignes (pas de fichier-dieu) |
| `npm test` | Vitest : physique, Bascule, métronome, vents, plateformes, sauvegarde, progression, solveur, et **les 88 salles rejouées avec et sans rouage d'or** |
| `npm run e2e` | Playwright : parcours joueur (Pixel 7 au doigt + ordinateur au clavier) et **campagne complète des 88 salles dans le vrai jeu** |
| `npm run verify` | Tout sauf l'e2e |

La CI GitHub Actions bloque sur le typage, le lint, les tests, le build et les tests de bout en bout.

### Chaque salle est prouvée faisable

`src/bot/solver.ts` est un A* pondéré qui joue **la vraie simulation** avec les seules commandes du joueur (gauche, droite, saut, bascule, bas). Pour chaque salle il trouve une solution sans rouage et une avec ; elles sont enregistrées dans `src/data/replays.json`, rejouées par les tests, servent de démonstration fantôme en jeu et fixent le chrono d'or.

```bash
python3 tools/salles/monde6.py        # régénère src/data/rooms/w6.ts depuis les plans
tools/checkw.sh 6                     # le solveur vérifie les 11 salles du monde 6
npx tsx tools/replays.ts              # rassemble les solutions
npx tsx tools/viz.ts 6-4              # carte de chaleur de la recherche (diagnostic)
```

## Architecture

```
src/
  core/      types, masques d'entrée, maths (pingPong, FNV-1a, chrono)
  data/      mondes, salles (plans générés par tools/salles), décodage, solutions du bot
  sim/       simulation déterministe à pas fixe 60 Hz, sans DOM : collisions, phases, vents, plateformes
  bot/       solveur A*, encodage des replays
  meta/      progression : déblocages, rouages, médailles, totaux
  save/      sauvegarde versionnée : migrations, somme de contrôle FNV-1a, copie de secours, nettoyage
  render/    Canvas 2D : décor peint par monde, tuiles pré-rendues, sprite de Tic, particules, ondes de bascule
  audio/     musique générative (un thème par monde) et sons synthétisés en WebAudio
  input/     clavier, tactile, manette, lecture scriptée (démonstration et tests)
  ui/        écrans et HUD en DOM
  game/      application et session de jeu
```

- **Simulation** : état 100 % JSON, rejouable à l'image près ; le rendu et l'audio ne font que consommer ses évènements.
- **Mobile** : rendu limité en résolution, couches de tuiles pré-rendues, particules en réserve, mise en page portrait (commandes sous la salle) et paysage (commandes sur les côtés), PWA installable hors ligne.
- **Illustrations** : décors peints générés pour le projet (titre, 8 mondes, fin, Tic), convertis en WebP par `tools/assets.mjs`.
