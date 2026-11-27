/** Chargement paresseux des illustrations ; le jeu reste jouable si une image manque. */
const cache = new Map<string, HTMLImageElement | null>();
const pending = new Map<string, Promise<HTMLImageElement | null>>();

export const assetUrl = (name: string): string => new URL(`${import.meta.env.BASE_URL}assets/${name}`, document.baseURI).href;

export function loadImage(name: string): Promise<HTMLImageElement | null> {
  const hit = pending.get(name);
  if (hit) return hit;
  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      cache.set(name, img);
      resolve(img);
    };
    img.onerror = () => {
      cache.set(name, null);
      resolve(null);
    };
    img.src = assetUrl(name);
  });
  pending.set(name, p);
  return p;
}

/** Image déjà chargée, sinon null (et lance le chargement). */
export function image(name: string): HTMLImageElement | null {
  const img = cache.get(name);
  if (img === undefined) void loadImage(name);
  return img ?? null;
}
