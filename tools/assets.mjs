// Pipeline d'images : PNG bruts générés par Codex -> WebP optimisés dans public/assets.
// Usage : node tools/assets.mjs <dossier_des_png_bruts>
import sharp from 'sharp';
import { mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const SRC = process.argv[2];
if (!SRC || !existsSync(SRC)) {
  console.error('Usage : node tools/assets.mjs <dossier>');
  process.exit(1);
}
const OUT = 'public/assets';
mkdirSync(OUT, { recursive: true });

/** id -> [largeur, qualité] */
const SPEC = {
  titre: [1600, 78],
  fin: [1600, 78],
  monde1: [1280, 74],
  monde2: [1280, 74],
  monde3: [1280, 74],
  monde4: [1280, 74],
  monde5: [1280, 74],
  monde6: [1280, 74],
  monde7: [1280, 74],
  monde8: [1280, 74],
};
for (const [id, [w, q]] of Object.entries(SPEC)) {
  const src = join(SRC, `${id}.png`);
  if (!existsSync(src)) { console.warn('manquant', id); continue; }
  await sharp(src).resize({ width: w }).webp({ quality: q }).toFile(join(OUT, `${id}.webp`));
  // Vignette pour la carte des mondes.
  if (id.startsWith('monde')) await sharp(src).resize({ width: 480 }).webp({ quality: 70 }).toFile(join(OUT, `${id}-mini.webp`));
}
// Héros : portrait (menus) et sprite de jeu détouré.
const heros = join(SRC, 'heros.png');
if (existsSync(heros)) {
  await sharp(heros).trim().resize({ width: 420 }).webp({ quality: 85, alphaQuality: 90 }).toFile(join(OUT, 'heros.webp'));
  await sharp(heros).trim().resize({ width: 96 }).png({ compressionLevel: 9 }).toFile(join(OUT, 'tic.png'));
}
console.log('ok');
