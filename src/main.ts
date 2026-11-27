import '@fontsource/fraunces/600.css';
import '@fontsource/fraunces/800.css';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/700.css';
import './ui/styles.css';
import { App } from './game/app';
import type { KeyValueStore } from './save/save';
import { memoryStore } from './save/save';

function storage(): KeyValueStore {
  try {
    const k = '__bascule_test__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return localStorage;
  } catch {
    return memoryStore();
  }
}

const root = document.getElementById('app') as HTMLElement;
const app = new App(root, storage());
(window as unknown as { __bascule: unknown }).__bascule = app.debug();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined));
}
