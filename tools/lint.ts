// Signale les lignes de carte qui ne font pas 32 colonnes (hors lignes vides « # »).
import { readFileSync } from 'node:fs';
for (const f of process.argv.slice(2)) {
  const lines = readFileSync(f, 'utf8').split('\n');
  lines.forEach((l, i) => {
    const t = l.trimEnd();
    if (/^[#.A-Z^v<>~=S]+$/.test(t) && t.startsWith('#') && t !== '#' && t.length !== 32) console.log(`${f}:${i + 1} (${t.length}) ${t}`);
  });
}
