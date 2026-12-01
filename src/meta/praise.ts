import { fnv1a } from '../core/math';
import { roomsOfWorld } from '../data/levels';
import type { Room } from '../data/room';
import { worldById } from '../data/worlds';
import type { SaveData } from '../save/schema';
import { gearsInWorld } from './progress';
import type { RecordOutcome, RoomResult } from './progress';

/** Titres de l'écran de fin de salle : ils changent d'une salle et d'une tentative à l'autre. */
export const WIN_TITLES = [
  'Salle franchie',
  'Bien basculé !',
  'Tic-tac, en route !',
  'Rouages remontés',
  'Quel envol !',
  'À l’heure pile',
  'Un cran plus haut',
] as const;

/** Titre réservé à la salle faite d'un trait : sans chute et sous le chrono d'or. */
export const PERFECT_TITLE = 'Mécanique parfaite';

/** Secondes, à la française : « 2,46 s ». */
export function seconds(frames: number): string {
  return `${(Math.floor((frames * 100) / 60) / 100).toFixed(2).replace('.', ',')} s`;
}

const chutes = (n: number): string => `${n} chute${n > 1 ? 's' : ''}`;

export function winTitle(roomId: string, r: Pick<RoomResult, 'frames' | 'deaths' | 'assisted'>, medal: boolean): string {
  if (medal && r.deaths === 0 && !r.assisted) return PERFECT_TITLE;
  const h = parseInt(fnv1a(`${roomId}:${r.frames}:${r.deaths}`), 16);
  return WIN_TITLES[h % WIN_TITLES.length] as string;
}

/** Une phrase qui nomme ce que le joueur vient de faire (ou ce qui manque pour le chrono d'or). */
export function performanceLine(r: RoomResult, par: number): string {
  if (r.assisted) return `Salle franchie en mode Aide (${seconds(r.frames)}) : à 100 %, le chrono d’or compte.`;
  const under = par > 0 && r.frames <= par;
  if (r.deaths === 0 && under) return `Sans une chute, ${seconds(par - r.frames)} sous le chrono d’or.`;
  const gap = par > 0 ? ` : encore ${seconds(r.frames - par)} à gagner pour le chrono d’or` : '';
  if (r.deaths === 0) return `Sans une chute, en ${seconds(r.frames)}${gap}.`;
  if (under) return `${seconds(par - r.frames)} sous le chrono d’or, malgré ${chutes(r.deaths)}.`;
  return `En ${seconds(r.frames)} et ${chutes(r.deaths)}${gap}.`;
}

/** Ce qui attend le joueur, montré en dernier sur l'écran de fin de salle. */
export function nextReward(save: SaveData, room: Room, out: RecordOutcome, next: Room | null): string {
  if (out.unlockedWorld) return `Monde ${out.unlockedWorld} ouvert : ${worldById(out.unlockedWorld).name}.`;
  if (out.unlockedHidden) return `La Face cachée du monde ${room.world} est ouverte !`;
  const hidden = roomsOfWorld(room.world).find((x) => x.hidden);
  const g = gearsInWorld(save, room.world);
  if (!room.hidden && hidden && g.got < g.total) {
    const left = g.total - g.got;
    return `Encore ${left} rouage${left > 1 ? 's' : ''} d’or pour ouvrir la Face cachée.`;
  }
  if (next) return `Prochaine salle : ${next.id} · ${next.name}.`;
  return 'Toutes les salles ouvertes sont franchies : visez les chronos d’or.';
}
