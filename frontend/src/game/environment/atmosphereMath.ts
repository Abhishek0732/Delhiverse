import type { TimeOfDay, WeatherMode } from '../../stores/gameStore';
import type { GraphicsQuality, WeatherQuality } from '../systems/settingsStorage';

export interface LightingPreset {
  bg: string;
  fog: string;
  fogDensity: number;
  sunPos: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  turbidity: number;
  rayleigh: number;
  envIntensity: number;
}

export const TIME_PRESETS: Record<TimeOfDay, LightingPreset> = {
  golden: {
    bg: '#dcc5a7',
    fog: '#d8be9e',
    fogDensity: 0.0017,
    sunPos: [105, 42, -85],
    sunColor: '#ffe1bd',
    sunIntensity: 2.6,
    hemiSky: '#fff0d6',
    hemiGround: '#6f5a44',
    hemiIntensity: 0.68,
    turbidity: 8.5,
    rayleigh: 1.9,
    envIntensity: 0.72
  },
  dusk: {
    bg: '#b57865',
    fog: '#8b5e58',
    fogDensity: 0.0022,
    sunPos: [-100, 14, -60],
    sunColor: '#ffa26e',
    sunIntensity: 1.65,
    hemiSky: '#cf877d',
    hemiGround: '#43383e',
    hemiIntensity: 0.55,
    turbidity: 11.5,
    rayleigh: 3.1,
    envIntensity: 0.52
  },
  night: {
    bg: '#101626',
    fog: '#141c2f',
    fogDensity: 0.0026,
    sunPos: [-40, 22, 60],
    sunColor: '#7797d1',
    sunIntensity: 0.45,
    hemiSky: '#2c3f68',
    hemiGround: '#171920',
    hemiIntensity: 0.48,
    turbidity: 2,
    rayleigh: 0.5,
    envIntensity: 0.35
  }
};

export interface WeatherLightingResult {
  bg: string;
  fog: string;
  fogDensity: number;
  sunPos: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  turbidity: number;
  rayleigh: number;
  envIntensity: number;
}

/**
 * Computes target lighting & fog values for a given TimeOfDay + WeatherMode.
 */
export function computeTargetAtmosphere(
  timeOfDay: TimeOfDay,
  weather: WeatherMode,
  weatherEffects: WeatherQuality
): WeatherLightingResult {
  const base = TIME_PRESETS[timeOfDay];
  if (weatherEffects === 'off' || weather === 'clear') {
    return { ...base };
  }

  const intensityScale = weatherEffects === 'reduced' ? 0.55 : 1.0;

  if (weather === 'haze') {
    return {
      ...base,
      fog: timeOfDay === 'night' ? '#1c2436' : '#c9b49b',
      fogDensity: base.fogDensity * (1 + 0.85 * intensityScale),
      sunIntensity: base.sunIntensity * (1 - 0.18 * intensityScale),
      turbidity: base.turbidity + 4 * intensityScale
    };
  }

  // Rain: cooler overcast lighting and denser mist
  return {
    ...base,
    bg: timeOfDay === 'night' ? '#0d1320' : '#738294',
    fog: timeOfDay === 'night' ? '#11192a' : '#6f7e91',
    fogDensity: base.fogDensity * (1 + 0.65 * intensityScale),
    sunIntensity: base.sunIntensity * (1 - 0.42 * intensityScale),
    hemiIntensity: base.hemiIntensity * 0.92,
    envIntensity: base.envIntensity * 0.78
  };
}

/**
 * Returns bounded rain particle count respecting weather mode, weatherEffects, and graphics quality.
 */
export function getRainParticleCount(
  weather: WeatherMode,
  weatherEffects: WeatherQuality,
  graphicsQuality: GraphicsQuality
): number {
  if (weather !== 'rain' || weatherEffects === 'off') return 0;
  if (weatherEffects === 'reduced' || graphicsQuality === 'low') return 320;
  if (graphicsQuality === 'medium') return 560;
  return 850;
}
