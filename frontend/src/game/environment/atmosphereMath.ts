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
  hemisphereBounceBoost: number;
  fillIntensity: number;
  turbidity: number;
  rayleigh: number;
  envIntensity: number;
  toneMappingExposure: number;
  dustDensity: number;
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
    hemiGround: '#7a644c',
    hemiIntensity: 0.78,
    hemisphereBounceBoost: 0.14,
    fillIntensity: 0.48,
    turbidity: 8.5,
    rayleigh: 1.9,
    envIntensity: 0.72,
    toneMappingExposure: 1.08,
    dustDensity: 0.8
  },
  dusk: {
    bg: '#b57865',
    fog: '#8b5e58',
    fogDensity: 0.0022,
    sunPos: [-100, 14, -60],
    sunColor: '#ffa26e',
    sunIntensity: 1.65,
    hemiSky: '#cf877d',
    hemiGround: '#4d4148',
    hemiIntensity: 0.66,
    hemisphereBounceBoost: 0.12,
    fillIntensity: 0.42,
    turbidity: 11.5,
    rayleigh: 3.1,
    envIntensity: 0.54,
    toneMappingExposure: 1.02,
    dustDensity: 0.65
  },
  night: {
    bg: '#101626',
    fog: '#141c2f',
    fogDensity: 0.0026,
    sunPos: [-40, 22, 60],
    sunColor: '#7797d1',
    sunIntensity: 0.48,
    hemiSky: '#2f4470',
    hemiGround: '#1a1e28',
    hemiIntensity: 0.54,
    hemisphereBounceBoost: 0.08,
    fillIntensity: 0.34,
    turbidity: 2,
    rayleigh: 0.5,
    envIntensity: 0.38,
    toneMappingExposure: 0.96,
    dustDensity: 0.3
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
  hemisphereBounceBoost: number;
  fillIntensity: number;
  turbidity: number;
  rayleigh: number;
  envIntensity: number;
  toneMappingExposure: number;
  dustDensity: number;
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
      fillIntensity: base.fillIntensity * (1 + 0.08 * intensityScale),
      turbidity: base.turbidity + 4 * intensityScale,
      toneMappingExposure: base.toneMappingExposure * (1 - 0.03 * intensityScale),
      dustDensity: Math.min(1.0, base.dustDensity + 0.25 * intensityScale)
    };
  }

  // Rain: cool slate overcast sky/fog (night stays cool slate-navy rather than muddy brown)
  return {
    ...base,
    bg: timeOfDay === 'night' ? '#0f1728' : '#738294',
    fog: timeOfDay === 'night' ? '#162238' : '#6f7e91',
    fogDensity: base.fogDensity * (1 + 0.65 * intensityScale),
    sunIntensity: base.sunIntensity * (1 - 0.42 * intensityScale),
    hemiSky: timeOfDay === 'night' ? '#334b7a' : base.hemiSky,
    hemiIntensity: base.hemiIntensity * (timeOfDay === 'night' ? 0.98 : 0.94),
    hemisphereBounceBoost: base.hemisphereBounceBoost * 0.85,
    fillIntensity: base.fillIntensity * (timeOfDay === 'night' ? 1.05 : 0.95),
    envIntensity: base.envIntensity * 0.8,
    toneMappingExposure: base.toneMappingExposure * (1 - 0.04 * intensityScale),
    dustDensity: 0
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

/**
 * Returns bounded atmospheric dust/haze mote count respecting weather, weatherEffects, and graphics quality.
 */
export function getDustParticleCount(
  weather: WeatherMode,
  weatherEffects: WeatherQuality,
  graphicsQuality: GraphicsQuality
): number {
  if (graphicsQuality === 'low' || weatherEffects === 'off' || weather === 'rain') {
    return 0;
  }
  const maxForQuality = graphicsQuality === 'medium' ? 140 : 300;
  const weatherFactor = weather === 'haze' ? 1.0 : 0.7;
  const effectFactor = weatherEffects === 'reduced' ? 0.55 : 1.0;
  return Math.round(maxForQuality * weatherFactor * effectFactor);
}

/**
 * Returns bounded ground rain splash ring count (0 on low quality or when rain is inactive).
 */
export function getRainSplashCount(
  rainCount: number,
  graphicsQuality: GraphicsQuality
): number {
  if (rainCount <= 0 || graphicsQuality === 'low') {
    return 0;
  }
  return Math.min(220, Math.max(24, Math.round(rainCount * 0.28)));
}

export interface SkyCelestialState {
  showSunGlare: boolean;
  sunGlareOpacity: number;
  sunGlareScale: number;
  showNightCelestials: boolean;
  moonOpacity: number;
  starOpacity: number;
}

/**
 * Computes subtle Sun Disc / Horizon Glare (golden & dusk) and Night Moon / Starfield
 * visibility & opacity, dimming gracefully during Delhi haze and hiding during rain.
 */
export function getSkyCelestialState(
  timeOfDay: TimeOfDay,
  weather: WeatherMode,
  weatherEffects: WeatherQuality
): SkyCelestialState {
  const isRaining = weather === 'rain';
  const isHaze = weather === 'haze' && weatherEffects !== 'off';
  const hazeScale = isHaze ? (weatherEffects === 'reduced' ? 0.72 : 0.52) : 1.0;

  if (timeOfDay === 'night') {
    const showNight = !isRaining;
    return {
      showSunGlare: false,
      sunGlareOpacity: 0,
      sunGlareScale: 0,
      showNightCelestials: showNight,
      moonOpacity: showNight ? 0.88 * hazeScale : 0,
      starOpacity: showNight ? 0.78 * (isHaze ? 0.42 : 1.0) : 0
    };
  }

  const showSun = !isRaining;
  const baseOpacity = timeOfDay === 'dusk' ? 0.52 : 0.42;
  const baseScale = timeOfDay === 'dusk' ? 96 : 82;

  return {
    showSunGlare: showSun,
    sunGlareOpacity: showSun ? baseOpacity * (isHaze ? 1.15 : 1.0) : 0,
    sunGlareScale: isHaze ? baseScale * 1.24 : baseScale,
    showNightCelestials: false,
    moonOpacity: 0,
    starOpacity: 0
  };
}
