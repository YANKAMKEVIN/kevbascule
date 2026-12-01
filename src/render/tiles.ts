import { Tile } from '../core/types';
import { COLS, ROOM_H, ROOM_W, ROWS, TILE } from '../data/room';
import type { Room } from '../data/room';
import type { WorldDef } from '../data/worlds';

export const AMBER = '#ffb547';
export const AZURE = '#4cc9f0';

/** Couches de décor précalculées pour une salle (redessinées seulement au changement de salle ou de taille). */
export interface TileLayers {
  statik: HTMLCanvasElement;
  amberOn: HTMLCanvasElement;
  amberOff: HTMLCanvasElement;
  azureOn: HTMLCanvasElement;
  azureOff: HTMLCanvasElement;
  px: number;
}

function layer(px: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.ceil(ROOM_W * px);
  c.height = Math.ceil(ROOM_H * px);
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  ctx.scale(px, px);
  return [c, ctx];
}

const hash = (x: number, y: number): number => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

function isSolid(room: Room, x: number, y: number): boolean {
  if (x < 0 || x >= COLS) return true;
  if (y < 0) return true;
  if (y >= ROWS) return true;
  const t = room.grid[y * COLS + x];
  return t === Tile.Solid;
}

function drawSolid(ctx: CanvasRenderingContext2D, room: Room, w: WorldDef): void {
  const grad = ctx.createLinearGradient(0, 0, 0, ROOM_H);
  grad.addColorStop(0, w.palette.solid);
  grad.addColorStop(1, shade(w.palette.solid, -0.35));
  ctx.fillStyle = grad;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (room.grid[y * COLS + x] === Tile.Solid) ctx.fillRect(x * TILE - 0.02, y * TILE - 0.02, TILE + 0.04, TILE + 0.04);
    }
  }
  // Détails : boulons, joints et arêtes éclairées.
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (room.grid[y * COLS + x] !== Tile.Solid) continue;
      const px = x * TILE;
      const py = y * TILE;
      const r = hash(x, y);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      if ((x + y) % 2 === 0) ctx.fillRect(px, py + TILE - 0.4, TILE, 0.4);
      if (r > 0.82) {
        ctx.fillStyle = 'rgba(255,230,180,0.10)';
        ctx.beginPath();
        ctx.arc(px + 2 + r * 4, py + 2 + (1 - r) * 4, 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      const top = !isSolid(room, x, y - 1);
      const bottom = !isSolid(room, x, y + 1);
      const left = !isSolid(room, x - 1, y);
      const right = !isSolid(room, x + 1, y);
      if (top) {
        ctx.fillStyle = w.palette.solidEdge;
        ctx.fillRect(px, py, TILE, 1.1);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(px, py, TILE, 0.35);
        if (r > 0.5) {
          ctx.fillStyle = shade(w.palette.solidEdge, -0.3);
          ctx.beginPath();
          ctx.arc(px + 4, py + 2.6, 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (bottom) {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(px, py + TILE - 1, TILE, 1);
      }
      if (left) {
        ctx.fillStyle = shade(w.palette.solidEdge, -0.45);
        ctx.fillRect(px, py, 0.7, TILE);
      }
      if (right) {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(px + TILE - 0.7, py, 0.7, TILE);
      }
    }
  }
}

function drawSpike(ctx: CanvasRenderingContext2D, t: Tile, x: number, y: number, accent: string): void {
  const px = x * TILE;
  const py = y * TILE;
  ctx.save();
  ctx.translate(px + 4, py + 4);
  const rot = t === Tile.SpikeUp ? 0 : t === Tile.SpikeDown ? Math.PI : t === Tile.SpikeLeft ? -Math.PI / 2 : Math.PI / 2;
  ctx.rotate(rot);
  const g = ctx.createLinearGradient(0, 4, 0, -1);
  g.addColorStop(0, '#3b3442');
  g.addColorStop(0.6, '#c9c2d6');
  g.addColorStop(1, accent);
  ctx.fillStyle = g;
  ctx.beginPath();
  for (const ox of [-2, 2]) {
    ctx.moveTo(ox - 2, 4);
    ctx.lineTo(ox, -0.5);
    ctx.lineTo(ox + 2, 4);
  }
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(-4, 3.3, 8, 0.7);
  ctx.restore();
}

function drawOneWay(ctx: CanvasRenderingContext2D, x: number, y: number, edge: string): void {
  const px = x * TILE;
  const py = y * TILE;
  ctx.fillStyle = shade(edge, -0.35);
  ctx.fillRect(px, py, TILE, 2.2);
  ctx.fillStyle = edge;
  ctx.fillRect(px, py, TILE, 0.8);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(px + 1, py + 2.2, 0.8, 1.6);
  ctx.fillRect(px + 6.2, py + 2.2, 0.8, 1.6);
}

/**
 * Bloc d'Ambre ou d'Azur. La couleur n'est jamais seule à dire lequel : l'Ambre porte une barre
 * en biais, l'Azur un anneau (visible aussi en pointillés, quand le bloc est absent).
 */
function drawPhaseBlock(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, on: boolean, motif: 'barre' | 'anneau'): void {
  const px = x * TILE;
  const py = y * TILE;
  if (on) {
    ctx.fillStyle = shade(color, -0.35);
    ctx.fillRect(px, py, TILE, TILE);
    const g = ctx.createLinearGradient(px, py, px, py + TILE);
    g.addColorStop(0, shade(color, 0.25));
    g.addColorStop(1, color);
    ctx.fillStyle = g;
    ctx.fillRect(px + 0.6, py + 0.6, TILE - 1.2, TILE - 1.2);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(px + 1.2, py + 1.2, TILE - 2.4, 0.6);
    ctx.strokeStyle = motif === 'barre' ? 'rgba(255,255,255,0.25)' : 'rgba(16,20,42,0.55)';
    ctx.lineWidth = motif === 'barre' ? 0.4 : 0.7;
    ctx.beginPath();
    if (motif === 'barre') {
      ctx.moveTo(px + 2, py + 6);
      ctx.lineTo(px + 6, py + 2);
    } else ctx.arc(px + 4, py + 4.2, 1.7, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = hexA(color, 0.07);
    ctx.fillRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    ctx.strokeStyle = hexA(color, 0.42);
    ctx.lineWidth = 0.45;
    ctx.setLineDash([1.2, 1]);
    ctx.strokeRect(px + 0.9, py + 0.9, TILE - 1.8, TILE - 1.8);
    ctx.setLineDash([]);
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    if (motif === 'barre') {
      ctx.moveTo(px + 2.6, py + 5.4);
      ctx.lineTo(px + 5.4, py + 2.6);
    } else ctx.arc(px + 4, py + 4, 1.4, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function buildLayers(room: Room, world: WorldDef, px: number): TileLayers {
  const [statik, s] = layer(px);
  drawSolid(s, room, world);
  const [amberOn, a1] = layer(px);
  const [amberOff, a0] = layer(px);
  const [azureOn, z1] = layer(px);
  const [azureOff, z0] = layer(px);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const t = room.grid[y * COLS + x] as Tile;
      if (t >= Tile.SpikeUp && t <= Tile.SpikeRight) drawSpike(s, t, x, y, world.palette.accent);
      else if (t === Tile.OneWay) drawOneWay(s, x, y, world.palette.solidEdge);
      else if (t === Tile.Amber) {
        drawPhaseBlock(a1, x, y, AMBER, true, 'barre');
        drawPhaseBlock(a0, x, y, AMBER, false, 'barre');
      } else if (t === Tile.Azure) {
        drawPhaseBlock(z1, x, y, AZURE, true, 'anneau');
        drawPhaseBlock(z0, x, y, AZURE, false, 'anneau');
      }
    }
  }
  return { statik, amberOn, amberOff, azureOn, azureOff, px };
}

/** Éclaircit (k > 0) ou assombrit (k < 0) une couleur #rrggbb. */
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number): number => Math.round(k >= 0 ? c + (255 - c) * k : c * (1 + k));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `rgb(${r},${g},${b})`;
}

export function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
