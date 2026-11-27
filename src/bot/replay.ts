import type { InputMask } from '../core/types';
import type { Room } from '../data/room';
import { createState } from '../sim/state';
import type { SimState } from '../sim/state';
import { step } from '../sim/step';

/** Compresse une suite d'entrées en « masque*répétitions » séparés par des virgules. */
export function encodeInputs(inputs: InputMask[]): string {
  const parts: string[] = [];
  let i = 0;
  while (i < inputs.length) {
    const m = inputs[i] as number;
    let n = 1;
    while (inputs[i + n] === m) n++;
    parts.push(n === 1 ? String(m) : `${m}*${n}`);
    i += n;
  }
  return parts.join(',');
}

export function decodeInputs(text: string): InputMask[] {
  const out: InputMask[] = [];
  if (!text) return out;
  for (const part of text.split(',')) {
    const [m, n] = part.split('*');
    const mask = Number(m);
    const count = n === undefined ? 1 : Number(n);
    if (!Number.isInteger(mask) || !Number.isInteger(count) || count < 1) throw new Error(`Replay invalide : ${part}`);
    for (let k = 0; k < count; k++) out.push(mask);
  }
  return out;
}

/** Rejoue des entrées depuis le début de la salle ; renvoie l'état final. */
export function runInputs(room: Room, inputs: InputMask[], extra = 0): SimState {
  const s = createState(room);
  for (const m of inputs) {
    step(room, s, m);
    s.events.length = 0;
    if (s.won) return s;
  }
  for (let k = 0; k < extra && !s.won; k++) {
    step(room, s, 0);
    s.events.length = 0;
  }
  return s;
}
