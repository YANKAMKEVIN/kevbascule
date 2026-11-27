import { buildRoom } from '../src/data/room';
import { solve } from '../src/bot/solver';
const W = '#'.repeat(32);
const L = (s: string) => ('#' + s).padEnd(31, '.').slice(0, 31) + '#';
function room(rows: string[]): string[] { return [W, ...Array(17 - rows.length).fill(L('')), ...rows]; }
function test(name: string, map: string[]) {
  const r = buildRoom({ name, map, swap: false }, 1, 0, false);
  const t = Date.now(); const res = solve(r, { maxNodes: 150000 });
  console.log(name, res.inputs ? 'OK ' + res.inputs.length : 'FAIL', res.nodes, Date.now() - t + 'ms');
}
for (const h of [3, 4, 5]) {
  const rows = [L('...............E')];
  for (let i = 0; i < h; i++) rows.push(L('...............#######'));
  rows[rows.length - 1] = L('....P..........#######');
  rows.push(W);
  test('climb' + h, room(rows));
}
for (const gap of [4, 5, 6, 7]) {
  test('gap' + gap, room([L('...P' + '.'.repeat(5 + gap + 3) + 'E'), ('#'.repeat(10) + '^'.repeat(gap)).padEnd(32, '#')]));
}
for (const wd of [1, 2, 3]) {
  const rows = [L('.'.repeat(wd) + '..E'), L('.'.repeat(wd) + '####')];
  for (let i = 0; i < 9; i++) rows.push(L('.'.repeat(wd) + '#'));
  rows.push(L('P' + '.'.repeat(wd - 1) + '#'));
  rows.push(W);
  test('chimney' + wd + 'x10', room(rows));
}
// single wall climb: wall on the right of open space
{
  const rows = [L('......E'), L('......#####')];
  for (let i = 0; i < 8; i++) rows.push(L('......#'));
  rows.push(L('P.....#'));
  rows.push(W);
  test('singlewall', room(rows));
}
