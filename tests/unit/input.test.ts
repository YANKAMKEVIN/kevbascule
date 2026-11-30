import { afterEach, describe, expect, it, vi } from 'vitest';
import { IN_JUMP, IN_LEFT, IN_RIGHT, IN_SWAP } from '../../src/core/types';
import { InputHub } from '../../src/input/input';
import { TouchPads } from '../../src/input/touchpads';
import type { PadHit } from '../../src/input/touchpads';

/** Croix tactile factice : gauche en x∈[0,50), droite en [60,110), saut en [200,260). */
function layout(x: number): PadHit | null {
  if (x >= 0 && x < 50) return { mask: IN_LEFT, key: 'left' };
  if (x >= 60 && x < 110) return { mask: IN_RIGHT, key: 'right' };
  if (x >= 200 && x < 260) return { mask: IN_JUMP, key: 'jump' };
  return null;
}

function pads(): { tp: TouchPads; masks: number[]; keys: string[][] } {
  const masks: number[] = [];
  const keys: string[][] = [];
  const tp = new TouchPads(layout, (m, k) => {
    masks.push(m);
    keys.push([...k].sort());
  });
  return { tp, masks, keys };
}

describe('commandes tactiles multi-doigts', () => {
  it('glisser le pouce de gauche à droite change de direction sans lever le doigt', () => {
    const { tp, masks } = pads();
    tp.down(1, 10, 0);
    tp.move(1, 30, 0);
    tp.move(1, 80, 0);
    expect(masks).toEqual([IN_LEFT, IN_RIGHT]);
    tp.up(1);
    expect(tp.current).toBe(0);
  });
  it('dans l’espace entre deux boutons le doigt ne presse rien, puis reprend', () => {
    const { tp } = pads();
    tp.down(1, 10, 0);
    tp.move(1, 55, 0);
    expect(tp.current).toBe(0);
    tp.move(1, 70, 0);
    expect(tp.current).toBe(IN_RIGHT);
  });
  it('deux doigts : courir et sauter en même temps, relâcher l’un garde l’autre', () => {
    const { tp, keys } = pads();
    tp.down(1, 70, 0);
    tp.down(2, 220, 0);
    expect(tp.current).toBe(IN_RIGHT | IN_JUMP);
    expect(keys.at(-1)).toEqual(['jump', 'right']);
    tp.up(2);
    expect(tp.current).toBe(IN_RIGHT);
  });
  it('un appui hors des boutons est ignoré ; les doigts inconnus aussi', () => {
    const { tp, masks } = pads();
    expect(tp.down(1, 150, 0)).toBe(false);
    tp.move(1, 10, 0);
    tp.up(7);
    expect(masks).toEqual([]);
  });
  it('tout relâcher quand l’onglet est caché', () => {
    const { tp } = pads();
    tp.down(1, 10, 0);
    tp.down(2, 220, 0);
    tp.clear();
    expect(tp.current).toBe(0);
  });
});

describe('InputHub', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('un appui tactile plus bref qu’une image n’est jamais perdu', () => {
    const hub = new InputHub();
    hub.setTouch(IN_JUMP);
    hub.setTouch(0);
    expect(hub.sample() & IN_JUMP).toBe(IN_JUMP);
    expect(hub.sample() & IN_JUMP).toBe(0);
  });
  it('le masque tactile suit les doigts tenus', () => {
    const hub = new InputHub();
    hub.setTouch(IN_RIGHT);
    expect(hub.sample()).toBe(IN_RIGHT);
    hub.setTouch(IN_RIGHT | IN_SWAP);
    expect(hub.sample()).toBe(IN_RIGHT | IN_SWAP);
    hub.setTouch(0);
    expect(hub.sample()).toBe(0);
  });
  it('une suite scriptée remplace le joueur puis rend la main', () => {
    const hub = new InputHub();
    hub.play([IN_LEFT, IN_JUMP]);
    expect(hub.scripted).toBe(true);
    expect([hub.sample(), hub.sample(), hub.sample()]).toEqual([IN_LEFT, IN_JUMP, 0]);
    expect(hub.scripted).toBe(false);
  });

  const pad = (pressed: number[], axes = [0, 0]): Gamepad =>
    ({ axes, buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: pressed.includes(i) })) }) as unknown as Gamepad;

  it('manette : stick, croix et boutons donnent le bon masque', () => {
    let current: Gamepad[] = [pad([0], [0.9, 0])];
    vi.stubGlobal('navigator', { getGamepads: () => current });
    const hub = new InputHub();
    expect(hub.sample()).toBe(IN_RIGHT | IN_JUMP);
    current = [pad([14, 2])];
    expect(hub.sample()).toBe(IN_LEFT | IN_SWAP);
  });
  it('manette : tenir Start ne met en pause qu’une fois (avant : la pause clignotait)', () => {
    let current: Gamepad[] = [pad([9])];
    vi.stubGlobal('navigator', { getGamepads: () => current });
    const hub = new InputHub();
    let pauses = 0;
    hub.onPause = () => pauses++;
    for (let i = 0; i < 30; i++) {
      hub.pollStart();
      hub.sample();
    }
    expect(pauses).toBe(1);
    current = [pad([])];
    hub.pollStart();
    current = [pad([9])];
    hub.pollStart();
    expect(pauses).toBe(2);
  });
});

describe('clavier : touches tenues et répétition', () => {
  function clavier(): { hub: InputHub; key: (type: 'keydown' | 'keyup', code: string, repeat?: boolean) => void; menu: { on: boolean } } {
    const listeners = new Map<string, (e: unknown) => void>();
    const target = { addEventListener: (t: string, f: (e: unknown) => void) => listeners.set(t, f) } as unknown as Window;
    vi.stubGlobal('navigator', { getGamepads: () => [] });
    const hub = new InputHub();
    const menu = { on: false };
    hub.menuActive = () => menu.on;
    hub.attach(target);
    const key = (type: 'keydown' | 'keyup', code: string, repeat = false): void =>
      listeners.get(type)?.({ code, repeat, preventDefault: () => undefined });
    return { hub, key, menu };
  }

  it('Espace tenu pour passer l’introduction : sa répétition ne devient pas un saut (avant : Tic sautait en arrivant)', () => {
    const { hub, key, menu } = clavier();
    menu.on = true;
    key('keydown', 'Space');
    menu.on = false;
    for (let i = 0; i < 10; i++) key('keydown', 'Space', true);
    expect(hub.sample()).toBe(0);
    key('keyup', 'Space');
    key('keydown', 'Space');
    expect(hub.sample() & IN_JUMP).toBe(IN_JUMP);
  });

  it('flèche tenue en jeu : la répétition garde la touche enfoncée', () => {
    const { hub, key } = clavier();
    key('keydown', 'ArrowRight');
    key('keydown', 'ArrowRight', true);
    expect(hub.sample()).toBe(IN_RIGHT);
    expect(hub.sample()).toBe(IN_RIGHT);
    key('keyup', 'ArrowRight');
    expect(hub.sample()).toBe(0);
  });

  it('Échap ou P tenus : une seule pause (avant : la pause s’ouvrait et se refermait en boucle)', () => {
    const { hub, key } = clavier();
    let pauses = 0;
    hub.onPause = () => pauses++;
    key('keydown', 'Escape');
    for (let i = 0; i < 12; i++) key('keydown', 'Escape', true);
    expect(pauses).toBe(1);
    key('keyup', 'Escape');
    key('keydown', 'KeyP');
    key('keydown', 'KeyP', true);
    expect(pauses).toBe(2);
  });
});
