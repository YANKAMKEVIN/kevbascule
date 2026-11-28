import { test as base, expect } from '@playwright/test';

/**
 * `test` commun aux tests de bout en bout.
 * PW_CPU_LENT=4 ralentit le processeur de la page d'un facteur 4 (machine de CI chargée, vieux téléphone) :
 * c'est ainsi qu'on vérifie que les tests ne dépendent d'aucune durée et n'ont pas besoin de « retries ».
 */
export const test = base.extend<{ cpuLent: void }>({
  cpuLent: [
    async ({ page, browserName }, use) => {
      const rate = Number(process.env.PW_CPU_LENT ?? 0);
      if (rate > 1 && browserName === 'chromium') {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate });
      }
      await use();
    },
    { auto: true },
  ],
});

export { expect };
