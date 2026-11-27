import { decodeInputs } from '../bot/replay';
import type { InputMask } from '../core/types';
import data from './replays.json';

/** Solutions trouvées par le solveur (tools/check.ts) : une sans rouage, une avec. */
export interface RoomReplay {
  base: string;
  gear: string | null;
}

export const REPLAYS: Readonly<Record<string, RoomReplay>> = data as Record<string, RoomReplay>;

export function replayInputs(roomId: string, withGear: boolean): InputMask[] | null {
  const r = REPLAYS[roomId];
  if (!r) return null;
  const text = withGear ? r.gear : r.base;
  return text ? decodeInputs(text) : null;
}

/** Chrono d'or : le temps du bot, plus une marge humaine. Arrondi à la demi-seconde. */
export function parFrames(roomId: string): number {
  const inputs = replayInputs(roomId, false);
  if (!inputs) return 0;
  return Math.ceil((inputs.length * 1.35 + 60) / 30) * 30;
}
