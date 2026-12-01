import { AudioEngine } from '../audio/audio';
import { decodeInputs } from '../bot/replay';
import type { WorldId } from '../core/types';
import { ROOMS, roomById } from '../data/levels';
import type { Room } from '../data/room';
import { REPLAYS } from '../data/replays';
import { worldById } from '../data/worlds';
import { DeviceTracker } from '../input/device';
import { InputHub } from '../input/input';
import { isRoomUnlocked, recordResult } from '../meta/progress';
import { loadImage } from '../render/assets';
import { FrameBudget } from '../render/budget';
import { Renderer } from '../render/renderer';
import { defaultSave, loadSave, writeSave } from '../save/save';
import type { KeyValueStore } from '../save/save';
import type { SaveData, Settings } from '../save/schema';
import { clear, h } from '../ui/dom';
import { GuideCoach } from '../ui/guide';
import { MenuLegend } from '../ui/hints';
import { Hud } from '../ui/hud';
import { MenuNav } from '../ui/menunav';
import { SaveNotice, Toast } from '../ui/notice';
import { roomsScreen, titleScreen, worldsScreen } from '../ui/menus';
import type { MenuActions } from '../ui/menus';
import { endingOverlay, introOverlay, optionsOverlay, pauseOverlay, resultOverlay } from '../ui/overlays';
import { Session } from './session';
import type { SessionResult } from './session';

const isTouch = (): boolean => typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

/** Application : navigation entre écrans, salle en cours, sauvegarde, audio. */
export class App {
  readonly save: SaveData;
  readonly audio = new AudioEngine();
  readonly input = new InputHub();
  private renderer: Renderer;
  private session: Session | null = null;
  private hud: Hud;
  private ui: HTMLElement;
  private overlay: HTMLElement | null = null;
  private last = 0;
  private touch = isTouch();
  private budget = new FrameBudget();
  private notice: SaveNotice;
  private toast = new Toast();
  private nav: MenuNav;
  /** Dernier moyen de jeu utilisé : décide des indications affichées (Entrée, Ⓐ ou doigt). */
  readonly device: DeviceTracker;
  private legend = new MenuLegend();
  private legendFor: HTMLElement | null | undefined = undefined;
  private guide: GuideCoach;
  /** Nom de l'écran affiché (lu par les tests de bout en bout). */
  screen = 'titre';
  turbo = 1;

  /** `persistent` est faux quand le navigateur refuse le stockage (la partie vit alors en mémoire). */
  constructor(private root: HTMLElement, private store: KeyValueStore, persistent = true) {
    const loaded = loadSave(store);
    this.save = loaded.data;
    this.notice = new SaveNotice(persistent);
    const canvas = h('canvas.game');
    this.ui = h('div.ui');
    this.hud = new Hud(() => this.pause(), (m) => this.input.setTouch(m));
    this.guide = new GuideCoach(root, (k) => this.hud.pads.get(k), () => this.save.guideDone, () => {
      this.save.guideDone = true;
      this.persist();
    });
    this.hud.el.append(this.guide.tip);
    root.append(canvas, this.hud.el, this.ui, this.legend.el, this.toast.el);
    this.device = new DeviceTracker(this.touch ? 'tactile' : 'clavier', (d) => (root.dataset.device = d));
    root.dataset.device = this.device.current;
    this.device.attach(window);
    this.renderer = new Renderer(canvas);
    this.input.attach(window);
    this.input.menuActive = () => this.menuActive();
    this.input.onPause = () => this.escape();
    this.nav = new MenuNav(() => this.overlay ?? this.ui, () => this.menuActive(), () => this.input.holdPad());
    this.nav.attach(window);
    this.input.onRestart = () => this.session && !this.overlay && this.session.restart();
    this.applySettings(this.save.settings);
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('pointerdown', () => this.audio.unlock(), { passive: true });
    window.addEventListener('keydown', () => this.audio.unlock());
    document.addEventListener('visibilitychange', () => this.veille(document.hidden));
    this.resize();
    for (const n of ['titre.webp', 'tic.png', 'monde1.webp']) void loadImage(n);
    this.showTitle();
    const first = this.notice.start(loaded.source);
    if (first) this.toast.show(first, 9000);
    requestAnimationFrame(this.tick);
  }

  private resize(): void {
    const L = this.renderer.resize(window.innerWidth, window.innerHeight, this.touch);
    this.root.style.setProperty('--room-x', `${L.x}px`);
    this.root.style.setProperty('--room-y', `${L.y}px`);
    this.root.style.setProperty('--room-w', `${L.w}px`);
    this.root.style.setProperty('--room-h', `${L.h}px`);
    this.root.classList.toggle('portrait', L.portrait);
    this.root.classList.toggle('touch', this.touch);
  }

  /** Rappel de requestAnimationFrame créé une seule fois (aucune fermeture allouée par image). */
  private readonly tick = (t: number): void => this.loop(t);

  private loop(t: number): void {
    const dt = this.last ? t - this.last : 16.7;
    this.last = t;
    const pads = this.input.pads();
    this.device.pads(pads);
    this.input.pollStart(pads);
    this.nav.poll(pads, t);
    this.refreshLegend();
    if (this.session) {
      if (!this.session.paused && this.budget.sample(dt)) {
        this.renderer.quality = 'eco';
        this.resize();
      }
      this.session.turbo = this.turbo;
      this.session.frame(dt);
      this.hud.update(this.session.s);
    }
    this.guide.update(this.session, this.screen === 'jeu');
    requestAnimationFrame(this.tick);
  }

  /** Légende des menus : recalculée seulement quand l'écran ou la fenêtre affichés changent. */
  private refreshLegend(): void {
    const root = this.menuActive() ? (this.overlay ?? (this.ui.firstElementChild as HTMLElement | null)) : null;
    if (root === this.legendFor) return;
    this.legendFor = root;
    this.legend.update(root);
  }

  private persist(): void {
    const kind = this.notice.written(writeSave(this.store, this.save));
    if (kind) this.toast.show(kind);
  }

  /** Un menu (écran ou fenêtre) est à l'écran : la manette et les flèches y déplacent le curseur. */
  private menuActive(): boolean {
    return !this.session || this.overlay !== null;
  }

  /** Arrière-plan (onglet caché, appli derrière) : son coupé, doigts relâchés, salle en pause. */
  veille(cachee: boolean): void {
    if (cachee) {
      this.audio.suspend();
      this.hud.touch.clear();
      if (this.session && !this.overlay) this.pause();
    } else this.audio.resume();
  }

  /** Échap, P ou Start (et le bouton retour du téléphone) : pause en jeu, reprise depuis la pause, sinon « revenir » dans les menus. */
  escape(): void {
    this.nav.engage();
    if (this.session && !this.overlay) this.pause();
    else if (this.screen === 'pause') this.closeOverlay();
    else this.nav.back();
  }

  applySettings(s: Settings): void {
    this.save.settings = s;
    this.audio.setVolumes(s.sfx, s.music);
    this.renderer.shakeEnabled = s.shake;
    if (this.session) {
      this.session.speed = s.speed;
      this.hud.showTimer(s.timer);
    }
  }

  private menuActions(): MenuActions {
    return {
      play: (r) => this.play(r),
      worlds: () => this.showWorlds(),
      rooms: (w) => this.showRooms(w),
      options: () => this.showOptions(),
      title: () => this.showTitle(),
      sound: (n) => this.audio.ui(n),
    };
  }

  private setScreen(name: string, el: HTMLElement | null): void {
    this.screen = name;
    clear(this.ui);
    this.overlay = null;
    if (el) this.ui.append(el);
  }

  showTitle(): void {
    this.endSession();
    this.audio.setTheme('menu');
    this.setScreen('titre', titleScreen(this.save, this.menuActions()));
  }

  showWorlds(): void {
    this.endSession();
    this.audio.setTheme('menu');
    this.setScreen('mondes', worldsScreen(this.save, this.menuActions()));
  }

  showRooms(world: WorldId): void {
    this.endSession();
    this.audio.setTheme(world);
    void loadImage(`${worldById(world).art}.webp`);
    this.setScreen('salles', roomsScreen(this.save, world, this.menuActions()));
  }

  private endSession(): void {
    this.session = null;
    this.hud.el.classList.remove('on');
    this.input.stopScript();
  }

  private showOverlay(name: string, el: HTMLElement): void {
    this.screen = name;
    if (this.overlay) this.overlay.remove();
    this.overlay = el;
    this.ui.append(el);
  }

  private closeOverlay(): void {
    this.overlay?.remove();
    this.overlay = null;
    if (this.session) {
      this.session.paused = false;
      this.screen = 'jeu';
    }
  }

  play(room: Room): void {
    if (!isRoomUnlocked(this.save, room)) return;
    const world = worldById(room.world);
    this.setScreen('jeu', null);
    this.audio.setTheme(room.world);
    this.input.reset();
    this.session = new Session(room, world, this.renderer, this.audio, this.input, {
      onFinish: (r) => this.finish(room, r),
      haptic: (ms) => this.save.settings.haptics && navigator.vibrate?.(ms),
    });
    this.session.speed = this.save.settings.speed;
    this.hud.setRoom(room, this.save.settings.timer);
    this.hud.el.classList.add('on');
    this.hud.showControls(this.touch);
    if (!this.save.introsSeen.includes(room.world) && room.index === 0) {
      this.session.paused = true;
      this.save.introsSeen.push(room.world);
      this.persist();
      this.showOverlay('intro', introOverlay(world, () => this.closeOverlay()));
    }
  }

  pause(): void {
    if (!this.session || this.overlay) return;
    const s = this.session;
    s.paused = true;
    this.audio.ui('click');
    this.showOverlay(
      'pause',
      pauseOverlay(s.room, {
        resume: () => this.closeOverlay(),
        restart: () => {
          s.restart();
          this.closeOverlay();
        },
        ghost: () => {
          s.toggleGhost();
          this.closeOverlay();
        },
        ghostOn: s.ghost !== null,
        options: () => this.showOptions(),
        quit: () => this.showRooms(s.room.world),
      }),
    );
  }

  private finish(room: Room, r: SessionResult): void {
    const out = recordResult(this.save, room, r);
    this.save.stats.deaths += r.deaths;
    this.save.stats.jumps += r.jumps;
    this.save.stats.swaps += r.swaps;
    this.save.stats.frames += r.frames;
    this.persist();
    if (out.newMedal) this.audio.ui('medal');
    if (out.unlockedWorld || out.unlockedHidden) this.audio.ui('unlock');
    const next = this.nextAfter(room);
    const showResult = (): void =>
      this.showOverlay(
        'resultat',
        resultOverlay(room, r, out, this.save, {
          hasNext: next !== null,
          upcoming: next,
          next: () => next && this.play(next),
          retry: () => this.play(room),
          rooms: () => this.showRooms(room.world),
        }),
      );
    if (room.world === 8 && room.index === 9 && !this.save.endingSeen) {
      this.save.endingSeen = true;
      this.persist();
      this.showOverlay('fin', endingOverlay(this.save, showResult));
    } else showResult();
  }

  private nextAfter(room: Room): Room | null {
    const i = ROOMS.indexOf(room);
    for (let k = i + 1; k < ROOMS.length; k++) {
      const r = ROOMS[k] as Room;
      if (isRoomUnlocked(this.save, r)) return r;
    }
    return null;
  }

  showOptions(): void {
    const back = this.screen;
    this.showOverlay(
      'options',
      optionsOverlay(this.save.settings, {
        change: (s) => {
          this.applySettings(s);
          this.persist();
        },
        reset: () => {
          Object.assign(this.save, defaultSave());
          // Réglages remis à zéro : le son et les effets suivent tout de suite (avant : volumes d'avant l'effacement).
          this.applySettings(this.save.settings);
          this.persist();
          this.showTitle();
        },
        close: () => {
          this.persist();
          if (this.session && (back === 'pause' || back === 'jeu')) {
            this.overlay?.remove();
            this.overlay = null;
            this.pause();
          } else if (back === 'titre') this.showTitle();
          else this.closeOverlay();
        },
      }),
    );
  }

  /** Accès pour les tests de bout en bout : le bot rejoue sa solution dans le vrai jeu. */
  debug(): Record<string, unknown> {
    return {
      screen: () => this.screen,
      state: () => this.session?.s ?? null,
      room: () => this.session?.room.id ?? null,
      autoplay: (withGear: boolean) => {
        const s = this.session;
        if (!s) return false;
        const r = REPLAYS[s.room.id];
        const text = r ? (withGear && r.gear ? r.gear : r.base) : null;
        if (!text) return false;
        s.restart();
        this.input.play(decodeInputs(text));
        return true;
      },
      turbo: (n: number) => (this.turbo = n),
      goto: (id: string) => {
        const r = roomById(id);
        if (!isRoomUnlocked(this.save, r)) return false;
        this.play(r);
        return true;
      },
      save: () => this.save,
      quality: () => this.renderer.quality,
      volumes: () => this.audio.volumes,
      shake: () => this.renderer.shakeEnabled,
      saveOk: () => this.notice.ok,
      guide: () => this.guide.step,
      roomById,
    };
  }
}
