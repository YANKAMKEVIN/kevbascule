/** Types partagés par la simulation, le rendu et l'interface. */

/** 0 = phase Ambre (jour), 1 = phase Azur (nuit). */
export type Phase = 0 | 1;

/** Bits d'entrée d'une image de simulation (une replay est une suite de ces masques). */
export const IN_LEFT = 1;
export const IN_RIGHT = 2;
export const IN_JUMP = 4;
export const IN_SWAP = 8;
export const IN_DOWN = 16;

export type InputMask = number;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Codes des tuiles de la grille d'une salle. */
export const enum Tile {
  Empty = 0,
  Solid = 1,
  Amber = 2,
  Azure = 3,
  SpikeUp = 4,
  SpikeDown = 5,
  SpikeLeft = 6,
  SpikeRight = 7,
  Spring = 8,
  Crumble = 9,
  OneWay = 10,
}

export type WorldId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
