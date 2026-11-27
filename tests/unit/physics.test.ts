import { describe, expect, it } from 'vitest';
import { IN_DOWN, IN_JUMP, IN_LEFT, IN_RIGHT, IN_SWAP } from '../../src/core/types';
import { TILE } from '../../src/data/room';
import { PHYS } from '../../src/sim/physics';
import { step } from '../../src/sim/step';
import { fresh, run, testRoom } from './helpers';

const FLOOR = 15 * TILE;

describe('déplacements de base', () => {
  it('Tic tient debout sur le sol au départ', () => {
    const room = testRoom(() => {});
    const s = fresh(room);
    run(room, s, 0, 30);
    expect(s.player.grounded).toBe(true);
    expect(s.player.y + PHYS.h).toBe(FLOOR);
  });
  it('court jusqu’à la vitesse maximale, sans la dépasser', () => {
    const room = testRoom(() => {});
    const s = fresh(room);
    run(room, s, IN_RIGHT, 20);
    expect(s.player.vx).toBeCloseTo(PHYS.run);
    expect(s.player.facing).toBe(1);
  });
  it('un saut complet monte d’au moins 3 cases et redescend', () => {
    const room = testRoom(() => {});
    const s = fresh(room);
    const y0 = s.player.y;
    let top = y0;
    const ev = run(room, s, IN_JUMP, 1);
    expect(ev.some((e) => e.type === 'jump')).toBe(true);
    for (let i = 0; i < 80; i++) {
      run(room, s, IN_JUMP, 1);
      top = Math.min(top, s.player.y);
    }
    expect(y0 - top).toBeGreaterThan(3 * TILE);
    expect(y0 - top).toBeLessThan(4 * TILE);
    expect(s.player.grounded).toBe(true);
  });
  it('relâcher le saut tôt donne un saut plus court', () => {
    const room = testRoom(() => {});
    const full = fresh(room);
    const short = fresh(room);
    let topFull = full.player.y;
    let topShort = short.player.y;
    for (let i = 0; i < 60; i++) {
      run(room, full, IN_JUMP, 1);
      run(room, short, i < 4 ? IN_JUMP : 0, 1);
      topFull = Math.min(topFull, full.player.y);
      topShort = Math.min(topShort, short.player.y);
    }
    expect(topShort).toBeGreaterThan(topFull + 8);
  });
  it('le temps de grâce permet de sauter juste après avoir quitté un rebord', () => {
    const room = testRoom((g) => {
      for (let x = 6; x < 30; x++) for (let y = 15; y < 17; y++) (g[y] as string[])[x] = '.';
    });
    const s = fresh(room);
    while (s.player.grounded) run(room, s, IN_RIGHT, 1);
    run(room, s, IN_RIGHT, 3);
    const ev = run(room, s, IN_RIGHT | IN_JUMP, 1);
    expect(ev.some((e) => e.type === 'jump')).toBe(true);
  });
  it('un saut demandé juste avant d’atterrir est mémorisé', () => {
    const room = testRoom(() => {});
    const s = fresh(room);
    run(room, s, IN_JUMP, 1);
    run(room, s, 0, 1);
    while (s.player.y + PHYS.h < FLOOR - 6 || s.player.vy < 0) run(room, s, 0, 1);
    const ev = run(room, s, IN_JUMP, PHYS.buffer);
    expect(ev.filter((e) => e.type === 'jump').length).toBe(1);
  });
  it('saut mural : contre un mur, le saut repousse dans l’autre sens', () => {
    const room = testRoom((g) => {
      for (let y = 3; y < 15; y++) (g[y] as string[])[8] = '#';
    });
    const s = fresh(room);
    Object.assign(s.player, { x: 8 * TILE - PHYS.w, y: 10 * TILE, grounded: false, vy: 0.5 });
    run(room, s, IN_RIGHT, 2);
    const ev = run(room, s, IN_RIGHT | IN_JUMP, 2);
    expect(ev.some((e) => e.type === 'walljump')).toBe(true);
    expect(s.player.vx).toBeLessThan(0);
  });
});

describe('dangers et éléments', () => {
  it('les pointes tuent, puis Tic réapparaît au départ et le rouage est perdu', () => {
    const room = testRoom((g) => {
      (g[14] as string[])[6] = '^';
      (g[14] as string[])[5] = 'G';
    });
    const s = fresh(room);
    const ev = run(room, s, IN_RIGHT, 40);
    expect(ev.some((e) => e.type === 'gear')).toBe(true);
    expect(ev.some((e) => e.type === 'death')).toBe(true);
    run(room, s, 0, PHYS.deathFrames + 2);
    expect(s.deaths).toBe(1);
    expect(s.gear).toBe(false);
    expect(s.player.x).toBe(room.spawn.x);
  });
  it('la sortie termine la salle', () => {
    const room = testRoom((g) => {
      (g[14] as string[])[8] = 'E';
    });
    const s = fresh(room);
    const ev = run(room, s, IN_RIGHT, 80);
    expect(s.won).toBe(true);
    expect(ev.some((e) => e.type === 'won')).toBe(true);
  });
  it('le ressort propulse bien plus haut qu’un saut', () => {
    const room = testRoom((g) => {
      (g[14] as string[])[6] = 'S';
    });
    const s = fresh(room);
    let top = s.player.y;
    const ev: string[] = [];
    for (let i = 0; i < 90; i++) {
      ev.push(...run(room, s, i < 26 ? IN_RIGHT : 0, 1).map((e) => e.type));
      top = Math.min(top, s.player.y);
    }
    expect(ev).toContain('spring');
    expect(FLOOR - top).toBeGreaterThan(6 * TILE);
  });
  it('une dalle friable cède puis revient', () => {
    const room = testRoom((g) => {
      for (let x = 1; x < 31; x++) (g[15] as string[])[x] = '.';
      for (let x = 1; x < 31; x++) (g[16] as string[])[x] = '#';
      for (let x = 1; x < 31; x++) (g[15] as string[])[x] = x === 3 ? '~' : '#';
    });
    const s = fresh(room);
    const ev = run(room, s, 0, PHYS.crumbleDelay + 2);
    expect(ev.some((e) => e.type === 'crumble')).toBe(true);
    expect(s.crumbles[0]).toBeLessThan(0);
    run(room, s, IN_RIGHT | IN_JUMP, 30);
    run(room, s, 0, PHYS.crumbleRespawn);
    expect(s.won).toBe(false);
    expect(s.crumbles[0]).toBeGreaterThanOrEqual(0);
  });
  it('la plateforme mobile emporte Tic', () => {
    const room = testRoom(
      (g) => {
        for (let x = 6; x < 30; x++) (g[15] as string[])[x] = '.';
      },
      { movers: [{ x: 6, y: 15, w: 3, dx: 10, dy: 0, period: 200 }] },
    );
    const s = fresh(room);
    Object.assign(s.player, { x: 7 * TILE, y: FLOOR - PHYS.h });
    run(room, s, 0, 60);
    expect(s.player.onMover).toBe(0);
    expect(s.player.x).toBeGreaterThan(9 * TILE);
    expect(s.dead).toBe(0);
  });
  it('un courant ascendant soulève Tic', () => {
    const room = testRoom(() => {}, { winds: [{ x: 1, y: 2, w: 10, h: 13, fx: 0, fy: -0.34 }] });
    const s = fresh(room);
    run(room, s, IN_JUMP, 40);
    expect(s.player.y).toBeLessThan(8 * TILE);
  });
  it('un vent de face ralentit la course', () => {
    const calm = testRoom(() => {});
    const windy = testRoom(() => {}, { winds: [{ x: 1, y: 1, w: 30, h: 14, fx: -0.7, fy: 0 }] });
    const a = fresh(calm);
    const b = fresh(windy);
    run(calm, a, IN_RIGHT, 60);
    run(windy, b, IN_RIGHT, 60);
    expect(b.player.x).toBeLessThan(a.player.x - 30);
  });
  it('la plateforme à sens unique se traverse par dessous et se quitte avec bas', () => {
    const room = testRoom((g) => {
      for (let x = 1; x < 10; x++) (g[12] as string[])[x] = '=';
    });
    const s = fresh(room);
    run(room, s, IN_JUMP, 40);
    expect(s.player.y + PHYS.h).toBe(12 * TILE);
    run(room, s, IN_DOWN, 20);
    expect(s.player.y + PHYS.h).toBe(FLOOR);
  });
});

describe('la Bascule', () => {
  const room = testRoom((g) => {
    for (let y = 10; y < 15; y++) (g[y] as string[])[8] = 'A';
    for (let y = 10; y < 15; y++) (g[y] as string[])[4] = 'B';
  });
  it('les blocs d’ambre sont pleins en phase 0, ceux d’azur en phase 1', () => {
    const s = fresh(room);
    run(room, s, IN_RIGHT, 60);
    expect(s.player.x).toBeLessThan(8 * TILE);
    const ev = run(room, s, IN_SWAP, 1);
    expect(ev.some((e) => e.type === 'swap')).toBe(true);
    expect(s.phase).toBe(1);
    run(room, s, IN_RIGHT, 60);
    expect(s.player.x).toBeGreaterThan(9 * TILE);
  });
  it('une bascule qui enfermerait Tic dans un bloc est refusée', () => {
    const s = fresh(room);
    s.player.x = 4 * TILE + 1;
    const ev = run(room, s, IN_SWAP, 1);
    expect(ev.some((e) => e.type === 'swapDenied')).toBe(true);
    expect(s.phase).toBe(0);
  });
  it('tenir la touche ne bascule qu’une fois', () => {
    const s = fresh(room);
    run(room, s, IN_SWAP, 30);
    expect(s.phase).toBe(1);
  });
  it('le métronome bascule tout seul, et écrase Tic s’il est au mauvais endroit', () => {
    const met = testRoom(
      (g) => {
        for (let y = 10; y < 15; y++) (g[y] as string[])[4] = 'B';
      },
      { metronome: 30 },
    );
    expect(met.swap).toBe(false);
    const s = fresh(met);
    s.player.x = 4 * TILE + 1;
    const ev = run(met, s, 0, 31);
    expect(ev.some((e) => e.type === 'tick')).toBe(true);
    expect(ev.some((e) => e.type === 'death')).toBe(true);
  });
});

describe('déterminisme', () => {
  it('les mêmes entrées donnent exactement le même état', () => {
    const room = testRoom((g) => {
      (g[14] as string[])[10] = 'S';
      for (let y = 8; y < 15; y++) (g[y] as string[])[16] = 'A';
    });
    const inputs = Array.from({ length: 400 }, (_, i) => [IN_RIGHT, IN_RIGHT | IN_JUMP, IN_LEFT, IN_SWAP, 0][(i * 7) % 5] as number);
    const a = fresh(room);
    const b = fresh(room);
    for (const m of inputs) {
      step(room, a, m);
      step(room, b, m);
    }
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});
