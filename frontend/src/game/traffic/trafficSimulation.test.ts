import { describe, expect, it } from 'vitest';
import type { WorldVehicleRecord } from '../systems/worldRuntime';
import {
  computeAheadObstacleDist,
  computeTargetTrafficSpeed,
  getVehicleClearanceGap,
  isBlockedByTrafficLight,
  stepTrafficAgent,
  TRAFFIC_AI_CAPS,
  type TrafficAgentRuntime
} from './trafficSimulation';

describe('trafficSimulation', () => {
  it('obeys traffic signal stop lines for NS and EW corridors', () => {
    expect(isBlockedByTrafficLight(0, 0, 0, -1, 'ew-green')).toBe(true);
    expect(isBlockedByTrafficLight(0, 0, 0, -1, 'ns-green')).toBe(false);
    expect(isBlockedByTrafficLight(-18, -15, 1, 0, 'ns-green')).toBe(true);
    expect(isBlockedByTrafficLight(-18, -15, 1, 0, 'ew-green')).toBe(false);
  });

  it('gradually slows down for vehicles ahead and stops at safe following distance', () => {
    const clear = computeTargetTrafficSpeed(12, false, null, 10);
    const slowing = computeTargetTrafficSpeed(12, false, 14, 10);
    const stopped = computeTargetTrafficSpeed(12, false, 9.5, 10);

    expect(clear).toBe(12);
    expect(slowing).toBeGreaterThan(0);
    expect(slowing).toBeLessThan(12);
    expect(stopped).toBe(0);
  });

  it('detects obstacles only inside the forward lane corridor', () => {
    expect(computeAheadObstacleDist(0, 0, 0, -1, 1, -12)).toBeCloseTo(12, 5);
    expect(computeAheadObstacleDist(0, 0, 0, -1, 8, -12)).toBeNull();
    expect(computeAheadObstacleDist(0, 0, 0, -1, 0, 10)).toBeNull();
  });

  it('recovers from non-signal vehicle deadlocks after threshold duration', () => {
    const ai: WorldVehicleRecord = {
      id: 'ai-test',
      kind: 'sedan',
      behavior: 'ai',
      x: 0,
      y: 0,
      z: 20,
      yaw: 0,
      hiddenWhileDriven: false,
      route: [
        [0, 20],
        [0, -40]
      ],
      waypointIdx: 1,
      speed: 0,
      maxSpeed: 12
    };
    const blocker: WorldVehicleRecord = {
      id: 'blocker',
      kind: 'sedan',
      behavior: 'parked',
      x: 0,
      y: 0,
      z: 12,
      yaw: 0,
      hiddenWhileDriven: false,
      waypointIdx: 0,
      speed: 0,
      maxSpeed: 0
    };
    const runtime: TrafficAgentRuntime = { stuckSec: 0, bypassSec: 0 };

    // Simulate 6 seconds stalled behind a parked car
    for (let i = 0; i < 120; i++) {
      stepTrafficAgent(ai, runtime, 0.05, {
        playerX: 100,
        playerZ: 100,
        vehicleX: 100,
        vehicleZ: 100,
        isVehicleOccupied: false,
        signalPhase: 'ns-green',
        allVehicles: [ai, blocker],
        vehicleIndex: 0
      });
    }

    expect(runtime.bypassSec > 0 || ai.speed > 0.5).toBe(true);
  });

  it('bounds AI vehicle counts per traffic density preset', () => {
    expect(TRAFFIC_AI_CAPS.low).toBeLessThan(TRAFFIC_AI_CAPS.medium);
    expect(TRAFFIC_AI_CAPS.medium).toBeLessThan(TRAFFIC_AI_CAPS.high);
    expect(TRAFFIC_AI_CAPS.high).toBeLessThanOrEqual(16);
  });

  it('reduces target cruise speed into sharp turns', () => {
    const ai: WorldVehicleRecord = {
      id: 'ai-turn',
      kind: 'sedan',
      behavior: 'ai',
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      hiddenWhileDriven: false,
      route: [
        [0, 0],
        [40, 0]
      ],
      waypointIdx: 1,
      speed: 12,
      maxSpeed: 12
    };
    const runtime: TrafficAgentRuntime = { stuckSec: 0, bypassSec: 0 };
    stepTrafficAgent(ai, runtime, 0.05, {
      playerX: 100,
      playerZ: 100,
      vehicleX: 100,
      vehicleZ: 100,
      isVehicleOccupied: false,
      signalPhase: 'ns-green',
      allVehicles: [ai],
      vehicleIndex: 0
    });
    expect(ai.speed).toBeLessThan(12);
  });

  it('scales bumper-to-bumper clearance gap by vehicle dimensions', () => {
    expect(getVehicleClearanceGap('bus', 'sedan')).toBeGreaterThan(
      getVehicleClearanceGap('auto', 'sedan')
    );
    expect(getVehicleClearanceGap('sedan', 'player')).toBeLessThan(
      getVehicleClearanceGap('sedan', 'bus')
    );
  });
});
