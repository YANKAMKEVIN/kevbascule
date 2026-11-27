import { describe, expect, it } from 'vitest';
import { runInputs } from '../../src/bot/replay';
import { Tile } from '../../src/core/types';
import { MAIN_ROOMS, ROOMS, roomById, roomsOfWorld } from '../../src/data/levels';
import { COLS, ROWS, TILE, buildRoom } from '../../src/data/room';
import { REPLAYS, parFrames, replayInputs } from '../../src/data/replays';
import { WORLDS } from '../../src/data/worlds';
import { PHYS } from '../../src/sim/physics';
import { boxSolid } from '../../src/sim/collide';

describe('contenu du jeu', () => {
  it('8 mondes de 10 salles + 1 Face cachée, soit 88 salles', () => {
    expect(WORLDS).toHaveLength(8);
    expect(ROOMS).toHaveLength(88);
    for (const w of WORLDS) {
      const rooms = roomsOfWorld(w.id);
      expect(rooms).toHaveLength(MAIN_ROOMS + 1);
      expect(rooms.filter((r) => r.hidden)).toHaveLength(1);
      expect(rooms[MAIN_ROOMS]?.id).toBe(`${w.id}-X`);
    }
  });
  it('identifiants et noms uniques', () => {
    expect(new Set(ROOMS.map((r) => r.id)).size).toBe(ROOMS.length);
    expect(new Set(ROOMS.map((r) => r.name)).size).toBe(ROOMS.length);
    expect(roomById('3-4').world).toBe(3);
    expect(() => roomById('9-9')).toThrow();
  });
  it('chaque salle est fermée sur les côtés et le départ est libre', () => {
    for (const r of ROOMS) {
      for (let y = 0; y < ROWS; y++) {
        expect(r.grid[y * COLS], `${r.id} bord gauche`).toBe(Tile.Solid);
        expect(r.grid[y * COLS + COLS - 1], `${r.id} bord droit`).toBe(Tile.Solid);
      }
      expect(boxSolid(r, r.startPhase, new Array(r.crumbleCount).fill(0), r.spawn.x, r.spawn.y, PHYS.w, PHYS.h), r.id).toBe(false);
      expect(r.exit.x).toBeGreaterThanOrEqual(TILE);
    }
  });
  it('chaque salle principale a un rouage d’or, sauf la toute première', () => {
    const without = ROOMS.filter((r) => !r.gear).map((r) => r.id);
    expect(without.length).toBeLessThanOrEqual(1);
  });
  it('le métronome coupe la bascule manuelle ; les mondes sans bascule n’ont pas de blocs de phase', () => {
    for (const r of ROOMS) {
      if (r.metronome) expect(r.swap).toBe(false);
      const phased = r.grid.includes(Tile.Amber) || r.grid.includes(Tile.Azure);
      if (phased) expect(r.swap || r.metronome > 0, r.id).toBe(true);
    }
  });
  it('une carte mal formée est refusée avec un message clair', () => {
    expect(() => buildRoom({ name: 'x', map: ['#'] }, 1, 0, false)).toThrow(/lignes/);
    const empty = Array.from({ length: ROWS }, () => '#'.padEnd(COLS - 1, '.') + '#');
    expect(() => buildRoom({ name: 'x', map: empty }, 1, 0, false)).toThrow(/départ/);
    const bad = empty.slice();
    bad[5] = '#'.padEnd(COLS - 2, '.') + 'Z#';
    expect(() => buildRoom({ name: 'x', map: bad }, 1, 0, false)).toThrow(/inconnu/);
  });
});

describe('chaque salle est faisable (replays du solveur)', () => {
  it('toutes les salles ont une solution enregistrée', () => {
    for (const r of ROOMS) {
      expect(REPLAYS[r.id], r.id).toBeDefined();
      if (r.gear) expect(REPLAYS[r.id]?.gear, `${r.id} rouage`).toBeTruthy();
    }
  });
  for (const r of ROOMS) {
    it(`${r.id} « ${r.name} » se termine, avec et sans rouage`, () => {
      const base = runInputs(r, replayInputs(r.id, false) ?? []);
      expect(base.won).toBe(true);
      expect(base.deaths).toBe(0);
      if (r.gear) {
        const g = runInputs(r, replayInputs(r.id, true) ?? []);
        expect(g.won).toBe(true);
        expect(g.gear).toBe(true);
      }
      expect(parFrames(r.id)).toBeGreaterThan(base.total);
    });
  }
});
