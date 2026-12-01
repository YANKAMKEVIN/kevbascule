import { fnv1a } from '../core/math';
import { ROOM_BY_ID } from '../data/levels';
import { DEFAULT_SETTINGS, SAVE_VERSION } from './schema';
import type { RoomRecord, SaveData, SaveDataV1, Settings } from './schema';

/** Stockage clé/valeur (localStorage en jeu, mémoire en test). */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const SAVE_KEY = 'kevbascule.save';
export const BACKUP_KEY = 'kevbascule.save.bak';
/** Sauvegarde écrite par une version plus récente du jeu, mise de côté plutôt qu'écrasée. */
export const FUTURE_KEY = 'kevbascule.save.future';

interface Envelope {
  sum: string;
  data: string;
}

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    rooms: {},
    settings: { ...DEFAULT_SETTINGS },
    stats: { deaths: 0, jumps: 0, swaps: 0, frames: 0 },
    introsSeen: [],
    endingSeen: false,
    guideDone: false,
    writes: 0,
  };
}

type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;

/** Migrations successives : MIGRATIONS[n] transforme une sauvegarde vN en vN+1. */
export const MIGRATIONS: Record<number, Migration> = {
  1: (raw) => {
    const v1 = raw as unknown as SaveDataV1;
    const rooms: Record<string, RoomRecord> = {};
    for (const id of Array.isArray(v1.done) ? v1.done : []) {
      if (typeof id === 'string') rooms[id] = { best: 0, bestDeaths: 0, gear: false, clean: true };
    }
    const off = v1.sound === false;
    return { ...defaultSave(), rooms, settings: { ...DEFAULT_SETTINGS, music: off ? 0 : DEFAULT_SETTINGS.music, sfx: off ? 0 : DEFAULT_SETTINGS.sfx } };
  },
  // v3 : premier geste guidé. Un joueur qui a déjà franchi une salle sait avancer et sauter : pas de main fantôme.
  2: (raw) => {
    const played = raw.rooms !== null && typeof raw.rooms === 'object' && Object.keys(raw.rooms).length > 0;
    return { ...raw, guideDone: played };
  },
};

export function migrate(raw: Record<string, unknown>): Record<string, unknown> {
  let current = raw;
  let version = typeof current.version === 'number' ? current.version : 1;
  if (version > SAVE_VERSION) throw new Error(`Sauvegarde plus récente que le jeu (v${version})`);
  while (version < SAVE_VERSION) {
    const m = MIGRATIONS[version];
    if (!m) throw new Error(`Migration manquante depuis v${version}`);
    current = { ...m(current), version: version + 1 };
    version++;
  }
  return current;
}

const num = (v: unknown, lo: number, hi: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);

function sanitizeSettings(raw: unknown): Settings {
  const s = (raw ?? {}) as Partial<Settings>;
  const speed = [1, 0.8, 0.6].includes(s.speed as number) ? (s.speed as number) : DEFAULT_SETTINGS.speed;
  return {
    music: num(s.music, 0, 1, DEFAULT_SETTINGS.music),
    sfx: num(s.sfx, 0, 1, DEFAULT_SETTINGS.sfx),
    speed,
    shake: bool(s.shake, DEFAULT_SETTINGS.shake),
    haptics: bool(s.haptics, DEFAULT_SETTINGS.haptics),
    timer: bool(s.timer, DEFAULT_SETTINGS.timer),
  };
}

/** Valide chaque champ : une sauvegarde abîmée ne doit jamais faire planter le jeu. */
export function sanitize(raw: Record<string, unknown>): SaveData {
  const out = defaultSave();
  const rooms = (raw.rooms ?? {}) as Record<string, Partial<RoomRecord>>;
  for (const [id, rec] of Object.entries(rooms)) {
    if (!ROOM_BY_ID.has(id) || !rec || typeof rec !== 'object') continue;
    out.rooms[id] = {
      best: Math.round(num(rec.best, 0, 60 * 60 * 600, 0)),
      bestDeaths: Math.round(num(rec.bestDeaths, 0, 1e6, 0)),
      gear: bool(rec.gear, false),
      clean: bool(rec.clean, false),
    };
  }
  out.settings = sanitizeSettings(raw.settings);
  const st = (raw.stats ?? {}) as Partial<SaveData['stats']>;
  out.stats = {
    deaths: Math.round(num(st.deaths, 0, 1e9, 0)),
    jumps: Math.round(num(st.jumps, 0, 1e9, 0)),
    swaps: Math.round(num(st.swaps, 0, 1e9, 0)),
    frames: Math.round(num(st.frames, 0, 1e12, 0)),
  };
  out.introsSeen = Array.isArray(raw.introsSeen) ? (raw.introsSeen as unknown[]).filter((n): n is number => typeof n === 'number' && n >= 1 && n <= 8) : [];
  out.endingSeen = raw.endingSeen === true;
  out.guideDone = raw.guideDone === true;
  out.writes = Math.round(num(raw.writes, 0, Number.MAX_SAFE_INTEGER, 0));
  return out;
}

function decode(text: string | null): SaveData | null {
  if (!text) return null;
  try {
    const env = JSON.parse(text) as Envelope;
    if (typeof env.data !== 'string' || fnv1a(env.data) !== env.sum) return null;
    const raw = JSON.parse(env.data) as Record<string, unknown>;
    if (!raw || typeof raw !== 'object') return null;
    return sanitize(migrate(raw));
  } catch {
    return null;
  }
}

export function encode(data: SaveData): string {
  const json = JSON.stringify(data);
  return JSON.stringify({ sum: fnv1a(json), data: json } satisfies Envelope);
}

export interface LoadResult {
  data: SaveData;
  source: 'principale' | 'secours' | 'neuve';
}

/** Charge la sauvegarde principale, ou la copie de secours si la principale est corrompue. */
export function loadSave(store: KeyValueStore): LoadResult {
  const main = decode(safeGet(store, SAVE_KEY));
  if (main) return { data: main, source: 'principale' };
  const backup = decode(safeGet(store, BACKUP_KEY));
  if (backup) return { data: backup, source: 'secours' };
  return { data: defaultSave(), source: 'neuve' };
}

/** Version d'une enveloppe intacte (somme de contrôle juste), ou null. */
function envelopeVersion(text: string): number | null {
  try {
    const env = JSON.parse(text) as Envelope;
    if (typeof env.data !== 'string' || fnv1a(env.data) !== env.sum) return null;
    const raw = JSON.parse(env.data) as { version?: unknown };
    return raw && typeof raw.version === 'number' ? raw.version : null;
  } catch {
    return null;
  }
}

/**
 * Écrit la sauvegarde ; l'ancienne version valide devient la copie de secours.
 * - Une sauvegarde venue d'une version plus récente du jeu (retour arrière après une mise à jour)
 *   est mise de côté sous FUTURE_KEY avant d'être remplacée, pour ne jamais perdre la progression.
 * - Si le stockage est plein, on renonce à la copie de secours pour que la principale passe.
 */
export function writeSave(store: KeyValueStore, data: SaveData): boolean {
  data.writes++;
  const text = encode(data);
  const previous = safeGet(store, SAVE_KEY);
  if (previous) {
    const v = envelopeVersion(previous);
    if (v !== null && v > SAVE_VERSION && safeGet(store, FUTURE_KEY) === null && !trySet(store, FUTURE_KEY, previous)) return false;
    if (decode(previous)) trySet(store, BACKUP_KEY, previous);
  }
  if (trySet(store, SAVE_KEY, text)) return true;
  // Stockage plein : la copie de secours libère la place nécessaire à la principale.
  try {
    store.removeItem(BACKUP_KEY);
  } catch {
    return false;
  }
  return trySet(store, SAVE_KEY, text);
}

function trySet(store: KeyValueStore, key: string, value: string): boolean {
  try {
    store.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeGet(store: KeyValueStore, key: string): string | null {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}

export function memoryStore(): KeyValueStore & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}
