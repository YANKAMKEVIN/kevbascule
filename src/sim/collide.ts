import { pingPong } from '../core/math';
import { Tile } from '../core/types';
import type { Phase } from '../core/types';
import { COLS, ROWS, TILE } from '../data/room';
import type { MoverDef, Room } from '../data/room';

/** La case (tx, ty) bloque-t-elle le joueur ? Les bords gauche/droit sont des murs, le bas est le vide. */
export function solidAt(room: Room, phase: Phase, crumbles: number[], tx: number, ty: number): boolean {
  if (tx < 0 || tx >= COLS) return true;
  if (ty < 0 || ty >= ROWS) return false;
  const t = room.grid[ty * COLS + tx];
  switch (t) {
    case Tile.Solid:
      return true;
    case Tile.Amber:
      return phase === 0;
    case Tile.Azure:
      return phase === 1;
    case Tile.Crumble:
      return (crumbles[room.crumbleIndex[ty * COLS + tx] as number] ?? 0) >= 0;
    default:
      return false;
  }
}

const EPS = 1e-6;

export function boxSolid(room: Room, phase: Phase, crumbles: number[], x: number, y: number, w: number, h: number): boolean {
  const x0 = Math.floor(x / TILE);
  const x1 = Math.floor((x + w - EPS) / TILE);
  const y0 = Math.floor(y / TILE);
  const y1 = Math.floor((y + h - EPS) / TILE);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (solidAt(room, phase, crumbles, tx, ty)) return true;
    }
  }
  return false;
}

export function tileAt(room: Room, tx: number, ty: number): Tile {
  if (tx < 0 || tx >= COLS || ty < 0 || ty >= ROWS) return Tile.Empty;
  return room.grid[ty * COLS + tx] as Tile;
}

/** Position (pixels) du coin haut-gauche d'une plateforme mobile à l'image donnée. */
export function moverPos(m: MoverDef, frame: number): { x: number; y: number } {
  const p = pingPong(frame, m.period, m.offset ?? 0);
  return { x: (m.x + m.dx * p) * TILE, y: (m.y + m.dy * p) * TILE };
}
