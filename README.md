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
| Aide | Démonstration fantôme dans chaque salle, mode Aide (vitesse 80 % / 60 %, ne compte pas pour les records ; une tentative jouée même en partie au ralenti reste « aidée » jusqu'à « Recommencer ») |
| Commandes | Flèches / ZQSD / WASD, Espace ou Z pour sauter, X ou Maj pour basculer, R pour recommencer, Échap pour la pause ; boutons tactiles ; manette |
| Menus | Au doigt, à la souris, au clavier (flèches, Entrée, Échap) ou **à la manette** (croix ou stick pour choisir, A pour valider, B pour revenir, Start pour la pause) |
| Indications | Le jeu montre les commandes du moyen utilisé en dernier : touches du clavier, boutons de manette dessinés (A, B, X, RB, Start) ou boutons à l'écran. Au clavier et à la manette, une légende en bas des menus rappelle comment choisir, valider et revenir ; la pause rappelle les commandes de jeu |
| Premiers pas | Accueil posé sur un cadran d'émail : l'heure I (« Remonter », puis « Remonter · 1-4 »…) est le seul gros bouton, sous le pouce ; « Les mondes » (II) et « Options » (III) sont deux cartouches plus petits. Dans la toute première salle, une main fantôme montre ▶ (avancer) puis ⬆ (sauter), le reste de l'écran assombri ; elle ne revient plus ensuite |
| Fin de salle | Titre qui change d'une salle à l'autre, phrase qui nomme l'exploit (« Sans une chute, 2,03 s sous le chrono d'or. »), badges et temps qui arrivent en file, puis la prochaine récompense (Face cachée, monde, salle suivante) |
| Couleurs | La couleur ne dit jamais rien seule : les blocs d'Ambre portent une barre en biais, ceux d'Azur un anneau, et la phase est écrite dans le bandeau |
| Sauvegarde | Automatique. Si le navigateur la refuse (navigation privée, stockage plein), un message le dit, et un autre quand elle remarche |

La maniabilité est celle d'un plateformer exigeant : saut à hauteur variable, temps de grâce au bord, saut mémorisé juste avant l'atterrissage, glissade et saut mural.

## Identité : un cadran d'horloge en émail

L'interface est fabriquée avec ce dont parle le jeu : une horloge. Rien n'est partagé avec les autres jeux du catalogue.

| | |
|---|---|
| Matière | Émail blanc cassé, bleu émail, acier bleui ; le laiton ne sert qu'aux filets, à la lunette et à la couronne (`src/ui/styles.css` : `--email`, `--email-bleu`, `--acier`, `--laiton`) |
| Lettrage | **Federo** pour les titres, les boutons et les heures (licence SIL OFL 1.1, paquet `@fontsource/federo`, embarquée en woff2 : `src/ui/police.css`) ; Nunito pour le texte courant |
| Bouton | Une heure du cadran : cartouche d'émail aux coins échancrés, deux filets, chiffre romain dans un médaillon. Retour et pause : des poussoirs ronds en émail |
| Verbe | « Remonter » (l'horloge) à la place de « Jouer » (`src/meta/menu.ts`) |
| Mouvement | La trotteuse de la petite seconde avance par à-coups, une seconde à la fois ; coupée sous `prefers-reduced-motion` |
| Menu | Une montre de gousset devant la peinture : le titre est sur le cadran, les entrées sont les heures I, II, III. **La couronne** (un vrai bouton, au doigt, à la souris, au clavier) fait tourner le disque des heures d'un cran et amène l'entrée suivante sous l'index ; au clavier et à la manette, le cadran suit le curseur (`src/ui/cadran.ts`) |
| Écrans | Mondes : la peinture de chaque monde au-dessus de sa plaque d'émail, heure romaine en médaillon. Salles : des index d'émail numérotés I à X. Fenêtres (pause, options, fin de salle, introduction) : plaques d'émail à double filet, minuterie « chemin de fer » sous les titres, distinctions en poinçons |
| HUD | Guichets pour le chrono et les chutes, réserve de phase à aiguille (Ambre / Azur, toujours écrit), poussoir de pause, boutons tactiles cerclés d'un filet de laiton |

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
| `npm run lint` | ESLint, fichiers limités à 400 lignes (pas de fichier-dieu) |
| `npm test` | Vitest (258 tests) : chiffres romains, verbe et entrées du cadran, rotation du disque des heures, police embarquée, mouvements limités à transform/opacity, physique et cas limites (coins, temps de grâce, saut mémorisé, Bascule refusée), premier geste guidé, titres et phrases de fin de salle, palette de l'émail (contraste 4,5:1 sur l'émail, le bleu émail et l'acier bleui ; Ambre et Azur distincts en protanopie, deutéranopie et tritanopie), sauvegarde (migrations, JSON corrompu, version future, stockage plein ou interdit), commandes tactiles multi-doigts et manette, navigation des menus (manette, clavier), alertes de sauvegarde, boucle à pas fixe, progression, solveur, et **les 88 salles rejouées avec et sans rouage d'or**, en simulation pure et dans la vraie boucle de jeu |
| `npm run e2e` | Playwright : parcours joueur et parcours des écrans (Pixel 7 + ordinateur), **vrais appuis tactiles** (pouce qui glisse d'un bouton à l'autre, deux doigts), stockage interdit/plein/corrompu avec alerte visible, copie de secours, menus à la manette et au clavier, touches tenues (Espace tenu sur l'introduction, Échap tenu), indications de commandes qui suivent le moyen utilisé, réglages appliqués en cours de salle, pause onglet caché, **hors ligne dès la première visite** (8 décors), cibles d'au moins 44 px et fenêtres entières sur petit téléphone (iPhone SE debout et couché, Pixel 7 couché), **cadran** (`cadran.spec.ts` : verbe « Remonter », heures romaines, couronne de 48 px qui tourne le disque d'un cran, au doigt et au clavier, trotteuse arrêtée en mouvement réduit, montre entière sur téléphone couché, guichets du HUD), **grille du top 10 mobile** (`grille.spec.ts` : bouton principal d'au moins 240 × 52 px centré entre 72 et 79 % de la hauteur, deux touchers au plus avant de jouer, premier geste en moins de 10 s, main fantôme visible puis disparue, contrastes, cibles de 44 px, fin de salle en file) et **campagne complète des 88 salles dans le vrai jeu**. Port réglable : `PW_PORT=5731 npm run e2e`. Aucune relance automatique ; `PW_CPU_LENT=4 npm run e2e` rejoue tout avec un processeur 4× plus lent |
| `npm run verify` | Tout sauf l'e2e |

La CI GitHub Actions bloque sur le typage, le lint, les tests, le build et les tests de bout en bout (dont une passe sur processeur ralenti ×4). Les tests de bout en bout attendent des états, jamais des durées : un test qui ne passerait qu'au second essai est un défaut à corriger, pas à relancer.

### Chaque salle est prouvée faisable

`src/bot/solver.ts` est un A* pondéré qui joue **la vraie simulation** avec les seules commandes du joueur (gauche, droite, saut, bascule, bas). Pour chaque salle il trouve une solution sans rouage et une avec ; elles sont enregistrées dans `src/data/replays.json`, rejouées par les tests, servent de démonstration fantôme en jeu et fixent le chrono d'or.

```bash
python3 tools/salles/monde6.py        # régénère src/data/rooms/w6.ts depuis les plans
tools/checkw.sh 6                     # le solveur vérifie les 11 salles du monde 6
npx tsx tools/replays.ts              # rassemble les solutions
npx tsx tools/viz.ts 6-4              # carte de chaleur de la recherche (diagnostic)
```

## Appli Android

Bascule existe aussi en appli Android (Capacitor) : plein écran, icône et écran de démarrage avec Tic devant l'Horloge-Monde, polices et images embarquées (aucune connexion nécessaire, pas de service worker dans l'appli).

- **Télécharger** : [kevbascule.apk](https://github.com/yankamkevin/kevbascule/releases/latest/download/kevbascule.apk) (dernière version publiée).
- **Bouton retour** : comme Échap ou B à la manette : en salle, la pause ; dans la pause, la reprise ; dans les menus et fenêtres, leur bouton « Retour » ; au titre, il quitte l'appli (`src/native/retour.ts`).
- **Arrière-plan** : la salle se met en pause et le son se coupe.
- **CI** (`.github/workflows/android.yml`) : construction de l'APK, puis parcours au doigt sur un émulateur Android (`tests/e2e/android.mjs`, Tic poussé avec le bouton ▶ tenu) ; à chaque fusion sur `main`, l'APK est publié dans les Releases (`android-v<version>`).

```bash
npm run mobile:sync     # build + contrôle de dist/ + copie dans android/
npm run mobile:icones   # icônes et écran de démarrage (public/assets/heros.webp sur titre.webp)
npm run mobile:apk      # APK signé (clé fournie par KEV_KEYSTORE)
npm run mobile:test     # parcours au doigt sur un Android branché (adb)
```

Signature : `bash mobile/creer-cle.sh kevbascule` crée la clé et l'enregistre dans les secrets GitHub (jamais dans le dépôt).

## Appli iOS

Le même jeu existe en appli iPhone et iPad (Capacitor), construite et lancée sur un simulateur iPhone à chaque PR (`.github/workflows/ios.yml`, `tests/e2e/ios.mjs`).

- **Usages d'iOS** : plein écran sans barre d'état, indicateur d'accueil discret (un premier glisser du bas ne quitte pas la partie par mégarde), interface hors de l'encoche et de la barre d'accueil (`env(safe-area-inset-*)`), pas de rebond de la page. Le **glisser depuis le bord gauche** fait ce que fait le bouton retour d'Android ; l'appli ne se ferme jamais d'elle-même (règle de l'App Store). En arrière-plan, la partie se met en pause.
- **Icône et démarrage** : `npm run mobile:icones-ios` (même source que l'icône Android).
- **Version** : `npm run mobile:ios` reprend la version de `package.json` (et le numéro de build, comme le versionCode d'Android).

```bash
npm run mobile:ios      # jeu construit -> ios/ (Mac avec Xcode pour la suite)
open ios/App/App.xcodeproj
```

**Ce qu'il reste à faire de ton côté (Kevin)** : sans compte Apple Developer (99 $ par an), l'appli n'est pas signée ; elle tourne sur le simulateur mais ne s'installe ni sur un vrai iPhone, ni sur TestFlight, ni sur l'App Store. Avec le compte, il faudra créer l'identifiant `dev.kevin.kevbascule` dans App Store Connect et ajouter aux secrets du dépôt le certificat de distribution et une clé d'API App Store Connect ; la CI pourra alors publier sur TestFlight.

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
  meta/menu  verbe du jeu (« Remonter ») et entrées de l'accueil
  ui/        écrans et HUD en DOM : cadran.ts (montre, couronne, disque des heures), romain.ts, une feuille par composant
             (police, styles, cadran, ecrans, fenetres, hud, grille)
  game/      application et session de jeu
```

- **Simulation** : état 100 % JSON, rejouable à l'image près ; le rendu et l'audio ne font que consommer ses évènements. Les tests vérifient qu'à 30, 60 ou 144 Hz (ou en cadence saccadée) la partie est identique image par image, et qu'aucune entrée, même aléatoire, ne fait entrer Tic dans un mur.
- **Sauvegarde** : enveloppe avec somme de contrôle, copie de secours, migrations ; une sauvegarde d'une version plus récente du jeu est mise de côté (`kevbascule.save.future`) au lieu d'être écrasée ; stockage plein : la copie de secours cède sa place ; stockage interdit : partie en mémoire.
- **Mobile** : résolution plafonnée (DPR ≤ 2), qualité « éco » automatique si l'appareil reste sous ~45 images/s (DPR ≤ 1,25, moitié moins de particules), aucune allocation par image dans le HUD et les effets, pause quand l'onglet est caché, commandes tactiles multi-doigts (on glisse le pouce d'une direction à l'autre), couches de tuiles pré-rendues, particules en réserve, mise en page portrait (commandes sous la salle) et paysage (commandes sur les côtés ; pause et résultat compacts sur téléphone couché), cibles tactiles d'au moins 44 px, PWA installable : tout le jeu est mis en cache dès la première visite (liste des fichiers donnée au service worker à la construction, cache propre à chaque version).
- **Illustrations** : décors peints générés pour le projet (titre, 8 mondes, fin, Tic), convertis en WebP par `tools/assets.mjs`.

## Décisions laissées à Kevin

- **Temps de grâce et saut mémorisé : 5 ou 6 images ?** Les réglages valent 6 (`PHYS.coyote`, `PHYS.buffer` dans `src/sim/physics.ts`), mais le compteur est décrémenté dans l'image même où il sert : en pratique, le joueur dispose de **5 images** (≈ 83 ms) pour sauter après avoir quitté un bord, ou avant d'atterrir. Le test `physique-limites.test.ts` fige ce comportement. Passer réellement à 6 changerait la maniabilité (un peu plus permissive) et obligerait à régénérer les 176 solutions du bot (`npx tsx tools/replays.ts`) et donc les chronos d'or. Rien n'est changé tant que Kevin n'a pas tranché.
