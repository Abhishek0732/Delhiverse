import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_GAME_SETTINGS,
  GameSettingsSchema,
  getDeviceAdaptiveDefaultSettings,
  hasSavedGame,
  loadSettings,
  SAVE_STORAGE_KEY,
  saveSettings,
  SETTINGS_STORAGE_KEY
} from './settingsStorage';

describe('settingsStorage', () => {
  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
  });

  it('validates settings ranges with Zod', () => {
    expect(GameSettingsSchema.safeParse(DEFAULT_GAME_SETTINGS).success).toBe(true);
    expect(
      GameSettingsSchema.safeParse({ ...DEFAULT_GAME_SETTINGS, masterVolume: 2.5 }).success
    ).toBe(false);
    expect(
      GameSettingsSchema.safeParse({ ...DEFAULT_GAME_SETTINGS, graphicsQuality: 'ultra' }).success
    ).toBe(false);
  });

  it('loads defaults safely when storage is unavailable or corrupt and saves valid data', () => {
    expect(loadSettings()).toEqual(DEFAULT_GAME_SETTINGS);
    expect(hasSavedGame()).toBe(false);

    const store = new Map<string, string>();
    store.set(SETTINGS_STORAGE_KEY, '{corrupt-json');
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v)
      }
    };

    expect(loadSettings()).toEqual(DEFAULT_GAME_SETTINGS);

    const custom = { ...DEFAULT_GAME_SETTINGS, masterVolume: 0.4, graphicsQuality: 'low' as const };
    saveSettings(custom);
    expect(loadSettings()).toEqual(custom);

    expect(hasSavedGame()).toBe(false);
    store.set(SAVE_STORAGE_KEY, '{"version":1}');
    expect(hasSavedGame()).toBe(true);
  });

  it('selects conservative device-adaptive defaults on mobile/tablet touch devices', () => {
    const mobile = getDeviceAdaptiveDefaultSettings({
      isMobileOrTabletSize: true,
      hasTouch: true
    });
    expect(mobile.graphicsQuality).toBe('medium');
    expect(mobile.renderScale).toBe(0.85);
    expect(mobile.trafficDensity).toBe('medium');
    expect(mobile.weatherEffects).toBe('reduced');

    const desktop = getDeviceAdaptiveDefaultSettings({
      isMobileOrTabletSize: false,
      hasTouch: false
    });
    expect(desktop).toEqual(DEFAULT_GAME_SETTINGS);
  });
});
