export const SAVE_VERSION = 3;

export interface Settings {
  music: number;
  sfx: number;
  /** Vitesse du jeu (mode Aide) : 1, 0.8 ou 0.6. */
  speed: number;
  shake: boolean;
  haptics: boolean;
  /** Afficher le chrono pendant les salles. */
  timer: boolean;
}

/** Record d'une salle. */
export interface RoomRecord {
  /** Meilleur temps (images), 0 si jamais terminée. */
  best: number;
  /** Morts lors de la meilleure partie. */
  bestDeaths: number;
  /** Rouage d'or rapporté au moins une fois. */
  gear: boolean;
  /** Terminée au moins une fois sans le mode Aide. */
  clean: boolean;
}

export interface SaveData {
  version: typeof SAVE_VERSION;
  rooms: Record<string, RoomRecord>;
  settings: Settings;
  /** Totaux de la partie. */
  stats: { deaths: number; jumps: number; swaps: number; frames: number };
  /** Mondes dont l'introduction a déjà été montrée. */
  introsSeen: number[];
  endingSeen: boolean;
  /** Premier geste guidé (main fantôme de la salle 1-1) terminé : il ne revient plus. */
  guideDone: boolean;
  /** Nombre de sauvegardes écrites (diagnostic). */
  writes: number;
}

/** Premier format (prototype) : simple liste des salles terminées et un booléen de son. */
export interface SaveDataV1 {
  version: 1;
  done: string[];
  sound: boolean;
}

export const DEFAULT_SETTINGS: Settings = { music: 0.55, sfx: 0.8, speed: 1, shake: true, haptics: true, timer: true };
