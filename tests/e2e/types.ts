import type { Page } from '@playwright/test';

/** Accès de test exposé par le jeu (window.__bascule). */
export interface BasculeDebug {
  screen(): string;
  state(): { won: boolean; gear: boolean; deaths: number; dead: number; player: { x: number; y: number; grounded: boolean } } | null;
  room(): string | null;
  autoplay(withGear: boolean): boolean;
  turbo(n: number): number;
  goto(id: string): boolean;
  save(): { rooms: Record<string, { best: number; gear: boolean }>; introsSeen: number[]; guideDone: boolean };
  /** Étape du premier geste guidé affichée (avancer, sauter) ou null. */
  guide(): string | null;
}

export const dbg = <T>(page: Page, fn: (b: BasculeDebug) => T): Promise<T> =>
  page.evaluate(`(${fn.toString()})(window.__bascule)`) as Promise<T>;

export const screen = (page: Page): Promise<string> => dbg(page, (b) => b.screen());

/** Attend n images affichées (requestAnimationFrame) : une attente en images, pas en millisecondes. */
export const frames = (page: Page, n: number): Promise<void> =>
  page.evaluate(
    (count) =>
      new Promise<void>((done) => {
        let left = count;
        const step = (): void => (--left <= 0 ? done() : void requestAnimationFrame(step));
        requestAnimationFrame(step);
      }),
    n,
  );
