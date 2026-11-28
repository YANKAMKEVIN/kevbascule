import { describe, expect, it } from 'vitest';
import { FrameBudget } from '../../src/render/budget';
import { decodeInputs, encodeInputs } from '../../src/bot/replay';
import { approach, clamp, fnv1a, formatTime, overlaps, pingPong, sign } from '../../src/core/math';
import { computeLayout } from '../../src/render/view';
import { ROOM_H, ROOM_W } from '../../src/data/room';

describe('outils mathématiques', () => {
  it('borne, approche et signe', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(approach(0, 10, 3)).toBe(3);
    expect(approach(10, 0, 3)).toBe(7);
    expect(approach(9, 10, 3)).toBe(10);
    expect(sign(-4)).toBe(-1);
    expect(sign(0)).toBe(0);
  });
  it('détecte le chevauchement de rectangles', () => {
    const a = { x: 0, y: 0, w: 10, h: 10 };
    expect(overlaps(a, { x: 9, y: 9, w: 5, h: 5 })).toBe(true);
    expect(overlaps(a, { x: 10, y: 0, w: 5, h: 5 })).toBe(false);
  });
  it('pingPong va de 0 à 1 et revient, en douceur', () => {
    expect(pingPong(0, 100)).toBeCloseTo(0);
    expect(pingPong(50, 100)).toBeCloseTo(1);
    expect(pingPong(100, 100)).toBeCloseTo(0);
    expect(pingPong(25, 100)).toBeCloseTo(0.5);
    for (let f = 0; f < 200; f++) {
      const v = pingPong(f, 100);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
  it('fnv1a est stable et sensible au moindre changement', () => {
    expect(fnv1a('bascule')).toBe(fnv1a('bascule'));
    expect(fnv1a('bascule')).not.toBe(fnv1a('Bascule'));
  });
  it('formate un chrono en m:ss.cc', () => {
    expect(formatTime(0)).toBe('0:00.00');
    expect(formatTime(60)).toBe('0:01.00');
    expect(formatTime(60 * 75 + 30)).toBe('1:15.50');
  });
});

describe('replays compressés', () => {
  it('encode puis décode à l’identique', () => {
    const inputs = [0, 0, 0, 2, 2, 6, 6, 6, 6, 2, 0, 9];
    const text = encodeInputs(inputs);
    expect(text).toBe('0*3,2*2,6*4,2,0,9');
    expect(decodeInputs(text)).toEqual(inputs);
    expect(decodeInputs('')).toEqual([]);
  });
  it('refuse un replay mal formé', () => {
    expect(() => decodeInputs('2*x')).toThrow();
    expect(() => decodeInputs('a')).toThrow();
    expect(() => decodeInputs('2*0')).toThrow();
  });
});

describe('mise en page', () => {
  it('en paysage, la salle 16:9 tient dans la fenêtre et est centrée', () => {
    const L = computeLayout(1280, 720, false);
    expect(L.portrait).toBe(false);
    expect(L.w).toBeLessThanOrEqual(1280);
    expect(L.h).toBeLessThanOrEqual(720);
    expect(L.w / L.h).toBeCloseTo(ROOM_W / ROOM_H);
    expect(L.x).toBeGreaterThanOrEqual(0);
  });
  it('en portrait (téléphone), la salle prend toute la largeur et laisse de la place aux commandes', () => {
    const L = computeLayout(412, 915, true);
    expect(L.portrait).toBe(true);
    expect(L.w).toBe(412);
    expect(L.y + L.h).toBeLessThan(915 * 0.6);
  });
});

describe('budget d’images (qualité adaptative mobile)', () => {
  it('reste en haute qualité à 60 images/s, même avec quelques à-coups', () => {
    const b = new FrameBudget();
    for (let i = 0; i < 2000; i++) expect(b.sample(i % 50 === 0 ? 400 : i % 10 === 0 ? 40 : 16.7)).toBe(false);
    expect(b.degraded).toBe(false);
  });
  it('passe en éco une seule fois quand l’appareil peine durablement', () => {
    const b = new FrameBudget();
    const hits = Array.from({ length: 1000 }, () => b.sample(33)).filter(Boolean).length;
    expect(hits).toBe(1);
    expect(b.degraded).toBe(true);
  });
});
