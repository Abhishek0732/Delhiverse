import { describe, expect, it } from 'vitest';
import { resolveObstacleVelocity } from './obstacleGuard';

describe('resolveObstacleVelocity', () => {
  it('stops completely on head-on obstacle collision', () => {
    const res = resolveObstacleVelocity(0, -15, 0, 1);
    expect(res).toEqual({ vx: 0, vz: 0, blockedHeadOn: true });
  });

  it('slides along wall tangent on shallow glancing contact', () => {
    const res = resolveObstacleVelocity(10, -2, 0, 1);
    expect(res.blockedHeadOn).toBe(false);
    expect(res.vx).toBeCloseTo(10, 5);
    expect(res.vz).toBeCloseTo(0, 5);
  });

  it('preserves velocity when moving away from obstacle normal', () => {
    const res = resolveObstacleVelocity(0, 8, 0, 1);
    expect(res).toEqual({ vx: 0, vz: 8, blockedHeadOn: false });
  });
});
