import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { dbg, frames, screen } from './types';

/** Taille de chaque bouton visible (le curseur de volume et les cases à cocher, dans une ligne de 44 px, exceptés). */
const boutons = (page: Page): Promise<{ id: string; w: number; h: number; top: number; bottom: number }[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button')]
      .filter((b) => b.offsetParent !== null && getComputedStyle(b).visibility !== 'hidden')
      .map((b) => {
        const r = b.getBoundingClientRect();
        return { id: b.dataset.testid ?? b.getAttribute('aria-label') ?? b.textContent?.trim() ?? '', w: r.width, h: r.height, top: r.top, bottom: r.bottom };
      }),
  );

async function petits(page: Page): Promise<string[]> {
  return (await boutons(page)).filter((b) => b.w < 44 || b.h < 44).map((b) => `${b.id} ${b.w.toFixed(0)}×${b.h.toFixed(0)}`);
}

async function horsEcran(page: Page): Promise<string[]> {
  const H = page.viewportSize()?.height ?? 0;
  return (await boutons(page)).filter((b) => b.top < 0 || b.bottom > H + 1).map((b) => b.id);
}

async function premiereSalle(page: Page): Promise<void> {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect.poll(() => screen(page)).toBe('titre');
  await page.getByTestId('jouer').tap();
  await page.getByTestId('intro').tap();
  await expect.poll(() => screen(page)).toBe('jeu');
}

test.describe('petit téléphone', () => {
  test.skip(({ isMobile }) => !isMobile, 'réservé au profil téléphone');

  for (const [nom, taille] of [
    ['iPhone SE debout', { width: 320, height: 568 }],
    ['iPhone SE couché', { width: 568, height: 320 }],
    ['Pixel 7 couché', { width: 915, height: 412 }],
  ] as const) {
    test(`${nom} : toutes les cibles font au moins 44 px (avant : pause 41 px, Retour 40 px, vitesse 35 px)`, async ({ page }) => {
      await page.setViewportSize(taille);
      await page.goto('/');
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await expect.poll(() => screen(page)).toBe('titre');
      expect(await petits(page)).toEqual([]);
      await page.getByTestId('options').tap();
      expect(await petits(page)).toEqual([]);
      await page.getByTestId('fermer').tap();
      await page.getByTestId('mondes').tap();
      await expect.poll(() => screen(page)).toBe('mondes');
      expect(await petits(page)).toEqual([]);
      await page.getByTestId('monde-1').tap();
      await expect.poll(() => screen(page)).toBe('salles');
      expect(await petits(page)).toEqual([]);
      await page.getByTestId('salle-1-1').tap();
      await page.getByTestId('intro').tap();
      await expect.poll(() => screen(page)).toBe('jeu');
      expect(await petits(page)).toEqual([]);
    });
  }

  test('téléphone couché (568×320) : pause et résultat tiennent à l’écran sans défiler', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await premiereSalle(page);
    await page.getByTestId('pause').tap();
    await expect.poll(() => screen(page)).toBe('pause');
    expect(await horsEcran(page)).toEqual([]);
    await page.getByTestId('reprendre').tap();
    await expect.poll(() => screen(page)).toBe('jeu');
    await dbg(page, (b) => b.turbo(8));
    expect(await dbg(page, (b) => b.autoplay(true))).toBe(true);
    await expect.poll(() => screen(page), { timeout: 60_000 }).toBe('resultat');
    await frames(page, 5);
    expect(await horsEcran(page)).toEqual([]);
    await page.getByTestId('suivante').tap();
    await expect.poll(() => dbg(page, (b) => b.room())).toBe('1-2');
  });
});
