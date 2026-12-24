import type { DistrictId } from '../../stores/gameStore';

export interface MovementInput {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  moveX?: number;
  moveY?: number;
}

export interface HorizontalVelocity {
  vx: number;
  vz: number;
  speed: number;
  targetYaw: number | null;
}

export const WALK_SPEED = 5.5;
export const SPRINT_SPEED = 15.0;

/**
 * Computes camera-relative XZ movement velocity and facing yaw from digital or analog inputs.
 * Camera yaw = 0 faces toward -Z (north toward India Gate).
 */
export function computeCameraRelativeMovement(
  input: MovementInput,
  cameraYaw: number
): HorizontalVelocity {
  const localZ =
    input.moveY !== undefined
      ? -input.moveY
      : (input.backward ? 1 : 0) - (input.forward ? 1 : 0);
  const localX =
    input.moveX !== undefined ? input.moveX : (input.right ? 1 : 0) - (input.left ? 1 : 0);

  const rawLen = Math.hypot(localX, localZ);
  if (rawLen < 0.05) {
    return { vx: 0, vz: 0, speed: 0, targetYaw: null };
  }

  const magnitude = Math.min(1, rawLen);
  const nx = localX / rawLen;
  const nz = localZ / rawLen;

  const cosYaw = Math.cos(cameraYaw);
  const sinYaw = Math.sin(cameraYaw);

  const worldX = nx * cosYaw + nz * sinYaw;
  const worldZ = -nx * sinYaw + nz * cosYaw;

  const maxSpeed = input.sprint ? SPRINT_SPEED : WALK_SPEED;
  const speed = maxSpeed * magnitude;
  return {
    vx: worldX * speed,
    vz: worldZ * speed,
    speed,
    targetYaw: Math.atan2(worldX, worldZ)
  };
}

/**
 * Returns the signed shortest angular difference (to - from) in [-PI, PI].
 */
export function shortestAngleDiff(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/**
 * Computes a frame-rate-independent exponential smoothing factor in [0, 1].
 */
export function expDampAlpha(rate: number, dt: number): number {
  if (dt <= 0 || rate <= 0) return 0;
  return 1 - Math.exp(-rate * dt);
}

/**
 * Smoothly interpolates between two angles in radians along the shortest arc.
 */
export function lerpAngle(current: number, target: number, alpha: number): number {
  const diff = shortestAngleDiff(current, target);
  return current + diff * Math.min(1, Math.max(0, alpha));
}

/**
 * Smoothly accelerates/decelerates horizontal player velocity with reduced air-control authority.
 */
export function stepHorizontalVelocity(
  currentVx: number,
  currentVz: number,
  targetVx: number,
  targetVz: number,
  grounded: boolean,
  dt: number
): { vx: number; vz: number } {
  const targetSpeed = Math.hypot(targetVx, targetVz);
  const rate = !grounded ? 3.8 : targetSpeed > 0.05 ? 14 : 11;
  const alpha = expDampAlpha(rate, dt);
  const vx = currentVx + (targetVx - currentVx) * alpha;
  const vz = currentVz + (targetVz - currentVz) * alpha;

  if (targetSpeed < 0.05 && Math.hypot(vx, vz) < 0.04) {
    return { vx: 0, vz: 0 };
  }
  return { vx, vz };
}

/**
 * Clamps third-person camera distance against wall/building raycast hits to avoid clipping.
 */
export function computeSafeCameraDistance(
  desiredDist: number,
  hitDist: number | null,
  minDist = 1.4,
  wallMargin = 0.35
): number {
  if (hitDist === null) return desiredDist;
  return Math.max(minDist, Math.min(desiredDist, hitDist - wallMargin));
}

const COMPASS_LABELS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

/**
 * Converts camera yaw (0 = facing -Z North) into compass degrees [0, 360) and cardinal label.
 */
export function computeCompassHeading(cameraYawRad: number): {
  degrees: number;
  cardinal: (typeof COMPASS_LABELS)[number];
} {
  const raw = ((-cameraYawRad * 180) / Math.PI) % 360;
  const degrees = Math.round((raw + 360) % 360) % 360;
  const idx = Math.round(degrees / 45) % 8;
  return { degrees, cardinal: COMPASS_LABELS[idx] };
}

/**
 * Resolves the active Central Delhi district label based on world XZ coordinates.
 */
export function resolveCentralDelhiDistrict(
  z: number,
  x = 0
): {
  id: DistrictId;
  label: string;
} {
  if (z <= -195 && x <= -18) {
    return { id: 'chandni-chowk', label: 'Chandni Chowk Bazaar — Old Delhi' };
  }
  if (z <= -195) {
    return { id: 'red-fort', label: 'Red Fort (Lal Qila) — Old Delhi' };
  }
  if (x >= 228) {
    return { id: 'noida-sector-18', label: 'Noida Sector 18 & Expressway — NCR' };
  }
  if (x >= 164) {
    return { id: 'yamuna-bridge', label: 'Yamuna Cable-Stayed Bridge — East Delhi' };
  }
  if (x >= 72) {
    return { id: 'east-metro', label: 'Delhi Metro Station Corridor — New Delhi' };
  }
  if (x <= -125 && z >= 25 && z <= 105) {
    return { id: 'delhi-mall', label: 'Delhi Mall & Select Plaza — New Delhi' };
  }
  if (z <= -52) {
    return { id: 'india-gate', label: 'India Gate C-Hexagon — New Delhi' };
  }
  if (x <= -112 && z >= -45 && z <= 10) {
    return { id: 'janpath', label: 'Janpath & Sarojini Flea Market — New Delhi' };
  }
  if (x <= -42 && z >= -45 && z <= 35) {
    return { id: 'janpath', label: 'Janpath Avenue — New Delhi' };
  }
  if (z >= 110) {
    return { id: 'central-vista', label: 'Raisina Hill Vista — New Delhi' };
  }
  return { id: 'kartavya-path', label: 'Kartavya Path — Central Delhi' };
}
