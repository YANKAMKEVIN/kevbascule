/** Petites fonctions mathématiques déterministes (aucun appel trigonométrique dans la simulation). */

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

export const approach = (v: number, target: number, step: number): number =>
  v < target ? Math.min(target, v + step) : Math.max(target, v - step);

export const sign = (v: number): -1 | 0 | 1 => (v > 0 ? 1 : v < 0 ? -1 : 0);

export function overlaps(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Onde triangle adoucie entre 0 et 1 (pour les plateformes mobiles). */
export function pingPong(frame: number, period: number, offset = 0): number {
  const u = (((frame + offset) % period) + period) % period / period;
  const s = u < 0.5 ? u * 2 : 2 - u * 2;
  return s * s * (3 - 2 * s);
}

/** Hachage FNV-1a 32 bits (somme de contrôle de la sauvegarde). */
export function fnv1a(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Formate des images (60 par seconde) en « m:ss.cc ». */
export function formatTime(frames: number): string {
  const totalCs = Math.floor((frames * 100) / 60);
  const cs = totalCs % 100;
  const s = Math.floor(totalCs / 100) % 60;
  const m = Math.floor(totalCs / 6000);
  return `${m}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}
