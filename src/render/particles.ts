/** Réserve de particules à taille fixe (aucune allocation pendant le jeu). */
export const enum PKind {
  Dust = 0,
  Spark = 1,
  Bolt = 2,
  Glow = 3,
  Streak = 4,
}

const MAX = 420;

export class Particles {
  readonly x = new Float32Array(MAX);
  readonly y = new Float32Array(MAX);
  readonly vx = new Float32Array(MAX);
  readonly vy = new Float32Array(MAX);
  readonly life = new Float32Array(MAX);
  readonly max = new Float32Array(MAX);
  readonly size = new Float32Array(MAX);
  readonly grav = new Float32Array(MAX);
  readonly kind = new Uint8Array(MAX);
  readonly color: string[] = new Array<string>(MAX).fill('#fff');
  private next = 0;
  /** Facteur de densité (qualité « éco » = moins de particules). */
  density = 1;

  spawn(kind: PKind, x: number, y: number, vx: number, vy: number, life: number, size: number, color: string, grav = 0): void {
    if (this.density < 1 && Math.random() > this.density) return;
    const i = this.next;
    this.next = (this.next + 1) % MAX;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.life[i] = life;
    this.max[i] = life;
    this.size[i] = size;
    this.grav[i] = grav;
    this.kind[i] = kind;
    this.color[i] = color;
  }

  burst(kind: PKind, x: number, y: number, n: number, speed: number, life: number, size: number, color: string, grav = 0): void {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.6);
      this.spawn(kind, x, y, Math.cos(a) * v, Math.sin(a) * v, life * (0.6 + Math.random() * 0.6), size, color, grav);
    }
  }

  update(): void {
    for (let i = 0; i < MAX; i++) {
      if (this.life[i]! <= 0) continue;
      this.life[i]! -= 1;
      this.vy[i]! += this.grav[i]!;
      this.x[i]! += this.vx[i]!;
      this.y[i]! += this.vy[i]!;
      if (this.kind[i] === PKind.Dust) {
        this.vx[i]! *= 0.92;
        this.vy[i]! *= 0.92;
      }
    }
  }

  clear(): void {
    this.life.fill(0);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < MAX; i++) {
      const l = this.life[i]!;
      if (l <= 0) continue;
      const t = l / this.max[i]!;
      const x = this.x[i]!;
      const y = this.y[i]!;
      const s = this.size[i]!;
      ctx.globalAlpha = Math.min(1, t * 1.4);
      ctx.fillStyle = this.color[i]!;
      switch (this.kind[i]) {
        case PKind.Streak:
          ctx.fillRect(x, y, s * 4, 0.35);
          break;
        case PKind.Bolt:
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(l * 0.3);
          ctx.fillRect(-s / 2, -s / 2, s, s);
          ctx.restore();
          break;
        case PKind.Glow:
          ctx.beginPath();
          ctx.arc(x, y, s * (0.5 + t * 0.5), 0, Math.PI * 2);
          ctx.fill();
          break;
        default:
          ctx.fillRect(x - s / 2, y - s / 2, s * t + 0.2, s * t + 0.2);
      }
    }
    ctx.globalAlpha = 1;
  }
}
