import { describe, expect, it } from 'vitest';
import { runInputs } from '../../src/bot/replay';
import { distanceField, roomPeriod, solve } from '../../src/bot/solver';
import { COLS } from '../../src/data/room';
import { testRoom } from './helpers';

describe('solveur', () => {
  it('traverse une salle avec un trou à sauter, sans tricher', () => {
    const room = testRoom((g) => {
      for (let x = 10; x < 13; x++) {
        (g[15] as string[])[x] = '.';
        (g[16] as string[])[x] = '^';
      }
    });
    const r = solve(room, { gear: false, maxNodes: 50_000 });
    expect(r.inputs).not.toBeNull();
    const s = runInputs(room, r.inputs ?? []);
    expect(s.won).toBe(true);
    expect(s.deaths).toBe(0);
  });
  it('va chercher le rouage quand on le lui demande', () => {
    const room = testRoom((g) => {
      for (let x = 12; x < 16; x++) (g[12] as string[])[x] = '#';
      (g[11] as string[])[13] = 'G';
    });
    const r = solve(room, { gear: true, maxNodes: 80_000 });
    const s = runInputs(room, r.inputs ?? []);
    expect(s.won && s.gear).toBe(true);
  });
  it('déclare forfait quand la sortie est inaccessible', () => {
    const room = testRoom((g) => {
      for (let y = 1; y < 15; y++) (g[y] as string[])[20] = '#';
    });
    expect(solve(room, { gear: false, maxNodes: 5_000 }).inputs).toBeNull();
  });
  it('champ de distances et période des éléments animés', () => {
    const room = testRoom(() => {}, { movers: [{ x: 5, y: 10, w: 2, dx: 4, dy: 0, period: 120 }], metronome: 50 });
    expect(roomPeriod(room)).toBe(600);
    const d = distanceField(room, 29, 14);
    expect(d[14 * COLS + 29]).toBe(0);
    expect(d[14 * COLS + 28]).toBe(1);
    expect(d[0]).toBe(Infinity);
  });
});
