import { Tile } from '../core/types';
import type { WorldId } from '../core/types';

/** Dimensions d'une salle (un écran, 16:9). */
export const COLS = 32;
export const ROWS = 18;
export const TILE = 8;
export const ROOM_W = COLS * TILE;
export const ROOM_H = ROWS * TILE;

/** Plateforme mobile : traversable par le dessous, solide par le dessus. */
export interface MoverDef {
  /** Position de départ (tuiles). */
  x: number;
  y: number;
  /** Largeur (tuiles). */
  w: number;
  /** Déplacement total (tuiles). */
  dx: number;
  dy: number;
  /** Durée d'un aller-retour (images). */
  period: number;
  /** Décalage de départ (images). */
  offset?: number;
}

/** Courant d'air : pousse le joueur tant qu'il est dedans. */
export interface WindDef {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Accélération par image (pixels). */
  fx: number;
  fy: number;
}

export interface RoomDef {
  /** Titre affiché à l'entrée de la salle. */
  name: string;
  /** 18 lignes de 32 caractères. */
  map: string[];
  movers?: MoverDef[];
  winds?: WindDef[];
  /** Si présent : la phase bascule toute seule toutes les N images (la bascule manuelle est coupée). */
  metronome?: number;
  /** Bascule manuelle autorisée (par défaut : selon le monde). */
  swap?: boolean;
  /** Phase de départ. */
  startPhase?: 0 | 1;
}

/** Salle prête à jouer (grille décodée). */
export interface Room {
  id: string;
  world: WorldId;
  /** Index dans le monde (0..9) ; 10 = Face cachée. */
  index: number;
  hidden: boolean;
  name: string;
  grid: Uint8Array;
  spawn: { x: number; y: number };
  exit: { x: number; y: number; w: number; h: number };
  gear: { x: number; y: number; w: number; h: number } | null;
  movers: MoverDef[];
  winds: WindDef[];
  metronome: number;
  swap: boolean;
  startPhase: 0 | 1;
  /** Nombre de tuiles friables (pour dimensionner l'état). */
  crumbleCount: number;
  /** Index de tuile friable pour chaque case (-1 sinon). */
  crumbleIndex: Int16Array;
  /** Case (index de grille) de chaque tuile friable. */
  crumbleTiles: number[];
}

const CHAR_TILE: Record<string, Tile> = {
  '.': Tile.Empty,
  ' ': Tile.Empty,
  '#': Tile.Solid,
  A: Tile.Amber,
  B: Tile.Azure,
  '^': Tile.SpikeUp,
  v: Tile.SpikeDown,
  '<': Tile.SpikeLeft,
  '>': Tile.SpikeRight,
  S: Tile.Spring,
  '~': Tile.Crumble,
  '=': Tile.OneWay,
  P: Tile.Empty,
  E: Tile.Empty,
  G: Tile.Empty,
};

/** Décode une salle ; lève une erreur explicite si la carte est mal formée. */
export function buildRoom(def: RoomDef, world: WorldId, index: number, worldSwap: boolean): Room {
  const id = index >= 10 ? `${world}-X` : `${world}-${index + 1}`;
  if (def.map.length !== ROWS) throw new Error(`Salle ${id} : ${def.map.length} lignes au lieu de ${ROWS}`);
  const grid = new Uint8Array(COLS * ROWS);
  const crumbleIndex = new Int16Array(COLS * ROWS).fill(-1);
  let crumbleCount = 0;
  const crumbleTiles: number[] = [];
  let spawn: Room['spawn'] | null = null;
  let exit: Room['exit'] | null = null;
  let gear: Room['gear'] = null;
  def.map.forEach((raw, y) => {
    // Une ligne courte est complétée par des cases vides avant son dernier caractère (souvent le mur de droite) ;
    // une ligne trop longue est raccourcie de la même façon.
    const line = raw.length === COLS ? raw : raw.slice(0, -1).padEnd(COLS - 1, '.').slice(0, COLS - 1) + raw.slice(-1);
    for (let x = 0; x < COLS; x++) {
      const ch = line[x] as string;
      const t = CHAR_TILE[ch];
      if (t === undefined) throw new Error(`Salle ${id} : caractère inconnu « ${ch} » en ${x},${y}`);
      grid[y * COLS + x] = t;
      if (t === Tile.Crumble) {
        crumbleIndex[y * COLS + x] = crumbleCount++;
        crumbleTiles.push(y * COLS + x);
      }
      if (ch === 'P') spawn = { x: x * TILE + 1, y: (y + 1) * TILE - 7 };
      if (ch === 'E') exit = { x: x * TILE, y: y * TILE - TILE, w: TILE, h: TILE * 2 };
      if (ch === 'G') gear = { x: x * TILE + 1, y: y * TILE + 1, w: TILE - 2, h: TILE - 2 };
    }
  });
  if (!spawn) throw new Error(`Salle ${id} : pas de départ P`);
  if (!exit) throw new Error(`Salle ${id} : pas de sortie E`);
  return {
    id,
    world,
    index,
    hidden: index >= 10,
    name: def.name,
    grid,
    spawn,
    exit,
    gear,
    movers: def.movers ?? [],
    winds: def.winds ?? [],
    metronome: def.metronome ?? 0,
    swap: def.metronome ? false : (def.swap ?? worldSwap),
    startPhase: def.startPhase ?? 0,
    crumbleCount,
    crumbleIndex,
    crumbleTiles,
  };
}
