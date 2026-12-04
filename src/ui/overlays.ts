import { formatTime } from '../core/math';
import type { Room } from '../data/room';
import { parFrames } from '../data/replays';
import type { WorldDef } from '../data/worlds';
import type { RecordOutcome } from '../meta/progress';
import { totals } from '../meta/progress';
import { nextReward, performanceLine, winTitle } from '../meta/praise';
import { assetUrl } from '../render/assets';
import type { SessionResult } from '../game/session';
import type { SaveData, Settings } from '../save/schema';
import { h, icon } from './dom';
import { controlsLine, startPrompt } from './hints';
import { romain } from './romain';

export function modal(...children: (HTMLElement | null)[]): HTMLElement {
  return h('div.overlay', {}, h('div.panel', {}, ...children));
}

export interface PauseActions {
  resume(): void;
  restart(): void;
  ghost(): void;
  ghostOn: boolean;
  options(): void;
  quit(): void;
}

export function pauseOverlay(room: Room, a: PauseActions): HTMLElement {
  return modal(
    h('h2', {}, 'Pause'),
    h('p.sub', {}, `${room.id} · ${room.name}`),
    h(
      'div.menu',
      {},
      h('button.btn.primary', { 'data-testid': 'reprendre', 'data-nav-back': true, onclick: a.resume }, 'Reprendre'),
      h('button.btn', { onclick: a.restart }, 'Recommencer la salle'),
      h('button.btn', { 'data-testid': 'demo', onclick: a.ghost }, icon('ghost'), a.ghostOn ? ' Cacher la démonstration' : ' Voir la démonstration'),
      h('button.btn', { onclick: a.options }, 'Options'),
      h('button.btn', { 'data-testid': 'quitter', onclick: a.quit }, 'Quitter la salle'),
    ),
    h('p.hint.recap', { 'data-testid': 'rappel-commandes' }, controlsLine()),
  );
}

export interface ResultActions {
  next(): void;
  retry(): void;
  rooms(): void;
  hasNext: boolean;
  /** Salle suivante ouverte (annoncée en dernier), ou null. */
  upcoming: Room | null;
}

/** Élément d'une file d'arrivée : il apparaît 300 ms après le précédent (aucun délai en mouvement réduit). */
const queued = <T extends HTMLElement>(i: number, el: T): T => {
  el.classList.add('queued');
  el.style.setProperty('--i', String(i));
  return el;
};

export function resultOverlay(room: Room, r: SessionResult, out: RecordOutcome, save: SaveData, a: ResultActions): HTMLElement {
  const rec = save.rooms[room.id];
  const par = parFrames(room.id);
  const lines: HTMLElement[] = [
    h('div.stat', {}, icon('clock'), h('span', {}, 'Temps'), h('b.guichet', {}, formatTime(r.frames))),
    h('div.stat', {}, icon('skull'), h('span', {}, 'Chutes'), h('b.guichet', {}, String(r.deaths))),
  ];
  if (room.gear) lines.push(h('div.stat', {}, icon('gear', `ico ${r.gear ? 'gold' : 'dim'}`), h('span', {}, "Rouage d'or"), h('b', {}, r.gear ? 'Rapporté !' : rec?.gear ? 'Déjà obtenu' : 'Pas cette fois')));
  if (par > 0) lines.push(h('div.stat', {}, icon('medal', `ico ${out.medal ? 'gold' : 'dim'}`), h('span', {}, "Chrono d'or"), h('b.guichet', {}, r.assisted ? 'Mode Aide' : `${formatTime(par)}${out.medal ? ' ✓' : ''}`)));
  const badges: string[] = [];
  if (out.newBest) badges.push('Nouveau record');
  if (out.newGear) badges.push("Rouage d'or !");
  if (out.newMedal) badges.push("Chrono d'or !");
  if (out.unlockedHidden) badges.push('Face cachée ouverte');
  if (out.unlockedWorld) badges.push(`Monde ${out.unlockedWorld} ouvert`);
  let i = 0;
  const panel = modal(
    queued(i, h('h2', { 'data-testid': 'titre-fin' }, winTitle(room.id, r, out.medal))),
    queued(i++, h('p.sub', {}, `${room.id} · ${room.name}`)),
    queued(i++, h('p.feat', { 'data-testid': 'exploit' }, performanceLine(r, par))),
    badges.length ? queued(i++, h('div.badges', {}, ...badges.map((b) => h('span.badge', {}, b)))) : null,
    queued(i++, h('div.stats', {}, ...lines)),
    queued(i++, h('p.reward', { 'data-testid': 'recompense' }, nextReward(save, room, out, a.upcoming))),
    h(
      'div.menu.row',
      {},
      h('button.btn', { 'data-testid': 'rejouer', onclick: a.retry }, 'Rejouer'),
      h('button.btn', { 'data-testid': 'salles', 'data-nav-back': true, onclick: a.rooms }, 'Salles'),
      a.hasNext ? h('button.btn.primary', { 'data-testid': 'suivante', onclick: a.next }, 'Suivante') : null,
    ),
  );
  panel.classList.add('result');
  return panel;
}

export function introOverlay(world: WorldDef, onGo: () => void): HTMLElement {
  const el = h(
    'div.overlay.intro',
    { 'data-testid': 'intro', role: 'button', tabindex: '0', 'data-nav-back': true, 'data-nav-label': 'Commencer', 'data-nav-default': true, style: `--art:url(${assetUrl(`${world.art}.webp`)});--accent:${world.palette.accent}`, onclick: onGo },
    h('div.intro-card', {}, h('p.intro-num', {}, h('span.sr', {}, `Monde ${world.id}`), h('span', { 'aria-hidden': 'true' }, `Monde ${romain(world.id)}`)), h('h2', {}, world.name), h('p', {}, world.intro), h('p.intro-mech', {}, world.mechanic), h('p.tap', {}, startPrompt())),
  );
  return el;
}

export function endingOverlay(save: SaveData, onClose: () => void): HTMLElement {
  const t = totals(save);
  return h(
    'div.overlay.ending',
    { style: `--art:url(${assetUrl('fin.webp')})` },
    h(
      'div.intro-card',
      {},
      h('h2', {}, "L'Horloge-Monde repart"),
      h('p', {}, 'Le Grand Cadran tourne à nouveau. Tout en haut, sur l’aiguille des minutes, un petit oiseau de laiton regarde le jour se lever.'),
      h('p.sub', {}, `${t.rooms}/${t.roomsTotal} salles · ${t.gears}/${t.gearsTotal} rouages d'or · ${t.medals} chronos d'or · ${save.stats.deaths} chutes`),
      h('p', {}, t.gears < t.gearsTotal ? "Il reste des rouages d'or à rapporter… et des Faces cachées à découvrir." : 'Tout est rapporté. Bravo, horloger.'),
      h('button.btn.primary', { 'data-testid': 'fin-continuer', 'data-nav-back': true, onclick: onClose }, 'Continuer'),
    ),
  );
}

export interface OptionActions {
  change(s: Settings): void;
  reset(): void;
  close(): void;
}

export function optionsOverlay(settings: Settings, a: OptionActions): HTMLElement {
  const s = { ...settings };
  const slider = (label: string, key: 'music' | 'sfx'): HTMLElement => {
    const input = h('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(s[key]) });
    input.addEventListener('input', () => {
      s[key] = Number(input.value);
      a.change({ ...s });
    });
    return h('label.opt', {}, h('span', {}, label), input);
  };
  const toggle = (label: string, key: 'shake' | 'haptics' | 'timer'): HTMLElement => {
    const input = h('input', { type: 'checkbox' });
    input.checked = s[key];
    input.addEventListener('change', () => {
      s[key] = input.checked;
      a.change({ ...s });
    });
    return h('label.opt', {}, h('span', {}, label), input);
  };
  const speed = h('div.seg', {}, ...[1, 0.8, 0.6].map((v) => {
    const b = h('button.btn.small', { class: `btn small${s.speed === v ? ' on' : ''}` }, `${Math.round(v * 100)} %`);
    b.addEventListener('click', () => {
      s.speed = v;
      a.change({ ...s });
      speed.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    });
    return b;
  }));
  let armed = false;
  const reset = h('button.btn.danger', {}, 'Effacer la progression');
  reset.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      reset.textContent = 'Toucher encore pour confirmer';
      return;
    }
    a.reset();
  });
  return modal(
    h('h2', {}, 'Options'),
    slider('Musique', 'music'),
    slider('Effets', 'sfx'),
    h('div.opt', {}, h('span', {}, 'Vitesse (mode Aide)'), speed),
    h('p.hint', {}, 'Sous 100 %, les salles comptent mais pas les records ni les chronos d’or.'),
    toggle('Tremblements', 'shake'),
    toggle('Vibrations', 'haptics'),
    toggle('Chrono à l’écran', 'timer'),
    h('div.menu', {}, h('button.btn.primary', { 'data-testid': 'fermer', 'data-nav-back': true, onclick: a.close }, 'Fermer'), reset),
  );
}
