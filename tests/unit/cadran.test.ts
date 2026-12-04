import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mainLabel, TITLE_ENTRIES, VERBE } from '../../src/meta/menu';
import { angleCadran, CRAN, cranSuivant, tourner } from '../../src/ui/cadran';
import { romain } from '../../src/ui/romain';

const src = (path: string): string => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

describe('chiffres romains du cadran', () => {
  it('les douze heures', () => {
    expect(Array.from({ length: 12 }, (_, i) => romain(i + 1))).toEqual(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']);
  });
  it('formes soustractives et grands nombres', () => {
    expect(romain(14)).toBe('XIV');
    expect(romain(49)).toBe('XLIX');
    expect(romain(88)).toBe('LXXXVIII');
    expect(romain(1994)).toBe('MCMXCIV');
    expect(romain(3999)).toBe('MMMCMXCIX');
  });
  it('hors du système romain : le nombre tel quel, jamais une chaîne vide', () => {
    expect(romain(0)).toBe('0');
    expect(romain(-3)).toBe('-3');
    expect(romain(2.5)).toBe('2.5');
    expect(romain(4000)).toBe('4000');
  });
});

describe('vocabulaire : on remonte l’horloge', () => {
  it('le verbe du jeu remplace « Jouer »', () => {
    expect(VERBE).toBe('Remonter');
    expect(mainLabel(false, '1-1')).toBe('Remonter');
    expect(mainLabel(true, '1-4')).toBe('Remonter · 1-4');
    expect(mainLabel(true, null)).toBe('Remonter encore');
  });
  it('les trois entrées du cadran, dans l’ordre des heures', () => {
    expect(TITLE_ENTRIES.map((e) => e.id)).toEqual(['jouer', 'mondes', 'options']);
    expect(TITLE_ENTRIES.map((e) => e.label)).toEqual(['Remonter', 'Les mondes', 'Options']);
  });
  it('plus aucun « Jouer » ni « Continuer · » dans les écrans', () => {
    for (const f of ['ui/menus.ts', 'ui/overlays.ts', 'ui/hud.ts', 'ui/cadran.ts', 'meta/menu.ts']) {
      expect(src(f), f).not.toMatch(/'Jouer'|Continuer ·/);
    }
  });
});

describe('cadran tournant', () => {
  it('un cran de couronne vaut une heure (30°) ; l’heure I est sous l’index au repos', () => {
    expect(CRAN).toBe(30);
    expect(angleCadran(1)).toBe(-30);
    expect(angleCadran(3)).toBe(-90);
  });
  it('la couronne passe à l’entrée suivante et reboucle après la dernière', () => {
    expect(cranSuivant(0, 3)).toBe(1);
    expect(cranSuivant(1, 3)).toBe(2);
    expect(cranSuivant(2, 3)).toBe(0);
    expect(cranSuivant(0, 0)).toBe(0);
  });
  it('à la couronne, le disque tourne toujours dans le même sens (de III à I par XII)', () => {
    let angle = angleCadran(1);
    angle = tourner(angle, 1, 2, true);
    expect(angle).toBe(-60);
    angle = tourner(angle, 2, 3, true);
    expect(angle).toBe(-90);
    angle = tourner(angle, 3, 1, true);
    expect(angle).toBe(-390);
    // Même position à l'écran que l'angle de repos de l'heure I.
    expect(((angle % 360) + 360) % 360).toBe(((angleCadran(1) % 360) + 360) % 360);
  });
  it('au curseur (clavier, manette), il prend le plus court, dans les deux sens', () => {
    expect(tourner(-90, 3, 2, false)).toBe(-60);
    expect(tourner(-30, 1, 3, false)).toBe(-90);
    expect(tourner(-390, 1, 1, false)).toBe(-390);
  });
});

describe('habillage : matière, police, mouvement', () => {
  const css = ['styles.css', 'cadran.css', 'ecrans.css', 'fenetres.css', 'hud.css', 'grille.css'].map((f) => src(`ui/${f}`)).join('\n');
  it('Federo embarquée en woff2 seulement, aucune police servie par un tiers', () => {
    const police = src('ui/police.css');
    expect(police).toContain("font-family: 'Federo'");
    expect(police).toContain("url('@fontsource/federo/files/federo-latin-400-normal.woff2') format('woff2')");
    expect(police).not.toMatch(/\.woff['")]/);
    expect(police).toContain('OFL');
    expect(css + police + src('main.ts') + readFileSync(new URL('../../index.html', import.meta.url), 'utf8')).not.toMatch(/fonts\.googleapis|fonts\.gstatic|Fraunces/i);
    expect(css).toMatch(/--titre: 'Federo'/);
  });
  it('la trotteuse avance par à-coups et s’arrête en mouvement réduit, comme le disque et la molette', () => {
    const cadran = src('ui/cadran.css');
    expect(cadran).toContain('.trotteuse { fill: var(--email-bleu); animation: trotteuse 60s steps(60) infinite; }');
    const reduit = cadran.slice(cadran.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduit).toContain('.trotteuse { animation: none; }');
    expect(reduit).toMatch(/\.cadran-disque, \.couronne-molette::before, \.btn\.heure::after \{ transition: none; \}/);
  });
  it('les mouvements ne passent que par transform et opacity', () => {
    for (const m of css.matchAll(/@keyframes [\w-]+ \{(.*)\}\s*$/gm)) {
      const props = [...m[1]!.matchAll(/([a-z-]+)\s*:/g)].map((x) => x[1]);
      expect(props.every((p) => p === 'transform' || p === 'opacity'), m[0]).toBe(true);
    }
    expect(css).not.toMatch(/transition:[^;]*(width|height|top|left|background|box-shadow)/);
    expect(css).not.toContain('backdrop-filter');
  });
  it('composants du moule retirés : ni bouton doré, ni pastilles arrondies, ni dégradé ambre', () => {
    expect(css).not.toMatch(/#ffd27a|#d98a2b|#ffe3a6/i);
    expect(css).not.toMatch(/\.btn[^{]*\{[^}]*border-radius: 1[0-9]px/);
    expect(css).not.toMatch(/\.hud-phase[^{]*\{[^}]*border-radius: 99px/);
    expect(css).not.toMatch(/\.(toast|legend|guide-tip|reward|badge)\s*\{[^}]*border-radius: (1[0-9]|99)px/);
  });
});
