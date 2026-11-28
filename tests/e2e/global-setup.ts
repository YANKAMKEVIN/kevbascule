import type { FullConfig } from '@playwright/test';

/**
 * Machine partagée : on vérifie que le serveur lancé sert bien Bascule (et pas un autre jeu
 * qui occuperait le même port) avant de lancer le moindre test.
 */
export default async function globalSetup(config: FullConfig): Promise<void> {
  const url = config.projects[0]?.use.baseURL;
  if (!url) throw new Error('baseURL manquante');
  const html = await (await fetch(url)).text();
  if (!/<title>Bascule<\/title>/.test(html) || !html.includes('Horloge-Monde')) {
    throw new Error(`Le serveur de ${url} ne sert pas Bascule : port déjà occupé par une autre application ?`);
  }
}
