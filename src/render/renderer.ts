import { Tile } from '../core/types';
import { COLS, ROOM_H, ROOM_W, ROWS, TILE } from '../data/room';
import type { Room } from '../data/room';
import type { WorldDef } from '../data/worlds';
import { moverPos } from '../sim/collide';
import { PHYS } from '../sim/physics';
import type { SimEvent, SimState } from '../sim/state';
import { image } from './assets';
import { Particles, PKind } from './particles';
import { drawCrumble, drawExit, drawGear, drawMover, drawPlayer, drawSpring, newAnim, updateAnim } from './sprites';
import type { PlayerAnim } from './sprites';
import { AMBER, AZURE, buildLayers, hexA } from './tiles';
import type { TileLayers } from './tiles';
import { computeLayout } from './view';
import type { Layout } from './view';

const TINT_AMBER = hexA(AMBER, 0.05);
const TINT_AZURE = hexA(AZURE, 0.05);

export interface DrawInput {
  s: SimState;
  ghost: SimState | null;
}

interface Ring {
  x: number;
  y: number;
  t: number;
  color: string;
}

/** Rendu Canvas 2D de la salle : décor peint, tuiles précalculées, héros, particules, effets. */
export class Renderer {
  private ctx: CanvasRenderingContext2D;
  layout: Layout = { x: 0, y: 0, w: 1, h: 1, scale: 1, portrait: false };
  private dpr = 1;
  private layers: TileLayers | null = null;
  private room: Room | null = null;
  private world: WorldDef | null = null;
  private readonly fx = new Particles();
  private anim: PlayerAnim = newAnim();
  private ghostAnim: PlayerAnim = newAnim();
  private time = 0;
  private shakeAmt = 0;
  private flash = 0;
  private flashColor = AMBER;
  private rings: Ring[] = [];
  private blend = 0;
  private springs = new Map<number, number>();
  /** Couleur des poussières d'ambiance, calculée une fois par salle. */
  private moteColor = hexA(AMBER, 0.35);
  shakeEnabled = true;
  quality: 'haute' | 'eco' = 'haute';

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
  }

  resize(vw: number, vh: number, touch: boolean): Layout {
    this.dpr = Math.min(window.devicePixelRatio || 1, this.quality === 'eco' ? 1.25 : 2);
    this.canvas.width = Math.round(vw * this.dpr);
    this.canvas.height = Math.round(vh * this.dpr);
    this.canvas.style.width = `${vw}px`;
    this.canvas.style.height = `${vh}px`;
    this.layout = computeLayout(vw, vh, touch);
    this.fx.density = this.quality === 'eco' ? 0.5 : 1;
    this.layers = null;
    return this.layout;
  }

  setRoom(room: Room, world: WorldDef, phase: number): void {
    this.room = room;
    this.world = world;
    this.moteColor = hexA(world.palette.accent, 0.35);
    this.layers = null;
    this.fx.clear();
    this.rings = [];
    this.springs.clear();
    this.blend = phase;
    this.anim = newAnim();
  }

  private ensureLayers(): TileLayers | null {
    if (!this.room || !this.world) return null;
    const px = this.layout.scale * this.dpr;
    if (!this.layers || Math.abs(this.layers.px - px) > 0.01) this.layers = buildLayers(this.room, this.world, px);
    return this.layers;
  }

  onEvent(ev: SimEvent, s: SimState): void {
    const fx = this.fx;
    const accent = this.world?.palette.accent ?? AMBER;
    switch (ev.type) {
      case 'jump':
        this.anim.squashX = 0.7;
        this.anim.squashY = 1.35;
        for (let i = 0; i < 6; i++) fx.spawn(PKind.Dust, ev.x + (Math.random() - 0.5) * 4, ev.y, (Math.random() - 0.5) * 0.8, -Math.random() * 0.3, 18, 1.2, 'rgba(230,220,200,0.8)');
        break;
      case 'walljump':
        this.anim.squashX = 0.75;
        this.anim.squashY = 1.3;
        for (let i = 0; i < 7; i++) fx.spawn(PKind.Dust, ev.x, ev.y + (Math.random() - 0.5) * 5, ev.dir * Math.random() * 0.9, (Math.random() - 0.5) * 0.6, 18, 1.2, 'rgba(230,220,200,0.8)');
        break;
      case 'land': {
        const k = Math.min(1, ev.speed / PHYS.maxFall);
        this.anim.squashX = 1 + 0.4 * k;
        this.anim.squashY = 1 - 0.35 * k;
        for (let i = 0; i < 4 + k * 6; i++) fx.spawn(PKind.Dust, ev.x + (Math.random() - 0.5) * 5, ev.y, (Math.random() - 0.5) * 1.4 * k, -Math.random() * 0.25, 20, 1.3, 'rgba(230,220,200,0.7)');
        if (k > 0.8) this.shake(1.2);
        break;
      }
      case 'swap':
      case 'tick': {
        const color = ev.phase === 0 ? AMBER : AZURE;
        this.flash = 1;
        this.flashColor = color;
        const p = s.player;
        this.rings.push({ x: p.x + PHYS.w / 2, y: p.y + PHYS.h / 2, t: 0, color });
        break;
      }
      case 'swapDenied':
        this.shake(0.8);
        fx.burst(PKind.Spark, s.player.x + 3, s.player.y + 3, 6, 0.8, 12, 0.8, '#ff6b6b');
        break;
      case 'spring':
        this.springs.set(Math.floor(ev.x / TILE) + Math.floor(ev.y / TILE) * COLS, 1);
        this.anim.squashX = 0.6;
        this.anim.squashY = 1.5;
        fx.burst(PKind.Glow, ev.x, ev.y, 8, 1.2, 20, 0.9, accent);
        this.shake(0.8);
        break;
      case 'crumble':
        for (let i = 0; i < 5; i++) fx.spawn(PKind.Bolt, ev.tx * TILE + Math.random() * 8, ev.ty * TILE + 1, (Math.random() - 0.5) * 0.4, 0.2, 30, 0.9, '#8a5a40', 0.05);
        break;
      case 'death':
        this.shake(5);
        this.flash = 0.8;
        this.flashColor = '#ffffff';
        fx.burst(PKind.Bolt, ev.x, ev.y, 18, 2.4, 40, 1.4, '#d9a441', 0.08);
        fx.burst(PKind.Bolt, ev.x, ev.y, 10, 2.0, 36, 1.0, '#8a5a2a', 0.08);
        fx.burst(PKind.Glow, ev.x, ev.y, 10, 1.5, 22, 1.4, '#ffe2a0');
        break;
      case 'respawn': {
        const p = s.player;
        fx.burst(PKind.Glow, p.x + 3, p.y + 4, 14, 1.2, 22, 1.1, accent);
        this.anim = newAnim();
        this.anim.squashY = 1.4;
        this.anim.squashX = 0.7;
        break;
      }
      case 'gear':
        fx.burst(PKind.Glow, ev.x, ev.y, 18, 1.6, 30, 1.1, '#ffd56b');
        fx.burst(PKind.Spark, ev.x, ev.y, 10, 2.2, 20, 0.8, '#fff3c4');
        break;
      case 'won': {
        const p = s.player;
        fx.burst(PKind.Glow, p.x + 3, p.y + 3, 30, 2.2, 40, 1.4, accent);
        fx.burst(PKind.Spark, p.x + 3, p.y + 3, 20, 3, 30, 0.9, '#fff3c4');
        break;
      }
    }
  }

  shake(amount: number): void {
    if (this.shakeEnabled) this.shakeAmt = Math.max(this.shakeAmt, amount);
  }

  /** Avance les animations purement visuelles d'une image. */
  tick(s: SimState): void {
    this.time++;
    this.fx.update();
    updateAnim(this.anim, s.player);
    this.shakeAmt *= 0.86;
    this.flash *= 0.88;
    this.blend += (s.phase - this.blend) * 0.3;
    // Compactage sur place (aucun tableau alloué par image).
    let n = 0;
    for (const r of this.rings) if (++r.t < 30) this.rings[n++] = r;
    this.rings.length = n;
    for (const [k, v] of this.springs) {
      if (v < 0.02) this.springs.delete(k);
      else this.springs.set(k, v * 0.82);
    }
    const room = this.room;
    if (room && this.quality === 'haute') {
      for (const z of room.winds) {
        if (Math.random() < z.w * z.h * 0.012) {
          this.fx.spawn(PKind.Streak, (z.x + Math.random() * z.w) * TILE, (z.y + Math.random() * z.h) * TILE, z.fx * 3 + (z.fy !== 0 ? 0 : 0.2), z.fy * 9, 26, 1, 'rgba(160,255,240,0.55)');
        }
      }
      if (Math.random() < 0.15) this.fx.spawn(PKind.Dust, Math.random() * ROOM_W, ROOM_H + 2, (Math.random() - 0.5) * 0.1, -0.15 - Math.random() * 0.2, 400, 0.7, this.moteColor);
    }
    if (s.player.wallSlide !== 0 && s.dead === 0 && this.time % 3 === 0) {
      const p = s.player;
      this.fx.spawn(PKind.Spark, p.x + (p.wallSlide > 0 ? PHYS.w : 0), p.y + PHYS.h - 1, -p.wallSlide * 0.3, -0.2, 12, 0.7, '#ffd27a');
    }
  }

  private drawBackground(ctx: CanvasRenderingContext2D, vw: number, vh: number, s: SimState): void {
    const w = this.world;
    const art = w ? image(`${w.art}.webp`) : null;
    if (art) {
      const scale = Math.max(vw / art.width, vh / art.height) * 1.06;
      const dw = art.width * scale;
      const dh = art.height * scale;
      const px = ((s.player.x / ROOM_W) - 0.5) * -0.02 * vw;
      ctx.drawImage(art, (vw - dw) / 2 + px, (vh - dh) / 2, dw, dh);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, vh);
      g.addColorStop(0, w?.palette.sky[0] ?? '#111');
      g.addColorStop(1, w?.palette.sky[1] ?? '#222');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, vw, vh);
    }
    ctx.fillStyle = 'rgba(8,10,22,0.5)';
    ctx.fillRect(0, 0, vw, vh);
    const L = this.layout;
    ctx.fillStyle = 'rgba(8,10,22,0.25)';
    ctx.fillRect(0, 0, vw, L.y);
    ctx.fillRect(0, L.y + L.h, vw, vh - L.y - L.h);
  }

  draw(input: DrawInput): void {
    const ctx = this.ctx;
    const room = this.room;
    if (!room || !this.world) return;
    const { s } = input;
    const vw = this.canvas.width / this.dpr;
    const vh = this.canvas.height / this.dpr;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.drawBackground(ctx, vw, vh, s);
    const L = this.layout;
    const sx = (Math.random() - 0.5) * this.shakeAmt * L.scale;
    const sy = (Math.random() - 0.5) * this.shakeAmt * L.scale;
    ctx.save();
    ctx.translate(L.x + sx, L.y + sy);
    // Teinte de phase sur la salle.
    ctx.fillStyle = this.blend < 0.5 ? TINT_AMBER : TINT_AZURE;
    ctx.fillRect(0, 0, L.w, L.h);
    const layers = this.ensureLayers();
    if (layers) {
      const k = Math.min(1, Math.max(0, this.blend));
      const dw = L.w;
      const dh = L.h;
      ctx.globalAlpha = 1 - k;
      ctx.drawImage(layers.amberOn, 0, 0, dw, dh);
      ctx.drawImage(layers.azureOff, 0, 0, dw, dh);
      ctx.globalAlpha = k;
      ctx.drawImage(layers.amberOff, 0, 0, dw, dh);
      ctx.drawImage(layers.azureOn, 0, 0, dw, dh);
      this.drawMetronomeHint(ctx, room, s, layers, dw, dh);
      ctx.globalAlpha = 1;
      ctx.drawImage(layers.statik, 0, 0, dw, dh);
    }
    ctx.scale(L.scale, L.scale);
    this.drawDynamic(ctx, room, s);
    if (input.ghost && input.ghost.dead === 0) drawPlayer(ctx, input.ghost.player, this.ghostAnim, this.time, 0.45, 'rgba(120,220,255,0.6)');
    if (s.dead === 0 && !s.won) drawPlayer(ctx, s.player, this.anim, this.time);
    if (s.gear && s.dead === 0) {
      const p = s.player;
      const a = this.time * 0.08;
      drawGear(ctx, p.x + 3 + Math.cos(a) * 7, p.y + 2 + Math.sin(a) * 3, this.time, 0.55);
    }
    this.fx.draw(ctx);
    for (const r of this.rings) {
      ctx.strokeStyle = hexA(r.color === AMBER ? AMBER : AZURE, (1 - r.t / 30) * 0.8);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 4 + r.t * 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    if (this.flash > 0.02) {
      ctx.fillStyle = this.flashColor === '#ffffff' ? `rgba(255,240,220,${this.flash * 0.25})` : hexA(this.flashColor, this.flash * 0.16);
      ctx.fillRect(L.x, L.y, L.w, L.h);
    }
    this.drawFrame(ctx, L);
  }

  private drawMetronomeHint(ctx: CanvasRenderingContext2D, room: Room, s: SimState, layers: TileLayers, dw: number, dh: number): void {
    if (!room.metronome) return;
    const left = room.metronome - (s.frame % room.metronome);
    if (left > 36 || s.dead > 0) return;
    const on = Math.floor(left / 6) % 2 === 0;
    if (!on) return;
    ctx.globalAlpha = 0.35;
    ctx.drawImage(s.phase === 0 ? layers.azureOn : layers.amberOn, 0, 0, dw, dh);
  }

  private drawDynamic(ctx: CanvasRenderingContext2D, room: Room, s: SimState): void {
    const w = this.world as WorldDef;
    drawExit(ctx, room.exit, this.time, w.palette.accent, !room.gear || s.gear);
    if (room.gear && !s.gear) drawGear(ctx, room.gear.x + 3, room.gear.y + 3, this.time);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const t = room.grid[y * COLS + x];
        if (t === Tile.Spring) drawSpring(ctx, x, y, this.springs.get(y * COLS + x) ?? 0, w.palette.accent);
        else if (t === Tile.Crumble) {
          const i = room.crumbleIndex[y * COLS + x] as number;
          drawCrumble(ctx, x, y, s.crumbles[i] ?? 0, PHYS.crumbleDelay, w.palette.solidEdge);
        }
      }
    }
    for (const m of room.movers) {
      const p = moverPos(m, s.frame);
      drawMover(ctx, p.x, p.y, m.w, w.palette.solidEdge);
    }
    for (const z of room.winds) {
      ctx.fillStyle = 'rgba(120,255,235,0.05)';
      ctx.fillRect(z.x * TILE, z.y * TILE, z.w * TILE, z.h * TILE);
    }
  }

  private drawFrame(ctx: CanvasRenderingContext2D, L: Layout): void {
    ctx.strokeStyle = 'rgba(255,225,170,0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(L.x - 0.5, L.y - 0.5, L.w + 1, L.h + 1);
  }
}
