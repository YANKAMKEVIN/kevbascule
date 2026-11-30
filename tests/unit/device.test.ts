import { describe, expect, it } from 'vitest';
import { DeviceTracker, STICK_DEADZONE, padActive } from '../../src/input/device';
import type { PadLike } from '../../src/input/padmenu';

const pad = (pressed: number[] = [], axes = [0, 0, 0, 0]): PadLike => ({ axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) })) });

describe('manette active', () => {
  it('aucune manette, ou une manette au repos : pas active', () => {
    expect(padActive([])).toBe(false);
    expect(padActive([null, null])).toBe(false);
    expect(padActive([pad()])).toBe(false);
  });

  it('un bouton quelconque (A, Start, croix, gâchette) la rend active', () => {
    for (const b of [0, 1, 7, 9, 12, 16]) expect(padActive([null, pad([b])])).toBe(true);
  });

  it('un stick nettement incliné compte, une petite dérive non', () => {
    expect(padActive([pad([], [0.2, -0.3, 0.1, 0])])).toBe(false);
    expect(padActive([pad([], [0, 0, 0, STICK_DEADZONE])])).toBe(false);
    expect(padActive([pad([], [-0.9, 0, 0, 0])])).toBe(true);
    expect(padActive([pad([], [0, 0, 0, 0.8])])).toBe(true);
  });
});

describe('dernier moyen de jeu utilisé', () => {
  it('suit clavier, souris, doigt et manette, et ne prévient qu’aux changements', () => {
    const seen: string[] = [];
    const d = new DeviceTracker('tactile', (x) => seen.push(x));
    expect(d.current).toBe('tactile');
    d.key();
    d.key();
    expect(d.current).toBe('clavier');
    d.pads([pad()]);
    expect(d.current).toBe('clavier');
    d.pads([pad([0])]);
    d.pads([pad([0])]);
    expect(d.current).toBe('manette');
    d.pointer('mouse');
    expect(d.current).toBe('clavier');
    d.pointer('touch');
    d.pointer('pen');
    expect(d.current).toBe('tactile');
    expect(seen).toEqual(['clavier', 'manette', 'clavier', 'tactile']);
  });

  it('une petite dérive du stick ne fait pas passer à la manette ; la croix, si', () => {
    const d = new DeviceTracker('clavier');
    d.pads([pad([], [0.1, 0, 0, 0])]);
    expect(d.current).toBe('clavier');
    d.pads([pad([13])]);
    expect(d.current).toBe('manette');
  });
});
