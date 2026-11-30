import { h } from './dom';

type Child = Node | string | null;

/**
 * Indication qui dépend du moyen de jeu. Les trois variantes sont dans la page ; seule celle du moyen
 * utilisé en dernier est visible (attribut data-device sur #app, voir styles.css). Changer de moyen
 * ne réécrit donc rien dans le DOM.
 */
export function byDevice(touch: Child | Child[], key: Child | Child[], pad: Child | Child[]): HTMLSpanElement {
  const part = (cls: string, c: Child | Child[]): HTMLSpanElement => h('span', { class: cls }, ...(Array.isArray(c) ? c : [c]));
  return h('span.by-device', {}, part('for-touch', touch), part('for-key', key), part('for-pad', pad));
}

/** Bouton de manette (A, B, X, RB, Start…) ou touche du clavier, dessiné comme sur l'appareil. */
export function glyph(label: string, kind: 'a' | 'b' | 'x' | 'y' | 'pill' | 'key' = 'key', title?: string): HTMLElement {
  return h('kbd', { class: `glyph g-${kind}`, title, 'aria-label': title }, label);
}

const A = (): HTMLElement => glyph('A', 'a', 'bouton A');
const B = (): HTMLElement => glyph('B', 'b', 'bouton B');
const X = (): HTMLElement => glyph('X', 'x', 'bouton X');
const RB = (): HTMLElement => glyph('RB', 'pill', 'gâchette RB');
const START = (): HTMLElement => glyph('Start', 'pill', 'bouton Start');
const CROSS = (): HTMLElement => glyph('✚', 'pill', 'croix directionnelle');
const key = (k: string, title?: string): HTMLElement => glyph(k, 'key', title);

/** Commandes de base, rappelées à l'écran titre (premier lancement) et en pause. */
export function controlsLine(): HTMLSpanElement {
  return byDevice(
    'Boutons à l’écran : courir, sauter, basculer',
    [key('←'), key('→'), ' ou ZQSD · ', key('Espace'), ' sauter · ', key('Maj'), ' ou ', key('X'), ' basculer · ', key('Échap'), ' pause'],
    [CROSS(), ' ou stick · ', A(), ' sauter · ', X(), B(), ' ou ', RB(), ' basculer · ', START(), ' pause'],
  );
}

/** Invite à fermer l'introduction d'un monde. */
export function startPrompt(): HTMLSpanElement {
  return byDevice('Touche pour commencer', [key('Entrée'), ' ou ', key('Espace'), ' pour commencer'], [A(), ' pour commencer']);
}

/** Libellé de l'action « revenir » d'un écran : data-nav-label, sinon aria-label, sinon le texte du bouton. */
export function backLabel(el: HTMLElement): string {
  return (el.dataset.navLabel ?? el.getAttribute('aria-label') ?? el.textContent ?? '').trim();
}

/**
 * Légende des menus (bas de l'écran) au clavier et à la manette : comment choisir, valider, revenir.
 * Mise à jour seulement quand l'écran change, jamais à chaque image.
 */
export class MenuLegend {
  readonly el: HTMLElement;
  private back: HTMLElement;
  private backText: Text;

  constructor() {
    this.backText = document.createTextNode('');
    this.back = h('span.legend-item', {}, byDevice(null, key('Échap'), B()), ' ', this.backText);
    this.el = h(
      'div.legend',
      { 'data-testid': 'legende', 'aria-hidden': 'true' },
      h('span.legend-item', {}, byDevice(null, [key('↑'), key('↓'), key('←'), key('→')], CROSS()), ' Choisir'),
      h('span.legend-item', {}, byDevice(null, key('Entrée'), A()), ' Valider'),
      this.back,
    );
  }

  /** `root` : l'écran ou la fenêtre à l'écran (null en jeu : la légende disparaît). */
  update(root: HTMLElement | null): void {
    this.el.classList.toggle('on', root !== null);
    if (!root) return;
    const b = root.matches('[data-nav-back]') ? root : root.querySelector<HTMLElement>('[data-nav-back]');
    this.back.style.display = b ? '' : 'none';
    this.backText.data = b ? backLabel(b) : '';
  }
}
