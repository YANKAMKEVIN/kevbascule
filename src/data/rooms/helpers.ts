import type { MoverDef, RoomDef, WindDef } from '../room';

export interface RoomExtras {
  movers?: MoverDef[];
  winds?: WindDef[];
  metronome?: number;
  swap?: boolean;
  startPhase?: 0 | 1;
}

/** Écrit une salle à partir d'un bloc de texte (18 lignes). */
export function room(name: string, text: string, extras: RoomExtras = {}): RoomDef {
  const map = text
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.length > 0);
  return { name, map, ...extras };
}
