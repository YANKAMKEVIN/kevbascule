import type { InputMask } from '../../src/core/types';
import { buildRoom } from '../../src/data/room';
import type { Room, RoomDef } from '../../src/data/room';
import { createState } from '../../src/sim/state';
import type { SimEvent, SimState } from '../../src/sim/state';
import { step } from '../../src/sim/step';

/** Salle de test : un sol plein en bas, des murs, et ce que l'on dessine par-dessus. */
export function testRoom(draw: (g: string[][]) => void, extras: Partial<RoomDef> = {}, swap = true): Room {
  const g: string[][] = [];
  for (let y = 0; y < 18; y++) {
    g.push(Array.from({ length: 32 }, (_, x) => (x === 0 || x === 31 || y === 0 || y >= 15 ? '#' : '.')));
  }
  draw(g);
  if (!g.some((r) => r.includes('P'))) (g[14] as string[])[3] = 'P';
  if (!g.some((r) => r.includes('E'))) (g[14] as string[])[29] = 'E';
  return buildRoom({ name: 'test', map: g.map((r) => r.join('')), ...extras }, 1, 0, swap);
}

/** Avance de n images avec une entrée constante ; renvoie tous les évènements émis. */
export function run(room: Room, s: SimState, input: InputMask, n: number): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < n; i++) {
    step(room, s, input);
    events.push(...s.events);
    s.events.length = 0;
  }
  return events;
}

export function fresh(room: Room): SimState {
  return createState(room);
}
