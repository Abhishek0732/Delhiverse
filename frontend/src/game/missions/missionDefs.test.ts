import { describe, expect, it } from 'vitest';
import {
  CENTRAL_DELHI_MISSIONS,
  isCheckpointSatisfied,
  isWithinCheckpoint,
  selectNextMission
} from './missionDefs';

describe('CENTRAL_DELHI_MISSIONS', () => {
  it('validates all defined Central Delhi and NCR missions across all 5 types', () => {
    expect(CENTRAL_DELHI_MISSIONS.length).toBeGreaterThanOrEqual(8);
    const ids = CENTRAL_DELHI_MISSIONS.map((m) => m.id);
    expect(ids).toContain('metro-station-pickup');
    expect(ids).toContain('delhi-mall-dropoff');
    expect(ids).toContain('noida-sector-18-run');
    expect(ids).toContain('red-fort-heritage');
    expect(ids).toContain('chandni-chowk-bazaar');
    expect(ids).toContain('central-vista-circuit');

    const types = new Set(CENTRAL_DELHI_MISSIONS.map((m) => m.type));
    expect(types).toEqual(
      new Set([
        'landmark-visit',
        'passenger-drop',
        'city-delivery',
        'checkpoint-drive',
        'free-exploration'
      ])
    );
  });

  it('selects the next incomplete mission and wraps around', () => {
    const first = selectNextMission([]);
    expect(first.id).toBe('india-gate-overlook');

    const second = selectNextMission(['india-gate-overlook']);
    expect(second.id).toBe('janpath-express');

    const wrapped = selectNextMission(CENTRAL_DELHI_MISSIONS.map((m) => m.id));
    expect(wrapped.id).toBe('india-gate-overlook');
  });

  it('detects checkpoint arrival and enforces requireStop when configured', () => {
    expect(isWithinCheckpoint(3, -140, [0, 0, -142], 10)).toBe(true);
    expect(isWithinCheckpoint(25, -140, [0, 0, -142], 10)).toBe(false);

    const stopCp = { label: 'Stop', pos: [0, 0, -142] as [number, number, number], radius: 10, requireStop: true };
    expect(isCheckpointSatisfied(0, -142, 12, stopCp)).toBe(false);
    expect(isCheckpointSatisfied(0, -142, 1.8, stopCp)).toBe(true);
  });
});
