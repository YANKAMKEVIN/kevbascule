import { describe, expect, it } from 'vitest';
import { IN_DOWN, IN_JUMP, IN_LEFT, IN_RIGHT, IN_SWAP } from '../../src/core/types';
import { ROOMS } from '../../src/data/levels';
import { TILE } from '../../src/data/room';
import type { Room } from '../../src/data/room';
import { replayInputs } from '../../src/data/replays';
import { boxSolid } from '../../src/sim/collide';
import { PHYS } from '../../src/sim/physics';
import { createState } from '../../src/sim/state';
import type { SimState } from '../../src/sim/state';
import { step } from '../../src/sim/step';
import { fresh, run, testRoom } from './helpers';

/** Tic vivant ne doit jamais se retrouver dans un bloc plein de la phase en cours. */
function inWall(room: Room, s: SimState): boolean {
  return s.dead === 0 && boxSolid(room, s.phase, s.crumbles, s.player.x, s.player.y, PHYS.w, PHYS.h);
}

/** Générateur pseudo-aléatoire déterministe (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MASKS = [0, IN_RIGHT, IN_LEFT, IN_RIGHT | IN_JUMP, IN_LEFT | IN_JUMP, IN_JUMP, IN_SWAP, IN_RIGHT | IN_SWAP, IN_DOWN, IN_LEFT | IN_DOWN | IN_JUMP];

describe('collisions : Tic ne traverse ni ne s’incruste jamais dans un mur', () => {
  it('le long des 88 solutions de référence, image par image', () => {
    for (const room of ROOMS) {
      for (const inputs of [replayInputs(room.id, false), replayInputs(room.id, true)]) {
        if (!inputs) continue;
        const s = createState(room);
        for (const m of inputs) {
          step(room, s, m);
          s.events.length = 0;
          if (inWall(room, s)) expect.fail(`${room.id} : Tic dans un mur à l’image ${s.total}`);
        }
      }
    }
  });

  it('sous des entrées aléatoires (coins, murs, plafonds, bascules), dans chaque salle', () => {
    const rand = rng(1234);
    for (const room of ROOMS) {
      const s = createState(room);
      let m = 0;
      for (let i = 0; i < 1500; i++) {
        if (i % 6 === 0) m = MASKS[Math.floor(rand() * MASKS.length)] as number;
        step(room, s, m);
        s.events.length = 0;
        if (inWall(room, s) || !Number.isFinite(s.player.x + s.player.y)) expect.fail(`${room.id} : Tic dans un mur à l’image ${s.total}`);
      }
    }
  });

  it('un saut en diagonale dans le coin d’un plafond ne téléporte pas Tic', () => {
    const room = testRoom((g) => {
      for (let x = 6; x < 12; x++) (g[10] as string[])[x] = '#';
    });
    for (let startX = 3 * TILE; startX < 7 * TILE; startX += 0.5) {
      const s = fresh(room);
      s.player.x = startX;
      let lastX = s.player.x;
      for (let i = 0; i < 50; i++) {
        step(room, s, IN_RIGHT | IN_JUMP);
        s.events.length = 0;
        expect(inWall(room, s)).toBe(false);
        // Jamais plus d'un pas de course (ou d'un mur à l'autre) en une image.
        expect(Math.abs(s.player.x - lastX)).toBeLessThanOrEqual(PHYS.run + 1e-9);
        lastX = s.player.x;
      }
    }
  });
});

describe('temps de grâce et saut mémorisé : fenêtres figées', () => {
  // Ces fenêtres font partie du ressenti et des solutions du bot : un changement doit être voulu.
  const ledge = testRoom((g) => {
    for (let x = 6; x < 30; x++) for (let y = 15; y < 17; y++) (g[y] as string[])[x] = '.';
  });
  const coyoteJump = (airborne: number): boolean => {
    const s = fresh(ledge);
    while (s.player.grounded) run(ledge, s, IN_RIGHT, 1);
    run(ledge, s, IN_RIGHT, airborne - 1);
    return run(ledge, s, IN_RIGHT | IN_JUMP, 1).some((e) => e.type === 'jump');
  };
  it(`on peut encore sauter pendant ${PHYS.coyote - 1} images de chute après le rebord, pas au-delà`, () => {
    for (let k = 1; k < PHYS.coyote; k++) expect(coyoteJump(k), `image ${k}`).toBe(true);
    expect(coyoteJump(PHYS.coyote)).toBe(false);
    expect(coyoteJump(PHYS.coyote + 3)).toBe(false);
  });
  it('le temps de grâce ne donne pas de double saut', () => {
    const s = fresh(ledge);
    while (s.player.grounded) run(ledge, s, IN_RIGHT, 1);
    expect(run(ledge, s, IN_RIGHT | IN_JUMP, 1).some((e) => e.type === 'jump')).toBe(true);
    run(ledge, s, IN_RIGHT, 2);
    expect(run(ledge, s, IN_RIGHT | IN_JUMP, 1).some((e) => e.type === 'jump')).toBe(false);
  });
  it('un saut demandé jusqu’à 5 images avant l’atterrissage part dès le contact', () => {
    const flat = testRoom(() => {});
    const landingIn = (s: SimState): number => {
      const c = structuredClone(s);
      let n = 0;
      while (!c.player.grounded) {
        step(flat, c, 0);
        n++;
      }
      return n;
    };
    for (let k = 1; k <= 7; k++) {
      const s = fresh(flat);
      run(flat, s, IN_JUMP, 16);
      run(flat, s, 0, 1);
      expect(landingIn(s)).toBeGreaterThan(10);
      run(flat, s, 0, landingIn(s) - k);
      const ev = [...run(flat, s, IN_JUMP, 1), ...run(flat, s, 0, k + 1)];
      expect(ev.some((e) => e.type === 'jump'), `${k} images avant`).toBe(k < PHYS.buffer);
    }
  });
  it('rester appuyé sur saut au réveil (après une mort) ne relance pas de saut', () => {
    const room = testRoom((g) => {
      (g[14] as string[])[5] = '^';
    });
    const s = fresh(room);
    s.player.x = 5 * TILE + 1;
    run(room, s, IN_JUMP, 1);
    expect(s.deaths).toBe(1);
    const ev = run(room, s, IN_JUMP, PHYS.deathFrames + 5);
    expect(ev.some((e) => e.type === 'respawn')).toBe(true);
    expect(ev.some((e) => e.type === 'jump')).toBe(false);
  });
});

describe('la Bascule : cas limites', () => {
  const room = testRoom((g) => {
    for (let y = 10; y < 15; y++) (g[y] as string[])[4] = 'B';
  });
  it('refusée même pour un recouvrement d’un centième de pixel', () => {
    const s = fresh(room);
    s.player.x = 4 * TILE - PHYS.w + 0.01;
    expect(run(room, s, IN_SWAP, 1).some((e) => e.type === 'swapDenied')).toBe(true);
    expect(s.phase).toBe(0);
  });
  it('acceptée quand Tic est collé au bloc sans le recouvrir', () => {
    for (const x of [4 * TILE - PHYS.w, 5 * TILE]) {
      const s = fresh(room);
      s.player.x = x;
      expect(run(room, s, IN_SWAP, 1).some((e) => e.type === 'swap'), `x=${x}`).toBe(true);
      expect(inWall(room, s)).toBe(false);
    }
  });
  it('refusée en plein saut aussi, sans changer la trajectoire', () => {
    const s = fresh(room);
    s.player.x = 4 * TILE + 1;
    s.player.y = 11 * TILE;
    s.player.grounded = false;
    s.player.vy = 1.2;
    const t = structuredClone(s);
    const ev = run(room, t, IN_SWAP, 1);
    run(room, s, 0, 1);
    expect(ev.some((e) => e.type === 'swapDenied')).toBe(true);
    expect(t.phase).toBe(0);
    expect(t.player).toEqual(s.player);
  });
});

describe('dalles friables, rouage et sortie', () => {
  it('une dalle cassée ne réapparaît pas tant que Tic se tient dans sa case', () => {
    const room = testRoom((g) => {
      (g[10] as string[])[10] = '~';
    });
    const s = fresh(room);
    s.crumbles[0] = -1;
    s.player.x = 10 * TILE + 1;
    s.player.y = 10 * TILE;
    s.player.grounded = false;
    step(room, s, 0);
    expect(s.crumbles[0]).toBe(-1);
    expect(inWall(room, s)).toBe(false);
  });
  it('le rouage ramassé puis perdu par une chute n’est pas compté à l’arrivée', () => {
    const room = testRoom((g) => {
      (g[14] as string[])[6] = 'G';
      (g[14] as string[])[9] = '^';
    });
    const s = fresh(room);
    let sawGear = false;
    for (let i = 0; i < 60 && s.deaths === 0; i++) {
      run(room, s, IN_RIGHT, 1);
      sawGear ||= s.gear;
    }
    expect(sawGear).toBe(true);
    expect(s.deaths).toBe(1);
    run(room, s, 0, PHYS.deathFrames + 2);
    expect(s.gear).toBe(false);
  });
  it('une fois la sortie atteinte, plus rien ne peut tuer Tic', () => {
    const room = testRoom(() => {});
    const s = fresh(room);
    s.player.x = room.exit.x;
    s.player.y = room.exit.y;
    step(room, s, 0);
    expect(s.won).toBe(true);
    s.player.y = 99 * TILE;
    run(room, s, IN_RIGHT, 30);
    expect(s.deaths).toBe(0);
  });
});
