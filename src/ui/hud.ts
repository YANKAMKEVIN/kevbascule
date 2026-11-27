import { formatTime } from '../core/math';
import { IN_DOWN, IN_JUMP, IN_LEFT, IN_RIGHT, IN_SWAP, Tile } from '../core/types';
import type { InputMask } from '../core/types';
import type { Room } from '../data/room';
import type { SimState } from '../sim/state';
import { h, icon } from './dom';

/** Bandeau du haut (salle, chrono, chutes, rouage) et commandes tactiles. */
export class Hud {
  readonly el: HTMLElement;
  private title: HTMLElement;
  private time: HTMLElement;
  private deaths: HTMLElement;
  private gear: HTMLElement;
  private phase: HTMLElement;
  private controls: HTMLElement;
  private swapBtn: HTMLElement;
  private downBtn: HTMLElement;
  private lastText = '';

  constructor(onPause: () => void, setTouch: (m: InputMask, down: boolean) => void) {
    this.title = h('div.hud-title');
    this.time = h('span.hud-time');
    this.deaths = h('span.hud-deaths');
    this.gear = icon('gear', 'ico dim hud-gear');
    this.phase = h('span.hud-phase');
    const pause = h('button.btn.icon.hud-pause', { 'aria-label': 'Pause', 'data-testid': 'pause', onclick: onPause }, icon('pause'));
    const pad = (cls: string, mask: InputMask, ico: Parameters<typeof icon>[0], label: string): HTMLElement => {
      const b = h('button.pad', { class: `pad ${cls}`, 'aria-label': label, 'data-testid': cls }, icon(ico));
      const on = (e: Event): void => {
        e.preventDefault();
        b.classList.add('down');
        setTouch(mask, true);
      };
      const off = (e: Event): void => {
        e.preventDefault();
        b.classList.remove('down');
        setTouch(mask, false);
      };
      b.addEventListener('pointerdown', on);
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      b.addEventListener('pointerleave', off);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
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
    this.el = h('div.hud', {}, h('div.hud-bar', {}, this.title, h('div.hud-right', {}, this.phase, this.gear, this.deaths, this.time, pause)), this.controls);
  }

  setRoom(room: Room, showTimer: boolean): void {
    this.title.textContent = `${room.id} · ${room.name}`;
    this.title.classList.remove('fade');
    void this.title.offsetWidth;
    this.title.classList.add('fade');
    this.gear.style.display = room.gear ? '' : 'none';
    this.time.style.display = showTimer ? '' : 'none';
    this.swapBtn.style.visibility = room.swap ? 'visible' : 'hidden';
    this.downBtn.style.display = room.grid.includes(Tile.OneWay) ? '' : 'none';
    this.phase.style.display = room.swap || room.metronome ? '' : 'none';
  }

  update(s: SimState): void {
    const text = `${formatTime(s.total)}|${s.deaths}|${s.gear}|${s.phase}`;
    if (text === this.lastText) return;
    this.lastText = text;
    this.time.textContent = formatTime(s.total);
    this.deaths.replaceChildren(icon('skull'), ` ${s.deaths}`);
    this.gear.classList.toggle('gold', s.gear);
    this.gear.classList.toggle('dim', !s.gear);
    this.phase.className = `hud-phase ${s.phase === 0 ? 'amber' : 'azure'}`;
    this.phase.textContent = s.phase === 0 ? 'Ambre' : 'Azur';
  }

  showControls(on: boolean): void {
    this.controls.style.display = on ? '' : 'none';
  }
}
