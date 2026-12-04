import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AMBER, AZURE } from '../../src/render/tiles';
import { type Deficiency, contrast, deltaE, hex, simulate } from './support/vision';

const ui = (name: string): string => readFileSync(new URL(`../../src/ui/${name}`, import.meta.url), 'utf8');
const css = ui('styles.css');
const token = (name: string) => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`jeton introuvable : ${name}`);
  return hex(m[1]!);
};
/** Couleur rgba composée sur un fond opaque. */
const over = (fg: [number, number, number], a: number, bg: [number, number, number]) => fg.map((v, i) => Math.round(v * a + bg[i]! * (1 - a))) as [number, number, number];

describe('palette du cadran : les quatre teintes de la planche', () => {
  it('bleu émail, laiton, émail blanc cassé, acier bleui', () => {
    expect(token('email-bleu')).toEqual(hex('#1F4E79'));
    expect(token('laiton')).toEqual(hex('#C9A227'));
    expect(token('email')).toEqual(hex('#F3EDDC'));
    expect(token('acier')).toEqual(hex('#12161C'));
  });
});

describe('palette : lisibilité (4,5:1 au moins)', () => {
  it('textes sombres sur l’émail (plaques, cartouches, guichets), y compris l’émail ombré', () => {
    for (const bg of ['email', 'email-ombre'] as const) {
      for (const fg of ['email-bleu', 'acier', 'gris-acier', 'rouge-email'] as const) {
        expect(contrast(token(fg), token(bg)), `${fg} sur ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(contrast(token('acier'), hex('#fbf8ee')), 'chiffres des guichets').toBeGreaterThanOrEqual(4.5);
  });
  it('textes clairs sur le bleu émail et sur l’acier bleui (cartouches, consigne, légende, alerte)', () => {
    expect(contrast(token('email'), token('email-bleu'))).toBeGreaterThanOrEqual(4.5);
    for (const bg of ['acier', 'acier-2'] as const) {
      for (const fg of ['email', 'gris-clair', 'laiton', 'amber', 'azure'] as const) {
        expect(contrast(token(fg), token(bg)), `${fg} sur ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(contrast(hex('#d6dbe2'), token('acier'))).toBeGreaterThanOrEqual(4.5);
  });
  it('le laiton reste un filet : jamais un fond de bouton, jamais une couleur de texte sur l’émail', () => {
    const all = ['styles.css', 'cadran.css', 'ecrans.css', 'fenetres.css', 'hud.css', 'grille.css'].map(ui).join('\n');
    expect(all).not.toMatch(/--fond:\s*var\(--laiton\)/);
    expect(all).not.toMatch(/--texte:\s*var\(--laiton\)/);
    // Sur l'émail, les pictogrammes dorés passent au laiton foncé (3:1 au moins, c'est un pictogramme).
    expect(contrast(token('laiton-fonce'), token('email'))).toBeGreaterThanOrEqual(3);
    expect(ui('ecrans.css')).toContain('.panel .ico.gold { color: var(--laiton-fonce); }');
  });
  it('noms de phase lisibles sur l’Ambre et sur l’Azur', () => {
    for (const bg of ['amber', 'azure'] as const) expect(contrast(token('acier'), token(bg)), bg).toBeGreaterThanOrEqual(4.5);
  });
  it('l’invite « Touche pour commencer » ne s’estompe pas sous 4,5:1 en clignotant', () => {
    const fen = ui('fenetres.css');
    expect(fen).toMatch(/\.tap \{[^}]*background: var\(--email-bleu\); color: var\(--email\)/);
    expect(fen).toContain('@keyframes blink { 50% { opacity: 0.85; } }');
    // Pire cas : toute la bande (fond et texte) à 85 % d'opacité sur la plaque d'émail.
    const bg = over(token('email-bleu'), 0.85, token('email'));
    const fg = over(token('email'), 0.85, token('email'));
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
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
