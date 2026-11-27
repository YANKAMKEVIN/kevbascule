import { ROOM_H, ROOM_W } from '../data/room';

export interface Layout {
  /** Rectangle de la salle dans la fenêtre (pixels CSS). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Pixels CSS par unité de jeu. */
  scale: number;
  portrait: boolean;
}

/**
 * Place la salle (16:9) dans la fenêtre. En paysage elle est centrée (les commandes tactiles
 * occupent les marges) ; en portrait elle est collée en haut et les commandes vont dessous.
 */
export function computeLayout(vw: number, vh: number, touch: boolean): Layout {
  const portrait = vh > vw;
  if (portrait) {
    const scale = vw / ROOM_W;
    const h = ROOM_H * scale;
    const top = touch ? Math.max(56, Math.min((vh - h) * 0.3, vh * 0.18)) : (vh - h) / 2;
    return { x: 0, y: Math.round(top), w: vw, h, scale, portrait };
  }
  const margin = touch ? 0.9 : 0.96;
  const scale = Math.min((vw * margin) / ROOM_W, (vh * 0.94) / ROOM_H);
  const w = ROOM_W * scale;
  const h = ROOM_H * scale;
  return { x: Math.round((vw - w) / 2), y: Math.round((vh - h) / 2), w, h, scale, portrait };
}
