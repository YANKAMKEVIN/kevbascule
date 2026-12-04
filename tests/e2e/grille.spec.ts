import type { CDPSession, Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { expect, test } from './fixtures';
import { dbg, screen } from './types';

/**
 * Grille tirée du top 10 mobile, sur téléphone debout : un seul gros bouton (l'heure I du cadran) sous le pouce, deux touchers
 * au plus avant de jouer, premier geste guidé par une main fantôme (moins de 10 s), cibles de 44 px,
 * textes lisibles, fin de salle qui arrive en file et annonce la suite en dernier.
 */
test.skip(({ isMobile }) => !isMobile, 'réservé au profil téléphone');

/** Attend la fin des animations d'entrée (les boucles infinies, comme la main qui tapote, exceptées). */
const settle = (page: Page): Promise<unknown> =>
  page.waitForFunction(() =>
    document.getAnimations().every((a) => a.effect?.getComputedTiming().iterations === Infinity || a.playState === 'finished'),
  );

const lum = (c: number[]): number => {
  const f = (v: number): number => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(c[0]!) + 0.7152 * f(c[1]!) + 0.0722 * f(c[2]!);
};
const contrast = (a: number[], b: number[]): number => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
/** Couleur CSS (rgb/rgba) composée sur un fond opaque. */
const rgb = (css: string, under: number[] = [255, 255, 255]): number[] => {
  const [r = 0, g = 0, b = 0, a = 1] = (css.match(/[\d.]+/g) ?? []).map(Number);
  return [r, g, b].map((v, i) => v * a + under[i]! * (1 - a));
};

const centre = async (page: Page, testid: string): Promise<{ x: number; y: number }> => {
  const b = (await page.getByTestId(testid).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const touch = (cdp: CDPSession, type: 'touchStart' | 'touchEnd', p: { x: number; y: number }): Promise<unknown> =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: p.x, y: p.y, id: 1 }] });

test('grille : accueil à un bouton, premier geste guidé en moins de 10 s, fin de salle en file', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const cdp = await page.context().newCDPSession(page);
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  const t0 = Date.now();
  await page.reload();
  await expect.poll(() => screen(page)).toBe('titre');
  await settle(page);
  const H = page.viewportSize()!.height;

  // Accueil : un seul bouton d'action, au moins 240 × 52, centré entre 72 et 79 % de la hauteur.
  const go = (await page.getByTestId('jouer').boundingBox())!;
  expect(go.width).toBeGreaterThanOrEqual(240);
  expect(go.height).toBeGreaterThanOrEqual(52);
  const at = (go.y + go.height / 2) / H;
  expect(at, `bouton principal à ${(at * 100).toFixed(1)} %`).toBeGreaterThanOrEqual(0.72);
  expect(at).toBeLessThanOrEqual(0.79);
  await expect(page.locator('.title .btn.primary')).toHaveCount(1);
  await expect(page.locator('.title .btn.quiet')).toHaveCount(2);
  // Texte du bouton principal lisible sur son émail (--fond, la couleur du cartouche).
  const goStyle = await page.getByTestId('jouer').evaluate((e) => {
    const probe = document.createElement('i');
    probe.style.color = getComputedStyle(e).getPropertyValue('--fond');
    e.append(probe);
    const fond = getComputedStyle(probe).color;
    probe.remove();
    return [getComputedStyle(e).color, fond];
  });
  expect(rgb(goStyle[1]!)).toEqual([243, 237, 220]);
  expect(contrast(rgb(goStyle[0]!), rgb(goStyle[1]!))).toBeGreaterThanOrEqual(4.5);

  // Avant de jouer : deux touchers au plus (Jouer, puis l'introduction du monde), sans mur de texte.
  let taps = 0;
  await page.getByTestId('jouer').tap();
  taps++;
  await expect.poll(() => screen(page)).toBe('intro');
  await settle(page);
  expect((await page.getByTestId('intro').innerText()).length).toBeLessThan(400);
  await page.getByTestId('intro').tap();
  taps++;
  await expect.poll(() => screen(page)).toBe('jeu');
  expect(taps).toBeLessThanOrEqual(2);

  // Premier geste : main fantôme sur ▶, bouton éclairé, reste assombri, consigne lisible.
  const hand = page.getByTestId('main-guide');
  await expect(hand).toBeVisible();
  await settle(page);
  expect(await dbg(page, (b) => b.guide())).toBe('avancer');
  expect(await hand.evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
  expect(await hand.evaluate((e) => e.closest('[data-pad]')?.getAttribute('data-pad'))).toBe('pad-right');
  expect(await page.locator('canvas.game').evaluate((e) => getComputedStyle(e).filter)).toContain('brightness');
  expect(await page.getByTestId('pad-right').evaluate((e) => getComputedStyle(e).filter)).toBe('none');
  const tip = page.getByTestId('consigne-guide');
  await expect(tip).toBeVisible();
  await expect(tip).toContainText('Maintiens ▶ pour avancer');
  const [tipFg, tipBg] = await tip.evaluate((e) => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor]);
  expect(contrast(rgb(tipFg!), rgb(tipBg!))).toBeGreaterThanOrEqual(4.5);

  // Le doigt passe « à travers » la main : on tient ▶ là où elle pointe, Tic avance.
  const right = await centre(page, 'pad-right');
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-pad]')?.getAttribute('data-pad'), right)).toBe('pad-right');
  const x0 = await dbg(page, (b) => b.state()?.player.x ?? 0);
  await touch(cdp, 'touchStart', right);
  await expect.poll(() => dbg(page, (b) => b.state()?.player.x ?? 0), { timeout: 10_000 }).toBeGreaterThan(x0 + 6);
  await touch(cdp, 'touchEnd', right);
  // Sur la passe « processeur ×4 », la page entière est 4 fois plus lente : la limite suit.
  const slow = Math.max(1, Number(process.env.PW_CPU_LENT ?? 1));
  expect(Date.now() - t0, 'premier geste en moins de 10 s').toBeLessThan(10_000 * slow);

  // Deuxième règle : la main passe sur ⬆ ; un toucher fait sauter Tic et le guidage s'efface pour de bon.
  await expect(hand).toBeVisible();
  expect(await hand.evaluate((e) => e.closest('[data-pad]')?.getAttribute('data-pad'))).toBe('pad-jump');
  await expect(tip).toContainText('sauter');
  // Machine lente : Tic a pu filer jusqu'aux pointes avant le lever du doigt. On attend qu'il soit
  // debout au sol (vivant) pour sauter ; la main, elle, reste sur ⬆ même après une chute.
  await expect.poll(() => dbg(page, (b) => b.state()?.dead === 0 && b.state()?.player.grounded === true), { timeout: 10_000 }).toBe(true);
  const jump = await centre(page, 'pad-jump');
  await touch(cdp, 'touchStart', jump);
  await expect(hand).toHaveCount(0);
  await touch(cdp, 'touchEnd', jump);
  await expect(tip).toBeHidden();
  // L'assombrissement se retire en fondu : on attend la fin de la transition.
  await expect.poll(() => page.locator('canvas.game').evaluate((e) => getComputedStyle(e).filter)).toBe('none');
  expect(await dbg(page, (b) => b.save().guideDone)).toBe(true);

  // Cibles : tous les boutons visibles font au moins 44 × 44 px.
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button')]
      .filter((b) => b.offsetParent !== null && getComputedStyle(b).visibility !== 'hidden')
      .map((b) => b.getBoundingClientRect())
      .filter((r) => r.width < 44 || r.height < 44).length,
  );
  expect(small).toBe(0);

  // Fin de salle : titre varié, exploit nommé, éléments en file toutes les 300 ms, la suite en dernier.
  await dbg(page, (b) => b.turbo(8));
  expect(await dbg(page, (b) => b.autoplay(true))).toBe(true);
  await expect.poll(() => screen(page), { timeout: 60_000 }).toBe('resultat');
  await settle(page);
  // Le titre vient de la liste du module praise (titres variés, testés à part).
  const titles = readFileSync(new URL('../../src/meta/praise.ts', import.meta.url), 'utf8');
  expect(titles).toContain(`'${await page.getByTestId('titre-fin').innerText()}'`);
  await expect(page.getByTestId('exploit')).toContainText('chrono d’or');
  const order = await page.locator('.panel .queued').evaluateAll((els) => els.map((e) => [e.getAttribute('data-testid') ?? e.className, getComputedStyle(e).animationDelay]));
  const delays = order.map(([, d]) => parseFloat(d!));
  expect(delays.every((d, i) => i === 0 || d >= delays[i - 1]!)).toBe(true);
  expect(Math.max(...delays)).toBeGreaterThanOrEqual(0.9);
  expect(order.at(-1)?.[0]).toBe('recompense');
  const plaque = rgb(await page.locator('.panel').evaluate((e) => getComputedStyle(e).backgroundColor));
  expect(plaque).toEqual([243, 237, 220]);
  for (const id of ['titre-fin', 'exploit', 'recompense']) {
    const [fg, op] = await page.getByTestId(id).evaluate((e) => [getComputedStyle(e).color, getComputedStyle(e).opacity]);
    expect(Number(op), `${id} entièrement apparu`).toBe(1);
    expect(contrast(rgb(fg!), plaque), `${id} lisible`).toBeGreaterThanOrEqual(4.5);
  }
  // Un toucher pour enchaîner ; « Rejouer » (pas « Revanche ») : on vient de gagner.
  await expect(page.getByTestId('rejouer')).toHaveText('Rejouer');

  // Au retour dans la salle tutoriel : plus de main.
  await page.reload();
  await expect.poll(() => screen(page)).toBe('titre');
  expect(await dbg(page, (b) => b.goto('1-1'))).toBe(true);
  await expect.poll(() => screen(page)).toBe('jeu');
  await expect(hand).toHaveCount(0);
  await expect(tip).toBeHidden();
  expect(errors).toEqual([]);
});

test('mouvement réduit : la fin de salle arrive sans délai', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByTestId('jouer').tap();
  await page.getByTestId('intro').tap();
  await expect.poll(() => screen(page)).toBe('jeu');
  await dbg(page, (b) => b.turbo(8));
  await dbg(page, (b) => b.autoplay(true));
  await expect.poll(() => screen(page), { timeout: 60_000 }).toBe('resultat');
  const delays = await page.locator('.panel .queued').evaluateAll((els) => els.map((e) => getComputedStyle(e).animationDelay));
  expect(new Set(delays)).toEqual(new Set(['0s']));
});
