import { formatTime } from '../core/math';
import type { WorldId } from '../core/types';
import { roomsOfWorld } from '../data/levels';
import type { Room } from '../data/room';
import { parFrames } from '../data/replays';
import { WORLDS } from '../data/worlds';
import { done, gearsInWorld, hasMedal, isRoomUnlocked, isWorldUnlocked, nextRoom, totals } from '../meta/progress';
import { assetUrl } from '../render/assets';
import type { SaveData } from '../save/schema';
import { h, icon } from './dom';
import { controlsLine } from './hints';

export interface MenuActions {
  play(room: Room): void;
  worlds(): void;
  rooms(world: WorldId): void;
  options(): void;
  title(): void;
  sound(name: 'click' | 'open' | 'back' | 'deny'): void;
}

function logo(): HTMLElement {
  return h('h1.logo', {}, h('span.logo-a', {}, 'Bas'), h('span.logo-b', {}, 'cule'));
}

export function titleScreen(save: SaveData, a: MenuActions): HTMLElement {
  const t = totals(save);
  const next = nextRoom(save);
  const started = t.rooms > 0;
  // Un seul gros bouton d'action, sous le pouce ; le reste en boutons discrets.
  const main = h(
    'button.btn.primary.big.title-main',
    {
      'data-testid': 'jouer',
      onclick: () => {
        a.sound('open');
        if (next) a.play(next);
        else a.worlds();
      },
    },
    started ? (next ? `Continuer · ${next.id}` : 'Rejouer') : 'Jouer',
  );
  return h(
    'section.screen.title',
    { style: `--art:url(${assetUrl('titre.webp')})` },
    h('div.title-glow'),
    h(
      'div.title-panel',
      {},
      h('div.title-head', {}, logo(), h('p.tagline', {}, "L'ascension de l'Horloge-Monde")),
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
      h(
        'div.menu.title-actions',
        {},
        main,
        h('button.btn.quiet', { 'data-testid': 'mondes', onclick: () => (a.sound('open'), a.worlds()) }, 'Les mondes'),
        h('button.btn.quiet', { 'data-testid': 'options', onclick: () => (a.sound('open'), a.options()) }, 'Options'),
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
      h('span.world-num', {}, String(w.id)),
      h('span.world-name', {}, w.name),
      h('span.world-mech', {}, open ? w.mechanic : 'Termine le monde précédent'),
      open
        ? h('span.world-stats', {}, `${cleared}/${rooms.length}`, ' · ', icon('gear', 'ico gold'), ` ${g.got}/${g.total}`)
        : icon('lock', 'ico lock'),
    );
  });
  return h(
    'section.screen.worlds',
    {},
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
    h('span.room-num', {}, r.hidden ? '★' : String(r.index + 1)),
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
    h('header.bar', {}, h('button.btn.icon', { 'aria-label': 'Retour', 'data-nav-back': true, onclick: () => (a.sound('back'), a.worlds()) }, icon('back')), h('h2', {}, `${w.id}. ${w.name}`)),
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
