import { describe, expect, it } from 'vitest';
import {
  findNearestEnterableVehicle,
  isVehicleColorUnlocked,
  isVehicleUnlocked,
  VEHICLE_ORDER,
  VEHICLE_SPECS,
  type EnterableCandidate
} from './vehicleCatalog';

describe('findNearestEnterableVehicle', () => {
  const pool: EnterableCandidate[] = [
    { id: 'cruiser', kind: 'cruiser', x: 7, z: 14, hiddenWhileDriven: false },
    { id: 'auto-1', kind: 'auto', x: 20, z: 20, hiddenWhileDriven: false },
    { id: 'bus-1', kind: 'bus', x: 35, z: 20, hiddenWhileDriven: false }
  ];

  it('finds the closest vehicle within range', () => {
    const found = findNearestEnterableVehicle(pool, 19.5, 22);
    expect(found?.id).toBe('auto-1');
  });

  it('returns null when player is too far from any vehicle', () => {
    const found = findNearestEnterableVehicle(pool, -40, -40);
    expect(found).toBeNull();
  });

  it('ignores vehicles currently driven by the player', () => {
    const hiddenPool = pool.map((v) =>
      v.id === 'auto-1' ? { ...v, hiddenWhileDriven: true } : v
    );
    const found = findNearestEnterableVehicle(hiddenPool, 19.5, 22);
    expect(found).toBeNull();
  });

  it('defines distinct handling specs, color options, and milestone unlock checks for all 4 vehicles', () => {
    expect(VEHICLE_ORDER).toEqual(['cruiser', 'sedan', 'auto', 'bus']);
    expect(VEHICLE_SPECS.cruiser.maxForwardSpeed).toBeGreaterThan(VEHICLE_SPECS.auto.maxForwardSpeed);
    expect(VEHICLE_SPECS.auto.turnFactor).toBeGreaterThan(VEHICLE_SPECS.bus.turnFactor);
    expect(VEHICLE_SPECS.bus.accel).toBeLessThan(VEHICLE_SPECS.cruiser.accel);

    expect(isVehicleUnlocked('cruiser', 0)).toBe(true);
    expect(isVehicleUnlocked('auto', 0)).toBe(true);
    expect(isVehicleUnlocked('sedan', 0)).toBe(false);
    expect(isVehicleUnlocked('sedan', 100)).toBe(true);
    expect(isVehicleUnlocked('bus', 200)).toBe(false);
    expect(isVehicleUnlocked('bus', 250)).toBe(true);

    for (const kind of VEHICLE_ORDER) {
      expect(VEHICLE_SPECS[kind].colorOptions.length).toBeGreaterThanOrEqual(3);
      expect(isVehicleColorUnlocked(VEHICLE_SPECS[kind].colorOptions[0], 0)).toBe(true);
    }
  });
});
