import type { DistrictZoneSpec } from './worldData';

/**
 * Computes which outer district zones should remain mounted based on player XZ position
 * using load/unload radius hysteresis to prevent boundary thrashing.
 */
export function resolveLoadedDistrictZones(
  playerX: number,
  playerZ: number,
  currentlyLoaded: ReadonlySet<string>,
  zones: DistrictZoneSpec[]
): Set<string> {
  const next = new Set<string>();
  for (const zone of zones) {
    const dist = Math.hypot(playerX - zone.center[0], playerZ - zone.center[1]);
    const isLoaded = currentlyLoaded.has(zone.id);
    const threshold = isLoaded ? zone.unloadRadius : zone.loadRadius;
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
