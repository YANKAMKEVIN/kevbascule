/**
 * Parcours complet de l'appli Android de Bascule sur un vrai Android (émulateur de la CI ou
 * téléphone branché en USB) : installation, démarrage, polices embarquées, pont natif, mondes au
 * doigt, première salle (intro, Tic poussé à droite avec le bouton tactile tenu), bouton retour
 * (menus, intro, pause, reprise, résultat, titre), arrière-plan (salle en pause), salle terminée
 * par la démonstration, paysage, cadence d'images, puis sortie de l'appli.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { back, check, diag, finish, homeAndBack, inForeground, launch, measureFps, MIN_FPS, rotate, screenPoint, sh, shot, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';

// Prédicats exécutés dans la page : ils ne dépendent que de leur argument.
const ecran = (nom) => window.__bascule?.screen() === nom;
const etat = (page) => page.evaluate(() => ({ ecran: window.__bascule.screen(), x: window.__bascule.state()?.player.x ?? null }));

/** Toucher, puis attente du résultat ; sur l'émulateur lent un toucher se perd parfois : on réessaie. */
async function toucherVers(page, sel, libelle, fn, arg = null) {
  for (let essai = 1; essai <= 3; essai++) {
    if (await page.evaluate((s) => !!document.querySelector(s), sel)) await tapOn(page, sel);
    if (await page.waitForFunction(fn, arg, { timeout: 8000 }).then(() => true, () => false)) return check(true, libelle);
    console.log(`      essai ${essai} : ${libelle} pas encore là`);
  }
  await diag(libelle);
  return check(false, libelle);
}

/** Bouton retour, puis attente de l'écran attendu. */
async function retourVers(page, libelle, nom) {
  await back();
  if (await until(page, libelle, ecran, 8000, nom)) return check(true, libelle);
  await diag(libelle);
  return check(false, libelle);
}

/**
 * Bouton tactile tenu au doigt (vrai appui : posé, maintenu, levé) jusqu'à ce que `fini` soit vrai dans
 * la page, ou au plus `ms` de temps réel. On attend un état, pas une durée : sur l'émulateur logiciel
 * (4 à 5 images/s), deux secondes ne suffisaient pas toujours. Renvoie les relevés faits pendant l'appui
 * (bouton enfoncé, position de Tic, images de simulation jouées) pour le diagnostic.
 */
async function tenir(page, sel, fini, arg, ms) {
  // Le bouton doit être le premier élément sous le doigt (l'intro qui s'efface peut encore le couvrir).
  await until(page, `${sel} sous le doigt`, (s) => {
    const r = document.querySelector(s).getBoundingClientRect();
    return !!document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest(s);
  }, 8000, sel);
  const b = await page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
  const p = await screenPoint(page, b.x, b.y);
  const releve = () => page.evaluate((s) => {
    const st = window.__bascule.state();
    return { enfonce: document.querySelector(s).classList.contains('down'), x: st?.player.x ?? null, images: st?.total ?? null, ecran: window.__bascule.screen() };
  }, sel);
  const releves = [];
  await sh(`input motionevent DOWN ${p.x} ${p.y}`);
  const t0 = Date.now();
  try {
    while (Date.now() - t0 < ms) {
      releves.push({ t: Date.now() - t0, ...(await releve()) });
      if (await page.evaluate(fini, arg)) break;
      await sleep(500);
    }
  } finally {
    await sh(`input motionevent UP ${p.x} ${p.y}`);
  }
  return releves;
}

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu démarre', ecran, 120000, 'titre');
  check(true, `appli ouverte et écran titre affiché en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  // Charge les polices depuis les fichiers de l'appli (elles ne sont lues qu'à leur premier usage).
  await page.evaluate(() => Promise.all(['800 20px Fraunces', '700 20px Nunito'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready)).catch(() => {});
  check(
    await page.evaluate(() => ['Fraunces', 'Nunito'].every((n) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === n && f.status === 'loaded'))),
    'polices embarquées chargées (hors ligne)',
  );
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVBASCULE natif prêt v${VERSION}`), `bouton retour branché (journal : « natif prêt v${VERSION} »)`);
  check(await page.evaluate(() => !navigator.serviceWorker?.controller), "pas de service worker dans l'appli (fichiers déjà embarqués)");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'portrait : aucun débordement horizontal');
  await sleep(1500);
  await shot('1-titre');

  // Les mondes au doigt ; le retour ramène au titre (l'appli ne se ferme pas).
  await toucherVers(page, '[data-testid=mondes]', 'les mondes au toucher', ecran, 'mondes');
  await retourVers(page, 'retour sur les mondes : titre', 'titre');

  // Première salle : l'intro du monde, que le retour referme (comme son bouton).
  await toucherVers(page, '[data-testid=jouer]', 'première salle au toucher (intro du monde)', ecran, 'intro');
  await shot('2-intro');
  await retourVers(page, "retour sur l'intro : la salle commence", 'jeu');
  check(await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid=pad-right]')).visibility !== 'hidden'), 'boutons tactiles affichés');

  // ▶ tenu au doigt : Tic avance vers la droite (de plus de 10 px). Le doigt reste posé jusqu'à ce que
  // Tic ait avancé, au plus 20 s de temps réel.
  const avant = await etat(page);
  const releves = await tenir(page, '[data-testid=pad-right]', (x0) => (window.__bascule.state()?.player.x ?? 0) > x0 + 10, avant.x, 20000);
  const apres = await etat(page);
  if (!check(apres.x > avant.x + 10, `bouton ▶ tenu au doigt : Tic avance (${avant.x?.toFixed(0)} → ${apres.x?.toFixed(0)}, en ${releves.at(-1)?.t ?? 0} ms)`)) {
    console.log(`      relevés pendant l'appui : ${JSON.stringify(releves)}`);
    await diag('bouton droite');
  }
  await shot('3-salle');
  const fps = await measureFps(page);
  check(fps >= MIN_FPS, `cadence en salle : ${fps.toFixed(0)} images/s, qualité ${await page.evaluate(() => window.__bascule.quality())} (minimum ${MIN_FPS} sur l'émulateur)`);

  // Retour en salle : la pause (l'appli ne se ferme pas) ; encore : la salle reprend.
  await retourVers(page, "retour en salle : pause (l'appli ne se ferme pas)", 'pause');
  await shot('4-pause');
  await retourVers(page, 'retour sur la pause : la salle reprend', 'jeu');

  // Arrière-plan (bouton accueil) pendant la salle : elle attend en pause ; « Reprendre » au doigt.
  await homeAndBack();
  await sleep(1500);
  if (!check(await page.evaluate(() => window.__bascule.screen() === 'pause'), 'après un passage en arrière-plan : la salle est en pause')) await diag('après accueil');
  await toucherVers(page, '[data-testid=reprendre]', '« Reprendre » au doigt', ecran, 'jeu');

  // La salle terminée par la démonstration du jeu (le toucher est vérifié plus haut) : résultat enregistré.
  await page.evaluate(() => { window.__bascule.turbo(4); window.__bascule.autoplay(false); });
  const fin = await until(page, 'salle terminée', ecran, 60000, 'resultat');
  if (!check(fin, 'salle terminée : écran de résultat')) await diag('résultat');
  check(await page.evaluate(() => (window.__bascule.save().rooms['1-1']?.best ?? 0) > 0), 'temps de la salle enregistré');
  await sleep(800);
  await shot('5-resultat');

  // Retour sur le résultat : les salles ; puis les mondes ; puis le titre.
  await retourVers(page, 'retour sur le résultat : les salles', 'salles');
  await retourVers(page, 'retour sur les salles : les mondes', 'mondes');
  await retourVers(page, 'retour sur les mondes : titre', 'titre');

  // Téléphone tourné à l'horizontale : l'appli suit, les boutons du titre restent entiers.
  await rotate(page, 1);
  const tenue = await page.evaluate(() => {
    const inside = (el) => { const b = el?.getBoundingClientRect(); return !!b && b.width > 0 && b.left >= -1 && b.right <= innerWidth + 1 && b.top >= -1 && b.bottom <= innerHeight + 1; };
    const btns = ['jouer', 'mondes', 'options'].map((id) => document.querySelector(`[data-testid=${id}]`));
    return { w: innerWidth, h: innerHeight, paysage: innerWidth > innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1, boutons: btns.every(inside) };
  });
  check(tenue.paysage && !tenue.overflow && tenue.boutons, `paysage : titre entier à l'écran (${JSON.stringify(tenue)})`);
  await shot('6-paysage');
  await rotate(page, 0);

  // Retour depuis le titre : l'appli se ferme.
  await sleep(800);
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour depuis le titre : l'appli se ferme")) await diag('retour au titre');
} catch (err) {
  error = err;
}
await finish(error);
