import { midi, noise, tone } from './synth';

interface Theme {
  root: number;
  scale: number[];
  chords: number[][];
  bpm: number;
  /** Cloche (carillon) en plus de l'arpège. */
  bell?: boolean;
}

export type ThemeId = 'menu' | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

const THEMES: Record<string, Theme> = {
  menu: { root: 57, scale: [0, 2, 4, 7, 9, 12, 14], chords: [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]], bpm: 72, bell: true },
  1: { root: 60, scale: [0, 2, 4, 7, 9, 12, 14], chords: [[0, 4, 7], [5, 9, 12], [-3, 0, 4], [7, 11, 14]], bpm: 96 },
  2: { root: 62, scale: [0, 2, 4, 7, 9, 12, 16], chords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], bpm: 100, bell: true },
  3: { root: 59, scale: [0, 2, 4, 6, 7, 11, 12], chords: [[0, 4, 7], [2, 6, 9], [-1, 2, 7], [-3, 0, 4]], bpm: 92 },
  4: { root: 55, scale: [0, 3, 5, 7, 10, 12, 15], chords: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -1, 2]], bpm: 112 },
  5: { root: 57, scale: [0, 2, 3, 7, 9, 12, 14], chords: [[0, 3, 7], [5, 8, 12], [3, 7, 10], [7, 10, 14]], bpm: 88 },
  6: { root: 58, scale: [0, 2, 3, 5, 7, 10, 12], chords: [[0, 3, 7], [-2, 2, 5], [3, 7, 10], [5, 8, 12]], bpm: 120, bell: true },
  7: { root: 61, scale: [0, 2, 4, 7, 9, 11, 14], chords: [[0, 4, 7], [-1, 2, 7], [-3, 0, 4], [5, 9, 12]], bpm: 84 },
  8: { root: 60, scale: [0, 2, 4, 5, 7, 9, 11, 12], chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [9, 12, 16]], bpm: 108, bell: true },
};

/** Musique générative : nappe, basse, arpège pincé et cloches, un thème par monde. */
export class Music {
  private theme: Theme = THEMES.menu as Theme;
  private nextTime = 0;
  private stepIndex = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  intensity = 0.4;

  constructor(private ctx: AudioContext, private out: AudioNode, private noiseBuf: AudioBuffer) {}

  setTheme(id: ThemeId): void {
    this.theme = THEMES[String(id)] ?? (THEMES.menu as Theme);
  }

  start(): void {
    if (this.timer) return;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 90);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private schedule(): void {
    const ctx = this.ctx;
    const th = this.theme;
    const stepDur = 60 / th.bpm / 2;
    while (this.nextTime < ctx.currentTime + 0.3) {
      const t = this.nextTime;
      const s = this.stepIndex;
      const bar = Math.floor(s / 8) % th.chords.length;
      const chord = th.chords[bar] as number[];
      if (s % 8 === 0) {
        for (const n of chord) tone(ctx, this.out, { type: 'triangle', freq: midi(th.root - 12 + n), start: t, dur: stepDur * 8.2, gain: 0.04, attack: 0.5, filter: 1000, detune: (Math.random() - 0.5) * 10 });
        tone(ctx, this.out, { type: 'sine', freq: midi(th.root - 24 + (chord[0] as number)), start: t, dur: stepDur * 3.5, gain: 0.11, attack: 0.02 });
      }
      if (s % 8 === 4) tone(ctx, this.out, { type: 'sine', freq: midi(th.root - 24 + (chord[1] as number)), start: t, dur: stepDur * 2, gain: 0.07 });
      const density = 0.5 + this.intensity * 0.4;
      if (s % 2 === 0 && Math.random() < density) {
        const deg = th.scale[(s * 3 + bar * 2 + Math.floor(Math.random() * 2)) % th.scale.length] as number;
        tone(ctx, this.out, { type: 'triangle', freq: midi(th.root + 12 + deg), start: t, dur: stepDur * 1.6, gain: 0.028 + 0.015 * this.intensity, filter: 2800 });
      }
      if (th.bell && s % 16 === 0) {
        tone(ctx, this.out, { type: 'sine', freq: midi(th.root + 24 + (chord[2] as number)), start: t, dur: 1.6, gain: 0.025 });
        tone(ctx, this.out, { type: 'sine', freq: midi(th.root + 31 + (chord[2] as number)), start: t, dur: 1.1, gain: 0.012 });
      }
      if (this.intensity > 0.3) {
        if (s % 4 === 0) noise(ctx, this.out, this.noiseBuf, t, 0.1, 0.06 * this.intensity, 140, 1, 'lowpass');
        if (s % 2 === 1) noise(ctx, this.out, this.noiseBuf, t, 0.03, 0.02 * this.intensity, 8000, 1, 'highpass');
      }
      this.nextTime += stepDur;
      this.stepIndex++;
    }
  }
}
