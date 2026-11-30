import { IN_DOWN, IN_JUMP, IN_LEFT, IN_RIGHT, IN_SWAP } from '../core/types';
import type { InputMask } from '../core/types';

const KEYS: Record<string, InputMask> = {
  ArrowLeft: IN_LEFT,
  KeyA: IN_LEFT,
  KeyQ: IN_LEFT,
  ArrowRight: IN_RIGHT,
  KeyD: IN_RIGHT,
  ArrowDown: IN_DOWN,
  KeyS: IN_DOWN,
  Space: IN_JUMP,
  ArrowUp: IN_JUMP,
  KeyW: IN_JUMP,
  KeyZ: IN_JUMP,
  KeyC: IN_JUMP,
  KeyK: IN_JUMP,
  ShiftLeft: IN_SWAP,
  ShiftRight: IN_SWAP,
  KeyX: IN_SWAP,
  KeyJ: IN_SWAP,
  KeyE: IN_SWAP,
};

/**
 * Réunit clavier, manette et boutons tactiles en un masque d'entrée par image.
 * Les appuis très brefs (plus courts qu'une image) sont mémorisés pour ne jamais être perdus.
 */
export class InputHub {
  private keys = new Set<string>();
  private touch = 0;
  private latched = 0;
  /** Entrées injectées (démonstration / tests) : remplacent le joueur tant qu'elles existent. */
  private script: InputMask[] | null = null;
  private scriptPos = 0;
  private startHeld = false;
  /** Vrai après une validation de menu à la manette : la manette est ignorée jusqu'au relâchement. */
  private padHeld = false;
  /** Vrai quand un menu est à l'écran : les touches de jeu laissent alors le clavier aux boutons. */
  menuActive: () => boolean = () => false;
  onPause: (() => void) | null = null;
  onRestart: (() => void) | null = null;

  attach(target: Window): void {
    target.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        // Touche tenue : la répétition du clavier ne doit pas ouvrir puis refermer la pause en boucle.
        if (!e.repeat) this.onPause?.();
        return;
      }
      if (e.code === 'KeyR' && !e.repeat) {
        this.onRestart?.();
        return;
      }
      const m = KEYS[e.code];
      if (m === undefined || this.menuActive()) return;
      e.preventDefault();
      // Répétition d'une touche enfoncée avant l'ouverture de la salle (Espace tenu pour passer
      // l'introduction, flèche tenue dans un menu) : ignorée jusqu'au relâchement, pas de saut parasite.
      if (e.repeat && !this.keys.has(e.code)) return;
      this.keys.add(e.code);
      this.latched |= m;
    });
    target.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    target.addEventListener('blur', () => {
      this.keys.clear();
      this.touch = 0;
    });
  }

  /** Masque des boutons tactiles tenus (union de tous les doigts). Un appui bref est mémorisé. */
  setTouch(mask: InputMask): void {
    this.latched |= mask & ~this.touch;
    this.touch = mask;
  }

  pads(): readonly (Gamepad | null)[] {
    return typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
  }

  /**
   * Bouton Start de la manette : à appeler à chaque image affichée, même en pause (la simulation,
   * elle, ne lit plus les entrées quand le jeu est en pause). Ne réagit qu'à l'appui, pas au maintien :
   * tenir Start ne fait plus clignoter la pause.
   */
  pollStart(pads: readonly (Gamepad | null)[] = this.pads()): void {
    let held = false;
    for (let i = 0; i < pads.length; i++) if (pads[i]?.buttons[9]?.pressed) held = true;
    if (held && !this.startHeld) this.onPause?.();
    this.startHeld = held;
  }

  /**
   * Ignore la manette jusqu'à ce que tout soit relâché : le A qui valide « Reprendre » ou
   * « Suivante » ne doit pas devenir un saut dans la salle qui s'ouvre.
   */
  holdPad(): void {
    this.padHeld = true;
  }

  private gamepad(): InputMask {
    const pads = this.pads();
    let m = 0;
    let any = false;
    for (const p of pads) {
      if (!p) continue;
      for (const b of p.buttons) if (b.pressed) any = true;
      const ax = p.axes[0] ?? 0;
      const ay = p.axes[1] ?? 0;
      if (ax < -0.4 || p.buttons[14]?.pressed) m |= IN_LEFT;
      if (ax > 0.4 || p.buttons[15]?.pressed) m |= IN_RIGHT;
      if (ay > 0.6 || p.buttons[13]?.pressed) m |= IN_DOWN;
      if (p.buttons[0]?.pressed) m |= IN_JUMP;
      if (p.buttons[2]?.pressed || p.buttons[1]?.pressed || p.buttons[5]?.pressed || p.buttons[7]?.pressed) m |= IN_SWAP;
    }
    if (this.padHeld) {
      if (any || m) return 0;
      this.padHeld = false;
    }
    return m;
  }

  /** Masque de l'image en cours (à appeler une fois par pas de simulation). */
  sample(): InputMask {
    if (this.script) {
      const m = this.script[this.scriptPos++];
      if (m === undefined) {
        this.script = null;
        return 0;
      }
      return m;
    }
    let m = this.latched | this.touch | this.gamepad();
    for (const k of this.keys) m |= KEYS[k] ?? 0;
    this.latched = 0;
    return m;
  }

  /** Joue une suite d'entrées enregistrée à la place du joueur. */
  play(script: InputMask[]): void {
    this.script = script;
    this.scriptPos = 0;
  }

  get scripted(): boolean {
    return this.script !== null;
  }

  stopScript(): void {
    this.script = null;
  }

  reset(): void {
    this.keys.clear();
    this.touch = 0;
    this.latched = 0;
  }
}
