import type { MenuCommand, PadLike } from '../input/padmenu';
import { PadMenu } from '../input/padmenu';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

type Dir = 'up' | 'down' | 'left' | 'right';

/**
 * Élément le plus proche dans une direction (navigation spatiale, comme sur une console).
 * Un candidat doit être devant (son centre au-delà du centre de départ) ; on préfère le plus aligné :
 * l'écart perpendiculaire compte double. Renvoie -1 s'il n'y a rien dans cette direction.
 */
export function pickNext(boxes: readonly Box[], from: number, dir: Dir): number {
  const a = boxes[from];
  if (!a) return boxes.length ? 0 : -1;
  const ax = a.x + a.w / 2;
  const ay = a.y + a.h / 2;
  let best = -1;
  let bestScore = Number.POSITIVE_INFINITY;
  boxes.forEach((b, i) => {
    if (i === from) return;
    const dx = b.x + b.w / 2 - ax;
    const dy = b.y + b.h / 2 - ay;
    const along = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy;
    const across = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
    if (along <= 1) return;
    const score = along + across * 2;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

const ARROWS: Partial<Record<string, Dir>> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), [tabindex="0"]';

/**
 * Pilotage des menus à la manette (croix ou stick, A pour valider, B pour revenir) et aux flèches
 * du clavier. Le premier appui pose le curseur sur le choix principal de l'écran ; « revenir »
 * actionne l'élément marqué data-nav-back (bouton Retour, Reprendre, Fermer…).
 */
export class MenuNav {
  private pad = new PadMenu();
  private wasActive = false;
  /** Vrai quand le joueur navigue à la manette ou au clavier (faux dès qu'il touche l'écran). */
  private navigating = false;

  constructor(
    private root: () => HTMLElement,
    private active: () => boolean,
    private onActivate: () => void = () => undefined,
  ) {}

  attach(target: Window): void {
    target.addEventListener('pointerdown', () => (this.navigating = false), { passive: true });
    target.addEventListener('keydown', (e) => {
      if (!this.active()) return;
      const dir = ARROWS[e.code];
      if (dir) {
        // Un curseur de réglage garde ses flèches gauche/droite natives.
        if ((dir === 'left' || dir === 'right') && this.focused()?.matches('input[type=range]')) return;
        e.preventDefault();
        this.command(dir);
      } else if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) {
        // Un vrai bouton sélectionné garde son comportement natif. Sinon, Entrée valide le choix principal
        // de l'écran (Jouer, Reprendre…). Espace ne vaut que pour l'introduction (un grand bouton) : un saut
        // donné en fin de salle ne doit pas sauter l'écran de résultat.
        const f = this.focused();
        const intro = (f ?? this.root()).matches('[tabindex="0"]');
        if (f ? !intro : e.code === 'Space' && !intro) return;
        e.preventDefault();
        this.command('ok');
      }
    });
  }

  /** À appeler à chaque image : lit les manettes quand un menu est à l'écran. */
  poll(pads: readonly (PadLike | null)[], now: number): void {
    const active = this.active();
    if (active && !this.wasActive) this.pad.sync(pads);
    this.wasActive = active;
    if (!active) {
      // Retour au jeu : à la fin de la salle, aucun bouton ne sera présélectionné (Espace, la touche de saut,
      // l'actionnerait sinon). Le curseur réapparaît au premier appui sur la croix ou les flèches.
      this.navigating = false;
      return;
    }
    for (const c of this.pad.poll(pads, now)) this.command(c);
    if (this.navigating && !this.focused()) this.focus(this.fallback());
  }

  command(c: MenuCommand): void {
    this.navigating = true;
    if (c === 'back') {
      this.back();
      return;
    }
    const current = this.focused();
    if (c === 'ok') {
      const target = current ?? this.fallback();
      if (!target) return;
      this.focus(target);
      this.onActivate();
      target.click();
      return;
    }
    if (!current) {
      this.focus(this.fallback());
      return;
    }
    if ((c === 'left' || c === 'right') && current instanceof HTMLInputElement && current.type === 'range') {
      if (c === 'left') current.stepDown();
      else current.stepUp();
      current.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    const items = this.items();
    const i = pickNext(items.map(boxOf), items.indexOf(current), c);
    if (i >= 0) this.focus(items[i] ?? null);
  }

  /** Le joueur a ouvert un menu au clavier ou à la manette (Échap, Start) : le curseur s'y pose aussitôt. */
  engage(): void {
    this.navigating = true;
  }

  /** Actionne le bouton « revenir » de l'écran (s'il y en a un). */
  back(): boolean {
    const r = this.root();
    const b = r.matches('[data-nav-back]') ? r : r.querySelector<HTMLElement>('[data-nav-back]');
    if (!b) return false;
    this.onActivate();
    b.click();
    return true;
  }

  /** Éléments atteignables, l'écran lui-même compris (l'introduction est un seul grand bouton). */
  private items(): HTMLElement[] {
    const r = this.root();
    const all = [...r.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (r.matches(FOCUSABLE)) all.unshift(r);
    return all.filter((el) => el.offsetParent !== null || el.getClientRects().length > 0);
  }

  private focused(): HTMLElement | null {
    const el = document.activeElement;
    return el instanceof HTMLElement && el !== document.body && this.root().contains(el) ? el : null;
  }

  private fallback(): HTMLElement | null {
    const r = this.root();
    if (r.matches('[data-nav-default]')) return r;
    return r.querySelector<HTMLElement>('[data-nav-default]') ?? r.querySelector<HTMLElement>('.btn.primary') ?? this.items()[0] ?? null;
  }

  private focus(el: HTMLElement | null): void {
    if (!el) return;
    el.focus({ preventScroll: false, focusVisible: true } as FocusOptions);
    el.scrollIntoView?.({ block: 'nearest' });
  }
}

const boxOf = (el: HTMLElement): Box => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};
