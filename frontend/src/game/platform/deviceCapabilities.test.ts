import { describe, expect, it } from 'vitest';
import {
  detectDeviceCapabilities,
  shouldShowTouchControls,
} from './deviceCapabilities';

describe('deviceCapabilities', () => {
  it('returns safe non-browser defaults in Node environment', () => {
    const caps = detectDeviceCapabilities();
    expect(caps.hasTouch).toBe(false);
    expect(caps.isCoarsePointer).toBe(false);
    expect(caps.isMobileOrTabletSize).toBe(false);
    expect(caps.orientation).toBe('landscape');
    expect(caps.viewportWidth).toBe(1280);
    expect(caps.viewportHeight).toBe(720);
  });

  it('respects touchControlsMode settings', () => {
    expect(
      shouldShowTouchControls('off', { hasTouch: true, isCoarsePointer: true }),
    ).toBe(false);
    expect(
      shouldShowTouchControls('always', { hasTouch: false, isCoarsePointer: false }),
    ).toBe(true);
    expect(
      shouldShowTouchControls('auto', { hasTouch: true, isCoarsePointer: false }),
    ).toBe(true);
    expect(
      shouldShowTouchControls('auto', { hasTouch: false, isCoarsePointer: true }),
    ).toBe(true);
    expect(
      shouldShowTouchControls('auto', { hasTouch: false, isCoarsePointer: false }),
    ).toBe(false);
  });
});
