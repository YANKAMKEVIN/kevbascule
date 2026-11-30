/** Bouton retour d'Android (et glisser du bord gauche sur iOS) : ce qu'il fait selon l'écran (logique pure, testée). */
export type ActionRetour = 'quitter' | 'echap';

/**
 * Comme Échap ou B à la manette : en salle, la pause ; dans la pause, la reprise ; dans un menu ou
 * une fenêtre, son bouton « Retour » (mondes → titre, salles → mondes, réglages, résultat → salles).
 * Seul l'écran titre ferme l'appli, comme le veut Android.
 */
export function actionRetour(ecran: string): ActionRetour {
  return ecran === 'titre' ? 'quitter' : 'echap';
}

export type EtatRetour = string;
