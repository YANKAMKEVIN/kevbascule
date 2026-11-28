import { defineConfig, devices } from '@playwright/test';

// Port configurable (machines partagées) ; 4317 par défaut.
const PORT = Number(process.env.PW_PORT ?? 4317);

// Aucune relance automatique : un test qui ne passe qu'au second essai est un vrai défaut à corriger.
// Les tests attendent des états (écran, position de Tic), jamais des durées ; PW_CPU_LENT=4 le vérifie.

export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  timeout: 240_000,
  fullyParallel: false,
  workers: process.env.CI ? 1 : 2,
  retries: 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    // En local (conteneur), on réutilise le Chromium préinstallé ; en CI, celui de Playwright.
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
  webServer: { command: `npx vite preview --port ${PORT} --strictPort`, port: PORT, reuseExistingServer: false },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    { name: 'ordinateur', use: { ...devices['Desktop Chrome'] }, testIgnore: /campagne/ },
  ],
});
