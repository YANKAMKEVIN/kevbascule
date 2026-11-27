// Vérifie les salles d'un monde : le solveur doit trouver la sortie, avec et sans rouage d'or.
// Usage : npx tsx tools/check.ts <monde> [index]   -> écrit tools/out/w<monde>.json
import { mkdirSync, writeFileSync } from 'node:fs';
import { roomsOfWorld } from '../src/data/levels';
import { solve } from '../src/bot/solver';
import { encodeInputs, runInputs } from '../src/bot/replay';
import type { WorldId } from '../src/core/types';

const world = Number(process.argv[2]) as WorldId;
const only = process.argv[3] !== undefined ? Number(process.argv[3]) : -1;
mkdirSync('tools/out', { recursive: true });
mkdirSync("tools/out/rooms", { recursive: true });
for (const room of roomsOfWorld(world)) {
  if (only >= 0 && room.index !== only) continue;
  const res: string[] = [];
  const entry = { base: '', gear: null as string | null };
  let ok = true;
  for (const gear of room.gear ? [false, true] : [false]) {
    const t = Date.now();
    let r = solve(room, { gear, maxNodes: 600_000 });
    if (!r.inputs) r = solve(room, { gear, maxNodes: 900_000, hold: 6, weight: 4 });
    if (!r.inputs) r = solve(room, { gear, maxNodes: 900_000, hold: 3, weight: 3 });
    const ms = Date.now() - t;
    if (!r.inputs) { ok = false; res.push(`${gear ? 'rouage' : 'base'}: ÉCHEC (${r.nodes} nœuds, ${ms} ms)`); continue; }
    const s = runInputs(room, r.inputs);
    if (!s.won || (gear && !s.gear)) { ok = false; res.push(`${gear ? 'rouage' : 'base'}: REPLAY KO`); continue; }
    const enc = encodeInputs(r.inputs);
    if (gear) entry.gear = enc; else entry.base = enc;
    res.push(`${gear ? 'rouage' : 'base'}: ${(r.inputs.length / 60).toFixed(1)} s (${r.nodes} nœuds, ${ms} ms)`);
  }
  if (ok) writeFileSync(`tools/out/rooms/${room.id}.json`, JSON.stringify(entry));
  console.log(`${ok ? '✓' : '✗'} ${room.id} ${room.name} — ${res.join(' | ')}`);
}

