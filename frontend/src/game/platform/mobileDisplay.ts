import { detectDeviceCapabilities } from './deviceCapabilities';

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape' | 'portrait' | 'any') => Promise<void>;
  unlock?: () => void;
};

/**
 * Returns true when running as an installed Home Screen / standalone PWA.
 */
export function isStandaloneDisplayMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const mediaStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  return Boolean(nav.standalone || mediaStandalone);
}

/**
 * Detects iOS / iPadOS browsers where Element.requestFullscreen on non-video elements is unavailable.
 */
export function isIosSafariFamily(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isAppleMobile = /iPhone|iPad|iPod/i.test(ua);
  const isIpadDesktopUa =
    /Macintosh/i.test(ua) && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1;
  return isAppleMobile || isIpadDesktopUa;
}

export function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement as FullscreenElement;
  return Boolean(
    document.fullscreenEnabled !== false &&
      (typeof el.requestFullscreen === 'function' || typeof el.webkitRequestFullscreen === 'function')
  );
}

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

/**
 * Requests browser fullscreen and optional landscape orientation lock.
 * Gracefully ignores browser rejections (such as iOS Safari or desktop policy blocks).
 */
export async function enterMobileImmersiveMode(): Promise<{
  fullscreen: boolean;
  orientationLocked: boolean;
}> {
  let fullscreen = isFullscreenActive();
  let orientationLocked = false;

  if (!fullscreen && isFullscreenSupported()) {
    const target = document.documentElement as FullscreenElement;
    try {
      if (typeof target.requestFullscreen === 'function') {
        await target.requestFullscreen({ navigationUI: 'hide' });
        fullscreen = true;
      } else if (typeof target.webkitRequestFullscreen === 'function') {
        await target.webkitRequestFullscreen();
        fullscreen = true;
      }
    } catch {
      fullscreen = isFullscreenActive();
    }
  }

  const orient =
    typeof screen !== 'undefined' ? (screen.orientation as LockableOrientation | undefined) : undefined;
  if (orient && typeof orient.lock === 'function') {
    try {
      await orient.lock('landscape');
      orientationLocked = true;
    } catch {
      orientationLocked = false;
    }
  }

  return { fullscreen, orientationLocked };
}

/**
 * Exits fullscreen and releases any active screen orientation lock without throwing.
 */
export async function exitMobileImmersiveMode(): Promise<void> {
  if (typeof document !== 'undefined') {
    const doc = document as FullscreenDocument;
    try {
      if (doc.fullscreenElement && typeof doc.exitFullscreen === 'function') {
        await doc.exitFullscreen();
      } else if (doc.webkitFullscreenElement && typeof doc.webkitExitFullscreen === 'function') {
        await doc.webkitExitFullscreen();
      }
    } catch {
      // Ignore exit rejection when document is no longer active
    }
  }

  const orient =
    typeof screen !== 'undefined' ? (screen.orientation as LockableOrientation | undefined) : undefined;
  if (orient && typeof orient.unlock === 'function') {
    try {
      orient.unlock();
    } catch {
      // Ignore unsupported unlock calls
    }
  }
}

export async function toggleFullscreenMode(): Promise<boolean> {
  if (isFullscreenActive()) {
    await exitMobileImmersiveMode();
    return false;
  }
  const caps = detectDeviceCapabilities();
  if (caps.isMobileOrTabletSize && caps.hasTouch) {
    const res = await enterMobileImmersiveMode();
    return res.fullscreen;
  }
  if (!isFullscreenSupported()) return false;
  const target = document.documentElement as FullscreenElement;
  try {
    if (typeof target.requestFullscreen === 'function') {
      await target.requestFullscreen();
      return true;
    }
    if (typeof target.webkitRequestFullscreen === 'function') {
      await target.webkitRequestFullscreen();
      return true;
    }
  } catch {
    return isFullscreenActive();
  }
  return isFullscreenActive();
}
