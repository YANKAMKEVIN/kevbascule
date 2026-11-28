import type { InputMask } from '../core/types';

/** Bouton tactile sous un point de l'écran (null si le doigt est hors des boutons). */
export interface PadHit {
  mask: InputMask;
  key: string;
}

/**
 * Suivi multi-doigts des boutons tactiles.
 *
 * Chaque doigt (pointerId) appuie sur le bouton qui se trouve sous lui, et le suit quand il glisse :
 * passer le pouce de « gauche » à « droite » sans le lever change de direction, comme sur une
 * vraie croix directionnelle. Le masque transmis est l'union des boutons tenus par tous les doigts.
 */
export class TouchPads {
  private fingers = new Map<number, PadHit>();
  private mask = 0;

  constructor(
    private resolve: (x: number, y: number) => PadHit | null,
    private emit: (mask: InputMask, pressed: ReadonlySet<string>) => void,
  ) {}

  down(id: number, x: number, y: number): boolean {
    const hit = this.resolve(x, y);
    if (!hit) return false;
    this.fingers.set(id, hit);
    this.flush();
    return true;
  }

  move(id: number, x: number, y: number): void {
    if (!this.fingers.has(id)) return;
    const hit = this.resolve(x, y);
    const prev = this.fingers.get(id);
    if (hit?.key === prev?.key) return;
    // Hors des boutons, le doigt reste suivi mais n'appuie plus sur rien.
    this.fingers.set(id, hit ?? { mask: 0, key: '' });
    this.flush();
  }

  up(id: number): void {
    if (this.fingers.delete(id)) this.flush();
  }

  /** Tout relâcher (onglet caché, perte de focus). */
  clear(): void {
    if (this.fingers.size === 0) return;
    this.fingers.clear();
    this.flush();
  }

  get current(): InputMask {
    return this.mask;
  }

  private flush(): void {
    let m = 0;
    const keys = new Set<string>();
    for (const f of this.fingers.values()) {
      m |= f.mask;
      if (f.key) keys.add(f.key);
    }
    this.mask = m;
    this.emit(m, keys);
  }
}
