import { describe, expect, it } from 'vitest';
import {
  enterMobileImmersiveMode,
  exitMobileImmersiveMode,
  isFullscreenActive,
  isFullscreenSupported,
  isIosSafariFamily,
  isStandaloneDisplayMode
} from './mobileDisplay';

describe('mobileDisplay', () => {
  it('returns safe defaults in non-browser Node environment', async () => {
    expect(isStandaloneDisplayMode()).toBe(false);
    expect(isIosSafariFamily()).toBe(false);
    expect(isFullscreenSupported()).toBe(false);
    expect(isFullscreenActive()).toBe(false);

    const enterResult = await enterMobileImmersiveMode();
    expect(enterResult).toEqual({ fullscreen: false, orientationLocked: false });

    await expect(exitMobileImmersiveMode()).resolves.toBeUndefined();
  });
});
