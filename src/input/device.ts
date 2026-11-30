import type { PadLike } from './padmenu';

/** Ce que le joueur a touché en dernier : décide quelles indications de commandes afficher. */
export type Device = 'clavier' | 'manette' | 'tactile';

/** Inclinaison du stick au-delà de laquelle on considère que le joueur s'en sert (pas une dérive). */
export const STICK_DEADZONE = 0.5;

/** Vrai si un bouton est appuyé ou un stick nettement incliné (sans rien allouer : appelé à chaque image). */
export function padActive(pads: readonly (PadLike | null)[]): boolean {
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (!p) continue;
    const b = p.buttons;
    for (let k = 0; k < b.length; k++) if (b[k]?.pressed) return true;
    const a = p.axes;
    for (let k = 0; k < a.length; k++) if (Math.abs(a[k] ?? 0) > STICK_DEADZONE) return true;
  }
  return false;
}

/**
 * Suit le dernier moyen de jeu utilisé (clavier ou souris, manette, écran tactile).
 * N'appelle `onChange` que lorsqu'il change : l'interface bascule ses indications (Entrée / Ⓐ / doigt)
 * sans rien réécrire à chaque image.
 */
export class DeviceTracker {
  private dev: Device;

  constructor(initial: Device, private onChange: (d: Device) => void = () => undefined) {
    this.dev = initial;
  }

  get current(): Device {
    return this.dev;
  }

  set(d: Device): void {
    if (d === this.dev) return;
    this.dev = d;
    this.onChange(d);
  }

  /** Une touche du clavier. */
  key(): void {
    this.set('clavier');
  }

  /** Un pointeur : le doigt (ou le stylet) passe en tactile, la souris compte comme l'ordinateur. */
  pointer(type: string): void {
    this.set(type === 'mouse' ? 'clavier' : 'tactile');
  }

  /** À appeler à chaque image avec les manettes branchées. */
  pads(pads: readonly (PadLike | null)[]): void {
    if (this.dev !== 'manette' && padActive(pads)) this.set('manette');
  }

  attach(target: Window): void {
    target.addEventListener('keydown', () => this.key(), { passive: true });
    // Appliqué après le relâchement (et le clic qui suit) : changer les indications fait bouger la mise en page,
    // et un bouton qui se déplace entre l'appui et le relâchement ne reçoit pas son clic.
    target.addEventListener('pointerup', (e) => {
      const type = e.pointerType;
      setTimeout(() => this.pointer(type), 0);
    }, { passive: true });
  }
}
