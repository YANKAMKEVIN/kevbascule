// Dessine une salle et les positions explorées par le solveur : tools/out/viz-<id>.ppm
import { writeFileSync, mkdirSync } from 'node:fs';
import { roomById } from '../src/data/levels';
import { solve } from '../src/bot/solver';
import { COLS, ROWS } from '../src/data/room';
const id = process.argv[2]!;
const gear = process.argv[3] === 'g';
const room = roomById(id);
const S = 2; const Wd = COLS * 8 * S; const Ht = ROWS * 8 * S;
const img = new Uint8Array(Wd * Ht * 3);
const colors: Record<number, number[]> = { 0: [20, 20, 30], 1: [120, 110, 100], 2: [200, 140, 40], 3: [50, 120, 200], 4: [255, 0, 0], 5: [255, 0, 0], 6: [255, 0, 0], 7: [255, 0, 0], 8: [0, 255, 0], 9: [160, 90, 60], 10: [200, 200, 200] };
for (let y = 0; y < Ht; y++) for (let x = 0; x < Wd; x++) {
  const t = room.grid[Math.floor(y / 8 / S) * COLS + Math.floor(x / 8 / S)]!;
  const c = colors[t]!; const o = (y * Wd + x) * 3; img[o] = c[0]!; img[o + 1] = c[1]!; img[o + 2] = c[2]!;
}
const heat = new Float32Array(Wd * Ht);
const res = solve(room, { gear, maxNodes: 150_000, onVisit: (s) => { const x = Math.round((s.player.x + 3) * S), y = Math.round((s.player.y + 3.5) * S); if (x >= 0 && y >= 0 && x < Wd && y < Ht) heat[y * Wd + x]++; } });
for (let i = 0; i < heat.length; i++) if (heat[i]! > 0) { img[i * 3] = 255; img[i * 3 + 1] = 255; img[i * 3 + 2] = 120; }
const mark = (bx: number, by: number, c: number[]) => { for (let y = by * S; y < (by + 8) * S; y++) for (let x = bx * S; x < (bx + 8) * S; x++) if (x < Wd && y < Ht && y >= 0) { const o = (y * Wd + x) * 3; img[o] = c[0]!; img[o + 1] = c[1]!; img[o + 2] = c[2]!; } };
mark(room.exit.x, room.exit.y + 8, [255, 0, 255]); if (room.gear) mark(room.gear.x, room.gear.y, [255, 215, 0]);
mkdirSync('tools/out', { recursive: true });
writeFileSync(`tools/out/viz-${id}${gear ? "g" : ""}.ppm`, Buffer.concat([Buffer.from(`P6 ${Wd} ${Ht} 255\n`), Buffer.from(img)]));
console.log(id, res.inputs ? 'OK' : 'FAIL', res.nodes);
