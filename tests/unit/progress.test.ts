import { describe, expect, it } from 'vitest';
import { MAIN_ROOMS, ROOMS, roomById, roomsOfWorld } from '../../src/data/levels';
import { parFrames } from '../../src/data/replays';
import { gearsInWorld, hasMedal, isRoomUnlocked, isWorldUnlocked, nextRoom, recordResult, totals } from '../../src/meta/progress';
import { defaultSave } from '../../src/save/save';

const win = (frames = 600, gear = false, assisted = false) => ({ frames, deaths: 0, gear, assisted });

describe('progression', () => {
  it('au début, seule la première salle du monde 1 est ouverte', () => {
    const s = defaultSave();
    expect(isWorldUnlocked(s, 1)).toBe(true);
    expect(isWorldUnlocked(s, 2)).toBe(false);
    expect(isRoomUnlocked(s, roomById('1-1'))).toBe(true);
    expect(isRoomUnlocked(s, roomById('1-2'))).toBe(false);
    expect(nextRoom(s)?.id).toBe('1-1');
  });
  it('finir une salle ouvre la suivante ; finir la 10e ouvre le monde suivant', () => {
    const s = defaultSave();
    const out = recordResult(s, roomById('1-1'), win());
    expect(out.firstClear).toBe(true);
    expect(isRoomUnlocked(s, roomById('1-2'))).toBe(true);
    for (const r of roomsOfWorld(1).slice(1, MAIN_ROOMS - 1)) recordResult(s, r, win());
    const last = recordResult(s, roomById(`1-${MAIN_ROOMS}`), win());
    expect(last.unlockedWorld).toBe(2);
    expect(isRoomUnlocked(s, roomById('2-1'))).toBe(true);
    expect(nextRoom(s)?.id).toBe('2-1');
  });
  it('la Face cachée s’ouvre avec tous les rouages du monde', () => {
    const s = defaultSave();
    const rooms = roomsOfWorld(2).filter((r) => !r.hidden);
    s.rooms['1-10'] = { best: 1, bestDeaths: 0, gear: false, clean: true };
    let opened = false;
    for (const r of rooms) opened = recordResult(s, r, win(600, true)).unlockedHidden || opened;
    expect(opened).toBe(true);
    const g = gearsInWorld(s, 2);
    expect(g.got).toBe(g.total);
    expect(isRoomUnlocked(s, roomById('2-X'))).toBe(true);
  });
  it('le rouage est gardé même si une partie suivante ne le rapporte pas', () => {
    const s = defaultSave();
    recordResult(s, roomById('1-1'), win(900, true));
    const o = recordResult(s, roomById('1-1'), win(800, false));
    expect(s.rooms['1-1']?.gear).toBe(true);
    expect(o.newBest).toBe(true);
    expect(s.rooms['1-1']?.best).toBe(800);
  });
  it('le chrono d’or donne une médaille ; le mode Aide ne bat pas les records', () => {
    const s = defaultSave();
    const par = parFrames('1-2');
    expect(par).toBeGreaterThan(0);
    recordResult(s, roomById('1-2'), win(par + 100, false, true));
    expect(s.rooms['1-2']?.clean).toBe(false);
    const o = recordResult(s, roomById('1-2'), win(par - 1));
    expect(o.medal).toBe(true);
    expect(o.newMedal).toBe(true);
    expect(hasMedal(s, '1-2')).toBe(true);
    const slower = recordResult(s, roomById('1-2'), win(par - 1 + 50, false, true));
    expect(slower.newBest).toBe(false);
    expect(s.rooms['1-2']?.best).toBe(par - 1);
  });
  it('chrono d’or battu en mode Aide puis sans : la médaille est bien annoncée (avant : ni badge ni son)', () => {
    const s = defaultSave();
    const par = parFrames('1-2');
    // Le mode Aide ralentit le temps réel, pas le chrono de la salle : il peut passer sous le chrono d'or.
    const aide = recordResult(s, roomById('1-2'), win(par - 10, false, true));
    expect(aide.medal).toBe(false);
    expect(hasMedal(s, '1-2')).toBe(false);
    expect(totals(s).medals).toBe(0);
    const o = recordResult(s, roomById('1-2'), win(par - 5));
    expect(o.medal).toBe(true);
    expect(o.newMedal).toBe(true);
    expect(totals(s).medals).toBe(1);
  });
  it('les totaux comptent salles, rouages et médailles', () => {
    const s = defaultSave();
    const t0 = totals(s);
    expect(t0.roomsTotal).toBe(ROOMS.length);
    expect(t0.gearsTotal).toBe(ROOMS.filter((r) => r.gear).length);
    recordResult(s, roomById('1-1'), win(1, true));
    const t1 = totals(s);
    expect(t1.rooms).toBe(1);
    expect(t1.gears).toBe(roomById('1-1').gear ? 1 : 0);
    expect(t1.medals).toBe(1);
  });
});
