import { h } from './dom';
import { romain } from './romain';

/** Un cran de couronne : une heure du cadran, soit 30°. */
export const CRAN = 30;

/** Angle du disque des heures qui place l'heure `heure` sous l'index (à midi). */
export const angleCadran = (heure: number): number => -heure * CRAN;

/**
 * Nouvel angle du disque en passant de l'heure `de` à l'heure `vers`. À la couronne, le disque tourne
 * toujours dans le même sens (de III à I, il passe par IV, V… XII) ; au curseur, il prend le plus court.
 */
export function tourner(angle: number, de: number, vers: number, couronne: boolean): number {
  const crans = couronne ? (((vers - de) % 12) + 12) % 12 : vers - de;
  return angle - crans * CRAN;
}

/** Choix suivant quand on tourne la couronne d'un cran (après la dernière heure du menu, on repart à I). */
export const cranSuivant = (choix: number, total: number): number => (total <= 0 ? 0 : (choix + 1) % total);

/** Disque tournant : minuterie « chemin de fer » et douze heures romaines ; les `menu` premières portent une entrée. */
function disque(menu: number): string {
  let s = '<circle r="93" class="c-filet"/><circle r="86" class="c-filet"/>';
  for (let m = 0; m < 60; m++) s += `<line class="${m % 5 === 0 ? 'c-cinq' : 'c-minute'}" y1="-93" y2="-86" transform="rotate(${m * 6})"/>`;
  for (let hh = 1; hh <= 12; hh++) s += `<text class="c-heure${hh <= menu ? ' c-menu' : ''}" y="-61" transform="rotate(${hh * CRAN})">${romain(hh)}</text>`;
  return `<svg class="cadran-tour" viewBox="-100 -100 200 200" aria-hidden="true">${s}</svg>`;
}

/** Petite seconde : sous-cadran fixe dont la trotteuse avance par à-coups (mouvement signature). */
function petiteSeconde(): HTMLElement {
  let s = '<circle r="46" class="c-filet"/>';
  for (let m = 0; m < 12; m++) s += `<line class="${m % 3 === 0 ? 'c-cinq' : 'c-minute'}" y1="-46" y2="${m % 3 === 0 ? -34 : -39}" transform="rotate(${m * CRAN})"/>`;
  const fond = `<svg viewBox="-50 -50 100 100" aria-hidden="true">${s}</svg>`;
  const aiguille = '<svg class="trotteuse" data-testid="trotteuse" viewBox="-50 -50 100 100" aria-hidden="true"><path d="M-1.6 12 L-0.7 -40 L0.7 -40 L1.6 12 Z"/><circle r="5"/></svg>';
  return h('div.petite-seconde', { html: fond + aiguille });
}

export interface Cadran {
  readonly el: HTMLElement;
  /** Amène l'entrée `i` (0 = I) sous l'index. */
  choisir(i: number): void;
  /** Entrée actuellement sous l'index. */
  choix(): number;
}

/**
 * La montre du menu : boîtier, couronne de remontoir et cadran d'émail. Les entrées du menu sont les
 * premières heures (I, II, III…) ; tourner la couronne fait tourner le disque des heures d'un cran et
 * amène l'entrée suivante sous l'index. Le bouton sous l'index porte aria-current et la classe `a-l-heure`.
 */
export function cadran(marque: HTMLElement, entrees: readonly HTMLElement[], onCran: () => void = () => undefined): Cadran {
  let choix = 0;
  let angle = angleCadran(1);
  const tour = h('div.cadran-disque', { html: disque(entrees.length) });
  const index = h('div.cadran-index', { 'aria-hidden': 'true' });
  const couronne = h(
    'button.couronne',
    { type: 'button', 'data-testid': 'couronne', 'aria-label': 'Tourner la couronne : choix suivant' },
    h('span.couronne-anneau', { 'aria-hidden': 'true' }),
    h('span.couronne-molette', { 'aria-hidden': 'true' }),
  );
  const el = h(
    'div.montre',
    { 'data-testid': 'montre' },
    couronne,
    h('div.cadran', {}, tour, index, h('div.cadran-centre', {}, marque, h('p.cadran-devise', { 'aria-hidden': 'true' }, 'Horloge-Monde'), petiteSeconde())),
  );
  const poser = (): void => {
    tour.style.transform = `rotate(${angle}deg)`;
    el.dataset.heure = romain(choix + 1);
    entrees.forEach((b, i) => {
      b.classList.toggle('a-l-heure', i === choix);
      if (i === choix) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
  };
  const aller = (i: number, couronne: boolean): void => {
    if (i === choix || i < 0 || i >= entrees.length) return;
    angle = tourner(angle, choix + 1, i + 1, couronne);
    choix = i;
    poser();
  };
  const choisir = (i: number): void => aller(i, false);
  couronne.addEventListener('click', () => {
    couronne.classList.toggle('cran');
    onCran();
    aller(cranSuivant(choix, entrees.length), true);
  });
  // Au clavier et à la manette, le curseur qui se pose sur une entrée fait tourner le cadran avec lui.
  entrees.forEach((b, i) => b.addEventListener('focus', () => choisir(i)));
  poser();
  return { el, choisir, choix: () => choix };
}
