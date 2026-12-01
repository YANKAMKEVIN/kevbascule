import { GUIDE_PAD, guideFinished, guideStep, HAND_PATH, hasMoved } from '../meta/guide';
import type { GuideStep } from '../meta/guide';
import type { Session } from '../game/session';
import { h } from './dom';
import { byDevice, glyph } from './hints';

const SVG = 'http://www.w3.org/2000/svg';

/** Main fantôme : SVG en ligne, ne prend aucun toucher (le doigt passe « à travers » vers le bouton). */
function hand(): HTMLElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', HAND_PATH);
  svg.append(path);
  const el = h('div.guide-hand', { 'data-testid': 'main-guide' });
  el.append(svg);
  return el;
}

/**
 * Premier geste guidé, côté écran : main fantôme posée sur le bouton à toucher, bouton éclairé,
 * reste de l'écran assombri (classe `guiding` sur #app, assombrissement par `filter`), consigne
 * adaptée au moyen de jeu. N'écrit dans le DOM que quand l'étape change (rien par image).
 */
export class GuideCoach {
  readonly tip: HTMLElement;
  private hand = hand();
  private tips: Record<GuideStep, HTMLElement>;
  private shown: GuideStep | null = null;
  private session: Session | null = null;
  private moved = false;
  private jumped = false;

  constructor(
    private root: HTMLElement,
    private pad: (key: string) => HTMLElement | undefined,
    private done: () => boolean,
    private finish: () => void,
  ) {
    this.tips = {
      avancer: h('p.guide-line', {}, byDevice('Maintiens ▶ pour avancer', [glyph('→'), ' ou ', glyph('D'), ' pour avancer'], [glyph('✚', 'pill', 'croix directionnelle'), ' à droite pour avancer'])),
      sauter: h('p.guide-line', {}, byDevice('Touche ⬆ pour sauter les pointes', [glyph('Espace'), ' pour sauter les pointes'], [glyph('A', 'a', 'bouton A'), ' pour sauter les pointes'])),
    };
    this.tip = h('div.guide-tip', { 'data-testid': 'consigne-guide', role: 'status' }, this.tips.avancer, this.tips.sauter);
    this.tip.hidden = true;
  }

  /** À chaque image : `session` est null hors des salles, `playing` faux pendant une fenêtre (intro, pause). */
  update(session: Session | null, playing: boolean): void {
    if (!session || this.done()) return this.show(null);
    if (session !== this.session) {
      this.session = session;
      this.moved = false;
      this.jumped = false;
    }
    const id = session.room.id;
    // Gestes retenus pour la salle : une chute ramène Tic au départ, mais le pas est appris.
    if (!this.moved) this.moved = hasMoved(session.room, session.s.player.x);
    if (!this.jumped) this.jumped = session.jumps > 0;
    if (guideFinished(false, id, this.moved, this.jumped)) {
      this.show(null);
      this.finish();
      return;
    }
    this.show(playing ? guideStep(false, id, this.moved, this.jumped) : null);
  }

  /** Étape affichée (lue par les tests de bout en bout). */
  get step(): GuideStep | null {
    return this.shown;
  }

  private show(step: GuideStep | null): void {
    if (step === this.shown) return;
    if (this.shown) this.pad(GUIDE_PAD[this.shown])?.classList.remove('guide-on');
    this.shown = step;
    this.root.classList.toggle('guiding', step !== null);
    this.tip.hidden = step === null;
    if (!step) {
      this.hand.remove();
      return;
    }
    for (const [k, el] of Object.entries(this.tips)) el.hidden = k !== step;
    const target = this.pad(GUIDE_PAD[step]);
    target?.classList.add('guide-on');
    target?.append(this.hand);
  }
}
