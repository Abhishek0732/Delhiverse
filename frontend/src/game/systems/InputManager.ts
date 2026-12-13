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

/**
 * Tracks keyboard and mouse state outside React state so frame updates stay allocation-free.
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
  private targetElement: HTMLElement | null = null;

  private readonly onKeyDownBound = (e: KeyboardEvent) => this.handleKeyDown(e);
  private readonly onKeyUpBound = (e: KeyboardEvent) => this.handleKeyUp(e);
  private readonly onMouseMoveBound = (e: MouseEvent) => this.handleMouseMove(e);
  private readonly onMouseDownBound = (e: MouseEvent) => this.handleMouseDown(e);
  private readonly onMouseUpBound = () => {
    this.isDragging = false;
  };
  private readonly onWheelBound = (e: WheelEvent) => this.handleWheel(e);
  private readonly onBlurBound = () => this.clearKeys();

  attach(element: HTMLElement): () => void {
    this.targetElement = element;
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    element.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    element.addEventListener('wheel', this.onWheelBound, { passive: true });
    window.addEventListener('blur', this.onBlurBound);

    return () => {
      window.removeEventListener('keydown', this.onKeyDownBound);
      window.removeEventListener('keyup', this.onKeyUpBound);
      window.removeEventListener('mousemove', this.onMouseMoveBound);
      element.removeEventListener('mousedown', this.onMouseDownBound);
      window.removeEventListener('mouseup', this.onMouseUpBound);
      element.removeEventListener('wheel', this.onWheelBound);
      window.removeEventListener('blur', this.onBlurBound);
      this.targetElement = null;
      this.clearKeys();
    };
  }

  clearKeys(): void {
    this.keys.clear();
    this.jumpQueued = false;
    this.interactQueued = false;
    this.resetQueued = false;
    this.isDragging = false;
  }

  getSnapshot(): InputSnapshot {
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
    const result = {
      dx: this.lookDeltaX,
      dy: this.lookDeltaY,
      zoom: this.zoomDelta
    };
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.zoomDelta = 0;
    return result;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.code === 'Space' && !e.repeat) {
      this.jumpQueued = true;
    }
    if (e.code === 'KeyE' && !e.repeat) {
      this.interactQueued = true;
    }
    if (e.code === 'KeyR' && !e.repeat) {
      this.resetQueued = true;
    }
    this.keys.add(e.code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleMouseDown(e: MouseEvent): void {
    if (e.button === 0 || e.button === 2) {
      this.isDragging = true;
    }
  }

  private handleMouseMove(e: MouseEvent): void {
    const pointerLocked = document.pointerLockElement === this.targetElement;
    if (pointerLocked || this.isDragging) {
      this.lookDeltaX += e.movementX;
      this.lookDeltaY += e.movementY;
    }
  }

  private handleWheel(e: WheelEvent): void {
    this.zoomDelta += Math.sign(e.deltaY) * 0.65;
  }
}
