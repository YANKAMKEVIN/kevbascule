import { describe, expect, it } from 'vitest';
import { fnv1a } from '../../src/core/math';
import { BACKUP_KEY, SAVE_KEY, defaultSave, encode, loadSave, memoryStore, migrate, sanitize, writeSave } from '../../src/save/save';
import { SAVE_VERSION } from '../../src/save/schema';

describe('sauvegarde', () => {
  it('une partie neuve démarre vide', () => {
    const r = loadSave(memoryStore());
    expect(r.source).toBe('neuve');
    expect(r.data.version).toBe(SAVE_VERSION);
    expect(Object.keys(r.data.rooms)).toHaveLength(0);
  });
  it('écrit puis relit à l’identique', () => {
    const store = memoryStore();
    const d = defaultSave();
    d.rooms['1-1'] = { best: 400, bestDeaths: 2, gear: true, clean: true };
    d.settings.music = 0.2;
    expect(writeSave(store, d)).toBe(true);
    const r = loadSave(store);
    expect(r.source).toBe('principale');
    expect(r.data.rooms['1-1']).toEqual({ best: 400, bestDeaths: 2, gear: true, clean: true });
    expect(r.data.settings.music).toBe(0.2);
  });
  it('une sauvegarde abîmée est remplacée par la copie de secours', () => {
    const store = memoryStore();
    const d = defaultSave();
    d.rooms['1-1'] = { best: 400, bestDeaths: 0, gear: false, clean: true };
    writeSave(store, d);
    d.rooms['1-2'] = { best: 500, bestDeaths: 0, gear: false, clean: true };
    writeSave(store, d);
    expect(store.map.has(BACKUP_KEY)).toBe(true);
    store.map.set(SAVE_KEY, (store.map.get(SAVE_KEY) as string).replace('500', '501'));
    const r = loadSave(store);
    expect(r.source).toBe('secours');
    expect(r.data.rooms['1-1']?.best).toBe(400);
    expect(r.data.rooms['1-2']).toBeUndefined();
  });
  it('du texte illisible ne fait jamais planter', () => {
    const store = memoryStore();
    store.map.set(SAVE_KEY, '{pas du json');
    store.map.set(BACKUP_KEY, 'null');
    expect(loadSave(store).source).toBe('neuve');
  });
  it('un stockage qui lève des erreurs (navigation privée) ne casse rien', () => {
    const broken = {
      getItem: () => {
        throw new Error('interdit');
      },
      setItem: () => {
        throw new Error('plein');
      },
      removeItem: () => undefined,
    };
    expect(loadSave(broken).source).toBe('neuve');
    expect(writeSave(broken, defaultSave())).toBe(false);
  });
  it('migre l’ancien format v1', () => {
    const v1 = { version: 1, done: ['1-1', '1-2', 'inconnue'], sound: false };
    const json = JSON.stringify(v1);
    const store = memoryStore();
    store.map.set(SAVE_KEY, JSON.stringify({ sum: fnv1a(json), data: json }));
    const r = loadSave(store);
    expect(r.data.version).toBe(SAVE_VERSION);
    expect(Object.keys(r.data.rooms).sort()).toEqual(['1-1', '1-2']);
    expect(r.data.settings.music).toBe(0);
  });
  it('refuse une sauvegarde venue du futur sans l’écraser', () => {
    expect(() => migrate({ version: SAVE_VERSION + 1 })).toThrow();
    const json = JSON.stringify({ version: 99 });
    const store = memoryStore();
    store.map.set(SAVE_KEY, JSON.stringify({ sum: fnv1a(json), data: json }));
    expect(loadSave(store).source).toBe('neuve');
  });
  it('nettoie les valeurs absurdes', () => {
    const s = sanitize({
      rooms: { '1-1': { best: -5, bestDeaths: 'x', gear: 1 }, 'zz-9': { best: 3 } },
      settings: { music: 7, sfx: -1, speed: 0.3, shake: 'oui' },
      introsSeen: [1, 9, 'a', 3],
      writes: -2,
    });
    expect(s.rooms['1-1']).toEqual({ best: 0, bestDeaths: 0, gear: false, clean: false });
    expect(s.rooms['zz-9']).toBeUndefined();
    expect(s.settings.music).toBe(1);
    expect(s.settings.sfx).toBe(0);
    expect(s.settings.speed).toBe(1);
    expect(s.settings.shake).toBe(true);
    expect(s.introsSeen).toEqual([1, 3]);
    expect(s.writes).toBe(0);
  });
  it('l’enveloppe contient une somme de contrôle', () => {
    const env = JSON.parse(encode(defaultSave())) as { sum: string; data: string };
    expect(env.sum).toBe(fnv1a(env.data));
  });
});
