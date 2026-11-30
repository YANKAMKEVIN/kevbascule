import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { press, withPad } from './pad';
import { dbg, screen } from './types';

/**
 * Indications de commandes à l'écran : elles suivent le dernier moyen de jeu utilisé
 * (clavier ou souris, manette, doigt). Les trois variantes sont dans la page ; seule une est visible.
 */
const device = (page: Page): Promise<string | undefined> => page.evaluate(() => document.getElementById('app')?.dataset.device);

/** Texte visible d'un élément (innerText ignore les variantes masquées). */
const visibleText = (page: Page, testid: string): Promise<string> =>
  page.getByTestId(testid).evaluate((el) => (el as HTMLElement).innerText.replace(/\s+/g, ' ').trim());

test.beforeEach(async ({ page }) => {
  await withPad(page);
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect.poll(() => screen(page)).toBe('titre');
});

test('les indications suivent le clavier, la manette puis le doigt', async ({ page, isMobile }) => {
  // Au départ : tactile sur téléphone, clavier sur ordinateur.
  expect(await device(page)).toBe(isMobile ? 'tactile' : 'clavier');
  const legend = page.getByTestId('legende');
  if (isMobile) {
    await expect(legend).toBeHidden();
    expect(await visibleText(page, 'commandes')).toContain('Boutons à l’écran');
  }

  // Une touche : indications clavier, légende « Choisir · Valider » (pas de retour sur l'écran titre).
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => device(page)).toBe('clavier');
  await expect(legend).toBeVisible();
  await expect.poll(() => visibleText(page, 'legende')).toBe('↑↓←→ Choisir Entrée Valider');
  expect(await visibleText(page, 'commandes')).toContain('Espace sauter');

  // Un bouton de manette : glyphes de manette partout.
  await press(page, 'bas');
  await expect.poll(() => device(page)).toBe('manette');
  await expect.poll(() => visibleText(page, 'legende')).toBe('✚ Choisir A Valider');
  expect(await visibleText(page, 'commandes')).toBe('✚ ou stick · A sauter · XB ou RB basculer · Start pause');

  // Écran des mondes : B revient (libellé du bouton Retour).
  await press(page, 'A');
  await expect.poll(() => screen(page)).toBe('mondes');
  await expect.poll(() => visibleText(page, 'legende')).toBe('✚ Choisir A Valider B Retour');

  // Le doigt (ou la souris sur ordinateur) reprend la main.
  if (isMobile) {
    await page.getByTestId('monde-1').tap();
    await expect.poll(() => device(page)).toBe('tactile');
    await expect(legend).toBeHidden();
  } else {
    await page.mouse.click(5, 5);
    await expect.poll(() => device(page)).toBe('clavier');
    await expect.poll(() => visibleText(page, 'legende')).toBe('↑↓←→ Choisir Entrée Valider Échap Retour');
  }
});

test('intro, jeu, pause : invite adaptée, légende cachée pendant la partie, rappel des commandes en pause', async ({ page }) => {
  await press(page, 'A');
  await expect.poll(() => screen(page)).toBe('intro');
  await expect(page.locator('.tap .for-pad')).toBeVisible();
  await expect(page.locator('.tap .for-pad')).toHaveText('A pour commencer');
  await expect.poll(() => visibleText(page, 'legende')).toBe('✚ Choisir A Valider B Commencer');
  await press(page, 'A');
  await expect.poll(() => screen(page)).toBe('jeu');
  // Pendant la partie, rien ne masque la salle.
  await expect(page.getByTestId('legende')).toBeHidden();
  await press(page, 'start');
  await expect.poll(() => screen(page)).toBe('pause');
  await expect.poll(() => visibleText(page, 'legende')).toBe('✚ Choisir A Valider B Reprendre');
  expect(await visibleText(page, 'rappel-commandes')).toContain('Start pause');
  // Au clavier, le même rappel parle des touches.
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => visibleText(page, 'rappel-commandes')).toContain('Échap pause');
  await page.keyboard.press('Escape');
  await expect.poll(() => screen(page)).toBe('jeu');
  await expect(page.getByTestId('legende')).toBeHidden();
  expect(await dbg(page, (b) => b.room())).toBe('1-1');
});

test('la légende ne cache jamais le dernier choix d’un écran qui défile', async ({ page }) => {
  await page.keyboard.press('ArrowDown');
  await page.getByTestId('mondes').click();
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => screen(page)).toBe('mondes');
  await page.locator('.screen').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  const last = await page.locator('.world-card').last().boundingBox();
  const leg = await page.getByTestId('legende').boundingBox();
  expect(last && leg).toBeTruthy();
  expect(last!.y + last!.height).toBeLessThanOrEqual(leg!.y + 1);
});

test('un clic de souris sur un écran tactile n’est pas volé par la légende qui apparaît', async ({ page }) => {
  // Écran tactile (ordinateur hybride, ou téléphone) : on part d'indications « doigt ».
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch' })));
  await expect.poll(() => device(page)).toBe('tactile');
  // Le clic à la souris fait passer aux indications clavier (la mise en page bouge) : il doit quand même lancer la partie.
  await page.getByTestId('jouer').click();
  await expect.poll(() => screen(page)).toBe('intro');
  await expect.poll(() => device(page)).toBe('clavier');
});
