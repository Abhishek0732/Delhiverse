import type { TrafficDensity } from '../systems/settingsStorage';
import type { SignalPhase } from '../systems/worldRuntime';

export const PEDESTRIAN_CAPS: Record<TrafficDensity, number> = {
  low: 9,
  medium: 14,
  high: 19
};

export const SHOPPER_CAPS: Record<TrafficDensity, number> = {
  low: 16,
  medium: 28,
  high: 38
};

export const NPC_ACTIVE_RADIUS = 165;
export const NPC_NEAR_SIM_RADIUS = 75;

/**
 * Rafi Marg zebra crossing bounds along Kartavya Path sidewalks (z in [53.5, 76.5]).
 * Pedestrians wait at the curb if NS signal is not green, and walk across without teleporting
 * when NS is green (or finish crossing if already in the roadway).
 */
export function shouldWaitAtCrossing(z: number, dir: number, signalPhase: SignalPhase): boolean {
  if (signalPhase === 'ns-green') return false;
  if (dir > 0 && z >= 51.2 && z <= 53.5) return true;
  if (dir < 0 && z >= 76.5 && z <= 78.8) return true;
  return false;
}

/**
 * Checks whether a moving vehicle or player is immediately ahead of a promenade pedestrian.
 */
export function isPedestrianBlocked(
  px: number,
  pz: number,
  dir: number,
  obstacleX: number,
  obstacleZ: number,
  lateralMargin = 2.2,
  forwardMargin = 2.8
): boolean {
  if (Math.abs(obstacleX - px) > lateralMargin) return false;
  const dz = (obstacleZ - pz) * dir;
  return dz > 0 && dz < forwardMargin;
}

/**
 * Pedestrians quicken their pace when a player vehicle honks nearby.
 */
export function computePedestrianHornSpeedMultiplier(
  px: number,
  pz: number,
  vehicleX: number,
  vehicleZ: number,
  hornActive: boolean,
  radius = 14
): number {
  if (!hornActive) return 1.0;
  return Math.hypot(px - vehicleX, pz - vehicleZ) <= radius ? 1.55 : 1.0;
}

/**
 * Computes a gentle lateral X separation velocity so sidewalk pedestrians step around
 * nearby walkers instead of clipping through each other.
 */
export function computePedestrianSideStep(
  px: number,
  pz: number,
  otherX: number,
  otherZ: number,
  minSpacing = 1.45
): number {
  const dx = px - otherX;
  const dz = pz - otherZ;
  const dist = Math.hypot(dx, dz);
  if (dist >= minSpacing || dist < 0.001) return 0;
  const push = (1 - dist / minSpacing) * 1.1;
  return dx >= 0 ? push : -push;
}
