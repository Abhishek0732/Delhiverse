export interface InputSnapshot {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  moveX: number;
  moveY: number;
  sprint: boolean;
  jump: boolean;
  interact: boolean;
  reset: boolean;
}

export interface HotkeyHandlers {
  onTogglePause?: () => void;
  onCycleTime?: () => void;
  onCycleWeather?: () => void;
  onStartMission?: () => void;
  onToggleMute?: () => void;
  onToggleCameraMode?: () => void;
  onToggleGarage?: () => void;
  onHornStart?: () => void;
  onHornStop?: () => void;
  onToggleDebug?: () => void;
  onUserGesture?: () => void;
  onBackgroundHide?: () => void;
}

export interface KeyEventLike {
  code: string;
  repeat?: boolean;
  target?: unknown;
  preventDefault?: () => void;
}

/**
 * Returns true when focus or event target belongs to a text/form input element
 * so typing in menus or overlays never triggers gameplay movement.
 */
export function isEditableTarget(target: unknown): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  if (el.isContentEditable) return true;
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function isButtonElement(target: unknown): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string };
  return typeof el.tagName === 'string' && el.tagName.toUpperCase() === 'BUTTON';
}

/**
 * Centralized keyboard and mouse manager so all gameplay controls, hotkeys,
 * pause gating, and focus-loss key clearing live in one place.
 */
export class InputManager {
  private keys = new Set<string>();
  private jumpQueued = false;
  private interactQueued = false;
  private resetQueued = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchSprint = false;
  private touchSprintEnabled = false;
  private touchJump = false;
  private touchForward = false;
  private touchBackward = false;
  private touchLeft = false;
  private touchRight = false;
  private touchHornActive = false;
  private lookDeltaX = 0;
  private lookDeltaY = 0;
  private zoomDelta = 0;
  private isDragging = false;
  private paused = false;
  private lastPointerUnlockAt = 0;
  private targetElement: HTMLElement | null = null;
  private detachCurrent: (() => void) | null = null;
  private hotkeys: HotkeyHandlers = {};

  private readonly onKeyDownBound = (e: KeyboardEvent) =>
    this.processKeyDown(e, typeof document !== 'undefined' ? document.activeElement : null);
  private readonly onKeyUpBound = (e: KeyboardEvent) => this.processKeyUp(e);
  private readonly onMouseMoveBound = (e: MouseEvent) => this.handleMouseMove(e);
  private readonly onMouseDownBound = (e: MouseEvent) => this.handleMouseDown(e);
  private readonly onMouseUpBound = () => {
    this.isDragging = false;
  };
  private readonly onWheelBound = (e: WheelEvent) => this.handleWheel(e);
  private readonly onBlurBound = () => this.clearKeys();
  private readonly onVisibilityChangeBound = () => {
    if (typeof document !== 'undefined' && document.hidden) {
      this.clearKeys();
      this.hotkeys.onBackgroundHide?.();
    }
  };

  setHotkeys(handlers: HotkeyHandlers): void {
    this.hotkeys = handlers;
  }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      this.clearKeys();
      this.resetLookDelta();
    }
  }

  isPaused(): boolean {
    return this.paused;
  }

  notifyPointerUnlocked(nowMs = Date.now()): void {
    this.lastPointerUnlockAt = nowMs;
  }

  attach(element: HTMLElement): () => void {
    this.detachCurrent?.();
    this.targetElement = element;

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    element.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    element.addEventListener('wheel', this.onWheelBound, { passive: true });
    window.addEventListener('blur', this.onBlurBound);
    document.addEventListener('visibilitychange', this.onVisibilityChangeBound);

    const detach = () => {
      window.removeEventListener('keydown', this.onKeyDownBound);
      window.removeEventListener('keyup', this.onKeyUpBound);
      window.removeEventListener('mousemove', this.onMouseMoveBound);
      element.removeEventListener('mousedown', this.onMouseDownBound);
      window.removeEventListener('mouseup', this.onMouseUpBound);
      element.removeEventListener('wheel', this.onWheelBound);
      window.removeEventListener('blur', this.onBlurBound);
      document.removeEventListener('visibilitychange', this.onVisibilityChangeBound);
      this.targetElement = null;
      this.detachCurrent = null;
      this.clearKeys();
      this.resetLookDelta();
    };

    this.detachCurrent = detach;
    return detach;
  }

  clearKeys(): void {
    const hadHorn = this.keys.has('KeyH') || this.touchHornActive;
    this.keys.clear();
    this.jumpQueued = false;
    this.interactQueued = false;
    this.resetQueued = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchSprint = false;
    this.touchJump = false;
    this.touchForward = false;
    this.touchBackward = false;
    this.touchLeft = false;
    this.touchRight = false;
    this.touchHornActive = false;
    this.isDragging = false;
    if (hadHorn) {
      this.hotkeys.onHornStop?.();
    }
  }

  setTouchAxes(x: number, y: number): void {
    if (this.paused) return;
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveY = Math.max(-1, Math.min(1, y));
  }

  setTouchSprintEnabled(enabled: boolean): void {
    this.touchSprintEnabled = enabled;
  }

  isTouchSprintEnabled(): boolean {
    return this.touchSprintEnabled;
  }

  setTouchDirectional(
    dir: 'forward' | 'backward' | 'left' | 'right' | 'sprint' | 'jump',
    active: boolean
  ): void {
    if (this.paused && active) return;
    if (dir === 'forward') this.touchForward = active;
    if (dir === 'backward') this.touchBackward = active;
    if (dir === 'left') this.touchLeft = active;
    if (dir === 'right') this.touchRight = active;
    if (dir === 'sprint') this.touchSprint = active;
    if (dir === 'jump') {
      if (active && !this.touchJump) {
        this.jumpQueued = true;
      }
      this.touchJump = active;
    }
  }

  triggerAction(action: 'interact' | 'reset'): void {
    if (this.paused) return;
    this.hotkeys.onUserGesture?.();
    if (action === 'interact') this.interactQueued = true;
    if (action === 'reset') this.resetQueued = true;
  }

  setTouchHorn(active: boolean): void {
    if (this.paused && active) return;
    if (active === this.touchHornActive) return;
    this.touchHornActive = active;
    if (active) {
      this.hotkeys.onUserGesture?.();
      this.hotkeys.onHornStart?.();
    } else {
      this.hotkeys.onHornStop?.();
    }
  }

  addTouchLookDelta(dx: number, dy: number): void {
    if (this.paused) return;
    this.lookDeltaX += dx;
    this.lookDeltaY += dy;
  }

  addTouchZoom(dz: number): void {
    if (this.paused) return;
    this.zoomDelta += dz;
  }

  resetLookDelta(): void {
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.zoomDelta = 0;
  }

  getSnapshot(): InputSnapshot {
    if (this.paused) {
      return {
        forward: false,
        backward: false,
        left: false,
        right: false,
        moveX: 0,
        moveY: 0,
        sprint: false,
        jump: false,
        interact: false,
        reset: false
      };
    }

    const kbForward = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const kbBackward = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const kbLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const kbRight = this.keys.has('KeyD') || this.keys.has('ArrowRight');

    const kbX = (kbRight ? 1 : 0) - (kbLeft ? 1 : 0);
    const kbY = (kbForward ? 1 : 0) - (kbBackward ? 1 : 0);
    const touchBtnX = (this.touchRight ? 1 : 0) - (this.touchLeft ? 1 : 0);
    const touchBtnY = (this.touchForward ? 1 : 0) - (this.touchBackward ? 1 : 0);

    const rawMoveX = Math.max(-1, Math.min(1, kbX + touchBtnX + this.touchMoveX));
    const rawMoveY = Math.max(-1, Math.min(1, kbY + touchBtnY + this.touchMoveY));
    const autoSprintForward =
      this.touchSprintEnabled && Math.hypot(rawMoveX, rawMoveY) < 0.05;

    const moveX = rawMoveX;
    const moveY = autoSprintForward ? 1 : rawMoveY;

    const snapshot: InputSnapshot = {
      forward: kbForward || this.touchForward || this.touchMoveY > 0.25 || autoSprintForward,
      backward: kbBackward || this.touchBackward || this.touchMoveY < -0.25,
      left: kbLeft || this.touchLeft || this.touchMoveX < -0.25,
      right: kbRight || this.touchRight || this.touchMoveX > 0.25,
      moveX,
      moveY,
      sprint:
        this.keys.has('ShiftLeft') ||
        this.keys.has('ShiftRight') ||
        this.touchSprint ||
        this.touchSprintEnabled,
      jump: this.jumpQueued || this.keys.has('Space') || this.touchJump,
      interact: this.interactQueued,
      reset: this.resetQueued
    };
    this.jumpQueued = false;
    this.interactQueued = false;
    this.resetQueued = false;
    return snapshot;
  }

  consumeLookDelta(): { dx: number; dy: number; zoom: number } {
    if (this.paused) {
      this.resetLookDelta();
      return { dx: 0, dy: 0, zoom: 0 };
    }

    const result = {
      dx: this.lookDeltaX,
      dy: this.lookDeltaY,
      zoom: this.zoomDelta
    };
    this.resetLookDelta();
    return result;
  }

  processKeyDown(e: KeyEventLike, activeElement: unknown = null, nowMs = Date.now()): void {
    if (isEditableTarget(e.target) || isEditableTarget(activeElement)) {
      return;
    }

    if (e.code === 'Escape') {
      if (!e.repeat && nowMs - this.lastPointerUnlockAt > 180) {
        this.hotkeys.onTogglePause?.();
      }
      return;
    }

    if (e.code === 'F3' && !e.repeat) {
      e.preventDefault?.();
      this.hotkeys.onToggleDebug?.();
      return;
    }

    if (this.paused) {
      return;
    }

    // Prevent Space from re-triggering a previously clicked HUD button during gameplay
    if (e.code === 'Space' && (isButtonElement(e.target) || isButtonElement(activeElement))) {
      e.preventDefault?.();
    }

    this.hotkeys.onUserGesture?.();

    if (!e.repeat) {
      if (e.code === 'Space') this.jumpQueued = true;
      if (e.code === 'KeyE') this.interactQueued = true;
      if (e.code === 'KeyR') this.resetQueued = true;
      if (e.code === 'KeyT') this.hotkeys.onCycleTime?.();
      if (e.code === 'KeyV') this.hotkeys.onCycleWeather?.();
      if (e.code === 'KeyM') this.hotkeys.onStartMission?.();
      if (e.code === 'KeyU') this.hotkeys.onToggleMute?.();
      if (e.code === 'KeyC') this.hotkeys.onToggleCameraMode?.();
      if (e.code === 'KeyG') this.hotkeys.onToggleGarage?.();
      if (e.code === 'KeyH') this.hotkeys.onHornStart?.();
    }

    this.keys.add(e.code);
  }

  processKeyUp(e: KeyEventLike): void {
    const hadHorn = this.keys.has('KeyH');
    this.keys.delete(e.code);
    if (e.code === 'KeyH' && hadHorn) {
      this.hotkeys.onHornStop?.();
    }
  }

  private handleMouseDown(e: MouseEvent): void {
    if (this.paused) return;
    if (e.button === 0 || e.button === 2) {
      this.isDragging = true;
    }
  }

  private handleMouseMove(e: MouseEvent): void {
    if (this.paused) return;
    const pointerLocked = document.pointerLockElement === this.targetElement;
    if (pointerLocked || this.isDragging) {
      this.lookDeltaX += e.movementX;
      this.lookDeltaY += e.movementY;
    }
  }

  private handleWheel(e: WheelEvent): void {
    if (this.paused) return;
    this.zoomDelta += Math.sign(e.deltaY) * 0.65;
  }
}

export const gameInput = new InputManager();
