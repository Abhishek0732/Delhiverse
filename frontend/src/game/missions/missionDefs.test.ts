import { describe, expect, it } from 'vitest';
import {
  CENTRAL_DELHI_MISSIONS,
  isWithinCheckpoint,
  selectNextMission
} from './missionDefs';

describe('CENTRAL_DELHI_MISSIONS', () => {
  it('validates all defined Central Delhi and NCR missions', () => {
    expect(CENTRAL_DELHI_MISSIONS.length).toBeGreaterThanOrEqual(8);
    const ids = CENTRAL_DELHI_MISSIONS.map((m) => m.id);
    expect(ids).toContain('metro-station-pickup');
    expect(ids).toContain('delhi-mall-dropoff');
    expect(ids).toContain('noida-sector-18-run');
    expect(ids).toContain('red-fort-heritage');
    expect(ids).toContain('chandni-chowk-bazaar');
  });

  it('selects the next incomplete mission and wraps around', () => {
    const first = selectNextMission([]);
    expect(first.id).toBe('india-gate-overlook');

    const second = selectNextMission(['india-gate-overlook']);
    expect(second.id).toBe('janpath-express');

    const wrapped = selectNextMission(CENTRAL_DELHI_MISSIONS.map((m) => m.id));
    expect(wrapped.id).toBe('india-gate-overlook');
  });

  it('detects checkpoint arrival within radius', () => {
    expect(isWithinCheckpoint(3, -140, [0, 0, -142], 10)).toBe(true);
    expect(isWithinCheckpoint(25, -140, [0, 0, -142], 10)).toBe(false);
  });
});
