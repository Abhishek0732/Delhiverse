import { describe, expect, it } from 'vitest';
import {
  computeCameraRelativeMovement,
  computeCompassHeading,
  computeSafeCameraDistance,
  expDampAlpha,
  lerpAngle,
  resolveCentralDelhiDistrict,
  shortestAngleDiff,
  SPRINT_SPEED,
  stepHorizontalVelocity,
  WALK_SPEED
} from './movementMath';

describe('computeCameraRelativeMovement', () => {
  it('returns zero velocity when no directional keys are pressed', () => {
    const result = computeCameraRelativeMovement(
      { forward: false, backward: false, left: false, right: false, sprint: false },
      0
    );
    expect(result).toEqual({ vx: 0, vz: 0, speed: 0, targetYaw: null });
  });

  it('moves along -Z when pressing forward with zero camera yaw', () => {
    const result = computeCameraRelativeMovement(
      { forward: true, backward: false, left: false, right: false, sprint: false },
      0
    );
    expect(result.vx).toBeCloseTo(0, 5);
    expect(result.vz).toBeCloseTo(-WALK_SPEED, 5);
    expect(result.speed).toBe(WALK_SPEED);
  });

  it('normalizes diagonal movement and applies sprint speed', () => {
    const result = computeCameraRelativeMovement(
      { forward: true, backward: false, left: false, right: true, sprint: true },
      0
    );
    expect(Math.hypot(result.vx, result.vz)).toBeCloseTo(SPRINT_SPEED, 5);
    expect(result.vx).toBeGreaterThan(0);
    expect(result.vz).toBeLessThan(0);
  });

  it('scales velocity proportionally for analog joystick input and ignores small deadzone noise', () => {
    const halfTilt = computeCameraRelativeMovement(
      { forward: false, backward: false, left: false, right: false, sprint: false, moveX: 0, moveY: 0.5 },
      0
    );
    expect(halfTilt.vx).toBeCloseTo(0, 5);
    expect(halfTilt.vz).toBeCloseTo(-WALK_SPEED * 0.5, 5);
    expect(halfTilt.speed).toBeCloseTo(WALK_SPEED * 0.5, 5);

    const deadzone = computeCameraRelativeMovement(
      { forward: false, backward: false, left: false, right: false, sprint: false, moveX: 0.02, moveY: -0.02 },
      0
    );
    expect(deadzone).toEqual({ vx: 0, vz: 0, speed: 0, targetYaw: null });
  });
});

describe('lerpAngle & exponential damping', () => {
  it('takes the shortest path across PI/-PI boundary', () => {
    const result = lerpAngle(Math.PI - 0.1, -Math.PI + 0.1, 0.5);
    expect(Math.abs(Math.abs(result) - Math.PI)).toBeLessThan(0.05);
    expect(shortestAngleDiff(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2, 5);
  });

  it('produces frame-rate-independent damping regardless of sub-stepping', () => {
    const singleStep = 1 - expDampAlpha(10, 0.1);
    const twoHalfSteps = (1 - expDampAlpha(10, 0.05)) * (1 - expDampAlpha(10, 0.05));
    expect(singleStep).toBeCloseTo(twoHalfSteps, 6);
  });
});

describe('resolveCentralDelhiDistrict', () => {
  it('identifies Central Delhi, Red Fort, Chandni Chowk, Metro, Mall, Yamuna Bridge, and Noida zones', () => {
    expect(resolveCentralDelhiDistrict(-256, -70).id).toBe('chandni-chowk');
    expect(resolveCentralDelhiDistrict(-280, 0).id).toBe('red-fort');
    expect(resolveCentralDelhiDistrict(-80, 0).id).toBe('india-gate');
    expect(resolveCentralDelhiDistrict(0, 0).id).toBe('kartavya-path');
    expect(resolveCentralDelhiDistrict(140, 0).id).toBe('central-vista');
    expect(resolveCentralDelhiDistrict(-10, -70).id).toBe('janpath');
    expect(resolveCentralDelhiDistrict(0, 95).id).toBe('east-metro');
    expect(resolveCentralDelhiDistrict(65, -155).id).toBe('delhi-mall');
    expect(resolveCentralDelhiDistrict(-15, 195).id).toBe('yamuna-bridge');
    expect(resolveCentralDelhiDistrict(-15, 275).id).toBe('noida-sector-18');
  });
});

describe('computeCompassHeading', () => {
  it('maps camera yaw to cardinal bearings and wraps cleanly around 360', () => {
    expect(computeCompassHeading(0)).toEqual({ degrees: 0, cardinal: 'N' });
    expect(computeCompassHeading(-Math.PI / 2)).toEqual({ degrees: 90, cardinal: 'E' });
    expect(computeCompassHeading(Math.PI)).toEqual({ degrees: 180, cardinal: 'S' });
    expect(computeCompassHeading(Math.PI / 2)).toEqual({ degrees: 270, cardinal: 'W' });
  });
});

describe('stepHorizontalVelocity & computeSafeCameraDistance', () => {
  it('smoothly accelerates on ground and preserves more momentum in mid-air', () => {
    const groundedAccel = stepHorizontalVelocity(0, 0, 0, -WALK_SPEED, true, 0.05);
    const airAccel = stepHorizontalVelocity(0, 0, 0, -WALK_SPEED, false, 0.05);
    expect(Math.abs(groundedAccel.vz)).toBeGreaterThan(Math.abs(airAccel.vz));
    expect(Math.abs(groundedAccel.vz)).toBeLessThan(WALK_SPEED);

    const stopped = stepHorizontalVelocity(0.01, 0.01, 0, 0, true, 0.1);
    expect(stopped).toEqual({ vx: 0, vz: 0 });
  });

  it('pulls camera inside desired distance on raycast hit without going below minDist', () => {
    expect(computeSafeCameraDistance(6.5, null, 1.6, 0.35)).toBe(6.5);
    expect(computeSafeCameraDistance(6.5, 4.0, 1.6, 0.35)).toBeCloseTo(3.65, 5);
    expect(computeSafeCameraDistance(6.5, 1.0, 1.6, 0.35)).toBe(1.6);
  });
});
