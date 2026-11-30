import { expect, test } from './fixtures';
import { screen } from './types';

/**
 * Hors ligne après une seule visite : le service worker met tout le jeu en cache dès son installation
 * (avant : seuls les fichiers déjà affichés l'étaient, les décors des mondes 2 à 8 et la fin manquaient).
 */
test('hors ligne dès la première visite : le jeu se relance et les décors des 8 mondes sont là', async ({ page, context }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect.poll(() => screen(page)).toBe('titre');
  await page.waitForFunction(() => navigator.serviceWorker?.controller != null, null, { timeout: 30_000 });
  // Le cache de cette version contient le jeu entier, et lui seul (les anciennes versions sont effacées).
  const cache = await page.evaluate(async () => {
    const names = (await caches.keys()).filter((k) => k.startsWith('bascule-'));
    const keys = names.length === 1 ? await (await caches.open(names[0] as string)).keys() : [];
    return { names, files: keys.map((r) => new URL(r.url).pathname.split('/').pop() ?? '') };
  });
  expect(cache.names).toHaveLength(1);
  expect(cache.names[0]).not.toBe('bascule-dev');
  for (let w = 1; w <= 8; w++) expect(cache.files).toContain(`monde${w}.webp`);
  expect(cache.files).toEqual(expect.arrayContaining(['fin.webp', 'tic.png', 'titre.webp', '']));

  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => (window as unknown as { __bascule?: { screen(): string } }).__bascule?.screen() === 'titre');
  const decors = await page.evaluate(async () => {
    const ok: string[] = [];
    for (let w = 1; w <= 8; w++) {
      const img = new Image();
      img.src = `assets/monde${w}.webp`;
      if (await img.decode().then(() => true, () => false)) ok.push(`monde${w}`);
    }
    return ok;
  });
  expect(decors).toHaveLength(8);
  // Une salle se joue hors ligne.
  await page.getByTestId('jouer').click();
  await expect.poll(() => screen(page)).toMatch(/intro|jeu/);
  await context.setOffline(false);
  expect(errors).toEqual([]);
});
