import type { WorldId } from '../core/types';
import { MAIN_ROOMS, roomsOfWorld } from '../data/levels';
import type { Room } from '../data/room';
import { parFrames } from '../data/replays';
import { WORLDS } from '../data/worlds';
import type { SaveData } from '../save/schema';

export const done = (save: SaveData, id: string): boolean => (save.rooms[id]?.best ?? 0) > 0;

export function isWorldUnlocked(save: SaveData, world: WorldId): boolean {
  return world === 1 || done(save, `${world - 1}-${MAIN_ROOMS}`);
}

export function gearsInWorld(save: SaveData, world: WorldId): { got: number; total: number } {
  const rooms = roomsOfWorld(world).filter((r) => !r.hidden && r.gear);
  return { got: rooms.filter((r) => save.rooms[r.id]?.gear).length, total: rooms.length };
}

export function isRoomUnlocked(save: SaveData, room: Room): boolean {
  if (!isWorldUnlocked(save, room.world)) return false;
  if (room.hidden) {
    const g = gearsInWorld(save, room.world);
    return g.total > 0 && g.got === g.total;
  }
  return room.index === 0 || done(save, `${room.world}-${room.index}`);
}

/** Chrono d'or obtenu : meilleur temps sous le chrono d'or, en tentative sans mode Aide. */
export function hasMedal(save: SaveData, roomId: string): boolean {
  const rec = save.rooms[roomId];
  const best = rec?.best ?? 0;
  const par = parFrames(roomId);
  return !!rec?.clean && best > 0 && par > 0 && best <= par;
}

export interface RoomResult {
  frames: number;
  deaths: number;
  gear: boolean;
  assisted: boolean;
}

export interface RecordOutcome {
  firstClear: boolean;
  newBest: boolean;
  newGear: boolean;
  medal: boolean;
  newMedal: boolean;
  /** Un nouveau monde vient de s'ouvrir. */
  unlockedWorld: WorldId | null;
  /** La Face cachée du monde vient de s'ouvrir. */
  unlockedHidden: boolean;
}

/** Enregistre la fin d'une salle dans la sauvegarde. */
export function recordResult(save: SaveData, room: Room, r: RoomResult): RecordOutcome {
  const prev = save.rooms[room.id];
  const hadMedal = hasMedal(save, room.id);
  const hiddenBefore = isHiddenOpen(save, room.world);
  const nextWorld = (room.world + 1) as WorldId;
  const worldBefore = room.world < 8 && isWorldUnlocked(save, nextWorld);
  const firstClear = !prev || prev.best === 0;
  // Le mode Aide ne bat pas les records de temps (mais valide la salle).
  const timeCounts = !r.assisted;
  const newBest = timeCounts && (firstClear || !prev?.clean || r.frames < (prev?.best ?? Infinity));
  const rec = prev ?? { best: 0, bestDeaths: 0, gear: false, clean: false };
  if (firstClear || newBest) {
    rec.best = r.frames;
    rec.bestDeaths = r.deaths;
  }
  if (timeCounts) rec.clean = true;
  const newGear = r.gear && !rec.gear;
  rec.gear = rec.gear || r.gear;
  save.rooms[room.id] = rec;
  const medal = hasMedal(save, room.id);
  return {
    firstClear,
    newBest: newBest && !firstClear,
    newGear,
    medal,
    newMedal: medal && !hadMedal,
    unlockedWorld: room.world < 8 && !worldBefore && isWorldUnlocked(save, nextWorld) ? nextWorld : null,
    unlockedHidden: !hiddenBefore && isHiddenOpen(save, room.world),
  };
}

function isHiddenOpen(save: SaveData, world: WorldId): boolean {
  const hidden = roomsOfWorld(world).find((r) => r.hidden);
  return hidden ? isRoomUnlocked(save, hidden) : false;
}

export interface Totals {
  rooms: number;
  roomsTotal: number;
  gears: number;
  gearsTotal: number;
  medals: number;
}

export function totals(save: SaveData): Totals {
  let rooms = 0;
  let roomsTotal = 0;
  let gears = 0;
  let gearsTotal = 0;
  let medals = 0;
  for (const w of WORLDS) {
    for (const r of roomsOfWorld(w.id)) {
      roomsTotal++;
      if (done(save, r.id)) rooms++;
      if (r.gear) {
        gearsTotal++;
        if (save.rooms[r.id]?.gear) gears++;
      }
      if (hasMedal(save, r.id)) medals++;
    }
  }
  return { rooms, roomsTotal, gears, gearsTotal, medals };
}

/** Prochaine salle jouable dans l'ordre (pour « Continuer »). */
export function nextRoom(save: SaveData): Room | null {
  for (const w of WORLDS) {
    for (const r of roomsOfWorld(w.id)) {
      if (!r.hidden && !done(save, r.id) && isRoomUnlocked(save, r)) return r;
    }
  }
  return null;
}
