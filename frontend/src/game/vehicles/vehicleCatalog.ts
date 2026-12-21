export type VehicleKind = 'cruiser' | 'sedan' | 'auto' | 'bus';

export interface VehicleColorOption {
  label: string;
  hex: string;
  unlockXp?: number;
}

export interface VehicleSpec {
  kind: VehicleKind;
  label: string;
  description: string;
  halfExtents: [number, number, number];
  maxForwardSpeed: number;
  maxReverseSpeed: number;
  accel: number;
  brakeForce: number;
  drag: number;
  turnFactor: number;
  steerResponse: number;
  maxSteer: number;
  wheelRadius: number;
  rollFactor: number;
  lateralGrip: number;
  cameraDist: number;
  cameraHeight: number;
  firstPersonOffset: [number, number, number];
  unlockXp: number;
  colorOptions: VehicleColorOption[];
}

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  cruiser: {
    kind: 'cruiser',
    label: 'Delhi Cruiser',
    description: 'Responsive city cruiser built for quick weaves down Kartavya Path.',
    halfExtents: [1.05, 0.55, 2.25],
    maxForwardSpeed: 29,
    maxReverseSpeed: -9.5,
    accel: 19,
    brakeForce: 34,
    drag: 4.0,
    turnFactor: 2.55,
    steerResponse: 11,
    maxSteer: 0.52,
    wheelRadius: 0.35,
    rollFactor: 0.08,
    lateralGrip: 9.5,
    cameraDist: 8.2,
    cameraHeight: 1.4,
    firstPersonOffset: [0, 1.48, -1.05],
    unlockXp: 0,
    colorOptions: [
      { label: 'Taxi White', hex: '#f1f5f9', unlockXp: 0 },
      { label: 'Saffron Gold', hex: '#f59e0b', unlockXp: 0 },
      { label: 'Midnight Blue', hex: '#1e3a8a', unlockXp: 150 },
      { label: 'Heritage Maroon', hex: '#7f1d1d', unlockXp: 250 }
    ]
  },
  sedan: {
    kind: 'sedan',
    label: 'City Sedan',
    description: 'Balanced everyday handling with smooth highway cruising stability.',
    halfExtents: [0.98, 0.55, 2.1],
    maxForwardSpeed: 26,
    maxReverseSpeed: -8.5,
    accel: 16.5,
    brakeForce: 31,
    drag: 3.8,
    turnFactor: 2.35,
    steerResponse: 9.5,
    maxSteer: 0.5,
    wheelRadius: 0.35,
    rollFactor: 0.065,
    lateralGrip: 11.0,
    cameraDist: 7.8,
    cameraHeight: 1.35,
    firstPersonOffset: [0, 1.44, -1.0],
    unlockXp: 100,
    colorOptions: [
      { label: 'Slate Silver', hex: '#94a3b8', unlockXp: 0 },
      { label: 'Pearl White', hex: '#e2e8f0', unlockXp: 0 },
      { label: 'Royal Blue', hex: '#1e40af', unlockXp: 150 },
      { label: 'Charcoal', hex: '#334155', unlockXp: 250 }
    ]
  },
  auto: {
    kind: 'auto',
    label: 'Auto-Rickshaw',
    description: 'Iconic three-wheeler with tight turning for crowded Chandni Chowk lanes.',
    halfExtents: [0.72, 0.65, 1.2],
    maxForwardSpeed: 19,
    maxReverseSpeed: -6,
    accel: 22,
    brakeForce: 36,
    drag: 5.2,
    turnFactor: 3.45,
    steerResponse: 13,
    maxSteer: 0.64,
    wheelRadius: 0.28,
    rollFactor: 0.13,
    lateralGrip: 7.5,
    cameraDist: 6.2,
    cameraHeight: 1.3,
    firstPersonOffset: [0, 1.42, -0.75],
    unlockXp: 0,
    colorOptions: [
      { label: 'Delhi Green', hex: '#15803d', unlockXp: 0 },
      { label: 'CNG Emerald', hex: '#059669', unlockXp: 0 },
      { label: 'Bajaj Teal', hex: '#0f766e', unlockXp: 150 },
      { label: 'Saffron Trim', hex: '#b45309', unlockXp: 250 }
    ]
  },
  bus: {
    kind: 'bus',
    label: 'DTC City Bus',
    description: 'Heavy public transit coach with wide turning radius and steady momentum.',
    halfExtents: [1.3, 1.1, 3.85],
    maxForwardSpeed: 17,
    maxReverseSpeed: -5.5,
    accel: 10.5,
    brakeForce: 22,
    drag: 2.8,
    turnFactor: 1.45,
    steerResponse: 6.5,
    maxSteer: 0.4,
    wheelRadius: 0.45,
    rollFactor: 0.1,
    lateralGrip: 8.5,
    cameraDist: 12.2,
    cameraHeight: 2.4,
    firstPersonOffset: [0, 2.18, -3.92],
    unlockXp: 250,
    colorOptions: [
      { label: 'DTC Crimson', hex: '#dc2626', unlockXp: 0 },
      { label: 'AC Metro Blue', hex: '#1d4ed8', unlockXp: 0 },
      { label: 'Cluster Orange', hex: '#ea580c', unlockXp: 250 },
      { label: 'Electric Green', hex: '#15803d', unlockXp: 350 }
    ]
  }
};

export const VEHICLE_ORDER: VehicleKind[] = ['cruiser', 'sedan', 'auto', 'bus'];

export function isVehicleUnlocked(kind: VehicleKind, xp: number): boolean {
  return xp >= VEHICLE_SPECS[kind].unlockXp;
}

export function isVehicleColorUnlocked(color: VehicleColorOption, xp: number): boolean {
  return xp >= (color.unlockXp ?? 0);
}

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
