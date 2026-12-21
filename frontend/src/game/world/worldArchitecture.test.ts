import { describe, expect, it } from 'vitest';
import { computeRouteDistance, findRoadRoute, resolveWaypointLabel } from './roadGraph';
import {
  clampToWorldBounds,
  OUTER_DISTRICT_ZONES,
  ROAD_SEGMENTS,
  WORLD_BOUNDS
} from './worldData';
import { resolveLoadedDistrictZones } from './worldStreaming';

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
