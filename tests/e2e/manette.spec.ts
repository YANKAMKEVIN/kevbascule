import { expect, test } from './fixtures';
import { focused, press, withPad } from './pad';
import { dbg, frames, screen } from './types';

test.beforeEach(async ({ page }) => {
  await withPad(page);
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect.poll(() => screen(page)).toBe('titre');
});

test('menus à la manette : croix pour choisir, A pour valider, B pour revenir', async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Premier appui : le curseur se pose sur le choix principal.
  await press(page, 'bas');
  await expect.poll(() => focused(page)).toBe('jouer');
  await press(page, 'bas');
  await expect.poll(() => focused(page)).toBe('mondes');
  await press(page, 'A');
  await expect.poll(() => screen(page)).toBe('mondes');
  // Sur l'écran des mondes, le curseur arrive tout seul sur le dernier monde ouvert.
  await expect.poll(() => focused(page)).toBe('monde-1');
  // Monde 2 verrouillé : on peut le viser, mais A le refuse. (Téléphone en portrait : une seule colonne.)
  const [vers, retour] = isMobile ? (['bas', 'haut'] as const) : (['droite', 'gauche'] as const);
  await press(page, vers);
  await expect.poll(() => focused(page)).toBe('monde-2');
  await press(page, 'A');
  expect(await screen(page)).toBe('mondes');
  await press(page, retour);
  await press(page, 'A');
  await expect.poll(() => screen(page)).toBe('salles');
  await expect.poll(() => focused(page)).toBe('salle-1-1');
  await press(page, 'B');
  await expect.poll(() => screen(page)).toBe('mondes');
  await press(page, 'B');
  await expect.poll(() => screen(page)).toBe('titre');
  // Options : l'heure III est à droite de l'heure II, sous l'heure I ; A l'ouvre, le curseur arrive sur « Fermer », B referme.
  // De retour au titre, le curseur est déjà sur l'heure I.
  await expect.poll(() => focused(page)).toBe('jouer');
  await press(page, 'bas');
  await expect.poll(() => focused(page)).toBe('mondes');
  await press(page, 'droite');
  await expect.poll(() => focused(page)).toBe('options');
  // Remonter d'un cran ramène à l'heure I.
  await press(page, 'haut');
  await expect.poll(() => focused(page)).toBe('jouer');
  await press(page, 'bas');
  await press(page, 'droite');
  await expect.poll(() => focused(page)).toBe('options');
  await press(page, 'A');
  await expect.poll(() => screen(page)).toBe('options');
  await expect.poll(() => focused(page)).toBe('fermer');
  await press(page, 'B');
  await expect.poll(() => screen(page)).toBe('titre');
  expect(errors).toEqual([]);
});

test('à la manette du titre à la salle, pause et retour, sans saut parasite', async ({ page }) => {
  await press(page, 'A');
  await expect.poll(() => screen(page)).toBe('intro');
  await expect.poll(() => focused(page)).toBe('intro');
  // A tenu pour passer l'introduction : il ne doit pas devenir un saut une fois la salle ouverte.
  await page.evaluate(() => ((window as unknown as { __pad: { buttons: { pressed: boolean }[] } }).__pad.buttons[0]!.pressed = true));
  await expect.poll(() => screen(page)).toBe('jeu');
  const y0 = await dbg(page, (b) => b.state()?.player.y ?? 0);
  await frames(page, 30);
  expect(await dbg(page, (b) => b.state()?.player.y ?? 0)).toBe(y0);
  await page.evaluate(() => ((window as unknown as { __pad: { buttons: { pressed: boolean }[] } }).__pad.buttons[0]!.pressed = false));
  await frames(page, 3);
  // Un nouvel appui sur A, lui, fait bien sauter Tic.
  await page.evaluate(() => ((window as unknown as { __pad: { buttons: { pressed: boolean }[] } }).__pad.buttons[0]!.pressed = true));
  await expect.poll(() => dbg(page, (b) => b.state()?.player.y ?? 0)).toBeLessThan(y0 - 4);
  await page.evaluate(() => ((window as unknown as { __pad: { buttons: { pressed: boolean }[] } }).__pad.buttons[0]!.pressed = false));

  // Start : pause, curseur sur « Reprendre » ; B reprend.
  await press(page, 'start');
  await expect.poll(() => screen(page)).toBe('pause');
  await expect.poll(() => focused(page)).toBe('reprendre');
  await press(page, 'B');
  await expect.poll(() => screen(page)).toBe('jeu');

  // Start puis descendre jusqu'à « Quitter la salle ».
  await press(page, 'start');
  await expect.poll(() => focused(page)).toBe('reprendre');
  for (let i = 0; i < 4; i++) await press(page, 'bas');
  await expect.poll(() => focused(page)).toBe('quitter');
  await press(page, 'A');
  await expect.poll(() => screen(page)).toBe('salles');
});

test('menus au clavier : flèches pour choisir, Entrée pour valider, Échap pour revenir', async ({ page }) => {
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => focused(page)).toBe('jouer');
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => focused(page)).toBe('mondes');
  await page.keyboard.press('Enter');
  await expect.poll(() => screen(page)).toBe('mondes');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Escape');
  await expect.poll(() => screen(page)).toBe('titre');
  // Entrée sans rien de sélectionné : lance le choix principal (Jouer), Espace passe l'introduction.
  await page.mouse.click(5, 5);
  await page.keyboard.press('Enter');
  await expect.poll(() => screen(page)).toBe('intro');
  await page.keyboard.press('Space');
  await expect.poll(() => screen(page)).toBe('jeu');
  // En jeu, les flèches pilotent Tic, pas un curseur.
  const x0 = await dbg(page, (b) => b.state()?.player.x ?? 0);
  await page.keyboard.down('ArrowRight');
  await expect.poll(() => dbg(page, (b) => b.state()?.player.x ?? 0)).toBeGreaterThan(x0 + 10);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.press('Escape');
  await expect.poll(() => screen(page)).toBe('pause');
  await page.keyboard.press('Escape');
  await expect.poll(() => screen(page)).toBe('jeu');
  // Fin de salle : un saut donné trop tard (Espace) ne fait pas sauter l'écran de résultat ; Entrée passe à la suivante.
  await dbg(page, (b) => b.turbo(8));
  await dbg(page, (b) => b.autoplay(false));
  await expect.poll(() => screen(page), { timeout: 30_000 }).toBe('resultat');
  await page.keyboard.press('Space');
  await frames(page, 5);
  expect(await screen(page)).toBe('resultat');
  await page.keyboard.press('Enter');
  await expect.poll(() => dbg(page, (b) => b.room())).toBe('1-2');
  await expect.poll(() => screen(page)).toBe('jeu');
});

test('Espace tenu pour passer l’introduction : la répétition du clavier ne fait pas sauter Tic', async ({ page }) => {
  await page.keyboard.press('Enter');
  await expect.poll(() => screen(page)).toBe('intro');
  // Vraie touche tenue : un appui puis les répétitions automatiques du clavier.
  const cdp = await page.context().newCDPSession(page);
  const espace = (type: 'keyDown' | 'keyUp', autoRepeat = false): Promise<unknown> =>
    cdp.send('Input.dispatchKeyEvent', { type, code: 'Space', key: ' ', windowsVirtualKeyCode: 32, autoRepeat });
  await espace('keyDown');
  await expect.poll(() => screen(page)).toBe('jeu');
  const y0 = await dbg(page, (b) => b.state()?.player.y ?? 0);
  let yMin = y0;
  for (let i = 0; i < 12; i++) {
    await espace('keyDown', true);
    await frames(page, 2);
    yMin = Math.min(yMin, await dbg(page, (b) => b.state()?.player.y ?? 0));
  }
  await espace('keyUp');
  expect(yMin).toBe(y0);
  // Relâchée puis appuyée à nouveau : Tic saute.
  await espace('keyDown');
  await expect.poll(() => dbg(page, (b) => b.state()?.player.y ?? 0)).toBeLessThan(y0);
  await espace('keyUp');
  // Échap tenu : la pause s'ouvre une fois et reste ouverte.
  await page.keyboard.down('Escape');
  for (let i = 0; i < 6; i++) await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Escape', key: 'Escape', windowsVirtualKeyCode: 27, autoRepeat: true });
  await page.keyboard.up('Escape');
  await frames(page, 3);
  expect(await screen(page)).toBe('pause');
});
