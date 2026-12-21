import { describe, expect, it } from 'vitest';
import { computeTargetAtmosphere, getRainParticleCount, TIME_PRESETS } from './atmosphereMath';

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
});
