import { h } from './dom';

export const NOTICES = {
  indisponible: 'Stockage indisponible (navigation privée ?) : ta progression sera perdue en fermant la page.',
  echec: 'Sauvegarde impossible (stockage plein ?) : ta progression reste gardée tant que la page est ouverte.',
  retablie: 'Sauvegarde rétablie : ta progression est de nouveau enregistrée.',
  secours: 'Sauvegarde abîmée : la copie de secours a été chargée.',
} as const;

export type NoticeKind = keyof typeof NOTICES;

/**
 * Décide quand prévenir le joueur de l'état de la sauvegarde, sans le harceler :
 * un message au premier échec, un autre quand l'écriture remarche, rien tant que rien ne change.
 */
export class SaveNotice {
  private failing = false;

  constructor(private persistent: boolean) {}

  /** Message de démarrage (stockage absent ou copie de secours chargée), ou null. */
  start(source: 'principale' | 'secours' | 'neuve'): NoticeKind | null {
    if (!this.persistent) return 'indisponible';
    return source === 'secours' ? 'secours' : null;
  }

  /** Résultat d'une écriture : message à afficher, ou null. */
  written(ok: boolean): NoticeKind | null {
    // Sans stockage, on a prévenu au démarrage ; chaque écriture « réussit » en mémoire.
    if (!this.persistent) return null;
    if (ok === !this.failing) return null;
    this.failing = !ok;
    return ok ? 'retablie' : 'echec';
  }

  get ok(): boolean {
    return this.persistent && !this.failing;
  }
}

/**
 * Bandeau de message discret, lu par les lecteurs d'écran ; se ferme seul. Il ne capte aucun toucher
 * (il ne doit jamais masquer le bouton pause ni les commandes).
 */
export class Toast {
  readonly el: HTMLElement;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.el = h('div.toast', { role: 'status', 'aria-live': 'polite', 'data-testid': 'alerte-sauvegarde' });
  }

  show(kind: NoticeKind, ms = 7000): void {
    this.el.textContent = NOTICES[kind];
    this.el.dataset.kind = kind;
    this.el.classList.add('on');
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.hide(), ms);
  }

  hide(): void {
    this.el.classList.remove('on');
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
