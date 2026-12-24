import type { GraphicsQuality } from '../systems/settingsStorage';
import type { DistrictZoneSpec } from './worldData';

const DISTRICT_STREAMING_SCALES: Record<GraphicsQuality, number> = {
  high: 0.72,
  medium: 0.48,
  low: 0.36
};

const MIN_SCALED_LOAD_RADIUS = 100;
const MIN_HYSTERESIS_GAP = 15;

/**
 * Returns the outer-district streaming radius multiplier for the active graphics quality tier.
 */
export function getDistrictStreamingScale(quality: GraphicsQuality): number {
  return DISTRICT_STREAMING_SCALES[quality] ?? DISTRICT_STREAMING_SCALES.high;
}

/**
 * Computes which outer district zones should remain mounted based on player XZ position
 * using load/unload radius hysteresis to prevent boundary thrashing.
 */
export function resolveLoadedDistrictZones(
  playerX: number,
  playerZ: number,
  currentlyLoaded: ReadonlySet<string>,
  zones: DistrictZoneSpec[],
  radiusScale = 1
): Set<string> {
  const safeScale = Number.isFinite(radiusScale) && radiusScale > 0 ? radiusScale : 1;
  const next = new Set<string>();

  for (const zone of zones) {
    const dist = Math.hypot(playerX - zone.center[0], playerZ - zone.center[1]);
    const isLoaded = currentlyLoaded.has(zone.id);
    const loadRadius =
      safeScale === 1
        ? zone.loadRadius
        : Math.max(MIN_SCALED_LOAD_RADIUS, zone.loadRadius * safeScale);
    const unloadRadius =
      safeScale === 1
        ? zone.unloadRadius
        : Math.max(loadRadius + MIN_HYSTERESIS_GAP, zone.unloadRadius * safeScale);
    const threshold = isLoaded ? unloadRadius : loadRadius;

    if (dist <= threshold) {
      next.add(zone.id);
    }
  }

  return next;
}

export function setsEqual(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  if (a.size !== b.size) return false;
  for (const item of a) {
    if (!b.has(item)) return false;
  }
  return true;
}
