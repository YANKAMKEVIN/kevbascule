const CHIFFRES: readonly (readonly [number, string])[] = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
  [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
];

/** Chiffres romains du cadran (1 à 3999) ; hors de cet intervalle, le nombre est rendu en chiffres arabes. */
export function romain(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 3999) return String(n);
  let reste = n;
  let out = '';
  for (const [valeur, lettres] of CHIFFRES) {
    while (reste >= valeur) {
      out += lettres;
      reste -= valeur;
    }
  }
  return out;
}
