import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AMBER, AZURE } from '../../src/render/tiles';
import { type Deficiency, contrast, deltaE, hex, simulate } from './support/vision';

const css = readFileSync(new URL('../../src/ui/styles.css', import.meta.url), 'utf8');
const grille = readFileSync(new URL('../../src/ui/grille.css', import.meta.url), 'utf8');
const token = (name: string) => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`jeton introuvable : ${name}`);
  return hex(m[1]!);
};
/** Couleur rgba composée sur un fond opaque. */
const over = (fg: [number, number, number], a: number, bg: [number, number, number]) => fg.map((v, i) => Math.round(v * a + bg[i]! * (1 - a))) as [number, number, number];

describe('palette : lisibilité (4,5:1 au moins)', () => {
  it('textes clairs sur la nuit et sur les panneaux', () => {
    for (const bg of ['ink', 'ink-2'] as const) {
      for (const fg of ['cream', 'muted', 'amber', 'azure'] as const) {
        expect(contrast(token(fg), token(bg)), `${fg} sur ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  it('texte brun du bouton d’action sur tout son dégradé ambre', () => {
    for (const stop of ['#ffd27a', '#ffb547', '#d98a2b']) expect(contrast(hex('#2a1606'), hex(stop)), stop).toBeGreaterThanOrEqual(4.5);
  });
  it('boutons discrets, consigne du guidage, récompense : lisibles sur leur fond composé', () => {
    const quiet = over([16, 20, 42], 0.66, [255, 255, 255]); // pire cas : verre posé sur un décor blanc
    expect(contrast(token('cream'), quiet)).toBeGreaterThanOrEqual(4.5);
    const tip = over([16, 20, 42], 0.94, [255, 255, 255]);
    expect(contrast(token('cream'), tip)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(hex('#ffd27a'), token('ink-2'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(hex('#d9d2e6'), token('ink'))).toBeGreaterThanOrEqual(4.5);
    expect(grille).toContain('.btn.quiet { background: rgba(16, 20, 42, 0.66)');
  });
  it('l’invite « Touche pour commencer » ne s’estompe plus sous 4,5:1 en clignotant', () => {
    expect(css).toMatch(/\.tap \{ color: var\(--cream\)/);
    expect(contrast(over(token('cream'), 0.72, token('ink')), token('ink'))).toBeGreaterThanOrEqual(4.5);
  });
});

describe('palette : daltonisme', () => {
  it('Ambre et Azur (la règle de la Bascule) restent distincts dans chaque simulation (ΔE ≥ 10)', () => {
    for (const d of ['protanopie', 'deutéranopie', 'tritanopie'] as Deficiency[]) {
      expect(deltaE(simulate(hex(AMBER), d), simulate(hex(AZURE), d)), d).toBeGreaterThanOrEqual(10);
      expect(deltaE(simulate(token('amber'), d), simulate(token('azure'), d)), `jetons en ${d}`).toBeGreaterThanOrEqual(10);
    }
  });
  it('la couleur n’est jamais seule : motif propre à chaque bloc, nom de la phase écrit dans le HUD', () => {
    const tiles = readFileSync(new URL('../../src/render/tiles.ts', import.meta.url), 'utf8');
    expect(tiles).toContain("drawPhaseBlock(a1, x, y, AMBER, true, 'barre')");
    expect(tiles).toContain("drawPhaseBlock(z1, x, y, AZURE, true, 'anneau')");
    const hud = readFileSync(new URL('../../src/ui/hud.ts', import.meta.url), 'utf8');
    expect(hud).toContain("s.phase === 0 ? 'Ambre' : 'Azur'");
  });
});
