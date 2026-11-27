import type { WorldId } from '../core/types';
import { buildRoom } from './room';
import type { Room, RoomDef } from './room';
import { W1 } from './rooms/w1';
import { W2 } from './rooms/w2';
import { W3 } from './rooms/w3';
import { W4 } from './rooms/w4';
import { W5 } from './rooms/w5';
import { W6 } from './rooms/w6';
import { W7 } from './rooms/w7';
import { W8 } from './rooms/w8';
import { WORLDS } from './worlds';

const DEFS: Record<WorldId, RoomDef[]> = { 1: W1, 2: W2, 3: W3, 4: W4, 5: W5, 6: W6, 7: W7, 8: W8 };

/** Nombre de salles principales par monde ; la suivante est la Face cachée. */
export const MAIN_ROOMS = 10;

/** Toutes les salles du jeu, dans l'ordre de progression. */
export const ROOMS: Room[] = WORLDS.flatMap((w) => DEFS[w.id].map((def, i) => buildRoom(def, w.id, i, w.swap)));

export const ROOM_BY_ID: ReadonlyMap<string, Room> = new Map(ROOMS.map((r) => [r.id, r]));

export function roomsOfWorld(world: WorldId): Room[] {
  return ROOMS.filter((r) => r.world === world);
}

export function roomById(id: string): Room {
  const r = ROOM_BY_ID.get(id);
  if (!r) throw new Error(`Salle inconnue : ${id}`);
  return r;
}
