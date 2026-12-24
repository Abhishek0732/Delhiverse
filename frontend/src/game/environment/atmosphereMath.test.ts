import { describe, expect, it } from 'vitest';
import {
  computeTargetAtmosphere,
  getDustParticleCount,
  getRainParticleCount,
  getRainSplashCount,
  getSkyCelestialState,
  TIME_PRESETS
} from './atmosphereMath';

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  return {
    r: Number.parseInt(clean.slice(0, 2), 16),
    g: Number.parseInt(clean.slice(2, 4), 16),
    b: Number.parseInt(clean.slice(4, 6), 16)
  };
}

describe('atmosphereMath', () => {
  it('increases fog density in haze and dims sun in rain', () => {
    const clear = computeTargetAtmosphere('golden', 'clear', 'full');
    const haze = computeTargetAtmosphere('golden', 'haze', 'full');
    const rain = computeTargetAtmosphere('golden', 'rain', 'full');

    expect(clear.fogDensity).toBe(TIME_PRESETS.golden.fogDensity);
    expect(haze.fogDensity).toBeGreaterThan(clear.fogDensity);
    expect(rain.sunIntensity).toBeLessThan(clear.sunIntensity);
  });

  it('disables weather lighting modifiers and rain particles when weatherEffects is off', () => {
    const offRain = computeTargetAtmosphere('dusk', 'rain', 'off');
    expect(offRain.fogDensity).toBe(TIME_PRESETS.dusk.fogDensity);
    expect(getRainParticleCount('rain', 'off', 'high')).toBe(0);
    expect(getRainParticleCount('clear', 'full', 'high')).toBe(0);
  });

  it('scales rain particles for reduced weatherEffects and lower graphics presets', () => {
    const fullHigh = getRainParticleCount('rain', 'full', 'high');
    const fullMed = getRainParticleCount('rain', 'full', 'medium');
    const reduced = getRainParticleCount('rain', 'reduced', 'high');

    expect(fullHigh).toBeGreaterThan(fullMed);
    expect(fullMed).toBeGreaterThan(reduced);
    expect(reduced).toBeGreaterThan(0);
  });

  it('exposes calibrated toneMappingExposure and fillIntensity across time and weather', () => {
    const goldenClear = computeTargetAtmosphere('golden', 'clear', 'full');
    const duskClear = computeTargetAtmosphere('dusk', 'clear', 'full');
    const nightClear = computeTargetAtmosphere('night', 'clear', 'full');

    expect(goldenClear.toneMappingExposure).toBe(1.08);
    expect(duskClear.toneMappingExposure).toBe(1.02);
    expect(nightClear.toneMappingExposure).toBe(0.96);

    expect(goldenClear.fillIntensity).toBeGreaterThan(0.3);
    expect(duskClear.fillIntensity).toBeGreaterThan(0.3);
    expect(nightClear.fillIntensity).toBeGreaterThan(0.3);

    const goldenHaze = computeTargetAtmosphere('golden', 'haze', 'full');
    const goldenRain = computeTargetAtmosphere('golden', 'rain', 'full');
    expect(goldenHaze.fillIntensity).toBeGreaterThan(goldenClear.fillIntensity);
    expect(goldenHaze.toneMappingExposure).toBeGreaterThan(0.9);
    expect(goldenRain.toneMappingExposure).toBeGreaterThan(0.9);
  });

  it('scales dust particle counts by weather, weatherEffects, and graphics quality', () => {
    expect(getDustParticleCount('clear', 'full', 'low')).toBe(0);
    expect(getDustParticleCount('haze', 'off', 'high')).toBe(0);
    expect(getDustParticleCount('rain', 'full', 'high')).toBe(0);

    const highHaze = getDustParticleCount('haze', 'full', 'high');
    const highClear = getDustParticleCount('clear', 'full', 'high');
    const medHaze = getDustParticleCount('haze', 'full', 'medium');
    const highHazeReduced = getDustParticleCount('haze', 'reduced', 'high');

    expect(highHaze).toBe(300);
    expect(highClear).toBe(210);
    expect(medHaze).toBe(140);
    expect(highHazeReduced).toBe(165);
  });

  it('keeps night + rain lighting in cool non-brown slate tones', () => {
    const nightRain = computeTargetAtmosphere('night', 'rain', 'full');

    for (const colorHex of [nightRain.bg, nightRain.fog, nightRain.hemiSky]) {
      const { r, g, b } = hexToRgb(colorHex);
      expect(b).toBeGreaterThan(r);
      expect(b).toBeGreaterThanOrEqual(g);
    }
    expect(nightRain.dustDensity).toBe(0);
    expect(nightRain.fillIntensity).toBeGreaterThan(TIME_PRESETS.night.fillIntensity);
  });

  it('bounds rain splash counts across rain counts and graphics qualities', () => {
    expect(getRainSplashCount(0, 'high')).toBe(0);
    expect(getRainSplashCount(-10, 'medium')).toBe(0);
    expect(getRainSplashCount(320, 'low')).toBe(0);

    expect(getRainSplashCount(10, 'medium')).toBe(24);
    expect(getRainSplashCount(320, 'medium')).toBe(90);
    expect(getRainSplashCount(560, 'medium')).toBe(157);
    expect(getRainSplashCount(850, 'high')).toBe(220);
  });

  it('computes sun glare and night celestials across time, weather, and weatherEffects', () => {
    // Daytime (golden / dusk) clear vs haze vs rain
    const goldenClear = getSkyCelestialState('golden', 'clear', 'full');
    const duskClear = getSkyCelestialState('dusk', 'clear', 'full');
    expect(goldenClear.showSunGlare).toBe(true);
    expect(goldenClear.showNightCelestials).toBe(false);
    expect(goldenClear.moonOpacity).toBe(0);
    expect(goldenClear.starOpacity).toBe(0);
    expect(duskClear.showSunGlare).toBe(true);
    expect(duskClear.sunGlareOpacity).toBeGreaterThan(goldenClear.sunGlareOpacity);
    expect(duskClear.sunGlareScale).toBeGreaterThan(goldenClear.sunGlareScale);

    const goldenHazeFull = getSkyCelestialState('golden', 'haze', 'full');
    const goldenHazeOff = getSkyCelestialState('golden', 'haze', 'off');
    expect(goldenHazeFull.sunGlareOpacity).toBeGreaterThan(goldenClear.sunGlareOpacity);
    expect(goldenHazeFull.sunGlareScale).toBeGreaterThan(goldenClear.sunGlareScale);
    expect(goldenHazeOff).toEqual(goldenClear);

    // Nighttime clear vs haze (off / reduced / full)
    const nightClear = getSkyCelestialState('night', 'clear', 'full');
    const nightHazeOff = getSkyCelestialState('night', 'haze', 'off');
    const nightHazeReduced = getSkyCelestialState('night', 'haze', 'reduced');
    const nightHazeFull = getSkyCelestialState('night', 'haze', 'full');

    expect(nightClear.showSunGlare).toBe(false);
    expect(nightClear.showNightCelestials).toBe(true);
    expect(nightClear.moonOpacity).toBeCloseTo(0.88, 5);
    expect(nightClear.starOpacity).toBeCloseTo(0.78, 5);

    expect(nightHazeOff).toEqual(nightClear);
    expect(nightHazeReduced.moonOpacity).toBeLessThan(nightClear.moonOpacity);
    expect(nightHazeFull.moonOpacity).toBeLessThan(nightHazeReduced.moonOpacity);
    expect(nightHazeFull.starOpacity).toBeLessThan(nightClear.starOpacity);
    expect(nightHazeReduced.starOpacity).toEqual(nightHazeFull.starOpacity);

    // Rain hides both sun glare and night celestials across all times & effect levels
    for (const time of ['golden', 'dusk', 'night'] as const) {
      for (const fx of ['off', 'reduced', 'full'] as const) {
        const state = getSkyCelestialState(time, 'rain', fx);
        expect(state.showSunGlare).toBe(false);
        expect(state.showNightCelestials).toBe(false);
        expect(state.sunGlareOpacity).toBe(0);
        expect(state.moonOpacity).toBe(0);
        expect(state.starOpacity).toBe(0);
      }
    }
  });
});
