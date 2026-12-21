import { describe, expect, it } from 'vitest';
import {
  buildSaveSlotData,
  deleteSaveSlot,
  exportSaveJson,
  loadGameFromSlot,
  parseImportedSaveJson,
  SAVE_SCHEMA_VERSION,
  saveGameToSlot,
  validateSaveData
} from './saveStorage';

const SAMPLE_INPUT = {
  playerPosition: { x: 12.5, y: 1.5, z: -40, yaw: 1.2 },
  selectedGarageVehicle: 'sedan' as const,
  vehiclePaintMap: {
    cruiser: '#e11d48',
    sedan: '#2563eb',
    auto: '#facc15',
    bus: '#16a34a'
  },
  wallet: 1250,
  xp: 320,
  discoveredLocations: ['kartavya-path', 'india-gate'] as const,
  completedMissionIds: ['ig-sunrise'],
  missionBestTimes: { 'ig-sunrise': 18.4 },
  timeOfDay: 'dusk' as const,
  weather: 'rain' as const,
  isMuted: false,
  radioTrackIndex: 1
};

describe('saveStorage', () => {
  it('builds, exports, and re-imports valid versioned save data', () => {
    const built = buildSaveSlotData({
      ...SAMPLE_INPUT,
      discoveredLocations: [...SAMPLE_INPUT.discoveredLocations]
    });
    expect(built.version).toBe(SAVE_SCHEMA_VERSION);
    expect(typeof built.savedAt).toBe('string');

    const json = exportSaveJson(built);
    const reimported = parseImportedSaveJson(json);
    expect(reimported).not.toBeNull();
    expect(reimported?.wallet).toBe(1250);
    expect(reimported?.selectedGarageVehicle).toBe('sedan');
    expect(reimported?.completedMissionIds).toEqual(['ig-sunrise']);
  });

  it('rejects corrupt, malformed, or outdated save schemas safely', () => {
    expect(parseImportedSaveJson('not-json{')).toBeNull();
    expect(validateSaveData(null)).toBeNull();
    expect(
      validateSaveData({
        ...buildSaveSlotData({
          ...SAMPLE_INPUT,
          discoveredLocations: [...SAMPLE_INPUT.discoveredLocations]
        }),
        version: 99
      })
    ).toBeNull();
    expect(
      validateSaveData({
        ...buildSaveSlotData({
          ...SAMPLE_INPUT,
          discoveredLocations: [...SAMPLE_INPUT.discoveredLocations]
        }),
        wallet: -50
      })
    ).toBeNull();
  });

  it('handles missing browser storage gracefully without throwing', async () => {
    const saved = await saveGameToSlot({
      ...SAMPLE_INPUT,
      discoveredLocations: [...SAMPLE_INPUT.discoveredLocations]
    });
    expect(saved).toBe(false);
    expect(await loadGameFromSlot()).toBeNull();
    await expect(deleteSaveSlot()).resolves.toBeUndefined();
  });
});
