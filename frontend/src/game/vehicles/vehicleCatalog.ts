export type VehicleKind = 'cruiser' | 'sedan' | 'auto' | 'bus';

export interface VehicleSpec {
  kind: VehicleKind;
  label: string;
  halfExtents: [number, number, number];
  maxForwardSpeed: number;
  maxReverseSpeed: number;
  accel: number;
  turnFactor: number;
  cameraDist: number;
  cameraHeight: number;
}

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  cruiser: {
    kind: 'cruiser',
    label: 'Delhi Cruiser',
    halfExtents: [1.05, 0.55, 2.25],
    maxForwardSpeed: 28,
    maxReverseSpeed: -9,
    accel: 18,
    turnFactor: 2.4,
    cameraDist: 8.2,
    cameraHeight: 1.4
  },
  sedan: {
    kind: 'sedan',
    label: 'City Sedan',
    halfExtents: [0.98, 0.55, 2.1],
    maxForwardSpeed: 26,
    maxReverseSpeed: -8.5,
    accel: 17,
    turnFactor: 2.5,
    cameraDist: 7.8,
    cameraHeight: 1.35
  },
  auto: {
    kind: 'auto',
    label: 'Auto-Rickshaw',
    halfExtents: [0.72, 0.65, 1.2],
    maxForwardSpeed: 19,
    maxReverseSpeed: -6,
    accel: 21,
    turnFactor: 3.2,
    cameraDist: 6.2,
    cameraHeight: 1.3
  },
  bus: {
    kind: 'bus',
    label: 'DTC City Bus',
    halfExtents: [1.3, 1.1, 3.85],
    maxForwardSpeed: 17,
    maxReverseSpeed: -5.5,
    accel: 11,
    turnFactor: 1.55,
    cameraDist: 12.2,
    cameraHeight: 2.4
  }
};

export interface EnterableCandidate {
  id: string;
  kind: VehicleKind;
  x: number;
  z: number;
  hiddenWhileDriven?: boolean;
}

/**
 * Returns the nearest available vehicle within entry range, or null if none is close enough.
 */
export function findNearestEnterableVehicle<T extends EnterableCandidate>(
  vehicles: T[],
  playerX: number,
  playerZ: number,
  maxDistance = 4.6
): T | null {
  let best: T | null = null;
  let bestDist = maxDistance;

  for (const v of vehicles) {
    if (v.hiddenWhileDriven) continue;
    // Account for larger vehicles (bus is wider/longer) by adding small radius slack
    const slack = v.kind === 'bus' ? 1.4 : v.kind === 'auto' ? 0 : 0.4;
    const d = Math.hypot(playerX - v.x, playerZ - v.z) - slack;
    if (d <= bestDist) {
      bestDist = d;
      best = v;
    }
  }

  return best;
}
