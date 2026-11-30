import type { Page } from '@playwright/test';
import { frames } from './types';

/**
 * Manette simulée : navigator.getGamepads renvoie une manette « standard » dont le test appuie
 * les boutons (0 = A, 1 = B, 9 = Start, 12-15 = croix).
 */
export async function withPad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const pad = {
      id: 'manette de test',
      index: 0,
      connected: true,
      mapping: 'standard',
      timestamp: 0,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    };
    (window as unknown as { __pad: typeof pad }).__pad = pad;
    Object.defineProperty(Navigator.prototype, 'getGamepads', { configurable: true, value: () => [pad, null, null, null] });
  });
}

export const BTN = { A: 0, B: 1, start: 9, haut: 12, bas: 13, gauche: 14, droite: 15 } as const;

/** Appuie puis relâche un bouton, en laissant au jeu quelques images pour voir chaque état. */
export async function press(page: Page, name: keyof typeof BTN): Promise<void> {
  const set = (on: boolean): Promise<void> =>
    page.evaluate(([i, v]) => {
      const b = (window as unknown as { __pad: { buttons: { pressed: boolean; value: number }[] } }).__pad.buttons[i as number]!;
      b.pressed = v as boolean;
      b.value = v ? 1 : 0;
    }, [BTN[name], on] as const);
  await set(true);
  await frames(page, 3);
  await set(false);
  await frames(page, 3);
}

export const focused = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    return el?.dataset.testid ?? el?.textContent?.trim() ?? '';
  });

