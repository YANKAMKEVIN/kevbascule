import { IN_DOWN, IN_JUMP, IN_LEFT, IN_RIGHT, IN_SWAP, Tile } from '../core/types';
import type { InputMask } from '../core/types';
import { COLS, ROWS, TILE } from '../data/room';
import type { Room } from '../data/room';
import { PHYS } from '../sim/physics';
import { cloneState, createState } from '../sim/state';
import type { SimState } from '../sim/state';
import { step } from '../sim/step';
import { MinHeap } from './heap';

export interface SolveOptions {
  /** Exiger le rouage d'or avant la sortie. */
  gear: boolean;
  /** Nombre d'images pendant lesquelles chaque action est tenue. */
  hold: number;
  maxNodes: number;
  /** Poids de l'heuristique (plus grand = plus glouton, plus rapide). */
  weight: number;
  /** Appelé pour chaque état exploré (diagnostic). */
  onVisit?: (s: SimState) => void;
}

export interface SolveResult {
  inputs: InputMask[] | null;
  nodes: number;
}

const DEFAULTS: SolveOptions = { gear: false, hold: 4, maxNodes: 400_000, weight: 2.5 };

/** Distances (en cases) jusqu'à une cible, par parcours en largeur sur la grille. */
export function distanceField(room: Room, tx: number, ty: number): Float32Array {
  const dist = new Float32Array(COLS * ROWS).fill(Infinity);
  const free = (x: number, y: number): boolean => {
    const t = room.grid[y * COLS + x];
    return t !== Tile.Solid;
  };
  const queue: number[] = [];
  const start = ty * COLS + tx;
  dist[start] = 0;
  queue.push(start);
  for (let qi = 0; qi < queue.length; qi++) {
    const c = queue[qi] as number;
    const cx = c % COLS;
    const cy = Math.floor(c / COLS);
    const d = dist[c] as number;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || !free(nx, ny)) continue;
        const n = ny * COLS + nx;
        const nd = d + (dx !== 0 && dy !== 0 ? 1.41 : 1);
        if (nd < (dist[n] as number)) {
          dist[n] = nd;
          queue.push(n);
        }
      }
    }
  }
  return dist;
}

function cellOf(x: number, y: number): number {
  const cx = Math.min(COLS - 1, Math.max(0, Math.floor(x / TILE)));
  const cy = Math.min(ROWS - 1, Math.max(0, Math.floor(y / TILE)));
  return cy * COLS + cx;
}

function stateKey(room: Room, s: SimState, period: number): string {
  const p = s.player;
  let k = `${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.vx * 2)},${Math.round(p.vy * 2)},${p.grounded ? 1 : 0}${s.phase}${p.wallLock}${p.coyote > 0 ? 1 : 0}${p.canCut ? 1 : 0}${s.prevInput & IN_JUMP ? 1 : 0}${s.gear ? 1 : 0}`;
  if (period > 0) k += `,${s.frame % period}`;
  if (room.crumbleCount > 0) {
    for (const c of s.crumbles) k += c === 0 ? '0' : c > 0 ? 'f' : String.fromCharCode(97 + Math.floor(-c / 15));
  }
  return k;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/** Période commune des éléments animés (plateformes, métronome), 0 si la salle est statique. */
export function roomPeriod(room: Room): number {
  let l = 0;
  const add = (p: number): void => {
    l = l === 0 ? p : (l * p) / gcd(l, p);
  };
  for (const m of room.movers) add(m.period);
  if (room.metronome) add(room.metronome * 2);
  return l;
}

function actionsFor(room: Room): InputMask[][] {
  const hasOneWay = room.grid.includes(Tile.OneWay);
  const dirs = [0, IN_LEFT, IN_RIGHT];
  const out: number[][] = [];
  for (const d of dirs) {
    for (const j of [0, IN_JUMP]) {
      out.push([d | j]);
      if (room.swap) out.push([d | j | IN_SWAP]);
    }
  }
  if (hasOneWay) out.push([IN_DOWN], [IN_DOWN | IN_LEFT], [IN_DOWN | IN_RIGHT]);
  return out;
}

/**
 * Cherche une suite d'entrées qui termine la salle (A* pondéré sur la vraie simulation).
 * Le bot n'utilise que les entrées d'un joueur : gauche, droite, saut, bascule, bas.
 */
export function solve(room: Room, options: Partial<SolveOptions> = {}): SolveResult {
  const o = { ...DEFAULTS, ...options };
  const exitCell = cellOf(room.exit.x + 4, room.exit.y + 12);
  const toExit = distanceField(room, exitCell % COLS, Math.floor(exitCell / COLS));
  const gearCell = room.gear ? cellOf(room.gear.x + 3, room.gear.y + 3) : -1;
  const toGear = o.gear && room.gear ? distanceField(room, gearCell % COLS, Math.floor(gearCell / COLS)) : null;
  const gearToExit = gearCell >= 0 ? (toExit[gearCell] as number) : 0;
  const framesPerCell = TILE / PHYS.run;
  const h = (s: SimState): number => {
    const c = cellOf(s.player.x + PHYS.w / 2, s.player.y + PHYS.h / 2);
    const d = toGear && !s.gear ? (toGear[c] as number) + gearToExit : (toExit[c] as number);
    return Number.isFinite(d) ? d * framesPerCell : 1e6;
  };
  const period = roomPeriod(room);
  const actions = actionsFor(room);

  const states: SimState[] = [];
  const parent: number[] = [];
  const action: number[] = [];
  const g: number[] = [];
  const seen = new Set<string>();
  const heap = new MinHeap();
  const root = createState(room);
  states.push(root);
  parent.push(-1);
  action.push(-1);
  g.push(0);
  seen.add(stateKey(room, root, period));
  heap.push(0, h(root));

  const rebuild = (idx: number, tail: InputMask[]): InputMask[] => {
    const chunks: InputMask[][] = [];
    let i = idx;
    while (i > 0) {
      const a = actions[action[i] as number] as InputMask[];
      const frames: InputMask[] = [];
      for (let k = 0; k < o.hold; k++) frames.push(k === 0 ? (a[0] as number) : (a[0] as number) & ~IN_SWAP);
      chunks.push(frames);
      i = parent[i] as number;
    }
    return chunks.reverse().flat().concat(tail);
  };

  while (heap.size > 0 && states.length < o.maxNodes) {
    const idx = heap.pop() as number;
    const base = states[idx] as SimState;
    for (let ai = 0; ai < actions.length; ai++) {
      const mask = (actions[ai] as InputMask[])[0] as number;
      const s = cloneState(base);
      let done = -1;
      for (let k = 0; k < o.hold; k++) {
        step(room, s, k === 0 ? mask : mask & ~IN_SWAP);
        if (s.dead > 0) break;
        if (s.won) {
          done = k;
          break;
        }
      }
      s.events.length = 0;
      if (s.dead > 0) continue;
      if (s.won && (!o.gear || s.gear)) {
        const tail: InputMask[] = [];
        for (let k = 0; k <= done; k++) tail.push(k === 0 ? mask : mask & ~IN_SWAP);
        return { inputs: rebuild(idx, tail), nodes: states.length };
      }
      if (s.won) continue;
      const key = stateKey(room, s, period);
      if (seen.has(key)) continue;
      seen.add(key);
      o.onVisit?.(s);
      const ni = states.length;
      states.push(s);
      parent.push(idx);
      action.push(ai);
      const ng = (g[idx] as number) + o.hold;
      g.push(ng);
      heap.push(ni, ng + o.weight * h(s));
    }
  }
  return { inputs: null, nodes: states.length };
}
