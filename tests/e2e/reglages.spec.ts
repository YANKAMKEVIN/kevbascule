import { expect, test } from './fixtures';
import { dbg, frames, screen } from './types';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect.poll(() => screen(page)).toBe('titre');
});

test('Options depuis la pause : le chrono à l’écran disparaît et revient aussitôt, sans attendre la salle suivante', async ({ page }) => {
  await page.getByTestId('jouer').click();
  await page.getByTestId('intro').click();
  await expect.poll(() => screen(page)).toBe('jeu');
  const time = page.locator('.hud-time');
  await expect(time).toBeVisible();
  for (const visible of [false, true]) {
    await page.getByTestId('pause').click();
    await page.getByRole('button', { name: 'Options' }).click();
    await expect.poll(() => screen(page)).toBe('options');
    await page.getByLabel('Chrono à l’écran').setChecked(visible);
    await page.getByTestId('fermer').click();
    await expect.poll(() => screen(page)).toBe('pause');
    await page.getByTestId('reprendre').click();
    await expect.poll(() => screen(page)).toBe('jeu');
    if (visible) await expect(time).toBeVisible();
    else await expect(time).toBeHidden();
    await frames(page, 3);
  }
  expect(await dbg(page, (b) => b.save()).then((s) => (s as unknown as { settings: { timer: boolean } }).settings.timer)).toBe(true);
});

test('Effacer la progression remet aussi le son et les tremblements aux réglages d’origine', async ({ page }) => {
  await page.getByTestId('options').click();
  await expect.poll(() => screen(page)).toBe('options');
  await page.getByLabel('Musique').fill('0');
  await page.getByLabel('Effets').fill('0');
  await page.getByLabel('Tremblements').setChecked(false);
  await expect.poll(() => dbg(page, (b) => (b as unknown as { volumes(): unknown }).volumes())).toEqual({ sfx: 0, music: 0 });
  const reset = page.getByRole('button', { name: 'Effacer la progression' });
  await reset.click();
  await page.getByRole('button', { name: 'Toucher encore pour confirmer' }).click();
  await expect.poll(() => screen(page)).toBe('titre');
  const d = await dbg(page, (b) => {
    const x = b as unknown as { volumes(): { sfx: number; music: number }; shake(): boolean; save(): { settings: { sfx: number; music: number; shake: boolean } } };
    return { vol: x.volumes(), shake: x.shake(), settings: x.save().settings };
  });
  expect(d.vol).toEqual({ sfx: d.settings.sfx, music: d.settings.music });
  expect(d.vol.music).toBeGreaterThan(0);
  expect(d.shake).toBe(true);
});
