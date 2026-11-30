import type { SimEvent } from '../sim/state';
import { Music } from './music';
import type { ThemeId } from './music';
import { midi, noise, noiseBuffer, tone } from './synth';

export type UiSound = 'click' | 'open' | 'back' | 'deny' | 'clear' | 'medal' | 'unlock';

/** Moteur audio : tout est synthétisé en WebAudio (aucun fichier son). Démarre au premier geste. */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private music: Music | null = null;
  private last = new Map<string, number>();
  private sfxVolume = 0.8;
  private musicVolume = 0.55;
  private pendingTheme: ThemeId = 'menu';

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.connect(ctx.destination);
    this.sfxBus = ctx.createGain();
    this.musicBus = ctx.createGain();
    this.sfxBus.connect(comp);
    this.musicBus.connect(comp);
    this.noiseBuf = noiseBuffer(ctx, 2);
    this.music = new Music(ctx, this.musicBus, this.noiseBuf);
    this.applyVolumes();
    this.music.setTheme(this.pendingTheme);
    this.music.start();
  }

  /** Volumes en vigueur (lus par les tests de bout en bout). */
  get volumes(): { sfx: number; music: number } {
    return { sfx: this.sfxVolume, music: this.musicVolume };
  }

  setVolumes(sfx: number, music: number): void {
    this.sfxVolume = sfx;
    this.musicVolume = music;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.sfxBus || !this.musicBus) return;
    this.sfxBus.gain.value = this.sfxVolume * 0.9;
    this.musicBus.gain.value = this.musicVolume * 0.7;
  }

  setTheme(id: ThemeId): void {
    this.pendingTheme = id;
    this.music?.setTheme(id);
  }

  suspend(): void {
    void this.ctx?.suspend();
  }

  resume(): void {
    void this.ctx?.resume();
  }

  private gate(key: string, minGap: number): boolean {
    if (!this.ctx) return false;
    const now = this.ctx.currentTime;
    if (now - (this.last.get(key) ?? -1) < minGap) return false;
    this.last.set(key, now);
    return true;
  }

  ui(name: UiSound): void {
    const ctx = this.ctx;
    const out = this.sfxBus;
    if (!ctx || !out || !this.gate(name, 0.03)) return;
    const t = ctx.currentTime;
    switch (name) {
      case 'click':
        tone(ctx, out, { type: 'triangle', freq: 880, freqEnd: 1320, start: t, dur: 0.06, gain: 0.1 });
        break;
      case 'open':
        tone(ctx, out, { type: 'sine', freq: 520, freqEnd: 780, start: t, dur: 0.12, gain: 0.12 });
        break;
      case 'back':
        tone(ctx, out, { type: 'sine', freq: 700, freqEnd: 460, start: t, dur: 0.1, gain: 0.1 });
        break;
      case 'deny':
        tone(ctx, out, { type: 'square', freq: 180, freqEnd: 120, start: t, dur: 0.14, gain: 0.05, filter: 900 });
        break;
      case 'clear':
        [72, 76, 79, 84].forEach((n, i) => tone(ctx, out, { type: 'triangle', freq: midi(n), start: t + i * 0.1, dur: 0.6, gain: 0.12 }));
        break;
      case 'medal':
        [84, 88, 91, 96].forEach((n, i) => tone(ctx, out, { type: 'sine', freq: midi(n), start: t + i * 0.07, dur: 0.8, gain: 0.08 }));
        break;
      case 'unlock':
        [60, 67, 72, 79, 84].forEach((n, i) => tone(ctx, out, { type: 'triangle', freq: midi(n), start: t + i * 0.09, dur: 0.9, gain: 0.09 }));
        break;
    }
  }

  onEvent(ev: SimEvent): void {
    const ctx = this.ctx;
    const out = this.sfxBus;
    const buf = this.noiseBuf;
    if (!ctx || !out || !buf) return;
    const t = ctx.currentTime;
    switch (ev.type) {
      case 'jump':
        tone(ctx, out, { type: 'square', freq: 330, freqEnd: 620, start: t, dur: 0.09, gain: 0.035, filter: 2200 });
        break;
      case 'walljump':
        tone(ctx, out, { type: 'square', freq: 420, freqEnd: 760, start: t, dur: 0.09, gain: 0.035, filter: 2400 });
        noise(ctx, out, buf, t, 0.05, 0.05, 3000, 2);
        break;
      case 'land':
        if (ev.speed > 1.5 && this.gate('land', 0.05)) noise(ctx, out, buf, t, 0.07, 0.06 + ev.speed * 0.015, 500, 1, 'lowpass');
        break;
      case 'swap':
      case 'tick': {
        const up = ev.phase === 0;
        const base = ev.type === 'tick' ? 79 : 76;
        tone(ctx, out, { type: 'sine', freq: midi(up ? base : base + 7), start: t, dur: 0.45, gain: 0.09 });
        tone(ctx, out, { type: 'triangle', freq: midi(up ? base + 12 : base - 5), start: t + 0.03, dur: 0.35, gain: 0.05 });
        if (ev.type === 'tick') tone(ctx, out, { type: 'sine', freq: midi(base + 19), start: t, dur: 1.2, gain: 0.03 });
        break;
      }
      case 'swapDenied':
        this.ui('deny');
        break;
      case 'spring':
        tone(ctx, out, { type: 'sine', freq: 220, freqEnd: 880, start: t, dur: 0.22, gain: 0.12 });
        break;
      case 'crumble':
        if (this.gate('crumble', 0.08)) noise(ctx, out, buf, t, 0.25, 0.08, 900, 2);
        break;
      case 'death':
        noise(ctx, out, buf, t, 0.35, 0.2, 1200, 0.8);
        tone(ctx, out, { type: 'sawtooth', freq: 400, freqEnd: 60, start: t, dur: 0.35, gain: 0.07, filter: 1600 });
        [1200, 1700, 2300].forEach((f, i) => tone(ctx, out, { type: 'triangle', freq: f, start: t + 0.02 + i * 0.03, dur: 0.08, gain: 0.03 }));
        break;
      case 'respawn':
        tone(ctx, out, { type: 'sine', freq: midi(67), freqEnd: midi(79), start: t, dur: 0.25, gain: 0.06 });
        break;
      case 'gear':
        [88, 91, 96].forEach((n, i) => tone(ctx, out, { type: 'triangle', freq: midi(n), start: t + i * 0.05, dur: 0.4, gain: 0.08 }));
        break;
      case 'won':
        this.ui('clear');
        break;
    }
  }
}
