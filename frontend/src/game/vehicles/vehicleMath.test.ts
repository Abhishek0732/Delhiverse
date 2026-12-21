import { describe, expect, it } from 'vitest';
import {
  computeEngineRpmRatio,
  computeVehicleExitCandidates,
  computeVehicleExitPosition,
  computeVehicleGear,
  MAX_FORWARD_SPEED,
  MAX_REVERSE_SPEED,
  stepArcadeVehicle
} from './vehicleMath';

describe('stepArcadeVehicle', () => {
  it('accelerates forward along -Z when yaw is 0', () => {
    const res = stepArcadeVehicle(
      0,
      0,
      0,
      { throttle: true, brakeReverse: false, steerLeft: false, steerRight: false, handbrake: false },
      0.5
    );
    expect(res.forwardSpeed).toBeGreaterThan(0);
    expect(res.vx).toBeCloseTo(0, 5);
    expect(res.vz).toBeLessThan(0);
  });

  it('caps forward and reverse speeds at configured limits', () => {
    const fwd = stepArcadeVehicle(
      MAX_FORWARD_SPEED,
      0,
      0,
      { throttle: true, brakeReverse: false, steerLeft: false, steerRight: false, handbrake: false },
      1
    );
    expect(fwd.forwardSpeed).toBe(MAX_FORWARD_SPEED);

    const rev = stepArcadeVehicle(
      MAX_REVERSE_SPEED,
      0,
      0,
      { throttle: false, brakeReverse: true, steerLeft: false, steerRight: false, handbrake: false },
      1
    );
    expect(rev.forwardSpeed).toBe(MAX_REVERSE_SPEED);
  });

  it('turns left when moving forward and steering left', () => {
    const res = stepArcadeVehicle(
      12,
      0,
      0.4,
      { throttle: true, brakeReverse: false, steerLeft: true, steerRight: false, handbrake: false },
      0.2
    );
    expect(res.yaw).toBeGreaterThan(0);
  });

  it('places exit position to the left of the driver door', () => {
    const exit = computeVehicleExitPosition(10, 0.8, 20, 0);
    expect(exit.x).toBeCloseTo(7.5, 5);
    expect(exit.z).toBeCloseTo(20, 5);
  });

  it('orders safe exit candidates around all four sides of a vehicle', () => {
    const candidates = computeVehicleExitCandidates(10, 0.5, 20, 0, 1.05, 2.25);
    expect(candidates.map((c) => c.label)).toEqual(['left', 'right', 'rear', 'front']);
    expect(candidates[0].position.x).toBeLessThan(10);
    expect(candidates[1].position.x).toBeGreaterThan(10);
    expect(candidates[2].position.z).toBeGreaterThan(20);
    expect(candidates[3].position.z).toBeLessThan(20);
  });

  it('computes automatic gear indicator states P, R, N, and 1-5', () => {
    expect(computeVehicleGear(0, 28, true, false)).toBe('P');
    expect(computeVehicleGear(-4, 28, false, true)).toBe('R');
    expect(computeVehicleGear(0, 28, false, false)).toBe('N');
    expect(computeVehicleGear(3, 28, false, false)).toBe('1');
    expect(computeVehicleGear(14, 28, false, false)).toBe('3');
    expect(computeVehicleGear(27, 28, false, false)).toBe('5');
  });

  it('induces lateral slip when cornering at speed and amplifies slide under handbrake', () => {
    const normalTurn = stepArcadeVehicle(
      18,
      0,
      0.45,
      { throttle: true, brakeReverse: false, steerLeft: true, steerRight: false, handbrake: false },
      0.08,
      { lateralGrip: 9.5 }
    );
    const handbrakeTurn = stepArcadeVehicle(
      18,
      0,
      0.45,
      { throttle: false, brakeReverse: false, steerLeft: true, steerRight: false, handbrake: true },
      0.08,
      { lateralGrip: 9.5 }
    );

    expect(Math.abs(normalTurn.lateralSpeed)).toBeGreaterThan(0);
    expect(Math.abs(handbrakeTurn.lateralSpeed)).toBeGreaterThan(
      Math.abs(normalTurn.lateralSpeed)
    );
  });

  it('computes realistic engine RPM across idle, gear bands, and reverse', () => {
    expect(computeEngineRpmRatio(0, 28, 'N', false)).toBeCloseTo(0.14, 5);
    expect(computeEngineRpmRatio(0, 28, 'P', true)).toBeCloseTo(0.38, 5);
    const lowGear = computeEngineRpmRatio(5, 28, '1', true);
    const upshift = computeEngineRpmRatio(7, 28, '2', false);
    expect(lowGear).toBeGreaterThan(upshift);
    expect(computeEngineRpmRatio(-5, 28, 'R', true)).toBeGreaterThan(0.4);
  });
});
