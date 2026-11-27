import { TILE } from '../data/room';
import { PHYS } from '../sim/physics';
import type { PlayerState } from '../sim/state';
import { image } from './assets';
import { hexA, shade } from './tiles';

/** Animation du héros, entretenue par le moteur de rendu (écrasement, inclinaison). */
export interface PlayerAnim {
  squashX: number;
  squashY: number;
  tilt: number;
  blink: number;
}

export const newAnim = (): PlayerAnim => ({ squashX: 1, squashY: 1, tilt: 0, blink: 0 });

export function updateAnim(a: PlayerAnim, p: PlayerState): void {
  a.squashX += (1 - a.squashX) * 0.2;
  a.squashY += (1 - a.squashY) * 0.2;
  const targetTilt = p.wallSlide !== 0 ? -p.wallSlide * 0.25 : p.vx * 0.12;
  a.tilt += (targetTilt - a.tilt) * 0.25;
  a.blink = a.blink > 0 ? a.blink - 1 : Math.random() < 0.006 ? 8 : 0;
}

/** Dessine Tic, pieds au bas de sa boîte de collision. */
export function drawPlayer(ctx: CanvasRenderingContext2D, p: PlayerState, a: PlayerAnim, time: number, alpha = 1, tint: string | null = null): void {
  const cx = p.x + PHYS.w / 2;
  const by = p.y + PHYS.h;
  const size = 11;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, by);
  ctx.rotate(a.tilt);
  const bob = p.grounded && Math.abs(p.vx) > 0.3 ? Math.abs(Math.sin(time * 0.35)) * 0.6 : 0;
  ctx.scale(p.facing * a.squashX, a.squashY);
  const img = image('tic.png');
  if (img) {
    const ratio = img.height / img.width;
    ctx.drawImage(img, -size / 2, -size * ratio - bob + 0.6, size, size * ratio);
  } else {
    ctx.fillStyle = '#d9a441';
    ctx.beginPath();
    ctx.arc(0, -4.5 - bob, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb547';
    ctx.beginPath();
    ctx.arc(1.6, -5.4 - bob, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (tint) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = tint;
    ctx.fillRect(-size, -size * 1.4, size * 2, size * 1.6);
  }
  ctx.restore();
}

export function gearPath(ctx: CanvasRenderingContext2D, r: number, teeth: number, rot: number): void {
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = rot + (i / (teeth * 2)) * Math.PI * 2;
    const a1 = rot + ((i + 1) / (teeth * 2)) * Math.PI * 2;
    const rr = i % 2 === 0 ? r : r * 0.75;
    ctx.lineTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
    ctx.lineTo(Math.cos(a1) * rr, Math.sin(a1) * rr);
  }
  ctx.closePath();
}

export function drawGear(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, scale = 1): void {
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 0.06) * 0.8);
  ctx.scale(scale, scale);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 8);
  glow.addColorStop(0, 'rgba(255,214,120,0.55)');
  glow.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-8, -8, 16, 16);
  gearPath(ctx, 3.4, 8, time * 0.03);
  const g = ctx.createLinearGradient(-3, -3, 3, 3);
  g.addColorStop(0, '#fff1b8');
  g.addColorStop(0.5, '#ffc94a');
  g.addColorStop(1, '#b8741c');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.fillStyle = '#7a4a12';
  ctx.beginPath();
  ctx.arc(0, 0, 1.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** La sortie : une petite horloge-porte dont les aiguilles tournent. */
export function drawExit(ctx: CanvasRenderingContext2D, e: { x: number; y: number; w: number; h: number }, time: number, accent: string, open: boolean): void {
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  ctx.save();
  const pulse = 0.75 + Math.sin(time * 0.08) * 0.25;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 16);
  glow.addColorStop(0, hexA(accent, 0.55 * pulse));
  glow.addColorStop(1, hexA(accent, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 16, cy - 16, 32, 32);
  // Arche
  ctx.fillStyle = '#2a2234';
  ctx.beginPath();
  ctx.moveTo(e.x - 1, e.y + e.h);
  ctx.lineTo(e.x - 1, e.y + 5);
  ctx.arc(cx, e.y + 5, e.w / 2 + 1, Math.PI, 0);
  ctx.lineTo(e.x + e.w + 1, e.y + e.h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e6b85c';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // Cadran
  ctx.fillStyle = open ? '#fff3d6' : '#cdbfa6';
  ctx.beginPath();
  ctx.arc(cx, e.y + 5.5, 3.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a2a1a';
  ctx.lineWidth = 0.45;
  ctx.beginPath();
  ctx.moveTo(cx, e.y + 5.5);
  ctx.lineTo(cx + Math.cos(time * 0.05) * 2.6, e.y + 5.5 + Math.sin(time * 0.05) * 2.6);
  ctx.moveTo(cx, e.y + 5.5);
  ctx.lineTo(cx + Math.cos(time * 0.004) * 1.8, e.y + 5.5 + Math.sin(time * 0.004) * 1.8);
  ctx.stroke();
  // Lueur de la porte
  ctx.fillStyle = hexA(accent, 0.35 + pulse * 0.25);
  ctx.fillRect(e.x + 1, e.y + 10, e.w - 2, e.h - 10);
  ctx.restore();
}

/** Fleur-ressort en cuivre ; `press` de 0 à 1 l'écrase. */
export function drawSpring(ctx: CanvasRenderingContext2D, tx: number, ty: number, press: number, accent: string): void {
  const x = tx * TILE + 4;
  const base = ty * TILE + TILE;
  const top = base - 4.6 + press * 2.2;
  ctx.strokeStyle = '#c98a4a';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) {
    const yy = base - ((base - top) * i) / 6;
    ctx.lineTo(x + (i % 2 === 0 ? -1.4 : 1.4), yy);
  }
  ctx.stroke();
  ctx.fillStyle = accent;
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.55;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * 2.2, top + Math.sin(a) * 1.4, 1.5, 0.8, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(x, top, 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(x - 3, base - 0.8, 6, 0.8);
}

export function drawMover(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, edge: string): void {
  const width = w * TILE;
  ctx.fillStyle = shade(edge, -0.55);
  ctx.fillRect(x, y, width, 3.2);
  ctx.fillStyle = edge;
  ctx.fillRect(x, y, width, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x + 0.5, y + 0.2, width - 1, 0.3);
  ctx.fillStyle = shade(edge, -0.25);
  for (let i = 0; i < w; i++) {
    ctx.beginPath();
    ctx.arc(x + i * TILE + 4, y + 2.1, 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Passerelle friable : fissures qui s'élargissent avant la rupture. */
export function drawCrumble(ctx: CanvasRenderingContext2D, tx: number, ty: number, timer: number, delay: number, edge: string): void {
  if (timer < 0) {
    if (timer > -12) {
      ctx.globalAlpha = (12 + timer) / 12;
    } else {
      ctx.strokeStyle = hexA('#ffffff', 0.12);
      ctx.lineWidth = 0.4;
      ctx.setLineDash([0.8, 0.8]);
      ctx.strokeRect(tx * TILE + 0.5, ty * TILE + 0.5, TILE - 1, TILE - 1);
      ctx.setLineDash([]);
      return;
    }
  }
  const shake = timer > 0 ? (Math.random() - 0.5) * (timer / delay) * 1.2 : 0;
  const x = tx * TILE + shake;
  const y = ty * TILE;
  ctx.fillStyle = '#6e4b3a';
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = edge;
  ctx.fillRect(x, y, TILE, 0.9);
  ctx.strokeStyle = 'rgba(30,10,5,0.7)';
  ctx.lineWidth = 0.45;
  ctx.beginPath();
  ctx.moveTo(x + 2, y + 1);
  ctx.lineTo(x + 3.5, y + 4);
  ctx.lineTo(x + 2.5, y + 7);
  ctx.moveTo(x + 6, y + 1);
  ctx.lineTo(x + 5, y + 5);
  if (timer > 0) {
    ctx.moveTo(x + 3.5, y + 4);
    ctx.lineTo(x + 6.5, y + 6);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}
