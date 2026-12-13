export interface VehicleStepInput {
  throttle: boolean;
  brakeReverse: boolean;
  steerLeft: boolean;
  steerRight: boolean;
  handbrake: boolean;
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
  dt: number
): VehicleStepResult {
  let speed = currentSpeed;
  const accel = 18;
  const brakeForce = 30;
  const drag = 4.2;

  if (input.handbrake) {
    const sign = Math.sign(speed);
    speed = Math.abs(speed) <= 36 * dt ? 0 : speed - sign * 36 * dt;
  } else if (input.throttle) {
    speed = Math.min(MAX_FORWARD_SPEED, speed + (speed < 0 ? brakeForce : accel) * dt);
  } else if (input.brakeReverse) {
    speed = Math.max(MAX_REVERSE_SPEED, speed - (speed > 0 ? brakeForce : accel * 0.75) * dt);
  } else {
    const sign = Math.sign(speed);
    const drop = drag * dt;
    speed = Math.abs(speed) <= drop ? 0 : speed - sign * drop;
  }

  const targetSteer = (input.steerLeft ? 1 : 0) - (input.steerRight ? 1 : 0);
  const maxSteer = 0.52;
  const steerAngle =
    currentSteerAngle + (targetSteer * maxSteer - currentSteerAngle) * Math.min(1, dt * 10);

  // Turning rate scales with speed so stationary cars don't spin in place
  const speedFactor = Math.min(1, Math.abs(speed) / 6);
  const directionSign = speed >= 0 ? 1 : -1;
  const turnRate = steerAngle * 2.4 * speedFactor * directionSign;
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
  yaw: number
): { x: number; y: number; z: number } {
  // Left side perpendicular to forward (-sin(yaw), -cos(yaw)) is (-cos(yaw), sin(yaw))
  return {
    x: vehicleX - Math.cos(yaw) * 2.5,
    y: Math.max(1.25, vehicleY + 0.4),
    z: vehicleZ + Math.sin(yaw) * 2.5
  };
}
