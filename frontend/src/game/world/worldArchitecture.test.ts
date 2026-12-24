import { describe, expect, it } from 'vitest';
import { computeRouteDistance, findRoadRoute, resolveWaypointLabel } from './roadGraph';
import {
  clampToWorldBounds,
  OUTER_DISTRICT_ZONES,
  ROAD_SEGMENTS,
  WORLD_BOUNDS
} from './worldData';
import { getDistrictStreamingScale, resolveLoadedDistrictZones } from './worldStreaming';

describe('worldData bounds & segments', () => {
  it('clamps out-of-bounds coordinates inside the playable NCR ground plane', () => {
    const inside = clampToWorldBounds(0, 24);
    expect(inside).toEqual({ x: 0, z: 24, clamped: false });

    const tooFarEast = clampToWorldBounds(999, -15, 4);
    expect(tooFarEast).toEqual({ x: WORLD_BOUNDS.maxX - 4, z: -15, clamped: true });

    const tooFarNorth = clampToWorldBounds(0, -999, 4);
    expect(tooFarNorth).toEqual({ x: 0, z: WORLD_BOUNDS.minZ + 4, clamped: true });
  });

  it('defines connected road segments within world bounds', () => {
    expect(ROAD_SEGMENTS.length).toBeGreaterThanOrEqual(12);
    for (const seg of ROAD_SEGMENTS) {
      expect(seg.width).toBeGreaterThan(0);
      expect(seg.length).toBeGreaterThan(0);
    }
  });
});

describe('roadGraph', () => {
  it('routes from Kartavya Path to Noida Sector 18 via Janpath & Yamuna Bridge', () => {
    const route = findRoadRoute(0, 24, 275, -15);
    expect(route.length).toBeGreaterThanOrEqual(5);
    expect(route[0]).toEqual([0, 24]);
    expect(route[route.length - 1]).toEqual([275, -15]);
    // Must pass through the Yamuna Bridge nodes (x = 166 and x = 226, z = -15)
    expect(route).toContainEqual([166, -15]);
    expect(route).toContainEqual([226, -15]);
  });

  it('routes north around India Gate to Red Fort', () => {
    const route = findRoadRoute(0, 24, 0, -270);
    expect(route).toContainEqual([0, -142]);
    expect(route).toContainEqual([0, -270]);
  });
});

describe('worldStreaming', () => {
  it('loads nearby zones and applies hysteresis before unloading', () => {
    const atSpawn = resolveLoadedDistrictZones(0, 24, new Set(), OUTER_DISTRICT_ZONES);
    expect(atSpawn.has('red-fort')).toBe(true);
    expect(atSpawn.has('metro-station')).toBe(true);
    expect(atSpawn.has('yamuna-noida')).toBe(true);

    // At x = -170, z = 200: distance to yamuna-noida (240, -15) is ~463m > 410m unloadRadius
    const atSouthWest = resolveLoadedDistrictZones(-170, 200, atSpawn, OUTER_DISTRICT_ZONES);
    expect(atSouthWest.has('yamuna-noida')).toBe(false);
    expect(atSouthWest.has('delhi-mall')).toBe(true);

    // Moving to just outside loadRadius (365m) keeps it loaded if already loaded (<= 410m)
    const hysteresisKeep = resolveLoadedDistrictZones(240, 355, new Set(['yamuna-noida']), OUTER_DISTRICT_ZONES);
    expect(hysteresisKeep.has('yamuna-noida')).toBe(true);
  });

  it('scales district streaming radii by graphics quality while preserving hysteresis', () => {
    const highScale = getDistrictStreamingScale('high');
    const mediumScale = getDistrictStreamingScale('medium');
    const lowScale = getDistrictStreamingScale('low');

    expect(highScale).toBe(0.72);
    expect(mediumScale).toBe(0.48);
    expect(lowScale).toBe(0.36);
    expect(highScale).toBeGreaterThan(mediumScale);
    expect(mediumScale).toBeGreaterThan(lowScale);

    // At player spawn (0, 24), red-fort (0, -295) is 319m away -> unmounted on medium and low
    const spawnMed = resolveLoadedDistrictZones(0, 24, new Set(), OUTER_DISTRICT_ZONES, mediumScale);
    const spawnLow = resolveLoadedDistrictZones(0, 24, new Set(), OUTER_DISTRICT_ZONES, lowScale);
    expect(spawnMed.has('red-fort')).toBe(false);
    expect(spawnLow.has('red-fort')).toBe(false);

    // Moving north toward Red Fort (0, -200, dist=95m) mounts red-fort on both medium and low
    const northMed = resolveLoadedDistrictZones(0, -200, spawnMed, OUTER_DISTRICT_ZONES, mediumScale);
    const northLow = resolveLoadedDistrictZones(0, -200, spawnLow, OUTER_DISTRICT_ZONES, lowScale);
    expect(northMed.has('red-fort')).toBe(true);
    expect(northLow.has('red-fort')).toBe(true);

    // Medium red-fort scaled radii: load = 340*0.48 = 163.2m, unload = 390*0.48 = 187.2m
    // At (0, -120) dist is 175m: inside unload band, outside load band
    const bandUnmounted = resolveLoadedDistrictZones(0, -120, new Set(), OUTER_DISTRICT_ZONES, mediumScale);
    const bandMounted = resolveLoadedDistrictZones(0, -120, new Set(['red-fort']), OUTER_DISTRICT_ZONES, mediumScale);
    expect(bandUnmounted.has('red-fort')).toBe(false);
    expect(bandMounted.has('red-fort')).toBe(true);

    // Even under extreme scale where MIN_SCALED_LOAD_RADIUS (100m) clamps loadRadius,
    // unloadRadius retains at least MIN_HYSTERESIS_GAP (15m) above loadRadius
    const tinyScale = 0.1;
    const clampedUnmounted = resolveLoadedDistrictZones(0, -187, new Set(), OUTER_DISTRICT_ZONES, tinyScale);
    const clampedMounted = resolveLoadedDistrictZones(0, -187, new Set(['red-fort']), OUTER_DISTRICT_ZONES, tinyScale);
    expect(clampedUnmounted.has('red-fort')).toBe(false); // dist=108m > 100m loadRadius
    expect(clampedMounted.has('red-fort')).toBe(true);    // dist=108m <= 115m unloadRadius
  });
});

describe('computeRouteDistance & resolveWaypointLabel', () => {
  it('sums road-route segment lengths and handles empty/single-point routes', () => {
    expect(computeRouteDistance([])).toBeNull();
    expect(computeRouteDistance([[0, 0]])).toBeNull();
    expect(
      computeRouteDistance([
        [0, 0],
        [30, 0],
        [30, 40]
      ])
    ).toBe(70);
  });

  it('resolves nearby landmarks and district names while preserving raw coordinates', () => {
    const nearGate = resolveWaypointLabel(4, -92);
    expect(nearGate.label).toBe('Near India Gate');
    expect(nearGate.coordsText).toBe('4, -92');

    const inNoida = resolveWaypointLabel(260, 20);
    expect(inNoida.label).toContain('Noida');
    expect(inNoida.coordsText).toBe('260, 20');
  });
});
