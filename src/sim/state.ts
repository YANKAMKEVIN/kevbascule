import type { Phase } from '../core/types';
import type { Room } from '../data/room';

export type SimEvent =
  | { type: 'jump'; x: number; y: number }
  | { type: 'walljump'; x: number; y: number; dir: number }
  | { type: 'land'; x: number; y: number; speed: number }
  | { type: 'swap'; phase: Phase }
  | { type: 'swapDenied' }
  | { type: 'tick'; phase: Phase }
  | { type: 'spring'; x: number; y: number }
  | { type: 'crumble'; tx: number; ty: number }
  | { type: 'death'; x: number; y: number }
  | { type: 'respawn' }
  | { type: 'gear'; x: number; y: number }
  | { type: 'won' };

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
  /** Index de la plateforme mobile sous les pieds (-1 sinon). */
  onMover: number;
  coyote: number;
  buffer: number;
  wallLock: number;
  lockDir: number;
  /** Peut encore couper le saut en relâchant (saut à hauteur variable). */
  canCut: boolean;
  facing: 1 | -1;
  /** -1/1 : glisse contre un mur à gauche/droite. */
  wallSlide: number;
}

/** État complet d'une tentative : 100 % JSON, rejouable à l'identique. */
export interface SimState {
  /** Images depuis le début de la tentative (pilote plateformes et métronome). */
  frame: number;
  /** Images depuis l'entrée dans la salle, morts comprises (chrono). */
  total: number;
  phase: Phase;
  player: PlayerState;
  /** Minuteur par tuile friable : 0 intacte, >0 se fissure, <0 cassée (revient à 0). */
  crumbles: number[];
  /** Rouage d'or porté (perdu si on meurt avant la sortie). */
  gear: boolean;
  won: boolean;
  /** 0 = vivant, sinon images écoulées depuis la mort. */
  dead: number;
  deaths: number;
  prevInput: number;
  events: SimEvent[];
}

export function freshPlayer(room: Room): PlayerState {
  return {
    x: room.spawn.x,
    y: room.spawn.y,
    vx: 0,
    vy: 0,
    grounded: true,
    onMover: -1,
    coyote: 0,
    buffer: 0,
    wallLock: 0,
    lockDir: 0,
    canCut: false,
    facing: 1,
    wallSlide: 0,
  };
}

export function createState(room: Room): SimState {
  return {
    frame: 0,
    total: 0,
    phase: room.startPhase,
    player: freshPlayer(room),
    crumbles: new Array<number>(room.crumbleCount).fill(0),
    gear: false,
    won: false,
    dead: 0,
    deaths: 0,
    prevInput: 0,
    events: [],
  };
}

/** Recommence la tentative (après une mort) sans remettre le chrono à zéro. */
export function resetAttempt(room: Room, s: SimState): void {
  s.frame = 0;
  s.phase = room.startPhase;
  s.player = freshPlayer(room);
  s.crumbles.fill(0);
  s.gear = false;
  s.dead = 0;
  s.prevInput = 0;
}

export function cloneState(s: SimState): SimState {
  return { ...s, player: { ...s.player }, crumbles: s.crumbles.slice(), events: [] };
}
