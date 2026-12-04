import { expect, test } from './fixtures';
import type { Page } from '@playwright/test';
import { dbg, frames, screen } from './types';

const errorsOf = (page: Page): string[] => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
};

async function center(page: Page, testId: string): Promise<{ x: number; y: number }> {
  const box = await page.getByTestId(testId).boundingBox();
  if (!box) throw new Error(`bouton ${testId} introuvable`);
  return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
}

/** Entre dans la salle 1-1 depuis l'écran titre, en passant l'introduction. */
async function enterFirstRoom(page: Page, tap: boolean): Promise<void> {
  const press = (id: string): Promise<void> => (tap ? page.getByTestId(id).tap() : page.getByTestId(id).click());
  await press('jouer');
  await expect(page.getByTestId('intro')).toBeVisible();
  await press('intro');
  await expect.poll(() => screen(page)).toBe('jeu');
}

test.describe('vrais appuis tactiles (téléphone)', () => {
  test.skip(({ isMobile }) => !isMobile, 'réservé au profil téléphone');

  test('menus au doigt, puis glisser le pouce de droite à gauche et sauter à deux doigts', async ({ page }) => {
    const errors = errorsOf(page);
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await enterFirstRoom(page, true);
    await expect(page.getByTestId('pad-right')).toBeVisible();

    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number; id: number }[]): Promise<unknown> =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    const right = await center(page, 'pad-right');
    const left = await center(page, 'pad-left');
    const jump = await center(page, 'pad-jump');
    const x = (): Promise<number> => dbg(page, (b) => b.state()?.player.x ?? 0);

    const x0 = await x();
    await touch('touchStart', [{ ...right, id: 1 }]);
    await expect.poll(x, { timeout: 5000 }).toBeGreaterThan(x0 + 12);
    await expect(page.getByTestId('pad-right')).toHaveClass(/down/);
    // Le pouce glisse vers « gauche » sans se lever : Tic doit faire demi-tour.
    // Repère pris AVANT le glissé : mesuré après, Tic (machine lente) a pu déjà atteindre le mur de gauche,
    // et il ne pourrait plus reculer de rien ; c'était la cause des échecs intermittents de ce test.
    const xTurn = await x();
    const steps = 6;
    for (let i = 1; i <= steps; i++) {
      await touch('touchMove', [{ x: Math.round(right.x + ((left.x - right.x) * i) / steps), y: right.y, id: 1 }]);
    }
    await expect(page.getByTestId('pad-left')).toHaveClass(/down/);
    await expect(page.getByTestId('pad-right')).not.toHaveClass(/down/);
    await expect.poll(x, { timeout: 5000 }).toBeLessThan(xTurn - 8);

    // Deuxième doigt sur « sauter » pendant que le premier tient « gauche ».
    const y0 = await dbg(page, (b) => b.state()?.player.y ?? 0);
    await touch('touchStart', [{ ...left, id: 1 }, { ...jump, id: 2 }]);
    await expect.poll(() => dbg(page, (b) => b.state()?.player.y ?? 0), { timeout: 3000 }).toBeLessThan(y0 - 8);
    await touch('touchEnd', []);
    await expect(page.locator('.pad.down')).toHaveCount(0);

    // Bouton pause au doigt, puis reprise.
    await page.getByTestId('pause').tap();
    await expect(page.getByTestId('reprendre')).toBeVisible();
    await page.getByTestId('reprendre').tap();
    await expect.poll(() => screen(page)).toBe('jeu');
    expect(errors).toEqual([]);
  });
});

test('localStorage inaccessible (navigation privée stricte) : le jeu se lance et se joue quand même', async ({ page }) => {
  const errors = errorsOf(page);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('Accès refusé', 'SecurityError');
      },
    });
  });
  await page.goto('/');
  await expect(page.getByTestId('jouer')).toHaveText('Remonter');
  // Le joueur est prévenu que sa progression ne survivra pas à la page.
  await expect(page.getByTestId('alerte-sauvegarde')).toHaveClass(/on/);
  await expect(page.getByTestId('alerte-sauvegarde')).toContainText('Stockage indisponible');
  await enterFirstRoom(page, false);
  await dbg(page, (b) => b.turbo(8));
  expect(await dbg(page, (b) => b.autoplay(true))).toBe(true);
  await expect(page.getByTestId('suivante')).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});

test('localStorage plein : la partie continue et la progression reste en mémoire', async ({ page }) => {
  const errors = errorsOf(page);
  await page.addInitScript(() => {
    Storage.prototype.setItem = function () {
      throw new DOMException('plein', 'QuotaExceededError');
    };
  });
  await page.goto('/');
  await enterFirstRoom(page, false);
  await dbg(page, (b) => b.turbo(8));
  await dbg(page, (b) => b.autoplay(true));
  await expect(page.getByTestId('suivante')).toBeVisible({ timeout: 30_000 });
  expect(await dbg(page, (b) => b.save().rooms['1-1']?.best ?? 0)).toBeGreaterThan(0);
  await page.getByTestId('suivante').click();
  await expect.poll(() => dbg(page, (b) => b.room())).toBe('1-2');
  expect(errors).toEqual([]);
});

test('sauvegarde corrompue ou venue du futur : partie neuve, sans planter ni effacer le futur', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('kevbascule.save.bak', '{"sum":"0","data":"cassé"}');
    // Enveloppe intacte (somme de contrôle juste) d'une version 99 du jeu.
    const data = JSON.stringify({ version: 99, rooms: { '1-1': { best: 1 } } });
    let h = 0x811c9dc5;
    for (let i = 0; i < data.length; i++) h = Math.imul(h ^ data.charCodeAt(i), 0x01000193);
    localStorage.setItem('kevbascule.save', JSON.stringify({ sum: (h >>> 0).toString(16).padStart(8, '0'), data }));
  });
  await page.reload();
  await expect(page.getByTestId('jouer')).toHaveText('Remonter');
  await enterFirstRoom(page, false);
  const future = await page.evaluate(() => localStorage.getItem('kevbascule.save.future'));
  expect(future).toContain('99');
  await page.evaluate(() => localStorage.setItem('kevbascule.save', '{pas du json'));
  await page.reload();
  await expect(page.getByTestId('jouer')).toBeVisible();
  expect(errors).toEqual([]);
});

test('onglet caché : la salle se met en pause toute seule', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await enterFirstRoom(page, false);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => screen(page)).toBe('pause');
  const t = await dbg(page, (b) => (b.state() as unknown as { total: number }).total);
  await frames(page, 20);
  expect(await dbg(page, (b) => (b.state() as unknown as { total: number }).total)).toBe(t);
});

test('parcours des écrans : titre, mondes, salles, jeu, résultat, salles, titre', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect.poll(() => screen(page)).toBe('titre');
  await page.getByTestId('mondes').click();
  await expect.poll(() => screen(page)).toBe('mondes');
  await page.getByTestId('monde-1').click();
  await expect.poll(() => screen(page)).toBe('salles');
  await page.getByTestId('salle-1-1').click();
  await page.getByTestId('intro').click();
  await expect.poll(() => screen(page)).toBe('jeu');
  await dbg(page, (b) => b.turbo(8));
  await dbg(page, (b) => b.autoplay(false));
  await expect.poll(() => screen(page), { timeout: 30_000 }).toBe('resultat');
  await page.getByTestId('rejouer').click();
  await expect.poll(() => screen(page)).toBe('jeu');
  await page.getByTestId('pause').click();
  await page.getByTestId('quitter').click();
  await expect.poll(() => screen(page)).toBe('salles');
  await expect(page.getByTestId('salle-1-2')).toHaveAttribute('aria-disabled', 'false');
  expect(errors).toEqual([]);
});

test('sauvegarde qui échoue en cours de partie : alerte visible, puis message quand elle remarche', async ({ page }) => {
  const errors = errorsOf(page);
  // Le stockage existe (le test de démarrage passe) mais refuse les écritures de la sauvegarde : quota atteint.
  await page.addInitScript(() => {
    const w = window as unknown as { __plein: boolean };
    w.__plein = true;
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (w.__plein && k.startsWith('kevbascule.save')) throw new DOMException('plein', 'QuotaExceededError');
      set.call(this, k, v);
    };
  });
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const alerte = page.getByTestId('alerte-sauvegarde');
  await expect(alerte).not.toHaveClass(/on/);
  await enterFirstRoom(page, false);
  // Première écriture (introduction vue) : refusée, le joueur le voit.
  await expect(alerte).toHaveClass(/on/);
  await expect(alerte).toContainText('Sauvegarde impossible');
  await expect(alerte).toHaveAttribute('role', 'status');
  expect(await dbg(page, (b) => (b as unknown as { saveOk(): boolean }).saveOk())).toBe(false);
  // L'alerte ne bloque pas le bouton pause.
  await page.getByTestId('pause').click();
  await expect.poll(() => screen(page)).toBe('pause');
  await page.getByTestId('reprendre').click();
  // De la place se libère : la fin de salle s'enregistre et le joueur en est informé.
  await page.evaluate(() => ((window as unknown as { __plein: boolean }).__plein = false));
  await dbg(page, (b) => b.turbo(8));
  await dbg(page, (b) => b.autoplay(false));
  await expect(page.getByTestId('suivante')).toBeVisible({ timeout: 30_000 });
  await expect(alerte).toContainText('Sauvegarde rétablie');
  expect(await page.evaluate(() => localStorage.getItem('kevbascule.save'))).toContain('1-1');
  expect(errors).toEqual([]);
});

test('copie de secours chargée : le joueur est prévenu et retrouve sa progression', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await enterFirstRoom(page, false);
  await dbg(page, (b) => b.turbo(8));
  await dbg(page, (b) => b.autoplay(false));
  await expect(page.getByTestId('suivante')).toBeVisible({ timeout: 30_000 });
  // Une écriture de plus (fermer les options) pour que la copie de secours contienne la salle terminée.
  await page.reload();
  await page.getByTestId('options').click();
  await page.getByTestId('fermer').click();
  await page.evaluate(() => localStorage.setItem('kevbascule.save', '{abîmée'));
  await page.reload();
  await expect(page.getByTestId('alerte-sauvegarde')).toContainText('copie de secours');
  await expect(page.getByTestId('jouer')).toContainText('Remonter · 1-2');
});
