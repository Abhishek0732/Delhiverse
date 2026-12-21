import { z } from 'zod';
import {
  detectDeviceCapabilities,
  type DeviceCapabilities,
  type TouchControlsMode
} from '../platform/deviceCapabilities';

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type TrafficDensity = 'low' | 'medium' | 'high';
export type WeatherQuality = 'off' | 'reduced' | 'full';
export type { TouchControlsMode };

export const GameSettingsSchema = z.object({
  masterVolume: z.number().min(0).max(1),
  musicVolume: z.number().min(0).max(1),
  sfxVolume: z.number().min(0).max(1).default(0.8),
  mouseSensitivity: z.number().min(0.4).max(2.0),
  cameraSensitivity: z.number().min(0.4).max(2.0),
  graphicsQuality: z.enum(['low', 'medium', 'high']),
  renderScale: z.number().min(0.6).max(1.25),
  trafficDensity: z.enum(['low', 'medium', 'high']).default('high'),
  weatherEffects: z.enum(['off', 'reduced', 'full']).default('full'),
  touchControlsMode: z.enum(['auto', 'always', 'off']).default('auto'),
  touchControlOpacity: z.number().min(0.35).max(1).default(0.78),
  touchJoystickSize: z.number().min(0.8).max(1.35).default(1.0)
});

export type GameSettings = z.infer<typeof GameSettingsSchema>;

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  masterVolume: 0.75,
  musicVolume: 0.85,
  sfxVolume: 0.8,
  mouseSensitivity: 1.0,
  cameraSensitivity: 1.0,
  graphicsQuality: 'high',
  renderScale: 1.0,
  trafficDensity: 'high',
  weatherEffects: 'full',
  touchControlsMode: 'auto',
  touchControlOpacity: 0.78,
  touchJoystickSize: 1.0
};

export const SETTINGS_STORAGE_KEY = 'delhiverse.settings.v1';
export const SAVE_STORAGE_KEY = 'delhiverse.save.v1';

/**
 * Returns conservative device-adaptive defaults on first run (without overriding player preferences).
 */
export function getDeviceAdaptiveDefaultSettings(
  caps: Pick<DeviceCapabilities, 'isMobileOrTabletSize' | 'hasTouch'> = detectDeviceCapabilities()
): GameSettings {
  if (caps.isMobileOrTabletSize && caps.hasTouch) {
    return {
      ...DEFAULT_GAME_SETTINGS,
      graphicsQuality: 'medium',
      renderScale: 0.85,
      trafficDensity: 'medium',
      weatherEffects: 'reduced'
    };
  }
  return { ...DEFAULT_GAME_SETTINGS };
}

/**
 * Loads validated user preferences from LocalStorage, falling back cleanly to device-adaptive defaults.
 */
export function loadSettings(): GameSettings {
  const fallback = getDeviceAdaptiveDefaultSettings();
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = GameSettingsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Persists user preferences to LocalStorage, ignoring quota or restricted-storage errors.
 */
export function saveSettings(settings: GameSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

/**
 * Checks whether a local save snapshot exists so Continue is only shown when real save data exists.
 */
export function hasSavedGame(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    return window.localStorage.getItem(SAVE_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}
