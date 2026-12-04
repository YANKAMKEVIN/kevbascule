import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { screen } from './types';

/**
 * Identité du jeu : le menu est posé sur un cadran d'émail qu'on fait tourner à la couronne.
 * Verbe « Remonter », heures romaines, trotteuse qui avance par à-coups (coupée en mouvement réduit).
 */
async function accueil(page: Page): Promise<void> {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect.poll(() => screen(page)).toBe('titre');
}

/** Angle (0 à 359°) du disque des heures, lu dans sa transformation. */
const angleDisque = (page: Page): Promise<number> =>
  page.locator('.cadran-disque').evaluate((e) => {
    const m = new DOMMatrixReadOnly(getComputedStyle(e).transform);
    return (Math.round((Math.atan2(m.b, m.a) * 180) / Math.PI) + 360) % 360;
  });

const fini = (page: Page): Promise<unknown> =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.effect?.getComputedTiming().iterations === Infinity || a.playState === 'finished'));

test('cadran : verbe « Remonter », trois heures romaines, police Federo embarquée', async ({ page }) => {
  const requetes: string[] = [];
  page.on('request', (r) => requetes.push(r.url()));
  await accueil(page);
  await expect(page.getByTestId('jouer')).toHaveText('Remonter');
  await expect(page.getByTestId('mondes')).toHaveText('Les mondes');
  await expect(page.getByTestId('options')).toHaveText('Options');
  // Une heure par entrée, dans l'ordre du cadran.
  expect(await page.locator('.title .btn.heure').evaluateAll((els) => els.map((e) => `${(e as HTMLElement).dataset.heure} ${e.textContent}`))).toEqual(['I Remonter', 'II Les mondes', 'III Options']);
  expect(await page.locator('.cadran-tour .c-heure').allTextContents()).toEqual(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']);
  await expect(page.locator('.cadran-tour .c-menu')).toHaveCount(3);
  // Le titre est sur le cadran, dans la police du jeu, servie par le jeu lui-même.
  const logo = page.locator('.cadran h1.logo');
  await expect(logo).toHaveText('Bascule');
  expect(await logo.evaluate((e) => getComputedStyle(e).fontFamily)).toContain('Federo');
  await page.evaluate(() => document.fonts.load('400 20px Federo'));
  expect(await page.evaluate(() => document.fonts.check('400 20px Federo'))).toBe(true);
  expect(requetes.filter((u) => /federo.*\.woff2/.test(u)).length).toBeGreaterThanOrEqual(1);
  expect(requetes.filter((u) => new URL(u).origin !== new URL(page.url()).origin)).toEqual([]);
  // Le titre tient dans le centre du cadran, le cadran dans l'écran.
  const [boiteLogo, centre, cadran] = await Promise.all(['.cadran h1.logo', '.cadran-centre', '.cadran'].map(async (s) => (await page.locator(s).boundingBox())!));
  expect(boiteLogo!.x).toBeGreaterThanOrEqual(centre!.x);
  expect(boiteLogo!.x + boiteLogo!.width).toBeLessThanOrEqual(centre!.x + centre!.width);
  const vue = page.viewportSize()!;
  expect(cadran!.x).toBeGreaterThanOrEqual(0);
  expect(cadran!.x + cadran!.width).toBeLessThanOrEqual(vue.width);
  expect(cadran!.y + cadran!.height).toBeLessThanOrEqual(vue.height);
});

test('couronne : un vrai bouton, d’au moins 48 px, qui fait tourner le cadran d’une heure', async ({ page }) => {
  await accueil(page);
  await fini(page);
  const couronne = page.getByRole('button', { name: 'Tourner la couronne : choix suivant' });
  await expect(couronne).toBeVisible();
  const b = (await couronne.boundingBox())!;
  expect(b.width).toBeGreaterThanOrEqual(48);
  expect(b.height).toBeGreaterThanOrEqual(48);
  // Au repos, l'heure I est sous l'index et son entrée est l'entrée courante.
  expect(await angleDisque(page)).toBe(330);
  await expect(page.getByTestId('jouer')).toHaveAttribute('aria-current', 'true');
  await expect(page.getByTestId('montre')).toHaveAttribute('data-heure', 'I');
  // Un cran : II ; deux crans : III ; trois crans : retour à I, toujours dans le même sens.
  for (const [id, heure, angle] of [['mondes', 'II', 300], ['options', 'III', 270], ['jouer', 'I', 330]] as const) {
    await couronne.click();
    await expect(page.getByTestId(id)).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('.title [aria-current]')).toHaveCount(1);
    await expect(page.getByTestId('montre')).toHaveAttribute('data-heure', heure);
    await fini(page);
    expect(await angleDisque(page)).toBe(angle);
  }
  expect(await page.locator('.cadran-disque').evaluate((e) => e.style.transform)).toBe('rotate(-390deg)');
  // Tourner la couronne ne lance rien : on est toujours à l'accueil.
  expect(await screen(page)).toBe('titre');
});

test('couronne au clavier : atteignable, Entrée tourne d’un cran, le curseur entraîne le cadran', async ({ page, isMobile }) => {
  test.skip(isMobile, 'clavier : profil ordinateur');
  await accueil(page);
  await fini(page);
  // Flèche : le curseur se pose sur l'entrée principale ; flèche bas : « Les mondes », le cadran suit.
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('jouer')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('mondes')).toBeFocused();
  await expect(page.getByTestId('mondes')).toHaveAttribute('aria-current', 'true');
  await fini(page);
  expect(await angleDisque(page)).toBe(300);
  // Tabulation : de la couronne à l'heure I (le cadran revient avec le curseur), puis retour sur la couronne.
  await page.getByTestId('couronne').focus();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('jouer')).toBeFocused();
  await expect(page.getByTestId('jouer')).toHaveAttribute('aria-current', 'true');
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByTestId('couronne')).toBeFocused();
  expect(await page.getByTestId('couronne').evaluate((e) => getComputedStyle(e).outlineStyle)).toBe('solid');
  // Entrée sur la couronne : un cran, de I à II, puis de II à III.
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('mondes')).toHaveAttribute('aria-current', 'true');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('options')).toHaveAttribute('aria-current', 'true');
  expect(await screen(page)).toBe('titre');
});

test('trotteuse : elle avance par à-coups, et s’arrête en mouvement réduit', async ({ page }) => {
  await accueil(page);
  const trotteuse = page.getByTestId('trotteuse');
  const anim = await trotteuse.evaluate((e) => {
    const s = getComputedStyle(e);
    return [s.animationName, s.animationTimingFunction, s.animationIterationCount, s.animationDuration];
  });
  expect(anim).toEqual(['trotteuse', 'steps(60)', 'infinite', '60s']);
  // Mouvement réduit : plus de trotteuse qui tourne, plus de glissement du disque ni de la molette.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await trotteuse.evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
  expect(await page.locator('.cadran-disque').evaluate((e) => getComputedStyle(e).transitionDuration)).toBe('0s');
  expect(await page.locator('.title-panel').evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
  // La couronne marche toujours : le cadran saute directement à l'heure suivante.
  await page.getByTestId('couronne').click();
  await expect(page.getByTestId('mondes')).toHaveAttribute('aria-current', 'true');
  expect(await angleDisque(page)).toBe(300);
});

test('téléphone couché (844×390) : la montre et les trois heures tiennent à l’écran, sans défiler', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'réservé au profil téléphone');
  await page.setViewportSize({ width: 844, height: 390 });
  await accueil(page);
  await fini(page);
  for (const id of ['montre', 'couronne', 'jouer', 'mondes', 'options']) {
    const b = (await page.getByTestId(id).boundingBox())!;
    expect(b.x, id).toBeGreaterThanOrEqual(0);
    expect(b.y, id).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width, id).toBeLessThanOrEqual(844);
    expect(b.y + b.height, id).toBeLessThanOrEqual(390);
    if (id !== 'montre') expect(Math.min(b.width, b.height), `${id} : cible`).toBeGreaterThanOrEqual(48);
  }
  expect(await page.locator('.title').evaluate((e) => e.scrollHeight <= e.clientHeight + 1)).toBe(true);
});

test('HUD d’horlogerie : guichets du chrono et des chutes, poussoir de pause de 48 px', async ({ page, isMobile }) => {
  await accueil(page);
  if (isMobile) await page.getByTestId('jouer').tap();
  else await page.getByTestId('jouer').click();
  await page.getByTestId('intro').click();
  await expect.poll(() => screen(page)).toBe('jeu');
  await expect(page.locator('.hud-time.guichet')).toBeVisible();
  await expect(page.locator('.hud-deaths.guichet')).toBeVisible();
  const pause = page.getByRole('button', { name: 'Pause' });
  const b = (await pause.boundingBox())!;
  expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(48);
  // Pause : une plaque d'émail, l'action principale en bleu émail, texte lisible.
  await pause.click();
  await expect.poll(() => screen(page)).toBe('pause');
  expect(await page.locator('.panel').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(243, 237, 220)');
  expect(await page.getByTestId('reprendre').evaluate((e) => getComputedStyle(e).color)).toBe('rgb(243, 237, 220)');
  expect(await page.locator('.panel h2').evaluate((e) => getComputedStyle(e).fontFamily)).toContain('Federo');
});
