export interface SafeVelocityResult {
  vx: number;
  vz: number;
  blockedHeadOn: boolean;
}

/**
 * Prevents velocity from pushing into a detected obstacle surface.
 * Stops dead on frontal impacts (dot <= -0.55) and slides smoothly on glancing angles.
 */
export function resolveObstacleVelocity(
  vx: number,
  vz: number,
  normalX: number,
  normalZ: number
): SafeVelocityResult {
  const speed = Math.hypot(vx, vz);
  if (speed < 1e-4) {
    return { vx: 0, vz: 0, blockedHeadOn: false };
  }

  const nLen = Math.hypot(normalX, normalZ);
  if (nLen < 1e-4) {
    return { vx: 0, vz: 0, blockedHeadOn: true };
  }

  const nx = normalX / nLen;
  const nz = normalZ / nLen;
  const dot = vx * nx + vz * nz;

  // Moving away from obstacle
  if (dot >= 0) {
    return { vx, vz, blockedHeadOn: false };
  }

  const cosAngle = dot / speed; // in [-1, 0)
  if (cosAngle <= -0.55) {
    return { vx: 0, vz: 0, blockedHeadOn: true };
  }

  // Glancing contact: project out inward component
  return {
    vx: vx - dot * nx,
    vz: vz - dot * nz,
    blockedHeadOn: false
  };
}
