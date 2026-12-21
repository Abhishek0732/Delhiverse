import { describe, expect, it } from 'vitest';
import {
  computePedestrianHornSpeedMultiplier,
  computePedestrianSideStep,
  isPedestrianBlocked,
  PEDESTRIAN_CAPS,
  SHOPPER_CAPS,
  shouldWaitAtCrossing
} from './pedestrianSimulation';

describe('pedestrianSimulation', () => {
  it('waits at the Rafi Marg curb on red/amber and crosses on ns-green without mid-road stops', () => {
    expect(shouldWaitAtCrossing(52.5, 1, 'ew-green')).toBe(true);
    expect(shouldWaitAtCrossing(52.5, 1, 'ns-green')).toBe(false);
    expect(shouldWaitAtCrossing(77.5, -1, 'ew-amber')).toBe(true);
    // Already inside roadway crossing -> keep walking to clear street
    expect(shouldWaitAtCrossing(65, 1, 'ew-green')).toBe(false);
  });

  it('yields when a vehicle or player blocks the sidewalk/crossing ahead', () => {
    expect(isPedestrianBlocked(15.8, 60, 1, 16.0, 62)).toBe(true);
    expect(isPedestrianBlocked(15.8, 60, 1, 16.0, 57)).toBe(false);
    expect(isPedestrianBlocked(15.8, 60, 1, 22.0, 62)).toBe(false);
  });

  it('scales pedestrian and shopper density caps cleanly', () => {
    expect(PEDESTRIAN_CAPS.low).toBeLessThan(PEDESTRIAN_CAPS.medium);
    expect(PEDESTRIAN_CAPS.medium).toBeLessThan(PEDESTRIAN_CAPS.high);
    expect(SHOPPER_CAPS.low).toBeLessThan(SHOPPER_CAPS.medium);
    expect(SHOPPER_CAPS.medium).toBeLessThan(SHOPPER_CAPS.high);
  });

  it('quickens nearby pedestrians when player honks', () => {
    expect(computePedestrianHornSpeedMultiplier(0, 0, 0, 8, true)).toBeCloseTo(1.55, 5);
    expect(computePedestrianHornSpeedMultiplier(0, 0, 0, 30, true)).toBe(1.0);
    expect(computePedestrianHornSpeedMultiplier(0, 0, 0, 8, false)).toBe(1.0);
  });

  it('computes lateral separation when two pedestrians approach closely', () => {
    expect(computePedestrianSideStep(10.4, 20, 10.0, 20)).toBeGreaterThan(0);
    expect(computePedestrianSideStep(9.6, 20, 10.0, 20)).toBeLessThan(0);
    expect(computePedestrianSideStep(15, 20, 10, 20)).toBe(0);
  });
});
