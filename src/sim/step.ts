import { approach, overlaps } from '../core/math';
import { IN_DOWN, IN_JUMP, IN_LEFT, IN_RIGHT, IN_SWAP, Tile } from '../core/types';
import type { InputMask, Phase } from '../core/types';
import { COLS, ROOM_H, TILE } from '../data/room';
import type { Room } from '../data/room';
import { boxSolid, moverPos, tileAt } from './collide';
import { PHYS } from './physics';
import { resetAttempt } from './state';
import type { SimState } from './state';

const EPS = 1e-6;
const { w: W, h: H } = PHYS;

function kill(s: SimState): void {
  if (s.dead > 0 || s.won) return;
  s.dead = 1;
  s.deaths++;
  s.events.push({ type: 'death', x: s.player.x + W / 2, y: s.player.y + H / 2 });
  s.player.vx = 0;
  s.player.vy = 0;
}

/** Déplacement horizontal par petits pas, avec arrêt net contre les murs. */
function moveX(room: Room, s: SimState, dx: number): boolean {
  const p = s.player;
  let rest = dx;
  while (Math.abs(rest) > EPS) {
    const d = rest > 1 ? 1 : rest < -1 ? -1 : rest;
    const nx = p.x + d;
    if (boxSolid(room, s.phase, s.crumbles, nx, p.y, W, H)) {
      if (d > 0) p.x = Math.floor((nx + W - EPS) / TILE) * TILE - W;
      else p.x = (Math.floor(nx / TILE) + 1) * TILE;
      return true;
    }
    p.x = nx;
    rest -= d;
  }
  return false;
}

/** Déplacement vertical : tuiles pleines, plateformes à sens unique et plateformes mobiles. */
function moveY(room: Room, s: SimState, dy: number, input: InputMask, f0: number, f1: number): 'none' | 'floor' | 'ceil' {
  const p = s.player;
  const startBottom = p.y + H;
  let rest = dy;
  while (Math.abs(rest) > EPS) {
    const d = rest > 1 ? 1 : rest < -1 ? -1 : rest;
    const ny = p.y + d;
    if (boxSolid(room, s.phase, s.crumbles, p.x, ny, W, H)) {
      if (d > 0) p.y = Math.floor((ny + H - EPS) / TILE) * TILE - H;
      else p.y = (Math.floor(ny / TILE) + 1) * TILE;
      return d > 0 ? 'floor' : 'ceil';
    }
    if (d > 0) {
      const bottom = ny + H;
      // Plateformes à sens unique : on ne s'y pose que si l'on était au-dessus.
      if ((input & IN_DOWN) === 0) {
        const row = Math.floor((bottom - EPS) / TILE);
        const top = row * TILE;
        if (startBottom <= top + EPS && bottom >= top) {
          const x0 = Math.floor(p.x / TILE);
          const x1 = Math.floor((p.x + W - EPS) / TILE);
          for (let tx = x0; tx <= x1; tx++) {
            if (tileAt(room, tx, row) === Tile.OneWay) {
              p.y = top - H;
              return 'floor';
            }
          }
        }
      }
      for (let i = 0; i < room.movers.length; i++) {
        const m = room.movers[i]!;
        const a = moverPos(m, f0);
        const b = moverPos(m, f1);
        if (startBottom <= Math.max(a.y, b.y) + 0.01 && bottom >= b.y && p.x < b.x + m.w * TILE && p.x + W > b.x) {
          p.y = b.y - H;
          p.onMover = i;
          return 'floor';
        }
      }
    }
    p.y = ny;
    rest -= d;
  }
  return 'none';
}

function groundedNow(room: Room, s: SimState, input: InputMask, f1: number): boolean {
  const p = s.player;
  if (boxSolid(room, s.phase, s.crumbles, p.x, p.y + 0.5, W, H)) return true;
  const bottom = p.y + H;
  if ((input & IN_DOWN) === 0 && Math.abs(bottom - Math.round(bottom / TILE) * TILE) < 0.01) {
    const row = Math.round(bottom / TILE);
    const x0 = Math.floor(p.x / TILE);
    const x1 = Math.floor((p.x + W - EPS) / TILE);
    for (let tx = x0; tx <= x1; tx++) if (tileAt(room, tx, row) === Tile.OneWay) return true;
  }
  for (let i = 0; i < room.movers.length; i++) {
    const m = room.movers[i]!;
    const b = moverPos(m, f1);
    if (Math.abs(bottom - b.y) < 0.02 && p.x < b.x + m.w * TILE && p.x + W > b.x) {
      p.onMover = i;
      return true;
    }
  }
  return false;
}

const SPIKE_BOX: Partial<Record<Tile, [number, number, number, number]>> = {
  [Tile.SpikeUp]: [1, 4, 6, 4],
  [Tile.SpikeDown]: [1, 0, 6, 4],
  [Tile.SpikeLeft]: [4, 1, 4, 6],
  [Tile.SpikeRight]: [0, 1, 4, 6],
};

/** Pointes, ressorts : on teste les cases recouvertes par le joueur. */
function touchTiles(room: Room, s: SimState): void {
  const p = s.player;
  const box = { x: p.x, y: p.y, w: W, h: H };
  const x0 = Math.floor(p.x / TILE);
  const x1 = Math.floor((p.x + W - EPS) / TILE);
  const y0 = Math.floor(p.y / TILE);
  const y1 = Math.floor((p.y + H - EPS) / TILE);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const t = tileAt(room, tx, ty);
      const sb = SPIKE_BOX[t];
      if (sb && overlaps(box, { x: tx * TILE + sb[0], y: ty * TILE + sb[1], w: sb[2], h: sb[3] })) {
        kill(s);
        return;
      }
      if (t === Tile.Spring && p.vy >= 0 && overlaps(box, { x: tx * TILE + 1, y: ty * TILE + 4, w: 6, h: 4 })) {
        p.vy = -PHYS.spring;
        p.canCut = false;
        p.grounded = false;
        p.coyote = 0;
        p.onMover = -1;
        p.wallLock = 0;
        s.events.push({ type: 'spring', x: tx * TILE + 4, y: ty * TILE + 4 });
      }
    }
  }
}

function updateCrumbles(room: Room, s: SimState): void {
  const p = s.player;
  if (p.grounded && p.onMover < 0) {
    const row = Math.round((p.y + H) / TILE);
    const x0 = Math.floor(p.x / TILE);
    const x1 = Math.floor((p.x + W - EPS) / TILE);
    for (let tx = x0; tx <= x1; tx++) {
      if (tileAt(room, tx, row) === Tile.Crumble) {
        const i = room.crumbleIndex[row * COLS + tx] as number;
        if (s.crumbles[i] === 0) {
          s.crumbles[i] = 1;
          s.events.push({ type: 'crumble', tx, ty: row });
        }
      }
    }
  }
  for (let i = 0; i < s.crumbles.length; i++) {
    const c = s.crumbles[i] as number;
    if (c > 0) s.crumbles[i] = c >= PHYS.crumbleDelay ? -PHYS.crumbleRespawn : c + 1;
    else if (c < 0) {
      if (c === -1) {
        const cell = room.crumbleTiles[i] as number;
        const tx = cell % COLS;
        const ty = Math.floor(cell / COLS);
        if (overlaps({ x: p.x, y: p.y, w: W, h: H }, { x: tx * TILE, y: ty * TILE, w: TILE, h: TILE })) continue;
      }
      s.crumbles[i] = c + 1;
    }
  }
}

function windAt(room: Room, s: SimState): { fx: number; fy: number } {
  let fx = 0;
  let fy = 0;
  const p = s.player;
  for (const z of room.winds) {
    if (p.x < (z.x + z.w) * TILE && p.x + W > z.x * TILE && p.y < (z.y + z.h) * TILE && p.y + H > z.y * TILE) {
      fx += z.fx;
      fy += z.fy;
    }
  }
  return { fx, fy };
}

/** Avance la simulation d'une image (1/60 s) avec le masque d'entrée donné. */
export function step(room: Room, s: SimState, input: InputMask): void {
  s.total++;
  if (s.won) return;
  if (s.dead > 0) {
    s.dead++;
    if (s.dead > PHYS.deathFrames) {
      resetAttempt(room, s);
      s.events.push({ type: 'respawn' });
    }
    s.prevInput = input;
    return;
  }
  const p = s.player;
  const pressed = input & ~s.prevInput;
  s.prevInput = input;
  const f0 = s.frame;
  const f1 = ++s.frame;

  // Plateforme mobile : elle emporte le joueur posé dessus.
  if (p.onMover >= 0) {
    const m = room.movers[p.onMover]!;
    const a = moverPos(m, f0);
    const b = moverPos(m, f1);
    moveX(room, s, b.x - a.x);
    const ny = b.y - H;
    if (!boxSolid(room, s.phase, s.crumbles, p.x, ny, W, H)) p.y = ny;
  }

  // Bascule de phase : au métronome, ou à la demande.
  if (room.metronome > 0 && f1 % room.metronome === 0) {
    s.phase = (1 - s.phase) as Phase;
    s.events.push({ type: 'tick', phase: s.phase });
    if (boxSolid(room, s.phase, s.crumbles, p.x, p.y, W, H)) {
      kill(s);
      return;
    }
  } else if (room.swap && pressed & IN_SWAP) {
    const np = (1 - s.phase) as Phase;
    if (boxSolid(room, np, s.crumbles, p.x, p.y, W, H)) s.events.push({ type: 'swapDenied' });
    else {
      s.phase = np;
      s.events.push({ type: 'swap', phase: np });
    }
  }

  const dir = (input & IN_RIGHT ? 1 : 0) - (input & IN_LEFT ? 1 : 0);
  let moveDir = dir;
  if (p.wallLock > 0) {
    p.wallLock--;
    moveDir = p.lockDir;
  }
  const accel = p.grounded ? (moveDir === 0 ? PHYS.friction : PHYS.accelGround) : PHYS.accelAir;
  p.vx = approach(p.vx, moveDir * PHYS.run, accel);
  if (dir !== 0 && p.wallLock === 0) p.facing = dir > 0 ? 1 : -1;

  if (pressed & IN_JUMP) p.buffer = PHYS.buffer;
  else if (p.buffer > 0) p.buffer--;
  if (p.grounded) p.coyote = PHYS.coyote;
  else if (p.coyote > 0) p.coyote--;

  const touchL = boxSolid(room, s.phase, s.crumbles, p.x - 1, p.y, W, H);
  const touchR = boxSolid(room, s.phase, s.crumbles, p.x + 1, p.y, W, H);

  if (p.buffer > 0) {
    if (p.grounded || p.coyote > 0) {
      p.vy = -PHYS.jump;
      p.buffer = 0;
      p.coyote = 0;
      p.grounded = false;
      p.onMover = -1;
      p.canCut = true;
      s.events.push({ type: 'jump', x: p.x + W / 2, y: p.y + H });
    } else if (touchL || touchR) {
      const d = touchL && touchR ? -p.facing : touchL ? 1 : -1;
      p.vx = d * PHYS.wallJumpX;
      p.vy = -PHYS.wallJumpY;
      p.wallLock = PHYS.wallLock;
      p.lockDir = d;
      p.buffer = 0;
      p.canCut = true;
      p.facing = d > 0 ? 1 : -1;
      s.events.push({ type: 'walljump', x: p.x + (d > 0 ? 0 : W), y: p.y + H / 2, dir: d });
    }
  }

  if (p.canCut && (input & IN_JUMP) === 0 && p.vy < 0) {
    p.vy *= PHYS.jumpCut;
    p.canCut = false;
  }
  if (p.vy >= 0) p.canCut = false;

  const held = (input & IN_JUMP) !== 0;
  p.vy += held && Math.abs(p.vy) < PHYS.apexWindow ? PHYS.apexGravity : PHYS.gravity;
  const wind = windAt(room, s);
  p.vy += wind.fy;

  p.wallSlide = 0;
  let maxFall: number = PHYS.maxFall;
  if (!p.grounded && p.vy > 0 && ((dir < 0 && touchL) || (dir > 0 && touchR))) {
    maxFall = PHYS.wallSlide;
    p.wallSlide = touchL ? -1 : 1;
  }
  if (p.vy > maxFall) p.vy = Math.max(maxFall, p.vy - 0.5);
  if (p.vy < -PHYS.maxFall * 1.6) p.vy = -PHYS.maxFall * 1.6;

  const wasGrounded = p.grounded;
  const fallSpeed = p.vy;
  if (moveX(room, s, p.vx + wind.fx)) p.vx = 0;
  p.onMover = -1;
  const hitY = moveY(room, s, p.vy, input, f0, f1);
  if (hitY === 'ceil') {
    p.vy = 0;
    p.canCut = false;
  }
  p.grounded = p.vy >= 0 && groundedNow(room, s, input, f1);
  if (p.grounded) {
    p.vy = 0;
    if (!wasGrounded) s.events.push({ type: 'land', x: p.x + W / 2, y: p.y + H, speed: fallSpeed });
  } else p.onMover = -1;

  touchTiles(room, s);
  if (s.dead > 0) return;
  updateCrumbles(room, s);

  if (p.y > ROOM_H + 4) {
    kill(s);
    return;
  }
  const box = { x: p.x, y: p.y, w: W, h: H };
  if (room.gear && !s.gear && overlaps(box, room.gear)) {
    s.gear = true;
    s.events.push({ type: 'gear', x: room.gear.x + 3, y: room.gear.y + 3 });
  }
  if (overlaps(box, room.exit)) {
    s.won = true;
    s.events.push({ type: 'won' });
  }
}
