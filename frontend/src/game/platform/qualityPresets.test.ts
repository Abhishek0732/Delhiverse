import { describe, expect, it } from 'vitest';
import { clampCapByPreset, resolveQualityPreset } from './qualityPresets';

describe('qualityPresets', () => {
  it('resolves exact low, medium, and high preset caps', () => {
    const low = resolveQualityPreset('low', 1, { isMobileOrTabletSize: false, hasTouch: false }, 1);
    expect(low).toMatchObject({
      quality: 'low',
      shadows: false,
      shadowMapSize: 512,
      shadowCascades: 1,
      envResolution: 64,
      anisotropy: 1,
      textureTier: 'low',
      lodDistanceBias: 0.6,
      rainParticleScale: 0.35,
      dustParticleCount: 0,
      maxInstancedTrees: 48,
      maxAiVehiclesCap: 6,
      maxPedestriansCap: 9,
      maxShoppersCap: 16,
      enableWetRoadReflections: false,
      enableStreetlightPools: false,
      enableHdriIbl: false
    });

    const medium = resolveQualityPreset('medium', 1, { isMobileOrTabletSize: false, hasTouch: false }, 1);
    expect(medium).toMatchObject({
      quality: 'medium',
      shadows: true,
      shadowMapSize: 1024,
      shadowCascades: 2,
      envResolution: 128,
      anisotropy: 2,
      textureTier: 'medium',
      lodDistanceBias: 0.8,
      rainParticleScale: 0.65,
      dustParticleCount: 140,
      maxInstancedTrees: 96,
      maxAiVehiclesCap: 11,
      maxPedestriansCap: 14,
      maxShoppersCap: 28,
      enableWetRoadReflections: true,
      enableStreetlightPools: true,
      enableHdriIbl: true
    });

    const high = resolveQualityPreset('high', 1, { isMobileOrTabletSize: false, hasTouch: false }, 1);
    expect(high).toMatchObject({
      quality: 'high',
      shadows: true,
      shadowMapSize: 2048,
      shadowCascades: 3,
      envResolution: 256,
      anisotropy: 4,
      textureTier: 'high',
      lodDistanceBias: 1.0,
      rainParticleScale: 1.0,
      dustParticleCount: 300,
      maxInstancedTrees: 160,
      maxAiVehiclesCap: 16,
      maxPedestriansCap: 19,
      maxShoppersCap: 38,
      enableWetRoadReflections: true,
      enableStreetlightPools: true,
      enableHdriIbl: true
    });
  });

  it('sets maxDpr to 1.65 on mobile/tablet touch devices and 2.0 on desktop', () => {
    const mobileTouch = resolveQualityPreset('medium', 1, { isMobileOrTabletSize: true, hasTouch: true }, 2);
    expect(mobileTouch.maxDpr).toBe(1.65);

    const desktop = resolveQualityPreset('high', 1, { isMobileOrTabletSize: false, hasTouch: false }, 2);
    expect(desktop.maxDpr).toBe(2.0);

    const mobileNoTouch = resolveQualityPreset('medium', 1, { isMobileOrTabletSize: true, hasTouch: false }, 2);
    expect(mobileNoTouch.maxDpr).toBe(2.0);

    const noCaps = resolveQualityPreset('high', 1, undefined, 2);
    expect(noCaps.maxDpr).toBe(2.0);
  });

  it('clamps resolved dpr to [0.5, maxDpr]', () => {
    // Lower bound 0.5
    expect(
      resolveQualityPreset('low', 0.2, { isMobileOrTabletSize: false, hasTouch: false }, 1).dpr
    ).toBe(0.5);
    expect(
      resolveQualityPreset('low', 0.1, { isMobileOrTabletSize: true, hasTouch: true }, 1.5).dpr
    ).toBe(0.5);

    // Upper bound 1.65 on mobile touch (e.g., 2 * 0.85 = 1.7 -> 1.65)
    expect(
      resolveQualityPreset('medium', 0.85, { isMobileOrTabletSize: true, hasTouch: true }, 2).dpr
    ).toBe(1.65);

    // Upper bound 2.0 on desktop (e.g., 3 * 1.0 = 3.0 -> 2.0)
    expect(
      resolveQualityPreset('high', 1.0, { isMobileOrTabletSize: false, hasTouch: false }, 3).dpr
    ).toBe(2.0);

    // Intermediate unclipped values
    expect(
      resolveQualityPreset('medium', 0.75, { isMobileOrTabletSize: true, hasTouch: true }, 2).dpr
    ).toBeCloseTo(1.5, 5);
    expect(
      resolveQualityPreset('high', 0.85, { isMobileOrTabletSize: false, hasTouch: false }, 2).dpr
    ).toBeCloseTo(1.7, 5);

    // Non-finite fallback safety
    expect(
      resolveQualityPreset('high', Number.NaN, { isMobileOrTabletSize: false, hasTouch: false }, Number.NaN).dpr
    ).toBe(1);
  });

  it('clamps density caps by preset caps via clampCapByPreset', () => {
    expect(clampCapByPreset(18, 6)).toBe(6);
    expect(clampCapByPreset(10, 11)).toBe(10);
    expect(clampCapByPreset(16, 16)).toBe(16);
  });
});
