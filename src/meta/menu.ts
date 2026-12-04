/** Verbe du jeu : on ne « joue » pas à Bascule, on remonte l'Horloge-Monde. */
export const VERBE = 'Remonter';

/** Entrées du cadran de l'accueil, dans l'ordre des heures (I, II, III). */
export const TITLE_ENTRIES = [
  { id: 'jouer', label: VERBE },
  { id: 'mondes', label: 'Les mondes' },
  { id: 'options', label: 'Options' },
] as const;

/** Libellé de l'entrée principale : le verbe seul, puis suivi de la salle où l'on en est, puis « encore » quand tout est fini. */
export function mainLabel(started: boolean, nextId: string | null): string {
  if (!started) return VERBE;
  return nextId ? `${VERBE} · ${nextId}` : `${VERBE} encore`;
}
