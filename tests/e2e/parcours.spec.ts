import { expect, test } from './fixtures';
import { dbg, screen } from './types';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('parcours joueur : menu, intro, commandes tactiles, pause, démonstration, fin de salle, sauvegarde', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await expect(page.getByTestId('jouer')).toHaveText('Remonter');
  await page.getByTestId('mondes').click();
  await expect(page.getByTestId('monde-1')).toHaveAttribute('aria-disabled', 'false');
  await expect(page.getByTestId('monde-2')).toHaveAttribute('aria-disabled', 'true');
  await page.getByTestId('monde-1').click();
  await expect(page.getByTestId('salle-1-2')).toHaveAttribute('aria-disabled', 'true');
  await page.getByTestId('salle-1-1').click();
  await expect(page.getByTestId('intro')).toBeVisible();
  await page.getByTestId('intro').click();
  await expect.poll(() => screen(page)).toBe('jeu');

  // Les boutons tactiles (téléphone) ou le clavier (ordinateur) font avancer Tic.
  const x0 = await dbg(page, (b) => b.state()?.player.x ?? 0);
  if (test.info().project.name === 'mobile') {
    const box = await page.getByTestId('pad-right').boundingBox();
    if (!box) throw new Error('pas de bouton droite');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
  } else {
    await expect(page.getByTestId('pad-right')).toBeHidden();
    await page.keyboard.down('ArrowRight');
  }
  // On tient la touche jusqu'à ce que Tic ait avancé (et non pendant une durée fixe : la CI peut être lente).
  await expect.poll(() => dbg(page, (b) => b.state()?.player.x ?? 0), { timeout: 10_000 }).toBeGreaterThan(x0 + 10);
  if (test.info().project.name === 'mobile') await page.mouse.up();
  else await page.keyboard.up('ArrowRight');

  await page.getByTestId('pause').click();
  await expect(page.getByTestId('reprendre')).toBeVisible();
  await page.getByTestId('demo').click();
  await expect.poll(() => screen(page)).toBe('jeu');

  await dbg(page, (b) => b.turbo(8));
  await dbg(page, (b) => b.autoplay(true));
  await expect(page.getByTestId('suivante')).toBeVisible({ timeout: 30_000 });
  const rec = await dbg(page, (b) => b.save().rooms['1-1']);
  expect(rec?.best).toBeGreaterThan(0);
  expect(rec?.gear).toBe(true);

  await page.reload();
  await expect(page.getByTestId('jouer')).toContainText('Remonter · 1-2');
  await page.getByTestId('options').click();
  await expect(page.getByTestId('fermer')).toBeVisible();
  await page.getByTestId('fermer').click();
  expect(errors).toEqual([]);
});
