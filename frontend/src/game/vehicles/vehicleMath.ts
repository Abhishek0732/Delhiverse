export interface VehicleStepInput {
  throttle: boolean;
  brakeReverse: boolean;
  steerLeft: boolean;
  steerRight: boolean;
  handbrake: boolean;
}

export interface VehicleStepOptions {
  maxForwardSpeed?: number;
  maxReverseSpeed?: number;
  accel?: number;
  turnFactor?: number;
}

export interface VehicleStepResult {
  forwardSpeed: number;
  yaw: number;
  steerAngle: number;
  vx: number;
  vz: number;
}

export const MAX_FORWARD_SPEED = 28; // ~100 km/h
export const MAX_REVERSE_SPEED = -9;

/**
 * Computes arcade vehicle kinematics for smooth, predictable browser driving.
 * Vehicle yaw = 0 faces toward -Z (north toward India Gate).
 */
export function stepArcadeVehicle(
  currentSpeed: number,
  currentYaw: number,
  currentSteerAngle: number,
  input: VehicleStepInput,
  dt: number,
  options?: VehicleStepOptions
): VehicleStepResult {
  const maxFwd = options?.maxForwardSpeed ?? MAX_FORWARD_SPEED;
  const maxRev = options?.maxReverseSpeed ?? MAX_REVERSE_SPEED;
  const accel = options?.accel ?? 18;
  const turnFactor = options?.turnFactor ?? 2.4;

  let speed = currentSpeed;
  const brakeForce = 30;
  const drag = 4.2;

  if (input.handbrake) {
    const sign = Math.sign(speed);
    speed = Math.abs(speed) <= 36 * dt ? 0 : speed - sign * 36 * dt;
  } else if (input.throttle) {
    speed = Math.min(maxFwd, speed + (speed < 0 ? brakeForce : accel) * dt);
  } else if (input.brakeReverse) {
    speed = Math.max(maxRev, speed - (speed > 0 ? brakeForce : accel * 0.75) * dt);
  } else {
    const sign = Math.sign(speed);
    const drop = drag * dt;
    speed = Math.abs(speed) <= drop ? 0 : speed - sign * drop;
  }

  const targetSteer = (input.steerLeft ? 1 : 0) - (input.steerRight ? 1 : 0);
  const maxSteer = 0.52;
  const steerAngle =
    currentSteerAngle + (targetSteer * maxSteer - currentSteerAngle) * Math.min(1, dt * 10);

  // Turning rate scales with speed so stationary vehicles don't spin in place
  const speedFactor = Math.min(1, Math.abs(speed) / 6);
  const directionSign = speed >= 0 ? 1 : -1;
  const turnRate = steerAngle * turnFactor * speedFactor * directionSign;
  const yaw = currentYaw + turnRate * dt;

  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);

  return {
    forwardSpeed: speed,
    yaw,
    steerAngle,
    vx: forwardX * speed,
    vz: forwardZ * speed
  };
}

/**
 * Computes a safe on-foot exit position beside the driver's left door.
 */
export function computeVehicleExitPosition(
  vehicleX: number,
  vehicleY: number,
  vehicleZ: number,
  yaw: number,
  sideDistance = 2.5
): { x: number; y: number; z: number } {
  return {
    x: vehicleX - Math.cos(yaw) * sideDistance,
    y: Math.max(1.25, vehicleY + 0.4),
    z: vehicleZ + Math.sin(yaw) * sideDistance
  };
}

export interface VehicleExitCandidate {
  label: 'left' | 'right' | 'rear' | 'front';
  position: { x: number; y: number; z: number };
  rayOrigin: { x: number; y: number; z: number };
  rayDir: { x: number; y: number; z: number };
  rayDistance: number;
}

/**
 * Generates ordered exit candidates (left door, right door, rear, front) with raycast
 * clearance probes so exiting near walls or traffic never places the player inside obstacles.
 */
export function computeVehicleExitCandidates(
  vehicleX: number,
  vehicleY: number,
  vehicleZ: number,
  yaw: number,
  halfWidth: number,
  halfLength: number
): VehicleExitCandidate[] {
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);
  const fwdX = -Math.sin(yaw);
  const fwdZ = -Math.cos(yaw);

  const exitY = Math.max(1.25, vehicleY + 0.4);
  const probeY = Math.max(0.8, vehicleY + 0.8);
  const sideDist = halfWidth + 1.4;
  const endDist = halfLength + 1.5;

  return [
    {
      label: 'left',
      position: { x: vehicleX - rightX * sideDist, y: exitY, z: vehicleZ - rightZ * sideDist },
      rayOrigin: {
        x: vehicleX - rightX * (halfWidth + 0.12),
        y: probeY,
        z: vehicleZ - rightZ * (halfWidth + 0.12)
      },
      rayDir: { x: -rightX, y: 0, z: -rightZ },
      rayDistance: 1.5
    },
    {
      label: 'right',
      position: { x: vehicleX + rightX * sideDist, y: exitY, z: vehicleZ + rightZ * sideDist },
      rayOrigin: {
        x: vehicleX + rightX * (halfWidth + 0.12),
        y: probeY,
        z: vehicleZ + rightZ * (halfWidth + 0.12)
      },
      rayDir: { x: rightX, y: 0, z: rightZ },
      rayDistance: 1.5
    },
    {
      label: 'rear',
      position: { x: vehicleX - fwdX * endDist, y: exitY, z: vehicleZ - fwdZ * endDist },
      rayOrigin: {
        x: vehicleX - fwdX * (halfLength + 0.12),
        y: probeY,
        z: vehicleZ - fwdZ * (halfLength + 0.12)
      },
      rayDir: { x: -fwdX, y: 0, z: -fwdZ },
      rayDistance: 1.6
    },
    {
      label: 'front',
      position: { x: vehicleX + fwdX * endDist, y: exitY, z: vehicleZ + fwdZ * endDist },
      rayOrigin: {
        x: vehicleX + fwdX * (halfLength + 0.12),
        y: probeY,
        z: vehicleZ + fwdZ * (halfLength + 0.12)
      },
      rayDir: { x: fwdX, y: 0, z: fwdZ },
      rayDistance: 1.6
    }
  ];
}
