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
  brakeForce?: number;
  drag?: number;
  turnFactor?: number;
  steerResponse?: number;
  maxSteer?: number;
  lateralGrip?: number;
}

export interface VehicleStepResult {
  forwardSpeed: number;
  lateralSpeed: number;
  yaw: number;
  steerAngle: number;
  vx: number;
  vz: number;
}

export type VehicleGear = 'P' | 'R' | 'N' | '1' | '2' | '3' | '4' | '5';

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
  options?: VehicleStepOptions,
  currentLateralSpeed = 0
): VehicleStepResult {
  const maxFwd = options?.maxForwardSpeed ?? MAX_FORWARD_SPEED;
  const maxRev = options?.maxReverseSpeed ?? MAX_REVERSE_SPEED;
  const accel = options?.accel ?? 18;
  const brakeForce = options?.brakeForce ?? 30;
  const drag = options?.drag ?? 4.2;
  const turnFactor = options?.turnFactor ?? 2.4;
  const steerResponse = options?.steerResponse ?? 10;
  const maxSteer = options?.maxSteer ?? 0.52;
  const lateralGrip = options?.lateralGrip ?? 9.5;

  let speed = currentSpeed;
  const handbrakeDecel = Math.max(24, brakeForce * 0.9);

  if (input.handbrake) {
    const sign = Math.sign(speed);
    speed = Math.abs(speed) <= handbrakeDecel * dt ? 0 : speed - sign * handbrakeDecel * dt;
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
  const steerAlpha = 1 - Math.exp(-steerResponse * Math.max(0, dt));
  const steerAngle = currentSteerAngle + (targetSteer * maxSteer - currentSteerAngle) * steerAlpha;

  // Turning rate scales with speed and gently damps at high speed for planted highway control
  const speedFactor = Math.min(1, Math.abs(speed) / 6);
  const highSpeedDamp = 1 / (1 + Math.abs(speed) * 0.032);
  const handbrakeRotBoost = input.handbrake && Math.abs(speed) > 3 ? 1.22 : 1.0;
  const directionSign = speed >= 0 ? 1 : -1;
  const turnRate =
    steerAngle * turnFactor * speedFactor * highSpeedDamp * handbrakeRotBoost * directionSign;
  const yaw = currentYaw + turnRate * dt;

  // Lateral tire slip & grip damping (reduced grip during handbrake allows controlled slides)
  const effectiveGrip = input.handbrake ? lateralGrip * 0.28 : lateralGrip;
  const slipImpulse = -speed * turnRate * 0.24 * dt;
  let lateralSpeed =
    (currentLateralSpeed + slipImpulse) * Math.exp(-effectiveGrip * Math.max(0, dt));
  if (Math.abs(speed) < 0.2 && Math.abs(lateralSpeed) < 0.05) {
    lateralSpeed = 0;
  }

  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);

  return {
    forwardSpeed: speed,
    lateralSpeed,
    yaw,
    steerAngle,
    vx: forwardX * speed + rightX * lateralSpeed,
    vz: forwardZ * speed + rightZ * lateralSpeed
  };
}

/**
 * Derives an intuitive automatic gear indicator from current speed and driver inputs.
 */
export function computeVehicleGear(
  forwardSpeed: number,
  maxForwardSpeed: number,
  handbrake: boolean,
  brakeReverse: boolean
): VehicleGear {
  if (handbrake && Math.abs(forwardSpeed) < 0.4) return 'P';
  if (forwardSpeed < -0.35 || (Math.abs(forwardSpeed) <= 0.35 && brakeReverse)) return 'R';
  if (Math.abs(forwardSpeed) < 0.35) return 'N';
  const ratio = Math.min(1, Math.abs(forwardSpeed) / Math.max(1, maxForwardSpeed));
  if (ratio < 0.22) return '1';
  if (ratio < 0.45) return '2';
  if (ratio < 0.68) return '3';
  if (ratio < 0.88) return '4';
  return '5';
}

/**
 * Computes simulated normalized engine RPM [0.14..1.0] from actual speed, active gear band,
 * and throttle load (arcade simulation without torque-converter physics).
 */
export function computeEngineRpmRatio(
  forwardSpeed: number,
  maxForwardSpeed: number,
  gear: VehicleGear,
  throttling: boolean
): number {
  if (gear === 'P' || gear === 'N') {
    return throttling ? 0.38 : 0.14;
  }
  const absRatio = Math.min(1, Math.abs(forwardSpeed) / Math.max(1, maxForwardSpeed));
  if (gear === 'R') {
    return Math.min(1, 0.22 + absRatio * 1.4 + (throttling ? 0.12 : 0));
  }
  const bands: Record<'1' | '2' | '3' | '4' | '5', [number, number]> = {
    '1': [0, 0.22],
    '2': [0.22, 0.45],
    '3': [0.45, 0.68],
    '4': [0.68, 0.88],
    '5': [0.88, 1.0]
  };
  const [low, high] = bands[gear];
  const inGear = Math.min(1, Math.max(0, (absRatio - low) / Math.max(0.01, high - low)));
  const baseRpm = 0.28 + inGear * 0.62 + (throttling ? 0.1 : 0);
  return Math.min(1, Math.max(0.14, baseRpm));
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
