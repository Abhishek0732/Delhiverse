export type OrientationKind = 'portrait' | 'landscape';

export interface DeviceCapabilities {
  hasTouch: boolean;
  isCoarsePointer: boolean;
  viewportWidth: number;
  viewportHeight: number;
  orientation: OrientationKind;
  isMobileOrTabletSize: boolean;
}

/**
 * Inspects browser input capabilities and viewport geometry without relying on UA sniffing.
 */
export function detectDeviceCapabilities(): DeviceCapabilities {
  if (typeof window === 'undefined') {
    return {
      hasTouch: false,
      isCoarsePointer: false,
      viewportWidth: 1280,
      viewportHeight: 720,
      orientation: 'landscape',
      isMobileOrTabletSize: false
    };
  }

  const maxTouch = typeof navigator !== 'undefined' ? navigator.maxTouchPoints ?? 0 : 0;
  const hasTouch = maxTouch > 0 || 'ontouchstart' in window;
  const isCoarsePointer =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : hasTouch;
  const viewportWidth = window.innerWidth || 1280;
  const viewportHeight = window.innerHeight || 720;
  const orientation: OrientationKind = viewportWidth >= viewportHeight ? 'landscape' : 'portrait';
  const isMobileOrTabletSize = Math.min(viewportWidth, viewportHeight) <= 900 || hasTouch;

  return {
    hasTouch,
    isCoarsePointer,
    viewportWidth,
    viewportHeight,
    orientation,
    isMobileOrTabletSize
  };
}

export type TouchControlsMode = 'auto' | 'always' | 'off';

/**
 * Determines whether on-screen touch controls should be rendered for the current device & setting.
 */
export function shouldShowTouchControls(
  mode: TouchControlsMode,
  caps: Pick<DeviceCapabilities, 'hasTouch' | 'isCoarsePointer'>
): boolean {
  if (mode === 'always') return true;
  if (mode === 'off') return false;
  return caps.hasTouch || caps.isCoarsePointer;
}
