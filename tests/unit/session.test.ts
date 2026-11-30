import { describe, expect, it } from 'vitest';
import type { AudioEngine } from '../../src/audio/audio';
import { worldById } from '../../src/data/worlds';
import { ROOMS } from '../../src/data/levels';
import type { Room } from '../../src/data/room';
import { replayInputs } from '../../src/data/replays';
import { Session } from '../../src/game/session';
import type { SessionResult } from '../../src/game/session';
import { InputHub } from '../../src/input/input';
import type { Renderer } from '../../src/render/renderer';
import { createState } from '../../src/sim/state';
import type { SimState } from '../../src/sim/state';
import { step } from '../../src/sim/step';

const renderer = { setRoom() {}, onEvent() {}, tick() {}, draw() {} } as unknown as Renderer;
const audio = { onEvent() {} } as unknown as AudioEngine;

/** Joue une salle dans la vraie boucle de jeu (Session), avec des images de durée donnée. */
function playSession(room: Room, inputs: number[], frameMs: (i: number) => number): { result: SessionResult | null; state: SimState } {
  const input = new InputHub();
  let result: SessionResult | null = null;
  const session = new Session(room, worldById(room.world), renderer, audio, input, { onFinish: (r) => (result = r) });
  input.play(inputs);
  for (let i = 0; i < 200_000 && !result; i++) session.frame(frameMs(i));
  return { result, state: session.s };
}

/** Même salle, simulation pure image par image. */
function playDirect(room: Room, inputs: number[]): SimState {
  const s = createState(room);
  for (const m of inputs) {
    step(room, s, m);
    s.events.length = 0;
    if (s.won) break;
  }
  return s;
}

const snapshot = (s: SimState): string => JSON.stringify({ ...s, events: [] });

describe('boucle à pas fixe : le rendu ne change jamais la simulation', () => {
  const rates: Record<string, (i: number) => number> = {
    '30 Hz': () => 1000 / 30,
    '60 Hz': () => 1000 / 60,
    '144 Hz': () => 1000 / 144,
    'saccadé (4 à 90 ms)': (i) => [4, 16.7, 90, 7, 33, 16.7, 50][i % 7] as number,
  };
  // Une salle par monde (et sa Face cachée) suffit à couvrir chaque mécanique sous chaque cadence.
  const sample = ROOMS.filter((r) => r.index === 4 || r.index === 10);
  for (const [name, rate] of Object.entries(rates)) {
    it(`${name} : mêmes états et même chrono qu'en simulation pure`, () => {
      for (const room of sample) {
        const inputs = replayInputs(room.id, true) ?? replayInputs(room.id, false) ?? [];
        const direct = playDirect(room, inputs);
        const { result } = playSession(room, inputs, rate);
        expect(result, room.id).not.toBeNull();
        expect(result?.frames, room.id).toBe(direct.total);
        expect(result?.deaths, room.id).toBe(0);
        expect(result?.gear, room.id).toBe(direct.gear);
      }
    });
  }

  it('les 88 salles se terminent dans la vraie boucle de jeu, rouage compris', () => {
    for (const room of ROOMS) {
      const inputs = replayInputs(room.id, true) ?? replayInputs(room.id, false) ?? [];
      const { result } = playSession(room, inputs, () => 1000 / 60);
      expect(result, room.id).not.toBeNull();
      expect(result?.gear, room.id).toBe(room.gear !== null);
    }
  });

  it('l’état intermédiaire est identique, image par image, quelle que soit la cadence', () => {
    const room = ROOMS.find((r) => r.id === '5-5') as Room;
    const inputs = replayInputs(room.id, true) ?? [];
    const direct = createState(room);
    const input = new InputHub();
    const session = new Session(room, worldById(room.world), renderer, audio, input, { onFinish() {} });
    input.play(inputs);
    // 120 Hz : un pas de simulation toutes les deux images affichées.
    for (let i = 0; i < 200; i++) {
      session.frame(1000 / 120);
      session.frame(1000 / 120);
      step(room, direct, inputs[i] ?? 0);
      direct.events.length = 0;
      expect(snapshot(session.s)).toBe(snapshot(direct));
    }
  });
});

describe('pause et vitesse', () => {
  const room = ROOMS[0] as Room;
  it('en pause, la simulation ne bouge plus', () => {
    const input = new InputHub();
    const session = new Session(room, worldById(room.world), renderer, audio, input, { onFinish() {} });
    session.frame(1000 / 60);
    const t = session.s.total;
    session.paused = true;
    for (let i = 0; i < 50; i++) session.frame(1000 / 60);
    expect(session.s.total).toBe(t);
  });
  it('une pause demandée au milieu d’une image arrête les pas restants', () => {
    const input = new InputHub();
    const session = new Session(room, worldById(room.world), renderer, audio, input, { onFinish() {} });
    let samples = 0;
    const sample = input.sample.bind(input);
    input.sample = () => {
      samples++;
      if (samples === 2) session.paused = true;
      return sample();
    };
    session.frame(100); // 6 pas dus
    expect(samples).toBe(2);
    expect(session.s.total).toBe(2);
  });
  it('un énorme retard (onglet en arrière-plan) ne fait pas sauter de pas en rafale', () => {
    const input = new InputHub();
    const session = new Session(room, worldById(room.world), renderer, audio, input, { onFinish() {} });
    session.frame(10_000);
    expect(session.s.total).toBeLessThanOrEqual(6);
  });
  it('le mode Aide à 60 % ralentit le temps de jeu', () => {
    const input = new InputHub();
    const session = new Session(room, worldById(room.world), renderer, audio, input, { onFinish() {} });
    session.speed = 0.6;
    for (let i = 0; i < 100; i++) session.frame(1000 / 60);
    expect(session.s.total).toBeGreaterThanOrEqual(59);
    expect(session.s.total).toBeLessThanOrEqual(61);
    expect(session.assisted).toBe(true);
  });
  it('repasser à 100 % juste avant la sortie ne compte pas pour les records ; Recommencer efface l’aide', () => {
    const input = new InputHub();
    let result: SessionResult | null = null;
    const session = new Session(room, worldById(room.world), renderer, audio, input, { onFinish: (r) => (result = r) });
    session.speed = 0.6;
    for (let i = 0; i < 30; i++) session.frame(1000 / 60);
    session.speed = 1;
    expect(session.assisted).toBe(true);
    input.play(replayInputs(room.id, false) ?? []);
    session.restart();
    session.speed = 0.8;
    for (let i = 0; i < 3; i++) session.frame(1000 / 60); // au moins un pas joué à 80 %
    session.speed = 1;
    for (let i = 0; i < 100_000 && !result; i++) session.frame(1000 / 60);
    expect(result).not.toBeNull();
    expect((result as SessionResult | null)?.assisted).toBe(true);
  });
  it('une tentative recommencée à 100 % compte de nouveau', () => {
    const input = new InputHub();
    const session = new Session(room, worldById(room.world), renderer, audio, input, { onFinish() {} });
    session.speed = 0.6;
    session.frame(1000 / 60);
    session.speed = 1;
    session.restart();
    expect(session.assisted).toBe(false);
    for (let i = 0; i < 30; i++) session.frame(1000 / 60);
    expect(session.assisted).toBe(false);
  });
  it('mettre l’Aide sans jouer un seul pas (pause) puis revenir à 100 % ne marque pas la tentative', () => {
    const input = new InputHub();
    const session = new Session(room, worldById(room.world), renderer, audio, input, { onFinish() {} });
    session.paused = true;
    session.speed = 0.6;
    session.frame(1000 / 60);
    session.speed = 1;
    session.paused = false;
    expect(session.assisted).toBe(false);
  });
});
