import { describe, expect, it } from 'vitest';
import { ROOMS, roomById } from '../../src/data/levels';
import { parFrames } from '../../src/data/replays';
import { nextReward, performanceLine, PERFECT_TITLE, seconds, WIN_TITLES, winTitle } from '../../src/meta/praise';
import type { RecordOutcome } from '../../src/meta/progress';
import { defaultSave } from '../../src/save/save';

const base: RecordOutcome = { firstClear: true, newBest: false, newGear: false, medal: false, newMedal: false, unlockedWorld: null, unlockedHidden: false };

describe('fin de salle : titre, exploit, suite', () => {
  it('6 à 8 titres de victoire distincts, qui varient d’une salle à l’autre', () => {
    const all = new Set([...WIN_TITLES, PERFECT_TITLE]);
    expect(all.size).toBeGreaterThanOrEqual(6);
    expect(all.size).toBeLessThanOrEqual(8);
    const seen = new Set(ROOMS.map((r, i) => winTitle(r.id, { frames: 400 + i * 7, deaths: i % 3, assisted: false }, false)));
    expect(seen.size).toBeGreaterThanOrEqual(6);
    expect(seen.has(PERFECT_TITLE)).toBe(false);
  });
  it('salle d’un trait (sans chute, sous le chrono d’or) : titre réservé', () => {
    expect(winTitle('1-1', { frames: 100, deaths: 0, assisted: false }, true)).toBe(PERFECT_TITLE);
    expect(winTitle('1-1', { frames: 100, deaths: 1, assisted: false }, true)).not.toBe(PERFECT_TITLE);
  });
  it('la phrase nomme la performance', () => {
    const par = 270;
    expect(seconds(148)).toBe('2,46 s');
    expect(performanceLine({ frames: 148, deaths: 0, gear: true, assisted: false }, par)).toBe('Sans une chute, 2,03 s sous le chrono d’or.');
    expect(performanceLine({ frames: 330, deaths: 0, gear: false, assisted: false }, par)).toBe('Sans une chute, en 5,50 s : encore 1,00 s à gagner pour le chrono d’or.');
    expect(performanceLine({ frames: 240, deaths: 2, gear: false, assisted: false }, par)).toBe('0,50 s sous le chrono d’or, malgré 2 chutes.');
    expect(performanceLine({ frames: 330, deaths: 1, gear: false, assisted: false }, par)).toBe('En 5,50 s et 1 chute : encore 1,00 s à gagner pour le chrono d’or.');
    expect(performanceLine({ frames: 330, deaths: 1, gear: false, assisted: true }, par)).toContain('mode Aide');
  });
  it('la prochaine récompense : monde ouvert, Face cachée, rouages, salle suivante', () => {
    const save = defaultSave();
    const r = roomById('1-3');
    expect(nextReward(save, roomById('1-10'), { ...base, unlockedWorld: 2 }, null)).toMatch(/^Monde 2 ouvert : /);
    expect(nextReward(save, r, { ...base, unlockedHidden: true }, null)).toBe('La Face cachée du monde 1 est ouverte !');
    expect(nextReward(save, r, base, roomById('1-4'))).toMatch(/^Encore \d+ rouages d’or pour ouvrir la Face cachée\.$/);
    for (const x of ROOMS.filter((y) => y.world === 1 && !y.hidden && y.gear)) save.rooms[x.id] = { best: 1, bestDeaths: 0, gear: true, clean: true };
    expect(nextReward(save, r, base, roomById('1-4'))).toBe(`Prochaine salle : 1-4 · ${roomById('1-4').name}.`);
    expect(nextReward(save, r, base, null)).toContain('chronos d’or');
    expect(parFrames('1-1')).toBeGreaterThan(0);
  });
});
