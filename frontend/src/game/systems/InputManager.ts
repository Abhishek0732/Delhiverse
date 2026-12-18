export interface InputSnapshot {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  jump: boolean;
  interact: boolean;
  reset: boolean;
}

export interface HotkeyHandlers {
  onTogglePause?: () => void;
  onCycleTime?: () => void;
  onStartMission?: () => void;
  onNextRadio?: () => void;
  onToggleMute?: () => void;
  onToggleCameraMode?: () => void;
  onToggleGarage?: () => void;
  onHornStart?: () => void;
  onHornStop?: () => void;
  onToggleDebug?: () => void;
  onUserGesture?: () => void;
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
    const hadHorn = this.keys.has('KeyH');
    this.keys.clear();
    this.jumpQueued = false;
    this.interactQueued = false;
    this.resetQueued = false;
    this.isDragging = false;
    if (hadHorn) {
      this.hotkeys.onHornStop?.();
    }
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
        sprint: false,
        jump: false,
        interact: false,
        reset: false
      };
    }

    const snapshot: InputSnapshot = {
      forward: this.keys.has('KeyW') || this.keys.has('ArrowUp'),
      backward: this.keys.has('KeyS') || this.keys.has('ArrowDown'),
      left: this.keys.has('KeyA') || this.keys.has('ArrowLeft'),
      right: this.keys.has('KeyD') || this.keys.has('ArrowRight'),
      sprint: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      jump: this.jumpQueued || this.keys.has('Space'),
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
      if (e.code === 'KeyM') this.hotkeys.onStartMission?.();
      if (e.code === 'KeyN') this.hotkeys.onNextRadio?.();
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
