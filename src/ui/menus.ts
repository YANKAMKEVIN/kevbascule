import { formatTime } from '../core/math';
import type { WorldId } from '../core/types';
import { roomsOfWorld } from '../data/levels';
import type { Room } from '../data/room';
import { parFrames } from '../data/replays';
import { WORLDS } from '../data/worlds';
import { mainLabel, TITLE_ENTRIES } from '../meta/menu';
import { done, gearsInWorld, hasMedal, isRoomUnlocked, isWorldUnlocked, nextRoom, totals } from '../meta/progress';
import { assetUrl } from '../render/assets';
import type { SaveData } from '../save/schema';
import { cadran } from './cadran';
import { h, icon } from './dom';
import { controlsLine } from './hints';
import { romain } from './romain';

export interface MenuActions {
  play(room: Room): void;
  worlds(): void;
  rooms(world: WorldId): void;
  options(): void;
  title(): void;
  sound(name: 'click' | 'open' | 'back' | 'deny'): void;
}

/** Chiffre romain décoratif, doublé d'un texte lu par les lecteurs d'écran (« Monde 4 : »). */
function numeral(cls: string, n: number, lu: string): HTMLElement[] {
  return [h('span.sr', {}, lu), h('span', { class: cls, 'aria-hidden': 'true' }, romain(n))];
}

export function titleScreen(save: SaveData, a: MenuActions): HTMLElement {
  const t = totals(save);
  const next = nextRoom(save);
  const started = t.rooms > 0;
  // Une heure du cadran par entrée ; la première (I), seule en émail blanc, reste sous le pouce.
  const run = [
    (): void => (next ? a.play(next) : a.worlds()),
    (): void => a.worlds(),
    (): void => a.options(),
  ];
  const entrees = TITLE_ENTRIES.map((e, i) =>
    h(
      i === 0 ? 'button.btn.primary.big.title-main.heure' : 'button.btn.quiet.heure',
      { 'data-testid': e.id, 'data-heure': romain(i + 1), onclick: () => (a.sound('open'), run[i]?.()) },
      i === 0 ? mainLabel(started, next?.id ?? null) : e.label,
    ),
  );
  const montre = cadran(h('h1.logo', {}, 'Bascule'), entrees, () => a.sound('click'));
  return h(
    'section.screen.title',
    { style: `--art:url(${assetUrl('titre.webp')})` },
    h('div.title-glow'),
    h(
      'div.title-panel',
      {},
      montre.el,
      h(
        'div.title-side',
        {},
        h('p.tagline', {}, "L'ascension de l'Horloge-Monde"),
        started
          ? h(
              'p.totals',
              {},
              `${t.rooms}/${t.roomsTotal} salles · `,
              icon('gear', 'ico gold'),
              ` ${t.gears}/${t.gearsTotal} · `,
              icon('medal', 'ico gold'),
              ` ${t.medals}`,
            )
          : h('p.totals.controls-hint', { 'data-testid': 'commandes' }, controlsLine()),
        h('div.menu.title-actions', {}, ...entrees),
      ),
    ),
    h('p.credit', {}, 'Un jeu original · Kevin Creations'),
  );
}

export function worldsScreen(save: SaveData, a: MenuActions): HTMLElement {
  // Curseur de la manette : sur le dernier monde ouvert.
  const current = WORLDS.filter((w) => isWorldUnlocked(save, w.id)).pop()?.id;
  const cards = WORLDS.map((w) => {
    const open = isWorldUnlocked(save, w.id);
    const rooms = roomsOfWorld(w.id).filter((r) => !r.hidden);
    const cleared = rooms.filter((r) => done(save, r.id)).length;
    const g = gearsInWorld(save, w.id);
    return h(
      'button.world-card',
      {
        'data-testid': `monde-${w.id}`,
        'data-nav-default': w.id === current,
        'aria-disabled': String(!open),
        class: `world-card${open ? '' : ' locked'}`,
        style: `--art:url(${assetUrl(`${w.art}-mini.webp`)});--accent:${w.palette.accent}`,
        onclick: () => {
          if (!open) return a.sound('deny');
          a.sound('open');
          a.rooms(w.id);
        },
      },
      ...numeral('world-num', w.id, `Monde ${w.id} : `),
      h(
        'span.world-plaque',
        {},
        h('span.world-name', {}, w.name),
        h('span.world-mech', {}, open ? w.mechanic : 'Termine le monde précédent'),
        open ? h('span.world-stats', {}, `${cleared}/${rooms.length}`, ' · ', icon('gear', 'ico gold'), ` ${g.got}/${g.total}`) : null,
      ),
      open ? null : icon('lock', 'ico lock'),
    );
  });
  return h(
    'section.screen.worlds',
    { style: `--art:url(${assetUrl('titre.webp')})` },
    h('header.bar', {}, h('button.btn.icon', { 'aria-label': 'Retour', 'data-nav-back': true, onclick: () => (a.sound('back'), a.title()) }, icon('back')), h('h2', {}, "L'Horloge-Monde")),
    h('div.world-grid', {}, ...cards),
  );
}

function roomTile(save: SaveData, r: Room, a: MenuActions, current: boolean): HTMLElement {
  const open = isRoomUnlocked(save, r);
  const rec = save.rooms[r.id];
  const cleared = done(save, r.id);
  return h(
    'button.room-tile',
    {
      'data-testid': `salle-${r.id}`,
      'data-nav-default': current,
      'aria-disabled': String(!open),
      class: `room-tile${open ? '' : ' locked'}${cleared ? ' done' : ''}${r.hidden ? ' hidden-room' : ''}`,
      onclick: () => {
        if (!open) return a.sound('deny');
        a.sound('open');
        a.play(r);
      },
    },
    ...(r.hidden ? [h('span.room-num', {}, '★')] : numeral('room-num', r.index + 1, `Salle ${r.index + 1} : `)),
    h('span.room-name', {}, open ? r.name.replace(/^Face cachée : /, '') : r.hidden ? 'Rapporte les 10 rouages' : '???'),
    h(
      'span.room-meta',
      {},
      r.gear ? icon('gear', `ico ${rec?.gear ? 'gold' : 'dim'}`) : null,
      hasMedal(save, r.id) ? icon('medal', 'ico gold') : null,
      cleared ? h('span.time', {}, formatTime(rec?.best ?? 0)) : null,
    ),
  );
}

export function roomsScreen(save: SaveData, world: WorldId, a: MenuActions): HTMLElement {
  const w = WORLDS.find((x) => x.id === world) ?? WORLDS[0]!;
  const rooms = roomsOfWorld(world);
  const g = gearsInWorld(save, world);
  // Curseur de la manette : sur la première salle ouverte pas encore terminée.
  const current = (rooms.find((r) => isRoomUnlocked(save, r) && !done(save, r.id)) ?? rooms[0])?.id;
  return h(
    'section.screen.rooms',
    { style: `--art:url(${assetUrl(`${w.art}.webp`)});--accent:${w.palette.accent}` },
    h('header.bar', {}, h('button.btn.icon', { 'aria-label': 'Retour', 'data-nav-back': true, onclick: () => (a.sound('back'), a.worlds()) }, icon('back')), h('h2', {}, ...numeral('bar-num', w.id, `Monde ${w.id} : `), ` ${w.name}`)),
    h('p.world-intro', {}, w.intro),
    h('div.room-grid', {}, ...rooms.map((r) => roomTile(save, r, a, r.id === current))),
    h(
      'p.world-foot',
      {},
      icon('gear', 'ico gold'),
      ` ${g.got}/${g.total} rouages d'or · chrono d'or : bats le temps affiché en fin de salle`,
    ),
  );
}

/** Temps à battre pour la médaille d'une salle. */
export const parText = (roomId: string): string => formatTime(parFrames(roomId));
