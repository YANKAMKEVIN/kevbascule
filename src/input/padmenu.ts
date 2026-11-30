/** Direction ou action de navigation dans les menus. */
export type MenuCommand = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back';

/** Ce qu'il faut d'une manette pour naviguer (sous-ensemble de l'API Gamepad, facile à simuler). */
export interface PadLike {
  readonly axes: readonly number[];
  readonly buttons: readonly { readonly pressed: boolean }[];
}

/** Délai avant la répétition d'une direction tenue, puis intervalle entre deux répétitions (ms). */
export const REPEAT_DELAY = 380;
export const REPEAT_EVERY = 130;
/** Au-delà de cet écart entre deux lectures (image figée, page ralentie), le temps passé ne compte pas comme un maintien. */
export const STALL_MS = 100;

const DIRS: readonly MenuCommand[] = ['up', 'down', 'left', 'right'];

/** Commandes tenues sur l'ensemble des manettes branchées (croix, stick gauche, A, B). */
export function heldCommands(pads: readonly (PadLike | null)[]): Set<MenuCommand> {
  const held = new Set<MenuCommand>();
  for (const p of pads) {
    if (!p) continue;
    const ax = p.axes[0] ?? 0;
    const ay = p.axes[1] ?? 0;
    const b = (i: number): boolean => p.buttons[i]?.pressed === true;
    if (ay < -0.5 || b(12)) held.add('up');
    if (ay > 0.5 || b(13)) held.add('down');
    if (ax < -0.5 || b(14)) held.add('left');
    if (ax > 0.5 || b(15)) held.add('right');
    if (b(0)) held.add('ok');
    if (b(1)) held.add('back');
  }
  return held;
}

/**
 * Transforme l'état des manettes, lu à chaque image, en commandes de menu :
 * A et B ne réagissent qu'à l'appui ; une direction tenue se répète (comme une touche de clavier).
 */
export class PadMenu {
  private prev = new Set<MenuCommand>();
  private dir: MenuCommand | null = null;
  private nextRepeat = 0;
  private lastPoll = Number.NEGATIVE_INFINITY;

  poll(pads: readonly (PadLike | null)[], now: number): MenuCommand[] {
    const held = heldCommands(pads);
    const out: MenuCommand[] = [];
    // Une image figée pendant un appui bref ne doit pas le transformer en appui tenu (déplacement en double) :
    // seul le temps où le jeu a vraiment vu la direction tenue compte pour la répétition.
    const gap = now - this.lastPoll;
    this.lastPoll = now;
    if (gap > STALL_MS && Number.isFinite(gap)) this.nextRepeat += gap;
    for (const c of ['ok', 'back'] as const) if (held.has(c) && !this.prev.has(c)) out.push(c);
    const dir = DIRS.find((d) => held.has(d)) ?? null;
    if (dir !== this.dir) {
      this.dir = dir;
      if (dir) {
        out.push(dir);
        this.nextRepeat = now + REPEAT_DELAY;
      }
    } else if (dir && now >= this.nextRepeat) {
      out.push(dir);
      this.nextRepeat = now + REPEAT_EVERY;
    }
    this.prev = held;
    return out;
  }

  /** Oublie l'état précédent (ex. en revenant d'une partie : un bouton déjà tenu ne compte pas). */
  sync(pads: readonly (PadLike | null)[]): void {
    this.prev = heldCommands(pads);
    this.dir = DIRS.find((d) => this.prev.has(d)) ?? null;
    this.nextRepeat = Number.POSITIVE_INFINITY;
    this.lastPoll = Number.NEGATIVE_INFINITY;
  }
}
