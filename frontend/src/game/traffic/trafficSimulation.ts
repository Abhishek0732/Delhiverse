import { expDampAlpha, lerpAngle, shortestAngleDiff } from '../systems/movementMath';
import type { TrafficDensity } from '../systems/settingsStorage';
import type { SignalPhase, WorldVehicleRecord } from '../systems/worldRuntime';
import { VEHICLE_SPECS, type VehicleKind } from '../vehicles/vehicleCatalog';

export const TRAFFIC_AI_CAPS: Record<TrafficDensity, number> = {
  low: 6,
  medium: 11,
  high: 16
};

export const AI_MESH_ACTIVE_RADIUS = 280;
export const AI_SIM_ACTIVE_RADIUS = 360;
export const AI_NEAR_SIM_RADIUS = 140;

export interface TrafficAgentRuntime {
  stuckSec: number;
  bypassSec: number;
  hornNudgeSec?: number;
}

/**
 * Checks whether a vehicle approaching a signalized Central Delhi crossing
 * should stop at the stop line for the current signal phase.
 */
export function isBlockedByTrafficLight(
  x: number,
  z: number,
  dirX: number,
  dirZ: number,
  phase: SignalPhase
): boolean {
  if (Math.abs(x) < 12 && Math.abs(dirZ) > 0.7 && phase !== 'ns-green') {
    if (dirZ < 0 && ((z > -3 && z < 4) || (z > 76 && z < 84))) return true;
    if (dirZ > 0 && ((z < -26 && z > -34) || (z < 54 && z > 46))) return true;
  }
  if (
    Math.abs(dirX) > 0.7 &&
    (Math.abs(z + 15) < 12 || Math.abs(z - 65) < 12) &&
    phase !== 'ew-green'
  ) {
    if (dirX > 0 && x < -14 && x > -24) return true;
    if (dirX < 0 && x > 14 && x < 24) return true;
  }
  return false;
}

/**
 * Computes longitudinal distance to an obstacle in the vehicle's forward lane corridor,
 * or null if the obstacle is outside the lane or behind the vehicle.
 */
export function computeAheadObstacleDist(
  vx: number,
  vz: number,
  dirX: number,
  dirZ: number,
  ox: number,
  oz: number,
  maxRange = 20,
  laneHalfWidth = 3.6
): number | null {
  const rx = ox - vx;
  const rz = oz - vz;
  const forwardProj = rx * dirX + rz * dirZ;
  if (forwardProj <= 0 || forwardProj >= maxRange) return null;
  const sideDist = Math.abs(rx * -dirZ + rz * dirX);
  if (sideDist >= laneHalfWidth) return null;
  return forwardProj;
}

/**
 * Computes bumper-to-bumper safe following gap from both vehicles' physical lengths.
 */
export function getVehicleClearanceGap(
  selfKind: VehicleKind,
  otherKind: VehicleKind | 'player',
  baseBuffer = 4.6
): number {
  const selfHalfLen = VEHICLE_SPECS[selfKind].halfExtents[2];
  const otherHalfLen = otherKind === 'player' ? 0.5 : VEHICLE_SPECS[otherKind].halfExtents[2];
  return selfHalfLen + otherHalfLen + baseBuffer;
}

/**
 * Computes smooth target cruise speed given distance to the closest blocking object ahead.
 */
export function computeTargetTrafficSpeed(
  maxSpeed: number,
  blockedBySignal: boolean,
  nearestAheadDist: number | null,
  stopGap: number
): number {
  if (blockedBySignal) return 0;
  if (nearestAheadDist === null) return maxSpeed;
  if (nearestAheadDist <= stopGap) return 0;
  const slowStart = stopGap + 9;
  if (nearestAheadDist >= slowStart) return maxSpeed;
  const ratio = (nearestAheadDist - stopGap) / (slowStart - stopGap);
  return maxSpeed * Math.max(0.18, ratio);
}

export interface TrafficStepContext {
  playerX: number;
  playerZ: number;
  vehicleX: number;
  vehicleZ: number;
  isVehicleOccupied: boolean;
  playerHonking?: boolean;
  signalPhase: SignalPhase;
  allVehicles: WorldVehicleRecord[];
  vehicleIndex: number;
}

/**
 * Advances one AI vehicle along its waypoint loop with signal obedience, gradual
 * safe-following braking, and deadlock recovery when stalled behind non-signal traffic.
 */
export function stepTrafficAgent(
  v: WorldVehicleRecord,
  agentState: TrafficAgentRuntime,
  dt: number,
  ctx: TrafficStepContext
): void {
  if (!v.route || v.route.length === 0) return;

  const [tx, tz] = v.route[v.waypointIdx];
  const dx = tx - v.x;
  const dz = tz - v.z;
  const distToTarget = Math.hypot(dx, dz);

  if (distToTarget < 2.2) {
    v.waypointIdx = (v.waypointIdx + 1) % v.route.length;
  }

  const dirX = distToTarget > 0.01 ? dx / distToTarget : -Math.sin(v.yaw);
  const dirZ = distToTarget > 0.01 ? dz / distToTarget : -Math.cos(v.yaw);
  const targetYaw = Math.atan2(-dirX, -dirZ);
  const cornerAngle = Math.abs(shortestAngleDiff(v.yaw, targetYaw));
  const cornerMaxSpeed = v.maxSpeed * Math.max(0.45, 1 - cornerAngle * 0.55);

  v.yaw = lerpAngle(v.yaw, targetYaw, expDampAlpha(6, dt));

  const blockedBySignal = isBlockedByTrafficLight(v.x, v.z, dirX, dirZ, ctx.signalPhase);

  // Brief clearance nudge when the player honks nearby while not stopped at a red light
  if (
    ctx.playerHonking &&
    !blockedBySignal &&
    Math.hypot(v.x - ctx.vehicleX, v.z - ctx.vehicleZ) < 16
  ) {
    agentState.hornNudgeSec = 0.85;
  } else if ((agentState.hornNudgeSec ?? 0) > 0) {
    agentState.hornNudgeSec = Math.max(0, (agentState.hornNudgeSec ?? 0) - dt);
  }

  const selfHalfWidth = VEHICLE_SPECS[v.kind].halfExtents[0];
  let requiredStopGap = getVehicleClearanceGap(v.kind, 'sedan');
  let nearestAhead: number | null = null;

  const consider = (
    ox: number,
    oz: number,
    otherKind: VehicleKind | 'player'
  ) => {
    const otherHalfWidth = otherKind === 'player' ? 0.45 : VEHICLE_SPECS[otherKind].halfExtents[0];
    const gap = getVehicleClearanceGap(v.kind, otherKind);
    const d = computeAheadObstacleDist(
      v.x,
      v.z,
      dirX,
      dirZ,
      ox,
      oz,
      gap + 10,
      selfHalfWidth + otherHalfWidth + 0.65
    );
    if (d !== null && (nearestAhead === null || d < nearestAhead)) {
      nearestAhead = d;
      requiredStopGap = gap;
    }
  };

  if (ctx.isVehicleOccupied) {
    consider(ctx.vehicleX, ctx.vehicleZ, 'cruiser');
  } else {
    consider(ctx.playerX, ctx.playerZ, 'player');
  }

  if (agentState.bypassSec > 0) {
    agentState.bypassSec = Math.max(0, agentState.bypassSec - dt);
  } else {
    for (let j = 0; j < ctx.allVehicles.length; j++) {
      if (j === ctx.vehicleIndex || ctx.allVehicles[j].hiddenWhileDriven) continue;
      consider(ctx.allVehicles[j].x, ctx.allVehicles[j].z, ctx.allVehicles[j].kind);
    }
  }

  // Deadlock recovery: if stalled by another vehicle (not a red light) > 5.5s, allow brief clearance
  const blockedByTraffic =
    !blockedBySignal && nearestAhead !== null && nearestAhead <= requiredStopGap + 0.5;
  if (blockedByTraffic && v.speed < 0.35) {
    agentState.stuckSec += dt;
    if (agentState.stuckSec > 5.5) {
      agentState.stuckSec = 0;
      agentState.bypassSec = 1.6;
      nearestAhead = null;
    }
  } else {
    agentState.stuckSec = 0;
  }

  const hornBoost = (agentState.hornNudgeSec ?? 0) > 0 ? 1.15 : 1.0;
  const targetSpeed = computeTargetTrafficSpeed(
    cornerMaxSpeed * hornBoost,
    blockedBySignal,
    nearestAhead,
    requiredStopGap
  );
  const accelRate = targetSpeed < v.speed ? 8 : 2.5;
  v.speed = v.speed + (targetSpeed - v.speed) * expDampAlpha(accelRate, dt);

  // Smooth lateral lane-offset weave when bypassing a stalled obstacle
  const lateralRate =
    agentState.bypassSec > 0 ? Math.sin((agentState.bypassSec / 1.6) * Math.PI) * 2.2 : 0;
  v.x += (dirX * v.speed - dirZ * lateralRate) * dt;
  v.z += (dirZ * v.speed + dirX * lateralRate) * dt;
}
