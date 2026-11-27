type Child = Node | string | null | undefined | false;

/** Crée un élément DOM : h('button.primaire', { onclick }, 'Jouer'). */
export function h<K extends keyof HTMLElementTagNameMap>(
  spec: K | `${K}.${string}` | `${K}#${string}`,
  attrs: Partial<Record<string, unknown>> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const [tagAndId, ...classes] = spec.split('.');
  const [tag, id] = (tagAndId as string).split('#');
  const el = document.createElement(tag as K);
  if (id) el.id = id;
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'style' && typeof v === 'string') el.setAttribute('style', v);
    else if (k === 'html') el.innerHTML = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return el;
}

export function clear(el: HTMLElement): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

/** Icônes SVG en ligne (aucune police d'icônes). */
export const ICON = {
  gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm9 4.6v-2.2l-2.5-.5a7 7 0 0 0-.8-1.9l1.4-2.1-1.6-1.6-2.1 1.4a7 7 0 0 0-1.9-.8L13.1 3h-2.2l-.5 2.4a7 7 0 0 0-1.9.8L6.4 4.8 4.8 6.4l1.4 2.1a7 7 0 0 0-.8 1.9L3 10.9v2.2l2.4.5c.2.7.4 1.3.8 1.9l-1.4 2.1 1.6 1.6 2.1-1.4c.6.4 1.2.6 1.9.8l.5 2.4h2.2l.5-2.4c.7-.2 1.3-.4 1.9-.8l2.1 1.4 1.6-1.6-1.4-2.1c.4-.6.6-1.2.8-1.9l2.5-.5Z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 10V7a5 5 0 0 1 10 0v3h1.5v11h-13V10H7Zm2 0h6V7a3 3 0 0 0-6 0v3Z"/></svg>',
  medal: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="14" r="6" fill="currentColor"/><path fill="currentColor" opacity=".7" d="M8 2h3l2 6h-3zM16 2h-3l-2 6h3z"/></svg>',
  skull: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3a8 8 0 0 0-5 14.2V20h3v-2h1v2h2v-2h1v2h3v-2.8A8 8 0 0 0 12 3Zm-3 8a1.8 1.8 0 1 1 0 3.6A1.8 1.8 0 0 1 9 11Zm6 0a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6Z"/></svg>',
  clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm1 9.4 3.2 2-1 1.6L11 13V7h2v5.4Z"/></svg>',
  left: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15.5 4 7.5 12l8 8 1.8-1.8L11.1 12l6.2-6.2z"/></svg>',
  right: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m8.5 4 8 8-8 8-1.8-1.8 6.2-6.2-6.2-6.2z"/></svg>',
  down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m4 8.5 8 8 8-8-1.8-1.8-6.2 6.2-6.2-6.2z"/></svg>',
  jump: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3 4 12h5v8h6v-8h5z"/></svg>',
  swap: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#ffb547" d="M12 2a10 10 0 0 0 0 20Z"/><path fill="#4cc9f0" d="M12 2a10 10 0 0 1 0 20Z"/><circle cx="12" cy="12" r="3.2" fill="#10142a"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z"/></svg>',
  ghost: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7v13l3-2 2 2 2-2 2 2 2-2 3 2V9a7 7 0 0 0-7-7Zm-2.5 6.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm5 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z"/></svg>',
};

export function icon(name: keyof typeof ICON, cls = 'ico'): HTMLSpanElement {
  return h('span', { class: cls, html: ICON[name] });
}
