import { describe, expect, it } from 'vitest';
import { fnv1a } from '../../src/core/math';
import { BACKUP_KEY, FUTURE_KEY, SAVE_KEY, defaultSave, loadSave, memoryStore, writeSave } from '../../src/save/save';
import type { KeyValueStore } from '../../src/save/save';
import { SAVE_VERSION } from '../../src/save/schema';

const envelope = (raw: unknown): string => {
  const json = JSON.stringify(raw);
  return JSON.stringify({ sum: fnv1a(json), data: json });
};

/** Stockage limité en taille, comme un localStorage plein (QuotaExceededError). */
function quotaStore(limit: number): KeyValueStore & { map: Map<string, string> } {
  const inner = memoryStore();
  const used = (): number => [...inner.map.values()].reduce((n, v) => n + v.length, 0);
  return {
    map: inner.map,
    getItem: inner.getItem,
    removeItem: inner.removeItem,
    setItem: (k, v) => {
      const before = inner.map.get(k)?.length ?? 0;
      if (used() - before + v.length > limit) throw new DOMException('plein', 'QuotaExceededError');
      inner.setItem(k, v);
    },
  };
}

describe('sauvegarde : cas limites', () => {
  it('une sauvegarde venue du futur est mise de côté au lieu d’être écrasée', () => {
    const store = memoryStore();
    const future = envelope({ version: SAVE_VERSION + 3, rooms: { '1-1': { best: 1 } } });
    store.map.set(SAVE_KEY, future);
    const r = loadSave(store);
    expect(r.source).toBe('neuve');
    expect(writeSave(store, r.data)).toBe(true);
    expect(store.map.get(FUTURE_KEY)).toBe(future);
    expect(loadSave(store).source).toBe('principale');
    // Une deuxième écriture ne remplace pas la copie mise de côté.
    writeSave(store, r.data);
    expect(store.map.get(FUTURE_KEY)).toBe(future);
  });

  it('si la copie du futur ne peut pas être mise de côté, la sauvegarde n’est pas écrasée', () => {
    const future = envelope({ version: SAVE_VERSION + 1, pad: 'x'.repeat(400) });
    const store = quotaStore(future.length + 10);
    store.map.set(SAVE_KEY, future);
    expect(writeSave(store, defaultSave())).toBe(false);
    expect(store.map.get(SAVE_KEY)).toBe(future);
  });

  it('stockage plein : on sacrifie la copie de secours pour écrire la principale', () => {
    const first = defaultSave();
    const probe = memoryStore();
    writeSave(probe, first);
    const size = (probe.map.get(SAVE_KEY) as string).length;
    // Assez pour une sauvegarde et demie : la principale + la copie de secours ne tiennent pas.
    const store = quotaStore(Math.floor(size * 1.6));
    const d = defaultSave();
    expect(writeSave(store, d)).toBe(true);
    d.rooms['1-1'] = { best: 300, bestDeaths: 0, gear: true, clean: true };
    expect(writeSave(store, d)).toBe(true);
    expect(store.map.has(BACKUP_KEY)).toBe(false);
    expect(loadSave(store).data.rooms['1-1']?.best).toBe(300);
  });

  it('stockage totalement plein : l’écriture échoue proprement et l’ancienne sauvegarde reste lisible', () => {
    const store = quotaStore(1_000_000);
    const d = defaultSave();
    d.rooms['1-1'] = { best: 300, bestDeaths: 0, gear: false, clean: true };
    writeSave(store, d);
    const locked = { ...store, setItem: () => { throw new DOMException('plein', 'QuotaExceededError'); } };
    d.rooms['1-2'] = { best: 400, bestDeaths: 0, gear: false, clean: true };
    expect(writeSave(locked, d)).toBe(false);
    const r = loadSave(store);
    expect(r.source).toBe('principale');
    expect(r.data.rooms['1-1']?.best).toBe(300);
  });

  it('des JSON valides mais absurdes ne font jamais planter le chargement', () => {
    const cases: unknown[] = [null, 42, 'texte', [], { version: 'deux' }, { version: 2, rooms: [] }, { version: 2, rooms: { '1-1': null } }, { version: 2, settings: 'oui', stats: 7 }, { version: -4 }, { version: 2, introsSeen: 'abc' }];
    for (const raw of cases) {
      const store = memoryStore();
      store.map.set(SAVE_KEY, envelope(raw));
      const r = loadSave(store);
      expect(r.data.version).toBe(SAVE_VERSION);
      expect(typeof r.data.settings.music).toBe('number');
    }
  });

  it('enveloppes tronquées ou altérées : retour à la copie de secours', () => {
    const store = memoryStore();
    const d = defaultSave();
    d.rooms['1-1'] = { best: 120, bestDeaths: 0, gear: false, clean: true };
    writeSave(store, d);
    writeSave(store, d);
    const good = store.map.get(SAVE_KEY) as string;
    for (const bad of [good.slice(0, good.length / 2), good.replace('"sum":"', '"sum":"0'), '', '{}', '{"sum":1,"data":2}']) {
      store.map.set(SAVE_KEY, bad);
      const r = loadSave(store);
      expect(r.source).toBe('secours');
      expect(r.data.rooms['1-1']?.best).toBe(120);
    }
  });

  it('la migration v1 → v2 conserve les salles et le réglage du son', () => {
    const store = memoryStore();
    store.map.set(SAVE_KEY, envelope({ version: 1, done: ['1-1', 2, '1-3'], sound: true }));
    const r = loadSave(store);
    expect(Object.keys(r.data.rooms).sort()).toEqual(['1-1', '1-3']);
    expect(r.data.settings.music).toBeGreaterThan(0);
    expect(r.data.rooms['1-1']?.clean).toBe(true);
  });
});
