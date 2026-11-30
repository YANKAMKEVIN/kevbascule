import { afterEach, describe, expect, it, vi } from 'vitest';
import { IN_JUMP } from '../../src/core/types';
import { InputHub } from '../../src/input/input';
import { PadMenu, REPEAT_DELAY, REPEAT_EVERY, heldCommands } from '../../src/input/padmenu';
import type { PadLike } from '../../src/input/padmenu';
import { pickNext } from '../../src/ui/menunav';
import type { Box } from '../../src/ui/menunav';
import { NOTICES, SaveNotice } from '../../src/ui/notice';

const pad = (pressed: number[], axes = [0, 0]): PadLike => ({ axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) })) });

describe('navigation spatiale des menus', () => {
  // Grille 3×2 de cartes (comme les mondes) puis un bouton large dessous.
  const grid: Box[] = [
    { x: 0, y: 0, w: 100, h: 60 },
    { x: 120, y: 0, w: 100, h: 60 },
    { x: 240, y: 0, w: 100, h: 60 },
    { x: 0, y: 80, w: 100, h: 60 },
    { x: 120, y: 80, w: 100, h: 60 },
    { x: 240, y: 80, w: 100, h: 60 },
    { x: 0, y: 170, w: 340, h: 40 },
  ];

  it('droite, gauche, haut, bas vont à la voisine la plus alignée', () => {
    expect(pickNext(grid, 0, 'right')).toBe(1);
    expect(pickNext(grid, 1, 'right')).toBe(2);
    expect(pickNext(grid, 2, 'left')).toBe(1);
    expect(pickNext(grid, 1, 'down')).toBe(4);
    expect(pickNext(grid, 4, 'up')).toBe(1);
    expect(pickNext(grid, 5, 'down')).toBe(6);
    expect(pickNext(grid, 6, 'up')).toBe(4);
  });

  it('au bord, rien ne bouge (pas de saut surprise de l’autre côté)', () => {
    expect(pickNext(grid, 0, 'left')).toBe(-1);
    expect(pickNext(grid, 0, 'up')).toBe(-1);
    expect(pickNext(grid, 2, 'right')).toBe(-1);
    expect(pickNext(grid, 6, 'down')).toBe(-1);
  });

  it('une colonne de boutons (menu titre, pause) se parcourt de haut en bas', () => {
    const col: Box[] = [0, 1, 2, 3].map((i) => ({ x: 0, y: i * 50, w: 200, h: 40 }));
    expect(pickNext(col, 0, 'down')).toBe(1);
    expect(pickNext(col, 3, 'up')).toBe(2);
    expect(pickNext(col, 1, 'left')).toBe(-1);
  });

  it('sans point de départ, on prend le premier élément', () => {
    expect(pickNext(grid, -1, 'down')).toBe(0);
    expect(pickNext([], -1, 'down')).toBe(-1);
  });
});

describe('manette dans les menus', () => {
  it('croix, stick, A et B sont reconnus sur toutes les manettes', () => {
    expect([...heldCommands([pad([12])])]).toEqual(['up']);
    expect([...heldCommands([null, pad([], [0, 0.9])])]).toEqual(['down']);
    expect([...heldCommands([pad([0, 1], [-0.8, 0])])].sort()).toEqual(['back', 'left', 'ok']);
    expect(heldCommands([pad([], [0.3, -0.3])]).size).toBe(0);
  });

  it('A et B ne valent qu’à l’appui, pas au maintien', () => {
    const m = new PadMenu();
    expect(m.poll([pad([0])], 0)).toEqual(['ok']);
    expect(m.poll([pad([0])], 16)).toEqual([]);
    expect(m.poll([pad([])], 32)).toEqual([]);
    expect(m.poll([pad([1])], 48)).toEqual(['back']);
  });

  /** Instants (ms) où la direction est rendue, en lisant la manette toutes les `every` ms. */
  const emitted = (m: PadMenu, buttons: number[], from: number, to: number, every = 10): number[] => {
    const at: number[] = [];
    for (let t = from; t <= to; t += every) if (m.poll([pad(buttons)], t).length) at.push(t);
    return at;
  };

  it('une direction tenue se répète après un délai, comme une touche', () => {
    const m = new PadMenu();
    expect(emitted(m, [13], 0, REPEAT_DELAY + 3 * REPEAT_EVERY)).toEqual([0, REPEAT_DELAY, REPEAT_DELAY + REPEAT_EVERY, REPEAT_DELAY + 2 * REPEAT_EVERY, REPEAT_DELAY + 3 * REPEAT_EVERY]);
    expect(m.poll([pad([15])], REPEAT_DELAY + 3 * REPEAT_EVERY + 16)).toEqual(['right']);
  });

  it('une image figée pendant un appui bref ne le change pas en appui tenu (pas de déplacement en double)', () => {
    const m = new PadMenu();
    expect(m.poll([pad([13])], 0)).toEqual(['down']);
    // La page se fige 500 ms (ramasse-miettes, téléphone lent) alors que le bouton est encore enfoncé.
    expect(m.poll([pad([13])], 500)).toEqual([]);
    expect(m.poll([pad([])], 516)).toEqual([]);
    // Tenu vraiment ensuite, la répétition revient, comptée sur le temps réellement vu.
    expect(m.poll([pad([13])], 532)).toEqual(['down']);
    expect(emitted(m, [13], 542, 532 + REPEAT_DELAY + 5)).toEqual([532 + REPEAT_DELAY]);
  });

  it('en arrivant sur un menu, un bouton déjà tenu (saut en fin de salle) ne valide rien', () => {
    const m = new PadMenu();
    m.sync([pad([0, 13])]);
    expect(m.poll([pad([0, 13])], 0)).toEqual([]);
    expect(m.poll([pad([0, 13])], 5000)).toEqual([]);
    expect(m.poll([pad([])], 5016)).toEqual([]);
    expect(m.poll([pad([0])], 5032)).toEqual(['ok']);
  });
});

describe('le A qui valide un menu ne devient pas un saut', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('la manette est ignorée en jeu jusqu’au relâchement complet', () => {
    let current = [pad([0])];
    vi.stubGlobal('navigator', { getGamepads: () => current });
    const hub = new InputHub();
    hub.holdPad();
    expect(hub.sample() & IN_JUMP).toBe(0);
    expect(hub.sample() & IN_JUMP).toBe(0);
    current = [pad([])];
    expect(hub.sample()).toBe(0);
    current = [pad([0])];
    expect(hub.sample() & IN_JUMP).toBe(IN_JUMP);
  });

  it('dans un menu, les touches de jeu (Espace, flèches) sont laissées aux boutons', () => {
    const listeners = new Map<string, (e: unknown) => void>();
    const target = { addEventListener: (t: string, f: (e: unknown) => void) => listeners.set(t, f) } as unknown as Window;
    vi.stubGlobal('navigator', { getGamepads: () => [] });
    const hub = new InputHub();
    let menu = true;
    hub.menuActive = () => menu;
    hub.attach(target);
    let prevented = false;
    listeners.get('keydown')?.({ code: 'Space', repeat: false, preventDefault: () => (prevented = true) });
    expect(prevented).toBe(false);
    expect(hub.sample()).toBe(0);
    menu = false;
    listeners.get('keydown')?.({ code: 'Space', repeat: false, preventDefault: () => (prevented = true) });
    expect(prevented).toBe(true);
    expect(hub.sample() & IN_JUMP).toBe(IN_JUMP);
  });
});

describe('alerte de sauvegarde', () => {
  it('stockage refusé : prévenu une fois au démarrage, puis plus rien', () => {
    const n = new SaveNotice(false);
    expect(n.start('neuve')).toBe('indisponible');
    expect(n.written(true)).toBeNull();
    expect(n.written(false)).toBeNull();
    expect(n.ok).toBe(false);
  });

  it('écriture qui échoue : un message au premier échec, un autre quand ça remarche', () => {
    const n = new SaveNotice(true);
    expect(n.start('principale')).toBeNull();
    expect(n.written(true)).toBeNull();
    expect(n.written(false)).toBe('echec');
    expect(n.ok).toBe(false);
    expect(n.written(false)).toBeNull();
    expect(n.written(false)).toBeNull();
    expect(n.written(true)).toBe('retablie');
    expect(n.ok).toBe(true);
    expect(n.written(true)).toBeNull();
  });

  it('copie de secours chargée : le joueur le sait', () => {
    expect(new SaveNotice(true).start('secours')).toBe('secours');
  });

  it('chaque message existe et parle au joueur, pas au développeur', () => {
    for (const text of Object.values(NOTICES)) {
      expect(text.length).toBeGreaterThan(20);
      expect(text).not.toMatch(/localStorage|quota|JSON|exception/i);
    }
  });
});
