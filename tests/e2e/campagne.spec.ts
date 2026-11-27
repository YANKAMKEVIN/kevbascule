import { expect, test } from '@playwright/test';
import { ROOMS } from '../../src/data/levels';
import { dbg, screen } from './types';

test.use({ deviceScaleFactor: 1 });

/**
 * Parcours complet automatisé dans le vrai jeu (rendu, interface, sauvegarde) :
 * le bot rejoue sa solution avec le rouage d'or dans chacune des 88 salles, Faces cachées comprises,
 * en passant par le bouton « Suivante », jusqu'à la fin de l'histoire.
 */
test('les 88 salles se terminent à la suite, avec tous les rouages, jusqu’à la fin', async ({ page }) => {
  test.setTimeout(30 * 60_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByTestId('jouer').click();
  for (const [i, room] of ROOMS.entries()) {
    if ((await screen(page)) === 'intro') await page.getByTestId('intro').click();
    await expect.poll(() => dbg(page, (b) => b.room())).toBe(room.id);
    await expect.poll(() => screen(page)).toBe('jeu');
    await dbg(page, (b) => b.turbo(16));
    expect(await dbg(page, (b) => b.autoplay(true))).toBe(true);
    await expect.poll(() => screen(page), { timeout: 60_000 }).toMatch(/resultat|fin/);
    if ((await screen(page)) === 'fin') await page.getByTestId('fin-continuer').click();
    if (i < ROOMS.length - 1) await page.getByTestId('suivante').click();
  }
  const save = await dbg(page, (b) => b.save());
  expect(Object.keys(save.rooms)).toHaveLength(88);
  expect(Object.values(save.rooms).every((r) => r.best > 0 && r.gear)).toBe(true);
  await page.getByTestId('salles').click();
  await expect(page.getByTestId('salle-8-X')).toHaveAttribute('aria-disabled', 'false');
  expect(errors).toEqual([]);
});
