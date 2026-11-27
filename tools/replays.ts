// Rassemble les solutions du solveur (tools/out/rooms/*.json) dans src/data/replays.json.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { ROOMS } from '../src/data/levels';
const out: Record<string, { base: string; gear: string | null }> = {};
const missing: string[] = [];
for (const r of ROOMS) {
  const f = `tools/out/rooms/${r.id}.json`;
  if (!existsSync(f)) { missing.push(r.id); continue; }
  out[r.id] = JSON.parse(readFileSync(f, 'utf8'));
}
writeFileSync('src/data/replays.json', JSON.stringify(out, null, 1) + '\n');
console.log(`${Object.keys(out).length} salles résolues, manquantes : ${missing.join(' ') || 'aucune'}`);
