import type { AudioEngine } from '../audio/audio';
import { decodeInputs } from '../bot/replay';
import type { InputMask } from '../core/types';
import type { Room } from '../data/room';
import { REPLAYS } from '../data/replays';
import type { WorldDef } from '../data/worlds';
import type { InputHub } from '../input/input';
import type { Renderer } from '../render/renderer';
import { createState } from '../sim/state';
import type { SimState } from '../sim/state';
import { step } from '../sim/step';

export interface SessionResult {
  frames: number;
  deaths: number;
  gear: boolean;
  assisted: boolean;
  jumps: number;
  swaps: number;
}

export interface SessionHooks {
  onFinish(r: SessionResult): void;
  onDeath?(): void;
  haptic?(ms: number): void;
}

const STEP_MS = 1000 / 60;
/** Images de célébration après la sortie, avant l'écran de résultat. */
const OUTRO = 55;

/** Une salle en cours : boucle à pas fixe, entrées, simulation, rendu et sons. */
export class Session {
  s: SimState;
  ghost: SimState | null = null;
  private ghostInputs: InputMask[] = [];
  private ghostPos = 0;
  private acc = 0;
  private outro = 0;
  private wonAt = 0;
  private finished = false;
  paused = false;
  /** Vitesse du jeu (mode Aide < 1). */
  speed = 1;
  /** Pas de simulation par image affichée (tests de bout en bout). */
  turbo = 1;
  jumps = 0;
  swaps = 0;
  /** Vrai dès qu'un pas a été joué sous 100 % depuis le début de la tentative. */
  private slowed = false;

  constructor(
    readonly room: Room,
    readonly world: WorldDef,
    private renderer: Renderer,
    private audio: AudioEngine,
    private input: InputHub,
    private hooks: SessionHooks,
  ) {
    this.s = createState(room);
    renderer.setRoom(room, world, this.s.phase);
  }

  /** Recommence la salle à zéro (chrono compris). */
  restart(): void {
    this.s = createState(this.room);
    this.renderer.setRoom(this.room, this.world, this.s.phase);
    this.outro = 0;
    this.finished = false;
    this.jumps = 0;
    this.swaps = 0;
    this.slowed = false;
    if (this.ghost) this.startGhost();
  }

  /** Démonstration : le fantôme du bot montre un chemin vers la sortie. */
  toggleGhost(): boolean {
    if (this.ghost) {
      this.ghost = null;
      return false;
    }
    return this.startGhost();
  }

  private startGhost(): boolean {
    const r = REPLAYS[this.room.id];
    if (!r) return false;
    this.ghostInputs = decodeInputs(r.gear ?? r.base);
    this.ghostPos = 0;
    this.ghost = createState(this.room);
    return true;
  }

  /**
   * Tentative aidée : jouée en partie sous 100 %. Repasser à 100 % juste avant la sortie
   * ne fait pas compter la salle pour les records (seul « Recommencer » efface l'aide).
   */
  get assisted(): boolean {
    return this.slowed || this.speed < 1;
  }

  private stepOnce(): void {
    const s = this.s;
    if (this.speed < 1) this.slowed = true;
    const mask = this.input.sample();
    step(this.room, s, mask);
    for (const ev of s.events) {
      this.renderer.onEvent(ev, s);
      this.audio.onEvent(ev);
      if (ev.type === 'jump' || ev.type === 'walljump') this.jumps++;
      else if (ev.type === 'swap') this.swaps++;
      else if (ev.type === 'death') {
        this.hooks.haptic?.(45);
        this.hooks.onDeath?.();
      } else if (ev.type === 'spring') this.hooks.haptic?.(12);
    }
    s.events.length = 0;
    if (this.ghost) {
      const g = this.ghost;
      if (this.ghostPos < this.ghostInputs.length) step(this.room, g, this.ghostInputs[this.ghostPos++] as number);
      else if (this.ghostPos++ > this.ghostInputs.length + 90) this.startGhost();
      g.events.length = 0;
    }
    this.renderer.tick(s);
    if (s.won && !this.finished) {
      // Chrono figé à l'image où Tic touche la sortie (celle qu'affiche le HUD), outro exclue.
      if (this.outro === 0) this.wonAt = s.total;
      this.outro++;
      if (this.outro >= OUTRO) {
        this.finished = true;
        this.hooks.onFinish({ frames: this.wonAt, deaths: s.deaths, gear: s.gear, assisted: this.assisted, jumps: this.jumps, swaps: this.swaps });
      }
    }
  }

  /** Avance selon le temps réel écoulé puis dessine. */
  frame(dtMs: number): void {
    if (!this.paused && !this.finished) {
      this.acc += Math.min(dtMs, 100) * this.speed;
      let steps = 0;
      // La pause peut tomber au milieu d'une image (manette) : on s'arrête aussitôt.
      while (this.acc >= STEP_MS && steps < 6 && !this.paused) {
        for (let k = 0; k < this.turbo && !this.finished && !this.paused; k++) this.stepOnce();
        this.acc -= STEP_MS;
        steps++;
      }
      if (steps === 6) this.acc = 0;
    }
    this.renderer.draw({ s: this.s, ghost: this.ghost });
  }
}
