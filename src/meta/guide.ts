import type { Room } from '../data/room';

/**
 * Premier geste guidé : la toute première salle sert de tutoriel. Une main fantôme montre le bouton ▶
 * (avancer), puis le bouton ⬆ (sauter par-dessus les pointes). Une règle à la fois, apprise en jouant ;
 * une fois les deux gestes faits, le guidage ne revient plus (drapeau `guideDone` de la sauvegarde).
 */
export type GuideStep = 'avancer' | 'sauter';

/** Salle tutoriel. */
export const GUIDE_ROOM = '1-1';

/** Pixels (de la simulation) parcourus pour compter le premier pas. */
export const MOVE_PX = 6;

/** Bouton tactile désigné par chaque étape (data-pad du HUD). */
export const GUIDE_PAD: Readonly<Record<GuideStep, string>> = { avancer: 'pad-right', sauter: 'pad-jump' };

/** Tic s'est éloigné de son point de départ (dans un sens ou dans l'autre). */
export function hasMoved(room: Room, x: number): boolean {
  return Math.abs(x - room.spawn.x) >= MOVE_PX;
}

/**
 * Étape à montrer, ou null. Arguments simples (aucun objet alloué : appelé à chaque image).
 * `done` : guidage déjà terminé sur cet appareil ; `moved`, `jumped` : gestes déjà faits dans la salle.
 */
export function guideStep(done: boolean, roomId: string | null, moved: boolean, jumped: boolean): GuideStep | null {
  if (done || roomId !== GUIDE_ROOM) return null;
  if (!moved) return 'avancer';
  if (!jumped) return 'sauter';
  return null;
}

/** Les deux gestes sont faits dans la salle tutoriel : on retient que le guidage est fini. */
export function guideFinished(done: boolean, roomId: string | null, moved: boolean, jumped: boolean): boolean {
  return !done && roomId === GUIDE_ROOM && moved && jumped;
}

/** Main fantôme (index pointé vers le haut), dessinée dans une boîte de 64 × 64 ; bout du doigt en (29, 7). */
export const HAND_PATH =
  'M24 30V12a5 5 0 0110 0v14l12.6 3.2A6 6 0 0151 35.6L49 50a8 8 0 01-8 7H30.5a8 8 0 01-6.4-3.2L13.6 39.7a4.4 4.4 0 016.8-5.5L24 38z';
