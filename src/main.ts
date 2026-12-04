import '@fontsource/nunito/400.css';
import '@fontsource/nunito/700.css';
import './ui/police.css';
import './ui/styles.css';
import './ui/cadran.css';
import './ui/ecrans.css';
import './ui/fenetres.css';
import './ui/hud.css';
import './ui/grille.css';
import { App } from './game/app';
import type { KeyValueStore } from './save/save';
import { memoryStore } from './save/save';
import { initNatif, isNative } from './native/natif';

/** localStorage s'il est utilisable, sinon une mémoire (la partie ne survivra pas à la page). */
function storage(): { store: KeyValueStore; persistent: boolean } {
  try {
    const k = '__bascule_test__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return { store: localStorage, persistent: true };
  } catch {
    return { store: memoryStore(), persistent: false };
  }
}

const root = document.getElementById('app') as HTMLElement;
const { store, persistent } = storage();
const app = new App(root, store, persistent);
(window as unknown as { __bascule: unknown }).__bascule = app.debug();
// Appli Android : bouton retour comme Échap, pause quand l'appli passe derrière.
initNatif({ etatRetour: () => app.screen, retour: () => app.escape(), veille: (c) => app.veille(c) });

// Dans l'appli, les fichiers sont déjà embarqués : pas de service worker.
if ('serviceWorker' in navigator && import.meta.env.PROD && !isNative()) {
  window.addEventListener('load', () => void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined));
}
