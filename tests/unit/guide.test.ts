import { describe, expect, it } from 'vitest';
import { IN_JUMP, IN_RIGHT } from '../../src/core/types';
import { roomById } from '../../src/data/levels';
import { GUIDE_PAD, GUIDE_ROOM, guideFinished, guideStep, hasMoved } from '../../src/meta/guide';
import { defaultSave, loadSave, memoryStore, migrate, SAVE_KEY, sanitize } from '../../src/save/save';
import { fnv1a } from '../../src/core/math';
import { createState } from '../../src/sim/state';
import { step } from '../../src/sim/step';

const room = roomById(GUIDE_ROOM);

describe('premier geste guidé (salle 1-1)', () => {
  it('désigne ▶, puis ⬆, puis s’efface', () => {
    expect(guideStep(false, GUIDE_ROOM, false, false)).toBe('avancer');
    expect(GUIDE_PAD.avancer).toBe('pad-right');
    expect(guideStep(false, GUIDE_ROOM, true, false)).toBe('sauter');
    expect(GUIDE_PAD.sauter).toBe('pad-jump');
    expect(guideStep(false, GUIDE_ROOM, true, true)).toBeNull();
    expect(guideFinished(false, GUIDE_ROOM, true, true)).toBe(true);
    expect(guideFinished(false, GUIDE_ROOM, true, false)).toBe(false);
  });
  it('ne revient jamais une fois fini, et ne s’affiche que dans la salle tutoriel', () => {
    expect(guideStep(true, GUIDE_ROOM, false, false)).toBeNull();
    expect(guideFinished(true, GUIDE_ROOM, true, true)).toBe(false);
    expect(guideStep(false, '1-2', false, false)).toBeNull();
    expect(guideStep(false, null, false, false)).toBeNull();
  });
  it('dans la vraie simulation : tenir ▶ fait avancer Tic, ⬆ le fait sauter (un geste suffit à chaque étape)', () => {
    const s = createState(room);
    expect(hasMoved(room, s.player.x)).toBe(false);
    let frames = 0;
    while (!hasMoved(room, s.player.x) && frames < 60) {
      step(room, s, IN_RIGHT);
      frames++;
    }
    expect(hasMoved(room, s.player.x), 'Tic avance').toBe(true);
    expect(frames).toBeLessThan(30);
    s.events.length = 0;
    step(room, s, IN_JUMP);
    expect(s.events.some((e) => e.type === 'jump')).toBe(true);
  });
});

describe('sauvegarde v3 : drapeau du guidage', () => {
  it('nouvelle partie : guidage à faire', () => {
    expect(defaultSave().guideDone).toBe(false);
  });
  it('migration v2 → v3 : un joueur qui a déjà joué ne revoit pas la main', () => {
    expect(migrate({ version: 2, rooms: { '1-1': { best: 300 } } }).guideDone).toBe(true);
    expect(migrate({ version: 2, rooms: {} }).guideDone).toBe(false);
    expect(migrate({ version: 2 }).guideDone).toBe(false);
  });
  it('une sauvegarde v2 réelle se charge avec le drapeau, et une valeur abîmée revient à false', () => {
    const store = memoryStore();
    const json = JSON.stringify({ version: 2, rooms: { '1-1': { best: 300, bestDeaths: 0, gear: true, clean: true } }, introsSeen: [1] });
    store.setItem(SAVE_KEY, JSON.stringify({ sum: fnv1a(json), data: json }));
    const r = loadSave(store);
    expect(r.source).toBe('principale');
    expect(r.data.version).toBe(3);
    expect(r.data.guideDone).toBe(true);
    expect(sanitize({ version: 3, guideDone: 'oui' }).guideDone).toBe(false);
  });
});
