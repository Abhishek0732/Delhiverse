import { z } from 'zod';
import { SAVE_STORAGE_KEY } from '../systems/settingsStorage';
import type { VehicleKind } from '../vehicles/vehicleCatalog';

export const SAVE_SCHEMA_VERSION = 1 as const;
export const SAVE_DB_NAME = 'delhiverse-saves';
export const SAVE_DB_VERSION = 1;
export const SAVE_STORE_NAME = 'slots';
export const DEFAULT_SAVE_SLOT_ID = 'autosave';

const DistrictIdSchema = z.enum([
  'india-gate',
  'kartavya-path',
  'central-vista',
  'janpath',
  'east-metro',
  'delhi-mall',
  'yamuna-bridge',
  'noida-sector-18',
  'red-fort',
  'chandni-chowk'
]);

const VehicleKindSchema = z.enum(['cruiser', 'sedan', 'auto', 'bus']);
const TimeOfDaySchema = z.enum(['golden', 'dusk', 'night']);
const WeatherModeSchema = z.enum(['clear', 'haze', 'rain']);

export const SaveSlotSchema = z.object({
  version: z.literal(SAVE_SCHEMA_VERSION),
  savedAt: z.string().min(1),
  playerPosition: z.object({
    x: z.number().finite(),
    y: z.number().finite(),
    z: z.number().finite(),
    yaw: z.number().finite()
  }),
  selectedGarageVehicle: VehicleKindSchema,
  vehiclePaintMap: z.record(VehicleKindSchema, z.string().min(1)),
  wallet: z.number().finite().min(0),
  xp: z.number().finite().min(0),
  discoveredLocations: z.array(DistrictIdSchema),
  completedMissionIds: z.array(z.string()),
  missionBestTimes: z.record(z.string(), z.number().finite().positive()),
  timeOfDay: TimeOfDaySchema,
  weather: WeatherModeSchema,
  isMuted: z.boolean(),
  radioTrackIndex: z.number().int().min(0).max(2)
});

export type SaveSlotData = z.infer<typeof SaveSlotSchema>;
export type SaveSlotInput = Omit<SaveSlotData, 'version' | 'savedAt'>;

export function buildSaveSlotData(input: SaveSlotInput): SaveSlotData {
  return {
    version: SAVE_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    ...input
  };
}

export function validateSaveData(raw: unknown): SaveSlotData | null {
  const parsed = SaveSlotSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function parseImportedSaveJson(rawText: string): SaveSlotData | null {
  try {
    const parsed = JSON.parse(rawText);
    return validateSaveData(parsed);
  } catch {
    return null;
  }
}

export function exportSaveJson(data: SaveSlotData): string {
  return JSON.stringify(data, null, 2);
}

function openSaveDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(SAVE_DB_NAME, SAVE_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SAVE_STORE_NAME)) {
          db.createObjectStore(SAVE_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function writeLocalFallback(slotId: string, data: SaveSlotData): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    const key = slotId === DEFAULT_SAVE_SLOT_ID ? SAVE_STORAGE_KEY : `${SAVE_STORAGE_KEY}.${slotId}`;
    window.localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

function readLocalFallback(slotId: string): SaveSlotData | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const key = slotId === DEFAULT_SAVE_SLOT_ID ? SAVE_STORAGE_KEY : `${SAVE_STORAGE_KEY}.${slotId}`;
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return parseImportedSaveJson(raw);
  } catch {
    return null;
  }
}

function clearLocalFallback(slotId: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const key = slotId === DEFAULT_SAVE_SLOT_ID ? SAVE_STORAGE_KEY : `${SAVE_STORAGE_KEY}.${slotId}`;
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage restrictions
  }
}

/**
 * Persists a validated save snapshot to IndexedDB with a LocalStorage mirror for synchronous boot detection.
 */
export async function saveGameToSlot(
  input: SaveSlotInput,
  slotId: string = DEFAULT_SAVE_SLOT_ID
): Promise<boolean> {
  const payload = buildSaveSlotData(input);
  const localOk = writeLocalFallback(slotId, payload);

  const db = await openSaveDatabase();
  if (!db) return localOk;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SAVE_STORE_NAME, 'readwrite');
      const store = tx.objectStore(SAVE_STORE_NAME);
      store.put(payload, slotId);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(localOk);
      };
    } catch {
      db.close();
      resolve(localOk);
    }
  });
}

/**
 * Loads and validates a save snapshot from IndexedDB, falling back to LocalStorage if needed.
 */
export async function loadGameFromSlot(
  slotId: string = DEFAULT_SAVE_SLOT_ID
): Promise<SaveSlotData | null> {
  const db = await openSaveDatabase();
  if (db) {
    const idbData = await new Promise<unknown>((resolve) => {
      try {
        const tx = db.transaction(SAVE_STORE_NAME, 'readonly');
        const store = tx.objectStore(SAVE_STORE_NAME);
        const req = store.get(slotId);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    db.close();
    const validated = validateSaveData(idbData);
    if (validated) return validated;
  }

  return readLocalFallback(slotId);
}

/**
 * Deletes a save slot from both IndexedDB and LocalStorage.
 */
export async function deleteSaveSlot(slotId: string = DEFAULT_SAVE_SLOT_ID): Promise<void> {
  clearLocalFallback(slotId);
  const db = await openSaveDatabase();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(SAVE_STORE_NAME, 'readwrite');
      tx.objectStore(SAVE_STORE_NAME).delete(slotId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export function normalizePaintMap(
  paintMap: Partial<Record<VehicleKind, string>>,
  defaults: Record<VehicleKind, string>
): Record<VehicleKind, string> {
  return {
    cruiser: paintMap.cruiser ?? defaults.cruiser,
    sedan: paintMap.sedan ?? defaults.sedan,
    auto: paintMap.auto ?? defaults.auto,
    bus: paintMap.bus ?? defaults.bus
  };
}
