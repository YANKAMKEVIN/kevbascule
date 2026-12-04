import { formatTime } from '../core/math';
import { IN_DOWN, IN_JUMP, IN_LEFT, IN_RIGHT, IN_SWAP, Tile } from '../core/types';
import type { InputMask } from '../core/types';
import type { Room } from '../data/room';
import { TouchPads } from '../input/touchpads';
import type { SimState } from '../sim/state';
import { h, icon } from './dom';

/** Bandeau du haut façon horlogerie (guichets du chrono et des chutes, réserve de phase, poussoir de pause) et commandes tactiles. */
export class Hud {
  readonly el: HTMLElement;
  /** Doigts posés sur les boutons tactiles (suivi multi-doigts, glissé d'un bouton à l'autre). */
  readonly touch: TouchPads;
  private title: HTMLElement;
  private time: HTMLElement;
  private deaths: HTMLElement;
  private deathCount: Text;
  private gear: HTMLElement;
  private phase: HTMLElement;
  private controls: HTMLElement;
  private swapBtn: HTMLElement;
  private downBtn: HTMLElement;
  /** Boutons tactiles par nom (data-pad) : le premier geste guidé y pose sa main. */
  readonly pads = new Map<string, HTMLElement>();
  // Dernières valeurs affichées : on ne touche au DOM (et on n'alloue) que si elles changent.
  private lastCs = -1;
  private lastDeaths = -1;
  private lastGear: boolean | null = null;
  private lastPhase = -1;

  constructor(onPause: () => void, setTouch: (mask: InputMask) => void) {
    this.title = h('div.hud-title');
    this.time = h('span.hud-time.guichet');
    this.deathCount = document.createTextNode(' 0');
    this.deaths = h('span.hud-deaths.guichet', {}, icon('skull'), this.deathCount);
    this.gear = icon('gear', 'ico dim hud-gear');
    this.phase = h('span.hud-phase');
    const pause = h('button.btn.icon.hud-pause', { 'aria-label': 'Pause', 'data-testid': 'pause', onclick: onPause }, icon('pause'));
    const pads = this.pads;
    const masks = new Map<Element, InputMask>();
    const pad = (cls: string, mask: InputMask, ico: Parameters<typeof icon>[0], label: string): HTMLElement => {
      const b = h('button.pad', { class: `pad ${cls}`, 'aria-label': label, 'data-testid': cls, 'data-pad': cls }, icon(ico));
      pads.set(cls, b);
      masks.set(b, mask);
      return b;
    };
    this.swapBtn = pad('pad-swap', IN_SWAP, 'swap', 'Bascule');
    this.downBtn = pad('pad-down', IN_DOWN, 'down', 'Descendre');
    this.controls = h(
      'div.controls',
      {},
      h('div.pads-left', {}, pad('pad-left', IN_LEFT, 'left', 'Gauche'), pad('pad-right', IN_RIGHT, 'right', 'Droite'), this.downBtn),
      h('div.pads-right', {}, this.swapBtn, pad('pad-jump', IN_JUMP, 'jump', 'Sauter')),
    );
    this.touch = new TouchPads(
      (x, y) => {
        const el = document.elementFromPoint(x, y)?.closest('[data-pad]');
        const mask = el ? masks.get(el) : undefined;
        if (!el || mask === undefined || !(el instanceof HTMLElement) || el.style.visibility === 'hidden') return null;
        return { mask, key: el.dataset.pad ?? '' };
      },
      (mask, pressed) => {
        for (const [key, b] of pads) b.classList.toggle('down', pressed.has(key));
        setTouch(mask);
      },
    );
    bindPointers(this.controls, this.touch);
    this.el = h('div.hud', {}, h('div.hud-bar', {}, this.title, h('div.hud-right', {}, this.phase, this.gear, this.deaths, this.time, pause)), this.controls);
  }

  setRoom(room: Room, showTimer: boolean): void {
    this.title.textContent = `${room.id} · ${room.name}`;
    this.title.classList.remove('fade');
    void this.title.offsetWidth;
    this.title.classList.add('fade');
    this.gear.style.display = room.gear ? '' : 'none';
    this.showTimer(showTimer);
    this.swapBtn.style.visibility = room.swap ? 'visible' : 'hidden';
    this.downBtn.style.display = room.grid.includes(Tile.OneWay) ? '' : 'none';
    this.phase.style.display = room.swap || room.metronome ? '' : 'none';
  }

  /** Appelé à chaque image : n'alloue rien tant que rien ne change à l'écran. */
  update(s: SimState): void {
    const cs = Math.floor((s.total * 100) / 60);
    if (cs !== this.lastCs) {
      this.lastCs = cs;
      this.time.textContent = formatTime(s.total);
    }
    if (s.deaths !== this.lastDeaths) {
      this.lastDeaths = s.deaths;
      this.deathCount.data = ` ${s.deaths}`;
    }
    if (s.gear !== this.lastGear) {
      this.lastGear = s.gear;
      this.gear.classList.toggle('gold', s.gear);
      this.gear.classList.toggle('dim', !s.gear);
    }
    if (s.phase !== this.lastPhase) {
      this.lastPhase = s.phase;
      this.phase.className = `hud-phase ${s.phase === 0 ? 'amber' : 'azure'}`;
      this.phase.textContent = s.phase === 0 ? 'Ambre' : 'Azur';
    }
  }

  /** Chrono à l'écran : suit le réglage aussitôt, même au milieu d'une salle. */
  showTimer(on: boolean): void {
    this.time.style.display = on ? '' : 'none';
  }

  showControls(on: boolean): void {
    this.controls.style.display = on ? '' : 'none';
  }
}

/**
 * Relie les pointeurs au suivi multi-doigts. L'appui démarre sur un bouton ; les déplacements et
 * le lever sont écoutés sur toute la fenêtre, pour ne jamais rater un doigt qui sort des boutons.
 */
function bindPointers(zone: HTMLElement, pads: TouchPads): void {
  zone.addEventListener('pointerdown', (e) => {
    if (!pads.down(e.pointerId, e.clientX, e.clientY)) return;
    e.preventDefault();
    // Au doigt, le navigateur capture le pointeur sur le bouton touché : on libère la capture
    // pour que glisser vers un autre bouton soit bien vu.
    if (e.target instanceof Element && e.target.hasPointerCapture(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
  });
  zone.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('pointermove', (e) => pads.move(e.pointerId, e.clientX, e.clientY), { passive: true });
  const up = (e: PointerEvent): void => pads.up(e.pointerId);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  window.addEventListener('blur', () => pads.clear());
}
