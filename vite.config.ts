import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

/** Fichiers mis en cache dès l'installation : page, code, illustrations et polices latines (woff2). */
export const precached = (file: string): boolean =>
  file !== 'sw.js' && (/\.(html|js|css|webp|png|svg|webmanifest)$/.test(file) || /-latin-\d+-normal-[\w-]+\.woff2$/.test(file));

/**
 * Hors ligne : le service worker reçoit la liste des fichiers construits (avant : seuls les fichiers
 * déjà affichés étaient en cache, les décors des mondes jamais visités manquaient hors ligne) et un
 * nom de cache propre à la version (les anciennes versions sont effacées).
 */
function precache(): Plugin {
  let outDir = 'dist';
  return {
    name: 'bascule-precache',
    apply: 'build',
    configResolved(c) {
      outDir = c.build.outDir;
    },
    closeBundle() {
      const walk = (dir: string): string[] =>
        readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
      const files = walk(outDir)
        .map((f) => relative(outDir, f).split('\\').join('/'))
        .filter(precached)
        .sort();
      const urls = files.map((f) => (f === 'index.html' ? './' : f));
      const hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(join(outDir, f)));
      const sw = join(outDir, 'sw.js');
      const src = readFileSync(sw, 'utf8');
      const out = src
        .replace("const PRECACHE = [];", `const PRECACHE = ${JSON.stringify(urls)};`)
        .replace("'bascule-dev'", `'bascule-${pkg.version}-${hash.digest('hex').slice(0, 10)}'`);
      if (out === src) throw new Error('sw.js : liste de pré-cache introuvable');
      writeFileSync(sw, out);
    },
  };
}

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: { target: 'es2020', assetsInlineLimit: 0, chunkSizeWarningLimit: 600 },
  plugins: [precache()],
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    coverage: { provider: 'v8', include: ['src/**'] },
  },
});
